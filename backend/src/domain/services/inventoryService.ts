import { db } from '../../shared/db';
import { businessRules } from '../validationStrategy';
import { UnitOfWork } from '../unitOfWork';
import { InventoryRepository } from '../../repositories/inventoryRepository';
import { demoStore } from '../../repositories/demoStore';
import type { AuthUser } from '../../shared/types';

function demoEnabled(): boolean {
  return db.isDemoMode;
}

/** Mapea sede → almacenes permitidos. */
const SEDE_ALMACENES: Record<string, string[]> = {
  CENTRAL: ['80000000-0000-4000-8000-000000000001'],
  LOGISTICA: ['80000000-0000-4000-8000-000000000002'],
  COMERCIAL: ['80000000-0000-4000-8000-000000000003'],
};

export class InventoryService {
  /**
   * Existencias con campos normalizados snake_case (como el SQL real):
   * sku, producto_nombre, almacen_nombre, cantidad_fisica, cantidad_reservada, disponible, sede.
   */
  async listExistencias(filtro: { productoId?: string; almacenId?: string; sede?: string } = {}) {
    if (demoEnabled()) {
      const almacenesSede = filtro.sede ? SEDE_ALMACENES[filtro.sede] : null;
      return demoStore.existencias
        .filter((e) => {
          const okP = !filtro.productoId || e.productoId === filtro.productoId;
          const okA = !filtro.almacenId || e.almacenId === filtro.almacenId;
          const okSede = !almacenesSede || almacenesSede.includes(e.almacenId);
          return okP && okA && okSede;
        })
        .map((e) => {
          const producto = demoStore.productos.find((p) => p.id === e.productoId);
          const almacen = demoStore.almacenes.find((a) => a.id === e.almacenId);
          const disponible = e.cantidadFisica - e.cantidadReservada;
          return {
            id: e.id,
            producto_id: e.productoId,
            almacen_id: e.almacenId,
            cantidad_fisica: e.cantidadFisica,
            cantidad_reservada: e.cantidadReservada,
            stock_minimo: e.stockMinimo,
            stock_maximo: e.stockMaximo,
            ubicacion: e.ubicacion,
            disponible,
            sku: producto?.sku ?? '',
            producto_nombre: producto?.nombre ?? '',
            almacen_nombre: almacen?.nombre ?? '',
            sede: almacen?.sede ?? '',
            // aliases camelCase por compatibilidad
            cantidadFisica: e.cantidadFisica,
            cantidadReservada: e.cantidadReservada,
            productoNombre: producto?.nombre ?? '',
            almacenNombre: almacen?.nombre ?? '',
          };
        });
    }
    return new InventoryRepository(db.asQueryable()).listExistencias(filtro);
  }

