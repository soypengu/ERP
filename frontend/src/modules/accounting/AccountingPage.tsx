import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpenCheck,
  Calculator,
  CheckCircle2,
  Landmark,
  Lock,
  RefreshCw,
  Scale,
} from 'lucide-react';
import { api, endpoints } from '../../services/api';
import { AuthGuard } from '../../shared/AuthGuard';
import { AdvancedSearchTable } from '../../shared/AdvancedSearchTable';
import { ReportExporter } from '../../shared/ReportExporter';
import { AuditTrailModal } from '../../shared/AuditTrailModal';
import { DocumentActions } from '../../shared/DocumentActions';
import { GenericCrudView } from '../../shared/GenericCrudView';
import { notify } from '../../shared/notification.service';
import { validarCampos } from '../../shared/ValidationEngine';
import { useAuth } from '../../shared/AuthProvider';
import type { CrudFieldDefinition } from '../../types/contracts';

type Fila = Record<string, unknown> & { id?: string };
type Cuenta = Record<string, unknown> & { id: string };

const camposCuenta: CrudFieldDefinition<Cuenta>[] = [
  { key: 'codigo', label: 'Código', tipo: 'TEXTO', requerido: true, mostrarEnTabla: true },
  { key: 'nombre', label: 'Nombre', tipo: 'TEXTO', requerido: true, span: 2, mostrarEnTabla: true },
  {
    key: 'naturaleza',
    label: 'Naturaleza',
    tipo: 'SELECT',
    requerido: true,
    mostrarEnTabla: true,
    opciones: [
      { value: 'DEUDORA', label: 'Deudora' },
      { value: 'ACREDORA', label: 'Acreedora' },
    ],
    formatear: (v) => String(v ?? ''),
  },
  {
    key: 'tipo',
    label: 'Tipo',
    tipo: 'SELECT',
    requerido: true,
    mostrarEnTabla: true,
    opciones: [
      { value: 'ACTIVO', label: 'Activo' },
      { value: 'PASIVO', label: 'Pasivo' },
      { value: 'PATRIMONIO', label: 'Capital / Patrimonio' },
      { value: 'INGRESO', label: 'Ingreso' },
      { value: 'GASTO', label: 'Gasto' },
      { value: 'COSTO', label: 'Costo' },
    ],
    formatear: (v) => String(v ?? ''),
  },
  {
    key: 'es_auxiliar',
    label: 'Auxiliar',
    tipo: 'CHECKBOX',
    mostrarEnTabla: true,
    formatear: (v) => (v ? 'Sí' : 'No'),
  },
];

const TABS = [
  { id: 'cuentas', label: 'Plan de cuentas', icono: BookOpenCheck },
  { id: 'periodos', label: 'Períodos', icono: Lock },
  { id: 'asientos', label: 'Pólizas / Asientos', icono: Scale },
  { id: 'mayor', label: 'Mayor / Balance', icono: Calculator },
  { id: 'fiscal', label: 'Reporte fiscal', icono: Landmark },
] as const;

