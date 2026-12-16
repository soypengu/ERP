import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  ClipboardList,
  History,
  Loader2,
  PackageSearch,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import { api, endpoints } from '../../services/api';
import { AuthGuard } from '../../shared/AuthGuard';
import { AdvancedSearchTable } from '../../shared/AdvancedSearchTable';
import { ReportExporter } from '../../shared/ReportExporter';
import { AuditTrailModal } from '../../shared/AuditTrailModal';
import { notify } from '../../shared/notification.service';
import { validarObjeto } from '../../shared/ValidationEngine';
import { useAuth } from '../../shared/AuthProvider';
import { inventoryTabsPorRol, puedeEscribirTab, rolDe } from '../../shared/roleConfig';
import type { AbcItem } from '../../types/contracts';

type Fila = Record<string, unknown> & { id?: string };

/** Normaliza una fila de existencias venga en snake_case o camelCase. */
function normalizarExistencia(raw: Fila): Fila {
  return {
    ...raw,
    sku: raw.sku ?? '',
    producto_nombre: raw.producto_nombre ?? raw.productoNombre ?? raw.nombre ?? '',
    almacen_nombre: raw.almacen_nombre ?? raw.almacenNombre ?? '',
    cantidad_fisica: Number(raw.cantidad_fisica ?? raw.cantidadFisica ?? 0),
    cantidad_reservada: Number(raw.cantidad_reservada ?? raw.cantidadReservada ?? 0),
    disponible: Number(raw.disponible ?? 0),
    stock_minimo: Number(raw.stock_minimo ?? raw.stockMinimo ?? 0),
    sede: raw.sede ?? '',
  };
}

const TABS = [
  { id: 'stock', label: 'Existencias', icono: PackageSearch },
  { id: 'kardex', label: 'Kardex', icono: History },
  { id: 'ajuste', label: 'Ajustes / Transferencias', icono: ArrowLeftRight },
  { id: 'conteo', label: 'Conteo físico', icono: ClipboardList },
  { id: 'abc', label: 'Clasificación ABC', icono: TrendingUp },
] as const;

