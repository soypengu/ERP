import { BaseRepository, mapNumber } from './baseRepository';
import type { Queryable } from '../shared/types';

export class PurchasesRepository extends BaseRepository {
  constructor(db: Queryable) {
    super(db);
  }

  // --- Requisiciones ---
  async createRequisicion(input: {
    codigo: string;
    departamentoId: string | null;
    solicitanteId: string;
    fechaRequerida?: string | null;
    justificacion?: string | null;
  }): Promise<Record<string, unknown>> {
    const row = await this.findOne<Record<string, unknown>>(
      `INSERT INTO requisicion (codigo, departamento_id, solicitante_id, fecha_requerida, justificacion)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [input.codigo, input.departamentoId, input.solicitanteId, input.fechaRequerida ?? null, input.justificacion ?? null],
    );
    return row!;
  }

  async addDetalleRequisicion(input: {
    requisicionId: string;
    productoId: string;
    cantidad: number;
    observacion?: string | null;
  }): Promise<void> {
    await this.db.query(
      `INSERT INTO detalle_requisicion (requisicion_id, producto_id, cantidad, observacion)
       VALUES ($1, $2, $3, $4)`,
      [input.requisicionId, input.productoId, input.cantidad, input.observacion ?? null],
    );
  }

  async listRequisiciones(): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `SELECT r.*, e.nombres || ' ' || e.apellidos AS solicitante
         FROM requisicion r
         JOIN empleado e ON e.id = r.solicitante_id
        ORDER BY r.fecha_solicitud DESC`,
    );
  }

  async findRequisicion(id: string): Promise<Record<string, unknown> | null> {
    return this.findOne(`SELECT * FROM requisicion WHERE id = $1`, [id]);
  }

  async listDetallesRequisicion(requisicionId: string): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `SELECT dr.*, p.sku, p.nombre AS producto_nombre
         FROM detalle_requisicion dr
         JOIN producto p ON p.id = dr.producto_id
        WHERE dr.requisicion_id = $1`,
      [requisicionId],
    );
  }

  async updateEstadoRequisicion(id: string, estado: string): Promise<void> {
    await this.db.query(`UPDATE requisicion SET estado = $2, updated_at = now() WHERE id = $1`, [id, estado]);
  }

  // --- Órdenes de compra ---
  async createOrdenCompra(input: {
    codigo: string;
    proveedorId: string;
    requisicionId?: string | null;
    usuarioId: string;
    fechaEntregaEsperada?: string | null;
    observacion?: string | null;
  }): Promise<Record<string, unknown>> {
    const row = await this.findOne<Record<string, unknown>>(
      `INSERT INTO orden_compra (codigo, proveedor_id, requisicion_id, usuario_id, fecha_entrega_esperada, observacion)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [input.codigo, input.proveedorId, input.requisicionId ?? null, input.usuarioId, input.fechaEntregaEsperada ?? null, input.observacion ?? null],
    );
    return row!;
  }

  async addDetalleOrden(input: {
    ordenCompraId: string;
    productoId: string;
    cantidad: number;
    precioUnitario: number;
    impuestoPct: number;
    subtotal: number;
  }): Promise<Record<string, unknown>> {
    const row = await this.findOne<Record<string, unknown>>(
      `INSERT INTO detalle_orden_compra (orden_compra_id, producto_id, cantidad, precio_unitario, impuesto_pct, subtotal)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [
        input.ordenCompraId,
        input.productoId,
        input.cantidad,
        input.precioUnitario,
        input.impuestoPct,
        input.subtotal,
      ],
    );
    return row!;
  }

  async recalcTotalesOrden(ordenCompraId: string): Promise<void> {
    await this.db.query(
      `UPDATE orden_compra oc SET
         subtotal = t.subtotal,
         impuestos = t.impuestos,
         total = t.subtotal + t.impuestos,
         updated_at = now()
       FROM (
         SELECT COALESCE(SUM(subtotal), 0) AS subtotal,
                COALESCE(SUM(subtotal * impuesto_pct / 100), 0) AS impuestos
           FROM detalle_orden_compra
          WHERE orden_compra_id = $1
       ) t
       WHERE oc.id = $1`,
      [ordenCompraId],
    );
  }

  async findDetalleOrden(detalleOrdenId: string): Promise<Record<string, unknown> | null> {
    return this.findOne(`SELECT * FROM detalle_orden_compra WHERE id = $1`, [detalleOrdenId]);
  }

  async listOrdenes(): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `SELECT oc.*, pr.razon_social AS proveedor_nombre
         FROM orden_compra oc
         JOIN proveedor pr ON pr.id = oc.proveedor_id
        ORDER BY oc.fecha_orden DESC, oc.codigo DESC`,
    );
  }

  async findOrden(id: string): Promise<Record<string, unknown> | null> {
    return this.findOne(`SELECT * FROM orden_compra WHERE id = $1`, [id]);
  }

  async listDetallesOrden(ordenCompraId: string): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `SELECT doc.*, p.sku, p.nombre AS producto_nombre,
              (doc.cantidad - doc.cantidad_recibida) AS saldo_pendiente
         FROM detalle_orden_compra doc
         JOIN producto p ON p.id = doc.producto_id
        WHERE doc.orden_compra_id = $1`,
      [ordenCompraId],
    );
  }

  async updateEstadoOrden(id: string, estado: string): Promise<void> {
    await this.db.query(`UPDATE orden_compra SET estado = $2, updated_at = now() WHERE id = $1`, [id, estado]);
  }

  async incrementCantidadRecibida(detalleOrdenId: string, cantidad: number): Promise<void> {
    await this.db.query(
      `UPDATE detalle_orden_compra
          SET cantidad_recibida = cantidad_recibida + $2
        WHERE id = $1`,
      [detalleOrdenId, cantidad],
    );
  }

  // --- Recepciones ---
  async createRecepcion(input: {
    codigo: string;
    ordenCompraId: string;
    almacenId: string;
    usuarioId: string;
    numeroGuia?: string | null;
    observacion?: string | null;
  }): Promise<Record<string, unknown>> {
    const row = await this.findOne<Record<string, unknown>>(
      `INSERT INTO recepcion_compra (codigo, orden_compra_id, almacen_id, usuario_id, numero_guia, observacion)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [input.codigo, input.ordenCompraId, input.almacenId, input.usuarioId, input.numeroGuia ?? null, input.observacion ?? null],
    );
    return row!;
  }

