import { useCallback, useEffect, useState } from 'react';
import { KeyRound, RefreshCw, ShieldCheck, Users } from 'lucide-react';
import { api, endpoints } from '../../services/api';
import { AuthGuard } from '../../shared/AuthGuard';
import { AdvancedSearchTable } from '../../shared/AdvancedSearchTable';
import { ReportExporter } from '../../shared/ReportExporter';
import { AuditTrailModal } from '../../shared/AuditTrailModal';
import { GenericCrudView } from '../../shared/GenericCrudView';
import { useAuth } from '../../shared/AuthProvider';
import { notify } from '../../shared/notification.service';
import type { CrudFieldDefinition } from '../../types/contracts';

type Fila = Record<string, unknown> & { id?: string };
type Usuario = Record<string, unknown> & { id: string };

const TABS = [
  { id: 'usuarios', label: 'Usuarios', icono: Users },
  { id: 'roles', label: 'Roles y Permisos RBAC', icono: KeyRound },
  { id: 'auditoria', label: 'Auditoría global', icono: ShieldCheck },
] as const;

const camposUsuario: CrudFieldDefinition<Usuario>[] = [
  { key: 'username', label: 'Usuario', tipo: 'TEXTO', requerido: true, mostrarEnTabla: true },
  { key: 'email', label: 'Correo', tipo: 'EMAIL', requerido: true, reglas: ['EMAIL'], mostrarEnTabla: true },
  {
    key: 'password',
    label: 'Contraseña',
    tipo: 'TEXTO',
    requerido: true,
    placeholder: 'Mínimo 6 caracteres',
    mostrarEnTabla: false,
  },
  { key: 'nombreCompleto', label: 'Nombre completo', tipo: 'TEXTO', requerido: true, span: 2, mostrarEnTabla: true },
  {
    key: 'sede',
    label: 'Sede',
    tipo: 'SELECT',
    requerido: true,
    mostrarEnTabla: true,
    opciones: [
      { value: 'CENTRAL', label: 'Central' },
      { value: 'LOGISTICA', label: 'Logística' },
      { value: 'COMERCIAL', label: 'Comercial' },
    ],
  },
  {
    key: 'roles',
    label: 'Rol',
    tipo: 'SELECT',
    requerido: true,
    mostrarEnTabla: true,
    opciones: [
      { value: 'ADMIN', label: 'Administrador' },
      { value: 'COMPRAS', label: 'Compras' },
      { value: 'ALMACEN', label: 'Almacén' },
      { value: 'VENTAS', label: 'Ventas' },
      { value: 'CONTADOR', label: 'Contador' },
      { value: 'RRHH', label: 'Recursos Humanos' },
    ],
    formatear: (v) => String(v ?? ''),
  },
  {
    key: 'estado',
    label: 'Estado',
    tipo: 'SELECT',
    mostrarEnTabla: true,
    readonly: true,
    opciones: [
      { value: 'ACTIVO', label: 'Activo' },
      { value: 'BLOQUEADO', label: 'Bloqueado' },
      { value: 'INACTIVO', label: 'Inactivo' },
    ],
    formatear: (v) => (
      <span
        className={`badge ${
          v === 'ACTIVO' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
        }`}
      >
        {String(v ?? 'ACTIVO')}
      </span>
    ),
  },
];

const ROLES_RBAC = [
  { codigo: 'ADMIN', nombre: 'Administrador', permisos: ['Todos los módulos', 'Gestión de usuarios', 'Auditoría'] },
  { codigo: 'COMPRAS', nombre: 'Compras', permisos: ['Catálogo y proveedores', 'Compras total', 'Stock consulta'] },
  { codigo: 'ALMACEN', nombre: 'Almacén', permisos: ['Inventario total', 'Recepciones', 'Despachos'] },
  { codigo: 'VENTAS', nombre: 'Ventas', permisos: ['Clientes y productos', 'Ventas (sin despachos)', 'Stock consulta'] },
  { codigo: 'CONTADOR', nombre: 'Contador', permisos: ['Contabilidad total', 'Compras consulta', 'Facturación consulta'] },
  { codigo: 'RRHH', nombre: 'Recursos Humanos', permisos: ['Recursos Humanos total'] },
] as const;

