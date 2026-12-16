/** Contratos compartidos del ERP TechSupply Solutions — Fase 2. */

export type Sede = 'CENTRAL' | 'LOGISTICA' | 'COMERCIAL';

export interface UserSession {
  usuarioId: string;
  nombreAcceso: string;
  nombreCompleto: string;
  email: string;
  sede: Sede;
  roles: string[];
  permisos: string[];
  tokenJWT: string;
}

export interface ApiUserResponse {
  id: string;
  username: string;
  email: string;
  roles: string[];
  permissions: string[];
  nombre: string;
  modo: string;
}

export interface LoginResponse {
  token: string;
  user: ApiUserResponse;
}

/** Filtros dinámicos de AdvancedSearchTable. */
export type FiltroTipo = 'TEXTO' | 'SELECT' | 'RANGO_FECHA' | 'BOOLEANO';

export interface FiltroDefinicion {
  key: string;
  label: string;
  tipo: FiltroTipo;
  opciones?: Array<{ value: string; label: string }>;
}

export type OrdenDireccion = 'asc' | 'desc';

/** Definición declarativa de campos para GenericCrudView (Factory de inputs). */
export type CampoTipo =
  | 'TEXTO'
  | 'NUMERO'
  | 'MONEDA'
  | 'EMAIL'
  | 'SELECT'
  | 'CHECKBOX'
  | 'FECHA'
  | 'TEXTAREA';

export interface CrudFieldDefinition<T> {
  key: keyof T & string;
  label: string;
  tipo: CampoTipo;
  requerido?: boolean;
  readonly?: boolean;
  opciones?: Array<{ value: string | number | boolean; label: string }>;
  placeholder?: string;
  /** Reglas de ValidationEngine asociadas al campo. */
  reglas?: string[];
  /** Ancho en grid (1-12). */
  span?: number;
  /** Columnas a mostrar en la tabla. */
  mostrarEnTabla?: boolean;
  /** Formateador de celda en tabla. */
  formatear?: (valor: unknown, fila: T) => string | import('react').ReactNode;
}

export type SeveridadNotificacion = 'INFO' | 'ADVERTENCIA' | 'CRITICO' | 'EXITO';

export interface NotificacionItem {
  id: string;
  severidad: SeveridadNotificacion;
  titulo: string;
  mensaje: string;
  fecha: string;
  leida: boolean;
  modulo?: string;
}

export interface AuditEvent {
  id: string;
  entidad: string;
  entidadId: string | null;
  accion: string;
  usuarioId: string | null;
  username?: string | null;
  valoresAnteriores?: unknown;
  valoresNuevos?: unknown;
  fecha: string;
}

export interface ValidationResult {
  valido: boolean;
  errores: Record<string, string>;
}

export interface ValidationRule {
  regla: string;
  mensaje?: string;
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

export interface KpiItem {
  etiqueta: string;
  valor: string | number;
  icono?: string;
  tono?: 'brand' | 'emerald' | 'amber' | 'rose' | 'slate';
  detalle?: string;
}
