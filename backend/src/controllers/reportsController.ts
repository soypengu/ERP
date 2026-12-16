import { Router, type NextFunction, type Request, type Response } from 'express';
import { auditService, notificationsService } from '../domain/services/notificationsService';
import { reportsService } from '../domain/services/reportsService';
import { authenticate, authorize } from '../shared/authMiddleware';

export const auditController = Router();
export const notificationsController = Router();
export const reportsController = Router();

auditController.use(authenticate);
notificationsController.use(authenticate);
reportsController.use(authenticate);

auditController.get('/events', authorize('AUDIT_READ'), async (req, res, next) => {
  try {
    res.json(
      await auditService.listEventos({
        entidad: req.query.entidad as string | undefined,
        limit: req.query.limit ? Number(req.query.limit) : undefined,
      }),
    );
  } catch (err) {
    next(err);
  }
});

auditController.get('/summary', authorize('AUDIT_READ'), async (req, res, next) => {
  try {
    res.json(await auditService.resumen(req.user!));
  } catch (err) {
    next(err);
  }
});

notificationsController.get('/', authorize('REPORTS_READ', 'MASTERS_READ'), async (req, res, next) => {
  try {
    res.json(
      await notificationsService.list({
        estado: req.query.estado as string | undefined,
        limit: req.query.limit ? Number(req.query.limit) : undefined,
      }),
    );
  } catch (err) {
    next(err);
  }
});

notificationsController.post('/', authorize('MASTERS_WRITE', 'SALES_WRITE'), async (req, res, next) => {
  try {
    const b = req.body as Record<string, unknown>;
    res.status(201).json(
      await notificationsService.create({
        canal: (b.canal as 'IN_APP' | 'EMAIL' | 'SMS') ?? 'IN_APP',
        destinatario: String(b.destinatario ?? ''),
        asunto: b.asunto as string | undefined,
        mensaje: String(b.mensaje ?? ''),
        payload: b.payload as Record<string, unknown> | undefined,
      }),
    );
  } catch (err) {
    next(err);
  }
});

notificationsController.post('/:id/send', authorize('MASTERS_WRITE'), async (req, res, next) => {
  try {
    res.json(await notificationsService.markSent(req.params.id));
  } catch (err) {
    next(err);
  }
});

/** Clasificación ABC con map/filter/reduce. */
reportsController.get('/abc', authorize('REPORTS_READ'), async (req, res, next) => {
  try {
    const data = await reportsService.clasificacionAbc(req.query.desde as string | undefined);
    res.json({
      criterio: 'A ≤ 80% acumulado, B ≤ 95%, C resto',
      total: data.length,
      items: data,
    });
  } catch (err) {
    next(err);
  }
});

reportsController.get('/kpis', authorize('REPORTS_READ'), async (_req, res, next) => {
  try {
    res.json(await reportsService.kpis());
  } catch (err) {
    next(err);
  }
});

reportsController.get('/low-stock', authorize('REPORTS_READ', 'INVENTORY_READ'), async (_req, res, next) => {
  try {
    res.json(await reportsService.bajoStock());
  } catch (err) {
    next(err);
  }
});

reportsController.get('/financial-summary', authorize('REPORTS_READ', 'ACCOUNTING_READ'), async (_req, res, next) => {
  try {
    res.json(await reportsService.resumenFinanciero());
  } catch (err) {
    next(err);
  }
});