export function SecurityPage() {
  const { session } = useAuth();
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('usuarios');
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [eventos, setEventos] = useState<Fila[]>([]);
  const [cargando, setCargando] = useState(true);

  const recargar = useCallback(async () => {
    setCargando(true);
    try {
      const [u, e] = await Promise.all([
        api.get<unknown[]>(endpoints.security.users).catch(() => []),
        api.get<Fila[]>(`${endpoints.audit.events}?limit=200`).catch(() => []),
      ]);
      setUsuarios(
        ((Array.isArray(u) ? u : []) as Array<Record<string, unknown>>).map((raw) => ({
          ...raw,
          id: String(raw.id ?? ''),
          username: raw.username ?? raw.usuario ?? '',
          email: raw.email ?? raw.correo ?? '',
          password: '',
          nombreCompleto: raw.nombreCompleto ?? raw.nombre_completo ?? '',
          sede: raw.sede ?? 'CENTRAL',
          roles: Array.isArray(raw.roles) ? raw.roles.join(',') : String(raw.roles ?? ''),
          estado: raw.estado ?? 'ACTIVO',
        })) as Usuario[],
      );
      setEventos(Array.isArray(e) ? e : []);
    } catch (err) {
      notify.advertencia('Auditoría', err instanceof Error ? err.message : 'Error al cargar', 'Seguridad');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void recargar();
  }, [recargar]);

  return (
    <AuthGuard recurso="audit" accion="read">
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold text-slate-800">Seguridad y Auditoría</h2>
            <p className="text-sm text-slate-500 mt-1">
              Gestión de usuarios, roles RBAC y visor global de auditoría del sistema.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <AuditTrailModal entidad="usuario" etiqueta="Historial usuarios" />
            <ReportExporter
              titulo="Usuarios del sistema"
              columnas={[
                { key: 'username', label: 'Usuario' },
                { key: 'email', label: 'Correo' },
                { key: 'roles', label: 'Rol' },
                { key: 'sede', label: 'Sede' },
                { key: 'estado', label: 'Estado' },
              ]}
              filas={usuarios as unknown as Array<Record<string, unknown>>}
              nombreArchivo="usuarios-sistema.csv"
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
                    ? 'bg-slate-800 text-white border-slate-800'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        {tab === 'usuarios' && (
          <GenericCrudView<Usuario>
            titulo="Usuarios"
            descripcion="Altas, edición y activación/desactivación de cuentas"
            entidadAuditoria="usuario"
            columnas={camposUsuario}
            datos={usuarios}
            cargando={cargando}
            recusoRbac="audit"
            camposBusqueda={['username', 'email', 'nombreCompleto', 'roles']}
            filtros={[
              {
                key: 'estado',
                label: 'Estado',
                tipo: 'SELECT',
                opciones: [
                  { value: 'ACTIVO', label: 'Activo' },
                  { value: 'BLOQUEADO', label: 'Bloqueado' },
                  { value: 'INACTIVO', label: 'Inactivo' },
                ],
              },
              {
                key: 'roles',
                label: 'Rol',
                tipo: 'SELECT',
                opciones: [
                  { value: 'ADMIN', label: 'Administrador' },
                  { value: 'COMPRAS', label: 'Compras' },
                  { value: 'ALMACEN', label: 'Almacén' },
                  { value: 'VENTAS', label: 'Ventas' },
                  { value: 'CONTADOR', label: 'Contador' },
                  { value: 'RRHH', label: 'Recursos Humanos' },
                ],
              },
            ]}
            onRefrescar={recargar}
            onCrear={async (v) => {
              await api.post(endpoints.security.users, {
                username: v.username,
                email: v.email,
                password: v.password,
                nombreCompleto: v.nombreCompleto,
                sede: v.sede,
                roles: v.roles,
              });
            }}
            onActualizar={async (id, v) => {
              // Baja lógica / reactivación via PATCH status
              if (v.estado && String(v.estado) !== 'ACTIVO') {
                if (String(v.username) === session?.nombreAcceso || String(v.username) === 'admin') {
                  notify.advertencia(
                    'Operación bloqueada',
                    'No puede desactivar su propio usuario ni al administrador',
                    'Seguridad',
                  );
                  return;
                }
                await api.patch(endpoints.security.userStatus(id), { estado: v.estado });
                return;
              }
              await api.put(endpoints.security.user(id), {
                email: v.email,
                nombreCompleto: v.nombreCompleto,
                sede: v.sede,
                roles: v.roles,
              });
            }}
            onEliminar={async (id) => {
              const target = usuarios.find((u) => u.id === id);
              if (target && (String(target.username) === 'admin' || String(target.username) === session?.nombreAcceso)) {
                notify.advertencia(
                  'Operación bloqueada',
                  'No puede desactivar su propio usuario ni al administrador',
                  'Seguridad',
                );
                return;
              }
              // Baja lógica: estado INACTIVO
              await api.patch(endpoints.security.userStatus(id), { estado: 'INACTIVO' });
            }}
          />
        )}

        {tab === 'roles' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {ROLES_RBAC.map((rol) => (
                <div key={rol.codigo} className="card p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-semibold text-slate-800">{rol.nombre}</h3>
                    <span className="badge bg-brand-100 text-brand-800">{rol.codigo}</span>
                  </div>
                  <ul className="space-y-1">
                    {rol.permisos.map((p) => (
                      <li key={p} className="text-xs text-slate-600 flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        {p}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div className="card p-4">
              <h3 className="text-sm font-semibold text-slate-800 mb-2">Su sesión actual</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                <div>
                  <p className="text-xs text-slate-500">Usuario</p>
                  <p className="font-medium">{session?.nombreAcceso}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Roles</p>
                  <p className="font-medium">{session?.roles.join(', ')}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Sede</p>
                  <p className="font-medium">{session?.sede}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Permisos</p>
                  <p className="font-medium">{session?.permisos.length ?? 0} asignados</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'auditoria' && (
          <AdvancedSearchTable<Fila & Record<string, unknown>>
            datos={eventos as Array<Fila & Record<string, unknown>>}
            columnas={[
              {
                key: 'fecha',
                label: 'Fecha',
                formatear: (v) => {
                  try {
                    return new Date(String(v)).toLocaleString('es-ES');
                  } catch {
                    return String(v ?? '');
                  }
                },
              },
              {
                key: 'accion',
                label: 'Acción',
                formatear: (v) => <span className="badge bg-slate-100 text-slate-700">{String(v)}</span>,
              },
              { key: 'entidad', label: 'Entidad' },
              { key: 'entidad_id', label: 'Registro' },
              { key: 'username', label: 'Usuario' },
            ]}
            camposBusqueda={['accion', 'entidad', 'username']}
            titulo="Visor global de auditoría (eventos inmutables)"
            vacio={cargando ? 'Cargando…' : 'Sin eventos registrados'}
            filtros={[
              { key: 'accion', label: 'Acción', tipo: 'TEXTO' },
              { key: 'entidad', label: 'Entidad', tipo: 'TEXTO' },
            ]}
          />
        )}
      </div>
    </AuthGuard>
  );
}

export default SecurityPage;
