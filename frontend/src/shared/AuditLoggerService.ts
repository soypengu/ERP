import { api, endpoints } from '../services/api';
import type { AuditEvent } from '../types/contracts';

/**
 * AuditLoggerService — consulta y registra eventos de auditoría.
 * El backend persiste en `evento_auditoria` (inmutable).
 */
export async function listarEventosAuditoria(filtro?: {
  entidad?: string;
  limit?: number;
}): Promise<AuditEvent[]> {
  const params = new URLSearchParams();
  if (filtro?.entidad) params.set('entidad', filtro.entidad);
  if (filtro?.limit) params.set('limit', String(filtro.limit));
  const qs = params.toString();
  const data = await api.get<unknown[]>(`${endpoints.audit.events}${qs ? `?${qs}` : ''}`);
  return (data ?? []).map((raw) => normalizarEvento(raw));
}

export async function resumenAuditoria(): Promise<{
  usuario: string;
  total: number;
  recientes: AuditEvent[];
}> {
  const data = await api.get<{ usuario: string; total: number; recientes: unknown[] }>(
    endpoints.audit.summary,
  );
  return {
    usuario: data.usuario,
    total: data.total,
    recientes: (data.recientes ?? []).map(normalizarEvento),
  };
}

/** Registra una acción local en el backend (best-effort; no bloquea la UI). */
export async function registrarAccionAuditoria(input: {
  entidad: string;
  entidadId?: string;
  accion: string;
  valoresNuevos?: unknown;
  valoresAnteriores?: unknown;
}): Promise<void> {
  try {
    await api.post(endpoints.notifications, {
      canal: 'IN_APP',
      destinatario: 'audit@techsupply.com',
      asunto: `[AUDIT] ${input.accion} ${input.entidad}`,
      mensaje: `${input.accion} sobre ${input.entidad} ${input.entidadId ?? ''}`,
      payload: {
        tipo: 'AUDITORIA',
        ...input,
      },
    });
  } catch {
    // modo demo u offline: la UI no se bloquea
  }
}

function normalizarEvento(raw: unknown): AuditEvent {
  const r = (raw ?? {}) as Record<string, unknown>;
  return {
    id: String(r.id ?? crypto.randomUUID()),
    entidad: String(r.entidad ?? ''),
    entidadId: (r.entidad_id ?? r.entidadId ?? null) as string | null,
    accion: String(r.accion ?? ''),
    usuarioId: (r.usuario_id ?? r.usuarioId ?? null) as string | null,
    username: (r.username ?? null) as string | null,
    valoresAnteriores: r.valores_anteriores ?? r.valoresAnteriores ?? null,
    valoresNuevos: r.valores_nuevos ?? r.valoresNuevos ?? null,
    fecha: String(r.fecha ?? new Date().toISOString()),
  };
}

export const AuditLoggerService = {
  listarEventosAuditoria,
  resumenAuditoria,
  registrarAccionAuditoria,
};
