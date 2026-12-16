import type { NotificacionItem, SeveridadNotificacion } from '../types/contracts';

/**
 * notification.service — store funcional de notificaciones (in-app + toasts).
 * Inmutabilidad: cada mutación devuelve un nuevo array.
 */
type Listener = (items: NotificacionItem[]) => void;

let notificaciones: NotificacionItem[] = [];
const listeners = new Set<Listener>();
const toastListeners = new Set<(n: NotificacionItem) => void>();

function emit(): void {
  const snapshot = [...notificaciones];
  listeners.forEach((l) => l(snapshot));
}

export function subscribeNotificaciones(listener: Listener): () => void {
  listeners.add(listener);
  listener([...notificaciones]);
  return () => listeners.delete(listener);
}

export function subscribeToasts(listener: (n: NotificacionItem) => void): () => void {
  toastListeners.add(listener);
  return () => toastListeners.delete(listener);
}

export function listarNotificaciones(): NotificacionItem[] {
  return [...notificaciones];
}

export function contarNoLeidas(): number {
  return notificaciones.filter((n) => !n.leida).length;
}

export function agregarNotificacion(input: {
  severidad: SeveridadNotificacion;
  titulo: string;
  mensaje: string;
  modulo?: string;
  mostrarToast?: boolean;
}): NotificacionItem {
  const item: NotificacionItem = {
    id: crypto.randomUUID(),
    severidad: input.severidad,
    titulo: input.titulo,
    mensaje: input.mensaje,
    fecha: new Date().toISOString(),
    leida: false,
    modulo: input.modulo,
  };
  notificaciones = [item, ...notificaciones].slice(0, 100);
  emit();
  if (input.mostrarToast !== false) {
    toastListeners.forEach((l) => l(item));
  }
  return item;
}

export function marcarComoLeida(id: string): void {
  notificaciones = notificaciones.map((n) => (n.id === id ? { ...n, leida: true } : n));
  emit();
}

export function marcarTodasLeidas(): void {
  notificaciones = notificaciones.map((n) => ({ ...n, leida: true }));
  emit();
}

export function limpiarNotificaciones(): void {
  notificaciones = [];
  emit();
}

/** Atajos de severidad usados al guardar/aprobar operaciones. */
export const notify = {
  exito: (titulo: string, mensaje: string, modulo?: string) =>
    agregarNotificacion({ severidad: 'EXITO', titulo, mensaje, modulo }),
  info: (titulo: string, mensaje: string, modulo?: string) =>
    agregarNotificacion({ severidad: 'INFO', titulo, mensaje, modulo }),
  advertencia: (titulo: string, mensaje: string, modulo?: string) =>
    agregarNotificacion({ severidad: 'ADVERTENCIA', titulo, mensaje, modulo }),
  critico: (titulo: string, mensaje: string, modulo?: string) =>
    agregarNotificacion({ severidad: 'CRITICO', titulo, mensaje, modulo }),
};
