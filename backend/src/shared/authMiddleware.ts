import type { NextFunction, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from './env';
import { ForbiddenError, UnauthorizedError } from './errors';
import type { AuthUser, JwtPayload } from './types';

/**
 * Matriz RBAC canónica — recursos y subrecursos.
 * Cada rol ve/opera ÚNICAMENTE lo que le corresponde (frontend + API).
 *
 * Códigos de permiso:
 *   MASTERS_READ | MASTERS_PRODUCT_WRITE | MASTERS_SUPPLIER_WRITE | MASTERS_CUSTOMER_WRITE
 *   PURCHASES_READ | PURCHASES_REQUISITION_WRITE | PURCHASES_ORDER_WRITE
 *                   | PURCHASES_RECEIPT_WRITE | PURCHASES_RETURN_WRITE
 *   INVENTORY_READ | INVENTORY_MOVEMENT_WRITE | INVENTORY_COUNT_WRITE
 *   SALES_READ | SALES_QUOTE_WRITE | SALES_ORDER_WRITE | SALES_DISPATCH_WRITE
 *              | SALES_INVOICE_WRITE | SALES_PAYMENT_WRITE
 *   ACCOUNTING_READ | ACCOUNTING_WRITE
 *   HR_READ | HR_WRITE
 *   REPORTS_READ | AUDIT_READ
 */
export const ROLE_PERMISSION_MATRIX: Record<string, string[]> = {
  ADMIN: [
    'MASTERS_READ', 'MASTERS_PRODUCT_WRITE', 'MASTERS_SUPPLIER_WRITE', 'MASTERS_CUSTOMER_WRITE',
    'PURCHASES_READ', 'PURCHASES_REQUISITION_WRITE', 'PURCHASES_ORDER_WRITE', 'PURCHASES_RECEIPT_WRITE', 'PURCHASES_RETURN_WRITE',
    'INVENTORY_READ', 'INVENTORY_MOVEMENT_WRITE', 'INVENTORY_COUNT_WRITE',
    'SALES_READ', 'SALES_QUOTE_WRITE', 'SALES_ORDER_WRITE', 'SALES_DISPATCH_WRITE', 'SALES_INVOICE_WRITE', 'SALES_PAYMENT_WRITE',
    'ACCOUNTING_READ', 'ACCOUNTING_WRITE',
    'HR_READ', 'HR_WRITE',
    'REPORTS_READ', 'AUDIT_READ',
  ],
  // COMPRAS (Carlos Ramírez): Dashboard + Catálogo/Proveedores + Compras (sin recepciones) + Stock consulta
  COMPRAS: [
    'MASTERS_READ', 'MASTERS_SUPPLIER_WRITE',
    'PURCHASES_READ', 'PURCHASES_REQUISITION_WRITE', 'PURCHASES_ORDER_WRITE', 'PURCHASES_RETURN_WRITE',
    'INVENTORY_READ',
    'REPORTS_READ',
  ],
  // ALMACEN (María Fernández): Dashboard + Inventario total + Recepciones compra + Despachos venta
  ALMACEN: [
    'INVENTORY_READ', 'INVENTORY_MOVEMENT_WRITE', 'INVENTORY_COUNT_WRITE',
    'PURCHASES_READ', 'PURCHASES_RECEIPT_WRITE',
    'SALES_READ', 'SALES_DISPATCH_WRITE',
    'REPORTS_READ',
  ],
  // VENTAS (Jorge Martínez): Dashboard + Clientes/Productos + Ventas (sin despachos) + Stock consulta
  VENTAS: [
    'MASTERS_READ', 'MASTERS_CUSTOMER_WRITE',
    'SALES_READ', 'SALES_QUOTE_WRITE', 'SALES_ORDER_WRITE', 'SALES_INVOICE_WRITE', 'SALES_PAYMENT_WRITE',
    'INVENTORY_READ',
    'REPORTS_READ',
  ],
  // CONTADOR (Ana López): Dashboard + Contabilidad total + Compras consulta + Facturación/cobranza consulta
  CONTADOR: [
    'ACCOUNTING_READ', 'ACCOUNTING_WRITE',
    'PURCHASES_READ',
    'SALES_READ',
    'REPORTS_READ',
  ],
  // RRHH (Diego Herrera): Dashboard + Recursos Humanos total
  RRHH: [
    'HR_READ', 'HR_WRITE',
    'REPORTS_READ',
  ],
};

/** Permisos de escritura "heredados" que equivalen a un subrecurso (compatibilidad). */
const WRITE_ALIASES: Record<string, string[]> = {
  MASTERS_WRITE: ['MASTERS_PRODUCT_WRITE', 'MASTERS_SUPPLIER_WRITE', 'MASTERS_CUSTOMER_WRITE'],
  PURCHASES_WRITE: [
    'PURCHASES_REQUISITION_WRITE',
    'PURCHASES_ORDER_WRITE',
    'PURCHASES_RECEIPT_WRITE',
    'PURCHASES_RETURN_WRITE',
  ],
  INVENTORY_WRITE: ['INVENTORY_MOVEMENT_WRITE', 'INVENTORY_COUNT_WRITE'],
  SALES_WRITE: [
    'SALES_QUOTE_WRITE',
    'SALES_ORDER_WRITE',
    'SALES_DISPATCH_WRITE',
    'SALES_INVOICE_WRITE',
    'SALES_PAYMENT_WRITE',
  ],
};

export function permissionsForRoles(roles: string[]): string[] {
  const set = new Set<string>();
  for (const role of roles) {
    for (const p of ROLE_PERMISSION_MATRIX[role] ?? []) set.add(p);
  }
  return Array.from(set);
}

/** true si `perms` incluye `codigo` o alguno de sus alias de escritura. */
export function hasPermission(perms: string[], codigo: string): boolean {
  if (perms.includes(codigo)) return true;
  // Si piden un WRITE genérico, basta con un subrecurso
  const alias = WRITE_ALIASES[codigo];
  if (alias && alias.some((a) => perms.includes(a))) return true;
  // Si piden un subrecurso y el usuario tiene el WRITE genérico
  for (const [generic, subs] of Object.entries(WRITE_ALIASES)) {
    if (subs.includes(codigo) && perms.includes(generic)) return true;
  }
  return false;
}

/** Usuarios de demo cuando PostgreSQL no está levantado. */
export const DEMO_USERS: Array<{
  id: string;
  username: string;
  email: string;
  password: string;
  roles: string[];
  permissions: string[];
  empleadoId: string;
  nombre: string;
}> = [
  {
    id: '70000000-0000-4000-8000-000000000001',
    username: 'admin',
    email: 'admin@techsupply.com',
    password: 'admin123',
    roles: ['ADMIN'],
    permissions: permissionsForRoles(['ADMIN']),
    empleadoId: '30000000-0000-4000-8000-000000000001',
    nombre: 'Laura Gómez',
  },
  {
    id: '70000000-0000-4000-8000-000000000002',
    username: 'compras',
    email: 'compras@techsupply.com',
    password: 'compras123',
    roles: ['COMPRAS'],
    permissions: permissionsForRoles(['COMPRAS']),
    empleadoId: '30000000-0000-4000-8000-000000000002',
    nombre: 'Carlos Ramírez',
  },
  {
    id: '70000000-0000-4000-8000-000000000003',
    username: 'almacen',
    email: 'almacen@techsupply.com',
    password: 'almacen123',
    roles: ['ALMACEN'],
    permissions: permissionsForRoles(['ALMACEN']),
    empleadoId: '30000000-0000-4000-8000-000000000003',
    nombre: 'María Fernández',
  },
  {
    id: '70000000-0000-4000-8000-000000000004',
    username: 'ventas',
    email: 'ventas@techsupply.com',
    password: 'ventas123',
    roles: ['VENTAS'],
    permissions: permissionsForRoles(['VENTAS']),
    empleadoId: '30000000-0000-4000-8000-000000000004',
    nombre: 'Jorge Martínez',
  },
  {
    id: '70000000-0000-4000-8000-000000000005',
    username: 'contador',
    email: 'contador@techsupply.com',
    password: 'contador123',
    roles: ['CONTADOR'],
    permissions: permissionsForRoles(['CONTADOR']),
    empleadoId: '30000000-0000-4000-8000-000000000005',
    nombre: 'Ana López',
  },
  {
    id: '70000000-0000-4000-8000-000000000006',
    username: 'rrhh',
    email: 'rrhh@techsupply.com',
    password: 'rrhh123',
    roles: ['RRHH'],
    permissions: permissionsForRoles(['RRHH']),
    empleadoId: '30000000-0000-4000-8000-000000000006',
    nombre: 'Diego Herrera',
  },
];

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

export function verifyToken(token: string): JwtPayload {
  try {
    return jwt.verify(token, env.jwtSecret) as JwtPayload;
  } catch {
    throw new UnauthorizedError('Token inválido o expirado');
  }
}

export function hashPassword(plain: string): string {
  return bcrypt.hashSync(plain, 10);
}

export function comparePassword(plain: string, hash: string): boolean {
  return bcrypt.compareSync(plain, hash);
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

function extractBearer(req: Request): string {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    throw new UnauthorizedError('Token no proporcionado');
  }
  return header.slice(7);
}

/** Middleware JWT: autentica el request. */
export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  try {
    const payload = verifyToken(extractBearer(req));
    req.user = {
      ...payload,
      nombre: payload.username,
    };
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Middleware RBAC: exige al menos uno de los permisos indicados.
 * ADMIN (rol) tiene acceso total. Soporta alias de escritura genérica/subrecurso.
 */
export function authorize(...required: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      if (!req.user) {
        throw new UnauthorizedError();
      }
      const roles = req.user.roles ?? [];
      if (roles.includes('ADMIN')) {
        next();
        return;
      }
      const permissions = req.user.permissions ?? [];
      const ok = required.length === 0 || required.some((p) => hasPermission(permissions, p));
      if (!ok) {
        throw new ForbiddenError('No tiene permisos para esta operación');
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}
