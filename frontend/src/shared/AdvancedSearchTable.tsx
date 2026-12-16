import { useMemo, useState, type ReactNode } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Filter,
  Search,
  X,
} from 'lucide-react';
import type { FiltroDefinicion, OrdenDireccion } from '../types/contracts';

/**
 * AdvancedSearchTable — tabla genérica <T> con:
 *  - búsqueda por texto libre en múltiples campos
 *  - filtros dinámicos (TEXTO, SELECT, RANGO_FECHA, BOOLEANO)
 *  - ordenamiento asc/desc por columna
 *  - paginación
 * Funcional: map/filter/reduce sobre copias inmutables.
 */

export interface ColumnaTabla<T> {
  key: keyof T & string;
  label: string;
  ordenable?: boolean;
  formatear?: (valor: unknown, fila: T) => ReactNode;
  className?: string;
}

export interface AdvancedSearchTableProps<T> {
  datos: T[];
  columnas: ColumnaTabla<T>[];
  /** Campos sobre los que actúa la búsqueda de texto libre. */
  camposBusqueda: Array<keyof T & string>;
  filtros?: FiltroDefinicion[];
  /** Valor inicial de cada filtro (key → string). */
  valoresFiltroInicial?: Record<string, string>;
  onFiltrosChange?: (filtros: Record<string, string>) => void;
  /** Filas por página (default 10). */
  porPagina?: number;
  titulo?: string;
  accionesFila?: (fila: T) => ReactNode;
  accionesHeader?: ReactNode;
  vacio?: ReactNode;
  /** Expone filas filtradas para exportación. */
  onDatosFiltrados?: (filas: T[]) => void;
}

function aplicarTextoLibre<T>(
  datos: T[],
  texto: string,
  campos: Array<keyof T & string>,
): T[] {
  const q = texto.trim().toLowerCase();
  if (!q) return datos;
  return datos.filter((fila) =>
    campos.some((c) => {
      const v = fila[c];
      return v !== null && v !== undefined && String(v).toLowerCase().includes(q);
    }),
  );
}

function aplicarFiltros<T>(
  datos: T[],
  filtros: Record<string, string>,
  definiciones: FiltroDefinicion[],
): T[] {
  return definiciones.reduce((acc, def) => {
    const valor = (filtros[def.key] ?? '').trim();
    if (!valor) return acc;

    switch (def.tipo) {
      case 'TEXTO':
        return acc.filter((f) =>
          String((f as Record<string, unknown>)[def.key] ?? '')
            .toLowerCase()
            .includes(valor.toLowerCase()),
        );
      case 'SELECT':
        return acc.filter((f) => String((f as Record<string, unknown>)[def.key] ?? '') === valor);
      case 'BOOLEANO':
        return acc.filter((f) => String((f as Record<string, unknown>)[def.key]) === valor);
      case 'RANGO_FECHA': {
        // formato "desde|hasta"
        const [desde, hasta] = valor.split('|');
        return acc.filter((f) => {
          const raw = (f as Record<string, unknown>)[def.key];
          if (!raw) return false;
          const t = new Date(String(raw)).getTime();
          if (desde && t < new Date(desde).getTime()) return false;
          if (hasta && t > new Date(hasta).getTime() + 86_399_000) return false;
          return true;
        });
      }
      default:
        return acc;
    }
  }, datos);
}

function ordenarFilas<T>(
  datos: T[],
  campo: keyof T & string,
  dir: OrdenDireccion,
): T[] {
  return [...datos].sort((a, b) => {
    const va = a[campo];
    const vb = b[campo];
    if (va === vb) return 0;
    if (va === null || va === undefined) return 1;
    if (vb === null || vb === undefined) return -1;
    let cmp: number;
    if (typeof va === 'number' && typeof vb === 'number') {
      cmp = va - vb;
    } else {
      cmp = String(va).localeCompare(String(vb), 'es');
    }
    return dir === 'asc' ? cmp : -cmp;
  });
}

