import { Router, type NextFunction, type Request, type Response } from 'express';
import { salesService } from '../domain/services/salesService';
import { authenticate, authorize } from '../shared/authMiddleware';

export const salesController = Router();

salesController.use(authenticate);

salesController.get('/quotes', authorize('SALES_READ'), async (_req, res, next) => {
  try {
    res.json(await salesService.listCotizaciones());
  } catch (err) {
    next(err);
  }
});

salesController.post('/quotes', authorize('SALES_QUOTE_WRITE'), async (req, res, next) => {
  try {
    const b = req.body as Record<string, unknown>;
    res.status(201).json(
      await salesService.createCotizacion(
        {
          codigo: String(b.codigo ?? ''),
          clienteId: String(b.clienteId ?? ''),
          fechaValidez: b.fechaValidez as string | undefined,
          observacion: b.observacion as string | undefined,
          lineas: (b.lineas as Array<{ productoId: string; cantidad: number; precioUnitario: number; descuentoPct?: number; impuestoPct?: number }>) ?? [],
        },
        req.user!,
      ),
    );
  } catch (err) {
    next(err);
  }
});

salesController.get('/orders', authorize('SALES_READ'), async (_req, res, next) => {
  try {
    res.json(await salesService.listOrdenesVenta());
  } catch (err) {
    next(err);
  }
});

/**
 * Confirmar orden de venta — valida RV-01:
 * stock disponible Y crédito disponible (saldo_pendiente + total ≤ limite_credito).
 */
salesController.post('/orders/confirm', authorize('SALES_ORDER_WRITE'), async (req, res, next) => {
  try {
    const b = req.body as Record<string, unknown>;
    res.status(201).json(
      await salesService.confirmarOrdenVenta(
        {
          codigo: String(b.codigo ?? ''),
          clienteId: String(b.clienteId ?? ''),
          cotizacionId: b.cotizacionId as string | undefined,
          almacenId: b.almacenId as string | undefined,
          fechaEntregaPrometida: b.fechaEntregaPrometida as string | undefined,
          observacion: b.observacion as string | undefined,
          lineas: (b.lineas as Array<{ productoId: string; cantidad: number; precioUnitario: number; descuentoPct?: number; impuestoPct?: number }>) ?? [],
        },
        req.user!,
      ),
    );
  } catch (err) {
    next(err);
  }
});

salesController.get('/invoices', authorize('SALES_READ'), async (_req, res, next) => {
  try {
    res.json(await salesService.listFacturas());
  } catch (err) {
    next(err);
  }
});

salesController.post('/invoices', authorize('SALES_INVOICE_WRITE'), async (req, res, next) => {
  try {
    const b = req.body as Record<string, unknown>;
    res.status(201).json(
      await salesService.createFactura(
        {
          codigo: String(b.codigo ?? ''),
          ordenVentaId: b.ordenVentaId as string | undefined,
          clienteId: String(b.clienteId ?? ''),
          fechaVencimiento: String(b.fechaVencimiento ?? ''),
          lineas: (b.lineas as Array<{ productoId: string; cantidad: number; precioUnitario: number; descuentoPct?: number; impuestoPct?: number }>) ?? [],
        },
        req.user!,
      ),
    );
  } catch (err) {
    next(err);
  }
});

salesController.get('/payments', authorize('SALES_READ'), async (_req, res, next) => {
  try {
    res.json(await salesService.listPagos());
  } catch (err) {
    next(err);
  }
});

salesController.post('/payments', authorize('SALES_PAYMENT_WRITE'), async (req, res, next) => {
  try {
    const b = req.body as Record<string, unknown>;
    res.status(201).json(
      await salesService.createPago(
        {
          codigo: String(b.codigo ?? ''),
          clienteId: String(b.clienteId ?? ''),
          metodo: String(b.metodo ?? 'EFECTIVO'),
          monto: Number(b.monto ?? 0),
          referencia: b.referencia as string | undefined,
          facturaId: b.facturaId as string | undefined,
        },
        req.user!,
      ),
    );
  } catch (err) {
    next(err);
  }
});

salesController.post('/dispatches', authorize('SALES_DISPATCH_WRITE'), async (req, res, next) => {
  try {
    const b = req.body as Record<string, unknown>;
    res.status(201).json(
      await salesService.createDespacho(
        {
          codigo: String(b.codigo ?? ''),
          ordenVentaId: String(b.ordenVentaId ?? ''),
          almacenId: String(b.almacenId ?? ''),
          transportista: b.transportista as string | undefined,
          numeroGuia: b.numeroGuia as string | undefined,
          lineas: (b.lineas as Array<{ detalleOrdenId: string; productoId: string; cantidad: number }>) ?? [],
        },
        req.user!,
      ),
    );
  } catch (err) {
    next(err);
  }
});
