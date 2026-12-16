import { Router, type NextFunction, type Request, type Response } from 'express';
import { authenticate, authorize, hashPassword } from '../shared/authMiddleware';
import { db } from '../shared/db';
import { ConflictError, NotFoundError, ValidationError } from '../shared/errors';
import { auditStandalone } from '../shared/auditTrail';
import { UnitOfWork } from '../domain/unitOfWork';
import type { AuthUser } from '../shared/types';

/**
 * Seguridad — gestión de usuarios (altas, edición, baja lógica).
 * Cada mutación registra auditoría inmutable y encola notificación.
 */
export const securityController = Router();

securityController.use(authenticate);

interface UsuarioRow {
  id: string;
  username: string;
  email: string;
  estado: string;
  empleado_id: string | null;
  roles: string[] | string | null;
  ultimo_login?: string | null;
  created_at?: string;
}

function normalizarUsuario(row: Record<string, unknown>): Record<string, unknown> {
  const roles = row.roles;
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    estado: row.estado ?? 'ACTIVO',
    roles: Array.isArray(roles) ? roles.join(',') : (roles ?? ''),
    empleadoId: row.empleado_id ?? row.empleadoId ?? null,
    ultimoLogin: row.ultimo_login ?? row.ultimoLogin ?? null,
    // alias camelCase para GenericCrudView
    usuario: row.username,
    correo: row.email,
  };
}

/** Demo store ligero de usuarios cuando no hay PostgreSQL. */
const demoUsers: Array<Record<string, unknown>> = [
  { id: '70000000-0000-4000-8000-000000000001', username: 'admin', email: 'admin@techsupply.com', estado: 'ACTIVO', roles: 'ADMIN', nombreCompleto: 'Laura Gómez', sede: 'CENTRAL' },
  { id: '70000000-0000-4000-8000-000000000002', username: 'compras', email: 'compras@techsupply.com', estado: 'ACTIVO', roles: 'COMPRAS', nombreCompleto: 'Carlos Ramírez', sede: 'CENTRAL' },
  { id: '70000000-0000-4000-8000-000000000003', username: 'almacen', email: 'almacen@techsupply.com', estado: 'ACTIVO', roles: 'ALMACEN', nombreCompleto: 'María Fernández', sede: 'LOGISTICA' },
  { id: '70000000-0000-4000-8000-000000000004', username: 'ventas', email: 'ventas@techsupply.com', estado: 'ACTIVO', roles: 'VENTAS', nombreCompleto: 'Jorge Martínez', sede: 'COMERCIAL' },
  { id: '70000000-0000-4000-8000-000000000005', username: 'contador', email: 'contador@techsupply.com', estado: 'ACTIVO', roles: 'CONTADOR', nombreCompleto: 'Ana López', sede: 'CENTRAL' },
  { id: '70000000-0000-4000-8000-000000000006', username: 'rrhh', email: 'rrhh@techsupply.com', estado: 'ACTIVO', roles: 'RRHH', nombreCompleto: 'Diego Herrera', sede: 'CENTRAL' },
];

securityController.get('/users', authorize('AUDIT_READ', 'HR_WRITE', 'MASTERS_WRITE'), async (_req: Request, res: Response, next: NextFunction) => {
  try {
    if (db.isDemoMode) {
      res.json(demoUsers.map((u) => ({ ...u, usuario: u.username, correo: u.email })));
      return;
    }
    const result = await db.query(
      `SELECT u.id, u.username, u.email, u.estado, u.empleado_id, u.ultimo_login, u.created_at,
              COALESCE(ARRAY_AGG(r.codigo) FILTER (WHERE r.codigo IS NOT NULL), '{}') AS roles
         FROM usuario u
         LEFT JOIN usuario_rol ur ON ur.usuario_id = u.id
         LEFT JOIN rol r ON r.id = ur.rol_id
        GROUP BY u.id
        ORDER BY u.username`,
    );
    res.json(result.rows.map(normalizarUsuario));
  } catch (err) {
    next(err);
  }
});