export function AdvancedSearchTable<T extends Record<string, unknown>>({
  datos,
  columnas,
  camposBusqueda,
  filtros = [],
  valoresFiltroInicial = {},
  onFiltrosChange,
  porPagina = 10,
  titulo,
  accionesFila,
  accionesHeader,
  vacio = 'Sin registros',
  onDatosFiltrados,
}: AdvancedSearchTableProps<T>) {
  const [texto, setTexto] = useState('');
  const [valoresFiltro, setValoresFiltro] = useState<Record<string, string>>(valoresFiltroInicial);
  const [mostrarFiltros, setMostrarFiltros] = useState(filtros.length > 0);
  const [campoOrden, setCampoOrden] = useState<keyof T & string | null>(null);
  const [dirOrden, setDirOrden] = useState<OrdenDireccion>('asc');
  const [pagina, setPagina] = useState(1);

  const filtradas = useMemo(() => {
    let r = aplicarTextoLibre(datos, texto, camposBusqueda);
    r = aplicarFiltros(r, valoresFiltro, filtros);
    if (campoOrden) r = ordenarFilas(r, campoOrden, dirOrden);
    return r;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [datos, texto, valoresFiltro, campoOrden, dirOrden, filtros, camposBusqueda]);

  useMemo(() => {
    onDatosFiltrados?.(filtradas);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtradas]);

  const totalPaginas = Math.max(1, Math.ceil(filtradas.length / porPagina));
  const paginaActual = Math.min(pagina, totalPaginas);
  const inicio = (paginaActual - 1) * porPagina;
  const visibles = filtradas.slice(inicio, inicio + porPagina);

  function toggleOrden(campo: keyof T & string) {
    if (campoOrden === campo) {
      setDirOrden((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setCampoOrden(campo);
      setDirOrden('asc');
    }
  }

  function actualizarFiltro(key: string, valor: string) {
    const next = { ...valoresFiltro, [key]: valor };
    setValoresFiltro(next);
    setPagina(1);
    onFiltrosChange?.(next);
  }

  function limpiarFiltros() {
    setTexto('');
    setValoresFiltro({});
    setPagina(1);
    onFiltrosChange?.({});
  }

  const hayFiltrosActivos = texto.trim() !== '' || Object.values(valoresFiltro).some((v) => v.trim() !== '');

  return (
    <div className="card">
      {/* Toolbar */}
      <div className="p-4 border-b border-slate-200 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {titulo && <h3 className="text-sm font-semibold text-slate-800 mr-auto">{titulo}</h3>}
          {!titulo && <div className="mr-auto" />}
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              className="input pl-9"
              placeholder="Buscar…"
              value={texto}
              onChange={(e) => {
                setTexto(e.target.value);
                setPagina(1);
              }}
            />
            {texto && (
              <button
                type="button"
                className="absolute right-2 top-2 text-slate-400 hover:text-slate-600"
                onClick={() => setTexto('')}
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          {filtros.length > 0 && (
            <button
              type="button"
              className={`btn-secondary ${mostrarFiltros ? 'bg-slate-100' : ''}`}
              onClick={() => setMostrarFiltros((v) => !v)}
            >
              <Filter className="h-4 w-4" />
              Filtros
            </button>
          )}
          {hayFiltrosActivos && (
            <button type="button" className="btn-secondary" onClick={limpiarFiltros}>
              <X className="h-4 w-4" />
              Limpiar
            </button>
          )}
          {accionesHeader}
        </div>

        {mostrarFiltros && filtros.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filtros.map((f) => (
              <div key={f.key}>
                <label className="label">{f.label}</label>
                {f.tipo === 'TEXTO' && (
                  <input
                    className="input"
                    value={valoresFiltro[f.key] ?? ''}
                    onChange={(e) => actualizarFiltro(f.key, e.target.value)}
                  />
                )}
                {f.tipo === 'SELECT' && (
                  <select
                    className="input"
                    value={valoresFiltro[f.key] ?? ''}
                    onChange={(e) => actualizarFiltro(f.key, e.target.value)}
                  >
                    <option value="">Todos</option>
                    {(f.opciones ?? []).map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                )}
                {f.tipo === 'BOOLEANO' && (
                  <select
                    className="input"
                    value={valoresFiltro[f.key] ?? ''}
                    onChange={(e) => actualizarFiltro(f.key, e.target.value)}
                  >
                    <option value="">Todos</option>
                    <option value="true">Sí</option>
                    <option value="false">No</option>
                  </select>
                )}
                {f.tipo === 'RANGO_FECHA' && (
                  <div className="flex gap-2">
                    <input
                      type="date"
                      className="input"
                      value={(valoresFiltro[f.key] ?? '').split('|')[0] ?? ''}
                      onChange={(e) => {
                        const hasta = (valoresFiltro[f.key] ?? '').split('|')[1] ?? '';
                        actualizarFiltro(f.key, `${e.target.value}|${hasta}`);
                      }}
                    />
                    <input
                      type="date"
                      className="input"
                      value={(valoresFiltro[f.key] ?? '').split('|')[1] ?? ''}
                      onChange={(e) => {
                        const desde = (valoresFiltro[f.key] ?? '').split('|')[0] ?? '';
                        actualizarFiltro(f.key, `${desde}|${e.target.value}`);
                      }}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Tabla */}
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50">
            <tr>
              {columnas.map((c) => (
                <th
                  key={c.key}
                  className={`px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wide ${
                    c.ordenable !== false ? 'cursor-pointer select-none hover:bg-slate-100' : ''
                  } ${c.className ?? ''}`}
                  onClick={() => c.ordenable !== false && toggleOrden(c.key)}
                >
                  <span className="inline-flex items-center gap-1">
                    {c.label}
                    {c.ordenable !== false &&
                      (campoOrden === c.key ? (
                        dirOrden === 'asc' ? (
                          <ArrowUp className="h-3 w-3" />
                        ) : (
                          <ArrowDown className="h-3 w-3" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 opacity-40" />
                      ))}
                  </span>
                </th>
              ))}
              {accionesFila && <th className="px-4 py-3 text-right text-xs font-semibold text-slate-600 uppercase">Acciones</th>}
            </tr>
          </thead>
          <tbody>
            {visibles.length === 0 ? (
              <tr>
                <td colSpan={columnas.length + (accionesFila ? 1 : 0)} className="px-4 py-10 text-center text-slate-400">
                  {vacio}
                </td>
              </tr>
            ) : (
              visibles.map((fila, idx) => (
                <tr key={String((fila as Record<string, unknown>).id ?? idx)} className="border-t border-slate-100 hover:bg-slate-50">
                  {columnas.map((c) => (
                    <td key={c.key} className={`px-4 py-2.5 text-slate-700 ${c.className ?? ''}`}>
                      {c.formatear ? c.formatear(fila[c.key], fila) : String(fila[c.key] ?? '—')}
                    </td>
                  ))}
                  {accionesFila && (
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">{accionesFila(fila)}</td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Paginación */}
      <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 text-sm text-slate-600">
        <span>
          {filtradas.length} registro{filtradas.length === 1 ? '' : 's'} · página {paginaActual} de {totalPaginas}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="btn-secondary px-2"
            disabled={paginaActual <= 1}
            onClick={() => setPagina((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            className="btn-secondary px-2"
            disabled={paginaActual >= totalPaginas}
            onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
