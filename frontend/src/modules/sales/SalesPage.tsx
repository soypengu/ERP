import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  CreditCard,
  FileText,
  RefreshCw,
  Send,
  Truck,
  Wallet,
} from 'lucide-react';
import { api, endpoints } from '../../services/api';
import { AuthGuard } from '../../shared/AuthGuard';
import { AdvancedSearchTable } from '../../shared/AdvancedSearchTable';
import { ReportExporter } from '../../shared/ReportExporter';
import { AuditTrailModal } from '../../shared/AuditTrailModal';
import { DocumentActions } from '../../shared/DocumentActions';
import { notify } from '../../shared/notification.service';
import { validarCampos } from '../../shared/ValidationEngine';
import { useAuth } from '../../shared/AuthProvider';
import { salesTabsPorRol, puedeEscribirTab, rolDe } from '../../shared/roleConfig';

type Fila = Record<string, unknown> & { id?: string };

const PASOS = [
  { id: 'cot', label: 'Cotizaciones', icono: FileText },
  { id: 'ped', label: 'Pedidos (RV-01)', icono: BadgeCheck },
  { id: 'des', label: 'Despachos', icono: Truck },
  { id: 'fac', label: 'Facturación', icono: Wallet },
  { id: 'pag', label: 'Pagos', icono: CreditCard },
] as const;