  async addDetalleRecepcion(input: {
    recepcionId: string;
    detalleOrdenId: string;
    productoId: string;
    cantidad: number;
    costoUnitario: number;
  }): Promise<void> {
    await this.db.query(
      `INSERT INTO detalle_recepcion (recepcion_id, detalle_orden_id, producto_id, cantidad, costo_unitario)
       VALUES ($1, $2, $3, $4, $5)`,
      [input.recepcionId, input.detalleOrdenId, input.productoId, input.cantidad, input.costoUnitario],
    );
  }

  async listRecepciones(): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `SELECT rc.*, oc.codigo AS orden_codigo, a.nombre AS almacen_nombre
         FROM recepcion_compra rc
         JOIN orden_compra oc ON oc.id = rc.orden_compra_id
         JOIN almacen a ON a.id = rc.almacen_id
        ORDER BY rc.fecha_recepcion DESC`,
    );
  }

  async listDetallesRecepcion(recepcionId: string): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `SELECT dr.*, p.sku, p.nombre AS producto_nombre
         FROM detalle_recepcion dr
         JOIN producto p ON p.id = dr.producto_id
        WHERE dr.recepcion_id = $1`,
      [recepcionId],
    );
  }

  // --- Devoluciones ---
  async createDevolucion(input: {
    codigo: string;
    recepcionId: string;
    proveedorId: string;
    usuarioId: string;
    motivo: string;
  }): Promise<Record<string, unknown>> {
    const row = await this.findOne<Record<string, unknown>>(
      `INSERT INTO devolucion_compra (codigo, recepcion_id, proveedor_id, usuario_id, motivo)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [input.codigo, input.recepcionId, input.proveedorId, input.usuarioId, input.motivo],
    );
    return row!;
  }

  async addDetalleDevolucion(input: {
    devolucionId: string;
    detalleRecepcionId: string;
    productoId: string;
    cantidad: number;
    costoUnitario: number;
    subtotal: number;
    motivo?: string | null;
  }): Promise<void> {
    await this.db.query(
      `INSERT INTO detalle_devolucion (devolucion_id, detalle_recepcion_id, producto_id, cantidad, costo_unitario, subtotal, motivo)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        input.devolucionId,
        input.detalleRecepcionId,
        input.productoId,
        input.cantidad,
        input.costoUnitario,
        input.subtotal,
        input.motivo ?? null,
      ],
    );
  }

  async recalcTotalesDevolucion(devolucionId: string): Promise<void> {
    await this.db.query(
      `UPDATE devolucion_compra d SET
         total = t.total,
         updated_at = now()
       FROM (SELECT COALESCE(SUM(subtotal), 0) AS total FROM detalle_devolucion WHERE devolucion_id = $1) t
       WHERE d.id = $1`,
      [devolucionId],
    );
  }

  async listDevoluciones(): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `SELECT d.*, rc.codigo AS recepcion_codigo
         FROM devolucion_compra d
         JOIN recepcion_compra rc ON rc.id = d.recepcion_id
        ORDER BY d.fecha_devolucion DESC`,
    );
  }
}