securityController.post('/users', authorize('AUDIT_READ', 'HR_WRITE'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const b = req.body as Record<string, unknown>;
    const username = String(b.username ?? b.usuario ?? '').trim();
    const email = String(b.email ?? b.correo ?? '').trim();
    const password = String(b.password ?? b.contrasena ?? '');
    const roles = String(b.roles ?? b.rol ?? 'COMPRAS').trim().toUpperCase();
    const nombreCompleto = String(b.nombreCompleto ?? b.nombre_completo ?? '');
    const sede = String(b.sede ?? 'CENTRAL').toUpperCase();

    if (!username || !email || !password) {
      throw new ValidationError('Usuario, correo y contraseña son obligatorios');
    }
    if (password.length < 6) {
      throw new ValidationError('La contraseña debe tener al menos 6 caracteres');
    }
    if (!['ADMIN', 'COMPRAS', 'ALMACEN', 'VENTAS', 'CONTADOR', 'RRHH'].includes(roles)) {
      throw new ValidationError('Rol no válido');
    }
    if (!['CENTRAL', 'LOGISTICA', 'COMERCIAL'].includes(sede)) {
      throw new ValidationError('Sede no válida');
    }

    const usuario = {
      id: crypto.randomUUID(),
      username,
      email,
      estado: 'ACTIVO',
      roles,
      nombreCompleto,
      sede,
    };

    if (db.isDemoMode) {
      if (demoUsers.some((u) => u.username === username || u.email === email)) {
        throw new ConflictError('El usuario o correo ya existe');
      }
      demoUsers.push({ ...usuario, usuario: username, correo: email });
      res.status(201).json({ ...usuario, usuario: username, correo: email });
      return;
    }

    await UnitOfWork.run(async (uow) => {
      const exists = await uow.query(
        `SELECT id FROM usuario WHERE username = $1 OR email = $2`,
        [username, email],
      );
      if (exists.rows.length > 0) {
        throw new ConflictError('El usuario o correo ya existe');
      }

      const inserted = await uow.query<{ id: string }>(
        `INSERT INTO usuario (username, email, password_hash, estado)
         VALUES ($1, $2, $3, 'ACTIVO') RETURNING id`,
        [username, email, hashPassword(password)],
      );
      const userId = inserted.rows[0].id;

      const rol = await uow.query<{ id: string }>(
        `SELECT id FROM rol WHERE codigo = $1`,
        [roles],
      );
      if (rol.rows[0]) {
        await uow.query(
          `INSERT INTO usuario_rol (usuario_id, rol_id) VALUES ($1, $2)`,
          [userId, rol.rows[0].id],
        );
      }

      await uow.query(
        `INSERT INTO evento_auditoria (entidad, entidad_id, accion, usuario_id, valores_nuevos)
         VALUES ('usuario', $1, 'CREATE', $2, $3)`,
        [userId, (req.user as AuthUser).sub, JSON.stringify({ username, email, roles, sede })],
      );

      await uow.query(
        `INSERT INTO outbox_notificaciones (canal, estado, destinatario, asunto, mensaje, payload)
         VALUES ('IN_APP', 'PENDIENTE', $1, 'Alta de usuario', $2, $3)`,
        [
          email,
          `Se creó el usuario ${username} con rol ${roles}.`,
          JSON.stringify({ tipo: 'USUARIO_CREADO', userId }),
        ],
      );

      res.status(201).json({ id: userId, username, email, roles, estado: 'ACTIVO', nombreCompleto, sede });
    });
  } catch (err) {
    next(err);
  }
});

