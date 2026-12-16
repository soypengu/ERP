import { db } from '../../shared/db';
import { SalesRepository } from '../../repositories/salesRepository';
import { InventoryRepository } from '../../repositories/inventoryRepository';
import { demoStore } from '../../repositories/demoStore';
import type { AbcItem } from '../../shared/types';

function demoEnabled(): boolean {
  return db.isDemoMode;
}

/**
 * Reportes con programación funcional (map, filter, reduce).
 */
export class ReportsService {
  /**
   * Clasificación ABC por valor de venta:
   *  - A: acumulado ≤ 80%
   *  - B: acumulado ≤ 95%
   *  - C: resto
   * Implementado con map / filter / reduce puros.
   */
  async clasificacionAbc(fechaDesde?: string): Promise<AbcItem[]> {
    let ventas: Array<{ productoId: string; sku: string; nombre: string; cantidad: number; ingreso: number }>;

    if (demoEnabled()) {
      ventas = demoStore.ventasHistoricas.map((v) => {
        const producto = demoStore.productos.find((p) => p.id === v.productoId);
        return {
          productoId: v.productoId,
          sku: producto?.sku ?? '',
          nombre: producto?.nombre ?? '',
          cantidad: v.cantidadVendida,
          ingreso: v.ingreso,
        };
      });
    } else {
      const repo = new SalesRepository(db.asQueryable());
      ventas = await repo.ventasPorProducto(fechaDesde);
    }

    const conValor = ventas
      .filter((v) => v.ingreso > 0)
      .map((v) => ({ ...v, valor: v.ingreso }));

    const total = conValor.reduce((acc, v) => acc + v.valor, 0);
    if (total <= 0) {
      return [];
    }

    let acumulado = 0;
    return conValor.map((v) => {
      const participacion = v.valor / total;
      acumulado += participacion;
      const clase: 'A' | 'B' | 'C' =
        acumulado <= 0.8 ? 'A' : acumulado <= 0.95 ? 'B' : 'C';
      return {
        productoId: v.productoId,
        sku: v.sku,
        nombre: v.nombre,
        valor: Number(v.valor.toFixed(2)),
        participacion: Number((participacion * 100).toFixed(2)),
        acumulado: Number((acumulado * 100).toFixed(2)),
        clase,
      };
    });
  }

  /** KPIs generales del ERP (órdenes pendientes, cartera, inventario). */
  async kpis(): Promise<Record<string, unknown>> {
    const abc = await this.clasificacionAbc();
    const porClase = abc.reduce(
      (acc, item) => {
        acc[item.clase] = (acc[item.clase] ?? 0) + 1;
        return acc;
      },
      {} as Record<string, number>,
    );

    if (demoEnabled()) {
      const stockTotal = demoStore.existencias.reduce((acc, e) => acc + e.cantidadFisica, 0);
      const valorInventario = demoStore.existencias.reduce((acc, e) => {
        const p = demoStore.productos.find((x) => x.id === e.productoId);
        return acc + e.cantidadFisica * (p?.costoEstandar ?? 0);
      }, 0);
      const ordenesPendientes = demoStore.ordenes.filter((o) =>
        ['BORRADOR', 'ENVIADA', 'PARCIAL'].includes(String(o.estado)),
      ).length + demoStore.ordenesVenta.filter((o) =>
        ['BORRADOR', 'CONFIRMADA', 'EN_DESPACHO'].includes(String(o.estado)),
      ).length;
      const saldoCartera = demoStore.facturas.reduce(
        (acc, f) => acc + Number(f.saldo_pendiente ?? 0),
        0,
      );
      const ingresos = demoStore.ventasHistoricas.reduce((acc, v) => acc + v.ingreso, 0);
      return {
        modo: 'DEMO',
        productos: demoStore.productos.length,
        clientes: demoStore.clientes.length,
        proveedores: demoStore.proveedores.length,
        almacenes: demoStore.almacenes.length,
        stockTotal,
        valorInventario: Number(valorInventario.toFixed(2)),
        ordenesPendientes,
        saldoCartera: Number(saldoCartera.toFixed(2)),
        ingresos: Number(ingresos.toFixed(2)),
        clasificacionAbc: { total: abc.length, ...porClase },
      };
    }

    const invRepo = new InventoryRepository(db.asQueryable());
    const existencias = await invRepo.listExistencias();
    const stockTotal = existencias.reduce((acc, e) => acc + Number(e.cantidad_fisica ?? 0), 0);

    const salesRepo = new SalesRepository(db.asQueryable());
    const ordenes = await salesRepo.listOrdenesVenta();
    const facturas = await salesRepo.listFacturas();
    const ordenesPendientes = ordenes.filter((o) =>
      ['BORRADOR', 'CONFIRMADA', 'EN_DESPACHO'].includes(String(o.estado)),
    ).length;
    const saldoCartera = facturas.reduce((acc, f) => acc + Number(f.saldo_pendiente ?? 0), 0);

    return {
      modo: 'POSTGRES',
      existencias: existencias.length,
      stockTotal,
      ordenesPendientes,
      saldoCartera: Number(saldoCartera.toFixed(2)),
      clasificacionAbc: { total: abc.length, ...porClase },
    };
  }

  /** Listado de bajo stock (disponible ≤ stock mínimo) usando filter. */
  async bajoStock(): Promise<Array<Record<string, unknown>>> {
    if (demoEnabled()) {
      return demoStore.existencias
        .filter((e) => e.cantidadFisica - e.cantidadReservada <= e.stockMinimo)
        .map((e) => {
          const producto = demoStore.productos.find((p) => p.id === e.productoId);
          return {
            productoId: e.productoId,
            sku: producto?.sku ?? '',
            nombre: producto?.nombre ?? '',
            disponible: e.cantidadFisica - e.cantidadReservada,
            stockMinimo: e.stockMinimo,
          };
        });
    }
    const invRepo = new InventoryRepository(db.asQueryable());
    const existencias = await invRepo.listExistencias();
    return existencias
      .filter((e) => Number(e.disponible ?? 0) <= Number(e.stock_minimo ?? 0))
      .map((e) => ({
        productoId: e.producto_id,
        sku: e.sku,
        nombre: e.producto_nombre,
        disponible: e.disponible,
        stockMinimo: e.stock_minimo,
        almacen: e.almacen_nombre,
      }));
  }

  /** Resumen financiero simple. */
  async resumenFinanciero(): Promise<Record<string, unknown>> {
    if (demoEnabled()) {
      const ingreso = demoStore.ventasHistoricas.reduce((acc, v) => acc + v.ingreso, 0);
      const costo = demoStore.ventasHistoricas.reduce((acc, v) => {
        const p = demoStore.productos.find((x) => x.id === v.productoId);
        return acc + v.cantidadVendida * (p?.costoEstandar ?? 0);
      }, 0);
      return {
        modo: 'DEMO',
        ingresos: Number(ingreso.toFixed(2)),
        costos: Number(costo.toFixed(2)),
        margen: Number((ingreso - costo).toFixed(2)),
        margenPct: ingreso > 0 ? Number((((ingreso - costo) / ingreso) * 100).toFixed(2)) : 0,
      };
    }
    return { modo: 'POSTGRES', mensaje: 'Consulte /api/accounting para detalle contable' };
  }
}

export const reportsService = new ReportsService();
