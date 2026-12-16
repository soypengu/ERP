import { Router, type NextFunction, type Request, type Response } from 'express';
import { purchasesService } from '../domain/services/purchasesService';
import { authenticate, authorize } from '../shared/authMiddleware';

export const purchasesController = Router();

purchasesController.use(authenticate);

purchasesController.get('/requisitions', authorize('PURCHASES_READ'), async (_req, res, next) => {
  try {
    res.json(await purchasesService.listRequisiciones());
  } catch (err) {
    next(err);
  }
});

purchasesController.get('/requisitions/:id/details', authorize('PURCHASES_READ'), async (req, res, next) => {
  try {
    res.json(await purchasesService.listDetallesRequisicion(req.params.id));
  } catch (err) {
    next(err);
  }
});

purchasesController.post('/requisitions', authorize('PURCHASES_REQUISITION_WRITE'), async (req, res, next) => {
  try {
    const b = req.body as Record<string, unknown>;
    res.status(201).json(
      await purchasesService.createRequisicion(
        {
          codigo: String(b.codigo ?? ''),
          departamentoId: b.departamentoId as string | undefined,
          solicitanteId: String(b.solicitanteId ?? req.user!.sub),
          fechaRequerida: b.fechaRequerida as string | undefined,
          justificacion: b.justificacion as string | undefined,
          lineas: (b.lineas as Array<{ productoId: string; cantidad: number; observacion?: string }>) ?? [],
        },
        req.user!,
      ),
    );
  } catch (err) {
    next(err);
  }
});

purchasesController.get('/orders', authorize('PURCHASES_READ'), async (_req, res, next) => {
  try {
    res.json(await purchasesService.listOrdenes());
  } catch (err) {
    next(err);
  }
});

purchasesController.get('/orders/:id/details', authorize('PURCHASES_READ'), async (req, res, next) => {
  try {
    res.json(await purchasesService.listDetallesOrden(req.params.id));
  } catch (err) {
    next(err);
  }
});

purchasesController.post('/orders', authorize('PURCHASES_ORDER_WRITE'), async (req, res, next) => {
  try {
    const b = req.body as Record<string, unknown>;
    res.status(201).json(
      await purchasesService.createOrdenCompra(
        {
          codigo: String(b.codigo ?? ''),
          proveedorId: String(b.proveedorId ?? ''),
          requisicionId: b.requisicionId as string | undefined,
          fechaEntregaEsperada: b.fechaEntregaEsperada as string | undefined,
          observacion: b.observacion as string | undefined,
          lineas: (b.lineas as Array<{ productoId: string; cantidad: number; precioUnitario: number; impuestoPct?: number }>) ?? [],
        },
        req.user!,
      ),
    );
  } catch (err) {
    next(err);
  }
});

/**
 * Recepción de compra — valida RC-03 (no excede saldo pendiente de la OC)
 * y actualiza inventario en una transacción ACID.
 */
purchasesController.post('/receipts', authorize('PURCHASES_RECEIPT_WRITE'), async (req, res, next) => {
  try {
    const b = req.body as Record<string, unknown>;
    res.status(201).json(
      await purchasesService.createRecepcion(
        {
          codigo: String(b.codigo ?? ''),
          ordenCompraId: String(b.ordenCompraId ?? ''),
          almacenId: String(b.almacenId ?? ''),
          numeroGuia: b.numeroGuia as string | undefined,
          observacion: b.observacion as string | undefined,
          lineas: (b.lineas as Array<{ detalleOrdenId: string; productoId: string; cantidad: number; costoUnitario: number }>) ?? [],
        },
        req.user!,
      ),
    );
  } catch (err) {
    next(err);
  }
});

purchasesController.get('/receipts', authorize('PURCHASES_READ', 'INVENTORY_READ'), async (_req, res, next) => {
  try {
    res.json(await purchasesService.listRecepciones());
  } catch (err) {
    next(err);
  }
});

purchasesController.post('/returns', authorize('PURCHASES_RETURN_WRITE'), async (req, res, next) => {
  try {
    const b = req.body as Record<string, unknown>;
    res.status(201).json(
      await purchasesService.createDevolucion(
        {
          codigo: String(b.codigo ?? ''),
          recepcionId: String(b.recepcionId ?? ''),
          proveedorId: String(b.proveedorId ?? ''),
          motivo: String(b.motivo ?? ''),
          lineas: (b.lineas as Array<{ detalleRecepcionId: string; productoId: string; cantidad: number; costoUnitario: number }>) ?? [],
        },
        req.user!,
      ),
    );
  } catch (err) {
    next(err);
  }
});
