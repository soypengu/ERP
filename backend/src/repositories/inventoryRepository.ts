import { BaseRepository, mapNumber } from './baseRepository';
import type { Queryable } from '../shared/types';

export class InventoryRepository extends BaseRepository {
  constructor(db: Queryable) {
    super(db);
  }

  async listExistencias(filtro: { productoId?: string; almacenId?: string } = {}): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `SELECT e.id, e.producto_id, e.almacen_id, e.cantidad_fisica, e.cantidad_reservada,
              e.stock_minimo, e.stock_maximo, e.ubicacion,
              (e.cantidad_fisica - e.cantidad_reservada) AS disponible,
              p.sku, p.nombre AS producto_nombre, a.nombre AS almacen_nombre, a.sede
         FROM existencia e
         JOIN producto p ON p.id = e.producto_id
         JOIN almacen a ON a.id = e.almacen_id
        WHERE ($1::uuid IS NULL OR e.producto_id = $1::uuid)
          AND ($2::uuid IS NULL OR e.almacen_id = $2::uuid)
        ORDER BY p.sku, a.nombre`,
      [filtro.productoId ?? null, filtro.almacenId ?? null],
    );
  }

  async findExistencia(productoId: string, almacenId: string): Promise<Record<string, unknown> | null> {
    return this.findOne(
      `SELECT *, (cantidad_fisica - cantidad_reservada) AS disponible
         FROM existencia
        WHERE producto_id = $1 AND almacen_id = $2`,
      [productoId, almacenId],
    );
  }

  async upsertExistencia(input: {
    productoId: string;
    almacenId: string;
    deltaFisica: number;
    deltaReservada?: number;
  }): Promise<void> {
    await this.db.query(
      `INSERT INTO existencia (producto_id, almacen_id, cantidad_fisica, cantidad_reservada)
       VALUES ($1, $2, GREATEST($3, 0), GREATEST($4, 0))
       ON CONFLICT (producto_id, almacen_id)
       DO UPDATE SET
         cantidad_fisica = GREATEST(existencia.cantidad_fisica + $3, 0),
         cantidad_reservada = GREATEST(existencia.cantidad_reservada + $4, 0),
         updated_at = now()`,
      [input.productoId, input.almacenId, input.deltaFisica, input.deltaReservada ?? 0],
    );
  }

  async createMovimiento(input: {
    productoId: string;
    almacenId: string;
    tipo: string;
    cantidad: number;
    saldoAnterior: number;
    saldoResultante: number;
    costoUnitario: number;
    referenciaTipo?: string | null;
    referenciaId?: string | null;
    motivo?: string | null;
    usuarioId?: string | null;
  }): Promise<void> {
    await this.db.query(
      `INSERT INTO movimiento_inventario
         (producto_id, almacen_id, tipo, cantidad, saldo_anterior, saldo_resultante,
          costo_unitario, referencia_tipo, referencia_id, motivo, usuario_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [
        input.productoId,
        input.almacenId,
        input.tipo,
        input.cantidad,
        input.saldoAnterior,
        input.saldoResultante,
        input.costoUnitario,
        input.referenciaTipo ?? null,
        input.referenciaId ?? null,
        input.motivo ?? null,
        input.usuarioId ?? null,
      ],
    );
  }

  async listMovimientos(filtro: { productoId?: string; limit?: number } = {}): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `SELECT m.*, p.sku, p.nombre AS producto_nombre
         FROM movimiento_inventario m
         JOIN producto p ON p.id = m.producto_id
        WHERE ($1::uuid IS NULL OR m.producto_id = $1::uuid)
        ORDER BY m.fecha DESC
        LIMIT $2`,
      [filtro.productoId ?? null, filtro.limit ?? 100],
    );
  }

  /** RC-06 aplicado a nivel BD: filas con disponible negativo. */
  async findDisponiblesNegativos(): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `SELECT producto_id, almacen_id, cantidad_fisica, cantidad_reservada,
              (cantidad_fisica - cantidad_reservada) AS disponible
         FROM existencia
        WHERE cantidad_fisica - cantidad_reservada < 0`,
    );
  }

  async createConteo(input: {
    almacenId: string;
    codigo: string;
    fechaPlanificada: string;
    responsableId?: string | null;
  }): Promise<Record<string, unknown>> {
    const row = await this.findOne<Record<string, unknown>>(
      `INSERT INTO conteo_inventario (almacen_id, codigo, fecha_planificada, responsable_id)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [input.almacenId, input.codigo, input.fechaPlanificada, input.responsableId ?? null],
    );
    return row!;
  }

  async addDetalleConteo(input: {
    conteoId: string;
    productoId: string;
    cantidadSistema: number;
    cantidadFisica: number;
  }): Promise<void> {
    await this.db.query(
      `INSERT INTO detalle_conteo (conteo_id, producto_id, cantidad_sistema, cantidad_fisica, diferencia)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        input.conteoId,
        input.productoId,
        input.cantidadSistema,
        input.cantidadFisica,
        input.cantidadFisica - input.cantidadSistema,
      ],
    );
  }

  async listConteos(): Promise<Array<Record<string, unknown>>> {
    return this.findAll(`SELECT * FROM conteo_inventario ORDER BY fecha_planificada DESC`);
  }

  async listDetallesConteo(conteoId: string): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `SELECT dc.*, p.sku, p.nombre AS producto_nombre
         FROM detalle_conteo dc
         JOIN producto p ON p.id = dc.producto_id
        WHERE dc.conteo_id = $1`,
      [conteoId],
    );
  }
}
