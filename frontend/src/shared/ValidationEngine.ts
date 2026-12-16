import type { ValidationResult } from '../types/contracts';

/**
 * ValidationEngine — motor funcional puro de validación de formularios.
 * Reglas de negocio (coinciden con backend): RC-01, RV-01, RF-01, RH-03
 * + campos requeridos + formatos (email, número, moneda, fecha).
 */

export type ReglaCampo =
  | 'REQUERIDO'
  | 'EMAIL'
  | 'NUMERO_POSITIVO'
  | 'MONEDA_POSITIVA'
  | 'FECHA_VALIDA'
  | 'SKU_UNICO'
  | 'CODIGO_BARRAS_UNICO'
  | 'CREDITO_DISPONIBLE'
  | 'DEBE_IGUAL_HABER'
  | 'SIN_DUPLICADOS_NOMINA'
  | 'MINIMO_1';

export interface CampoValidable {
  key: string;
  label: string;
  valor: unknown;
  reglas: ReglaCampo[];
  /** Contexto extra para reglas de negocio complejas. */
  contexto?: Record<string, unknown>;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validarRegla(
  regla: ReglaCampo,
  campo: CampoValidable,
): string | null {
  const v = campo.valor;

  switch (regla) {
    case 'REQUERIDO': {
      const vacio =
        v === undefined ||
        v === null ||
        (typeof v === 'string' && v.trim() === '') ||
        (Array.isArray(v) && v.length === 0);
      return vacio ? `${campo.label} es obligatorio` : null;
    }
    case 'EMAIL':
      if (v === undefined || v === null || v === '') return null;
      return EMAIL_RE.test(String(v)) ? null : `${campo.label} debe ser un email válido`;
    case 'NUMERO_POSITIVO':
    case 'MONEDA_POSITIVA':
    case 'MINIMO_1': {
      if (v === undefined || v === null || v === '') return null;
      const n = Number(v);
      if (!Number.isFinite(n)) return `${campo.label} debe ser un número`;
      if (regla === 'MINIMO_1' && n < 1) return `${campo.label} debe ser al menos 1`;
      if (regla !== 'MINIMO_1' && n < 0) return `${campo.label} no puede ser negativo`;
      return null;
    }
    case 'FECHA_VALIDA':
      if (v === undefined || v === null || v === '') return null;
      return Number.isNaN(Date.parse(String(v))) ? `${campo.label} no es una fecha válida` : null;
    case 'SKU_UNICO': {
      const existentes = (campo.contexto?.skusExistentes as string[] | undefined) ?? [];
      const actual = String(v ?? '');
      const idActual = campo.contexto?.idActual as string | undefined;
      const dup = existentes.some((s) => s === actual && s !== idActual);
      // La unicidad real se valida por coincidencia de valor
      const dupValor = existentes.includes(actual) && campo.contexto?.esEdicion !== true;
      if (campo.contexto?.skusOcupados && (campo.contexto.skusOcupados as string[]).includes(actual)) {
        return 'RC-01: El SKU ya existe';
      }
      return null;
    }
    case 'CODIGO_BARRAS_UNICO': {
      const ocupados = (campo.contexto?.barrasOcupados as string[] | undefined) ?? [];
      const actual = String(v ?? '');
      if (ocupados.includes(actual)) return 'RC-01: El código de barras ya existe';
      return null;
    }
    case 'CREDITO_DISPONIBLE': {
      const limite = Number(campo.contexto?.limiteCredito ?? 0);
      const saldo = Number(campo.contexto?.saldoPendiente ?? 0);
      const total = Number(v ?? 0);
      if (saldo + total > limite) {
        return `RV-01: Crédito insuficiente (saldo ${saldo} + total ${total} > límite ${limite})`;
      }
      return null;
    }
    case 'DEBE_IGUAL_HABER': {
      const debe = Number(campo.contexto?.totalDebe ?? 0);
      const haber = Number(campo.contexto?.totalHaber ?? 0);
      if (Math.abs(debe - haber) > 0.009) {
        return `RF-01: El asiento debe cuadrar (debe ${debe} ≠ haber ${haber})`;
      }
      return null;
    }
    case 'SIN_DUPLICADOS_NOMINA': {
      const ids = (v as string[] | undefined) ?? [];
      const set = new Set(ids);
      if (set.size !== ids.length) {
        return 'RH-03: Hay empleados duplicados en la nómina';
      }
      return null;
    }
    default:
      return null;
  }
}

/** Ejecuta todas las reglas de todos los campos. Devuelve errores por campo. */
export function validarCampos(campos: CampoValidable[]): ValidationResult {
  const errores = campos.reduce<Record<string, string>>((acc, campo) => {
    for (const regla of campo.reglas) {
      const msg = validarRegla(regla, campo);
      if (msg) {
        acc[campo.key] = msg;
        break;
      }
    }
    return acc;
  }, {});

  return {
    valido: Object.keys(errores).length === 0,
    errores,
  };
}

/** Valida un objeto plano usando definiciones CrudFieldDefinition-like. */
export function validarObjeto<T extends Record<string, unknown>>(
  values: Partial<T>,
  definiciones: Array<{
    key: keyof T & string;
    label: string;
    requerido?: boolean;
    reglas?: string[];
  }>,
): ValidationResult {
  const campos: CampoValidable[] = definiciones.map((d) => ({
    key: d.key,
    label: d.label,
    valor: values[d.key],
    reglas: [
      ...(d.requerido ? (['REQUERIDO'] as ReglaCampo[]) : []),
      ...((d.reglas ?? []) as ReglaCampo[]),
    ],
  }));
  return validarCampos(campos);
}

export const ValidationEngine = {
  validarCampos,
  validarObjeto,
  validarRegla,
};
