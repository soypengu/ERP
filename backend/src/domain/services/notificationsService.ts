import { db } from '../../shared/db';
import { AuditRepository } from '../../repositories/auditRepository';
import { demoStore } from '../../repositories/demoStore';
import type { AuthUser, CanalNotificacion } from '../../shared/types';

function demoEnabled(): boolean {
  return db.isDemoMode;
}

export class NotificationsService {
  async list(filtro: { estado?: string; limit?: number } = {}) {
    if (demoEnabled()) {
      return demoStore.notificaciones
        .filter((n) => !filtro.estado || n.estado === filtro.estado)
        .slice(0, filtro.limit ?? 100);
    }
    return new AuditRepository(db.asQueryable()).listNotificaciones(filtro);
  }

  async create(input: {
    canal: CanalNotificacion;
    destinatario: string;
    asunto?: string;
    mensaje: string;
    payload?: Record<string, unknown>;
  }) {
    if (demoEnabled()) {
      const n = {
        id: crypto.randomUUID(),
        canal: input.canal,
        estado: 'PENDIENTE',
        destinatario: input.destinatario,
        asunto: input.asunto ?? null,
        mensaje: input.mensaje,
        intentos: 0,
        fecha: new Date().toISOString(),
      };
      demoStore.notificaciones.push(n);
      return n;
    }
    return new AuditRepository(db.asQueryable()).createNotificacion(input);
  }

  async markSent(id: string) {
    if (demoEnabled()) {
      const n = demoStore.notificaciones.find((x) => x.id === id);
      if (n) {
        n.estado = 'ENVIADO';
      }
      return { id, estado: 'ENVIADO' };
    }
    const repo = new AuditRepository(db.asQueryable());
    await repo.markNotificacionSent(id);
    return { id, estado: 'ENVIADO' };
  }
}

export class AuditService {
  async listEventos(filtro: { entidad?: string; limit?: number } = {}) {
    if (demoEnabled()) {
      return demoStore.auditoria
        .filter((e) => !filtro.entidad || e.entidad === filtro.entidad)
        .slice(0, filtro.limit ?? 200);
    }
    return new AuditRepository(db.asQueryable()).listEventos(filtro);
  }

  async resumen(user: AuthUser) {
    const eventos = await this.listEventos({ limit: 50 });
    return {
      usuario: user.username,
      total: eventos.length,
      recientes: eventos.slice(0, 10),
    };
  }
}

export const notificationsService = new NotificationsService();
export const auditService = new AuditService();
