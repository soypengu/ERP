import { Router, type NextFunction, type Request, type Response } from 'express';
import { mastersService } from '../domain/services/mastersService';
import { authenticate, authorize } from '../shared/authMiddleware';

export const mastersController = Router();

mastersController.use(authenticate);

mastersController.get('/categories', authorize('MASTERS_READ'), async (_req, res, next) => {
  try {
    res.json(await mastersService.listCategorias());
  } catch (err) {
    next(err);
  }
});

mastersController.get('/categories/tree', authorize('MASTERS_READ'), async (_req, res, next) => {
  try {
    res.json(await mastersService.arbolCategorias());
  } catch (err) {
    next(err);
  }
});

mastersController.get('/products', authorize('MASTERS_READ'), async (req, res, next) => {
  try {
    res.json(
      await mastersService.listProductos({
        sku: req.query.sku as string | undefined,
        nombre: req.query.nombre as string | undefined,
        categoriaId: req.query.categoriaId as string | undefined,
      }),
    );
  } catch (err) {
    next(err);
  }
});

mastersController.post('/products', authorize('MASTERS_PRODUCT_WRITE'), async (req, res, next) => {
  try {
    const body = req.body as Record<string, unknown>;
    const producto = await mastersService.createProducto(
      {
        categoriaId: (body.categoriaId as string) ?? null,
        sku: String(body.sku ?? ''),
        codigoBarras: String(body.codigoBarras ?? ''),
        nombre: String(body.nombre ?? ''),
        descripcion: body.descripcion as string | undefined,
        unidadMedida: String(body.unidadMedida ?? 'UND'),
        precioVenta: Number(body.precioVenta ?? 0),
        costoEstandar: Number(body.costoEstandar ?? 0),
        impuestoPct: Number(body.impuestoPct ?? 0),
      },
      req.user!,
    );
    res.status(201).json(producto);
  } catch (err) {
    next(err);
  }
});

/** Edición / baja lógica de producto (estado DESCONTINUADO). */
mastersController.put('/products/:id', authorize('MASTERS_PRODUCT_WRITE'), async (req, res, next) => {
  try {
    const b = req.body as Record<string, unknown>;
    res.json(
      await mastersService.updateProducto(req.params.id, {
        nombre: b.nombre as string | undefined,
        descripcion: b.descripcion as string | undefined,
        precioVenta: b.precioVenta !== undefined ? Number(b.precioVenta) : undefined,
        costoEstandar: b.costoEstandar !== undefined ? Number(b.costoEstandar) : undefined,
        estado: b.estado as string | undefined,
      }, req.user!),
    );
  } catch (err) {
    next(err);
  }
});

mastersController.get('/suppliers', authorize('MASTERS_READ'), async (_req, res, next) => {
  try {
    res.json(await mastersService.listProveedores());
  } catch (err) {
    next(err);
  }
});

mastersController.post('/suppliers', authorize('MASTERS_SUPPLIER_WRITE'), async (req, res, next) => {
  try {
    const b = req.body as Record<string, unknown>;
    res.status(201).json(
      await mastersService.createProveedor({
        codigo: String(b.codigo ?? ''),
        razonSocial: String(b.razonSocial ?? ''),
        nit: String(b.nit ?? ''),
        email: b.email as string | undefined,
        telefono: b.telefono as string | undefined,
        ciudad: b.ciudad as string | undefined,
        pais: b.pais as string | undefined,
        diasCredito: Number(b.diasCredito ?? 0),
        limiteCredito: Number(b.limiteCredito ?? 0),
      }),
    );
  } catch (err) {
    next(err);
  }
});

mastersController.put('/suppliers/:id', authorize('MASTERS_SUPPLIER_WRITE'), async (req, res, next) => {
  try {
    const b = req.body as Record<string, unknown>;
    res.json(
      await mastersService.updateProveedor(req.params.id, {
        razonSocial: b.razonSocial as string | undefined,
        email: b.email as string | undefined,
        diasCredito: b.diasCredito !== undefined ? Number(b.diasCredito) : undefined,
        limiteCredito: b.limiteCredito !== undefined ? Number(b.limiteCredito) : undefined,
        estado: b.estado as string | undefined,
      }),
    );
  } catch (err) {
    next(err);
  }
});

mastersController.get('/customers', authorize('MASTERS_READ'), async (_req, res, next) => {
  try {
    res.json(await mastersService.listClientes());
  } catch (err) {
    next(err);
  }
});

mastersController.post('/customers', authorize('MASTERS_CUSTOMER_WRITE'), async (req, res, next) => {
  try {
    const b = req.body as Record<string, unknown>;
    res.status(201).json(
      await mastersService.createCliente({
        codigo: String(b.codigo ?? ''),
        razonSocial: String(b.razonSocial ?? ''),
        nit: String(b.nit ?? ''),
        email: b.email as string | undefined,
        telefono: b.telefono as string | undefined,
        ciudad: b.ciudad as string | undefined,
        zonaEntrega: String(b.zonaEntrega ?? 'CENTRO'),
        limiteCredito: Number(b.limiteCredito ?? 0),
        diasCredito: Number(b.diasCredito ?? 0),
      }),
    );
  } catch (err) {
    next(err);
  }
});

mastersController.put('/customers/:id', authorize('MASTERS_CUSTOMER_WRITE'), async (req, res, next) => {
  try {
    const b = req.body as Record<string, unknown>;
    res.json(
      await mastersService.updateCliente(req.params.id, {
        razonSocial: b.razonSocial as string | undefined,
        email: b.email as string | undefined,
        zonaEntrega: b.zonaEntrega as string | undefined,
        limiteCredito: b.limiteCredito !== undefined ? Number(b.limiteCredito) : undefined,
        diasCredito: b.diasCredito !== undefined ? Number(b.diasCredito) : undefined,
        estado: b.estado as string | undefined,
      }),
    );
  } catch (err) {
    next(err);
  }
});

mastersController.get('/warehouses', authorize('MASTERS_READ'), async (_req, res, next) => {
  try {
    res.json(await mastersService.listAlmacenes());
  } catch (err) {
    next(err);
  }
});