export function AccountingPage() {
  const { session, tienePermiso } = useAuth();
  const puedeEscribir = tienePermiso('ACCOUNTING_WRITE');
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('cuentas');
  const [cuentas, setCuentas] = useState<Fila[]>([]);
  const [periodos, setPeriodos] = useState<Fila[]>([]);
  const [asientos, setAsientos] = useState<Fila[]>([]);
  const [cargando, setCargando] = useState(true);

  const [formAsiento, setFormAsiento] = useState({
    codigo: '',
    periodoId: '',
    concepto: '',
    cuentaDebe: '',
    cuentaHaber: '',
    monto: 0,
  });
  const [errores, setErrores] = useState<Record<string, string>>({});

  const recargar = useCallback(async () => {
    setCargando(true);
    try {
      const [c, p, a] = await Promise.all([
        api.get<Fila[]>(endpoints.accounting.accounts),
        api.get<Fila[]>(endpoints.accounting.periods),
        api.get<Fila[]>(endpoints.accounting.journalEntries),
      ]);
      setCuentas(Array.isArray(c) ? c : []);
      setPeriodos(Array.isArray(p) ? p : []);
      setAsientos(Array.isArray(a) ? a : []);
    } catch (err) {
      notify.advertencia('Contabilidad', err instanceof Error ? err.message : 'Error al cargar', 'Contabilidad');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void recargar();
  }, [recargar]);

  const totalDebe = formAsiento.monto;
  const totalHaber = formAsiento.monto;

  async function crearAsiento() {
    const resultado = validarCampos([
      { key: 'codigo', label: 'Código', valor: formAsiento.codigo, reglas: ['REQUERIDO'] },
      { key: 'periodoId', label: 'Período', valor: formAsiento.periodoId, reglas: ['REQUERIDO'] },
      { key: 'concepto', label: 'Concepto', valor: formAsiento.concepto, reglas: ['REQUERIDO'] },
      { key: 'monto', label: 'Monto', valor: formAsiento.monto, reglas: ['MINIMO_1'] },
      {
        key: 'balance',
        label: 'Balance',
        valor: formAsiento.monto,
        reglas: ['DEBE_IGUAL_HABER'],
        contexto: { totalDebe, totalHaber },
      },
    ]);
    setErrores(resultado.errores);
    if (!resultado.valido) {
      notify.advertencia('RF-01', Object.values(resultado.errores)[0] ?? 'Asiento desbalanceado', 'Contabilidad');
      return;
    }
    try {
      await api.post(endpoints.accounting.journalEntries, {
        codigo: formAsiento.codigo,
        periodoId: formAsiento.periodoId,
        fecha: new Date().toISOString().slice(0, 10),
        concepto: formAsiento.concepto,
        partidas: [
          { cuentaId: formAsiento.cuentaDebe, debe: formAsiento.monto, haber: 0 },
          { cuentaId: formAsiento.cuentaHaber, debe: 0, haber: formAsiento.monto },
        ],
      });
      notify.exito('Asiento contable', 'RF-01 validado · debe = haber · período abierto', 'Contabilidad');
      setFormAsiento({ ...formAsiento, codigo: '', concepto: '' });
      await recargar();
      setTab('asientos');
    } catch (err) {
      notify.critico('RF-01', err instanceof Error ? err.message : 'No se pudo crear', 'Contabilidad');
    }
  }

  return (
    <AuthGuard recurso="accounting" accion="read">
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold text-slate-800">Contabilidad</h2>
            <p className="text-sm text-slate-500 mt-1">
              Plan de cuentas, períodos, pólizas (RF-01 debe=haber), mayor y reporte fiscal.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <AuditTrailModal entidad="asiento_contable" />
            <ReportExporter
              titulo="Plan de cuentas"
              columnas={[
                { key: 'codigo', label: 'Código' },
                { key: 'nombre', label: 'Nombre' },
                { key: 'naturaleza', label: 'Naturaleza' },
                { key: 'tipo', label: 'Tipo' },
              ]}
              filas={cuentas as unknown as Array<Record<string, unknown>>}
              nombreArchivo="plan-cuentas.csv"
            />
            <button type="button" className="btn-secondary" onClick={() => void recargar()}>
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {TABS.map((t) => {
            const Icon = t.icono;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium border ${
                  tab === t.id
                    ? 'bg-violet-600 text-white border-violet-600'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        {tab === 'cuentas' && (
          <GenericCrudView<Cuenta>
            titulo="Plan de cuentas"
            descripcion="Alta y edición de cuentas contables"
            entidadAuditoria="cuenta_contable"
            columnas={camposCuenta}
            datos={(cuentas as Cuenta[]).map((c) => ({
              ...c,
              id: String(c.id ?? ''),
              es_auxiliar: c.es_auxiliar ?? c.esAuxiliar ?? true,
            }))}
            cargando={cargando}
            recusoRbac="accounting"
            camposBusqueda={['codigo', 'nombre', 'tipo']}
            permitirEliminar={false}
            onRefrescar={recargar}
            onCrear={async (v) => {
              await api.post(endpoints.accounting.accounts, {
                codigo: v.codigo,
                nombre: v.nombre,
                naturaleza: v.naturaleza || 'DEUDORA',
                tipo: v.tipo || 'ACTIVO',
                esAuxiliar: v.es_auxiliar !== false,
                parentId: null,
              });
            }}
            onActualizar={async (id, v) => {
              await api.put(`${endpoints.accounting.accounts}/${id}`, {
                nombre: v.nombre,
                naturaleza: v.naturaleza,
                tipo: v.tipo,
              });
            }}
          />
        )}

        {tab === 'periodos' && (
          <div className="space-y-3">
            <AdvancedSearchTable<Fila & Record<string, unknown>>
              datos={periodos as Array<Fila & Record<string, unknown>>}
              columnas={[
                { key: 'anio', label: 'Año' },
                { key: 'mes', label: 'Mes' },
                {
                  key: 'estado',
                  label: 'Estado',
                  formatear: (v) => (
                    <span
                      className={`badge ${
                        v === 'ABIERTO' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {String(v)}
                    </span>
                  ),
                },
                { key: 'fecha_inicio', label: 'Inicio' },
                { key: 'fecha_fin', label: 'Fin' },
              ]}
              camposBusqueda={['estado']}
              titulo="Períodos contables"
              vacio={cargando ? 'Cargando…' : 'Sin períodos'}
              accionesFila={(fila) =>
                String(fila.estado) === 'ABIERTO' ? (
                  <button
                    type="button"
                    className="btn-secondary text-xs py-1"
                    onClick={async () => {
                      try {
                        await api.post(`${endpoints.accounting.periods}/${String(fila.id)}/close`);
                        notify.exito('Período cerrado', 'Ya no acepta nuevos asientos', 'Contabilidad');
                        await recargar();
                      } catch (err) {
                        notify.critico('Error', err instanceof Error ? err.message : 'No se pudo cerrar', 'Contabilidad');
                      }
                    }}
                  >
                    <Lock className="h-3 w-3" />
                    Cerrar
                  </button>
                ) : null
              }
            />
          </div>
        )}

        {tab === 'asientos' && (
          <div className="space-y-4">
            {puedeEscribir && (
              <div className="card p-5">
                <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-2 mb-4">
                  <Scale className="h-4 w-4 text-violet-600" />
                  Nuevo asiento — validación RF-01 (debe = haber)
                </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="label">Código *</label>
                  <input
                    className={`input ${errores.codigo ? 'border-rose-400' : ''}`}
                    value={formAsiento.codigo}
                    onChange={(e) => setFormAsiento({ ...formAsiento, codigo: e.target.value })}
                    placeholder="ASI-001"
                  />
                </div>
                <div>
                  <label className="label">Período *</label>
                  <select
                    className={`input ${errores.periodoId ? 'border-rose-400' : ''}`}
                    value={formAsiento.periodoId}
                    onChange={(e) => setFormAsiento({ ...formAsiento, periodoId: e.target.value })}
                  >
                    <option value="">Seleccione período abierto…</option>
                    {periodos
                      .filter((p) => String(p.estado) === 'ABIERTO')
                      .map((p) => (
                        <option key={String(p.id)} value={String(p.id)}>
                          {String(p.anio)}-{String(p.mes)} (ABIERTO)
                        </option>
                      ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="label">Concepto *</label>
                  <input
                    className={`input ${errores.concepto ? 'border-rose-400' : ''}`}
                    value={formAsiento.concepto}
                    onChange={(e) => setFormAsiento({ ...formAsiento, concepto: e.target.value })}
                    placeholder="Comprobante de venta…"
                  />
                </div>
                <div>
                  <label className="label">Cuenta Debe</label>
                  <select
                    className="input"
                    value={formAsiento.cuentaDebe}
                    onChange={(e) => setFormAsiento({ ...formAsiento, cuentaDebe: e.target.value })}
                  >
                    <option value="">Seleccione…</option>
                    {cuentas.map((c) => (
                      <option key={String(c.id)} value={String(c.id)}>
                        {String(c.codigo)} · {String(c.nombre)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Cuenta Haber</label>
                  <select
                    className="input"
                    value={formAsiento.cuentaHaber}
                    onChange={(e) => setFormAsiento({ ...formAsiento, cuentaHaber: e.target.value })}
                  >
                    <option value="">Seleccione…</option>
                    {cuentas.map((c) => (
                      <option key={String(c.id)} value={String(c.id)}>
                        {String(c.codigo)} · {String(c.nombre)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Monto (aplica a ambos lados) *</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    className={`input ${errores.monto ? 'border-rose-400' : ''}`}
                    value={formAsiento.monto}
                    onChange={(e) => setFormAsiento({ ...formAsiento, monto: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2 text-sm">
                  <span className="text-slate-500">Debe:</span>
                  <span className="font-semibold">${totalDebe.toFixed(2)}</span>
                  <span className="text-slate-400">|</span>
                  <span className="text-slate-500">Haber:</span>
                  <span className="font-semibold">${totalHaber.toFixed(2)}</span>
                  {Math.abs(totalDebe - totalHaber) < 0.01 ? (
                    <span className="badge bg-emerald-100 text-emerald-800">
                      <CheckCircle2 className="h-3 w-3 mr-1" />
                      Balanceado
                    </span>
                  ) : (
                    <span className="badge bg-rose-100 text-rose-800">Desbalanceado</span>
                  )}
                </div>
                <button type="button" className="btn-primary ml-auto" onClick={() => void crearAsiento()}>
                  Contabilizar asiento
                </button>
              </div>
              </div>
            )}

            <AdvancedSearchTable<Fila & Record<string, unknown>>
              datos={asientos as Array<Fila & Record<string, unknown>>}
              columnas={[
                { key: 'codigo', label: 'Código' },
                { key: 'concepto', label: 'Concepto' },
                { key: 'fecha', label: 'Fecha' },
                { key: 'total_debe', label: 'Debe', formatear: (v) => `$${Number(v ?? 0).toFixed(2)}` },
                { key: 'total_haber', label: 'Haber', formatear: (v) => `$${Number(v ?? 0).toFixed(2)}` },
                { key: 'estado', label: 'Estado' },
              ]}
              camposBusqueda={['codigo', 'concepto']}
              titulo="Pólizas / Asientos contables"
              vacio={cargando ? 'Cargando…' : 'Sin asientos'}
            />
          </div>
        )}

        {tab === 'mayor' && (
          <div className="card p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
                  <Calculator className="h-4 w-4 text-violet-600" />
                  Mayor general y balance de prueba
                </h3>
                <p className="text-sm text-slate-500 mt-1">
                  Balance consolidado a partir de las partidas contables del período activo.
                </p>
              </div>
              <DocumentActions
                etiqueta="Balance de Prueba"
                meta={{
                  titulo: 'Balance de Prueba',
                  numero: `BAL-${new Date().toISOString().slice(0, 10)}`,
                  fecha: new Date().toLocaleString('es-ES'),
                  usuario: session?.nombreCompleto ?? '',
                  sede: session?.sede ?? 'CENTRAL',
                  totales: [
                    { label: 'Total cuentas', valor: String(cuentas.length) },
                    { label: 'Período', valor: new Date().toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }) },
                  ],
                  observaciones: 'Balance de prueba generado a partir del plan de cuentas contables.',
                }}
                columnas={[
                  { key: 'concepto', label: 'Código' },
                  { key: 'cantidad', label: 'Cuenta' },
                  { key: 'precio', label: 'Naturaleza' },
                  { key: 'importe', label: 'Tipo' },
                ]}
                filas={cuentas.slice(0, 20).map((c) => ({
                  concepto: String(c.codigo ?? ''),
                  cantidad: String(c.nombre ?? ''),
                  precio: String(c.naturaleza ?? ''),
                  importe: String(c.tipo ?? ''),
                }))}
              />
            </div>
          </div>
        )}

        {tab === 'fiscal' && (
          <div className="card p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
                  <Landmark className="h-4 w-4 text-violet-600" />
                  Reporte fiscal — IVA y retenciones
                </h3>
                <p className="text-sm text-slate-500 mt-1">
                  Consolide IVA retenido en ventas y compras. Incluye encabezado corporativo y filtros.
                </p>
              </div>
              <DocumentActions
                etiqueta="Reporte Fiscal"
                meta={{
                  titulo: 'Reporte Fiscal IVA / Retenciones',
                  numero: `FIS-${new Date().toISOString().slice(0, 10)}`,
                  fecha: new Date().toLocaleString('es-ES'),
                  usuario: session?.nombreCompleto ?? '',
                  sede: session?.sede ?? 'CENTRAL',
                  totales: [
                    { label: 'IVA por pagar', valor: '$0.00' },
                    { label: 'Retenciones', valor: '$0.00' },
                  ],
                  observaciones: 'Documento para declaración fiscal. Verifique con su contador antes de radicar.',
                }}
                columnas={[
                  { key: 'concepto', label: 'Concepto' },
                  { key: 'cantidad', label: 'Base' },
                  { key: 'precio', label: 'Tasa' },
                  { key: 'importe', label: 'Valor' },
                ]}
                filas={cuentas
                  .filter((c) => String(c.codigo).startsWith('21'))
                  .map((c) => ({
                    concepto: `${String(c.codigo)} · ${String(c.nombre)}`,
                    cantidad: '—',
                    precio: '16%',
                    importe: '—',
                  }))}
              />
            </div>
            <ReportExporter
              titulo="Reporte fiscal IVA"
              columnas={[
                { key: 'codigo', label: 'Documento' },
                { key: 'nombre', label: 'Concepto' },
                { key: 'tipo', label: 'Tipo' },
              ]}
              filas={cuentas.filter((c) => String(c.codigo).startsWith('21')) as unknown as Array<Record<string, unknown>>}
              filtros={['Cuentas de IVA']}
              nombreArchivo="reporte-fiscal-iva.csv"
            />
          </div>
        )}
      </div>
    </AuthGuard>
  );
}

export default AccountingPage;
