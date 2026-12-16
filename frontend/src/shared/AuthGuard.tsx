import { ShieldAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { useAuth } from './AuthProvider';

/**
 * AuthGuard — protege rutas/pantallas por sesión y permisos RBAC.
 */
export interface AuthGuardProps {
  children: ReactNode;
  /** Permiso requerido, p. ej. recurso='masters', accion='write'. */
  recurso?: string;
  accion?: string;
  /** Alternativa: código de permiso crudo del backend. */
  permiso?: string;
  /** Si true, exige sesión pero no permisos específicos. */
  soloAutenticado?: boolean;
}

export function AuthGuard({
  children,
  recurso,
  accion,
  permiso,
  soloAutenticado = false,
}: AuthGuardProps) {
  const { session, tienePermiso } = useAuth();

  if (!session) {
    return (
      <div className="card p-8 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-amber-500 mb-3" />
        <h2 className="text-lg font-semibold text-slate-800">Sesión requerida</h2>
        <p className="text-sm text-slate-500 mt-1">Inicie sesión para acceder a este módulo.</p>
      </div>
    );
  }

  if (!soloAutenticado && (recurso || permiso)) {
    const ok = permiso
      ? session.roles.includes('ADMIN') || session.permisos.includes(permiso)
      : tienePermiso(recurso!, accion ?? 'read');
    if (!ok) {
      return (
        <div className="card p-8 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-rose-500 mb-3" />
          <h2 className="text-lg font-semibold text-slate-800">Acceso restringido</h2>
          <p className="text-sm text-slate-500 mt-1">
            Su rol no tiene permisos para esta operación
            {recurso ? ` (${recurso}:${accion ?? 'read'})` : permiso ? ` (${permiso})` : ''}.
          </p>
        </div>
      );
    }
  }

  return <>{children}</>;
}
