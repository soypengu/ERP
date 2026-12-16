import { BaseRepository, mapNumber } from './baseRepository';
import type { Queryable } from '../shared/types';

export interface UsuarioRow {
  id: string;
  username: string;
  email: string;
  password_hash: string;
  estado: string;
  empleado_id: string | null;
  nombres?: string | null;
  apellidos?: string | null;
}

export class AuthRepository extends BaseRepository {
  constructor(db: Queryable) {
    super(db);
  }

  async findUserWithRoles(usernameOrEmail: string): Promise<
    | (UsuarioRow & { roles: string[]; permissions: string[] })
    | null
  > {
    const user = await this.findOne<UsuarioRow>(
      `SELECT u.id, u.username, u.email, u.password_hash, u.estado, u.empleado_id,
              e.nombres, e.apellidos
         FROM usuario u
         LEFT JOIN empleado e ON e.id = u.empleado_id
        WHERE u.username = $1 OR u.email = $1`,
      [usernameOrEmail],
    );
    if (!user) return null;

    const rolesRes = await this.db.query(
      `SELECT r.codigo
         FROM usuario_rol ur
         JOIN rol r ON r.id = ur.rol_id
        WHERE ur.usuario_id = $1`,
      [user.id],
    );
    const permisosRes = await this.db.query(
      `SELECT DISTINCT p.codigo
         FROM usuario_rol ur
         JOIN rol_permiso rp ON rp.rol_id = ur.rol_id
         JOIN permiso p ON p.id = rp.permiso_id
        WHERE ur.usuario_id = $1`,
      [user.id],
    );

    return {
      ...user,
      roles: (rolesRes.rows as Array<{ codigo: string }>).map((r) => r.codigo),
      permissions: (permisosRes.rows as Array<{ codigo: string }>).map((r) => r.codigo),
    };
  }

  async updateLastLogin(userId: string): Promise<void> {
    await this.db.query(`UPDATE usuario SET ultimo_login = now() WHERE id = $1`, [userId]);
  }

  async createSession(input: {
    userId: string;
    tokenHash: string;
    ipAddress?: string | null;
    userAgent?: string | null;
    expiresAt: Date;
  }): Promise<void> {
    await this.db.query(
      `INSERT INTO sesion (usuario_id, token_hash, ip_address, user_agent, fecha_expiracion)
       VALUES ($1, $2, $3, $4, $5)`,
      [input.userId, input.tokenHash, input.ipAddress ?? null, input.userAgent ?? null, input.expiresAt],
    );
  }
}
