import { db } from './db';

/** Escribe un evento inmutable en evento_auditoria. */
export async function audit(
  tx: { query: (text: string, params?: unknown[]) => Promise<unknown> },
  event: {
    entidad: string;
    entidadId?: string | null;
    accion: 'CREATE' | 'UPDATE' | 'DELETE' | 'LOGIN' | 'LOGOUT' | 'APROBAR' | 'RECHAZAR' | 'ANULAR' | 'CONFIRMAR';
    usuarioId?: string | null;
    valoresAnteriores?: unknown;
    valoresNuevos?: unknown;
    ipAddress?: string | null;
    userAgent?: string | null;
  },
): Promise<void> {
  await tx.query(
    `INSERT INTO evento_auditoria (entidad, entidad_id, accion, usuario_id, valores_anteriores, valores_nuevos, ip_address, user_agent)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      event.entidad,
      event.entidadId ?? null,
      event.accion,
      event.usuarioId ?? null,
      event.valoresAnteriores ?? null,
      event.valoresNuevos ?? null,
      event.ipAddress ?? null,
      event.userAgent ?? null,
    ],
  );
}

/** Helper de auditoría sin transacción (conexión simple). */
export async function auditStandalone(event: Parameters<typeof audit>[1]): Promise<void> {
  if (db.isDemoMode) return;
  await audit(
    {
      query: async (text: string, params?: unknown[]) => {
        const res = await db.query(text, params);
        return res;
      },
    },
    event,
  );
}
