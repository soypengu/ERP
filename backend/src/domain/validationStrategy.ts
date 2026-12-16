import { BusinessRuleError } from '../shared/errors';
import type { ExistenciaDto, LineaDocumento, Queryable, ResultadoValidacion } from '../shared/types';

/**
 * Strategy — validaciones de negocio puras (RC / RV / RF / RH).
 * Cada regla es una estrategia intercambiable que recibe contexto y
 * devuelve ResultadoValidacion (o lanza BusinessRuleError).
 */
export interface ValidationStrategy {
  readonly regla: string;
  readonly descripcion: string;
  validate(ctx: ValidationContext): Promise<ResultadoValidacion>;
}

export interface ValidationContext {
  tx: Queryable;
  payload: Record<string, unknown>;
}

function ok(regla: string, detalles?: Record<string, unknown>): ResultadoValidacion {
  return { valido: true, regla, detalles };
}

function fail(regla: string, mensaje: string, detalles?: Record<string, unknown>): ResultadoValidacion {
  return { valido: false, regla, mensaje, detalles };
}

function ensureValid(result: ResultadoValidacion): ResultadoValidacion {
  if (!result.valido) {
    throw new BusinessRuleError(result.regla, result.mensaje ?? 'Regla de negocio violada', result.detalles);
  }
  return result;
}

/** RC-01: SKU y código de barras únicos. */
export class SkuUnicoStrategy implements ValidationStrategy {
  readonly regla = 'RC-01';
  readonly descripcion = 'SKU y código de barras únicos';

  async validate(ctx: ValidationContext): Promise<ResultadoValidacion> {
    const sku = String(ctx.payload.sku ?? '');
    const codigoBarras = String(ctx.payload.codigoBarras ?? '');
    const excluirId = ctx.payload.productoId != null ? String(ctx.payload.productoId) : null;

    if (!sku || !codigoBarras) {
      return fail(this.regla, 'SKU y código de barras son obligatorios');
    }

    const rows = await ctx.tx.query(
      `SELECT id, sku, codigo_barras
         FROM producto
        WHERE (sku = $1 OR codigo_barras = $2)
          AND ($3::uuid IS NULL OR id <> $3::uuid)`,
      [sku, codigoBarras, excluirId],
    );

    if (rows.rows.length > 0) {
      const dup = rows.rows[0];
      return fail(this.regla, `SKU o código de barras ya existen (${dup.sku} / ${dup.codigo_barras})`, {
        conflicto: dup,
      });
    }
    return ok(this.regla, { sku, codigoBarras });
  }
}

/** RC-03: Recepción no excede saldo pendiente de la Orden de Compra. */
export class RecepcionNoExcedeSaldoStrategy implements ValidationStrategy {
  readonly regla = 'RC-03';
  readonly descripcion = 'Recepción no excede saldo pendiente de la Orden de Compra';

  async validate(ctx: ValidationContext): Promise<ResultadoValidacion> {
    const lineas = (ctx.payload.lineas ?? []) as Array<{
      detalleOrdenId: string;
      productoId: string;
      cantidad: number;
    }>;

    if (lineas.length === 0) {
      return fail(this.regla, 'La recepción debe tener al menos una línea');
    }

    for (const linea of lineas) {
      const res = await ctx.tx.query(
        `SELECT cantidad, cantidad_recibida, producto_id
           FROM detalle_orden_compra
          WHERE id = $1`,
        [linea.detalleOrdenId],
      );
      const det = res.rows[0];
      if (!det) {
        return fail(this.regla, `Detalle de OC '${linea.detalleOrdenId}' no existe`);
      }
      const pendiente = Number(det.cantidad) - Number(det.cantidad_recibida);
      if (linea.cantidad > pendiente) {
        return fail(
          this.regla,
          `La recepción de ${linea.cantidad} unidades excede el saldo pendiente (${pendiente}) de la OC`,
          { detalleOrdenId: linea.detalleOrdenId, pendiente, solicitado: linea.cantidad },
        );
      }
    }
    return ok(this.regla, { lineas: lineas.length });
  }
}

/** RC-06: Disponible = física - reservada (nunca negativa). */
export class DisponibleNoNegativoStrategy implements ValidationStrategy {
  readonly regla = 'RC-06';
  readonly descripcion = 'Disponible = física - reservada (nunca negativo)';

