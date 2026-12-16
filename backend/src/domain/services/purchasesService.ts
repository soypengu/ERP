import { db } from '../../shared/db';
import { businessRules } from '../validationStrategy';
import { UnitOfWork } from '../unitOfWork';
import { PurchasesRepository } from '../../repositories/purchasesRepository';
import { InventoryRepository } from '../../repositories/inventoryRepository';
import { demoStore } from '../../repositories/demoStore';
import type { AuthUser } from '../../shared/types';

function demoEnabled(): boolean {
  return db.isDemoMode;
}

export class PurchasesService {
  async listRequisiciones() {
    if (demoEnabled()) return [...demoStore.requisiciones];
    return new PurchasesRepository(db.asQueryable()).listRequisiciones();
  }

  async createRequisicion(
    input: {
      codigo: string;
      departamentoId?: string;
      solicitanteId: string;
      fechaRequerida?: string;
      justificacion?: string;
      lineas: Array<{ productoId: string; cantidad: number; observacion?: string }>;
    },
    user: AuthUser,
  ) {
    if (demoEnabled()) {
      return { ...input, id: crypto.randomUUID(), estado: 'BORRADOR', modo: 'DEMO' };
    }
    return UnitOfWork.run(async (uow) => {
      const repo = new PurchasesRepository(uow.tx);
      const req = await repo.createRequisicion({
        codigo: input.codigo,
        departamentoId: input.departamentoId ?? null,
        solicitanteId: input.solicitanteId,
        fechaRequerida: input.fechaRequerida ?? null,
        justificacion: input.justificacion ?? null,
      });
      for (const linea of input.lineas) {
        await repo.addDetalleRequisicion({
          requisicionId: String(req.id),
          productoId: linea.productoId,
          cantidad: linea.cantidad,
          observacion: linea.observacion ?? null,
        });
      }
      await uow.query(
        `INSERT INTO evento_auditoria (entidad, entidad_id, accion, usuario_id, valores_nuevos)
         VALUES ('requisicion', $1, 'CREATE', $2, $3)`,
        [req.id, user.sub, JSON.stringify(input)],
      );
      return req;
    });
  }

  async listOrdenes() {
    if (demoEnabled()) return [...demoStore.ordenes];
    return new PurchasesRepository(db.asQueryable()).listOrdenes();
  }

  async createOrdenCompra(
    input: {
      codigo: string;
      proveedorId: string;
      requisicionId?: string;
      fechaEntregaEsperada?: string;
      observacion?: string;
      lineas: Array<{
        productoId: string;
        cantidad: number;
        precioUnitario: number;
        impuestoPct?: number;
      }>;
    },
    user: AuthUser,
  ) {
    if (demoEnabled()) {
      return { ...input, id: crypto.randomUUID(), estado: 'BORRADOR', modo: 'DEMO' };
    }
    return UnitOfWork.run(async (uow) => {
      const repo = new PurchasesRepository(uow.tx);
      const oc = await repo.createOrdenCompra({
        codigo: input.codigo,
        proveedorId: input.proveedorId,
        requisicionId: input.requisicionId ?? null,
        usuarioId: user.sub,
        fechaEntregaEsperada: input.fechaEntregaEsperada ?? null,
        observacion: input.observacion ?? null,
      });
      for (const linea of input.lineas) {
        const impuestoPct = linea.impuestoPct ?? 0;
        const subtotal = linea.cantidad * linea.precioUnitario;
        await repo.addDetalleOrden({
          ordenCompraId: String(oc.id),
          productoId: linea.productoId,
          cantidad: linea.cantidad,
          precioUnitario: linea.precioUnitario,
          impuestoPct,
          subtotal,
        });
      }
      await repo.recalcTotalesOrden(String(oc.id));
      if (input.requisicionId) {
        await repo.updateEstadoRequisicion(input.requisicionId, 'CONVERTIDA');
      }
      await uow.query(
        `INSERT INTO evento_auditoria (entidad, entidad_id, accion, usuario_id, valores_nuevos)
         VALUES ('orden_compra', $1, 'CREATE', $2, $3)`,
        [oc.id, user.sub, JSON.stringify(input)],
      );
      return repo.findOrden(String(oc.id));
    });
  }

