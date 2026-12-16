import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, endpoints } from '../../services/api';
import { GenericCrudView } from '../../shared/GenericCrudView';
import { AuthGuard } from '../../shared/AuthGuard';
import { useAuth } from '../../shared/AuthProvider';
import { mastersTabsPorRol, ocultarCosto, puedeEscribirTab, rolDe } from '../../shared/roleConfig';
import type { CrudFieldDefinition } from '../../types/contracts';

type Producto = Record<string, unknown> & { id: string };
type Proveedor = Record<string, unknown> & { id: string };
type Cliente = Record<string, unknown> & { id: string };
type Almacen = Record<string, unknown> & { id: string };

const TABS_TODAS = ['Productos', 'Proveedores', 'Clientes', 'Almacenes'] as const;
type Tab = (typeof TABS_TODAS)[number];

function construirCamposProducto(rol: string): CrudFieldDefinition<Producto>[] {
  const base: CrudFieldDefinition<Producto>[] = [
    { key: 'sku', label: 'SKU', tipo: 'TEXTO', requerido: true, reglas: ['SKU_UNICO'], mostrarEnTabla: true },
    { key: 'codigoBarras', label: 'Código de barras', tipo: 'TEXTO', requerido: true, reglas: ['CODIGO_BARRAS_UNICO'] },
    { key: 'nombre', label: 'Nombre', tipo: 'TEXTO', requerido: true, span: 2, mostrarEnTabla: true },
    {
      key: 'categoria_nombre',
      label: 'Categoría',
      tipo: 'TEXTO',
      readonly: true,
      mostrarEnTabla: true,
      formatear: (v) => (v ? String(v) : 'Sin categoría'),
    },
    { key: 'categoriaId', label: 'Categoría ID', tipo: 'TEXTO', mostrarEnTabla: false },
    { key: 'descripcion', label: 'Descripción', tipo: 'TEXTAREA', span: 2 },
    {
      key: 'unidadMedida',
      label: 'Unidad',
      tipo: 'SELECT',
      requerido: true,
      opciones: [
        { value: 'UND', label: 'Und' },
        { value: 'MT', label: 'Metro' },
        { value: 'KG', label: 'Kg' },
        { value: 'LT', label: 'Litro' },
        { value: 'CAJA', label: 'Caja' },
        { value: 'ROLLO', label: 'Rollo' },
      ],
    },
    {
      key: 'precioVenta',
      label: 'Precio venta',
      tipo: 'MONEDA',
      requerido: true,
      reglas: ['MONEDA_POSITIVA'],
      mostrarEnTabla: true,
      formatear: (v) => (typeof v === 'number' ? `$${v.toFixed(2)}` : String(v ?? '')),
    },
    {
      key: 'costoEstandar',
      label: 'Costo estándar',
      tipo: 'MONEDA',
      requerido: true,
      reglas: ['MONEDA_POSITIVA'],
      // Ventas no ve el costo estándar
      mostrarEnTabla: !ocultarCosto(rol as never),
    },
    {
      key: 'margen',
      label: 'Margen %',
      tipo: 'NUMERO',
      readonly: true,
      mostrarEnTabla: !ocultarCosto(rol as never),
      formatear: (_v, fila) => {
        const precio = Number(fila.precioVenta ?? 0);
        const costo = Number(fila.costoEstandar ?? 0);
        const margen = precio > 0 ? ((precio - costo) / precio) * 100 : 0;
        return `${margen.toFixed(1)}%`;
      },
    },
    { key: 'impuestoPct', label: 'Impuesto %', tipo: 'NUMERO', mostrarEnTabla: false },
  ];
  return base;
}

