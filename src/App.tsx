import React from 'react';
import { Award, CalendarClock, Clock, LayoutGrid, LogOut, Spade, User, Volume2, VolumeX } from 'lucide-react';
import { AuthView } from './components/AuthView';
import { BrandMark } from './components/BrandMark';
import { ClockDirectorView } from './components/ClockDirectorView';
import { GameTooltip } from './components/GameTooltip';
import { LeaderboardView } from './components/LeaderboardView';
import { LobbyView } from './components/LobbyView';
import { NotificationCenter } from './components/NotificationCenter';
import { PokerTable3D } from './components/PokerTable3D';
import { ProfileView } from './components/ProfileView';
import { SpinGoWheelModal } from './components/SpinGoWheelModal';
import { PokerAppProvider, usePokerApp } from './context/PokerAppContext';
import { AppView } from './types/poker';

const NAV_ITEMS: { id: AppView; label: string; shortLabel: string; tip: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'table', label: 'Mesa 3D', shortLabel: 'Mesa 3D', tip: 'Arena principal de juego 3D entre jugadores con Árbitro y apuestas en vivo.', icon: Spade },
  { id: 'lobby', label: 'Partidas y Torneos', shortLabel: 'Salas', tip: 'Salas entre usuarios, clubes privados, torneos programados y ligas.', icon: LayoutGrid },
  { id: 'clock', label: 'Reloj', shortLabel: 'Reloj', tip: 'Cronómetro de torneos, editor de ciegas, liga en vivo y calculadora de botes.', icon: Clock },
  { id: 'leaderboard', label: 'Clasificación', shortLabel: 'Ligas', tip: 'Rankings separados para ligas mensuales, torneos y partidas rápidas.', icon: Award },
  { id: 'profile', label: 'Mi Perfil', shortLabel: 'Perfil', tip: 'Estadísticas avanzadas, Reproductor de Manos, Diario y exportación JSON.', icon: User },
];