  /**
   * Recepción de compra con validación RC-03:
   * la cantidad recibida no puede exceder el saldo pendiente de la OC.
   * También actualiza inventario (entrada) en la misma transacción.
   */
  async createRecepcion(
    input: {
      codigo: string;
      ordenCompraId: string;
      almacenId: string;
      numeroGuia?: string;
      observacion?: string;
      lineas: Array<{
        detalleOrdenId: string;
        productoId: string;
        cantidad: number;
        costoUnitario: number;
      }>;
    },
    user: AuthUser,
  ) {
    if (demoEnabled()) {
      return { ...input, id: crypto.randomUUID(), estado: 'RECIBIDA', modo: 'DEMO' };
    }

    return UnitOfWork.run(async (uow) => {
      // RC-03 dentro de la misma transacción
      await businessRules.validate('RC-03', {
        tx: uow.tx,
        payload: {
          lineas: input.lineas.map((l) => ({
            detalleOrdenId: l.detalleOrdenId,
            productoId: l.productoId,
            cantidad: l.cantidad,
          })),
        },
      });

      const repo = new PurchasesRepository(uow.tx);
      const invRepo = new InventoryRepository(uow.tx);

      const recepcion = await repo.createRecepcion({
        codigo: input.codigo,
        ordenCompraId: input.ordenCompraId,
        almacenId: input.almacenId,
        usuarioId: user.sub,
        numeroGuia: input.numeroGuia ?? null,
        observacion: input.observacion ?? null,
      });

      for (const linea of input.lineas) {
        await repo.addDetalleRecepcion({
          recepcionId: String(recepcion.id),
          detalleOrdenId: linea.detalleOrdenId,
          productoId: linea.productoId,
          cantidad: linea.cantidad,
          costoUnitario: linea.costoUnitario,
        });
        await repo.incrementCantidadRecibida(linea.detalleOrdenId, linea.cantidad);

        const previa = await invRepo.findExistencia(linea.productoId, input.almacenId);
        const saldoAnterior = Number(previa?.cantidad_fisica ?? 0);
        await invRepo.upsertExistencia({
          productoId: linea.productoId,
          almacenId: input.almacenId,
          deltaFisica: linea.cantidad,
        });
        await invRepo.createMovimiento({
          productoId: linea.productoId,
          almacenId: input.almacenId,
          tipo: 'ENTRADA',
          cantidad: linea.cantidad,
          saldoAnterior,
          saldoResultante: saldoAnterior + linea.cantidad,
          costoUnitario: linea.costoUnitario,
          referenciaTipo: 'recepcion_compra',
          referenciaId: String(recepcion.id),
          motivo: `Recepción ${input.codigo}`,
          usuarioId: user.sub,
        });
      }

      // Actualizar estado de la OC según saldo total
      const detalles = await repo.listDetallesOrden(input.ordenCompraId);
      const pendiente = detalles.reduce((acc, d) => acc + Number(d.saldo_pendiente ?? 0), 0);
      await repo.updateEstadoOrden(input.ordenCompraId, pendiente <= 0 ? 'RECIBIDA' : 'PARCIAL');

      await uow.query(
        `INSERT INTO evento_auditoria (entidad, entidad_id, accion, usuario_id, valores_nuevos)
         VALUES ('recepcion_compra', $1, 'CREATE', $2, $3)`,
        [recepcion.id, user.sub, JSON.stringify(input)],
      );

      return recepcion;
    });
  }

  async listRecepciones() {
    if (demoEnabled()) return [...demoStore.recepciones];
    return new PurchasesRepository(db.asQueryable()).listRecepciones();
  }

  async listDetallesOrden(ordenCompraId: string) {
    if (demoEnabled()) return [];
    return new PurchasesRepository(db.asQueryable()).listDetallesOrden(ordenCompraId);
  }

  async listDetallesRequisicion(requisicionId: string) {
    if (demoEnabled()) {
      return [
        {
          id: 'dr-demo-1',
          requisicion_id: requisicionId,
          producto_id: 'a0000000-0000-4000-8000-000000000001',
          sku: 'MCU-STM32F103',
          producto_nombre: 'Microcontrolador STM32F103C8T6',
          cantidad: 10,
          cantidad_aprobada: 10,
        },
      ];
    }
    return new PurchasesRepository(db.asQueryable()).listDetallesRequisicion(requisicionId);
  }

  async createDevolucion(
    input: {
      codigo: string;
      recepcionId: string;
      proveedorId: string;
      motivo: string;
      lineas: Array<{
        detalleRecepcionId: string;
        productoId: string;
        cantidad: number;
        costoUnitario: number;
      }>;
    },
    user: AuthUser,
  ) {
    if (demoEnabled()) {
      return { ...input, id: crypto.randomUUID(), estado: 'BORRADOR', modo: 'DEMO' };
    }
    return UnitOfWork.run(async (uow) => {
      const repo = new PurchasesRepository(uow.tx);
      const invRepo = new InventoryRepository(uow.tx);
      const dev = await repo.createDevolucion({
        codigo: input.codigo,
        recepcionId: input.recepcionId,
        proveedorId: input.proveedorId,
        usuarioId: user.sub,
        motivo: input.motivo,
      });
      for (const linea of input.lineas) {
        const subtotal = linea.cantidad * linea.costoUnitario;
        await repo.addDetalleDevolucion({
          devolucionId: String(dev.id),
          detalleRecepcionId: linea.detalleRecepcionId,
          productoId: linea.productoId,
          cantidad: linea.cantidad,
          costoUnitario: linea.costoUnitario,
          subtotal,
        });
        // Salida de inventario por devolución
        const previa = await invRepo.findExistencia(linea.productoId, input.proveedorId);
        // usar almacén de la recepción se simplifica: movimiento NEGATIVO con RC-06
        const recepcion = await repo.listDetallesRecepcion(input.recepcionId);
        void recepcion;
        const existencias = await invRepo.listExistencias({ productoId: linea.productoId });
        const target = existencias[0];
        if (target) {
          const almacenId = String(target.almacen_id);
          const fisica = Number(target.cantidad_fisica ?? 0);
          await businessRules.validate('RC-06', {
            tx: uow.tx,
            payload: {
              existencias: [
                {
                  productoId: linea.productoId,
                  almacenId,
                  cantidadFisica: fisica,
                  cantidadReservada: Number(target.cantidad_reservada ?? 0),
                  delta: -linea.cantidad,
                },
              ],
            },
          });
          await invRepo.upsertExistencia({
            productoId: linea.productoId,
            almacenId,
            deltaFisica: -linea.cantidad,
          });
          await invRepo.createMovimiento({
            productoId: linea.productoId,
            almacenId,
            tipo: 'DEVOLUCION_PROVEEDOR',
            cantidad: linea.cantidad,
            saldoAnterior: fisica,
            saldoResultante: fisica - linea.cantidad,
            costoUnitario: linea.costoUnitario,
            referenciaTipo: 'devolucion_compra',
            referenciaId: String(dev.id),
            motivo: input.motivo,
            usuarioId: user.sub,
          });
        }
        void previa;
      }
      await repo.recalcTotalesDevolucion(String(dev.id));
      return dev;
    });
  }
}

export const purchasesService = new PurchasesService();