  /**
   * Ajuste de stock con validación RC-06 (disponible = física - reservada ≥ 0).
   * Transacción ACID: movimiento + actualización de existencia + auditoría.
   */
  async registrarMovimiento(
    input: {
      productoId: string;
      almacenId: string;
      tipo: 'ENTRADA' | 'SALIDA' | 'AJUSTE_POSITIVO' | 'AJUSTE_NEGATIVO';
      cantidad: number;
      costoUnitario?: number;
      motivo?: string;
      referenciaTipo?: string;
      referenciaId?: string;
    },
    user: AuthUser,
  ) {
    const delta = input.tipo === 'ENTRADA' || input.tipo === 'AJUSTE_POSITIVO' ? input.cantidad : -input.cantidad;

    if (demoEnabled()) {
      const e = demoStore.existencias.find(
        (x) => x.productoId === input.productoId && x.almacenId === input.almacenId,
      );
      const actual = e?.cantidadFisica ?? 0;
      const reservada = e?.cantidadReservada ?? 0;
      const nueva = actual + delta;
      await businessRules.validate('RC-06', {
        tx: { query: async () => ({ rows: [], rowCount: 0 }) },
        payload: {
          existencias: [
            {
              productoId: input.productoId,
              almacenId: input.almacenId,
              cantidadFisica: actual,
              cantidadReservada: reservada,
              delta,
            },
          ],
        },
      });
      if (e) {
        e.cantidadFisica = nueva;
      } else {
        demoStore.existencias.push({
          id: crypto.randomUUID(),
          productoId: input.productoId,
          almacenId: input.almacenId,
          cantidadFisica: nueva,
          cantidadReservada: 0,
          stockMinimo: 0,
          stockMaximo: 0,
          ubicacion: null,
        });
      }
      const mov = {
        id: crypto.randomUUID(),
        productoId: input.productoId,
        almacenId: input.almacenId,
        tipo: input.tipo,
        cantidad: input.cantidad,
        saldoAnterior: actual,
        saldoResultante: nueva,
        costoUnitario: input.costoUnitario ?? 0,
        referenciaTipo: input.referenciaTipo ?? null,
        referenciaId: input.referenciaId ?? null,
        motivo: input.motivo ?? null,
        fecha: new Date().toISOString(),
      };
      demoStore.movimientos.push(mov);
      return mov;
    }

    return UnitOfWork.run(async (uow) => {
      const repo = new InventoryRepository(uow.tx);
      const actual = await repo.findExistencia(input.productoId, input.almacenId);
      const fisica = Number(actual?.cantidad_fisica ?? 0);
      const reservada = Number(actual?.cantidad_reservada ?? 0);

      await businessRules.validate('RC-06', {
        tx: uow.tx,
        payload: {
          existencias: [
            {
              productoId: input.productoId,
              almacenId: input.almacenId,
              cantidadFisica: fisica,
              cantidadReservada: reservada,
              delta,
            },
          ],
        },
      });

      const saldoResultante = fisica + delta;
      await repo.upsertExistencia({
        productoId: input.productoId,
        almacenId: input.almacenId,
        deltaFisica: delta,
      });
      await repo.createMovimiento({
        productoId: input.productoId,
        almacenId: input.almacenId,
        tipo: input.tipo,
        cantidad: input.cantidad,
        saldoAnterior: fisica,
        saldoResultante,
        costoUnitario: input.costoUnitario ?? 0,
        referenciaTipo: input.referenciaTipo ?? null,
        referenciaId: input.referenciaId ?? null,
        motivo: input.motivo ?? null,
        usuarioId: user.sub,
      });
      await uow.query(
        `INSERT INTO evento_auditoria (entidad, entidad_id, accion, usuario_id, valores_nuevos)
         VALUES ('movimiento_inventario', gen_random_uuid(), 'CREATE', $1, $2)`,
        [user.sub, JSON.stringify(input)],
      );
      return { saldoAnterior: fisica, saldoResultante, delta };
    });
  }

  async listMovimientos(filtro: { productoId?: string; limit?: number } = {}) {
    if (demoEnabled()) {
      return demoStore.movimientos
        .filter((m) => !filtro.productoId || m.productoId === filtro.productoId)
        .slice(0, filtro.limit ?? 100);
    }
    return new InventoryRepository(db.asQueryable()).listMovimientos(filtro);
  }

  async listConteos() {
    if (demoEnabled()) return [];
    return new InventoryRepository(db.asQueryable()).listConteos();
  }

  async crearConteo(input: {
    almacenId: string;
    codigo: string;
    fechaPlanificada: string;
    responsableId?: string;
    detalles: Array<{ productoId: string; cantidadSistema: number; cantidadFisica: number }>;
  }) {
    if (demoEnabled()) {
      return { ...input, id: crypto.randomUUID(), estado: 'BORRADOR', modo: 'DEMO' };
    }
    return UnitOfWork.run(async (uow) => {
      const repo = new InventoryRepository(uow.tx);
      const conteo = await repo.createConteo({
        almacenId: input.almacenId,
        codigo: input.codigo,
        fechaPlanificada: input.fechaPlanificada,
        responsableId: input.responsableId ?? null,
      });
      for (const d of input.detalles) {
        await repo.addDetalleConteo({
          conteoId: String(conteo.id),
          productoId: d.productoId,
          cantidadSistema: d.cantidadSistema,
          cantidadFisica: d.cantidadFisica,
        });
      }
      return conteo;
    });
  }
}

export const inventoryService = new InventoryService();
