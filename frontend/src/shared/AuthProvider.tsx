import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api, endpoints, setToken } from '../services/api';
import type { LoginResponse, Sede, UserSession } from '../types/contracts';

/**
 * AuthProvider — contexto de autenticación con UserSession y RBAC.
 * Contrato: usuarioId, nombreAcceso, sede, roles, permisos, tokenJWT + tienePermiso(recurso, accion).
 */

const SEDE_STORAGE_KEY = 'erp_sede';

export interface AuthContextValue {
  session: UserSession | null;
  sede: Sede;
  setSede: (s: Sede) => void;
  login: (username: string, password: string) => Promise<UserSession>;
  logout: () => void;
  tienePermiso: (recurso: string, accion?: string) => boolean;
  /** true si el rol activo puede ver el módulo (permiso de lectura). */
  puedeVerModulo: (permisoModulo: string) => boolean;
  cargando: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapSede(): Sede {
  const raw = localStorage.getItem(SEDE_STORAGE_KEY);
  if (raw === 'CENTRAL' || raw === 'LOGISTICA' || raw === 'COMERCIAL') return raw;
  return 'CENTRAL';
}

function toSession(data: LoginResponse): UserSession {
  return {
    usuarioId: data.user.id,
    nombreAcceso: data.user.username,
    nombreCompleto: data.user.nombre || data.user.username,
    email: data.user.email,
    sede: mapSede(),
    roles: [...(data.user.roles ?? [])],
    permisos: [...(data.user.permissions ?? [])],
    tokenJWT: data.token,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<UserSession | null>(() => {
    const token = localStorage.getItem('erp_token');
    const cached = localStorage.getItem('erp_session');
    if (token && cached) {
      try {
        const parsed = JSON.parse(cached) as UserSession;
        return { ...parsed, tokenJWT: token, sede: mapSede() };
      } catch {
        return null;
      }
    }
    return null;
  });
  const [sede, setSedeState] = useState<Sede>(mapSede);
  const [cargando, setCargando] = useState(false);

  const setSede = useCallback((s: Sede) => {
    localStorage.setItem(SEDE_STORAGE_KEY, s);
    setSedeState(s);
    setSession((prev) => (prev ? { ...prev, sede: s } : prev));
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    setCargando(true);
    try {
      const data = await api.post<LoginResponse>(endpoints.auth.login, { username, password });
      setToken(data.token);
      const mapped = toSession(data);
      localStorage.setItem('erp_session', JSON.stringify(mapped));
      setSession(mapped);
      return mapped;
    } finally {
      setCargando(false);
    }
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    localStorage.removeItem('erp_session');
    setSession(null);
  }, []);

  /**
   * RBAC unificado — códigos canónicos del backend
   * (MASTERS_READ, PURCHASES_ORDER_WRITE, …). ADMIN tiene acceso total.
   * Soporta alias de escritura genérica ↔ subrecurso.
   */
  const tienePermiso = useCallback(
    (recurso: string, accion?: string) => {
      if (!session) return false;
      if (session.roles.includes('ADMIN')) return true;

      const perms = session.permisos;
      const upper = recurso.toUpperCase();

      // 1) Código crudo ya canónico (p. ej. 'PURCHASES_ORDER_WRITE' o 'REPORTS_READ')
      if (upper.includes('_')) {
        if (perms.includes(upper)) return true;
        // Alias: WRITE genérico ↔ subrecursos
        const aliasGenerico: Record<string, string[]> = {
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
        const subs = aliasGenerico[upper];
        if (subs && subs.some((s) => perms.includes(s))) return true;
        for (const [generic, list] of Object.entries(aliasGenerico)) {
          if (list.includes(upper) && perms.includes(generic)) return true;
        }
      }

      // 2) Solo el módulo (sin acción) → cualquiera de READ/WRITE/subrecursos
      if (!accion) {
        if (perms.includes(`${upper}_READ`) || perms.includes(`${upper}_WRITE`)) return true;
        if (perms.some((p) => p.startsWith(`${upper}_`) && p.endsWith('_WRITE'))) return true;
      }

      // 3) Par recurso+accion → código canónico
      const codigo = `${recurso.toUpperCase()}_${(accion ?? 'READ').toUpperCase()}`;
      if (perms.includes(codigo)) return true;

      // 4) Alias de módulo → código de permiso del backend
      const mapa: Record<string, string> = {
        'masters:read': 'MASTERS_READ',
        'masters:write': 'MASTERS_WRITE',
        'products:read': 'MASTERS_READ',
        'products:write': 'MASTERS_PRODUCT_WRITE',
        'suppliers:write': 'MASTERS_SUPPLIER_WRITE',
        'customers:write': 'MASTERS_CUSTOMER_WRITE',
        'purchases:read': 'PURCHASES_READ',
        'purchases:write': 'PURCHASES_WRITE',
        'inventory:read': 'INVENTORY_READ',
        'inventory:write': 'INVENTORY_WRITE',
        'sales:read': 'SALES_READ',
        'sales:write': 'SALES_WRITE',
        'accounting:read': 'ACCOUNTING_READ',
        'accounting:write': 'ACCOUNTING_WRITE',
        'hr:read': 'HR_READ',
        'hr:write': 'HR_WRITE',
        'reports:read': 'REPORTS_READ',
        'audit:read': 'AUDIT_READ',
        'security:read': 'AUDIT_READ',
      };
      const mapped = mapa[`${recurso.toLowerCase()}:${(accion ?? 'read').toLowerCase()}`];
      if (!mapped) return false;
      return perms.includes(mapped) || perms.some((p) => p.startsWith(`${mapped.split('_')[0]}_`) && p.endsWith('WRITE'));
    },
    [session],
  );

  /** Indica si el usuario puede ver un módulo del sidebar. */
  const puedeVerModulo = useCallback(
    (permisoModulo: string) => {
      if (!session) return false;
      if (session.roles.includes('ADMIN')) return true;
      return session.permisos.includes(permisoModulo);
    },
    [session],
  );

  const value = useMemo<AuthContextValue>(
    () => ({ session, sede, setSede, login, logout, tienePermiso, puedeVerModulo, cargando }),
    [session, sede, setSede, login, logout, tienePermiso, puedeVerModulo, cargando],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  return ctx;
}
