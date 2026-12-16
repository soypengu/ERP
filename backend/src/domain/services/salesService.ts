import { db } from '../../shared/db';
import { businessRules } from '../validationStrategy';
import { UnitOfWork } from '../unitOfWork';
import { SalesRepository } from '../../repositories/salesRepository';
import { InventoryRepository } from '../../repositories/inventoryRepository';
import { enqueueNotification } from '../../shared/outboxWorker';
import { demoStore } from '../../repositories/demoStore';
import type { AuthUser } from '../../shared/types';

function demoEnabled(): boolean {
  return db.isDemoMode;
}

export class SalesService {
  async listCotizaciones() {
    if (demoEnabled()) return [...demoStore.cotizaciones];
    return new SalesRepository(db.asQueryable()).listCotizaciones();
  }

  async createCotizacion(
    input: {
      codigo: string;
      clienteId: string;
      fechaValidez?: string;
      observacion?: string;
      lineas: Array<{
        productoId: string;
        cantidad: number;
        precioUnitario: number;
        descuentoPct?: number;
        impuestoPct?: number;
      }>;
    },
    user: AuthUser,
  ) {
    if (demoEnabled()) {
      return { ...input, id: crypto.randomUUID(), estado: 'BORRADOR', modo: 'DEMO' };
    }
    return UnitOfWork.run(async (uow) => {
      const repo = new SalesRepository(uow.tx);
      const cot = await repo.createCotizacion({
        codigo: input.codigo,
        clienteId: input.clienteId,
        usuarioId: user.sub,
        fechaValidez: input.fechaValidez ?? null,
        observacion: input.observacion ?? null,
      });
      for (const linea of input.lineas) {
        const desc = linea.descuentoPct ?? 0;
        const imp = linea.impuestoPct ?? 0;
        await repo.addDetalleCotizacion({
          cotizacionId: String(cot.id),
          productoId: linea.productoId,
          cantidad: linea.cantidad,
          precioUnitario: linea.precioUnitario,
          descuentoPct: desc,
          impuestoPct: imp,
          subtotal: linea.cantidad * linea.precioUnitario,
        });
      }
      await repo.recalcTotalesCotizacion(String(cot.id));
      return repo.findCotizacion(String(cot.id));
    });
  }

  async listOrdenesVenta() {
    if (demoEnabled()) return [...demoStore.ordenesVenta];
    return new SalesRepository(db.asQueryable()).listOrdenesVenta();
  }

