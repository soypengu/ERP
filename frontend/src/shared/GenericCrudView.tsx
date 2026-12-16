import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { Loader2, Pencil, Plus, RefreshCw, Save, Trash2, X } from 'lucide-react';
import { AdvancedSearchTable, type ColumnaTabla } from './AdvancedSearchTable';
import { AuthGuard } from './AuthGuard';
import { AuditTrailModal } from './AuditTrailModal';
import { ReportExporter } from './ReportExporter';
import { validarObjeto } from './ValidationEngine';
import { notify } from './notification.service';
import { useAuth } from './AuthProvider';
import type { CrudFieldDefinition, FiltroDefinicion } from '../types/contracts';

/**
 * GenericCrudView — plantilla CRUD declarativa que integra:
 * AuthGuard + AdvancedSearchTable + ValidationEngine + AuditTrailModal
 * + NotificationCenter + ReportExporter.
 * Factory para renderizar inputs por CrudFieldDefinition.tipo.
 */

type FormValues = Record<string, unknown>;

export interface GenericCrudViewProps<T extends FormValues> {
  titulo: string;
  descripcion?: string;
  entidadAuditoria: string;
  columnas: CrudFieldDefinition<T>[];
  datos: T[];
  cargando?: boolean;
  onCrear: (values: Partial<T>) => Promise<void> | void;
  onActualizar: (id: string, values: Partial<T>) => Promise<void> | void;
  onEliminar?: (id: string) => Promise<void> | void;
  onRefrescar?: () => void;
  filtros?: FiltroDefinicion[];
  camposBusqueda?: Array<keyof T & string>;
  permitirCrear?: boolean;
  permitirEditar?: boolean;
  permitirEliminar?: boolean;
  /** Fila extra de acciones personalizadas. */
  accionesExtra?: (fila: T) => ReactNode;
  recusoRbac?: string;
}

/* ─── Factory de inputs ─────────────────────────────────────────────── */

