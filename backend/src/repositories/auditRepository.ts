import { BaseRepository } from './baseRepository';
import type { Queryable } from '../shared/types';

export class AuditRepository extends BaseRepository {
  constructor(db: Queryable) {
    super(db);
  }

  async listEventos(filtro: { entidad?: string; limit?: number } = {}): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `SELECT ea.*, u.username
         FROM evento_auditoria ea
         LEFT JOIN usuario u ON u.id = ea.usuario_id
        WHERE ($1::text IS NULL OR ea.entidad = $1)
        ORDER BY ea.fecha DESC
        LIMIT $2`,
      [filtro.entidad ?? null, filtro.limit ?? 200],
    );
  }

  async countEventos(): Promise<number> {
    return this.count(`SELECT COUNT(*) AS total FROM evento_auditoria`);
  }

  async listNotificaciones(filtro: { estado?: string; limit?: number } = {}): Promise<Array<Record<string, unknown>>> {
    return this.findAll(
      `SELECT * FROM outbox_notificaciones
        WHERE ($1::text IS NULL OR estado = $1)
        ORDER BY created_at DESC
        LIMIT $2`,
      [filtro.estado ?? null, filtro.limit ?? 100],
    );
  }

  async createNotificacion(input: {
    canal: string;
    destinatario: string;
    asunto?: string | null;
    mensaje: string;
    payload?: Record<string, unknown> | null;
  }): Promise<Record<string, unknown>> {
    const row = await this.findOne<Record<string, unknown>>(
      `INSERT INTO outbox_notificaciones (canal, estado, destinatario, asunto, mensaje, payload)
       VALUES ($1, 'PENDIENTE', $2, $3, $4, $5) RETURNING *`,
      [input.canal, input.destinatario, input.asunto ?? null, input.mensaje, input.payload ?? null],
    );
    return row!;
  }

  async markNotificacionSent(id: string): Promise<void> {
    await this.db.query(
      `UPDATE outbox_notificaciones
          SET estado = 'ENVIADO', fecha_envio = now(), updated_at = now()
        WHERE id = $1`,
      [id],
    );
  }
}
