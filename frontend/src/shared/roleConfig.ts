import type { Sede } from '../types/contracts';

/**
 * Matriz de UI por rol — sidebar, pestañas y acciones.
 * Debe coincidir con ROLE_PERMISSION_MATRIX del backend.
 */

export type RolUsuario = 'ADMIN' | 'COMPRAS' | 'ALMACEN' | 'VENTAS' | 'CONTADOR' | 'RRHH';

export function rolDe(roles: string[]): RolUsuario {
  if (roles.includes('ADMIN')) return 'ADMIN';
  const r = roles[0];
  if (r === 'COMPRAS' || r === 'ALMACEN' || r === 'VENTAS' || r === 'CONTADOR' || r === 'RRHH') return r;
  return 'ADMIN';
}

export interface NavItem {
  to: string;
  label: string;
  /** Permiso de lectura del backend, o null si siempre visible (Dashboard). */
  permiso: string | null;
  fin?: boolean;
}

/** Sidebar por rol — solo los módulos que le corresponden. */
export function navPorRol(rol: RolUsuario): NavItem[] {
  const dashboard: NavItem = { to: '/', label: 'Dashboard', permiso: null, fin: true };

  const mapa: Record<RolUsuario, NavItem[]> = {
    ADMIN: [
      dashboard,
      { to: '/masters', label: 'Gestión Maestra', permiso: 'MASTERS_READ' },
      { to: '/purchases', label: 'Compras', permiso: 'PURCHASES_READ' },
      { to: '/inventory', label: 'Inventario', permiso: 'INVENTORY_READ' },
      { to: '/sales', label: 'Ventas', permiso: 'SALES_READ' },
      { to: '/accounting', label: 'Contabilidad', permiso: 'ACCOUNTING_READ' },
      { to: '/hr', label: 'Recursos Humanos', permiso: 'HR_READ' },
      { to: '/security', label: 'Seguridad y Auditoría', permiso: 'AUDIT_READ' },
    ],
    COMPRAS: [
      dashboard,
      { to: '/masters', label: 'Catálogo y Proveedores', permiso: 'MASTERS_READ' },
      { to: '/purchases', label: 'Compras', permiso: 'PURCHASES_READ' },
      { to: '/inventory', label: 'Consulta de Stock', permiso: 'INVENTORY_READ' },
    ],
    ALMACEN: [
      dashboard,
      { to: '/inventory', label: 'Inventario', permiso: 'INVENTORY_READ' },
      { to: '/purchases', label: 'Recepciones de Compra', permiso: 'PURCHASES_READ' },
      { to: '/sales', label: 'Despachos de Venta', permiso: 'SALES_READ' },
    ],
    VENTAS: [
      dashboard,
      { to: '/masters', label: 'Clientes y Productos', permiso: 'MASTERS_READ' },
      { to: '/sales', label: 'Ventas', permiso: 'SALES_READ' },
      { to: '/inventory', label: 'Disponibilidad de Stock', permiso: 'INVENTORY_READ' },
    ],
    CONTADOR: [
      dashboard,
      { to: '/accounting', label: 'Contabilidad', permiso: 'ACCOUNTING_READ' },
      { to: '/purchases', label: 'Cuentas por Pagar', permiso: 'PURCHASES_READ' },
      { to: '/sales', label: 'Facturación y Cobranza', permiso: 'SALES_READ' },
    ],
    RRHH: [
      dashboard,
      { to: '/hr', label: 'Recursos Humanos', permiso: 'HR_READ' },
    ],
  };

  return mapa[rol];
}

/** Pestañas visibles de Gestión Maestra por rol. */
export function mastersTabsPorRol(rol: RolUsuario): string[] {
  switch (rol) {
    case 'COMPRAS':
      return ['Productos', 'Proveedores'];
    case 'VENTAS':
      return ['Clientes', 'Productos'];
    case 'ADMIN':
      return ['Productos', 'Proveedores', 'Clientes', 'Almacenes'];
    default:
      return [];
  }
}

