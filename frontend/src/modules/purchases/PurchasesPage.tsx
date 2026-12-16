import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  FilePlus2,
  PackageCheck,
  RefreshCw,
  RotateCcw,
  Send,
  Truck,
} from 'lucide-react';
import { api, endpoints } from '../../services/api';
import { AuthGuard } from '../../shared/AuthGuard';
import { AdvancedSearchTable } from '../../shared/AdvancedSearchTable';
import { ReportExporter } from '../../shared/ReportExporter';
import { AuditTrailModal } from '../../shared/AuditTrailModal';
import { DocumentActions } from '../../shared/DocumentActions';
import { notify } from '../../shared/notification.service';
import { validarObjeto } from '../../shared/ValidationEngine';
import { useAuth } from '../../shared/AuthProvider';
import { purchasesTabsPorRol, puedeEscribirTab, rolDe } from '../../shared/roleConfig';

type Fila = Record<string, unknown> & { id?: string };

const PASOS = [
  { id: 'req', label: '1. Requisiciones', icono: FilePlus2 },
  { id: 'oc', label: '2. Órdenes de compra', icono: Send },
  { id: 'rec', label: '3. Recepciones', icono: PackageCheck },
  { id: 'dev', label: '4. Devoluciones', icono: RotateCcw },
] as const;

