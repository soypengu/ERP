import { db } from '../../shared/db';
import { businessRules } from '../validationStrategy';
import { UnitOfWork } from '../unitOfWork';
import { HrRepository } from '../../repositories/hrRepository';
import { demoStore } from '../../repositories/demoStore';
import { NotFoundError } from '../../shared/errors';
import type { AuthUser } from '../../shared/types';

function demoEnabled(): boolean {
  return db.isDemoMode;
}

export class HrService {
  async listDepartamentos() {
    if (demoEnabled()) {
      return [
        { id: '10000000-0000-4000-8000-000000000001', codigo: 'DEP-ADM', nombre: 'Administración', presupuesto_asignado: 120000, presupuestoAsignado: 120000 },
        { id: '10000000-0000-4000-8000-000000000002', codigo: 'DEP-COM', nombre: 'Compras', presupuesto_asignado: 85000, presupuestoAsignado: 85000 },
        { id: '10000000-0000-4000-8000-000000000003', codigo: 'DEP-ALM', nombre: 'Almacén', presupuesto_asignado: 70000, presupuestoAsignado: 70000 },
        { id: '10000000-0000-4000-8000-000000000004', codigo: 'DEP-VEN', nombre: 'Ventas', presupuesto_asignado: 150000, presupuestoAsignado: 150000 },
        { id: '10000000-0000-4000-8000-000000000005', codigo: 'DEP-CON', nombre: 'Contabilidad', presupuesto_asignado: 90000, presupuestoAsignado: 90000 },
        { id: '10000000-0000-4000-8000-000000000006', codigo: 'DEP-RRHH', nombre: 'Recursos Humanos', presupuesto_asignado: 60000, presupuestoAsignado: 60000 },
      ];
    }
    return new HrRepository(db.asQueryable()).listDepartamentos();
  }

  async listEmpleados() {
    if (demoEnabled()) return [...demoStore.empleados];
    return new HrRepository(db.asQueryable()).listEmpleados();
  }

  async createEmpleado(
    input: {
      codigo: string;
      numeroDocumento: string;
      nombres: string;
      apellidos: string;
      email: string;
      telefono?: string;
      fechaIngreso: string;
      fechaNacimiento?: string;
      departamentoId?: string;
      puestoId?: string;
      salarioBase?: number;
    },
  ) {
    if (demoEnabled()) {
      return {
        ...input,
        id: crypto.randomUUID(),
        estado: 'ACTIVO',
        salario_base: input.salarioBase ?? 0,
        modo: 'DEMO',
      };
    }
    return new HrRepository(db.asQueryable()).createEmpleado({
      ...input,
      telefono: input.telefono ?? null,
      fechaNacimiento: input.fechaNacimiento ?? null,
      departamentoId: input.departamentoId ?? null,
      puestoId: input.puestoId ?? null,
    });
  }

  async updateEmpleado(
    id: string,
    input: {
      nombres?: string;
      apellidos?: string;
      email?: string;
      telefono?: string;
      departamentoId?: string;
      puestoId?: string;
      salarioBase?: number;
      estado?: string;
    },
    user: AuthUser,
  ) {
    if (demoEnabled()) {
      const idx = demoStore.empleados.findIndex((e) => String(e.id) === id);
      if (idx >= 0) {
        demoStore.empleados[idx] = { ...demoStore.empleados[idx], ...input, salario_base: input.salarioBase ?? demoStore.empleados[idx].salario_base };
        return demoStore.empleados[idx];
      }
      return { id, ...input };
    }
    return UnitOfWork.run(async (uow) => {
      const prev = await uow.query(`SELECT * FROM empleado WHERE id = $1`, [id]);
      if (prev.rows.length === 0) throw new NotFoundError('Empleado', id);
      await uow.query(
        `UPDATE empleado SET
           nombres = COALESCE($2, nombres),
           apellidos = COALESCE($3, apellidos),
           email = COALESCE($4, email),
           telefono = COALESCE($5, telefono),
           departamento_id = COALESCE($6, departamento_id),
           puesto_id = COALESCE($7, puesto_id),
           estado = COALESCE($8, estado),
           updated_at = now()
         WHERE id = $1`,
        [
          id,
          input.nombres ?? null,
          input.apellidos ?? null,
          input.email ?? null,
          input.telefono ?? null,
          input.departamentoId ?? null,
          input.puestoId ?? null,
          input.estado ?? null,
        ],
      );
      await uow.query(
        `INSERT INTO evento_auditoria (entidad, entidad_id, accion, usuario_id, valores_anteriores, valores_nuevos)
         VALUES ('empleado', $1, 'UPDATE', $2, $3, $4)`,
        [id, user.sub, JSON.stringify(prev.rows[0]), JSON.stringify(input)],
      );
      return { id, ...input };
    });
  }

  async marcarAsistencia(input: {
    empleadoId: string;
    fecha: string;
    horaEntrada?: string;
    horaSalida?: string;
    estado: string;
    observacion?: string;
  }) {
    if (demoEnabled()) {
      return { ...input, id: crypto.randomUUID(), modo: 'DEMO' };
    }
    return new HrRepository(db.asQueryable()).marcarAsistencia({
      ...input,
      horaEntrada: input.horaEntrada ?? null,
      horaSalida: input.horaSalida ?? null,
      observacion: input.observacion ?? null,
    });
  }