/** Pestañas visibles de Compras por rol. */
export function purchasesTabsPorRol(rol: RolUsuario): Array<'req' | 'oc' | 'rec' | 'dev'> {
  switch (rol) {
    case 'COMPRAS':
      return ['req', 'oc', 'rec', 'dev'];
    case 'ALMACEN':
      return ['rec'];
    case 'CONTADOR':
      return ['oc', 'rec'];
    case 'ADMIN':
      return ['req', 'oc', 'rec', 'dev'];
    default:
      return [];
  }
}

/** Pestañas visibles de Ventas por rol. */
export function salesTabsPorRol(rol: RolUsuario): Array<'cot' | 'ped' | 'des' | 'fac' | 'pag'> {
  switch (rol) {
    case 'VENTAS':
      return ['cot', 'ped', 'des', 'fac', 'pag'];
    case 'ALMACEN':
      return ['des'];
    case 'CONTADOR':
      return ['fac', 'pag'];
    case 'ADMIN':
      return ['cot', 'ped', 'des', 'fac', 'pag'];
    default:
      return [];
  }
}

/** Pestañas visibles de Inventario por rol. */
export function inventoryTabsPorRol(rol: RolUsuario): Array<'stock' | 'kardex' | 'ajuste' | 'conteo' | 'abc'> {
  switch (rol) {
    case 'COMPRAS':
      return ['stock', 'abc'];
    case 'VENTAS':
      return ['stock'];
    case 'ALMACEN':
      return ['stock', 'kardex', 'ajuste', 'conteo', 'abc'];
    case 'ADMIN':
      return ['stock', 'kardex', 'ajuste', 'conteo', 'abc'];
    default:
      return [];
  }
}

/** true si el rol puede escribir en la pestaña indicada del módulo. */
export function puedeEscribirTab(
  rol: RolUsuario,
  modulo: 'masters' | 'purchases' | 'inventory' | 'sales' | 'accounting' | 'hr',
  tab: string,
): boolean {
  if (rol === 'ADMIN') return true;

  const mapa: Record<string, Record<string, string[]>> = {
    COMPRAS: {
      masters: ['Proveedores'],
      purchases: ['req', 'oc', 'dev', 'Requisiciones', 'Órdenes', 'Devoluciones'],
      inventory: [],
      sales: [],
      accounting: [],
      hr: [],
    },
    ALMACEN: {
      masters: [],
      purchases: ['rec', 'Recepciones'],
      inventory: ['stock', 'kardex', 'ajuste', 'conteo', 'abc', 'Existencias', 'Kardex', 'Ajustes', 'Conteo', 'ABC'],
      sales: ['des', 'Despachos'],
      accounting: [],
      hr: [],
    },
    VENTAS: {
      masters: ['Clientes'],
      purchases: [],
      inventory: [],
      sales: ['cot', 'ped', 'fac', 'pag', 'Cotizaciones', 'Pedidos', 'Facturación', 'Pagos'],
      accounting: [],
      hr: [],
    },
    CONTADOR: {
      masters: [],
      purchases: [],
      inventory: [],
      sales: [],
      accounting: ['cuentas', 'periodos', 'asientos', 'mayor', 'fiscal'],
      hr: [],
    },
    RRHH: {
      masters: [],
      purchases: [],
      inventory: [],
      sales: [],
      accounting: [],
      hr: ['empleados', 'asistencia', 'vacaciones', 'nomina'],
    },
  };

  return mapa[rol]?.[modulo]?.includes(tab) ?? false;
}

/** Debe ocultarse la columna de costo estándar (solo la ve ADMIN / COMPRAS / ALMACEN). */
export function ocultarCosto(rol: RolUsuario): boolean {
  return rol === 'VENTAS';
}

export type { Sede };
