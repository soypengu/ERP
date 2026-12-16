import type { QueryResultRow } from 'pg';

export interface JwtPayload {
  sub: string;
  username: string;
  email: string;
  roles: string[];
  permissions: string[];
  empleadoId?: string | null;
}

export interface AuthUser extends JwtPayload {
  nombre: string;
}

/** Resultado de query compatible con `pg` (rowCount normalizado a number). */
export interface QueryRowsResult<T = Record<string, unknown>> {
  rows: T[];
  rowCount: number;
}

/**
 * Capa de acceso a datos usada por repositorios.
 * Acepta tanto el pool/cliente de pg como mocks de demo o transacciones.
 */
export interface Queryable {
  query(text: string, params?: unknown[]): Promise<QueryRowsResult>;
}

export interface Pagination {
  page: number;
  limit: number;
}

export interface Paginated<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

export interface CatalogoItem {
  id: string;
  codigo: string;
  nombre: string;
  [key: string]: unknown;
}

export interface ProductoDto {
  id: string;
  sku: string;
  codigoBarras: string;
  nombre: string;
  categoriaId: string | null;
  unidadMedida: string;
  precioVenta: number;
  costoEstandar: number;
  impuestoPct: number;
  estado: string;
}

export interface ExistenciaDto {
  id: string;
  productoId: string;
  almacenId: string;
  cantidadFisica: number;
  cantidadReservada: number;
  disponible: number;
  stockMinimo: number;
  stockMaximo: number;
  ubicacion: string | null;
}

export interface LineaDocumento {
  productoId: string;
  cantidad: number;
  precioUnitario: number;
  descuentoPct?: number;
  impuestoPct?: number;
}

export interface ResultadoValidacion {
  valido: boolean;
  regla: string;
  mensaje?: string;
  detalles?: Record<string, unknown>;
}

export interface AbcItem {
  productoId: string;
  sku: string;
  nombre: string;
  valor: number;
  participacion: number;
  acumulado: number;
  clase: 'A' | 'B' | 'C';
}

export type CanalNotificacion = 'IN_APP' | 'EMAIL' | 'SMS';
export type EstadoNotificacion = 'PENDIENTE' | 'ENVIANDO' | 'ENVIADO' | 'FALLIDO' | 'DESCARTADO';
