import { BaseRepository, mapNumber } from './baseRepository';
import type { Queryable } from '../shared/types';

export class SalesRepository extends BaseRepository {
  constructor(db: Queryable) {
    super(db);
  }

  // --- Cotizaciones ---
  async createCotizacion(input: {
    codigo: string;
    clienteId: string;
    usuarioId: string;
    fechaValidez?: string | null;
    observacion?: string | null;
  }): Promise<Record<string, unknown>> {
    const row = await this.findOne<Record<string, unknown>>(
      `INSERT INTO cotizacion (codigo, cliente_id, usuario_id, fecha_validez, observacion)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [input.codigo, input.clienteId, input.usuarioId, input.fechaValidez ?? null, input.observacion ?? null],
    );
    return row!;
  }

  async addDetalleCotizacion(input: {
    cotizacionId: string;
    productoId: string;
    cantidad: number;
    precioUnitario: number;
    descuentoPct: number;
    impuestoPct: number;
    subtotal: number;
  }): Promise<void> {
    await this.db.query(
      `INSERT INTO detalle_cotizacion (cotizacion_id, producto_id, cantidad, precio_unitario, descuento_pct, impuesto_pct, subtotal)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        input.cotizacionId,
        input.productoId,
        input.cantidad,
        input.precioUnitario,
        input.descuentoPct,
        input.impuestoPct,
        input.subtotal,
      ],
    );
  }

  async recalcTotalesCotizacion(cotizacionId: string): Promise<void> {
    await this.db.query(
      `UPDATE cotizacion c SET
         subtotal = t.subtotal,
         impuestos = t.impuestos,
         descuento = t.descuento,
         total = t.total,
         updated_at = now()
       FROM (
         SELECT
           COALESCE(SUM(cantidad * precio_unitario), 0) AS subtotal,
           COALESCE(SUM(cantidad * precio_unitario * impuesto_pct / 100), 0) AS impuestos,
           COALESCE(SUM(cantidad * precio_unitario * descuento_pct / 100), 0) AS descuento,
           COALESCE(SUM(cantidad * precio_unitario * (1 - descuento_pct / 100) * (1 + impuesto_pct / 100)), 0) AS total
         FROM detalle_cotizacion WHERE cotizacion_id = $1
       ) t
       WHERE c.id = $1`,
      [cotizacionId],
    );
  }

  async listCotizaciones(): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `SELECT c.*, cl.razon_social AS cliente_nombre
         FROM cotizacion c
         JOIN cliente cl ON cl.id = c.cliente_id
        ORDER BY c.fecha_cotizacion DESC, c.codigo DESC`,
    );
  }

  async findCotizacion(id: string): Promise<Record<string, unknown> | null> {
    return this.findOne(`SELECT * FROM cotizacion WHERE id = $1`, [id]);
  }

  async listDetallesCotizacion(cotizacionId: string): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `SELECT dc.*, p.sku, p.nombre AS producto_nombre
         FROM detalle_cotizacion dc
         JOIN producto p ON p.id = dc.producto_id
        WHERE dc.cotizacion_id = $1`,
      [cotizacionId],
    );
  }

  async updateEstadoCotizacion(id: string, estado: string): Promise<void> {
    await this.db.query(`UPDATE cotizacion SET estado = $2, updated_at = now() WHERE id = $1`, [id, estado]);
  }

  // --- Órdenes de venta ---
  async createOrdenVenta(input: {
    codigo: string;
    clienteId: string;
    cotizacionId?: string | null;
    usuarioId: string;
    almacenId?: string | null;
    fechaEntregaPrometida?: string | null;
    observacion?: string | null;
  }): Promise<Record<string, unknown>> {
    const row = await this.findOne<Record<string, unknown>>(
      `INSERT INTO orden_venta (codigo, cliente_id, cotizacion_id, usuario_id, almacen_id, fecha_entrega_prometida, observacion)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [
        input.codigo,
        input.clienteId,
        input.cotizacionId ?? null,
        input.usuarioId,
        input.almacenId ?? null,
        input.fechaEntregaPrometida ?? null,
        input.observacion ?? null,
      ],
    );
    return row!;
  }

  async addDetalleOrdenVenta(input: {
    ordenVentaId: string;
    productoId: string;
    cantidad: number;
    precioUnitario: number;
    descuentoPct: number;
    impuestoPct: number;
    subtotal: number;
  }): Promise<void> {
    await this.db.query(
      `INSERT INTO detalle_orden_venta (orden_venta_id, producto_id, cantidad, precio_unitario, descuento_pct, impuesto_pct, subtotal)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        input.ordenVentaId,
        input.productoId,
        input.cantidad,
        input.precioUnitario,
        input.descuentoPct,
        input.impuestoPct,
        input.subtotal,
      ],
    );
  }

  async recalcTotalesOrdenVenta(ordenVentaId: string): Promise<void> {
    await this.db.query(
      `UPDATE orden_venta ov SET
         subtotal = t.subtotal,
         impuestos = t.impuestos,
         descuento = t.descuento,
         total = t.total,
         updated_at = now()
       FROM (
         SELECT
           COALESCE(SUM(cantidad * precio_unitario), 0) AS subtotal,
           COALESCE(SUM(cantidad * precio_unitario * impuesto_pct / 100), 0) AS impuestos,
           COALESCE(SUM(cantidad * precio_unitario * descuento_pct / 100), 0) AS descuento,
           COALESCE(SUM(cantidad * precio_unitario * (1 - descuento_pct / 100) * (1 + impuesto_pct / 100)), 0) AS total
         FROM detalle_orden_venta WHERE orden_venta_id = $1
       ) t
       WHERE ov.id = $1`,
      [ordenVentaId],
    );
  }

  async findOrdenVenta(id: string): Promise<Record<string, unknown> | null> {
    return this.findOne(`SELECT * FROM orden_venta WHERE id = $1`, [id]);
  }

  async listOrdenesVenta(): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `SELECT ov.*, cl.razon_social AS cliente_nombre
         FROM orden_venta ov
         JOIN cliente cl ON cl.id = ov.cliente_id
        ORDER BY ov.fecha_orden DESC, ov.codigo DESC`,
    );
  }

  async listDetallesOrdenVenta(ordenVentaId: string): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `SELECT dov.*, p.sku, p.nombre AS producto_nombre
         FROM detalle_orden_venta dov
         JOIN producto p ON p.id = dov.producto_id
        WHERE dov.orden_venta_id = $1`,
      [ordenVentaId],
    );
  }

  async updateEstadoOrdenVenta(id: string, estado: string): Promise<void> {
    await this.db.query(`UPDATE orden_venta SET estado = $2, updated_at = now() WHERE id = $1`, [id, estado]);
  }

  // --- Reservas ---
  async createReserva(input: {
    ordenVentaId: string;
    productoId: string;
    almacenId: string;
    cantidad: number;
  }): Promise<void> {
    await this.db.query(
      `INSERT INTO reserva_inventario (orden_venta_id, producto_id, almacen_id, cantidad)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (orden_venta_id, producto_id, almacen_id)
       DO UPDATE SET cantidad = reserva_inventario.cantidad + EXCLUDED.cantidad`,
      [input.ordenVentaId, input.productoId, input.almacenId, input.cantidad],
    );
  }

  async listReservas(ordenVentaId: string): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `SELECT r.*, p.sku, a.nombre AS almacen_nombre
         FROM reserva_inventario r
         JOIN producto p ON p.id = r.producto_id
         JOIN almacen a ON a.id = r.almacen_id
        WHERE r.orden_venta_id = $1`,
      [ordenVentaId],
    );
  }

  async findCliente(clienteId: string): Promise<Record<string, unknown> | null> {
    return this.findOne(`SELECT * FROM cliente WHERE id = $1`, [clienteId]);
  }

  async updateSaldoCliente(clienteId: string, delta: number): Promise<void> {
    await this.db.query(
      `UPDATE cliente SET saldo_pendiente = GREATEST(saldo_pendiente + $2, 0), updated_at = now() WHERE id = $1`,
      [clienteId, delta],
    );
  }

  // --- Despachos ---
  async createDespacho(input: {
    codigo: string;
    ordenVentaId: string;
    almacenId: string;
    usuarioId: string;
    transportista?: string | null;
    numeroGuia?: string | null;
  }): Promise<Record<string, unknown>> {
    const row = await this.findOne<Record<string, unknown>>(
      `INSERT INTO despacho (codigo, orden_venta_id, almacen_id, usuario_id, transportista, numero_guia)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [input.codigo, input.ordenVentaId, input.almacenId, input.usuarioId, input.transportista ?? null, input.numeroGuia ?? null],
    );
    return row!;
  }

  async addDetalleDespacho(input: {
    despachoId: string;
    detalleOrdenId: string;
    productoId: string;
    cantidad: number;
  }): Promise<void> {
    await this.db.query(
      `INSERT INTO detalle_despacho (despacho_id, detalle_orden_id, producto_id, cantidad)
       VALUES ($1, $2, $3, $4)`,
      [input.despachoId, input.detalleOrdenId, input.productoId, input.cantidad],
    );
  }

  async incrementCantidadDespachada(detalleOrdenId: string, cantidad: number): Promise<void> {
    await this.db.query(
      `UPDATE detalle_orden_venta SET cantidad_despachada = cantidad_despachada + $2 WHERE id = $1`,
      [detalleOrdenId, cantidad],
    );
  }

  async listDespachos(): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `SELECT d.*, ov.codigo AS orden_codigo
         FROM despacho d
         JOIN orden_venta ov ON ov.id = d.orden_venta_id
        ORDER BY d.fecha_despacho DESC`,
    );
  }

  // --- Envíos ---
  async createEnvio(input: {
    despachoId: string;
    codigo: string;
    empresaTransporte?: string | null;
    numeroSeguimiento?: string | null;
    direccionEntrega: string;
    costoEnvio: number;
  }): Promise<Record<string, unknown>> {
    const row = await this.findOne<Record<string, unknown>>(
      `INSERT INTO envio (despacho_id, codigo, empresa_transporte, numero_seguimiento, direccion_entrega, costo_envio)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [
        input.despachoId,
        input.codigo,
        input.empresaTransporte ?? null,
        input.numeroSeguimiento ?? null,
        input.direccionEntrega,
        input.costoEnvio,
      ],
    );
    return row!;
  }

  async listEnvios(): Promise<Array<Record<string, unknown>>> {
    return this.findAll(`SELECT * FROM envio ORDER BY created_at DESC`);
  }

  // --- Facturas ---
  async createFactura(input: {
    codigo: string;
    ordenVentaId?: string | null;
    clienteId: string;
    usuarioId: string;
    fechaVencimiento: string;
  }): Promise<Record<string, unknown>> {
    const row = await this.findOne<Record<string, unknown>>(
      `INSERT INTO factura (codigo, orden_venta_id, cliente_id, usuario_id, fecha_vencimiento)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [input.codigo, input.ordenVentaId ?? null, input.clienteId, input.usuarioId, input.fechaVencimiento],
    );
    return row!;
  }

  async addDetalleFactura(input: {
    facturaId: string;
    productoId: string;
    cantidad: number;
    precioUnitario: number;
    descuentoPct: number;
    impuestoPct: number;
    subtotal: number;
  }): Promise<void> {
    await this.db.query(
      `INSERT INTO detalle_factura (factura_id, producto_id, cantidad, precio_unitario, descuento_pct, impuesto_pct, subtotal)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        input.facturaId,
        input.productoId,
        input.cantidad,
        input.precioUnitario,
        input.descuentoPct,
        input.impuestoPct,
        input.subtotal,
      ],
    );
  }

  async recalcTotalesFactura(facturaId: string): Promise<void> {
    await this.db.query(
      `UPDATE factura f SET
         subtotal = t.subtotal,
         impuestos = t.impuestos,
         descuento = t.descuento,
         total = t.subtotal + t.impuestos - t.descuento,
         saldo_pendiente = t.subtotal + t.impuestos - t.descuento,
         updated_at = now()
       FROM (
         SELECT
           COALESCE(SUM(cantidad * precio_unitario), 0) AS subtotal,
           COALESCE(SUM(cantidad * precio_unitario * impuesto_pct / 100), 0) AS impuestos,
           COALESCE(SUM(cantidad * precio_unitario * descuento_pct / 100), 0) AS descuento
         FROM detalle_factura WHERE factura_id = $1
       ) t
       WHERE f.id = $1`,
      [facturaId],
    );
  }

  async listFacturas(): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `SELECT f.*, c.razon_social AS cliente_nombre
         FROM factura f
         JOIN cliente c ON c.id = f.cliente_id
        ORDER BY f.fecha_emision DESC, f.codigo DESC`,
    );
  }

  async findFactura(id: string): Promise<Record<string, unknown> | null> {
    return this.findOne(`SELECT * FROM factura WHERE id = $1`, [id]);
  }

  // --- Pagos ---
  async createPago(input: {
    codigo: string;
    clienteId: string;
    usuarioId: string;
    metodo: string;
    monto: number;
    referencia?: string | null;
  }): Promise<Record<string, unknown>> {
    const row = await this.findOne<Record<string, unknown>>(
      `INSERT INTO pago (codigo, cliente_id, usuario_id, metodo, monto, referencia)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [input.codigo, input.clienteId, input.usuarioId, input.metodo, input.monto, input.referencia ?? null],
    );
    return row!;
  }

  async createAplicacionPago(input: {
    pagoId: string;
    facturaId: string;
    montoAplicado: number;
  }): Promise<void> {
    await this.db.query(
      `INSERT INTO aplicacion_pago (pago_id, factura_id, monto_aplicado)
       VALUES ($1, $2, $3)`,
      [input.pagoId, input.facturaId, input.montoAplicado],
    );
  }

  async aplicarPagoAFactura(facturaId: string, monto: number): Promise<void> {
    await this.db.query(
      `UPDATE factura SET
         saldo_pendiente = GREATEST(saldo_pendiente - $2, 0),
         estado = CASE
           WHEN saldo_pendiente - $2 <= 0 THEN 'PAGADA'
           ELSE 'PARCIAL'
         END,
         updated_at = now()
       WHERE id = $1`,
      [facturaId, monto],
    );
  }

  async listPagos(): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `SELECT p.*, c.razon_social AS cliente_nombre
         FROM pago p
         JOIN cliente c ON c.id = p.cliente_id
        ORDER BY p.fecha_pago DESC`,
    );
  }

  // --- Reportes / KPIs ---
  async ventasPorProducto(fechaDesde?: string): Promise<Array<{ productoId: string; sku: string; nombre: string; cantidad: number; ingreso: number }>> {
    const rows = await this.findAll<{
      producto_id: string;
      sku: string;
      nombre: string;
      cantidad: string;
      ingreso: string;
    }>(
      `SELECT df.producto_id,
              p.sku,
              p.nombre,
              SUM(df.cantidad) AS cantidad,
              SUM(df.cantidad * df.precio_unitario * (1 - df.descuento_pct / 100)) AS ingreso
         FROM detalle_factura df
         JOIN factura f ON f.id = df.factura_id
         JOIN producto p ON p.id = df.producto_id
        WHERE ($1::date IS NULL OR f.fecha_emision >= $1::date)
          AND f.estado <> 'ANULADA'
        GROUP BY df.producto_id, p.sku, p.nombre
        ORDER BY ingreso DESC`,
      [fechaDesde ?? null],
    );
    return rows.map((r) => ({
      productoId: r.producto_id,
      sku: r.sku,
      nombre: r.nombre,
      cantidad: mapNumber(r.cantidad),
      ingreso: mapNumber(r.ingreso),
    }));
  }
}