  async validate(ctx: ValidationContext): Promise<ResultadoValidacion> {
    const existencias = (ctx.payload.existencias ?? []) as Array<
      Pick<ExistenciaDto, 'productoId' | 'almacenId' | 'cantidadFisica' | 'cantidadReservada'> & { delta?: number }
    >;

    for (const e of existencias) {
      const delta = e.delta ?? 0;
      const fisica = e.cantidadFisica + delta;
      const reservada = e.cantidadReservada;
      const disponible = fisica - reservada;
      if (disponible < 0) {
        return fail(
          this.regla,
          `Disponible no puede ser negativo (física=${fisica}, reservada=${reservada})`,
          { productoId: e.productoId, almacenId: e.almacenId, disponible },
        );
      }
    }

    if (existencias.length === 0) {
      const rows = await ctx.tx.query(
        `SELECT producto_id, almacen_id, cantidad_fisica, cantidad_reservada
           FROM existencia
          WHERE cantidad_fisica - cantidad_reservada < 0`,
      );
      if (rows.rows.length > 0) {
        return fail(this.regla, 'Existen existencias con disponible negativo', { filas: rows.rows });
      }
    }
    return ok(this.regla);
  }
}

/** RV-01: Al confirmar venta, validar stock disponible Y crédito disponible. */
export class ConfirmarVentaStrategy implements ValidationStrategy {
  readonly regla = 'RV-01';
  readonly descripcion = 'Stock disponible y crédito disponible (saldo_pendiente + total <= limite_credito)';

  async validate(ctx: ValidationContext): Promise<ResultadoValidacion> {
    const clienteId = String(ctx.payload.clienteId ?? '');
    const total = Number(ctx.payload.total ?? 0);
    const lineas = (ctx.payload.lineas ?? []) as LineaDocumento[];
    const almacenId = ctx.payload.almacenId != null ? String(ctx.payload.almacenId) : null;

    if (!clienteId || total < 0) {
      return fail(this.regla, 'Cliente y total son obligatorios para confirmar la venta');
    }
    if (lineas.length === 0) {
      return fail(this.regla, 'La orden de venta debe tener al menos una línea');
    }

    const clienteRes = await ctx.tx.query(
      `SELECT limite_credito, saldo_pendiente, estado, razon_social
         FROM cliente WHERE id = $1`,
      [clienteId],
    );
    const cliente = clienteRes.rows[0] as {
      limite_credito: string;
      saldo_pendiente: string;
      estado: string;
      razon_social: string;
    } | undefined;
    if (!cliente) {
      return fail(this.regla, `Cliente '${clienteId}' no existe`);
    }
    if (cliente.estado !== 'ACTIVO') {
      return fail(this.regla, `Cliente '${cliente.razon_social}' está ${cliente.estado}`);
    }

    const limite = Number(cliente.limite_credito);
    const saldo = Number(cliente.saldo_pendiente);
    const disponibleCredito = limite - saldo;
    if (saldo + total > limite) {
      return fail(
        this.regla,
        `Crédito insuficiente: saldo_pendiente(${saldo}) + total(${total}) > limite_credito(${limite})`,
        { disponibleCredito, limite, saldo, total },
      );
    }

    for (const linea of lineas) {
      const stockRes = await ctx.tx.query(
        `SELECT COALESCE(SUM(cantidad_fisica - cantidad_reservada), 0) AS disponible
           FROM existencia
          WHERE producto_id = $1
            AND ($2::uuid IS NULL OR almacen_id = $2::uuid)`,
        [linea.productoId, almacenId],
      );
      const disponible = Number((stockRes.rows[0] as { disponible?: string } | undefined)?.disponible ?? 0);
      if (disponible < linea.cantidad) {
        return fail(
          this.regla,
          `Stock insuficiente para producto '${linea.productoId}': disponible=${disponible}, requerido=${linea.cantidad}`,
          { productoId: linea.productoId, disponible, requerido: linea.cantidad },
        );
      }
    }

    return ok(this.regla, { clienteId, total, disponibleCredito, lineas: lineas.length });
  }
}

/** RF-01: En asientos contables, SUM(debe) === SUM(haber) y período abierto. */
export class AsientoBalanceadoStrategy implements ValidationStrategy {
  readonly regla = 'RF-01';
  readonly descripcion = 'SUM(debe) === SUM(haber) y período contable abierto';

