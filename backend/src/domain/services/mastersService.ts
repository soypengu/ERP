import { db } from '../../shared/db';
import { businessRules } from '../validationStrategy';
import { UnitOfWork } from '../unitOfWork';
import { MastersRepository } from '../../repositories/mastersRepository';
import { demoStore } from '../../repositories/demoStore';
import { NotFoundError } from '../../shared/errors';
import type { AuthUser } from '../../shared/types';

function demoEnabled(): boolean {
  return db.isDemoMode;
}

export class MastersService {
  async listCategorias() {
    if (demoEnabled()) return demoStore.categorias;
    return new MastersRepository(db.asQueryable()).listCategorias();
  }

  async arbolCategorias() {
    if (demoEnabled()) return demoStore.categorias;
    return new MastersRepository(db.asQueryable()).arbolCategorias();
  }

  async listProductos(filtro: { sku?: string; nombre?: string; categoriaId?: string } = {}) {
    if (demoEnabled()) {
      return demoStore.productos
        .filter((p) => {
          const okSku = !filtro.sku || p.sku.toLowerCase().includes(filtro.sku.toLowerCase());
          const okNombre = !filtro.nombre || p.nombre.toLowerCase().includes(filtro.nombre.toLowerCase());
          const okCat = !filtro.categoriaId || p.categoriaId === filtro.categoriaId;
          return okSku && okNombre && okCat;
        })
        .map((p) => {
          const categoria = demoStore.categorias.find((c) => c.id === p.categoriaId);
          return {
            ...p,
            codigo_barras: p.codigoBarras,
            precio_venta: p.precioVenta,
            costo_estandar: p.costoEstandar,
            impuesto_pct: p.impuestoPct,
            unidad_medida: p.unidadMedida,
            categoria_id: p.categoriaId,
            categoria_nombre: categoria?.nombre ?? '',
            categoriaNombre: categoria?.nombre ?? '',
          };
        });
    }
    return new MastersRepository(db.asQueryable()).listProductos(filtro);
  }

  /** RC-01 se valida antes de insertar, dentro de la transacción. */
  async createProducto(
    data: {
      categoriaId: string | null;
      sku: string;
      codigoBarras: string;
      nombre: string;
      descripcion?: string;
      unidadMedida: string;
      precioVenta: number;
      costoEstandar: number;
      impuestoPct: number;
    },
    user: AuthUser,
  ) {
    if (demoEnabled()) {
      const exists = demoStore.productos.find(
        (p) => p.sku === data.sku || p.codigoBarras === data.codigoBarras,
      );
      if (exists) {
        await businessRules.validate('RC-01', {
          tx: {
            query: async () => ({
              rows: [{ id: exists.id, sku: exists.sku, codigo_barras: exists.codigoBarras }],
              rowCount: 1,
            }),
          },
          payload: { sku: data.sku, codigoBarras: data.codigoBarras },
        });
      }
      const nuevo = {
        id: crypto.randomUUID(),
        categoriaId: data.categoriaId,
        sku: data.sku,
        codigoBarras: data.codigoBarras,
        nombre: data.nombre,
        descripcion: data.descripcion ?? '',
        unidadMedida: data.unidadMedida,
        precioVenta: data.precioVenta,
        costoEstandar: data.costoEstandar,
        impuestoPct: data.impuestoPct,
        estado: 'ACTIVO',
      };
      demoStore.productos.push(nuevo);
      return nuevo;
    }

    return UnitOfWork.run(async (uow) => {
      await businessRules.validate('RC-01', {
        tx: uow.tx,
        payload: { sku: data.sku, codigoBarras: data.codigoBarras },
      });
      const repo = new MastersRepository(uow.tx);
      const producto = await repo.createProducto(data);
      await uow.query(
        `INSERT INTO evento_auditoria (entidad, entidad_id, accion, usuario_id, valores_nuevos)
         VALUES ('producto', $1, 'CREATE', $2, $3)`,
        [producto.id, user.sub, JSON.stringify(data)],
      );
      return producto;
    });
  }

  async listProveedores() {
    if (demoEnabled()) return demoStore.proveedores;
    return new MastersRepository(db.asQueryable()).listProveedores();
  }

