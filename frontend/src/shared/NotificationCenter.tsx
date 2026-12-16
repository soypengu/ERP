import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellRing,
  CheckCircle2,
  Info,
  XCircle,
} from 'lucide-react';
import type { NotificacionItem, SeveridadNotificacion } from '../types/contracts';
import {
  contarNoLeidas,
  marcarComoLeida,
  marcarTodasLeidas,
  subscribeNotificaciones,
  subscribeToasts,
} from './notification.service';

/**
 * NotificationCenter — campana en header + bandeja desplegable
 * + toasts emergentes al guardar/aprobar operaciones.
 */

const SEVERIDAD_META: Record<
  SeveridadNotificacion,
  { icono: typeof Info; color: string; bg: string }
> = {
  INFO: { icono: Info, color: 'text-sky-600', bg: 'bg-sky-50 border-sky-200' },
  ADVERTENCIA: { icono: AlertTriangle, color: 'text-amber-600', bg: 'bg-amber-50 border-amber-200' },
  CRITICO: { icono: XCircle, color: 'text-rose-600', bg: 'bg-rose-50 border-rose-200' },
  EXITO: { icono: CheckCircle2, color: 'text-emerald-600', bg: 'bg-emerald-50 border-emerald-200' },
};

function ToastItem({ n, onClose }: { n: NotificacionItem; onClose: () => void }) {
  const meta = SEVERIDAD_META[n.severidad] ?? SEVERIDAD_META.INFO;
  const Icon = meta.icono;

  useEffect(() => {
    const t = setTimeout(onClose, 4500);
    return () => clearTimeout(t);
  }, [onClose]);

  return (
    <div
      className={`pointer-events-auto w-80 rounded-xl border shadow-lg px-4 py-3 flex gap-3 ${meta.bg}`}
      role="status"
    >
      <Icon className={`h-5 w-5 shrink-0 ${meta.color}`} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-slate-800 truncate">{n.titulo}</p>
        <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{n.mensaje}</p>
      </div>
      <button type="button" className="text-slate-400 hover:text-slate-600" onClick={onClose}>
        ×
      </button>
    </div>
  );
}

export function NotificationCenter() {
  const [items, setItems] = useState<NotificacionItem[]>([]);
  const [noLeidas, setNoLeidas] = useState(0);
  const [abierto, setAbierto] = useState(false);
  const [toasts, setToasts] = useState<NotificacionItem[]>([]);

  useEffect(() => {
    const unsub = subscribeNotificaciones((lista) => {
      setItems(lista);
      setNoLeidas(contarNoLeidas());
    });
    const unsubToasts = subscribeToasts((n) => {
      setToasts((prev) => [n, ...prev].slice(0, 3));
    });
    return () => {
      unsub();
      unsubToasts();
    };
  }, []);

  return (
    <>
      {/* Campana */}
      <div className="relative">
        <button
          type="button"
          className="relative p-2 rounded-lg hover:bg-slate-100 text-slate-600"
          onClick={() => setAbierto((v) => !v)}
          aria-label="Notificaciones"
        >
          {noLeidas > 0 ? <BellRing className="h-5 w-5 text-brand-600" /> : <Bell className="h-5 w-5" />}
          {noLeidas > 0 && (
            <span className="absolute -top-0.5 -right-0.5 h-5 min-w-[1.25rem] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
              {noLeidas > 99 ? '99+' : noLeidas}
            </span>
          )}
        </button>

        {abierto && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setAbierto(false)} aria-hidden />
            <div className="absolute right-0 z-50 mt-2 w-96 max-w-[calc(100vw-2rem)] card shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50">
                <h3 className="text-sm font-semibold text-slate-800">Notificaciones</h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="text-xs text-brand-600 hover:underline"
                    onClick={() => marcarTodasLeidas()}
                  >
                    Marcar todas
                  </button>
                  <button
                    type="button"
                    className="text-slate-400 hover:text-slate-600"
                    onClick={() => setAbierto(false)}
                  >
                    ×
                  </button>
                </div>
              </div>
              <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
                {items.length === 0 && (
                  <p className="px-4 py-8 text-center text-sm text-slate-400">Sin notificaciones</p>
                )}
                {items.map((n) => {
                  const meta = SEVERIDAD_META[n.severidad] ?? SEVERIDAD_META.INFO;
                  const Icon = meta.icono;
                  return (
                    <div
                      key={n.id}
                      className={`px-4 py-3 flex gap-3 ${n.leida ? 'opacity-70' : 'bg-white'}`}
                    >
                      <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${meta.color}`} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-slate-800">{n.titulo}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{n.mensaje}</p>
                        <p className="text-[10px] text-slate-400 mt-1">
                          {new Date(n.fecha).toLocaleString('es-ES')}
                          {n.modulo ? ` · ${n.modulo}` : ''}
                        </p>
                      </div>
                      {!n.leida && (
                        <button
                          type="button"
                          className="text-[10px] text-brand-600 hover:underline whitespace-nowrap"
                          onClick={() => marcarComoLeida(n.id)}
                        >
                          Marcar como leída
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Toasts */}
      <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 no-print">
        {toasts.map((n) => (
          <ToastItem
            key={n.id}
            n={n}
            onClose={() => setToasts((prev) => prev.filter((t) => t.id !== n.id))}
          />
        ))}
      </div>
    </>
  );
}