  /**
   * Confirma una orden de venta aplicando RV-01:
   * stock disponible Y crédito disponible (saldo_pendiente + total ≤ limite_credito).
   * En la misma transacción reserva inventario y notifica vía outbox.
   */
  async confirmarOrdenVenta(
    input: {
      codigo: string;
      clienteId: string;
      cotizacionId?: string;
      almacenId?: string;
      fechaEntregaPrometida?: string;
      observacion?: string;
      lineas: Array<{
        productoId: string;
        cantidad: number;
        precioUnitario: number;
        descuentoPct?: number;
        impuestoPct?: number;
      }>;
    },
    user: AuthUser,
  ) {
    const totalEstimado = input.lineas.reduce((acc, l) => {
      const desc = l.descuentoPct ?? 0;
      const imp = l.impuestoPct ?? 0;
      return acc + l.cantidad * l.precioUnitario * (1 - desc / 100) * (1 + imp / 100);
    }, 0);

    if (demoEnabled()) {
      const cliente = demoStore.clientes.find((c) => c.id === input.clienteId);
      if (!cliente || cliente.estado !== 'ACTIVO') {
        await businessRules.validate('RV-01', {
          tx: { query: async () => ({ rows: [], rowCount: 0 }) },
          payload: { clienteId: input.clienteId, total: totalEstimado, lineas: input.lineas },
        });
      } else if (cliente.saldoPendiente + totalEstimado > cliente.limiteCredito) {
        await businessRules.validate('RV-01', {
          tx: {
            query: async () => ({
              rows: [
                {
                  limite_credito: String(cliente.limiteCredito),
                  saldo_pendiente: String(cliente.saldoPendiente),
                  estado: cliente.estado,
                  razon_social: cliente.razonSocial,
                },
              ],
              rowCount: 1,
            }),
          },
          payload: { clienteId: input.clienteId, total: totalEstimado, lineas: input.lineas, almacenId: input.almacenId ?? null },
        });
      }
      return {
        ...input,
        id: crypto.randomUUID(),
        estado: 'CONFIRMADA',
        total: totalEstimado,
        modo: 'DEMO',
      };
    }

    return UnitOfWork.run(async (uow) => {
      // RV-01: stock + crédito
      await businessRules.validate('RV-01', {
        tx: uow.tx,
        payload: {
          clienteId: input.clienteId,
          total: totalEstimado,
          lineas: input.lineas,
          almacenId: input.almacenId ?? null,
        },
      });

      const repo = new SalesRepository(uow.tx);
      const invRepo = new InventoryRepository(uow.tx);

      const ov = await repo.createOrdenVenta({
        codigo: input.codigo,
        clienteId: input.clienteId,
        cotizacionId: input.cotizacionId ?? null,
        usuarioId: user.sub,
        almacenId: input.almacenId ?? null,
        fechaEntregaPrometida: input.fechaEntregaPrometida ?? null,
        observacion: input.observacion ?? null,
      });

      for (const linea of input.lineas) {
        const desc = linea.descuentoPct ?? 0;
        const imp = linea.impuestoPct ?? 0;
        await repo.addDetalleOrdenVenta({
          ordenVentaId: String(ov.id),
          productoId: linea.productoId,
          cantidad: linea.cantidad,
          precioUnitario: linea.precioUnitario,
          descuentoPct: desc,
          impuestoPct: imp,
          subtotal: linea.cantidad * linea.precioUnitario,
        });

        // Reservar inventario (cantidad_reservada) y validar RC-06
        if (input.almacenId) {
          const previa = await invRepo.findExistencia(linea.productoId, input.almacenId);
          await businessRules.validate('RC-06', {
            tx: uow.tx,
            payload: {
              existencias: [
                {
                  productoId: linea.productoId,
                  almacenId: input.almacenId,
                  cantidadFisica: Number(previa?.cantidad_fisica ?? 0),
                  cantidadReservada: Number(previa?.cantidad_reservada ?? 0),
                  delta: 0,
                },
              ],
            },
          });
          await uow.query(
            `UPDATE existencia
                SET cantidad_reservada = cantidad_reservada + $3, updated_at = now()
              WHERE producto_id = $1 AND almacen_id = $2
                AND cantidad_fisica - cantidad_reservada >= $3`,
            [linea.productoId, input.almacenId, linea.cantidad],
          );
          await repo.createReserva({
            ordenVentaId: String(ov.id),
            productoId: linea.productoId,
            almacenId: input.almacenId,
            cantidad: linea.cantidad,
          });
        }
      }

      await repo.recalcTotalesOrdenVenta(String(ov.id));
      await repo.updateEstadoOrdenVenta(String(ov.id), 'CONFIRMADA');
      if (input.cotizacionId) {
        await repo.updateEstadoCotizacion(input.cotizacionId, 'CONVERTIDA');
      }

      // Outbox: notificación de confirmación (se procesa tras COMMIT)
      const cliente = await repo.findCliente(input.clienteId);
      await enqueueNotification(uow.tx, {
        canal: 'IN_APP',
        destinatario: String(cliente?.email ?? 'ventas@techsupply.com'),
        asunto: `Orden de venta ${input.codigo} confirmada`,
        mensaje: `Se confirmó la OV ${input.codigo} por un total estimado de ${totalEstimado.toFixed(2)}.`,
        payload: { ordenVentaId: ov.id, total: totalEstimado },
      });

      await uow.query(
        `INSERT INTO evento_auditoria (entidad, entidad_id, accion, usuario_id, valores_nuevos)
         VALUES ('orden_venta', $1, 'CONFIRMAR', $2, $3)`,
        [ov.id, user.sub, JSON.stringify({ codigo: input.codigo, total: totalEstimado })],
      );

      return repo.findOrdenVenta(String(ov.id));
    });
  }

  async listFacturas() {
    if (demoEnabled()) return [...demoStore.facturas];
    return new SalesRepository(db.asQueryable()).listFacturas();
  }

  async listPagos() {
    if (demoEnabled()) return [...demoStore.pagos];
    return new SalesRepository(db.asQueryable()).listPagos();
  }