export function SalesPage() {
  const { session, tienePermiso } = useAuth();
  const rol = rolDe(session?.roles ?? []);
  const tabsVisibles = useMemo(() => salesTabsPorRol(rol), [rol]);
  const puedeEscribirCot = puedeEscribirTab(rol, 'sales', 'cot');
  const puedeEscribirPed = puedeEscribirTab(rol, 'sales', 'ped');
  const puedeEscribirDes = puedeEscribirTab(rol, 'sales', 'des');
  const puedeEscribirFac = puedeEscribirTab(rol, 'sales', 'fac');
  const puedeEscribirPag = puedeEscribirTab(rol, 'sales', 'pag');
  const puedeEscribir = puedeEscribirCot || puedeEscribirPed || puedeEscribirDes || puedeEscribirFac || puedeEscribirPag;
  const [paso, setPaso] = useState<(typeof PASOS)[number]['id']>((salesTabsPorRol(rol)[0] as 'cot' | 'ped' | 'des' | 'fac' | 'pag') ?? 'cot');
  const [cotizaciones, setCotizaciones] = useState<Fila[]>([]);
  const [ordenes, setOrdenes] = useState<Fila[]>([]);
  const [facturas, setFacturas] = useState<Fila[]>([]);
  const [pagos, setPagos] = useState<Fila[]>([]);
  const [clientes, setClientes] = useState<Fila[]>([]);
  const [cargando, setCargando] = useState(true);

  const [formPedido, setFormPedido] = useState({
    codigo: '',
    clienteId: '',
    almacenId: '80000000-0000-4000-8000-000000000001',
    productoId: 'a0000000-0000-4000-8000-000000000001',
    cantidad: 1,
    precioUnitario: 12.9,
  });
  const [erroresPedido, setErroresPedido] = useState<Record<string, string>>({});

  const recargar = useCallback(async () => {
    setCargando(true);
    try {
      const [c, o, f, p, cl] = await Promise.all([
        api.get<Fila[]>(endpoints.sales.quotes),
        api.get<Fila[]>(endpoints.sales.orders),
        api.get<Fila[]>(endpoints.sales.invoices),
        api.get<Fila[]>(endpoints.sales.payments),
        api.get<Fila[]>(endpoints.masters.customers),
      ]);
      setCotizaciones(Array.isArray(c) ? c : []);
      setOrdenes(Array.isArray(o) ? o : []);
      setFacturas(Array.isArray(f) ? f : []);
      setPagos(Array.isArray(p) ? p : []);
      setClientes(Array.isArray(cl) ? cl : []);
    } catch (err) {
      notify.advertencia('Ventas', err instanceof Error ? err.message : 'Error al cargar', 'Ventas');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void recargar();
  }, [recargar]);

  const clienteSeleccionado = useMemo(
    () => clientes.find((c) => String(c.id) === formPedido.clienteId),
    [clientes, formPedido.clienteId],
  );

  const totalEstimado = useMemo(
    () => formPedido.cantidad * formPedido.precioUnitario * 1.19,
    [formPedido.cantidad, formPedido.precioUnitario],
  );

  async function confirmarPedido() {
    // RV-01 en cliente: crédito disponible en tiempo real
    const limite = Number(clienteSeleccionado?.limite_credito ?? clienteSeleccionado?.limiteCredito ?? 0);
    const saldo = Number(clienteSeleccionado?.saldo_pendiente ?? clienteSeleccionado?.saldoPendiente ?? 0);

    const resultado = validarCampos([
      {
        key: 'codigo',
        label: 'Código',
        valor: formPedido.codigo,
        reglas: ['REQUERIDO'],
      },
      {
        key: 'clienteId',
        label: 'Cliente',
        valor: formPedido.clienteId,
        reglas: ['REQUERIDO'],
      },
      {
        key: 'credito',
        label: 'Crédito',
        valor: totalEstimado,
        reglas: ['CREDITO_DISPONIBLE'],
        contexto: { limiteCredito: limite, saldoPendiente: saldo },
      },
      {
        key: 'cantidad',
        label: 'Cantidad',
        valor: formPedido.cantidad,
        reglas: ['MINIMO_1'],
      },
    ]);
    setErroresPedido(resultado.errores);
    if (!resultado.valido) {
      notify.advertencia('RV-01', Object.values(resultado.errores)[0] ?? 'Validación fallida', 'Ventas');
      return;
    }

    try {
      await api.post(endpoints.sales.confirm, {
        codigo: formPedido.codigo,
        clienteId: formPedido.clienteId,
        almacenId: formPedido.almacenId,
        lineas: [
          {
            productoId: formPedido.productoId,
            cantidad: formPedido.cantidad,
            precioUnitario: formPedido.precioUnitario,
            descuentoPct: 0,
            impuestoPct: 19,
          },
        ],
      });
      notify.exito('Pedido confirmado', 'RV-01 superado · stock y crédito validados', 'Ventas');
      await recargar();
      setPaso('ped');
    } catch (err) {
      notify.critico('RV-01', err instanceof Error ? err.message : 'No se pudo confirmar', 'Ventas');
    }
  }

  return (
    <AuthGuard recurso="sales" accion="read">
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold text-slate-800">Ventas</h2>
            <p className="text-sm text-slate-500 mt-1">
              Cotización → Pedido (RV-01 stock + crédito) → Despacho → Factura IVA → Pagos
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <AuditTrailModal entidad="orden_venta" />
            <ReportExporter
              titulo="Facturas"
              columnas={[
                { key: 'codigo', label: 'Código' },
                { key: 'cliente_nombre', label: 'Cliente' },
                { key: 'estado', label: 'Estado' },
                { key: 'total', label: 'Total' },
                { key: 'saldo_pendiente', label: 'Saldo' },
              ]}
              filas={facturas as unknown as Array<Record<string, unknown>>}
              nombreArchivo="facturas.csv"
            />
            <button type="button" className="btn-secondary" onClick={() => void recargar()}>
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {PASOS.filter((p) => tabsVisibles.includes(p.id as 'cot' | 'ped' | 'des' | 'fac' | 'pag')).map((p) => {
            const Icon = p.icono;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setPaso(p.id)}
                className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium border ${
                  paso === p.id
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Icon className="h-4 w-4" />
                {p.label}
              </button>
            );
          })}
        </div>

        {paso === 'cot' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-700">Cotizaciones</h3>
              <DocumentActions
                etiqueta="Cotización"
                meta={{
                  titulo: 'Cotización Comercial',
                  numero: String(cotizaciones[0]?.codigo ?? 'COT-001'),
                  fecha: new Date().toLocaleString('es-ES'),
                  usuario: session?.nombreCompleto ?? '',
                  sede: session?.sede ?? 'CENTRAL',
                  tercero: [
                    { label: 'Cliente', valor: String(cotizaciones[0]?.cliente_nombre ?? 'Robotics Lab S.A.S.') },
                    { label: 'Estado', valor: String(cotizaciones[0]?.estado ?? 'ENVIADA') },
                    { label: 'Validez', valor: '15 días calendario' },
                    { label: 'Zona', valor: 'CENTRO' },
                  ],
                  totales: [
                    { label: 'Subtotal', valor: `$${(Number(cotizaciones[0]?.total ?? 2450.5) / 1.16).toFixed(2)}` },
                    { label: 'IVA (16%)', valor: `$${(Number(cotizaciones[0]?.total ?? 2450.5) - Number(cotizaciones[0]?.total ?? 2450.5) / 1.16).toFixed(2)}` },
                    { label: 'Total', valor: `$${Number(cotizaciones[0]?.total ?? 2450.5).toFixed(2)}` },
                  ],
                  observaciones: 'Precios en USD. Sujeto a disponibilidad de inventario al momento de confirmar.',
                }}
                columnas={[
                  { key: 'concepto', label: 'Concepto' },
                  { key: 'cantidad', label: 'Cant.', num: true },
                  { key: 'precio', label: 'P. Unit.', num: true },
                  { key: 'importe', label: 'Importe', num: true },
                ]}
                filas={[
                  { concepto: 'Microcontrolador STM32F103C8T6', cantidad: '150', precio: '$12.90', importe: '$1,935.00' },
                  { concepto: 'Módulo ESP32-WROOM-32', cantidad: '40', precio: '$9.75', importe: '$390.00' },
                ]}
              />
            </div>
            <AdvancedSearchTable<Fila & Record<string, unknown>>
              datos={cotizaciones as Array<Fila & Record<string, unknown>>}
              columnas={[
                { key: 'codigo', label: 'Código' },
                { key: 'cliente_nombre', label: 'Cliente' },
                { key: 'estado', label: 'Estado' },
                { key: 'total', label: 'Total', formatear: (v) => `$${Number(v ?? 0).toFixed(2)}` },
              ]}
              camposBusqueda={['codigo', 'cliente_nombre', 'estado']}
              titulo="Cotizaciones"
              vacio={cargando ? 'Cargando…' : 'Sin cotizaciones'}
            />
          </div>
        )}

        {paso === 'ped' && (
          <div className="space-y-4">
            {puedeEscribirPed && (
              <div className="card p-5">
                <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-2 mb-4">
                  <BadgeCheck className="h-4 w-4 text-emerald-600" />
                  Confirmar pedido — validación RV-01 en tiempo real
                </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label className="label">Código *</label>
                  <input
                    className={`input ${erroresPedido.codigo ? 'border-rose-400' : ''}`}
                    value={formPedido.codigo}
                    onChange={(e) => setFormPedido({ ...formPedido, codigo: e.target.value })}
                    placeholder="OV-001"
                  />
                </div>
                <div>
                  <label className="label">Cliente *</label>
                  <select
                    className={`input ${erroresPedido.clienteId ? 'border-rose-400' : ''}`}
                    value={formPedido.clienteId}
                    onChange={(e) => setFormPedido({ ...formPedido, clienteId: e.target.value })}
                  >
                    <option value="">Seleccione cliente…</option>
                    {clientes.map((c) => (
                      <option key={String(c.id)} value={String(c.id)}>
                        {String(c.razon_social ?? c.razonSocial ?? c.id)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Almacén</label>
                  <select
                    className="input"
                    value={formPedido.almacenId}
                    onChange={(e) => setFormPedido({ ...formPedido, almacenId: e.target.value })}
                  >
                    <option value="80000000-0000-4000-8000-000000000001">Central</option>
                    <option value="80000000-0000-4000-8000-000000000002">Logística</option>
                    <option value="80000000-0000-4000-8000-000000000003">Comercial</option>
                  </select>
                </div>
                <div>
                  <label className="label">Producto ID</label>
                  <input
                    className="input"
                    value={formPedido.productoId}
                    onChange={(e) => setFormPedido({ ...formPedido, productoId: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label">Cantidad *</label>
                  <input
                    type="number"
                    min={1}
                    className={`input ${erroresPedido.cantidad ? 'border-rose-400' : ''}`}
                    value={formPedido.cantidad}
                    onChange={(e) => setFormPedido({ ...formPedido, cantidad: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="label">Precio unitario</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    className="input"
                    value={formPedido.precioUnitario}
                    onChange={(e) => setFormPedido({ ...formPedido, precioUnitario: Number(e.target.value) })}
                  />
                </div>
              </div>

              {/* Panel RV-01 en vivo */}
              {clienteSeleccionado && (
                <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-semibold text-slate-600 uppercase mb-2">
                    Validación de crédito (RV-01)
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                    <div>
                      <p className="text-slate-500 text-xs">Límite</p>
                      <p className="font-semibold">
                        $
                        {Number(
                          clienteSeleccionado.limite_credito ?? clienteSeleccionado.limiteCredito ?? 0,
                        ).toFixed(2)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500 text-xs">Saldo pendiente</p>
                      <p className="font-semibold">
                        $
                        {Number(
                          clienteSeleccionado.saldo_pendiente ?? clienteSeleccionado.saldoPendiente ?? 0,
                        ).toFixed(2)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500 text-xs">Total pedido (c/IVA)</p>
                      <p className="font-semibold text-brand-700">${totalEstimado.toFixed(2)}</p>
                    </div>
                    <div>
                      <p className="text-slate-500 text-xs">Disponible tras pedido</p>
                      <p
                        className={`font-semibold ${
                          Number(clienteSeleccionado.limite_credito ?? clienteSeleccionado.limiteCredito ?? 0) -
                            Number(clienteSeleccionado.saldo_pendiente ?? clienteSeleccionado.saldoPendiente ?? 0) -
                            totalEstimado >=
                          0
                            ? 'text-emerald-600'
                            : 'text-rose-600'
                        }`}
                      >
                        $
                        {(
                          Number(clienteSeleccionado.limite_credito ?? clienteSeleccionado.limiteCredito ?? 0) -
                          Number(clienteSeleccionado.saldo_pendiente ?? clienteSeleccionado.saldoPendiente ?? 0) -
                          totalEstimado
                        ).toFixed(2)}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {erroresPedido.credito && (
                <p className="mt-2 text-sm text-rose-600">{erroresPedido.credito}</p>
              )}

              <div className="mt-4 flex justify-end">
                <button type="button" className="btn-success" onClick={() => void confirmarPedido()}>
                  <Send className="h-4 w-4" />
                  Confirmar pedido
                </button>
              </div>
              </div>
            )}

            <AdvancedSearchTable<Fila & Record<string, unknown>>
              datos={ordenes as Array<Fila & Record<string, unknown>>}
              columnas={[
                { key: 'codigo', label: 'Código' },
                { key: 'cliente_nombre', label: 'Cliente' },
                { key: 'estado', label: 'Estado' },
                { key: 'total', label: 'Total', formatear: (v) => `$${Number(v ?? 0).toFixed(2)}` },
              ]}
              camposBusqueda={['codigo', 'cliente_nombre', 'estado']}
              titulo="Órdenes de venta"
              vacio={cargando ? 'Cargando…' : 'Sin órdenes'}
            />
          </div>
        )}

        {paso === 'des' && (
          <div className="card p-6">
            <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-2 mb-2">
              <Truck className="h-4 w-4 text-brand-600" />
              Despacho con guía de transportista
            </h3>
            <p className="text-sm text-slate-500 mb-4">
              Los despachos se generan desde una orden confirmada e impactan inventario
              (salida + liberación de reserva).
            </p>
            {puedeEscribirDes && (
              <button
                type="button"
                className="btn-primary"
                onClick={() =>
                  notify.info('Despachos', 'Use el módulo de pedidos confirmados para despachar', 'Ventas')
                }
              >
                <Truck className="h-4 w-4" />
                Registrar despacho
              </button>
            )}
          </div>
        )}

        {paso === 'fac' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-700">Facturas</h3>
              <DocumentActions
                etiqueta="Factura"
                meta={{
                  titulo: 'Factura de Venta',
                  numero: String(facturas[0]?.codigo ?? 'FAC-001'),
                  fecha: new Date().toLocaleString('es-ES'),
                  usuario: session?.nombreCompleto ?? '',
                  sede: session?.sede ?? 'CENTRAL',
                  tercero: [
                    { label: 'Cliente', valor: String(facturas[0]?.cliente_nombre ?? 'Robotics Lab S.A.S.') },
                    { label: 'Estado', valor: String(facturas[0]?.estado ?? 'PARCIAL') },
                    { label: 'Emisión', valor: String(facturas[0]?.fecha_emision ?? '') },
                    { label: 'Vencimiento', valor: String(facturas[0]?.fecha_vencimiento ?? '') },
                  ],
                  totales: [
                    { label: 'Subtotal', valor: `$${Number(facturas[0]?.subtotal ?? 0).toFixed(2)}` },
                    { label: 'IVA (16%)', valor: `$${Number(facturas[0]?.impuestos ?? 0).toFixed(2)}` },
                    { label: 'Total', valor: `$${Number(facturas[0]?.total ?? 0).toFixed(2)}` },
                    { label: 'Saldo pendiente', valor: `$${Number(facturas[0]?.saldo_pendiente ?? 0).toFixed(2)}` },
                  ],
                  observaciones: 'Pago mediante transferencia bancaria. Retención en la fuente según normativa vigente.',
                }}
                columnas={[
                  { key: 'concepto', label: 'Concepto' },
                  { key: 'cantidad', label: 'Cant.', num: true },
                  { key: 'precio', label: 'P. Unit.', num: true },
                  { key: 'importe', label: 'Importe', num: true },
                ]}
                filas={[
                  { concepto: 'Microcontrolador STM32F103C8T6', cantidad: '150', precio: '$12.90', importe: '$1,935.00' },
                  { concepto: 'Módulo ESP32-WROOM-32', cantidad: '40', precio: '$9.75', importe: '$390.00' },
                ]}
              />
            </div>
            <AdvancedSearchTable<Fila & Record<string, unknown>>
              datos={facturas as Array<Fila & Record<string, unknown>>}
              columnas={[
                { key: 'codigo', label: 'Código' },
                { key: 'cliente_nombre', label: 'Cliente' },
                { key: 'estado', label: 'Estado' },
                { key: 'subtotal', label: 'Subtotal', formatear: (v) => `$${Number(v ?? 0).toFixed(2)}` },
                { key: 'impuestos', label: 'IVA', formatear: (v) => `$${Number(v ?? 0).toFixed(2)}` },
                { key: 'total', label: 'Total', formatear: (v) => `$${Number(v ?? 0).toFixed(2)}` },
              ]}
              camposBusqueda={['codigo', 'cliente_nombre']}
              titulo="Facturas (IVA calculado automáticamente)"
              vacio={cargando ? 'Cargando…' : 'Sin facturas'}
              filtros={[
                {
                  key: 'estado',
                  label: 'Estado',
                  tipo: 'SELECT',
                  opciones: [
                    { value: 'EMITIDA', label: 'Emitida' },
                    { value: 'PARCIAL', label: 'Parcial' },
                    { value: 'PAGADA', label: 'Pagada' },
                  ],
                },
              ]}
            />
          </div>
        )}

        {paso === 'pag' && (
          <AdvancedSearchTable<Fila & Record<string, unknown>>
            datos={pagos as Array<Fila & Record<string, unknown>>}
            columnas={[
              { key: 'codigo', label: 'Código' },
              { key: 'cliente_nombre', label: 'Cliente' },
              { key: 'metodo', label: 'Método' },
              { key: 'monto', label: 'Monto', formatear: (v) => `$${Number(v ?? 0).toFixed(2)}` },
              { key: 'fecha_pago', label: 'Fecha' },
            ]}
            camposBusqueda={['codigo', 'cliente_nombre', 'metodo']}
            titulo="Registro de pagos"
            vacio={cargando ? 'Cargando…' : 'Sin pagos'}
          />
        )}
      </div>
    </AuthGuard>
  );
}

export default SalesPage;
