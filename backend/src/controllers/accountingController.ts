import { Router, type NextFunction, type Request, type Response } from 'express';
import { accountingService } from '../domain/services/accountingService';
import { authenticate, authorize } from '../shared/authMiddleware';

export const accountingController = Router();

accountingController.use(authenticate);

accountingController.get('/periods', authorize('ACCOUNTING_READ'), async (_req, res, next) => {
  try {
    res.json(await accountingService.listPeriodos());
  } catch (err) {
    next(err);
  }
});

accountingController.post('/periods/:id/close', authorize('ACCOUNTING_WRITE'), async (req, res, next) => {
  try {
    res.json(await accountingService.cerrarPeriodo(req.params.id, req.user!));
  } catch (err) {
    next(err);
  }
});

accountingController.get('/accounts', authorize('ACCOUNTING_READ'), async (_req, res, next) => {
  try {
    res.json(await accountingService.listCuentas());
  } catch (err) {
    next(err);
  }
});

accountingController.post('/accounts', authorize('ACCOUNTING_WRITE'), async (req, res, next) => {
  try {
    const b = req.body as Record<string, unknown>;
    res.status(201).json(
      await accountingService.createCuenta({
        parentId: (b.parentId as string) ?? null,
        codigo: String(b.codigo ?? ''),
        nombre: String(b.nombre ?? ''),
        naturaleza: String(b.naturaleza ?? 'DEUDORA'),
        tipo: String(b.tipo ?? 'ACTIVO'),
        esAuxiliar: b.esAuxiliar !== false,
      }, req.user!),
    );
  } catch (err) {
    next(err);
  }
});

accountingController.put('/accounts/:id', authorize('ACCOUNTING_WRITE'), async (req, res, next) => {
  try {
    const b = req.body as Record<string, unknown>;
    res.json(
      await accountingService.updateCuenta(req.params.id, {
        nombre: b.nombre !== undefined ? String(b.nombre) : undefined,
        naturaleza: b.naturaleza !== undefined ? String(b.naturaleza) : undefined,
        tipo: b.tipo !== undefined ? String(b.tipo) : undefined,
      }, req.user!),
    );
  } catch (err) {
    next(err);
  }
});

/**
 * Asiento contable — valida RF-01:
 * SUM(debe) === SUM(haber) y período contable ABIERTO.
 */
accountingController.post('/journal-entries', authorize('ACCOUNTING_WRITE'), async (req, res, next) => {
  try {
    const b = req.body as Record<string, unknown>;
    res.status(201).json(
      await accountingService.createAsiento(
        {
          codigo: String(b.codigo ?? ''),
          periodoId: String(b.periodoId ?? ''),
          fecha: String(b.fecha ?? new Date().toISOString().slice(0, 10)),
          concepto: String(b.concepto ?? ''),
          referenciaTipo: b.referenciaTipo as string | undefined,
          referenciaId: b.referenciaId as string | undefined,
          partidas: (b.partidas as Array<{ cuentaId: string; descripcion?: string; debe: number; haber: number }>) ?? [],
        },
        req.user!,
      ),
    );
  } catch (err) {
    next(err);
  }
});

accountingController.get('/journal-entries', authorize('ACCOUNTING_READ'), async (_req, res, next) => {
  try {
    res.json(await accountingService.listAsientos());
  } catch (err) {
    next(err);
  }
});

accountingController.get('/payables', authorize('ACCOUNTING_READ'), async (_req, res, next) => {
  try {
    res.json(await accountingService.listCuentasPorPagar());
  } catch (err) {
    next(err);
  }
});

accountingController.post('/payables', authorize('ACCOUNTING_WRITE'), async (req, res, next) => {
  try {
    const b = req.body as Record<string, unknown>;
    res.status(201).json(
      await accountingService.createCuentaPorPagar({
        proveedorId: String(b.proveedorId ?? ''),
        ordenCompraId: b.ordenCompraId as string | undefined,
        numeroDocumento: String(b.numeroDocumento ?? ''),
        fechaEmision: String(b.fechaEmision ?? new Date().toISOString().slice(0, 10)),
        fechaVencimiento: String(b.fechaVencimiento ?? ''),
        montoTotal: Number(b.montoTotal ?? 0),
      }),
    );
  } catch (err) {
    next(err);
  }
});
