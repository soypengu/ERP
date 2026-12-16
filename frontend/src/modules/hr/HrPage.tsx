import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  RefreshCw,
  UserCheck,
  Users,
  Wallet,
  XCircle,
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
type Empleado = Record<string, unknown> & { id: string };

const camposEmpleado: CrudFieldDefinition<Empleado>[] = [
  { key: 'codigo', label: 'Código', tipo: 'TEXTO', requerido: true, mostrarEnTabla: true },
  {
    key: 'nombres',
    label: 'Nombres',
    tipo: 'TEXTO',
    requerido: true,
    mostrarEnTabla: true,
  },
  { key: 'apellidos', label: 'Apellidos', tipo: 'TEXTO', requerido: true, mostrarEnTabla: true },
  { key: 'email', label: 'Correo', tipo: 'EMAIL', requerido: true, reglas: ['EMAIL'], mostrarEnTabla: true },
  { key: 'numeroDocumento', label: 'Documento', tipo: 'TEXTO', requerido: true, mostrarEnTabla: false },
  {
    key: 'departamento_nombre',
    label: 'Departamento',
    tipo: 'TEXTO',
    readonly: true,
    mostrarEnTabla: true,
    formatear: (v) => String(v ?? '—'),
  },
  {
    key: 'puesto_nombre',
    label: 'Puesto',
    tipo: 'TEXTO',
    readonly: true,
    mostrarEnTabla: true,
    formatear: (v) => String(v ?? '—'),
  },
  {
    key: 'salario_base',
    label: 'Salario base',
    tipo: 'MONEDA',
    requerido: true,
    reglas: ['MONEDA_POSITIVA'],
    mostrarEnTabla: true,
    formatear: (v) => (typeof v === 'number' ? `$${v.toFixed(2)}` : String(v ?? '—')),
  },
  {
    key: 'estado',
    label: 'Estado',
    tipo: 'SELECT',
    mostrarEnTabla: true,
    opciones: [
      { value: 'ACTIVO', label: 'Activo' },
      { value: 'VACACIONES', label: 'Vacaciones' },
      { value: 'SUSPENDIDO', label: 'Suspendido' },
      { value: 'RETIRADO', label: 'Retirado (baja)' },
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
  { key: 'telefono', label: 'Teléfono', tipo: 'TEXTO', mostrarEnTabla: false },
];

const TABS = [
  { id: 'empleados', label: 'Empleados', icono: Users },
  { id: 'asistencia', label: 'Asistencia', icono: Clock },
  { id: 'vacaciones', label: 'Vacaciones', icono: CalendarDays },
  { id: 'nomina', label: 'Nómina (RH-03)', icono: Wallet },
] as const;

export function HrPage() {
  const { session, tienePermiso } = useAuth();
  const puedeEscribir = tienePermiso('HR_WRITE');
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('empleados');
  const [empleados, setEmpleados] = useState<Fila[]>([]);
  const [asistencias, setAsistencias] = useState<Fila[]>([]);
  const [vacaciones, setVacaciones] = useState<Fila[]>([]);
  const [nominas, setNominas] = useState<Fila[]>([]);
  const [departamentos, setDepartamentos] = useState<Fila[]>([]);
  const [cargando, setCargando] = useState(true);

  const [formNomina, setFormNomina] = useState({
    codigo: '',
    periodo: new Date().toISOString().slice(0, 7),
    empleadoId: '',
    salarioBase: 1500,
  });
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [empleadosNomina, setEmpleadosNomina] = useState<string[]>([]);

  const recargar = useCallback(async () => {
    setCargando(true);
    try {
      const [e, a, v, n, d] = await Promise.all([
        api.get<Fila[]>(endpoints.hr.employees),
        api.get<Fila[]>(endpoints.hr.attendance),
        api.get<Fila[]>(`${endpoints.hr.vacations}`),
        api.get<Fila[]>(endpoints.hr.payrolls),
        api.get<Fila[]>(endpoints.hr.departments),
      ]);
      setEmpleados(Array.isArray(e) ? e : []);
      setAsistencias(Array.isArray(a) ? a : []);
      setVacaciones(Array.isArray(v) ? v : []);
      setNominas(Array.isArray(n) ? n : []);
      setDepartamentos(Array.isArray(d) ? d : []);
    } catch (err) {
      notify.advertencia('RRHH', err instanceof Error ? err.message : 'Error al cargar', 'RRHH');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void recargar();
  }, [recargar]);

  async function procesarNomina() {
    const resultado = validarCampos([
      { key: 'codigo', label: 'Código', valor: formNomina.codigo, reglas: ['REQUERIDO'] },
      { key: 'periodo', label: 'Período', valor: formNomina.periodo, reglas: ['REQUERIDO'] },
      {
        key: 'empleados',
        label: 'Empleados',
        valor: empleadosNomina,
        reglas: ['SIN_DUPLICADOS_NOMINA'],
      },
    ]);
    setErrores(resultado.errores);
    if (!resultado.valido) {
      notify.advertencia('RH-03', Object.values(resultado.errores)[0] ?? 'Error de validación', 'RRHH');
      return;
    }
    try {
      await api.post(endpoints.hr.payrolls, {
        codigo: formNomina.codigo,
        periodo: formNomina.periodo,
        tipo: 'ORDINARIA',
        fechaInicio: `${formNomina.periodo}-01`,
        fechaFin: `${formNomina.periodo}-28`,
        detalles: empleadosNomina.map((id) => ({
          empleadoId: id,
          salarioBase: Number(formNomina.salarioBase),
          bonificaciones: 0,
          horasExtra: 0,
          descuentos: 0,
        })),
      });
      notify.exito('Nómina procesada', 'RH-03 validado · sin duplicados', 'RRHH');
      setEmpleadosNomina([]);
      await recargar();
    } catch (err) {
      notify.critico('RH-03', err instanceof Error ? err.message : 'No se pudo procesar', 'RRHH');
    }
  }

  const empleadosDuplicados = useMemo(() => {
    const set = new Set(empleadosNomina);
    return set.size !== empleadosNomina.length;
  }, [empleadosNomina]);

  return (
    <AuthGuard recurso="hr" accion="read">
      <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold text-slate-800">Recursos Humanos</h2>
            <p className="text-sm text-slate-500 mt-1">
              Empleados, asistencia, vacaciones y nómina con validación RH-03 (sin duplicados).
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <AuditTrailModal entidad="nomina" />
            <ReportExporter
              titulo="Empleados"
              columnas={[
                { key: 'codigo', label: 'Código' },
                { key: 'nombres', label: 'Nombres' },
                { key: 'apellidos', label: 'Apellidos' },
                { key: 'email', label: 'Email' },
                { key: 'departamento_nombre', label: 'Departamento' },
              ]}
              filas={empleados as unknown as Array<Record<string, unknown>>}
              nombreArchivo="empleados.csv"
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
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        {tab === 'empleados' && (
          <GenericCrudView<Empleado>
            titulo="Empleados"
            descripcion="Altas, edición y baja lógica de la plantilla"
            entidadAuditoria="empleado"
            columnas={camposEmpleado}
            datos={(empleados as Empleado[]).map((e) => ({
              ...e,
              id: String(e.id ?? ''),
              salario_base: Number(e.salario_base ?? e.salarioBase ?? 0),
              numeroDocumento: e.numeroDocumento ?? e.numero_documento ?? '',
            }))}
            cargando={cargando}
            recusoRbac="hr"
            camposBusqueda={['codigo', 'nombres', 'apellidos', 'email']}
            filtros={[
              {
                key: 'estado',
                label: 'Estado',
                tipo: 'SELECT',
                opciones: [
                  { value: 'ACTIVO', label: 'Activo' },
                  { value: 'VACACIONES', label: 'Vacaciones' },
                  { value: 'RETIRADO', label: 'Retirado' },
                ],
              },
            ]}
            onRefrescar={recargar}
            onCrear={async (v) => {
              await api.post(endpoints.hr.employees, {
                codigo: v.codigo,
                numeroDocumento: v.numeroDocumento,
                nombres: v.nombres,
                apellidos: v.apellidos,
                email: v.email,
                telefono: v.telefono,
                fechaIngreso: new Date().toISOString().slice(0, 10),
                salarioBase: Number(v.salario_base ?? 0),
              });
            }}
            onActualizar={async (id, v) => {
              await api.put(`${endpoints.hr.employees}/${id}`, {
                nombres: v.nombres,
                apellidos: v.apellidos,
                email: v.email,
                telefono: v.telefono,
                salarioBase: Number(v.salario_base ?? 0),
                estado: v.estado,
              });
            }}
            onEliminar={async (id) => {
              // Baja lógica: estado RETIRADO
              await api.put(`${endpoints.hr.employees}/${id}`, { estado: 'RETIRADO' });
            }}
          />
        )}

        {tab === 'asistencia' && (
          <AdvancedSearchTable<Fila & Record<string, unknown>>
            datos={asistencias as Array<Fila & Record<string, unknown>>}
            columnas={[
              { key: 'empleado_nombre', label: 'Empleado' },
              { key: 'fecha', label: 'Fecha' },
              { key: 'hora_entrada', label: 'Entrada' },
              { key: 'hora_salida', label: 'Salida' },
              { key: 'estado', label: 'Estado' },
            ]}
            camposBusqueda={['empleado_nombre', 'estado']}
            titulo="Control de asistencia"
            vacio={cargando ? 'Cargando…' : 'Sin registros de asistencia'}
          />
        )}

        {tab === 'vacaciones' && (
          <AdvancedSearchTable<Fila & Record<string, unknown>>
            datos={vacaciones as Array<Fila & Record<string, unknown>>}
            columnas={[
              { key: 'empleado_nombre', label: 'Empleado' },
              { key: 'fecha_inicio', label: 'Inicio' },
              { key: 'fecha_fin', label: 'Fin' },
              { key: 'dias_solicitados', label: 'Días' },
              { key: 'estado', label: 'Estado' },
            ]}
            camposBusqueda={['empleado_nombre', 'estado']}
            titulo="Solicitudes de vacaciones"
            vacio={cargando ? 'Cargando…' : 'Sin solicitudes'}
            accionesFila={(fila) =>
              puedeEscribir && String(fila.estado) === 'PENDIENTE' ? (
                <div className="flex gap-1 justify-end">
                  <button
                    type="button"
                    className="p-1.5 rounded-lg hover:bg-emerald-50 text-emerald-600"
                    title="Aprobar"
                    onClick={async () => {
                      try {
                        await api.post(`${endpoints.hr.vacations}/${String(fila.id)}/approve`, {
                          estado: 'APROBADA',
                        });
                        notify.exito('Vacaciones aprobadas', String(fila.empleado_nombre ?? ''), 'RRHH');
                        await recargar();
                      } catch (err) {
                        notify.critico('Error', err instanceof Error ? err.message : '', 'RRHH');
                      }
                    }}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600"
                    title="Rechazar"
                    onClick={async () => {
                      try {
                        await api.post(`${endpoints.hr.vacations}/${String(fila.id)}/approve`, {
                          estado: 'RECHAZADA',
                        });
                        notify.advertencia('Vacaciones rechazadas', String(fila.empleado_nombre ?? ''), 'RRHH');
                        await recargar();
                      } catch (err) {
                        notify.critico('Error', err instanceof Error ? err.message : '', 'RRHH');
                      }
                    }}
                  >
                    <XCircle className="h-4 w-4" />
                  </button>
                </div>
              ) : null
            }
          />
        )}

        {tab === 'nomina' && (
          <div className="space-y-4">
            {puedeEscribir && (
              <div className="card p-5">
                <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-2 mb-4">
                  <Wallet className="h-4 w-4 text-rose-600" />
                  Procesar nómina — validación RH-03 (sin empleados duplicados)
                </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="label">Código *</label>
                  <input
                    className={`input ${errores.codigo ? 'border-rose-400' : ''}`}
                    value={formNomina.codigo}
                    onChange={(e) => setFormNomina({ ...formNomina, codigo: e.target.value })}
                    placeholder="NOM-002"
                  />
                </div>
                <div>
                  <label className="label">Período (YYYY-MM) *</label>
                  <input
                    className="input"
                    value={formNomina.periodo}
                    onChange={(e) => setFormNomina({ ...formNomina, periodo: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label">Salario base</label>
                  <input
                    type="number"
                    min={0}
                    className="input"
                    value={formNomina.salarioBase}
                    onChange={(e) => setFormNomina({ ...formNomina, salarioBase: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="label">Agregar empleado</label>
                  <select
                    className={`input ${errores.empleados || empleadosDuplicados ? 'border-rose-400' : ''}`}
                    value=""
                    onChange={(e) => {
                      if (e.target.value) {
                        setEmpleadosNomina((prev) => [...prev, e.target.value]);
                      }
                    }}
                  >
                    <option value="">Seleccione…</option>
                    {empleados.map((emp) => (
                      <option key={String(emp.id)} value={String(emp.id)}>
                        {String(emp.nombres ?? '')} {String(emp.apellidos ?? '')}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {empleadosNomina.map((id, idx) => {
                  const emp = empleados.find((e) => String(e.id) === id);
                  return (
                    <span
                      key={`${id}-${idx}`}
                      className={`badge ${
                        empleadosDuplicados ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {String(emp?.nombres ?? '')} {String(emp?.apellidos ?? id)}
                      <button
                        type="button"
                        className="ml-1.5 text-slate-400 hover:text-rose-600"
                        onClick={() =>
                          setEmpleadosNomina((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        ×
                      </button>
                    </span>
                  );
                })}
              </div>

              {(errores.empleados || empleadosDuplicados) && (
                <p className="mt-2 text-sm text-rose-600">
                  RH-03: No se permiten empleados duplicados en la misma nómina.
                </p>
              )}

              <div className="mt-4 flex justify-end">
                <button type="button" className="btn-primary" onClick={() => void procesarNomina()}>
                  <UserCheck className="h-4 w-4" />
                  Procesar nómina
                </button>
              </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-700">Nóminas procesadas</h3>
              <DocumentActions
                etiqueta="Recibo de Nómina"
                meta={{
                  titulo: 'Recibo de Nómina',
                  numero: String(nominas[0]?.codigo ?? 'NOM-001'),
                  fecha: new Date().toLocaleString('es-ES'),
                  usuario: session?.nombreCompleto ?? '',
                  sede: session?.sede ?? 'CENTRAL',
                  tercero: [
                    { label: 'Empleado', valor: 'Laura Gómez · EMP-001' },
                    { label: 'Cargo', valor: 'Gerente General' },
                    { label: 'Período', valor: String(nominas[0]?.periodo ?? '') },
                    { label: 'Tipo', valor: String(nominas[0]?.tipo ?? 'ORDINARIA') },
                  ],
                  totales: [
                    { label: 'Salario base', valor: '$5,200.00' },
                    { label: 'Bonificaciones', valor: '$300.00' },
                    { label: 'Descuentos', valor: '-$550.00' },
                    { label: 'Neto a pagar', valor: `$${Number(nominas[0]?.total_neto ?? 0).toFixed(2)}` },
                  ],
                  observaciones: 'Recibo de nómina generado por el ERP TechSupply Solutions. Sujeto a deducciones de ley.',
                }}
                columnas={[
                  { key: 'concepto', label: 'Concepto' },
                  { key: 'cantidad', label: 'Cant.', num: true },
                  { key: 'precio', label: 'Tasa', num: true },
                  { key: 'importe', label: 'Importe', num: true },
                ]}
                filas={[
                  { concepto: 'Salario base mensual', cantidad: '1', precio: '$5,200.00', importe: '$5,200.00' },
                  { concepto: 'Bonificación por desempeño', cantidad: '1', precio: '$300.00', importe: '$300.00' },
                  { concepto: 'Descuento seguridad social', cantidad: '1', precio: '-$550.00', importe: '-$550.00' },
                ]}
              />
            </div>

            <AdvancedSearchTable<Fila & Record<string, unknown>>
              datos={nominas as Array<Fila & Record<string, unknown>>}
              columnas={[
                { key: 'codigo', label: 'Código' },
                { key: 'periodo', label: 'Período' },
                { key: 'tipo', label: 'Tipo' },
                { key: 'estado', label: 'Estado' },
                { key: 'total_bruto', label: 'Bruto', formatear: (v) => `$${Number(v ?? 0).toFixed(2)}` },
                { key: 'total_neto', label: 'Neto', formatear: (v) => `$${Number(v ?? 0).toFixed(2)}` },
              ]}
              camposBusqueda={['codigo', 'periodo', 'estado']}
              titulo="Detalle de nóminas"
              vacio={cargando ? 'Cargando…' : 'Sin nóminas'}
            />
          </div>
        )}
      </div>
    </AuthGuard>
  );
}

export default HrPage;