const camposProveedor: CrudFieldDefinition<Proveedor>[] = [
  { key: 'codigo', label: 'Código', tipo: 'TEXTO', requerido: true, mostrarEnTabla: true },
  { key: 'razonSocial', label: 'Razón social', tipo: 'TEXTO', requerido: true, span: 2, mostrarEnTabla: true },
  { key: 'nit', label: 'NIT', tipo: 'TEXTO', requerido: true, mostrarEnTabla: true },
  { key: 'email', label: 'Email', tipo: 'EMAIL' },
  { key: 'telefono', label: 'Teléfono', tipo: 'TEXTO' },
  { key: 'ciudad', label: 'Ciudad', tipo: 'TEXTO' },
  { key: 'diasCredito', label: 'Días crédito', tipo: 'NUMERO', mostrarEnTabla: true },
  { key: 'limiteCredito', label: 'Límite crédito', tipo: 'MONEDA', mostrarEnTabla: true },
];

const camposCliente: CrudFieldDefinition<Cliente>[] = [
  { key: 'codigo', label: 'Código', tipo: 'TEXTO', requerido: true, mostrarEnTabla: true },
  { key: 'razonSocial', label: 'Razón social', tipo: 'TEXTO', requerido: true, span: 2, mostrarEnTabla: true },
  { key: 'nit', label: 'NIT', tipo: 'TEXTO', requerido: true, mostrarEnTabla: true },
  { key: 'email', label: 'Email', tipo: 'EMAIL' },
  { key: 'telefono', label: 'Teléfono', tipo: 'TEXTO' },
  { key: 'zonaEntrega', label: 'Zona de entrega', tipo: 'SELECT', requerido: true, mostrarEnTabla: true, opciones: [
    { value: 'NORTE', label: 'Norte' }, { value: 'SUR', label: 'Sur' }, { value: 'ESTE', label: 'Este' },
    { value: 'OESTE', label: 'Oeste' }, { value: 'CENTRO', label: 'Centro' },
  ] },
  { key: 'limiteCredito', label: 'Límite de crédito', tipo: 'MONEDA', requerido: true, mostrarEnTabla: true },
  { key: 'diasCredito', label: 'Días crédito', tipo: 'NUMERO', mostrarEnTabla: true },
];

const camposAlmacen: CrudFieldDefinition<Almacen>[] = [
  { key: 'codigo', label: 'Código', tipo: 'TEXTO', requerido: true, mostrarEnTabla: true },
  { key: 'nombre', label: 'Nombre', tipo: 'TEXTO', requerido: true, mostrarEnTabla: true },
  { key: 'sede', label: 'Sede', tipo: 'SELECT', requerido: true, mostrarEnTabla: true, opciones: [
    { value: 'CENTRAL', label: 'Central' },
    { value: 'LOGISTICA', label: 'Logística' },
    { value: 'COMERCIAL', label: 'Comercial' },
  ] },
  { key: 'direccion', label: 'Dirección', tipo: 'TEXTO', span: 2 },
];

function normalizar(lista: unknown[]): Array<Record<string, unknown> & { id: string }> {
  return (lista ?? []).map((raw) => {
    const r = (raw ?? {}) as Record<string, unknown>;
    return {
      ...r,
      id: String(r.id ?? ''),
      // alias camelCase para el CRUD
      codigoBarras: r.codigoBarras ?? r.codigo_barras ?? '',
      precioVenta: r.precioVenta ?? r.precio_venta ?? 0,
      costoEstandar: r.costoEstandar ?? r.costo_estandar ?? 0,
      impuestoPct: r.impuestoPct ?? r.impuesto_pct ?? 0,
      unidadMedida: r.unidadMedida ?? r.unidad_medida ?? 'UND',
      razonSocial: r.razonSocial ?? r.razon_social ?? '',
      zonaEntrega: r.zonaEntrega ?? r.zona_entrega ?? 'CENTRO',
      limiteCredito: r.limiteCredito ?? r.limite_credito ?? 0,
      diasCredito: r.diasCredito ?? r.dias_credito ?? 0,
      categoria_nombre: r.categoria_nombre ?? r.categoriaNombre ?? r.categoria ?? '',
    };
  });
}

