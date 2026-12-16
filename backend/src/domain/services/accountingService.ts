import { db } from '../../shared/db';
import { businessRules } from '../validationStrategy';
import { UnitOfWork } from '../unitOfWork';
import { AccountingRepository } from '../../repositories/accountingRepository';
import { demoStore } from '../../repositories/demoStore';
import { BusinessRuleError, NotFoundError } from '../../shared/errors';
import type { AuthUser } from '../../shared/types';

function demoEnabled(): boolean {
  return db.isDemoMode;
}

export class AccountingService {
  async listPeriodos() {
    if (demoEnabled()) {
      const now = new Date();
      return [
        {
          id: 'demo-periodo',
          anio: now.getFullYear(),
          mes: now.getMonth() + 1,
          estado: 'ABIERTO',
          fechaInicio: new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10),
          fechaFin: new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10),
        },
      ];
    }
    return new AccountingRepository(db.asQueryable()).listPeriodos();
  }

  async listCuentas() {
    if (demoEnabled()) return demoStore.cuentasContables;
    return new AccountingRepository(db.asQueryable()).listCuentas();
  }

  async createCuenta(
    input: {
      parentId: string | null;
      codigo: string;
      nombre: string;
      naturaleza: string;
      tipo: string;
      esAuxiliar: boolean;
    },
    user: AuthUser,
  ) {
    if (demoEnabled()) {
      const nueva = { ...input, id: crypto.randomUUID(), activo: true };
      demoStore.cuentasContables.push(nueva as never);
      return nueva;
    }
    return UnitOfWork.run(async (uow) => {
      const repo = new AccountingRepository(uow.tx);
      const existe = await uow.query(`SELECT id FROM cuenta_contable WHERE codigo = $1`, [input.codigo]);
      if (existe.rows.length > 0) {
        throw new BusinessRuleError('CUENTA_DUPLICADA', `La cuenta ${input.codigo} ya existe`);
      }
      const cuenta = await repo.createCuenta(input);
      await uow.query(
        `INSERT INTO evento_auditoria (entidad, entidad_id, accion, usuario_id, valores_nuevos)
         VALUES ('cuenta_contable', $1, 'CREATE', $2, $3)`,
        [cuenta.id, user.sub, JSON.stringify(input)],
      );
      return cuenta;
    });
  }

  async updateCuenta(
    id: string,
    input: { nombre?: string; naturaleza?: string; tipo?: string },
    user: AuthUser,
  ) {
    if (demoEnabled()) {
      const idx = demoStore.cuentasContables.findIndex((c) => String((c as { id?: string }).id) === id);
      if (idx >= 0) {
        demoStore.cuentasContables[idx] = { ...demoStore.cuentasContables[idx], ...input } as never;
        return demoStore.cuentasContables[idx];
      }
      return { id, ...input };
    }
    return UnitOfWork.run(async (uow) => {
      const prev = await uow.query(`SELECT * FROM cuenta_contable WHERE id = $1`, [id]);
      if (prev.rows.length === 0) throw new NotFoundError('Cuenta contable', id);
      await uow.query(
        `UPDATE cuenta_contable SET
           nombre = COALESCE($2, nombre),
           naturaleza = COALESCE($3, naturaleza),
           tipo = COALESCE($4, tipo),
           updated_at = now()
         WHERE id = $1`,
        [id, input.nombre ?? null, input.naturaleza ?? null, input.tipo ?? null],
      );
      await uow.query(
        `INSERT INTO evento_auditoria (entidad, entidad_id, accion, usuario_id, valores_anteriores, valores_nuevos)
         VALUES ('cuenta_contable', $1, 'UPDATE', $2, $3, $4)`,
        [id, user.sub, JSON.stringify(prev.rows[0]), JSON.stringify(input)],
      );
      return { id, ...input };
    });
  }

  /**
   * Crea un asiento contable validando RF-01:
   * SUM(debe) === SUM(haber) y período ABIERTO.
   */
  async createAsiento(
    input: {
      codigo: string;
      periodoId: string;
      fecha: string;
      concepto: string;
      referenciaTipo?: string;
      referenciaId?: string;
      partidas: Array<{ cuentaId: string; descripcion?: string; debe: number; haber: number }>;
    },
    user: AuthUser,
  ) {
    const totalDebe = input.partidas.reduce((acc, p) => acc + p.debe, 0);
    const totalHaber = input.partidas.reduce((acc, p) => acc + p.haber, 0);

    if (demoEnabled()) {
      await businessRules.validate('RF-01', {
        tx: {
          query: async () => ({
            rows: [{ estado: 'ABIERTO', anio: new Date().getFullYear(), mes: new Date().getMonth() + 1 }],
            rowCount: 1,
          }),
        },
        payload: {
          periodoId: input.periodoId,
          partidas: input.partidas.map((p) => ({ cuentaId: p.cuentaId, debe: p.debe, haber: p.haber })),
        },
      });
      return {
        ...input,
        id: crypto.randomUUID(),
        estado: 'CONTABILIZADO',
        totalDebe,
        totalHaber,
        modo: 'DEMO',
      };
    }

    return UnitOfWork.run(async (uow) => {
      // RF-01: balance + período abierto
      await businessRules.validate('RF-01', {
        tx: uow.tx,
        payload: {
          periodoId: input.periodoId,
          partidas: input.partidas.map((p) => ({ cuentaId: p.cuentaId, debe: p.debe, haber: p.haber })),
        },
      });

      const repo = new AccountingRepository(uow.tx);
      const asiento = await repo.createAsiento({
        periodoId: input.periodoId,
        codigo: input.codigo,
        fecha: input.fecha,
        concepto: input.concepto,
        referenciaTipo: input.referenciaTipo ?? null,
        referenciaId: input.referenciaId ?? null,
        totalDebe,
        totalHaber,
        usuarioId: user.sub,
      });

      for (const p of input.partidas) {
        await repo.addPartida({
          asientoId: String(asiento.id),
          cuentaId: p.cuentaId,
          descripcion: p.descripcion ?? null,
          debe: p.debe,
          haber: p.haber,
        });
      }

      // Doble verificación post-inserción
      const sum = await repo.sumPartidas(String(asiento.id));
      await businessRules.validate('RF-01', {
        tx: uow.tx,
        payload: {
          periodoId: input.periodoId,
          partidas: [{ cuentaId: input.partidas[0].cuentaId, debe: sum.debe, haber: sum.haber }],
        },
      });

      await uow.query(
        `INSERT INTO evento_auditoria (entidad, entidad_id, accion, usuario_id, valores_nuevos)
         VALUES ('asiento_contable', $1, 'CREATE', $2, $3)`,
        [asiento.id, user.sub, JSON.stringify({ codigo: input.codigo, totalDebe, totalHaber })],
      );

      return { ...asiento, partidas: input.partidas };
    });
  }

  async listAsientos() {
    if (demoEnabled()) return [...demoStore.asientos];
    return new AccountingRepository(db.asQueryable()).listAsientos();
  }

  async listCuentasPorPagar() {
    if (demoEnabled()) return [...demoStore.cuentasPorPagar];
    return new AccountingRepository(db.asQueryable()).listCuentasPorPagar();
  }

  async createCuentaPorPagar(
    input: {
      proveedorId: string;
      ordenCompraId?: string;
      numeroDocumento: string;
      fechaEmision: string;
      fechaVencimiento: string;
      montoTotal: number;
    },
  ) {
    if (demoEnabled()) {
      return { ...input, id: crypto.randomUUID(), estado: 'PENDIENTE', modo: 'DEMO' };
    }
    return new AccountingRepository(db.asQueryable()).createCuentaPorPagar(input);
  }

  async cerrarPeriodo(id: string, user: AuthUser) {
    if (demoEnabled()) {
      return { id, estado: 'CERRADO', modo: 'DEMO' };
    }
    return UnitOfWork.run(async (uow) => {
      const repo = new AccountingRepository(uow.tx);
      await repo.cerrarPeriodo(id);
      await uow.query(
        `INSERT INTO evento_auditoria (entidad, entidad_id, accion, usuario_id, valores_nuevos)
         VALUES ('periodo_contable', $1, 'UPDATE', $2, '{"estado":"CERRADO"}'::jsonb)`,
        [id, user.sub],
      );
      return repo.findPeriodo(id);
    });
  }
}

export const accountingService = new AccountingService();
