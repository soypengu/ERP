import { useState, type FormEvent } from 'react';
import { Cpu, Eye, EyeOff, KeyRound, Loader2, Lock, ShieldCheck, User } from 'lucide-react';
import { useAuth } from './AuthProvider';

/**
 * Login corporativo TechSupply Solutions — ERP.
 * Formulario limpio: usuario, contraseña y acceso seguro.
 */
export function LoginScreen({ onLogged }: { onLogged?: () => void }) {
  const { login, cargando } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [verPass, setVerPass] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await login(username.trim(), password);
      onLogged?.();
    } catch {
      setError('Usuario o contraseña incorrectos.');
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-brand-900 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Marca */}
        <div className="text-center mb-8">
          <div className="mx-auto h-16 w-16 rounded-2xl bg-brand-600 flex items-center justify-center shadow-xl shadow-brand-900/40">
            <Cpu className="h-9 w-9 text-white" />
          </div>
          <h1 className="mt-5 text-3xl font-bold tracking-tight text-white">TechSupply Solutions</h1>
          <p className="mt-2 text-sm text-indigo-200">Sistema ERP · Gestión Integral</p>
        </div>

        {/* Formulario */}
        <div className="card p-8 shadow-2xl">
          <h2 className="text-xl font-semibold text-slate-800">Iniciar sesión</h2>
          <p className="text-sm text-slate-500 mt-1 mb-6">
            Ingrese sus credenciales corporativas para acceder al sistema.
          </p>

          <form onSubmit={submit} className="space-y-5" noValidate>
            <div>
              <label htmlFor="login-username" className="label">
                Usuario
              </label>
              <div className="relative">
                <User className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  id="login-username"
                  className="input pl-9"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="su.usuario"
                  required
                  disabled={cargando}
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="label">
                Contraseña
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  id="login-password"
                  className="input pl-9 pr-10"
                  type={verPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  required
                  disabled={cargando}
                />
                <button
                  type="button"
                  className="absolute right-2 top-2 p-1 text-slate-400 hover:text-slate-600"
                  onClick={() => setVerPass((v) => !v)}
                  aria-label={verPass ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  tabIndex={-1}
                >
                  {verPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2.5 text-sm text-rose-700"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              className="btn-primary w-full justify-center"
              disabled={cargando || !username.trim() || !password}
            >
              {cargando ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
              {cargando ? 'Ingresando…' : 'Ingresar'}
            </button>
          </form>
        </div>

        {/* Pie */}
        <p className="mt-6 text-center text-xs text-indigo-200/70 flex items-center justify-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5" />
          Acceso seguro · TechSupply Solutions ERP
        </p>
      </div>
    </div>
  );
}