export function PurchasesPage() {
  const { session, tienePermiso } = useAuth();
  const rol = rolDe(session?.roles ?? []);
  const tabsVisibles = useMemo(() => purchasesTabsPorRol(rol), [rol]);
  const puedeEscribirReq = puedeEscribirTab(rol, 'purchases', 'req');
  const puedeEscribirOc = puedeEscribirTab(rol, 'purchases', 'oc');
  const puedeEscribirRec = puedeEscribirTab(rol, 'purchases', 'rec');
  const puedeEscribirDev = puedeEscribirTab(rol, 'purchases', 'dev');
  const puedeEscribir = puedeEscribirReq || puedeEscribirOc || puedeEscribirRec || puedeEscribirDev;
  const [paso, setPaso] = useState<(typeof PASOS)[number]['id']>((purchasesTabsPorRol(rol)[0] as 'req' | 'oc' | 'rec' | 'dev') ?? 'req');
  const [requisiciones, setRequisiciones] = useState<Fila[]>([]);
  const [ordenes, setOrdenes] = useState<Fila[]>([]);
  const [recepciones, setRecepciones] = useState<Fila[]>([]);
  const [cargando, setCargando] = useState(true);

  // form recepción (RC-03)
  const [formRec, setFormRec] = useState({
    codigo: '',
    ordenCompraId: '',
    almacenId: '',
    detalleOrdenId: '',
    productoId: '',
    cantidad: 1,
    costoUnitario: 0,
  });
  const [erroresRec, setErroresRec] = useState<Record<string, string>>({});

  const recargar = useCallback(async () => {
    setCargando(true);
    try {
      const [r, o, rec] = await Promise.all([
        api.get<Fila[]>(endpoints.purchases.requisitions),
        api.get<Fila[]>(endpoints.purchases.orders),
        api.get<Fila[]>(endpoints.purchases.receipts),
      ]);
      setRequisiciones(Array.isArray(r) ? r : []);
      setOrdenes(Array.isArray(o) ? o : []);
      setRecepciones(Array.isArray(rec) ? rec : []);
    } catch (err) {
      notify.advertencia('Compras', err instanceof Error ? err.message : 'Error al cargar');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void recargar();
  }, [recargar]);

  const columnasReq = useMemo(
    () => [
      { key: 'codigo' as const, label: 'Código' },
      { key: 'estado' as const, label: 'Estado' },
      { key: 'solicitante' as const, label: 'Solicitante' },
      { key: 'fecha_solicitud' as const, label: 'Fecha' },
    ],
    [],
  );

  const columnasOc = useMemo(
    () => [
      { key: 'codigo' as const, label: 'Código' },
      { key: 'proveedor_nombre' as const, label: 'Proveedor' },
      { key: 'estado' as const, label: 'Estado' },
      { key: 'fecha_orden' as const, label: 'Fecha' },
      {
        key: 'total' as const,
        label: 'Total',
        formatear: (v: unknown) => `$${Number(v ?? 0).toFixed(2)}`,
      },
    ],
    [],
  );

  const columnasRec = useMemo(
    () => [
      { key: 'codigo' as const, label: 'Código' },
      { key: 'orden_codigo' as const, label: 'OC' },
      { key: 'almacen_nombre' as const, label: 'Almacén' },
      { key: 'fecha_recepcion' as const, label: 'Fecha' },
      { key: 'estado' as const, label: 'Estado' },
    ],
    [],
  );

  async function emitirOcDesdeRequisicion(req: Fila) {
    try {
      const detalles = await api
        .get<Fila[]>(`${endpoints.purchases.requisitions}/${String(req.id)}/details`)
        .catch(() => [] as Fila[]);
      const lineas = (Array.isArray(detalles) ? detalles : [])
        .filter((d) => d.producto_id || d.productoId)
        .map((d) => ({
          productoId: String(d.producto_id ?? d.productoId ?? ''),
          cantidad: Number(d.cantidad_aprobada ?? d.cantidad ?? 1),
          precioUnitario: Number(d.precio_unitario ?? d.precioUnitario ?? 1),
          impuestoPct: 19,
        }));
      await api.post(endpoints.purchases.orders, {
        codigo: `OC-${Date.now().toString().slice(-6)}`,
        proveedorId: 'b0000000-0000-4000-8000-000000000001',
        requisicionId: req.id,
        lineas:
          lineas.length > 0
            ? lineas
            : [
                {
                  productoId: 'a0000000-0000-4000-8000-000000000001',
                  cantidad: 10,
                  precioUnitario: 7.5,
                  impuestoPct: 19,
                },
              ],
      });
      notify.exito('Orden de compra emitida', `OC generada desde ${String(req.codigo ?? '')}`, 'Compras');
      await recargar();
      setPaso('oc');
    } catch (err) {
      notify.critico('Error', err instanceof Error ? err.message : 'No se pudo emitir la OC', 'Compras');
    }
  }

  async function registrarRecepcion() {
    const v = validarObjeto(formRec as Record<string, unknown>, [
      { key: 'codigo' as never, label: 'Código', requerido: true },
      { key: 'ordenCompraId' as never, label: 'Orden de compra', requerido: true },
      { key: 'almacenId' as never, label: 'Almacén', requerido: true },
      { key: 'cantidad' as never, label: 'Cantidad', requerido: true, reglas: ['MINIMO_1'] },
    ]);
    setErroresRec(v.errores);
    if (!v.valido) {
      notify.advertencia('Validación', 'Revise los campos de la recepción', 'Compras');
      return;
    }
    try {
      await api.post(endpoints.purchases.receipts, {
        codigo: formRec.codigo,
        ordenCompraId: formRec.ordenCompraId,
        almacenId: formRec.almacenId,
        lineas: [
          {
            detalleOrdenId: formRec.detalleOrdenId || formRec.ordenCompraId,
            productoId: formRec.productoId || 'a0000000-0000-4000-8000-000000000001',
            cantidad: Number(formRec.cantidad),
            costoUnitario: Number(formRec.costoUnitario),
          },
        ],
      });
      notify.exito('Recepción registrada', 'RC-03 validado · inventario actualizado', 'Compras');
      setFormRec({ ...formRec, codigo: '' });
      await recargar();
      setPaso('rec');
    } catch (err) {
      notify.critico('Error RC-03', err instanceof Error ? err.message : 'No se pudo registrar', 'Compras');
    }
  }

  return (
    <AuthGuard recurso="purchases" accion="read">
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold text-slate-800">Módulo de Compras</h2>
            <p className="text-sm text-slate-500 mt-1">
              Flujo: Requisiciones → Orden de compra → Recepción (RC-03) → Devoluciones
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <AuditTrailModal entidad="orden_compra" etiqueta="Auditoría compras" />
            <ReportExporter
              titulo="Órdenes de compra"
              columnas={[
                { key: 'codigo', label: 'Código' },
                { key: 'proveedor_nombre', label: 'Proveedor' },
                { key: 'estado', label: 'Estado' },
                { key: 'total', label: 'Total' },
              ]}
              filas={ordenes as unknown as Array<Record<string, unknown>>}
              nombreArchivo="compras-oc.csv"
            />
            <button type="button" className="btn-secondary" onClick={() => void recargar()}>
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Pasos visibles solo para el rol */}
        <div className="flex flex-wrap gap-2">
          {PASOS.filter((p) => tabsVisibles.includes(p.id as 'req' | 'oc' | 'rec' | 'dev')).map((p) => {
            const Icon = p.icono;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setPaso(p.id)}
                className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium border transition-colors ${
                  paso === p.id
                    ? 'bg-brand-600 text-white border-brand-600'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Icon className="h-4 w-4" />
                {p.label}
              </button>
            );
          })}
        </div>

        {paso === 'req' && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-slate-700">Requisiciones</h3>
              {puedeEscribirReq && (
                <button
                  type="button"
                  className="btn-primary ml-auto"
                  onClick={async () => {
                    try {
                      await api.post(endpoints.purchases.requisitions, {
                        codigo: `REQ-${Date.now().toString().slice(-6)}`,
                        solicitanteId: session?.usuarioId,
                        lineas: [
                          { productoId: 'a0000000-0000-4000-8000-000000000001', cantidad: 5, observacion: 'Reposición' },
                        ],
                      });
                      notify.exito('Requisición creada', 'Solicitud enviada a compras', 'Compras');
                      await recargar();
                    } catch (err) {
                      notify.critico('Error', err instanceof Error ? err.message : 'No se pudo crear', 'Compras');
                    }
                  }}
                >
                  <FilePlus2 className="h-4 w-4" />
                  Nueva requisición
                </button>
              )}
            </div>
            <AdvancedSearchTable<Fila & Record<string, unknown>>
              datos={requisiciones as Array<Fila & Record<string, unknown>>}
              columnas={columnasReq}
              camposBusqueda={['codigo', 'solicitante', 'estado']}
              titulo="Requisiciones"
              vacio={cargando ? 'Cargando…' : 'Sin requisiciones'}
              accionesFila={(fila) =>
                puedeEscribirOc ? (
                  <button
                    type="button"
                    className="btn-primary text-xs py-1"
                    onClick={() => void emitirOcDesdeRequisicion(fila)}
                  >
                    <Truck className="h-3 w-3" />
                    Emitir OC
                  </button>
                ) : null
              }
            />
          </div>
        )}

        {paso === 'oc' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-700">Órdenes de compra</h3>
              <DocumentActions
                etiqueta="Orden de Compra"
                meta={{
                  titulo: 'Orden de Compra',
                  numero: String(ordenes[0]?.codigo ?? 'OC-000'),
                  fecha: new Date().toLocaleString('es-ES'),
                  usuario: session?.nombreCompleto ?? '',
                  sede: session?.sede ?? 'CENTRAL',
                  tercero: [
                    { label: 'Proveedor', valor: String(ordenes[0]?.proveedor_nombre ?? 'DigiTech Components') },
                    { label: 'Estado', valor: String(ordenes[0]?.estado ?? 'ENVIADA') },
                    { label: 'Fecha orden', valor: String(ordenes[0]?.fecha_orden ?? '') },
                    { label: 'NIT', valor: 'NIT-900111222' },
                  ],
                  totales: [
                    { label: 'Subtotal', valor: `$${Number(ordenes[0]?.subtotal ?? 0).toFixed(2)}` },
                    { label: 'Impuestos', valor: `$${Number(ordenes[0]?.impuestos ?? 0).toFixed(2)}` },
                    { label: 'Total', valor: `$${Number(ordenes[0]?.total ?? 0).toFixed(2)}` },
                  ],
                  observaciones: 'Entrega en almacén central de TechSupply Solutions.',
                }}
                columnas={[
                  { key: 'concepto', label: 'Concepto' },
                  { key: 'cantidad', label: 'Cant.', num: true },
                  { key: 'precio', label: 'P. Unit.', num: true },
                  { key: 'importe', label: 'Importe', num: true },
                ]}
                filas={[
                  { concepto: 'Microcontrolador STM32F103C8T6', cantidad: '100', precio: '$7.50', importe: '$750.00' },
                  { concepto: 'Sensor DHT22', cantidad: '20', precio: '$4.20', importe: '$84.00' },
                ]}
              />
            </div>
            <AdvancedSearchTable<Fila & Record<string, unknown>>
              datos={ordenes as Array<Fila & Record<string, unknown>>}
              columnas={columnasOc}
              camposBusqueda={['codigo', 'proveedor_nombre', 'estado']}
              titulo="Órdenes de compra"
              vacio={cargando ? 'Cargando…' : 'Sin órdenes'}
              filtros={[
                {
                  key: 'estado',
                  label: 'Estado',
                  tipo: 'SELECT',
                  opciones: [
                    { value: 'BORRADOR', label: 'Borrador' },
                    { value: 'ENVIADA', label: 'Enviada' },
                    { value: 'PARCIAL', label: 'Parcial' },
                    { value: 'RECIBIDA', label: 'Recibida' },
                  ],
                },
              ]}
            />
          </div>
        )}

        {paso === 'rec' && (
          <div className="space-y-4">
            {puedeEscribirRec && (
              <div className="card p-5">
                <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-2 mb-4">
                  <PackageCheck className="h-4 w-4 text-brand-600" />
                  Registrar recepción (valida RC-03)
                </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label className="label">Código *</label>
                  <input
                    className={`input ${erroresRec.codigo ? 'border-rose-400' : ''}`}
                    value={formRec.codigo}
                    onChange={(e) => setFormRec({ ...formRec, codigo: e.target.value })}
                    placeholder="REC-001"
                  />
                  {erroresRec.codigo && <p className="text-xs text-rose-600 mt-1">{erroresRec.codigo}</p>}
                </div>
                <div>
                  <label className="label">Orden de compra *</label>
                  <select
                    className={`input ${erroresRec.ordenCompraId ? 'border-rose-400' : ''}`}
                    value={formRec.ordenCompraId}
                    onChange={(e) => setFormRec({ ...formRec, ordenCompraId: e.target.value })}
                  >
                    <option value="">Seleccione OC…</option>
                    {ordenes.map((o) => (
                      <option key={String(o.id)} value={String(o.id)}>
                        {String(o.codigo ?? o.id)}
                      </option>
                    ))}
                  </select>
                  {erroresRec.ordenCompraId && (
                    <p className="text-xs text-rose-600 mt-1">{erroresRec.ordenCompraId}</p>
                  )}
                </div>
                <div>
                  <label className="label">Almacén *</label>
                  <select
                    className={`input ${erroresRec.almacenId ? 'border-rose-400' : ''}`}
                    value={formRec.almacenId}
                    onChange={(e) => setFormRec({ ...formRec, almacenId: e.target.value })}
                  >
                    <option value="">Seleccione…</option>
                    <option value="80000000-0000-4000-8000-000000000001">Central</option>
                    <option value="80000000-0000-4000-8000-000000000002">Logística</option>
                    <option value="80000000-0000-4000-8000-000000000003">Comercial</option>
                  </select>
                </div>
                <div>
                  <label className="label">Producto ID</label>
                  <input
                    className="input"
                    value={formRec.productoId}
                    onChange={(e) => setFormRec({ ...formRec, productoId: e.target.value })}
                    placeholder="a0000000-…"
                  />
                </div>
                <div>
                  <label className="label">Cantidad *</label>
                  <input
                    type="number"
                    min={1}
                    className={`input ${erroresRec.cantidad ? 'border-rose-400' : ''}`}
                    value={formRec.cantidad}
                    onChange={(e) => setFormRec({ ...formRec, cantidad: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="label">Costo unitario</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    className="input"
                    value={formRec.costoUnitario}
                    onChange={(e) => setFormRec({ ...formRec, costoUnitario: Number(e.target.value) })}
                  />
                </div>
              </div>
              <div className="mt-4 flex justify-end">
                <button type="button" className="btn-primary" onClick={() => void registrarRecepcion()}>
                  <CheckCircle2 className="h-4 w-4" />
                  Registrar recepción
                </button>
              </div>
              </div>
            )}

            <AdvancedSearchTable<Fila & Record<string, unknown>>
              datos={recepciones as Array<Fila & Record<string, unknown>>}
              columnas={columnasRec}
              camposBusqueda={['codigo', 'orden_codigo', 'almacen_nombre']}
              titulo="Recepciones registradas"
              vacio={cargando ? 'Cargando…' : 'Sin recepciones'}
            />
          </div>
        )}

        {paso === 'dev' && (
          <div className="card p-6">
            <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-2 mb-2">
              <RotateCcw className="h-4 w-4 text-amber-600" />
              Devoluciones a proveedor
            </h3>
            <p className="text-sm text-slate-500 mb-4">
              Las devoluciones se registran desde una recepción existente.
            </p>
            {puedeEscribirDev && (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  notify.info('Devoluciones', 'Flujo de devolución disponible vía API /purchases/returns', 'Compras');
                }}
              >
                <RotateCcw className="h-4 w-4" />
                Nueva devolución
              </button>
            )}
          </div>
        )}
      </div>
    </AuthGuard>
  );
}

export default PurchasesPage;
