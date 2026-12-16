import { BaseRepository, mapNumber } from './baseRepository';
import type { Queryable } from '../shared/types';

export class HrRepository extends BaseRepository {
  constructor(db: Queryable) {
    super(db);
  }

  async listDepartamentos(): Promise<Array<Record<string, unknown>>> {
    return this.findAll(`SELECT * FROM departamento ORDER BY nombre`);
  }

  async createDepartamento(input: {
    codigo: string;
    nombre: string;
    presupuestoAsignado: number;
  }): Promise<Record<string, unknown>> {
    const row = await this.findOne<Record<string, unknown>>(
      `INSERT INTO departamento (codigo, nombre, presupuesto_asignado)
       VALUES ($1, $2, $3) RETURNING *`,
      [input.codigo, input.nombre, input.presupuestoAsignado],
    );
    return row!;
  }

  async listPuestos(): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `SELECT p.*, d.nombre AS departamento_nombre
         FROM puesto p
         JOIN departamento d ON d.id = p.departamento_id
        ORDER BY p.nombre`,
    );
  }

  async createPuesto(input: {
    departamentoId: string;
    codigo: string;
    nombre: string;
    salarioMinimo: number;
    salarioMaximo: number;
  }): Promise<Record<string, unknown>> {
    const row = await this.findOne<Record<string, unknown>>(
      `INSERT INTO puesto (departamento_id, codigo, nombre, salario_minimo, salario_maximo)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [input.departamentoId, input.codigo, input.nombre, input.salarioMinimo, input.salarioMaximo],
    );
    return row!;
  }

  async listEmpleados(): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `SELECT e.*, d.nombre AS departamento_nombre, p.nombre AS puesto_nombre
         FROM empleado e
         LEFT JOIN departamento d ON d.id = e.departamento_id
         LEFT JOIN puesto p ON p.id = e.puesto_id
        ORDER BY e.apellidos, e.nombres`,
    );
  }

  async findEmpleado(id: string): Promise<Record<string, unknown> | null> {
    return this.findOne(`SELECT * FROM empleado WHERE id = $1`, [id]);
  }

  async createEmpleado(input: {
    codigo: string;
    numeroDocumento: string;
    nombres: string;
    apellidos: string;
    email: string;
    telefono?: string | null;
    fechaIngreso: string;
    fechaNacimiento?: string | null;
    departamentoId: string | null;
    puestoId: string | null;
  }): Promise<Record<string, unknown>> {
    const row = await this.findOne<Record<string, unknown>>(
      `INSERT INTO empleado
         (codigo, numero_documento, nombres, apellidos, email, telefono, fecha_ingreso, fecha_nacimiento, departamento_id, puesto_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [
        input.codigo,
        input.numeroDocumento,
        input.nombres,
        input.apellidos,
        input.email,
        input.telefono ?? null,
        input.fechaIngreso,
        input.fechaNacimiento ?? null,
        input.departamentoId,
        input.puestoId,
      ],
    );
    return row!;
  }

  async createContrato(input: {
    empleadoId: string;
    tipo: string;
    fechaInicio: string;
    fechaFin?: string | null;
    salarioBase: number;
  }): Promise<Record<string, unknown>> {
    const row = await this.findOne<Record<string, unknown>>(
      `INSERT INTO contrato (empleado_id, tipo, fecha_inicio, fecha_fin, salario_base)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [input.empleadoId, input.tipo, input.fechaInicio, input.fechaFin ?? null, input.salarioBase],
    );
    return row!;
  }

  async listContratos(): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `SELECT c.*, e.nombres || ' ' || e.apellidos AS empleado_nombre
         FROM contrato c
         JOIN empleado e ON e.id = c.empleado_id
        ORDER BY c.fecha_inicio DESC`,
    );
  }

  async marcarAsistencia(input: {
    empleadoId: string;
    fecha: string;
    horaEntrada?: string | null;
    horaSalida?: string | null;
    estado: string;
    observacion?: string | null;
  }): Promise<Record<string, unknown>> {
    const row = await this.findOne<Record<string, unknown>>(
      `INSERT INTO asistencia (empleado_id, fecha, hora_entrada, hora_salida, estado, observacion)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (empleado_id, fecha)
       DO UPDATE SET hora_entrada = EXCLUDED.hora_entrada,
                     hora_salida = EXCLUDED.hora_salida,
                     estado = EXCLUDED.estado,
                     observacion = EXCLUDED.observacion
       RETURNING *`,
      [
        input.empleadoId,
        input.fecha,
        input.horaEntrada ?? null,
        input.horaSalida ?? null,
        input.estado,
        input.observacion ?? null,
      ],
    );
    return row!;
  }

  async listAsistencias(fecha?: string): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `SELECT a.*, e.nombres || ' ' || e.apellidos AS empleado_nombre
         FROM asistencia a
         JOIN empleado e ON e.id = a.empleado_id
        WHERE ($1::date IS NULL OR a.fecha = $1::date)
        ORDER BY a.fecha DESC, empleado_nombre`,
      [fecha ?? null],
    );
  }

  async createSolicitudVacaciones(input: {
    empleadoId: string;
    fechaInicio: string;
    fechaFin: string;
    diasSolicitados: number;
    motivo?: string | null;
  }): Promise<Record<string, unknown>> {
    const row = await this.findOne<Record<string, unknown>>(
      `INSERT INTO solicitud_vacaciones (empleado_id, fecha_inicio, fecha_fin, dias_solicitados, motivo)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [input.empleadoId, input.fechaInicio, input.fechaFin, input.diasSolicitados, input.motivo ?? null],
    );
    return row!;
  }

  async listarSolicitudes(): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `SELECT sv.*, e.nombres || ' ' || e.apellidos AS empleado_nombre
         FROM solicitud_vacaciones sv
         JOIN empleado e ON e.id = sv.empleado_id
        ORDER BY sv.created_at DESC`,
    );
  }

  async updateEstadoVacaciones(id: string, estado: string, aprobadoPor: string | null): Promise<void> {
    await this.db.query(
      `UPDATE solicitud_vacaciones SET estado = $2, aprobado_por = $3, updated_at = now() WHERE id = $1`,
      [id, estado, aprobadoPor],
    );
  }

  // --- Nómina ---
  async createNomina(input: {
    codigo: string;
    periodo: string;
    tipo: string;
    fechaInicio: string;
    fechaFin: string;
  }): Promise<Record<string, unknown>> {
    const row = await this.findOne<Record<string, unknown>>(
      `INSERT INTO nomina (codigo, periodo, tipo, fecha_inicio, fecha_fin)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [input.codigo, input.periodo, input.tipo, input.fechaInicio, input.fechaFin],
    );
    return row!;
  }

  async addDetalleNomina(input: {
    nominaId: string;
    empleadoId: string;
    salarioBase: number;
    bonificaciones: number;
    horasExtra: number;
    descuentos: number;
    totalBruto: number;
    totalNeto: number;
    observacion?: string | null;
  }): Promise<void> {
    await this.db.query(
      `INSERT INTO detalle_nomina
         (nomina_id, empleado_id, salario_base, bonificaciones, horas_extra, descuentos, total_bruto, total_neto, observacion)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        input.nominaId,
        input.empleadoId,
        input.salarioBase,
        input.bonificaciones,
        input.horasExtra,
        input.descuentos,
        input.totalBruto,
        input.totalNeto,
        input.observacion ?? null,
      ],
    );
  }

  async recalcTotalesNomina(nominaId: string): Promise<void> {
    await this.db.query(
      `UPDATE nomina n SET
         total_bruto = t.bruto,
         total_descuentos = t.descuentos,
         total_neto = t.neto,
         updated_at = now()
       FROM (
         SELECT COALESCE(SUM(total_bruto), 0) AS bruto,
                COALESCE(SUM(descuentos), 0) AS descuentos,
                COALESCE(SUM(total_neto), 0) AS neto
           FROM detalle_nomina WHERE nomina_id = $1
       ) t
       WHERE n.id = $1`,
      [nominaId],
    );
  }

  async listNominas(): Promise<Array<Record<string, unknown>>> {
    return this.findAll(`SELECT * FROM nomina ORDER BY fecha_inicio DESC`);
  }

  async findNomina(id: string): Promise<Record<string, unknown> | null> {
    return this.findOne(`SELECT * FROM nomina WHERE id = $1`, [id]);
  }

  async listDetallesNomina(nominaId: string): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `SELECT dn.*, e.codigo AS empleado_codigo, e.nombres || ' ' || e.apellidos AS empleado_nombre
         FROM detalle_nomina dn
         JOIN empleado e ON e.id = dn.empleado_id
        WHERE dn.nomina_id = $1`,
      [nominaId],
    );
  }

  async listEmpleadosEnNomina(nominaId: string): Promise<string[]> {
    const rows = await this.findAll<{ empleado_id: string }>(
      `SELECT empleado_id FROM detalle_nomina WHERE nomina_id = $1`,
      [nominaId],
    );
    return rows.map((r) => r.empleado_id);
  }

  async presupuestoDepartamentos(): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `SELECT d.id, d.codigo, d.nombre, d.presupuesto_asignado,
              COALESCE(SUM(dn.total_neto), 0) AS gasto_nomina,
              d.presupuesto_asignado - COALESCE(SUM(dn.total_neto), 0) AS disponible
         FROM departamento d
         LEFT JOIN empleado e ON e.departamento_id = d.id
         LEFT JOIN detalle_nomina dn ON dn.empleado_id = e.id
        GROUP BY d.id, d.codigo, d.nombre, d.presupuesto_asignado
        ORDER BY d.nombre`,
    );
  }
}
