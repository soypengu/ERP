import { NavLink, useNavigate } from 'react-router-dom';
import {
  BookOpenCheck,
  Building2,
  Cpu,
  FileText,
  LayoutDashboard,
  LogOut,
  Package,
  Receipt,
  ScrollText,
  ShieldCheck,
  ShoppingCart,
  Users,
  Warehouse,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useAuth } from '../shared/AuthProvider';
import { NotificationCenter } from '../shared/NotificationCenter';
import { navPorRol, rolDe } from '../shared/roleConfig';
import type { Sede } from '../types/contracts';

const SEDES: Array<{ value: Sede; label: string }> = [
  { value: 'CENTRAL', label: 'Central' },
  { value: 'LOGISTICA', label: 'Logística' },
  { value: 'COMERCIAL', label: 'Comercial' },
];

const ICONOS_RUTA: Record<string, typeof LayoutDashboard> = {
  '/': LayoutDashboard,
  '/masters': Package,
  '/purchases': ShoppingCart,
  '/inventory': Warehouse,
  '/sales': Receipt,
  '/accounting': BookOpenCheck,
  '/hr': Users,
  '/security': ShieldCheck,
};

export function AppShell({ children }: { children: ReactNode }) {
  const { session, sede, setSede, logout, puedeVerModulo } = useAuth();
  const navigate = useNavigate();
  const rol = rolDe(session?.roles ?? []);
  const navVisible = navPorRol(rol).filter((item) => item.permiso === null || puedeVerModulo(item.permiso));

  return (
    <div className="min-h-screen flex bg-slate-100">
      {/* Sidebar */}
      <aside className="no-print w-64 shrink-0 bg-slate-900 text-slate-100 flex flex-col">
        <div className="flex items-center gap-3 px-5 py-5 border-b border-white/10">
          <div className="h-10 w-10 rounded-xl bg-brand-600 flex items-center justify-center">
            <Cpu className="h-6 w-6 text-white" />
          </div>
          <div>
            <p className="font-bold text-sm leading-tight">TechSupply</p>
            <p className="text-[11px] text-slate-400">ERP Solutions</p>
          </div>
        </div>

        {/* Selector de sede */}
        <div className="px-4 py-4 border-b border-white/10">
          <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
            Sede operativa
          </label>
          <div className="relative">
            <Building2 className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <select
              className="w-full rounded-lg bg-white/5 border border-white/10 pl-8 pr-2 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-brand-500"
              value={sede}
              onChange={(e) => setSede(e.target.value as Sede)}
            >
              {SEDES.map((s) => (
                <option key={s.value} value={s.value} className="text-slate-800">
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navVisible.map((item) => {
            const Icon = ICONOS_RUTA[item.to] ?? Package;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.fin === true}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-brand-600 text-white shadow'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="px-4 py-4 border-t border-white/10">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-full bg-brand-700 flex items-center justify-center text-sm font-semibold">
              {(session?.nombreCompleto ?? 'U').charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium truncate">{session?.nombreCompleto}</p>
              <p className="text-[11px] text-slate-400 truncate">
                {session?.roles.join(', ') || 'Sin roles'}
              </p>
            </div>
            <button
              type="button"
              className="p-2 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white"
              onClick={() => {
                logout();
                navigate('/login');
              }}
              title="Cerrar sesión"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6">
          <div>
            <h1 className="text-sm font-semibold text-slate-800">
              ERP TechSupply Solutions
            </h1>
            <p className="text-xs text-slate-400">
              Sede: {sede} · {new Date().toLocaleDateString('es-ES', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="badge bg-slate-100 text-slate-600">
              <FileText className="h-3 w-3 mr-1" />
              {session?.nombreAcceso}
            </span>
            <NotificationCenter />
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  );
}