  async listAsistencias(fecha?: string) {
    if (demoEnabled()) {
      return fecha
        ? demoStore.asistencias.filter((a) => String(a.fecha) === fecha)
        : [...demoStore.asistencias];
    }
    return new HrRepository(db.asQueryable()).listAsistencias(fecha);
  }

  async createSolicitudVacaciones(input: {
    empleadoId: string;
    fechaInicio: string;
    fechaFin: string;
    diasSolicitados: number;
    motivo?: string;
  }) {
    if (demoEnabled()) {
      return { ...input, id: crypto.randomUUID(), estado: 'PENDIENTE', modo: 'DEMO' };
    }
    return new HrRepository(db.asQueryable()).createSolicitudVacaciones({
      ...input,
      motivo: input.motivo ?? null,
    });
  }

  async listarSolicitudes() {
    if (demoEnabled()) return [...demoStore.vacaciones];
    return new HrRepository(db.asQueryable()).listarSolicitudes();
  }

  async aprobarVacaciones(id: string, estado: 'APROBADA' | 'RECHAZADA', user: AuthUser) {
    if (demoEnabled()) {
      demoStore.vacaciones = demoStore.vacaciones.map((v) =>
        String(v.id) === id ? { ...v, estado } : v,
      );
      return { id, estado, modo: 'DEMO' };
    }
    return UnitOfWork.run(async (uow) => {
      const repo = new HrRepository(uow.tx);
      await repo.updateEstadoVacaciones(id, estado, user.sub);
      await uow.query(
        `INSERT INTO evento_auditoria (entidad, entidad_id, accion, usuario_id, valores_nuevos)
         VALUES ('solicitud_vacaciones', $1, $2, $3, $4)`,
        [id, estado === 'APROBADA' ? 'APROBAR' : 'RECHAZAR', user.sub, JSON.stringify({ estado })],
      );
      return { id, estado };
    });
  }

  async listNominas() {
    if (demoEnabled()) return [...demoStore.nominas];
    return new HrRepository(db.asQueryable()).listNominas();
  }

  /**
   * Crea una nómina validando RH-03: no duplicar empleado en la misma nómina.
   */
  async createNomina(
    input: {
      codigo: string;
      periodo: string;
      tipo?: string;
      fechaInicio: string;
      fechaFin: string;
      detalles: Array<{
        empleadoId: string;
        salarioBase: number;
        bonificaciones?: number;
        horasExtra?: number;
        descuentos?: number;
      }>;
    },
    user: AuthUser,
  ) {
    if (demoEnabled()) {
      await businessRules.validate('RH-03', {
        tx: { query: async () => ({ rows: [], rowCount: 0 }) },
        payload: {
          nominaId: 'demo',
          empleadoIds: input.detalles.map((d) => d.empleadoId),
        },
      });
      return { ...input, id: crypto.randomUUID(), estado: 'BORRADOR', modo: 'DEMO' };
    }

    return UnitOfWork.run(async (uow) => {
      // RH-03: duplicados en el payload
      await businessRules.validate('RH-03', {
        tx: uow.tx,
        payload: {
          nominaId: crypto.randomUUID(),
          empleadoIds: input.detalles.map((d) => d.empleadoId),
        },
      });

      const repo = new HrRepository(uow.tx);
      const nomina = await repo.createNomina({
        codigo: input.codigo,
        periodo: input.periodo,
        tipo: input.tipo ?? 'ORDINARIA',
        fechaInicio: input.fechaInicio,
        fechaFin: input.fechaFin,
      });

      // RH-03: duplicados ya existentes en BD (aunque el UNIQUE lo impediría)
      await businessRules.validate('RH-03', {
        tx: uow.tx,
        payload: {
          nominaId: String(nomina.id),
          empleadoIds: [],
        },
      });

      for (const d of input.detalles) {
        const bonif = d.bonificaciones ?? 0;
        const extra = d.horasExtra ?? 0;
        const desc = d.descuentos ?? 0;
        const bruto = d.salarioBase + bonif + extra;
        const neto = bruto - desc;
        await repo.addDetalleNomina({
          nominaId: String(nomina.id),
          empleadoId: d.empleadoId,
          salarioBase: d.salarioBase,
          bonificaciones: bonif,
          horasExtra: extra,
          descuentos: desc,
          totalBruto: bruto,
          totalNeto: neto,
        });
      }
      await repo.recalcTotalesNomina(String(nomina.id));

      await uow.query(
        `INSERT INTO evento_auditoria (entidad, entidad_id, accion, usuario_id, valores_nuevos)
         VALUES ('nomina', $1, 'CREATE', $2, $3)`,
        [nomina.id, user.sub, JSON.stringify({ codigo: input.codigo, periodo: input.periodo })],
      );

      return repo.findNomina(String(nomina.id));
    });
  }

  async listDetallesNomina(nominaId: string) {
    if (demoEnabled()) return [];
    return new HrRepository(db.asQueryable()).listDetallesNomina(nominaId);
  }

  async presupuestoDepartamentos() {
    if (demoEnabled()) return [];
    return new HrRepository(db.asQueryable()).presupuestoDepartamentos();
  }
}

export const hrService = new HrService();
