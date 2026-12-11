import React, { useState } from 'react';
import { ArrowRight, Crown, Lock, Mail, ShieldCheck, User, Users } from 'lucide-react';
import { usePokerApp } from '../context/PokerAppContext';
import { AVATAR_COLORS } from '../data/seedData';
import { CLUB_PRIVADO_MONTHLY_FEE_POINTS, CLUB_PRIVADO_MONTHLY_FEE_USD } from '../utils/authCrypto';
import { BrandMark } from './BrandMark';

export const AuthView: React.FC = () => {
  const { login, register, loginDemo, isAuthLoading, authError, clearAuthError } = usePokerApp();
  const [mode, setMode] = useState<'login' | 'register'>('login');

  const [username, setUsername] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [avatarColor, setAvatarColor] = useState(AVATAR_COLORS[0]);
  const [accountRole, setAccountRole] = useState<'usuario_comun' | 'club_privado'>('usuario_comun');
  const [payClubNowWithPoints, setPayClubNowWithPoints] = useState(true);

  const switchMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    clearAuthError();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'login') {
      await login(identifier, password);
    } else {
      await register(
        username,
        identifier,
        password,
        avatarColor,
        accountRole,
        accountRole === 'club_privado' ? payClubNowWithPoints : false
      );
    }
  };

  return (
    <div className="min-h-full w-full luxury-ambient-bg text-slate-100 flex flex-col justify-between px-4 py-3 sm:py-5 sm:px-6">
      {/* Sober Brand Header */}
      <header className="max-w-6xl w-full mx-auto flex items-center justify-between gap-2">
        <BrandMark size="sm" />
        <span className="text-[11px] sm:text-xs text-[#E2BD6C] font-medium tracking-wide">
          Circuito Competitivo · Temporada IV
        </span>
      </header>

      {/* Main Centered Luxury Experience */}
      <main className="max-w-5xl w-full mx-auto my-auto py-3 sm:py-6 grid grid-cols-1 sm:grid-cols-12 gap-4 sm:gap-6 lg:gap-12 items-center">
        {/* Left Minimalist Brand & Editorial Column */}
        <div className="sm:col-span-5 lg:col-span-6 space-y-2.5 sm:space-y-4">
          <div className="hidden lg:inline-block">
            <BrandMark size="lg" showWordmark={false} />
          </div>

          <div className="space-y-1.5 sm:space-y-3">
            <p className="text-[10px] sm:text-xs font-semibold text-[#E2BD6C] tracking-[0.14em] uppercase">
              Texas Hold’em · Omaha · Short Deck · Clubes Privados
            </p>
            <h1 className="font-display text-xl sm:text-2xl lg:text-5xl font-bold tracking-tight text-white leading-[1.12]">
              Una nueva forma de dominar la mesa 3D.
            </h1>
            <p className="text-xs sm:text-sm lg:text-base text-slate-400 leading-relaxed max-w-lg hidden sm:block">
              Compite en salas privadas, torneos eliminatorios y ligas clasificatorias en tiempo
              real, o crea mesas amistosas con 20,000 puntos gratuitos independientes de tu reserva real.
            </p>
          </div>

          <div className="pt-2 sm:pt-4 grid grid-cols-3 gap-2 sm:gap-4 max-w-md border-t border-white/10">
            <div>
              <p className="font-mono text-sm sm:text-lg font-bold text-[#E2BD6C] tabular-nums">
                15,000
              </p>
              <p className="text-[10px] sm:text-xs text-slate-400">Puntos reales</p>
            </div>
            <div>
              <p className="font-mono text-sm sm:text-lg font-bold text-emerald-400 tabular-nums">
                20,000
              </p>
              <p className="text-[10px] sm:text-xs text-slate-400">Pts amistosos</p>
            </div>
            <div>
              <p className="font-mono text-sm sm:text-lg font-bold text-white tabular-nums">
                3 Roles
              </p>
              <p className="text-[10px] sm:text-xs text-slate-400">Club y Jugador</p>
            </div>
          </div>
        </div>

        {/* Right Matte-Obsidian Auth Card */}
        <div className="sm:col-span-7 lg:col-span-6 w-full max-w-md mx-auto sm:ml-auto">
          <div className="rounded-2xl sm:rounded-3xl luxury-card border border-white/10 p-4 sm:p-6">
            <div className="mb-3 sm:mb-4 text-left">
              <h2 className="font-display text-base sm:text-xl font-bold text-white">
                {mode === 'login' ? 'Acceso al Club' : 'Registro de Cuenta'}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5">
                {mode === 'login'
                  ? 'Ingresa con tu usuario (ej. amijares, BunkerHub, Bunker Club) o correo.'
                  : 'Elige tu tipo de cuenta y recibe 15,000 pts reales + 20,000 pts amistosos.'}
              </p>
            </div>

            {/* Segmented Mode Switcher */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#08090C] border border-white/10 mb-3 sm:mb-4">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`py-1.5 sm:py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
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
                className={`py-1.5 sm:py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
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
                className="mb-3 rounded-xl bg-rose-950/50 border border-rose-500/35 px-3 py-2 text-xs text-rose-200"
              >
                {authError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-2.5 sm:space-y-3">
              {mode === 'register' && (
                <>
                  {/* Account Role Selector */}
                  <div>
                    <span className="block text-[11px] sm:text-xs font-medium text-slate-300 mb-1.5">
                      Tipo de cuenta
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setAccountRole('usuario_comun')}
                        className={`text-left rounded-xl p-2.5 border transition-all cursor-pointer ${
                          accountRole === 'usuario_comun'
                            ? 'bg-emerald-500/12 border-emerald-400/60 text-white'
                            : 'bg-[#08090C] border-white/10 text-slate-400 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold">
                          <Users className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span>Jugador Común</span>
                        </div>
                        <p className="text-[10px] text-slate-400 mt-1 leading-snug">
                          Mesas amistosas 20k, participa en torneos/ligas y ve streams.
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setAccountRole('club_privado')}
                        className={`text-left rounded-xl p-2.5 border transition-all cursor-pointer ${
                          accountRole === 'club_privado'
                            ? 'bg-[#E2BD6C]/12 border-[#E2BD6C]/70 text-white'
                            : 'bg-[#08090C] border-white/10 text-slate-400 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 text-xs font-bold">
                          <Crown className="w-3.5 h-3.5 text-[#E2BD6C] shrink-0" />
                          <span>Club Privado</span>
                        </div>
                        <p className="text-[10px] text-slate-400 mt-1 leading-snug">
                          Crea clubes, torneos, ligas y transmite. Cuota: {CLUB_PRIVADO_MONTHLY_FEE_POINTS.toLocaleString('es-ES')} pts o ${CLUB_PRIVADO_MONTHLY_FEE_USD}/mes.
                        </p>
                      </button>
                    </div>
                  </div>

                  {accountRole === 'club_privado' && (
                    <label className="flex items-start gap-2 rounded-xl bg-[#E2BD6C]/8 border border-[#E2BD6C]/30 px-3 py-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={payClubNowWithPoints}
                        onChange={(e) => setPayClubNowWithPoints(e.target.checked)}
                        className="mt-0.5 accent-[#E2BD6C]"
                      />
                      <span className="text-[11px] text-slate-200 leading-snug">
                        Activar primer mes ahora con{' '}
                        <strong className="text-[#F3D68A]">
                          {CLUB_PRIVADO_MONTHLY_FEE_POINTS.toLocaleString('es-ES')} pts reales
                        </strong>{' '}
                        (descontados de los 15,000 iniciales). Si lo desmarcas, podrás pagar luego con puntos o dinero real (${CLUB_PRIVADO_MONTHLY_FEE_USD} USD/mes).
                      </span>
                    </label>
                  )}

                  <div>
                    <label
                      htmlFor="auth-username"
                      className="block text-[11px] sm:text-xs font-medium text-slate-300 mb-1"
                    >
                      Nombre de jugador o club
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="auth-username"
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder={accountRole === 'club_privado' ? 'Ej. Poker House VIP' : 'Ej. Carlos Mendoza'}
                        className="w-full rounded-xl bg-[#08090C] border border-white/10 focus:border-[#E2BD6C] focus:outline-none pl-9 pr-3 py-2 text-xs sm:text-sm text-white placeholder:text-slate-600"
                      />
                    </div>
                  </div>
                </>
              )}

              <div className={mode === 'register' ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5' : 'space-y-2.5 sm:space-y-3.5'}>
                <div>
                  <label
                    htmlFor="auth-identifier"
                    className="block text-[11px] sm:text-xs font-medium text-slate-300 mb-1"
                  >
                    {mode === 'login' ? 'Usuario o Correo electrónico' : 'Correo electrónico'}
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-identifier"
                      type={mode === 'login' ? 'text' : 'email'}
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder={mode === 'login' ? 'usuario o correo@club.io' : 'jugador@club.io'}
                      className="w-full rounded-xl bg-[#08090C] border border-white/10 focus:border-[#E2BD6C] focus:outline-none pl-9 pr-3 py-2 text-xs sm:text-sm text-white placeholder:text-slate-600"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="block text-[11px] sm:text-xs font-medium text-slate-300 mb-1"
                  >
                    Contraseña
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-password"
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Mínimo 6 caracteres"
                      className="w-full rounded-xl bg-[#08090C] border border-white/10 focus:border-[#E2BD6C] focus:outline-none pl-9 pr-3 py-2 text-xs sm:text-sm text-white placeholder:text-slate-600"
                    />
                  </div>
                </div>
              </div>

              {mode === 'register' && (
                <div>
                  <span className="block text-[11px] sm:text-xs font-medium text-slate-300 mb-1.5">
                    Distintivo de perfil
                  </span>
                  <div className="flex items-center gap-2">
                    {AVATAR_COLORS.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setAvatarColor(color)}
                        aria-label={`Color ${color}`}
                        className={`w-6 h-6 sm:w-7 sm:h-7 rounded-full transition-transform cursor-pointer ${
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
                className="w-full py-2.5 sm:py-3 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold shadow-lg shadow-rose-950/50 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>
                  {isAuthLoading
                    ? 'Verificando...'
                    : mode === 'login'
                      ? 'Entrar a la Arena'
                      : 'Crear Cuenta y Jugar'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="mt-3 sm:mt-4 pt-3 sm:pt-4 border-t border-white/10">
              <button
                type="button"
                disabled={isAuthLoading}
                onClick={loginDemo}
                className="w-full py-2 px-4 rounded-xl bg-[#161922] hover:bg-[#1E222E] border border-[#E2BD6C]/25 text-slate-100 text-xs sm:text-sm font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-[#E2BD6C]" />
                <span>Acceso Demo Jugador (Alex Mercer)</span>
              </button>
            </div>
          </div>
        </div>
      </main>

      <footer className="max-w-6xl w-full mx-auto hidden sm:flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
        <span>Bunker Poker Hub · Puntos reales y mesas amistosas separadas</span>
        <span>Clasificación en tiempo real · Control de roles</span>
      </footer>
    </div>
  );
};