  async updateProducto(
    id: string,
    input: {
      nombre?: string;
      descripcion?: string;
      precioVenta?: number;
      costoEstandar?: number;
      estado?: string;
    },
    user: AuthUser,
  ) {
    if (demoEnabled()) {
      const idx = demoStore.productos.findIndex((p) => p.id === id);
      if (idx >= 0) {
        demoStore.productos[idx] = {
          ...demoStore.productos[idx],
          ...input,
          estado: input.estado ?? demoStore.productos[idx].estado,
        };
        return demoStore.productos[idx];
      }
      return { id, ...input };
    }
    return UnitOfWork.run(async (uow) => {
      const prev = await uow.query(`SELECT * FROM producto WHERE id = $1`, [id]);
      if (prev.rows.length === 0) throw new NotFoundError('Producto', id);
      await uow.query(
        `UPDATE producto SET
           nombre = COALESCE($2, nombre),
           descripcion = COALESCE($3, descripcion),
           precio_venta = COALESCE($4, precio_venta),
           costo_estandar = COALESCE($5, costo_estandar),
           estado = COALESCE($6, estado),
           updated_at = now()
         WHERE id = $1`,
        [
          id,
          input.nombre ?? null,
          input.descripcion ?? null,
          input.precioVenta ?? null,
          input.costoEstandar ?? null,
          input.estado ?? null,
        ],
      );
      await uow.query(
        `INSERT INTO evento_auditoria (entidad, entidad_id, accion, usuario_id, valores_anteriores, valores_nuevos)
         VALUES ('producto', $1, 'UPDATE', $2, $3, $4)`,
        [id, user.sub, JSON.stringify(prev.rows[0]), JSON.stringify(input)],
      );
      return { id, ...input };
    });
  }

  async updateProveedor(
    id: string,
    input: {
      razonSocial?: string;
      email?: string;
      diasCredito?: number;
      limiteCredito?: number;
      estado?: string;
    },
  ) {
    if (demoEnabled()) {
      const idx = demoStore.proveedores.findIndex((p) => p.id === id);
      if (idx >= 0) {
        demoStore.proveedores[idx] = { ...demoStore.proveedores[idx], ...input };
        return demoStore.proveedores[idx];
      }
      return { id, ...input };
    }
    const { rows } = await db.query(
      `UPDATE proveedor SET
         razon_social = COALESCE($2, razon_social),
         email = COALESCE($3, email),
         dias_credito = COALESCE($4, dias_credito),
         limite_credito = COALESCE($5, limite_credito),
         estado = COALESCE($6, estado),
         updated_at = now()
       WHERE id = $1
       RETURNING *`,
      [
        id,
        input.razonSocial ?? null,
        input.email ?? null,
        input.diasCredito ?? null,
        input.limiteCredito ?? null,
        input.estado ?? null,
      ],
    );
    return rows[0] ?? { id, ...input };
  }

  async updateCliente(
    id: string,
    input: {
      razonSocial?: string;
      email?: string;
      zonaEntrega?: string;
      limiteCredito?: number;
      diasCredito?: number;
      estado?: string;
    },
  ) {
    if (demoEnabled()) {
      const idx = demoStore.clientes.findIndex((c) => c.id === id);
      if (idx >= 0) {
        demoStore.clientes[idx] = { ...demoStore.clientes[idx], ...input };
        return demoStore.clientes[idx];
      }
      return { id, ...input };
    }
    const { rows } = await db.query(
      `UPDATE cliente SET
         razon_social = COALESCE($2, razon_social),
         email = COALESCE($3, email),
         zona_entrega = COALESCE($4, zona_entrega),
         limite_credito = COALESCE($5, limite_credito),
         dias_credito = COALESCE($6, dias_credito),
         estado = COALESCE($7, estado),
         updated_at = now()
       WHERE id = $1
       RETURNING *`,
      [
        id,
        input.razonSocial ?? null,
        input.email ?? null,
        input.zonaEntrega ?? null,
        input.limiteCredito ?? null,
        input.diasCredito ?? null,
        input.estado ?? null,
      ],
    );
    return rows[0] ?? { id, ...input };
  }

  async createProveedor(data: Parameters<MastersRepository['createProveedor']>[0]) {
    if (demoEnabled()) {
      const nuevo = { ...data, id: crypto.randomUUID(), estado: 'ACTIVO' };
      demoStore.proveedores.push(nuevo as never);
      return nuevo;
    }
    return new MastersRepository(db.asQueryable()).createProveedor(data);
  }

  async listClientes() {
    if (demoEnabled()) return demoStore.clientes;
    return new MastersRepository(db.asQueryable()).listClientes();
  }

  async createCliente(data: Parameters<MastersRepository['createCliente']>[0]) {
    if (demoEnabled()) {
      const nuevo = {
        ...data,
        id: crypto.randomUUID(),
        saldoPendiente: 0,
        estado: 'ACTIVO',
      };
      demoStore.clientes.push(nuevo as never);
      return nuevo;
    }
    return new MastersRepository(db.asQueryable()).createCliente(data);
  }

  async listAlmacenes() {
    if (demoEnabled()) return demoStore.almacenes;
    return new MastersRepository(db.asQueryable()).listAlmacenes();
  }
}

export const mastersService = new MastersService();