const PokerArenaShell: React.FC = () => {
  const {
    currentUser,
    activeView,
    setActiveView,
    setInspectedPlayerId,
    activeTable,
    gameState,
    startNewHand,
    spinGoPending,
    closeSpinGoModal,
    confirmSpinGoModal,
    tournaments,
    tournamentClockNow,
    joinTournament,
    logout,
    isMuted,
    toggleMute,
    supabaseReady,
  } = usePokerApp();

  const nextScheduledTour = React.useMemo(() => {
    const active = tournaments
      .filter(
        (t) =>
          t.isScheduled &&
          t.status === 'Abierto' &&
          !t.joinedByUser &&
          t.scheduledStartAt &&
          (t.preRegisteredByUser || t.reminderEnabled)
      )
      .sort((a, b) => (a.scheduledStartAt ?? 0) - (b.scheduledStartAt ?? 0));
    return active[0] ?? null;
  }, [tournaments]);

  const nextTourSecLeft = nextScheduledTour?.scheduledStartAt
    ? Math.max(0, Math.ceil((nextScheduledTour.scheduledStartAt - tournamentClockNow) / 1000))
    : 0;

  if (!currentUser) {
    return (
      <>
        <AuthView />
        <NotificationCenter />
      </>
    );
  }

  const handleNavClick = (view: AppView) => {
    if (view === 'profile') {
      setInspectedPlayerId(null);
    }
    setActiveView(view);
  };

  const isTableView = activeView === 'table';

  return (
    <div
      className={`${
        isTableView ? 'h-dvh overflow-hidden' : 'min-h-dvh'
      } w-full luxury-ambient-bg text-slate-100 flex flex-col`}
    >
      {/* Three-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 w-full bg-[#0A0B0F]/95 border-b border-white/10 px-3 sm:px-5 h-12 shrink-0 flex items-center justify-between gap-4 sm:gap-6">
        <button
          type="button"
          onClick={() => handleNavClick('table')}
          className="whitespace-nowrap shrink-0 cursor-pointer"
        >
          <BrandMark size="sm" />
        </button>

        <nav className="hidden md:flex items-center gap-5 text-sm font-medium">
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            const Icon = item.icon;
            return (
              <GameTooltip key={item.id} title={item.label} content={item.tip} side="bottom">
                <button
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 flex items-center gap-1.5 ${
                    active
                      ? 'text-white border-[#E2BD6C]'
                      : 'text-slate-400 hover:text-white border-transparent'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#E2BD6C]' : 'text-slate-500'}`} />
                  <span>{item.label}</span>
                </button>
              </GameTooltip>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {nextScheduledTour && (
            <GameTooltip
              title={`Sit & Go Programado: ${nextScheduledTour.name}`}
              content="Tienes alerta o reserva activa. Pulsa para entrar directamente a la mesa del torneo."
              side="bottom"
            >
              <button
                type="button"
                onClick={() => joinTournament(nextScheduledTour.id)}
                className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs font-mono font-bold tabular-nums cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  nextTourSecLeft <= 30
                    ? 'bg-rose-600/25 border-rose-400/70 text-rose-200 animate-pulse'
                    : 'bg-[#13161E] hover:bg-[#1B1F2A] border-[#E2BD6C]/45 text-[#F3D68A]'
                }`}
              >
                <CalendarClock className="w-3.5 h-3.5" />
                <span>
                  {String(Math.floor(nextTourSecLeft / 60)).padStart(2, '0')}:
                  {String(nextTourSecLeft % 60).padStart(2, '0')}
                </span>
              </button>
            </GameTooltip>
          )}

          <GameTooltip
            title={isMuted ? 'Activar Audio' : 'Silenciar Audio'}
            content="Activa o silencia los efectos de reparto, fichas, subidas y victoria."
            side="bottom"
          >
            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? 'Activar sonido' : 'Silenciar sonido'}
              className="p-2 rounded-xl bg-[#13161E] hover:bg-[#1B1F2A] border border-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </GameTooltip>

          <GameTooltip
            title="Tu Reserva de Puntos"
            content="Pulsa para abrir tu perfil, estadísticas Recharts y recarga de práctica."
            hint={supabaseReady ? 'Sincronizado con Supabase Realtime' : 'Modo local activo'}
            side="bottom"
          >
            <button
              type="button"
              onClick={() => handleNavClick('profile')}
              className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl bg-[#13161E] hover:bg-[#1B1F2A] border border-[#E2BD6C]/25 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span
                className="w-5 h-5 rounded-full text-[10px] font-bold text-white flex items-center justify-center ring-1 ring-white/20"
                style={{ backgroundColor: currentUser.avatarColor }}
              >
                {currentUser.avatarInitials}
              </span>
              <span className="font-mono text-xs font-bold text-[#E2BD6C] tabular-nums">
                {currentUser.pointsBalance.toLocaleString('es-ES')} pts
              </span>
            </button>
          </GameTooltip>

          <GameTooltip
            title="Cerrar Sesión"
            content="Salir de tu cuenta actual y volver a la pantalla de acceso."
            side="bottom"
            align="right"
          >
            <button
              type="button"
              onClick={logout}
              aria-label="Cerrar sesión"
              className="p-2 rounded-xl bg-[#13161E] hover:bg-rose-950/60 border border-white/10 hover:border-rose-500/40 text-slate-300 hover:text-rose-200 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </GameTooltip>
        </div>
      </header>

      <main
        className={`flex-1 w-full flex flex-col ${
          isTableView
            ? 'min-h-0 px-2 sm:px-3 pt-1.5 pb-15 md:pb-2.5 overflow-hidden'
            : 'px-3 sm:px-6 pt-4 pb-20 md:py-5'
        }`}
      >
        {isTableView && (
          <div className="poker-arena-grid max-w-[1600px] mx-auto w-full flex-1 min-h-0 flex flex-col overflow-hidden">
            <div className="poker-table-stage flex-1 min-w-0 min-h-0 h-full flex flex-col">
              <PokerTable3D
                tableName={activeTable.name}
                variant={activeTable.variant}
                potStructure={activeTable.potStructure}
                smallBlind={gameState.effectiveSmallBlind}
                bigBlind={gameState.effectiveBigBlind}
                pot={gameState.pot}
                potSlices={gameState.potSlices}
                phase={gameState.phase}
                handNumber={gameState.handNumber}
                communityCards={gameState.communityCards}
                seats={gameState.seats}
                dealerSeatIndex={gameState.dealerSeatIndex}
                activeSeatIndex={gameState.activeSeatIndex}
                winnerIds={gameState.winnerIds}
                winningHandName={gameState.winningHandName}
                refereeRuling={gameState.refereeRuling}
                turnSecondsLeft={gameState.turnSecondsLeft}
                onDealNewHand={startNewHand}
              />
            </div>
          </div>
        )}

        {activeView === 'lobby' && <LobbyView />}
        {activeView === 'clock' && <ClockDirectorView />}
        {activeView === 'leaderboard' && <LeaderboardView />}
        {activeView === 'profile' && <ProfileView />}
      </main>

      {/* Mobile Icon-Driven Bottom Navigation Bar */}
      <nav
        aria-label="Navegación móvil"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 h-14 bg-[#0B0D12]/98 border-t border-white/10 px-1.5 grid grid-cols-5 items-center"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeView === item.id;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`h-11 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'text-[#E2BD6C] bg-white/[0.05]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className={`w-4 h-4 ${active ? 'text-[#E2BD6C]' : 'text-slate-400'}`} />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      <SpinGoWheelModal
        open={Boolean(spinGoPending)}
        entryPoints={spinGoPending?.table.entryPoints ?? 1000}
        targetMultiplier={spinGoPending?.multiplier ?? 5}
        onComplete={confirmSpinGoModal}
        onClose={closeSpinGoModal}
      />

      <NotificationCenter />
    </div>
  );
};

export default function App() {
  return (
    <PokerAppProvider>
      <PokerArenaShell />
    </PokerAppProvider>
  );
}