export function InventoryPage() {
  const { sede, session } = useAuth();
  const rol = rolDe(session?.roles ?? []);
  const tabsVisibles = useMemo(() => inventoryTabsPorRol(rol), [rol]);
  const puedeEscribirMov = puedeEscribirTab(rol, 'inventory', 'ajuste');
  const puedeEscribirConteo = puedeEscribirTab(rol, 'inventory', 'conteo');
  const puedeEscribir = puedeEscribirMov || puedeEscribirConteo;
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>((inventoryTabsPorRol(rol)[0] as 'stock' | 'kardex' | 'ajuste' | 'conteo' | 'abc') ?? 'stock');
  const [stock, setStock] = useState<Fila[]>([]);
  const [movimientos, setMovimientos] = useState<Fila[]>([]);
  const [abc, setAbc] = useState<AbcItem[]>([]);
  const [cargando, setCargando] = useState(true);

  const [formMov, setFormMov] = useState({
    productoId: '',
    almacenId: '80000000-0000-4000-8000-000000000001',
    tipo: 'AJUSTE_POSITIVO',
    cantidad: 1,
    motivo: '',
  });
  const [errores, setErrores] = useState<Record<string, string>>({});

  const recargar = useCallback(async () => {
    setCargando(true);
    try {
      const [s, m, abcRaw] = await Promise.all([
        api.get<Fila[]>(`${endpoints.inventory.stock}?sede=${sede}`),
        api.get<Fila[]>(`${endpoints.inventory.movements}?limit=100`),
        api.get<{ items: AbcItem[] } | AbcItem[]>(endpoints.reports.abc),
      ]);
      setStock((Array.isArray(s) ? s : []).map(normalizarExistencia));
      setMovimientos(Array.isArray(m) ? m : []);
      setAbc(Array.isArray(abcRaw) ? abcRaw : ((abcRaw as { items?: AbcItem[] }).items ?? []));
    } catch (err) {
      notify.advertencia('Inventario', err instanceof Error ? err.message : 'Error al cargar', 'Inventario');
    } finally {
      setCargando(false);
    }
  }, [sede]);

  useEffect(() => {
    void recargar();
  }, [recargar]);

  const columnasStock = useMemo(
    () => [
      { key: 'sku' as const, label: 'SKU' },
      { key: 'producto_nombre' as const, label: 'Producto' },
      { key: 'almacen_nombre' as const, label: 'Almacén' },
      {
        key: 'cantidad_fisica' as const,
        label: 'Física',
        formatear: (v: unknown) => Number(v ?? 0).toFixed(0),
      },
      {
        key: 'cantidad_reservada' as const,
        label: 'Reservada',
        formatear: (v: unknown) => Number(v ?? 0).toFixed(0),
      },
      {
        key: 'disponible' as const,
        label: 'Disponible',
        formatear: (v: unknown) => (
          <span
            className={`badge ${
              Number(v ?? 0) > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
            }`}
          >
            {Number(v ?? 0).toFixed(0)}
          </span>
        ),
      },
    ],
    [],
  );

  const columnasKardex = useMemo(
    () => [
      { key: 'tipo' as const, label: 'Tipo' },
      { key: 'sku' as const, label: 'SKU' },
      {
        key: 'cantidad' as const,
        label: 'Cantidad',
        formatear: (v: unknown) => Number(v ?? 0).toFixed(2),
      },
      {
        key: 'saldo_resultante' as const,
        label: 'Saldo',
        formatear: (v: unknown) => Number(v ?? 0).toFixed(2),
      },
      { key: 'motivo' as const, label: 'Motivo' },
      { key: 'fecha' as const, label: 'Fecha' },
    ],
    [],
  );

  async function registrarMovimiento() {
    const v = validarObjeto(formMov as Record<string, unknown>, [
      { key: 'productoId' as never, label: 'Producto', requerido: true },
      { key: 'almacenId' as never, label: 'Almacén', requerido: true },
      { key: 'cantidad' as never, label: 'Cantidad', requerido: true, reglas: ['MINIMO_1'] },
    ]);
    setErrores(v.errores);
    if (!v.valido) {
      notify.advertencia('Validación', 'Complete los campos del movimiento', 'Inventario');
      return;
    }
    try {
      await api.post(endpoints.inventory.movements, {
        productoId: formMov.productoId,
        almacenId: formMov.almacenId,
        tipo: formMov.tipo,
        cantidad: Number(formMov.cantidad),
        motivo: formMov.motivo || 'Ajuste manual autorizado',
      });
      notify.exito('Movimiento registrado', 'RC-06 validado (disponible ≥ 0)', 'Inventario');
      setFormMov({ ...formMov, motivo: '' });
      await recargar();
    } catch (err) {
      notify.critico('Error RC-06', err instanceof Error ? err.message : 'No se pudo registrar', 'Inventario');
    }
  }

  const resumenAbc = useMemo(() => {
    return (['A', 'B', 'C'] as const).map((clase) => {
      const items = abc.filter((a) => a.clase === clase);
      const valor = items.reduce((acc, a) => acc + a.valor, 0);
      return { clase, cantidad: items.length, valor };
    });
  }, [abc]);

  return (
    <AuthGuard recurso="inventory" accion="read">
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold text-slate-800">Inventario</h2>
            <p className="text-sm text-slate-500 mt-1">
              Existencias, kardex, transferencias entre sedes, conteo cíclico y clasificación ABC.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <AuditTrailModal entidad="movimiento_inventario" />
            <ReportExporter
              titulo={`Existencias sede ${sede}`}
              columnas={[
                { key: 'sku', label: 'SKU' },
                { key: 'producto_nombre', label: 'Producto' },
                { key: 'almacen_nombre', label: 'Almacén' },
                { key: 'cantidad_fisica', label: 'Física' },
                { key: 'cantidad_reservada', label: 'Reservada' },
                { key: 'disponible', label: 'Disponible' },
              ]}
              filas={stock as unknown as Array<Record<string, unknown>>}
              filtros={[`Sede ${sede}`]}
              nombreArchivo="existencias.csv"
            />
            <button type="button" className="btn-secondary" onClick={() => void recargar()}>
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {TABS.filter((t) => tabsVisibles.includes(t.id as 'stock' | 'kardex' | 'ajuste' | 'conteo' | 'abc')).map((t) => {
            const Icon = t.icono;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium border ${
                  tab === t.id
                    ? 'bg-brand-600 text-white border-brand-600'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        {tab === 'stock' && (
          <AdvancedSearchTable<Fila & Record<string, unknown>>
            datos={stock as Array<Fila & Record<string, unknown>>}
            columnas={columnasStock}
            camposBusqueda={['sku', 'producto_nombre', 'almacen_nombre']}
            titulo={`Existencias — sede ${sede} (física / reservada / disponible)`}
            filtros={[
              {
                key: 'almacen_nombre',
                label: 'Almacén',
                tipo: 'TEXTO',
              },
              {
                key: 'sede',
                label: 'Sede',
                tipo: 'SELECT',
                opciones: [
                  { value: 'CENTRAL', label: 'Central' },
                  { value: 'LOGISTICA', label: 'Logística' },
                  { value: 'COMERCIAL', label: 'Comercial' },
                ],
              },
            ]}
            vacio={cargando ? 'Cargando…' : 'Sin existencias en esta sede'}
          />
        )}

        {tab === 'kardex' && (
          <AdvancedSearchTable<Fila & Record<string, unknown>>
            datos={movimientos as Array<Fila & Record<string, unknown>>}
            columnas={columnasKardex}
            camposBusqueda={['sku', 'tipo', 'motivo']}
            titulo="Kardex de movimientos"
            vacio={cargando ? 'Cargando…' : 'Sin movimientos'}
          />
        )}

        {tab === 'ajuste' && (
          <div className="card p-5">
            <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-2 mb-4">
              <ArrowLeftRight className="h-4 w-4 text-brand-600" />
              Transferencias entre sedes y ajustes autorizados
            </h3>
            {!puedeEscribirMov ? (
              <p className="text-sm text-slate-500">
                Consulta las existencias y el kardex en las pestañas anteriores.
                Los ajustes de inventario requieren permiso de almacén.
              </p>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div>
                    <label className="label">Producto ID *</label>
                    <input
                      className={`input ${errores.productoId ? 'border-rose-400' : ''}`}
                      value={formMov.productoId}
                      onChange={(e) => setFormMov({ ...formMov, productoId: e.target.value })}
                      placeholder="a0000000-0000-4000-8000-000000000001"
                    />
                  </div>
                  <div>
                    <label className="label">Almacén / sede *</label>
                    <select
                      className="input"
                      value={formMov.almacenId}
                      onChange={(e) => setFormMov({ ...formMov, almacenId: e.target.value })}
                    >
                      <option value="80000000-0000-4000-8000-000000000001">Central</option>
                      <option value="80000000-0000-4000-8000-000000000002">Logística</option>
                      <option value="80000000-0000-4000-8000-000000000003">Comercial</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">Tipo</label>
                    <select
                      className="input"
                      value={formMov.tipo}
                      onChange={(e) => setFormMov({ ...formMov, tipo: e.target.value })}
                    >
                      <option value="AJUSTE_POSITIVO">Ajuste positivo</option>
                      <option value="AJUSTE_NEGATIVO">Ajuste negativo</option>
                      <option value="ENTRADA">Entrada</option>
                      <option value="SALIDA">Salida</option>
                      <option value="TRANSFERENCIA_SALIDA">Transferencia salida</option>
                      <option value="TRANSFERENCIA_ENTRADA">Transferencia entrada</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">Cantidad *</label>
                    <input
                      type="number"
                      min={1}
                      className={`input ${errores.cantidad ? 'border-rose-400' : ''}`}
                      value={formMov.cantidad}
                      onChange={(e) => setFormMov({ ...formMov, cantidad: Number(e.target.value) })}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="label">Motivo (obligatorio para ajustes)</label>
                    <input
                      className="input"
                      value={formMov.motivo}
                      onChange={(e) => setFormMov({ ...formMov, motivo: e.target.value })}
                      placeholder="Rotura, corrección de conteo, transferencia…"
                    />
                  </div>
                </div>
                <div className="mt-4 flex justify-end">
                  <button type="button" className="btn-primary" onClick={() => void registrarMovimiento()}>
                    Registrar movimiento
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {tab === 'conteo' && (
          <div className="card p-5">
            <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-2 mb-2">
              <ClipboardList className="h-4 w-4 text-violet-600" />
              Conteo físico cíclico
            </h3>
            <p className="text-sm text-slate-500 mb-4">
              Cada conteo registra cantidad del sistema vs física y calcula diferencias
              para ajuste posterior.
            </p>
            {puedeEscribirConteo && (
              <button
                type="button"
                className="btn-primary"
                onClick={async () => {
                  try {
                    await api.post(endpoints.inventory.counts, {
                      almacenId: '80000000-0000-4000-8000-000000000001',
                      codigo: `CNT-${Date.now().toString().slice(-6)}`,
                      fechaPlanificada: new Date().toISOString().slice(0, 10),
                      detalles: [],
                    });
                    notify.exito('Conteo creado', 'Conteo cíclico planificado', 'Inventario');
                    await recargar();
                  } catch (err) {
                    notify.critico('Error', err instanceof Error ? err.message : 'No se pudo crear', 'Inventario');
                  }
                }}
              >
                <ClipboardList className="h-4 w-4" />
                Planificar conteo
              </button>
            )}
          </div>
        )}

        {tab === 'abc' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {resumenAbc.map((r) => (
                <div
                  key={r.clase}
                  className={`card p-5 border ${
                    r.clase === 'A'
                      ? 'border-emerald-200 bg-emerald-50'
                      : r.clase === 'B'
                        ? 'border-amber-200 bg-amber-50'
                        : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold uppercase text-slate-500">Clase {r.clase}</p>
                      <p className="text-2xl font-bold text-slate-800 mt-1">{r.cantidad} SKU</p>
                      <p className="text-sm text-slate-600 mt-0.5">${r.valor.toFixed(2)} en valor</p>
                    </div>
                    <BarChart3
                      className={`h-8 w-8 ${
                        r.clase === 'A' ? 'text-emerald-500' : r.clase === 'B' ? 'text-amber-500' : 'text-slate-400'
                      }`}
                    />
                  </div>
                  <div className="mt-3 h-2 rounded-full bg-white overflow-hidden">
                    <div
                      className={`h-full ${
                        r.clase === 'A' ? 'bg-emerald-500' : r.clase === 'B' ? 'bg-amber-500' : 'bg-slate-400'
                      }`}
                      style={{ width: `${abc.length > 0 ? (r.cantidad / abc.length) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end">
              <ReportExporter
                titulo="Clasificación ABC"
                columnas={[
                  { key: 'sku', label: 'SKU' },
                  { key: 'nombre', label: 'Producto' },
                  { key: 'valor', label: 'Valor' },
                  { key: 'participacion', label: '% Participación' },
                  { key: 'acumulado', label: '% Acumulado' },
                  { key: 'clase', label: 'Clase' },
                ]}
                filas={abc as unknown as Array<Record<string, unknown>>}
                nombreArchivo="clasificacion-abc.csv"
              />
            </div>

            <AdvancedSearchTable<AbcItem & Record<string, unknown>>
              datos={abc as Array<AbcItem & Record<string, unknown>>}
              columnas={[
                { key: 'sku', label: 'SKU' },
                { key: 'nombre', label: 'Producto' },
                { key: 'valor', label: 'Valor', formatear: (v) => `$${Number(v ?? 0).toFixed(2)}` },
                { key: 'participacion', label: '%', formatear: (v) => `${Number(v ?? 0).toFixed(2)}%` },
                { key: 'acumulado', label: 'Acum.', formatear: (v) => `${Number(v ?? 0).toFixed(2)}%` },
                {
                  key: 'clase',
                  label: 'Clase',
                  formatear: (v) => (
                    <span
                      className={`badge ${
                        v === 'A'
                          ? 'bg-emerald-100 text-emerald-800'
                          : v === 'B'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {String(v)}
                    </span>
                  ),
                },
              ]}
              camposBusqueda={['sku', 'nombre', 'clase']}
              titulo="Detalle ABC (map / filter / reduce)"
              vacio={cargando ? <Loader2 className="h-5 w-5 animate-spin inline" /> : 'Sin datos ABC'}
            />
          </div>
        )}
      </div>
    </AuthGuard>
  );
}

export default InventoryPage;