export function MastersPage() {
  const { session } = useAuth();
  const rol = rolDe(session?.roles ?? []);
  const tabsVisibles = useMemo(() => mastersTabsPorRol(rol) as Tab[], [rol]);
  const [tab, setTab] = useState<Tab>((mastersTabsPorRol(rol)[0] as Tab) ?? 'Productos');
  const camposProducto = useMemo(() => construirCamposProducto(rol), [rol]);
  const puedeProductos = puedeEscribirTab(rol, 'masters', 'Productos');
  const puedeProveedores = puedeEscribirTab(rol, 'masters', 'Proveedores');
  const puedeClientes = puedeEscribirTab(rol, 'masters', 'Clientes');
  const [productos, setProductos] = useState<Producto[]>([]);
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [almacenes, setAlmacenes] = useState<Almacen[]>([]);
  const [cargando, setCargando] = useState(true);

  const recargar = useCallback(async () => {
    setCargando(true);
    try {
      const [p, pr, c, a] = await Promise.all([
        api.get<unknown[]>(endpoints.masters.products),
        api.get<unknown[]>(endpoints.masters.suppliers),
        api.get<unknown[]>(endpoints.masters.customers),
        api.get<unknown[]>(endpoints.masters.warehouses),
      ]);
      setProductos(normalizar(p) as Producto[]);
      setProveedores(normalizar(pr) as Proveedor[]);
      setClientes(normalizar(c) as Cliente[]);
      setAlmacenes(normalizar(a) as Almacen[]);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void recargar();
  }, [recargar]);

  return (
    <AuthGuard recurso="masters" accion="read">
      <div className="space-y-4">
        <div>
          <h2 className="text-2xl font-semibold text-slate-800">Gestión Maestra</h2>
          <p className="text-sm text-slate-500 mt-1">
            Productos, proveedores, clientes y almacenes de TechSupply Solutions.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
          {tabsVisibles.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                tab === t
                  ? 'bg-brand-600 text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {tab === 'Productos' && tabsVisibles.includes('Productos') && (
          <GenericCrudView<Producto>
            titulo="Productos"
            descripcion="SKU, código de barras, precio de venta y costo estándar"
            entidadAuditoria="producto"
            columnas={camposProducto}
            datos={productos}
            cargando={cargando}
            recusoRbac="masters"
            permitirCrear={puedeProductos}
            permitirEditar={puedeProductos}
            permitirEliminar={puedeProductos}
            filtros={[
              {
                key: 'unidadMedida',
                label: 'Unidad',
                tipo: 'SELECT',
                opciones: [
                  { value: 'UND', label: 'Und' },
                  { value: 'MT', label: 'Metro' },
                  { value: 'CAJA', label: 'Caja' },
                ],
              },
            ]}
            camposBusqueda={['sku', 'nombre', 'codigoBarras']}
            onRefrescar={recargar}
            onCrear={async (v) => {
              await api.post(endpoints.masters.products, {
                categoriaId: (v.categoriaId as string) || null,
                sku: v.sku,
                codigoBarras: v.codigoBarras,
                nombre: v.nombre,
                descripcion: v.descripcion,
                unidadMedida: v.unidadMedida || 'UND',
                precioVenta: Number(v.precioVenta ?? 0),
                costoEstandar: Number(v.costoEstandar ?? 0),
                impuestoPct: Number(v.impuestoPct ?? 0),
              });
            }}
            onActualizar={async (id, v) => {
              await api.put(`${endpoints.masters.products}/${id}`, {
                nombre: v.nombre,
                descripcion: v.descripcion,
                precioVenta: Number(v.precioVenta ?? 0),
                costoEstandar: Number(v.costoEstandar ?? 0),
                estado: v.estado,
              });
            }}
            onEliminar={async (id) => {
              await api.put(`${endpoints.masters.products}/${id}`, { estado: 'DESCONTINUADO' });
            }}
          />
        )}

        {tab === 'Proveedores' && tabsVisibles.includes('Proveedores') && (
          <GenericCrudView<Proveedor>
            titulo="Proveedores"
            descripcion="Maestro de proveedores con días y límite de crédito"
            entidadAuditoria="proveedor"
            columnas={camposProveedor}
            datos={proveedores}
            cargando={cargando}
            recusoRbac="masters"
            permitirCrear={puedeProveedores}
            permitirEditar={puedeProveedores}
            permitirEliminar={puedeProveedores}
            camposBusqueda={['razonSocial', 'nit', 'codigo']}
            onRefrescar={recargar}
            onCrear={async (v) => {
              await api.post(endpoints.masters.suppliers, {
                codigo: v.codigo,
                razonSocial: v.razonSocial,
                nit: v.nit,
                email: v.email,
                telefono: v.telefono,
                ciudad: v.ciudad,
                diasCredito: Number(v.diasCredito ?? 0),
                limiteCredito: Number(v.limiteCredito ?? 0),
              });
            }}
            onActualizar={async (id, v) => {
              await api.put(`${endpoints.masters.suppliers}/${id}`, {
                razonSocial: v.razonSocial,
                email: v.email,
                diasCredito: Number(v.diasCredito ?? 0),
                limiteCredito: Number(v.limiteCredito ?? 0),
                estado: v.estado,
              });
            }}
            onEliminar={async (id) => {
              await api.put(`${endpoints.masters.suppliers}/${id}`, { estado: 'INACTIVO' });
            }}
          />
        )}

        {tab === 'Clientes' && tabsVisibles.includes('Clientes') && (
          <GenericCrudView<Cliente>
            titulo="Clientes"
            descripcion="Límite de crédito y zona de entrega"
            entidadAuditoria="cliente"
            columnas={camposCliente}
            datos={clientes}
            cargando={cargando}
            recusoRbac="masters"
            permitirCrear={puedeClientes}
            permitirEditar={puedeClientes}
            permitirEliminar={puedeClientes}
            filtros={[
              {
                key: 'zonaEntrega',
                label: 'Zona',
                tipo: 'SELECT',
                opciones: [
                  { value: 'NORTE', label: 'Norte' },
                  { value: 'SUR', label: 'Sur' },
                  { value: 'ESTE', label: 'Este' },
                  { value: 'OESTE', label: 'Oeste' },
                  { value: 'CENTRO', label: 'Centro' },
                ],
              },
            ]}
            camposBusqueda={['razonSocial', 'nit', 'codigo']}
            onRefrescar={recargar}
            onCrear={async (v) => {
              await api.post(endpoints.masters.customers, {
                codigo: v.codigo,
                razonSocial: v.razonSocial,
                nit: v.nit,
                email: v.email,
                telefono: v.telefono,
                ciudad: v.ciudad,
                zonaEntrega: v.zonaEntrega || 'CENTRO',
                limiteCredito: Number(v.limiteCredito ?? 0),
                diasCredito: Number(v.diasCredito ?? 0),
              });
            }}
            onActualizar={async (id, v) => {
              await api.put(`${endpoints.masters.customers}/${id}`, {
                razonSocial: v.razonSocial,
                email: v.email,
                zonaEntrega: v.zonaEntrega || 'CENTRO',
                limiteCredito: Number(v.limiteCredito ?? 0),
                diasCredito: Number(v.diasCredito ?? 0),
                estado: v.estado,
              });
            }}
            onEliminar={async (id) => {
              await api.put(`${endpoints.masters.customers}/${id}`, { estado: 'INACTIVO' });
            }}
          />
        )}

        {tab === 'Almacenes' && tabsVisibles.includes('Almacenes') && (
          <GenericCrudView<Almacen>
            titulo="Almacenes"
            descripcion="Sedes CENTRAL, LOGISTICA y COMERCIAL"
            entidadAuditoria="almacen"
            columnas={camposAlmacen}
            datos={almacenes}
            cargando={cargando}
            recusoRbac="masters"
            permitirCrear={false}
            permitirEliminar={false}
            filtros={[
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
            camposBusqueda={['nombre', 'codigo']}
            onRefrescar={recargar}
            onCrear={async () => undefined}
            onActualizar={async () => undefined}
          />
        )}
      </div>
    </AuthGuard>
  );
}

export default MastersPage;