securityController.put('/users/:id', authorize('AUDIT_READ', 'HR_WRITE'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = req.params.id;
    const b = req.body as Record<string, unknown>;
    const email = b.email !== undefined || b.correo !== undefined ? String(b.email ?? b.correo).trim() : undefined;
    const roles = b.roles !== undefined || b.rol !== undefined ? String(b.roles ?? b.rol).trim().toUpperCase() : undefined;
    const nombreCompleto = b.nombreCompleto !== undefined ? String(b.nombreCompleto) : undefined;
    const sede = b.sede !== undefined ? String(b.sede).toUpperCase() : undefined;

    if (roles && !['ADMIN', 'COMPRAS', 'ALMACEN', 'VENTAS', 'CONTADOR', 'RRHH'].includes(roles)) {
      throw new ValidationError('Rol no válido');
    }
    if (sede && !['CENTRAL', 'LOGISTICA', 'COMERCIAL'].includes(sede)) {
      throw new ValidationError('Sede no válida');
    }

    if (db.isDemoMode) {
      const idx = demoUsers.findIndex((u) => u.id === id);
      if (idx < 0) throw new NotFoundError('Usuario', id);
      demoUsers[idx] = {
        ...demoUsers[idx],
        email: email ?? demoUsers[idx].email,
        correo: email ?? demoUsers[idx].correo,
        roles: roles ?? demoUsers[idx].roles,
        nombreCompleto: nombreCompleto ?? demoUsers[idx].nombreCompleto,
        sede: sede ?? demoUsers[idx].sede,
      };
      res.json({ ...demoUsers[idx], usuario: demoUsers[idx].username, correo: demoUsers[idx].email });
      return;
    }

    await UnitOfWork.run(async (uow) => {
      const prev = await uow.query(`SELECT * FROM usuario WHERE id = $1`, [id]);
      if (prev.rows.length === 0) throw new NotFoundError('Usuario', id);

      await uow.query(
        `UPDATE usuario SET email = COALESCE($2, email), updated_at = now() WHERE id = $1`,
        [id, email ?? null],
      );

      if (roles) {
        const rol = await uow.query<{ id: string }>(`SELECT id FROM rol WHERE codigo = $1`, [roles]);
        if (rol.rows[0]) {
          await uow.query(`DELETE FROM usuario_rol WHERE usuario_id = $1`, [id]);
          await uow.query(`INSERT INTO usuario_rol (usuario_id, rol_id) VALUES ($1, $2)`, [id, rol.rows[0].id]);
        }
      }

      await uow.query(
        `INSERT INTO evento_auditoria (entidad, entidad_id, accion, usuario_id, valores_anteriores, valores_nuevos)
         VALUES ('usuario', $1, 'UPDATE', $2, $3, $4)`,
        [
          id,
          (req.user as AuthUser).sub,
          JSON.stringify(prev.rows[0]),
          JSON.stringify({ email, roles, nombreCompleto, sede }),
        ],
      );

      res.json({ id, email, roles, estado: prev.rows[0].estado, nombreCompleto, sede });
    });
  } catch (err) {
    next(err);
  }
});

securityController.patch('/users/:id/status', authorize('AUDIT_READ', 'HR_WRITE'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = req.params.id;
    const estado = String((req.body as Record<string, unknown>).estado ?? '').toUpperCase();
    if (!['ACTIVO', 'BLOQUEADO', 'INACTIVO'].includes(estado)) {
      throw new ValidationError('Estado no válido (ACTIVO, BLOQUEADO o INACTIVO)');
    }

    const sesion = req.user as AuthUser;
    // No permitir desactivar al usuario en sesión (admin)
    if (id === sesion.sub && estado !== 'ACTIVO') {
      throw new ValidationError('No puede desactivar su propio usuario en sesión');
    }
    if (db.isDemoMode) {
      const target = demoUsers.find((u) => u.id === id);
      if (target && target.username === 'admin' && estado !== 'ACTIVO') {
        throw new ValidationError('No puede desactivar al usuario administrador');
      }
    }

    if (db.isDemoMode) {
      const idx = demoUsers.findIndex((u) => u.id === id);
      if (idx < 0) throw new NotFoundError('Usuario', id);
      demoUsers[idx] = { ...demoUsers[idx], estado };
      res.json({ ...demoUsers[idx], usuario: demoUsers[idx].username, correo: demoUsers[idx].email });
      return;
    }

    await UnitOfWork.run(async (uow) => {
      const prev = await uow.query(`SELECT id, username, estado FROM usuario WHERE id = $1`, [id]);
      if (prev.rows.length === 0) throw new NotFoundError('Usuario', id);
      const prevRow = prev.rows[0] as { username: string; estado: string };

      if (prevRow.username === 'admin' && estado !== 'ACTIVO') {
        throw new ValidationError('No puede desactivar al usuario administrador');
      }

      await uow.query(`UPDATE usuario SET estado = $2, updated_at = now() WHERE id = $1`, [id, estado]);

      await uow.query(
        `INSERT INTO evento_auditoria (entidad, entidad_id, accion, usuario_id, valores_anteriores, valores_nuevos)
         VALUES ('usuario', $1, 'UPDATE', $2, $3, $4)`,
        [id, sesion.sub, JSON.stringify({ estado: prevRow.estado }), JSON.stringify({ estado })],
      );

      await uow.query(
        `INSERT INTO outbox_notificaciones (canal, estado, destinatario, asunto, mensaje, payload)
         VALUES ('IN_APP', 'PENDIENTE', $1, 'Cambio de estado de usuario', $2, $3)`,
        [
          `${prevRow.username}@techsupply.com`,
          `El usuario ${prevRow.username} ahora está ${estado}.`,
          JSON.stringify({ tipo: 'USUARIO_ESTADO', userId: id, estado }),
        ],
      );

      res.json({ id, username: prevRow.username, estado });
    });
  } catch (err) {
    next(err);
  }
});
