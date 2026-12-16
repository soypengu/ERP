import { db } from './db';
import { env } from './env';
import type { CanalNotificacion, EstadoNotificacion } from './types';

export interface OutboxItem {
  id: string;
  canal: CanalNotificacion;
  estado: EstadoNotificacion;
  destinatario: string;
  asunto: string | null;
  mensaje: string;
  payload: Record<string, unknown> | null;
  intentos: number;
  fechaProgramada: Date;
}

interface OutboxRow {
  id: string;
  canal: CanalNotificacion;
  estado: EstadoNotificacion;
  destinatario: string;
  asunto: string | null;
  mensaje: string;
  payload: Record<string, unknown> | null;
  intentos: number;
  fecha_programada: Date;
}

/**
 * Worker del Outbox: procesa notificaciones PENDIENTES después del COMMIT.
 * En modo demo registra en consola; en producción aquí se integraría SMTP/SMS.
 */
export class OutboxWorker {
  private static instance: OutboxWorker | null = null;
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  private constructor() {}

  static getInstance(): OutboxWorker {
    if (OutboxWorker.instance === null) {
      OutboxWorker.instance = new OutboxWorker();
    }
    return OutboxWorker.instance;
  }

  start(): void {
    if (this.timer !== null) return;
    console.info(`[outbox] Worker iniciado (cada ${env.outbox.pollIntervalMs}ms)`);
    this.timer = setInterval(() => {
      void this.processBatch();
    }, env.outbox.pollIntervalMs);
  }

  stop(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async processBatch(): Promise<number> {
    if (this.running || db.isDemoMode) return 0;
    this.running = true;
    try {
      const client = await db.connect();
      try {
        await client.query('BEGIN');
        const result = await client.query<OutboxRow>(
          `SELECT id, canal, estado, destinatario, asunto, mensaje, payload, intentos, fecha_programada
             FROM outbox_notificaciones
            WHERE estado = 'PENDIENTE'
              AND fecha_programada <= now()
            ORDER BY fecha_programada
            LIMIT $1
            FOR UPDATE SKIP LOCKED`,
          [env.outbox.batchSize],
        );

        let processed = 0;
        for (const row of result.rows) {
          await client.query(
            `UPDATE outbox_notificaciones
                SET estado = 'ENVIANDO', intentos = intentos + 1, updated_at = now()
              WHERE id = $1`,
            [row.id],
          );
          const enviado = this.deliver({
            id: row.id,
            canal: row.canal,
            estado: row.estado,
            destinatario: row.destinatario,
            asunto: row.asunto,
            mensaje: row.mensaje,
            payload: row.payload,
            intentos: row.intentos,
            fechaProgramada: row.fecha_programada,
          });
          await client.query(
            `UPDATE outbox_notificaciones
                SET estado = $2,
                    fecha_envio = now(),
                    ultimo_error = $3,
                    updated_at = now()
              WHERE id = $1`,
            [row.id, enviado ? 'ENVIADO' : 'FALLIDO', enviado ? null : 'Entrega simulada fallida'],
          );
          processed += 1;
        }

        await client.query('COMMIT');
        return processed;
      } catch (err) {
        await client.query('ROLLBACK');
        console.error('[outbox] Error procesando lote:', err instanceof Error ? err.message : err);
        return 0;
      } finally {
        client.release();
      }
    } catch {
      return 0;
    } finally {
      this.running = false;
    }
  }

  /** Simula la entrega según el canal. Devuelve true si fue exitosa. */
  private deliver(item: OutboxItem): boolean {
    switch (item.canal) {
      case 'IN_APP':
        console.info(`[outbox:IN_APP] → ${item.destinatario}: ${item.asunto ?? '(sin asunto)'}`);
        return true;
      case 'EMAIL':
        console.info(`[outbox:EMAIL] → ${item.destinatario}: ${item.asunto ?? '(sin asunto)'}`);
        return true;
      case 'SMS':
        console.info(`[outbox:SMS] → ${item.destinatario}: ${item.mensaje.slice(0, 80)}`);
        return true;
      default:
        return false;
    }
  }
}

export const outboxWorker = OutboxWorker.getInstance();

/**
 * Encola una notificación en outbox (se persiste dentro de la transacción actual
 * del UnitOfWork; el worker la procesa tras COMMIT).
 */
export async function enqueueNotification(
  tx: { query: (text: string, params?: unknown[]) => Promise<unknown> },
  input: {
    canal: CanalNotificacion;
    destinatario: string;
    asunto?: string;
    mensaje: string;
    payload?: Record<string, unknown>;
  },
): Promise<void> {
  await tx.query(
    `INSERT INTO outbox_notificaciones (canal, estado, destinatario, asunto, mensaje, payload)
     VALUES ($1, 'PENDIENTE', $2, $3, $4, $5)`,
    [input.canal, input.destinatario, input.asunto ?? null, input.mensaje, input.payload ?? null],
  );
}
