import { BaseRepository, mapNumber } from './baseRepository';
import type { Queryable } from '../shared/types';

export class AccountingRepository extends BaseRepository {
  constructor(db: Queryable) {
    super(db);
  }

  async listPeriodos(): Promise<Array<Record<string, unknown>>> {
    return this.findAll(`SELECT * FROM periodo_contable ORDER BY anio DESC, mes DESC`);
  }

  async findPeriodo(id: string): Promise<Record<string, unknown> | null> {
    return this.findOne(`SELECT * FROM periodo_contable WHERE id = $1`, [id]);
  }

  async findPeriodoAbierto(): Promise<Record<string, unknown> | null> {
    return this.findOne(
      `SELECT * FROM periodo_contable WHERE estado = 'ABIERTO' ORDER BY anio DESC, mes DESC LIMIT 1`,
    );
  }

  async createPeriodo(input: { anio: number; mes: number; fechaInicio: string; fechaFin: string }): Promise<Record<string, unknown>> {
    const row = await this.findOne<Record<string, unknown>>(
      `INSERT INTO periodo_contable (anio, mes, fecha_inicio, fecha_fin)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [input.anio, input.mes, input.fechaInicio, input.fechaFin],
    );
    return row!;
  }

  async cerrarPeriodo(id: string): Promise<void> {
    await this.db.query(`UPDATE periodo_contable SET estado = 'CERRADO', updated_at = now() WHERE id = $1`, [id]);
  }

  async listCuentas(): Promise<Array<Record<string, unknown>>> {
    return this.findAll(`SELECT * FROM cuenta_contable ORDER BY codigo`);
  }

  async createCuenta(input: {
    parentId: string | null;
    codigo: string;
    nombre: string;
    naturaleza: string;
    tipo: string;
    esAuxiliar: boolean;
  }): Promise<Record<string, unknown>> {
    const row = await this.findOne<Record<string, unknown>>(
      `INSERT INTO cuenta_contable (parent_id, codigo, nombre, naturaleza, tipo, es_auxiliar)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [input.parentId, input.codigo, input.nombre, input.naturaleza, input.tipo, input.esAuxiliar],
    );
    return row!;
  }

  async createAsiento(input: {
    periodoId: string;
    codigo: string;
    fecha: string;
    concepto: string;
    referenciaTipo?: string | null;
    referenciaId?: string | null;
    totalDebe: number;
    totalHaber: number;
    usuarioId: string;
  }): Promise<Record<string, unknown>> {
    const row = await this.findOne<Record<string, unknown>>(
      `INSERT INTO asiento_contable
         (periodo_id, codigo, fecha, concepto, referencia_tipo, referencia_id, estado, total_debe, total_haber, usuario_id)
       VALUES ($1, $2, $3, $4, $5, $6, 'CONTABILIZADO', $7, $8, $9)
       RETURNING *`,
      [
        input.periodoId,
        input.codigo,
        input.fecha,
        input.concepto,
        input.referenciaTipo ?? null,
        input.referenciaId ?? null,
        input.totalDebe,
        input.totalHaber,
        input.usuarioId,
      ],
    );
    return row!;
  }

  async addPartida(input: {
    asientoId: string;
    cuentaId: string;
    descripcion?: string | null;
    debe: number;
    haber: number;
  }): Promise<void> {
    await this.db.query(
      `INSERT INTO partida_contable (asiento_id, cuenta_id, descripcion, debe, haber)
       VALUES ($1, $2, $3, $4, $5)`,
      [input.asientoId, input.cuentaId, input.descripcion ?? null, input.debe, input.haber],
    );
  }

  async listAsientos(): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `SELECT a.*, pc.anio, pc.mes, pc.estado AS periodo_estado
         FROM asiento_contable a
         JOIN periodo_contable pc ON pc.id = a.periodo_id
        ORDER BY a.fecha DESC, a.codigo DESC`,
    );
  }

  async findAsiento(id: string): Promise<Record<string, unknown> | null> {
    return this.findOne(`SELECT * FROM asiento_contable WHERE id = $1`, [id]);
  }

  async listPartidas(asientoId: string): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `SELECT pa.*, cc.codigo AS cuenta_codigo, cc.nombre AS cuenta_nombre
         FROM partida_contable pa
         JOIN cuenta_contable cc ON cc.id = pa.cuenta_id
        WHERE pa.asiento_id = $1`,
      [asientoId],
    );
  }

  async sumPartidas(asientoId: string): Promise<{ debe: number; haber: number }> {
    const row = await this.findOne<{ debe: string; haber: string }>(
      `SELECT COALESCE(SUM(debe), 0) AS debe, COALESCE(SUM(haber), 0) AS haber
         FROM partida_contable WHERE asiento_id = $1`,
      [asientoId],
    );
    return { debe: mapNumber(row?.debe), haber: mapNumber(row?.haber) };
  }

  // --- Cuentas por pagar ---
  async createCuentaPorPagar(input: {
    proveedorId: string;
    ordenCompraId?: string | null;
    numeroDocumento: string;
    fechaEmision: string;
    fechaVencimiento: string;
    montoTotal: number;
  }): Promise<Record<string, unknown>> {
    const row = await this.findOne<Record<string, unknown>>(
      `INSERT INTO cuenta_por_pagar (proveedor_id, orden_compra_id, numero_documento, fecha_emision, fecha_vencimiento, monto_total, saldo_pendiente)
       VALUES ($1, $2, $3, $4, $5, $6, $6) RETURNING *`,
      [
        input.proveedorId,
        input.ordenCompraId ?? null,
        input.numeroDocumento,
        input.fechaEmision,
        input.fechaVencimiento,
        input.montoTotal,
      ],
    );
    return row!;
  }

  async listCuentasPorPagar(): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `SELECT cxp.*, pr.razon_social AS proveedor_nombre
         FROM cuenta_por_pagar cxp
         JOIN proveedor pr ON pr.id = cxp.proveedor_id
        ORDER BY cxp.fecha_vencimiento`,
    );
  }

  async pagosPendientes(): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `SELECT * FROM cuenta_por_pagar
        WHERE estado IN ('PENDIENTE', 'PARCIAL')
          AND fecha_vencimiento < CURRENT_DATE
        ORDER BY fecha_vencimiento`,
    );
  }
}