  async createFactura(
    input: {
      codigo: string;
      ordenVentaId?: string;
      clienteId: string;
      fechaVencimiento: string;
      lineas: Array<{
        productoId: string;
        cantidad: number;
        precioUnitario: number;
        descuentoPct?: number;
        impuestoPct?: number;
      }>;
    },
    user: AuthUser,
  ) {
    if (demoEnabled()) {
      return { ...input, id: crypto.randomUUID(), estado: 'EMITIDA', modo: 'DEMO' };
    }
    return UnitOfWork.run(async (uow) => {
      const repo = new SalesRepository(uow.tx);
      const factura = await repo.createFactura({
        codigo: input.codigo,
        ordenVentaId: input.ordenVentaId ?? null,
        clienteId: input.clienteId,
        usuarioId: user.sub,
        fechaVencimiento: input.fechaVencimiento,
      });
      for (const linea of input.lineas) {
        await repo.addDetalleFactura({
          facturaId: String(factura.id),
          productoId: linea.productoId,
          cantidad: linea.cantidad,
          precioUnitario: linea.precioUnitario,
          descuentoPct: linea.descuentoPct ?? 0,
          impuestoPct: linea.impuestoPct ?? 0,
          subtotal: linea.cantidad * linea.precioUnitario,
        });
      }
      await repo.recalcTotalesFactura(String(factura.id));
      // impacta saldo del cliente
      const f = await repo.findFactura(String(factura.id));
      await repo.updateSaldoCliente(input.clienteId, Number(f?.total ?? 0));
      if (input.ordenVentaId) {
        await repo.updateEstadoOrdenVenta(input.ordenVentaId, 'FACTURADA');
      }
      await uow.query(
        `INSERT INTO evento_auditoria (entidad, entidad_id, accion, usuario_id, valores_nuevos)
         VALUES ('factura', $1, 'CREATE', $2, $3)`,
        [factura.id, user.sub, JSON.stringify(input)],
      );
      return repo.findFactura(String(factura.id));
    });
  }

  async createPago(
    input: {
      codigo: string;
      clienteId: string;
      metodo: string;
      monto: number;
      referencia?: string;
      facturaId?: string;
    },
    user: AuthUser,
  ) {
    if (demoEnabled()) {
      return { ...input, id: crypto.randomUUID(), estado: 'APLICADO', modo: 'DEMO' };
    }
    return UnitOfWork.run(async (uow) => {
      const repo = new SalesRepository(uow.tx);
      const pago = await repo.createPago({
        codigo: input.codigo,
        clienteId: input.clienteId,
        usuarioId: user.sub,
        metodo: input.metodo,
        monto: input.monto,
        referencia: input.referencia ?? null,
      });
      if (input.facturaId) {
        await repo.createAplicacionPago({
          pagoId: String(pago.id),
          facturaId: input.facturaId,
          montoAplicado: input.monto,
        });
        await repo.aplicarPagoAFactura(input.facturaId, input.monto);
        await repo.updateSaldoCliente(input.clienteId, -input.monto);
      }
      return pago;
    });
  }

  async createDespacho(
    input: {
      codigo: string;
      ordenVentaId: string;
      almacenId: string;
      transportista?: string;
      numeroGuia?: string;
      lineas: Array<{ detalleOrdenId: string; productoId: string; cantidad: number }>;
    },
    user: AuthUser,
  ) {
    if (demoEnabled()) {
      return { ...input, id: crypto.randomUUID(), estado: 'EN_TRANSITO', modo: 'DEMO' };
    }
    return UnitOfWork.run(async (uow) => {
      const repo = new SalesRepository(uow.tx);
      const invRepo = new InventoryRepository(uow.tx);
      const despacho = await repo.createDespacho({
        codigo: input.codigo,
        ordenVentaId: input.ordenVentaId,
        almacenId: input.almacenId,
        usuarioId: user.sub,
        transportista: input.transportista ?? null,
        numeroGuia: input.numeroGuia ?? null,
      });
      for (const linea of input.lineas) {
        await repo.addDetalleDespacho({
          despachoId: String(despacho.id),
          detalleOrdenId: linea.detalleOrdenId,
          productoId: linea.productoId,
          cantidad: linea.cantidad,
        });
        await repo.incrementCantidadDespachada(linea.detalleOrdenId, linea.cantidad);

        // Descontar física y liberar reserva
        const previa = await invRepo.findExistencia(linea.productoId, input.almacenId);
        const fisica = Number(previa?.cantidad_fisica ?? 0);
        await invRepo.upsertExistencia({
          productoId: linea.productoId,
          almacenId: input.almacenId,
          deltaFisica: -linea.cantidad,
          deltaReservada: -linea.cantidad,
        });
        await invRepo.createMovimiento({
          productoId: linea.productoId,
          almacenId: input.almacenId,
          tipo: 'SALIDA',
          cantidad: linea.cantidad,
          saldoAnterior: fisica,
          saldoResultante: fisica - linea.cantidad,
          costoUnitario: 0,
          referenciaTipo: 'despacho',
          referenciaId: String(despacho.id),
          motivo: `Despacho ${input.codigo}`,
          usuarioId: user.sub,
        });
      }
      await repo.updateEstadoOrdenVenta(input.ordenVentaId, 'EN_DESPACHO');
      return despacho;
    });
  }
}

export const salesService = new SalesService();
