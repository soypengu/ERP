import { useCallback, useEffect, useState } from 'react';
import { History, Loader2, X } from 'lucide-react';
import type { AuditEvent } from '../types/contracts';
import { AuditLoggerService } from './AuditLoggerService';

/**
 * AuditTrailModal — historial inmutable de cambios desde cualquier módulo.
 * Muestra valoresAnteriores vs valoresNuevos, usuario, fecha y acción.
 */
export interface AuditTrailModalProps {
  /** Entidad a inspeccionar, p. ej. 'producto', 'orden_venta'. */
  entidad: string;
  /** Id opcional del registro. */
  entidadId?: string;
  /** Etiqueta visible del botón. */
  etiqueta?: string;
  className?: string;
}

function JsonDiff({ antes, despues }: { antes: unknown; despues: unknown }) {
  const antesObj = (antes ?? {}) as Record<string, unknown>;
  const despuesObj = (despues ?? {}) as Record<string, unknown>;
  const claves = Array.from(new Set([...Object.keys(antesObj), ...Object.keys(despuesObj)])).sort();

  if (claves.length === 0) {
    return <p className="text-xs text-slate-400">Sin detalle de cambios.</p>;
  }

  return (
    <table className="w-full text-xs">
      <thead>
        <tr className="bg-slate-50">
          <th className="px-2 py-1 text-left">Campo</th>
          <th className="px-2 py-1 text-left">Anterior</th>
          <th className="px-2 py-1 text-left">Nuevo</th>
        </tr>
      </thead>
      <tbody>
        {claves.map((k) => {
          const a = antesObj[k];
          const n = despuesObj[k];
          const cambio = JSON.stringify(a) !== JSON.stringify(n);
          return (
            <tr key={k} className="border-t border-slate-100">
              <td className="px-2 py-1 font-mono text-slate-600">{k}</td>
              <td className={`px-2 py-1 ${cambio ? 'bg-rose-50 text-rose-700' : 'text-slate-500'}`}>
                {a === undefined ? '—' : String(a)}
              </td>
              <td className={`px-2 py-1 ${cambio ? 'bg-emerald-50 text-emerald-700' : 'text-slate-500'}`}>
                {n === undefined ? '—' : String(n)}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function AuditTrailModal({
  entidad,
  entidadId,
  etiqueta = 'Auditoría',
  className,
}: AuditTrailModalProps) {
  const [abierto, setAbierto] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [eventos, setEventos] = useState<AuditEvent[]>([]);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      const lista = await AuditLoggerService.listarEventosAuditoria({
        entidad,
        limit: 50,
      });
      const filtradas = entidadId
        ? lista.filter((e) => e.entidadId === entidadId)
        : lista;
      setEventos(filtradas);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar la auditoría');
      setEventos([]);
    } finally {
      setCargando(false);
    }
  }, [entidad, entidadId]);

  useEffect(() => {
    if (abierto) void cargar();
  }, [abierto, cargar]);

  return (
    <>
      <button
        type="button"
        className={`btn-secondary ${className ?? ''}`}
        onClick={() => setAbierto(true)}
      >
        <History className="h-4 w-4 text-slate-600" />
        {etiqueta}
      </button>

      {abierto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/50"
            onClick={() => setAbierto(false)}
            aria-hidden
          />
          <div className="relative card w-full max-w-3xl max-h-[85vh] flex flex-col shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
              <div>
                <h3 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
                  <History className="h-5 w-5 text-brand-600" />
                  Historial de auditoría
                </h3>
                <p className="text-xs text-slate-500">
                  {entidad}
                  {entidadId ? ` · ${entidadId}` : ''} · eventos inmutables
                </p>
              </div>
              <button
                type="button"
                className="p-2 rounded-lg hover:bg-slate-100 text-slate-500"
                onClick={() => setAbierto(false)}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {cargando && (
                <div className="flex items-center justify-center py-10 text-slate-500">
                  <Loader2 className="h-5 w-5 animate-spin mr-2" /> Cargando eventos…
                </div>
              )}
              {!cargando && error && (
                <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-800">
                  {error}
                </div>
              )}
              {!cargando && !error && eventos.length === 0 && (
                <p className="text-center text-slate-400 py-8">Sin eventos de auditoría registrados.</p>
              )}
              {!cargando &&
                eventos.map((ev) => (
                  <div key={ev.id} className="rounded-lg border border-slate-200 overflow-hidden">
                    <div className="flex flex-wrap items-center gap-2 px-3 py-2 bg-slate-50 border-b border-slate-200">
                      <span className="badge bg-brand-100 text-brand-800">{ev.accion}</span>
                      <span className="text-xs font-medium text-slate-700">{ev.entidad}</span>
                      <span className="text-xs text-slate-400">
                        {ev.username ?? ev.usuarioId ?? 'sistema'}
                      </span>
                      <span className="text-xs text-slate-400 ml-auto">
                        {new Date(ev.fecha).toLocaleString('es-ES')}
                      </span>
                    </div>
                    <div className="p-3">
                      <JsonDiff antes={ev.valoresAnteriores} despues={ev.valoresNuevos} />
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