export function InputFactory({
  campo,
  value,
  onChange,
  error,
}: {
  campo: CrudFieldDefinition<Record<string, unknown>>;
  value: unknown;
  onChange: (v: unknown) => void;
  error?: string;
}) {
  const base = `input ${error ? 'border-rose-400 focus:ring-rose-500 focus:border-rose-500' : ''}`;

  switch (campo.tipo) {
    case 'TEXTO':
    case 'EMAIL':
      return (
        <input
          className={base}
          type={campo.tipo === 'EMAIL' ? 'email' : 'text'}
          value={String(value ?? '')}
          placeholder={campo.placeholder}
          disabled={campo.readonly}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    case 'TEXTAREA':
      return (
        <textarea
          className={base}
          rows={3}
          value={String(value ?? '')}
          placeholder={campo.placeholder}
          disabled={campo.readonly}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    case 'NUMERO':
    case 'MONEDA':
      return (
        <div className="relative">
          {campo.tipo === 'MONEDA' && (
            <span className="absolute left-3 top-2 text-slate-400 text-sm">$</span>
          )}
          <input
            className={`${base} ${campo.tipo === 'MONEDA' ? 'pl-7' : ''}`}
            type="number"
            step={campo.tipo === 'MONEDA' ? '0.01' : 'any'}
            min={0}
            value={value === undefined || value === null || value === '' ? '' : Number(value)}
            placeholder={campo.placeholder}
            disabled={campo.readonly}
            onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
          />
        </div>
      );
    case 'FECHA':
      return (
        <input
          className={base}
          type="date"
          value={String(value ?? '')}
          disabled={campo.readonly}
          onChange={(e) => onChange(e.target.value)}
        />
      );
    case 'SELECT':
      return (
        <select
          className={base}
          value={String(value ?? '')}
          disabled={campo.readonly}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">Seleccione…</option>
          {(campo.opciones ?? []).map((o) => (
            <option key={String(o.value)} value={String(o.value)}>
              {o.label}
            </option>
          ))}
        </select>
      );
    case 'CHECKBOX':
      return (
        <label className="inline-flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            checked={Boolean(value)}
            disabled={campo.readonly}
            onChange={(e) => onChange(e.target.checked)}
          />
          {campo.label}
        </label>
      );
    default:
      return (
        <input
          className={base}
          value={String(value ?? '')}
          onChange={(e) => onChange(e.target.value)}
        />
      );
  }
}

/* ─── Vista CRUD ────────────────────────────────────────────────────── */

export function GenericCrudView<T extends FormValues>({
  titulo,
  descripcion,
  entidadAuditoria,
  columnas,
  datos,
  cargando = false,
  onCrear,
  onActualizar,
  onEliminar,
  onRefrescar,
  filtros = [],
  camposBusqueda,
  permitirCrear = true,
  permitirEditar = true,
  permitirEliminar = true,
  accionesExtra,
  recusoRbac = 'masters',
}: GenericCrudViewProps<T>) {
  const { tienePermiso } = useAuth();
  const [modo, setModo] = useState<'lista' | 'formulario'>('lista');
  const [editando, setEditando] = useState<T | null>(null);
  const [values, setValues] = useState<Partial<T>>({});
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [guardando, setGuardando] = useState(false);
  const [filasFiltradas, setFilasFiltradas] = useState<T[]>([]);

  const columnasTabla = useMemo<ColumnaTabla<T>[]>(
    () =>
      columnas
        .filter((c) => c.mostrarEnTabla !== false)
        .map((c) => ({
          key: c.key,
          label: c.label,
          formatear: c.formatear
            ? (v: unknown, f: T) => c.formatear!(v, f)
            : (v: unknown) =>
                c.tipo === 'CHECKBOX'
                  ? v
                    ? 'Sí'
                    : 'No'
                  : c.tipo === 'MONEDA' && typeof v === 'number'
                    ? `$${v.toFixed(2)}`
                    : String(v ?? '—'),
        })),
    [columnas],
  );

  const exportColumns = useMemo(
    () =>
      columnas
        .filter((c) => c.mostrarEnTabla !== false)
        .map((c) => ({
          key: c.key,
          label: c.label,
          formatear: (v: unknown, fila: Record<string, unknown>) =>
            c.formatear
              ? String(c.formatear(v, fila as T))
              : v === undefined || v === null
                ? ''
                : String(v),
        })),
    [columnas],
  );

  const abrirNuevo = useCallback(() => {
    const init = columnas.reduce<Partial<T>>((acc, c) => {
      (acc as Record<string, unknown>)[c.key] = c.tipo === 'CHECKBOX' ? false : c.tipo === 'NUMERO' || c.tipo === 'MONEDA' ? '' : '';
      return acc;
    }, {});
    setValues(init);
    setEditando(null);
    setErrores({});
    setModo('formulario');
  }, [columnas]);

  const abrirEdicion = useCallback((fila: T) => {
    setValues({ ...fila });
    setEditando(fila);
    setErrores({});
    setModo('formulario');
  }, []);

  const guardar = useCallback(async () => {
    const resultado = validarObjeto(values, columnas);
    setErrores(resultado.errores);
    if (!resultado.valido) {
      notify.advertencia('Validación', 'Revise los campos marcados antes de guardar', titulo);
      return;
    }
    setGuardando(true);
    try {
      if (editando) {
        await onActualizar(String(editando.id), values);
        notify.exito('Registro actualizado', `${titulo} actualizado correctamente`, titulo);
      } else {
        await onCrear(values);
        notify.exito('Registro creado', `${titulo} guardado correctamente`, titulo);
      }
      setModo('lista');
      onRefrescar?.();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al guardar';
      setErrores({ _global: msg });
      notify.critico('Error al guardar', msg, titulo);
    } finally {
      setGuardando(false);
    }
  }, [values, columnas, editando, onActualizar, onCrear, onRefrescar, titulo]);

  const eliminar = useCallback(
    async (fila: T) => {
      if (!onEliminar) return;
      if (!window.confirm(`¿Eliminar el registro "${String(fila.id)}"?`)) return;
      try {
        await onEliminar(String(fila.id));
        notify.exito('Registro eliminado', `${titulo} eliminado`, titulo);
        onRefrescar?.();
      } catch (err) {
        notify.critico('Error', err instanceof Error ? err.message : 'No se pudo eliminar', titulo);
      }
    },
    [onEliminar, onRefrescar, titulo],
  );

  return (
    <AuthGuard recurso={recusoRbac} accion={modo === 'formulario' ? 'write' : 'read'}>
      <div className="space-y-4">
        {modo === 'lista' && (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-slate-800">{titulo}</h2>
                {descripcion && <p className="text-sm text-slate-500 mt-0.5">{descripcion}</p>}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <ReportExporter
                  titulo={titulo}
                  columnas={exportColumns}
                  filas={filasFiltradas as unknown as Array<Record<string, unknown>>}
                  nombreArchivo={`${entidadAuditoria}.csv`}
                />
                <AuditTrailModal entidad={entidadAuditoria} />
                {onRefrescar && (
                  <button type="button" className="btn-secondary" onClick={onRefrescar}>
                    <RefreshCw className="h-4 w-4" />
                  </button>
                )}
                {permitirCrear && tienePermiso(recusoRbac, 'write') && (
                  <button type="button" className="btn-primary" onClick={abrirNuevo}>
                    <Plus className="h-4 w-4" />
                    Nuevo
                  </button>
                )}
              </div>
            </div>

            <AdvancedSearchTable<T>
              datos={datos}
              columnas={columnasTabla}
              camposBusqueda={
                camposBusqueda ?? (columnas.filter((c) => c.tipo === 'TEXTO' || c.tipo === 'EMAIL').map((c) => c.key) as Array<keyof T & string>)
              }
              filtros={filtros}
              titulo={titulo}
              onDatosFiltrados={setFilasFiltradas}
              vacio={cargando ? 'Cargando…' : 'Sin registros'}
              accionesFila={(fila) => (
                <div className="flex items-center justify-end gap-1">
                  {accionesExtra?.(fila)}
                  {permitirEditar && tienePermiso(recusoRbac, 'write') && (
                    <button
                      type="button"
                      className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
                      onClick={() => abrirEdicion(fila)}
                      title="Editar"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                  )}
                  {permitirEliminar && onEliminar && tienePermiso(recusoRbac, 'write') && (
                    <button
                      type="button"
                      className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600"
                      onClick={() => void eliminar(fila)}
                      title="Eliminar"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              )}
            />
          </>
        )}

        {modo === 'formulario' && (
          <div className="card p-6 max-w-3xl">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-semibold text-slate-800">
                {editando ? `Editar ${titulo}` : `Nuevo registro — ${titulo}`}
              </h3>
              <button
                type="button"
                className="p-2 rounded-lg hover:bg-slate-100 text-slate-500"
                onClick={() => setModo('lista')}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {errores._global && (
              <div className="mb-4 rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-sm text-rose-700">
                {errores._global}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {columnas.map((campo) => {
                const span = campo.span ?? 1;
                return (
                  <div
                    key={campo.key}
                    className={span >= 2 ? 'sm:col-span-2' : ''}
                  >
                    {campo.tipo !== 'CHECKBOX' && (
                      <label className="label">
                        {campo.label}
                        {campo.requerido && <span className="text-rose-500 ml-0.5">*</span>}
                      </label>
                    )}
                    <InputFactory
                      campo={campo as CrudFieldDefinition<Record<string, unknown>>}
                      value={(values as Record<string, unknown>)[campo.key]}
                      onChange={(v) =>
                        setValues((prev) => ({ ...prev, [campo.key]: v }))
                      }
                      error={errores[campo.key]}
                    />
                    {errores[campo.key] && (
                      <p className="mt-1 text-xs text-rose-600">{errores[campo.key]}</p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-end gap-2 mt-6 pt-4 border-t border-slate-200">
              <button type="button" className="btn-secondary" onClick={() => setModo('lista')}>
                Cancelar
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={() => void guardar()}
                disabled={guardando}
              >
                {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Guardar
              </button>
            </div>
          </div>
        )}

        {cargando && modo === 'lista' && (
          <div className="flex items-center justify-center py-8 text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin mr-2" /> Cargando datos…
          </div>
        )}
      </div>
    </AuthGuard>
  );
}
