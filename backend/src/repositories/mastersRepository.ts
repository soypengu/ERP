import { BaseRepository, mapNumber } from './baseRepository';
import type { Queryable } from '../shared/types';

export class MastersRepository extends BaseRepository {
  constructor(db: Queryable) {
    super(db);
  }

  // --- Categorías (recursivas) ---
  async listCategorias(): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `SELECT id, parent_id, codigo, nombre, descripcion, nivel, activo
         FROM categoria ORDER BY nivel, nombre`,
    );
  }

  async arbolCategorias(): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `WITH RECURSIVE arbol AS (
         SELECT id, parent_id, codigo, nombre, nivel, 0 AS profundidad
           FROM categoria WHERE parent_id IS NULL
         UNION ALL
         SELECT c.id, c.parent_id, c.codigo, c.nombre, c.nivel, a.profundidad + 1
           FROM categoria c
           JOIN arbol a ON c.parent_id = a.id
       )
       SELECT * FROM arbol ORDER BY profundidad, nombre`,
    );
  }

  // --- Productos ---
  async listProductos(filtro: { sku?: string; nombre?: string; categoriaId?: string } = {}): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `SELECT p.id, p.sku, p.codigo_barras, p.nombre, p.descripcion, p.unidad_medida,
              p.precio_venta, p.costo_estandar, p.impuesto_pct, p.estado, p.categoria_id,
              c.nombre AS categoria_nombre
         FROM producto p
         LEFT JOIN categoria c ON c.id = p.categoria_id
        WHERE ($1::text IS NULL OR p.sku ILIKE '%' || $1 || '%')
          AND ($2::text IS NULL OR p.nombre ILIKE '%' || $2 || '%')
          AND ($3::uuid IS NULL OR p.categoria_id = $3::uuid)
        ORDER BY p.nombre`,
      [filtro.sku ?? null, filtro.nombre ?? null, filtro.categoriaId ?? null],
    );
  }

  async findProductoById(id: string): Promise<Record<string, unknown> | null> {
    return this.findOne(`SELECT * FROM producto WHERE id = $1`, [id]);
  }

  async createProducto(data: {
    categoriaId: string | null;
    sku: string;
    codigoBarras: string;
    nombre: string;
    descripcion?: string;
    unidadMedida: string;
    precioVenta: number;
    costoEstandar: number;
    impuestoPct: number;
  }): Promise<Record<string, unknown>> {
    const row = await this.findOne<Record<string, unknown>>(
      `INSERT INTO producto (categoria_id, sku, codigo_barras, nombre, descripcion, unidad_medida, precio_venta, costo_estandar, impuesto_pct)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        data.categoriaId,
        data.sku,
        data.codigoBarras,
        data.nombre,
        data.descripcion ?? null,
        data.unidadMedida,
        data.precioVenta,
        data.costoEstandar,
        data.impuestoPct,
      ],
    );
    return row!;
  }

  // --- Proveedores ---
  async listProveedores(): Promise<Array<Record<string, unknown>>> {
    return this.findAll(`SELECT * FROM proveedor ORDER BY razon_social`);
  }

  async createProveedor(data: {
    codigo: string;
    razonSocial: string;
    nit: string;
    email?: string;
    telefono?: string;
    ciudad?: string;
    pais?: string;
    diasCredito: number;
    limiteCredito: number;
  }): Promise<Record<string, unknown>> {
    const row = await this.findOne<Record<string, unknown>>(
      `INSERT INTO proveedor (codigo, razon_social, nit, email, telefono, ciudad, pais, dias_credito, limite_credito)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        data.codigo,
        data.razonSocial,
        data.nit,
        data.email ?? null,
        data.telefono ?? null,
        data.ciudad ?? null,
        data.pais ?? null,
        data.diasCredito,
        data.limiteCredito,
      ],
    );
    return row!;
  }

  // --- Clientes ---
  async listClientes(): Promise<Array<Record<string, unknown>>> {
    return this.findAll(`SELECT * FROM cliente ORDER BY razon_social`);
  }

  async createCliente(data: {
    codigo: string;
    razonSocial: string;
    nit: string;
    email?: string;
    telefono?: string;
    ciudad?: string;
    zonaEntrega: string;
    limiteCredito: number;
    diasCredito: number;
  }): Promise<Record<string, unknown>> {
    const row = await this.findOne<Record<string, unknown>>(
      `INSERT INTO cliente (codigo, razon_social, nit, email, telefono, ciudad, zona_entrega, limite_credito, dias_credito)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        data.codigo,
        data.razonSocial,
        data.nit,
        data.email ?? null,
        data.telefono ?? null,
        data.ciudad ?? null,
        data.zonaEntrega,
        data.limiteCredito,
        data.diasCredito,
      ],
    );
    return row!;
  }

  // --- Almacenes ---
  async listAlmacenes(): Promise<Array<Record<string, unknown>>> {
    return this.findAll(`SELECT * FROM almacen ORDER BY nombre`);
  }
}
