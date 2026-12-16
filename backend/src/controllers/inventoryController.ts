import { Router, type NextFunction, type Request, type Response } from 'express';
import { inventoryService } from '../domain/services/inventoryService';
import { authenticate, authorize } from '../shared/authMiddleware';

export const inventoryController = Router();

inventoryController.use(authenticate);

inventoryController.get('/stock', authorize('INVENTORY_READ'), async (req, res, next) => {
  try {
    res.json(
      await inventoryService.listExistencias({
        productoId: req.query.productoId as string | undefined,
        almacenId: req.query.almacenId as string | undefined,
        sede: req.query.sede as string | undefined,
      }),
    );
  } catch (err) {
    next(err);
  }
});

inventoryController.get('/movements', authorize('INVENTORY_READ'), async (req, res, next) => {
  try {
    res.json(
      await inventoryService.listMovimientos({
        productoId: req.query.productoId as string | undefined,
        limit: req.query.limit ? Number(req.query.limit) : undefined,
      }),
    );
  } catch (err) {
    next(err);
  }
});

inventoryController.post('/movements', authorize('INVENTORY_MOVEMENT_WRITE'), async (req, res, next) => {
  try {
    const b = req.body as Record<string, unknown>;
    res.status(201).json(
      await inventoryService.registrarMovimiento(
        {
          productoId: String(b.productoId ?? ''),
          almacenId: String(b.almacenId ?? ''),
          tipo: String(b.tipo ?? 'ENTRADA') as 'ENTRADA' | 'SALIDA' | 'AJUSTE_POSITIVO' | 'AJUSTE_NEGATIVO',
          cantidad: Number(b.cantidad ?? 0),
          costoUnitario: b.costoUnitario !== undefined ? Number(b.costoUnitario) : undefined,
          motivo: b.motivo as string | undefined,
          referenciaTipo: b.referenciaTipo as string | undefined,
          referenciaId: b.referenciaId as string | undefined,
        },
        req.user!,
      ),
    );
  } catch (err) {
    next(err);
  }
});

inventoryController.get('/counts', authorize('INVENTORY_READ'), async (_req, res, next) => {
  try {
    res.json(await inventoryService.listConteos());
  } catch (err) {
    next(err);
  }
});

inventoryController.post('/counts', authorize('INVENTORY_COUNT_WRITE'), async (req, res, next) => {
  try {
    const b = req.body as Record<string, unknown>;
    res.status(201).json(
      await inventoryService.crearConteo({
        almacenId: String(b.almacenId ?? ''),
        codigo: String(b.codigo ?? ''),
        fechaPlanificada: String(b.fechaPlanificada ?? new Date().toISOString().slice(0, 10)),
        responsableId: b.responsableId as string | undefined,
        detalles: (b.detalles as Array<{ productoId: string; cantidadSistema: number; cantidadFisica: number }>) ?? [],
      }),
    );
  } catch (err) {
    next(err);
  }
});