  async validate(ctx: ValidationContext): Promise<ResultadoValidacion> {
    const periodoId = String(ctx.payload.periodoId ?? '');
    const partidas = (ctx.payload.partidas ?? []) as Array<{ cuentaId: string; debe: number; haber: number }>;

    if (!periodoId) {
      return fail(this.regla, 'El período contable es obligatorio');
    }
    if (partidas.length === 0) {
      return fail(this.regla, 'El asiento debe tener al menos una partida');
    }

    const periodoRes = await ctx.tx.query(
      `SELECT estado, anio, mes FROM periodo_contable WHERE id = $1`,
      [periodoId],
    );
    const periodo = periodoRes.rows[0];
    if (!periodo) {
      return fail(this.regla, `Período contable '${periodoId}' no existe`);
    }
    if (periodo.estado !== 'ABIERTO') {
      return fail(this.regla, `El período contable ${periodo.anio}-${periodo.mes} está ${periodo.estado}, no ABIERTO`);
    }

    const totalDebe = partidas.reduce((acc, p) => acc + Number(p.debe), 0);
    const totalHaber = partidas.reduce((acc, p) => acc + Number(p.haber), 0);
    if (Math.abs(totalDebe - totalHaber) > 0.009) {
      return fail(this.regla, `Asiento desbalanceado: debe=${totalDebe} haber=${totalHaber}`, {
        totalDebe,
        totalHaber,
        diferencia: totalDebe - totalHaber,
      });
    }

    for (const p of partidas) {
      if (p.debe > 0 && p.haber > 0) {
        return fail(this.regla, 'Una partida no puede tener debe y haber simultáneamente');
      }
      if (p.debe < 0 || p.haber < 0) {
        return fail(this.regla, 'Los importes de partida no pueden ser negativos');
      }
    }

    return ok(this.regla, { totalDebe, totalHaber, partidas: partidas.length });
  }
}

/** RH-03: No duplicar empleado en la misma nómina. */
export class NominaSinDuplicadosStrategy implements ValidationStrategy {
  readonly regla = 'RH-03';
  readonly descripcion = 'No duplicar empleado en la misma nómina';

  async validate(ctx: ValidationContext): Promise<ResultadoValidacion> {
    const nominaId = String(ctx.payload.nominaId ?? '');
    const empleadoIds = (ctx.payload.empleadoIds ?? []) as string[];

    if (!nominaId) {
      return fail(this.regla, 'El id de nómina es obligatorio');
    }

    const vistos = new Set<string>();
    for (const id of empleadoIds) {
      if (vistos.has(id)) {
        return fail(this.regla, `Empleado '${id}' duplicado en la nómina`, { empleadoId: id });
      }
      vistos.add(id);
    }

    const res = await ctx.tx.query(
      `SELECT empleado_id FROM detalle_nomina WHERE nomina_id = $1`,
      [nominaId],
    );
    for (const row of res.rows as Array<{ empleado_id: string }>) {
      if (vistos.has(row.empleado_id)) {
        return fail(this.regla, `Empleado '${row.empleado_id}' ya está en la nómina`, {
          empleadoId: row.empleado_id,
        });
      }
    }

    return ok(this.regla, { nominaId, nuevos: empleadoIds.length });
  }
}

/** Contexto de estrategias con registry para ejecutar por código de regla. */
export class BusinessRuleEngine {
  private readonly strategies = new Map<string, ValidationStrategy>();

  register(...strategies: ValidationStrategy[]): this {
    for (const s of strategies) {
      this.strategies.set(s.regla, s);
    }
    return this;
  }

  get(regla: string): ValidationStrategy {
    const s = this.strategies.get(regla);
    if (!s) {
      throw new BusinessRuleError('UNKNOWN_RULE', `Regla '${regla}' no está registrada`);
    }
    return s;
  }

  async validate(regla: string, ctx: ValidationContext): Promise<ResultadoValidacion> {
    return ensureValid(await this.get(regla).validate(ctx));
  }

  async validateAll(ctx: ValidationContext, reglas: string[]): Promise<ResultadoValidacion[]> {
    const results: ResultadoValidacion[] = [];
    for (const r of reglas) {
      results.push(await this.validate(r, ctx));
    }
    return results;
  }
}

export const businessRules = new BusinessRuleEngine().register(
  new SkuUnicoStrategy(),
  new RecepcionNoExcedeSaldoStrategy(),
  new DisponibleNoNegativoStrategy(),
  new ConfirmarVentaStrategy(),
  new AsientoBalanceadoStrategy(),
  new NominaSinDuplicadosStrategy(),
);
