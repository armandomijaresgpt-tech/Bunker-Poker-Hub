import React, { useState } from 'react';
import { ArrowRight, Lock, Mail, ShieldCheck, User } from 'lucide-react';
import { usePokerApp } from '../context/PokerAppContext';
import { AVATAR_COLORS } from '../data/seedData';
import { BrandMark } from './BrandMark';

export const AuthView: React.FC = () => {
  const { login, register, loginDemo, isAuthLoading, authError, clearAuthError } = usePokerApp();
  const [mode, setMode] = useState<'login' | 'register'>('login');

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [avatarColor, setAvatarColor] = useState(AVATAR_COLORS[0]);

  const switchMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    clearAuthError();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'login') {
      await login(email, password);
    } else {
      await register(username, email, password, avatarColor);
    }
  };

  return (
    <div className="min-h-screen w-full luxury-ambient-bg text-slate-100 flex flex-col justify-between px-4 py-7 sm:px-8">
      {/* Sober Brand Header */}
      <header className="max-w-6xl w-full mx-auto flex items-center justify-between">
        <BrandMark size="sm" />
        <span className="text-xs text-[#E2BD6C] font-medium tracking-wide">
          Circuito Competitivo · Temporada IV
        </span>
      </header>

      {/* Main Centered Luxury Experience */}
      <main className="max-w-5xl w-full mx-auto my-auto py-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        {/* Left Minimalist Brand & Editorial Column */}
        <div className="lg:col-span-6 space-y-6">
          <div className="inline-block">
            <BrandMark size="lg" showWordmark={false} />
          </div>

          <div className="space-y-3">
            <p className="text-xs font-semibold text-[#E2BD6C] tracking-[0.14em] uppercase">
              Texas Hold’em · Omaha · Short Deck · Ligas
            </p>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white leading-[1.1]">
              Una nueva forma de dominar la mesa 3D.
            </h1>
            <p className="text-sm sm:text-base text-slate-400 leading-relaxed max-w-lg">
              Compite en salas privadas, torneos eliminatorios y ligas clasificatorias en tiempo
              real. Acumula puntos en cada bote bajo la supervisión de nuestro Árbitro 3D.
            </p>
          </div>

          <div className="pt-4 grid grid-cols-3 gap-4 max-w-md border-t border-white/10">
            <div>
              <p className="font-mono text-lg sm:text-xl font-bold text-[#E2BD6C] tabular-nums">
                15,000
              </p>
              <p className="text-xs text-slate-400">Puntos de inicio</p>
            </div>
            <div>
              <p className="font-mono text-lg sm:text-xl font-bold text-white tabular-nums">
                4 Modos
              </p>
              <p className="text-xs text-slate-400">Arena 3D WebGL</p>
            </div>
            <div>
              <p className="font-mono text-lg sm:text-xl font-bold text-emerald-400 tabular-nums">
                VPIP / PFR
              </p>
              <p className="text-xs text-slate-400">Métricas en vivo</p>
            </div>
          </div>
        </div>

        {/* Right Matte-Obsidian Auth Card */}
        <div className="lg:col-span-6 w-full max-w-md mx-auto lg:ml-auto">
          <div className="rounded-3xl luxury-card border border-white/10 p-6 sm:p-8">
            <div className="mb-5 text-center sm:text-left">
              <h2 className="font-display text-xl font-bold text-white">
                {mode === 'login' ? 'Acceso al Club' : 'Registro de Jugador'}
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                {mode === 'login'
                  ? 'Ingresa con tu perfil competitivo para retomar tu mesa.'
                  : 'Crea tu cuenta y recibe 15,000 puntos iniciales.'}
              </p>
            </div>

            {/* Segmented Mode Switcher */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#08090C] border border-white/10 mb-6">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-[#1D212B] text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Iniciar Sesión
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  mode === 'register'
                    ? 'bg-[#1D212B] text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Crear Cuenta
              </button>
            </div>

            {authError && (
              <div
                role="alert"
                className="mb-4 rounded-xl bg-rose-950/50 border border-rose-500/35 px-3.5 py-2.5 text-xs text-rose-200"
              >
                {authError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label
                    htmlFor="auth-username"
                    className="block text-xs font-medium text-slate-300 mb-1.5"
                  >
                    Nombre de jugador
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-username"
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Ej. Carlos Mendoza"
                      className="w-full rounded-xl bg-[#08090C] border border-white/10 focus:border-[#E2BD6C] focus:outline-none pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-slate-600"
                    />
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Correo electrónico
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="jugador@club.io"
                    className="w-full rounded-xl bg-[#08090C] border border-white/10 focus:border-[#E2BD6C] focus:outline-none pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-slate-600"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Contraseña
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="w-full rounded-xl bg-[#08090C] border border-white/10 focus:border-[#E2BD6C] focus:outline-none pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-slate-600"
                  />
                </div>
              </div>

              {mode === 'register' && (
                <div>
                  <span className="block text-xs font-medium text-slate-300 mb-2">
                    Distintivo de perfil
                  </span>
                  <div className="flex items-center gap-2">
                    {AVATAR_COLORS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setAvatarColor(color)}
                        aria-label={`Color ${color}`}
                        className={`w-7 h-7 rounded-full transition-transform cursor-pointer ${
                          avatarColor === color
                            ? 'ring-2 ring-[#E2BD6C] scale-110'
                            : 'opacity-70 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={isAuthLoading}
                className="w-full py-3 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white text-sm font-semibold shadow-lg shadow-rose-950/50 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>
                  {isAuthLoading
                    ? 'Verificando...'
                    : mode === 'login'
                      ? 'Entrar a la Arena'
                      : 'Crear Perfil y Jugar'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="mt-5 pt-5 border-t border-white/10">
              <button
                type="button"
                disabled={isAuthLoading}
                onClick={loginDemo}
                className="w-full py-2.5 px-4 rounded-xl bg-[#161922] hover:bg-[#1E222E] border border-[#E2BD6C]/25 text-slate-100 text-xs sm:text-sm font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-[#E2BD6C]" />
                <span>Acceso Instantáneo Pro (Alex Mercer)</span>
              </button>
            </div>
          </div>
        </div>
      </main>

      <footer className="max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>Bunker Poker Hub · Simulación competitiva por puntos</span>
        <span>Clasificación en tiempo real · Juego estratégico</span>
      </footer>
    </div>
  );
};
