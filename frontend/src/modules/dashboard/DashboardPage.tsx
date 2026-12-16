import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarCheck,
  ClipboardList,
  DollarSign,
  FileText,
  Package,
  Receipt,
  ShoppingCart,
  TrendingUp,
  Truck,
  Users,
  Wallet,
} from 'lucide-react';
import type { ComponentType } from 'react';
import { api, endpoints } from '../../services/api';
import { useAuth } from '../../shared/AuthProvider';
import { AuthGuard } from '../../shared/AuthGuard';
import { ReportExporter } from '../../shared/ReportExporter';
import type { AbcItem } from '../../types/contracts';

interface StockRow {
  sku?: string;
  producto_nombre?: string;
  disponible?: number | string;
  stock_minimo?: number | string;
  almacen_nombre?: string;
  sede?: string;
}

function aNumero(v: unknown): number {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function fmtMoney(n: number): string {
  return `$${n.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

interface TarjetaKpi {
  id: string;
  etiqueta: string;
  valor: string;
  detalle: string;
  icono: ComponentType<{ className?: string }>;
  tono: 'brand' | 'emerald' | 'amber' | 'rose' | 'slate' | 'violet';
}

const TONOS: Record<string, string> = {
  brand: 'bg-brand-50 text-brand-700 border-brand-100',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  amber: 'bg-amber-50 text-amber-700 border-amber-100',
  rose: 'bg-rose-50 text-rose-700 border-rose-100',
  slate: 'bg-slate-50 text-slate-700 border-slate-200',
  violet: 'bg-violet-50 text-violet-700 border-violet-100',
};

/**
 * Dashboard Ejecutivo — tarjetas KPI dinámicas según el rol activo.
 * Sin códigos técnicos de permisos: solo se renderiza lo que corresponde al rol.
 */
export function DashboardPage() {
  const { session, sede, tienePermiso } = useAuth();
  const rol = (session?.roles ?? []).includes('ADMIN')
    ? 'ADMIN'
    : (session?.roles ?? [])[0] ?? 'ADMIN';

  const [kpis, setKpis] = useState<Record<string, unknown> | null>(null);
  const [abc, setAbc] = useState<AbcItem[]>([]);
  const [stock, setStock] = useState<StockRow[]>([]);
  const [compras, setCompras] = useState<{ req: number; ocPend: number; recPend: number }>({ req: 0, ocPend: 0, recPend: 0 });
  const [ventas, setVentas] = useState<{ cotAbiertas: number; pedPend: number; despachos: number }>({ cotAbiertas: 0, pedPend: 0, despachos: 0 });
  const [finanzas, setFinanzas] = useState<{ cxp: number; balance: number }>({ cxp: 0, balance: 0 });
  const [rrhh, setRrhh] = useState<{ empleados: number; vacPend: number; nomina: number; presupuesto: number }>({ empleados: 0, vacPend: 0, nomina: 0, presupuesto: 0 });
  const [alertas, setAlertas] = useState<StockRow[]>([]);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    let cancelado = false;

    async function cargar() {
      setCargando(true);
      try {
        const jobs: Record<string, Promise<unknown>> = {};

        if (tienePermiso('REPORTS_READ') || rol === 'ADMIN') {
          jobs.kpis = api.get<Record<string, unknown>>(endpoints.reports.kpis).catch(() => ({}));
          jobs.abc = api.get<{ items: AbcItem[] } | AbcItem[]>(endpoints.reports.abc).catch(() => []);
        }
        if (tienePermiso('INVENTORY_READ')) {
          jobs.stock = api.get<StockRow[]>(`${endpoints.inventory.stock}?sede=${sede}`).catch(() => []);
          jobs.lowStock = api.get<StockRow[]>(endpoints.reports.lowStock).catch(() => []);
        }
        if (tienePermiso('PURCHASES_READ')) {
          jobs.req = api.get<unknown[]>(endpoints.purchases.requisitions).catch(() => []);
          jobs.oc = api.get<unknown[]>(endpoints.purchases.orders).catch(() => []);
          jobs.rec = api.get<unknown[]>(endpoints.purchases.receipts).catch(() => []);
        }
        if (tienePermiso('SALES_READ')) {
          jobs.cot = api.get<unknown[]>(endpoints.sales.quotes).catch(() => []);
          jobs.ov = api.get<unknown[]>(endpoints.sales.orders).catch(() => []);
          jobs.fac = api.get<unknown[]>(endpoints.sales.invoices).catch(() => []);
        }
        if (tienePermiso('ACCOUNTING_READ')) {
          jobs.cxp = api.get<unknown[]>(endpoints.accounting.payables).catch(() => []);
          jobs.asientos = api.get<unknown[]>(endpoints.accounting.journalEntries).catch(() => []);
        }
        if (tienePermiso('HR_READ')) {
          jobs.emp = api.get<unknown[]>(endpoints.hr.employees).catch(() => []);
          jobs.vac = api.get<unknown[]>(endpoints.hr.vacations).catch(() => []);
          jobs.nom = api.get<unknown[]>(endpoints.hr.payrolls).catch(() => []);
          jobs.budgets = api.get<unknown[]>(endpoints.hr.budgets).catch(() => []);
        }

        const claves = Object.keys(jobs);
        const resultados = await Promise.all(claves.map((k) => jobs[k]));
        if (cancelado) return;

        const data: Record<string, unknown> = {};
        claves.forEach((k, i) => {
          data[k] = resultados[i];
        });

        if (data.kpis) setKpis(data.kpis as Record<string, unknown>);
        if (data.abc) {
          const raw = data.abc as { items?: AbcItem[] } | AbcItem[];
          setAbc(Array.isArray(raw) ? raw : (raw.items ?? []));
        }
        if (data.stock) {
          const rows = (data.stock as StockRow[]).map((s) => ({
            ...s,
            producto_nombre: s.producto_nombre ?? '',
            disponible: aNumero(s.disponible),
            stock_minimo: aNumero(s.stock_minimo),
          }));
          setStock(rows);
          setAlertas(rows.filter((s) => s.stock_minimo > 0 && s.disponible <= s.stock_minimo));
        }
        if (data.req || data.oc || data.rec) {
          const req = (data.req as unknown[]) ?? [];
          const oc = (data.oc as unknown[]) ?? [];
          const rec = (data.rec as unknown[]) ?? [];
          setCompras({
            req: req.filter((r) => String((r as Record<string, unknown>).estado) === 'ENVIADA' || String((r as Record<string, unknown>).estado) === 'BORRADOR').length,
            ocPend: oc.filter((o) => ['BORRADOR', 'ENVIADA', 'PARCIAL'].includes(String((o as Record<string, unknown>).estado))).length,
            recPend: rec.filter((r) => String((r as Record<string, unknown>).estado) === 'BORRADOR').length,
          });
        }
        if (data.cot || data.ov) {
          const cot = (data.cot as unknown[]) ?? [];
          const ov = (data.ov as unknown[]) ?? [];
          setVentas({
            cotAbiertas: cot.filter((c) => ['BORRADOR', 'ENVIADA'].includes(String((c as Record<string, unknown>).estado))).length,
            pedPend: ov.filter((o) => ['BORRADOR', 'CONFIRMADA', 'EN_DESPACHO'].includes(String((o as Record<string, unknown>).estado))).length,
            despachos: ov.filter((o) => String((o as Record<string, unknown>).estado) === 'EN_DESPACHO').length,
          });
        }
        if (data.cxp || data.asientos) {
          const cxp = ((data.cxp as unknown[]) ?? []) as Array<Record<string, unknown>>;
          const asientos = ((data.asientos as unknown[]) ?? []) as Array<Record<string, unknown>>;
          setFinanzas({
            cxp: cxp
              .filter((c) => ['PENDIENTE', 'PARCIAL'].includes(String(c.estado)))
              .reduce((acc: number, c) => acc + aNumero(c.saldo_pendiente ?? c.monto_total), 0),
            balance: asientos.reduce((acc: number, a) => acc + aNumero(a.total_debe), 0),
          });
        }
        if (data.emp || data.vac || data.nom || data.budgets) {
          const emp = ((data.emp as unknown[]) ?? []) as Array<Record<string, unknown>>;
          const vac = ((data.vac as unknown[]) ?? []) as Array<Record<string, unknown>>;
          const nom = ((data.nom as unknown[]) ?? []) as Array<Record<string, unknown>>;
          const budgets = ((data.budgets as unknown[]) ?? []) as Array<Record<string, unknown>>;
          setRrhh({
            empleados: emp.filter((e) => String(e.estado) === 'ACTIVO').length || emp.length,
            vacPend: vac.filter((v) => String(v.estado) === 'PENDIENTE').length,
            nomina: nom.reduce((acc: number, n) => acc + aNumero(n.total_neto), 0),
            presupuesto: budgets.reduce(
              (acc: number, b) => acc + aNumero(b.presupuesto_asignado ?? b.presupuestoAsignado),
              0,
            ),
          });
        }
      } finally {
        if (!cancelado) setCargando(false);
      }
    }

    void cargar();
    return () => {
      cancelado = true;
    };
  }, [rol, sede, tienePermiso]);

  const k = (kpis ?? {}) as Record<string, unknown>;
  const valorInventario = aNumero(k.valorInventario);
  const ingresos = aNumero(k.ingresos);
  const saldoCartera = aNumero(k.saldoCartera);

  /** Tarjetas KPI según rol — sin mensajes técnicos. */
  const tarjetas = useMemo<TarjetaKpi[]>(() => {
    const comunes: Record<string, TarjetaKpi> = {
      valorInventario: {
        id: 'inv',
        etiqueta: 'Valor de inventario',
        valor: fmtMoney(valorInventario),
        detalle: `${stock.length} SKU en sede ${sede}`,
        icono: Package,
        tono: 'brand',
      },
      alertasStock: {
        id: 'alertas',
        etiqueta: 'Alertas de stock mínimo',
        valor: String(alertas.length),
        detalle: alertas.length > 0 ? 'Requiere reposición' : 'Sin alertas',
        icono: AlertTriangle,
        tono: alertas.length > 0 ? 'rose' : 'emerald',
      },
      ventasMes: {
        id: 'ventas',
        etiqueta: 'Ventas del mes',
        valor: fmtMoney(ingresos),
        detalle: 'Ingresos acumulados',
        icono: TrendingUp,
        tono: 'emerald',
      },
      cartera: {
        id: 'cartera',
        etiqueta: 'Saldo de cartera',
        valor: fmtMoney(saldoCartera),
        detalle: 'Por cobrar a clientes',
        icono: Wallet,
        tono: 'slate',
      },
      ocPendientes: {
        id: 'oc',
        etiqueta: 'Órdenes de compra pendientes',
        valor: String(compras.ocPend),
        detalle: 'Por aprobar o recibir',
        icono: ShoppingCart,
        tono: 'amber',
      },
      reqPorAprobar: {
        id: 'req',
        etiqueta: 'Requisiciones por aprobar',
        valor: String(compras.req),
        detalle: 'Solicitudes abiertas',
        icono: ClipboardList,
        tono: 'amber',
      },
      recepcionesPend: {
        id: 'rec',
        etiqueta: 'Recepciones pendientes',
        valor: String(compras.recPend),
        detalle: 'Por registrar ingreso',
        icono: Package,
        tono: 'amber',
      },
      despachosPend: {
        id: 'desp',
        etiqueta: 'Despachos por surtir',
        valor: String(ventas.despachos),
        detalle: 'Pedidos en preparación',
        icono: Truck,
        tono: 'amber',
      },
      cotAbiertas: {
        id: 'cot',
        etiqueta: 'Cotizaciones abiertas',
        valor: String(ventas.cotAbiertas),
        detalle: 'En negociación',
        icono: FileText,
        tono: 'brand',
      },
      pedidosDespachar: {
        id: 'ped',
        etiqueta: 'Pedidos por despachar',
        valor: String(ventas.pedPend),
        detalle: 'Confirmados sin entregar',
        icono: Receipt,
        tono: 'amber',
      },
      cxpPendientes: {
        id: 'cxp',
        etiqueta: 'Cuentas por pagar pendientes',
        valor: fmtMoney(finanzas.cxp),
        detalle: 'Saldo a proveedores',
        icono: DollarSign,
        tono: 'rose',
      },
      balancePeriodo: {
        id: 'bal',
        etiqueta: 'Balance del período',
        valor: fmtMoney(finanzas.balance),
        detalle: 'Asientos contabilizados',
        icono: TrendingUp,
        tono: 'violet',
      },
      empleadosActivos: {
        id: 'emp',
        etiqueta: 'Empleados activos',
        valor: String(rrhh.empleados),
        detalle: 'Plantilla actual',
        icono: Users,
        tono: 'brand',
      },
      vacacionesPend: {
        id: 'vac',
        etiqueta: 'Vacaciones por aprobar',
        valor: String(rrhh.vacPend),
        detalle: 'Solicitudes pendientes',
        icono: CalendarCheck,
        tono: 'amber',
      },
      nominaPeriodo: {
        id: 'nom',
        etiqueta: 'Nómina del período',
        valor: fmtMoney(rrhh.nomina),
        detalle: 'Neto a pagar',
        icono: Wallet,
        tono: 'emerald',
      },
      presupuestoDeptos: {
        id: 'pres',
        etiqueta: 'Presupuesto por departamento',
        valor: fmtMoney(rrhh.presupuesto),
        detalle: 'Asignado en total',
        icono: DollarSign,
        tono: 'violet',
      },
    };

    switch (rol) {
      case 'CONTADOR':
        return [
          comunes.ventasMes,
          comunes.cartera,
          comunes.cxpPendientes,
          comunes.balancePeriodo,
        ];
      case 'COMPRAS':
        return [
          comunes.ocPendientes,
          comunes.reqPorAprobar,
          comunes.valorInventario,
          comunes.alertasStock,
        ];
      case 'ALMACEN':
        return [
          comunes.valorInventario,
          comunes.alertasStock,
          comunes.recepcionesPend,
          comunes.despachosPend,
        ];
      case 'VENTAS':
        return [
          comunes.ventasMes,
          comunes.cartera,
          comunes.cotAbiertas,
          comunes.pedidosDespachar,
        ];
      case 'RRHH':
        return [
          comunes.empleadosActivos,
          comunes.vacacionesPend,
          comunes.nominaPeriodo,
          comunes.presupuestoDeptos,
        ];
      default:
        return [
          comunes.valorInventario,
          comunes.alertasStock,
          comunes.ocPendientes,
          comunes.ventasMes,
          comunes.cartera,
          comunes.cotAbiertas,
        ];
    }
  }, [rol, valorInventario, ingresos, saldoCartera, stock.length, sede, alertas.length, compras, ventas, finanzas, rrhh]);

  const verAlertas = rol === 'ADMIN' || rol === 'COMPRAS' || rol === 'ALMACEN';
  const verAbc = rol === 'ADMIN' || rol === 'CONTADOR' || rol === 'VENTAS';

  return (
    <AuthGuard soloAutenticado>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold text-slate-800">Dashboard Ejecutivo</h2>
            <p className="text-sm text-slate-500 mt-1">
              Bienvenido, {session?.nombreCompleto} · Sede {sede}
            </p>
          </div>
          <ReportExporter
            titulo="Resumen ejecutivo"
            columnas={[
              { key: 'etiqueta', label: 'Indicador' },
              { key: 'valor', label: 'Valor' },
              { key: 'detalle', label: 'Detalle' },
            ]}
            filas={tarjetas as unknown as Array<Record<string, unknown>>}
            filtros={[`Sede ${sede}`, `Rol ${rol}`]}
            nombreArchivo="dashboard-ejecutivo.csv"
          />
        </div>

        {cargando ? (
          <div className="card p-10 text-center text-slate-500">Cargando indicadores…</div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {tarjetas.map((t) => {
                const Icon = t.icono;
                return (
                  <div key={t.id} className={`card border p-5 ${TONOS[t.tono]}`}>
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide opacity-70">
                          {t.etiqueta}
                        </p>
                        <p className="text-2xl font-bold mt-1">{t.valor}</p>
                        <p className="text-xs mt-1 opacity-80">{t.detalle}</p>
                      </div>
                      <Icon className="h-5 w-5 opacity-50" />
                    </div>
                  </div>
                );
              })}
            </div>

            {(verAlertas || verAbc) && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {verAlertas && (
                  <div className="card p-5">
                    <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-2 mb-3">
                      <AlertTriangle className="h-4 w-4 text-rose-500" />
                      Alertas críticas · sede {sede}
                    </h3>
                    {alertas.length === 0 ? (
                      <p className="text-sm text-slate-400 py-6 text-center">
                        Sin alertas de stock mínimo en esta sede.
                      </p>
                    ) : (
                      <ul className="space-y-2">
                        {alertas.slice(0, 8).map((a, i) => (
                          <li
                            key={`${a.sku}-${i}`}
                            className="flex items-center justify-between rounded-lg bg-rose-50 border border-rose-100 px-3 py-2"
                          >
                            <div>
                              <p className="text-sm font-medium text-rose-800">
                                {a.sku} · {a.producto_nombre}
                              </p>
                              <p className="text-xs text-rose-600">
                                {a.almacen_nombre} · disponible {a.disponible} / mínimo {a.stock_minimo}
                              </p>
                            </div>
                            <span className="badge bg-rose-200 text-rose-800">Stock</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {verAbc && (
                  <div className="card p-5">
                    <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-2 mb-3">
                      <TrendingUp className="h-4 w-4 text-brand-600" />
                      Clasificación ABC
                    </h3>
                    {abc.length === 0 ? (
                      <p className="text-sm text-slate-400 py-6 text-center">Sin datos ABC disponibles.</p>
                    ) : (
                      <div className="space-y-3">
                        {(['A', 'B', 'C'] as const).map((clase) => {
                          const items = abc.filter((a) => a.clase === clase);
                          const total = items.reduce((acc, a) => acc + a.valor, 0);
                          return (
                            <div key={clase}>
                              <div className="flex items-center justify-between text-xs text-slate-600 mb-1">
                                <span className="font-semibold">
                                  Clase {clase} · {items.length} SKU
                                </span>
                                <span>{fmtMoney(total)}</span>
                              </div>
                              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    clase === 'A'
                                      ? 'bg-emerald-500'
                                      : clase === 'B'
                                        ? 'bg-amber-500'
                                        : 'bg-slate-400'
                                  }`}
                                  style={{
                                    width: `${Math.max(4, abc.length > 0 ? (items.length / abc.length) * 100 : 0)}%`,
                                  }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </AuthGuard>
  );
}

export default DashboardPage;
