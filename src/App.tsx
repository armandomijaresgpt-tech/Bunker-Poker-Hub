import React from 'react';
import { Award, CalendarClock, Clock, LayoutGrid, LogOut, Maximize2, Minimize2, Radio, Spade, User, Users, Volume2, VolumeX } from 'lucide-react';
import { AuthView } from './components/AuthView';
import { BrandMark } from './components/BrandMark';
import { ClockDirectorView } from './components/ClockDirectorView';
import { FriendsSocialModal } from './components/FriendsSocialModal';
import { GameTooltip } from './components/GameTooltip';
import { LeaderboardView } from './components/LeaderboardView';
import { LiveStreamModal } from './components/LiveStreamModal';
import { LobbyView } from './components/LobbyView';
import { NotificationCenter } from './components/NotificationCenter';
import { PokerTable3D } from './components/PokerTable3D';
import { ProfileView } from './components/ProfileView';
import { SpinGoWheelModal } from './components/SpinGoWheelModal';
import { PokerAppProvider, usePokerApp } from './context/PokerAppContext';
import { AppView } from './types/poker';
import { DEFAULT_FRIENDLY_POINTS, ROLE_LABELS } from './utils/authCrypto';
import { useMobileLandscapeState } from './utils/mobileOrientation';

const NAV_ITEMS: { id: AppView; label: string; shortLabel: string; tip: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'table', label: 'Mesa 3D', shortLabel: 'Mesa', tip: 'Arena principal de juego 3D entre jugadores con Árbitro y apuestas en vivo.', icon: Spade },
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
    unreadSocialCount,
    openFriendsModal,
    liveStreams,
    openLiveStreamHub,
    logout,
    isMuted,
    toggleMute,
    supabaseReady,
  } = usePokerApp();

  const activeLiveStreams = React.useMemo(
    () => liveStreams.filter((s) => s.isLive),
    [liveStreams]
  );

  const {
    isMobileDevice,
    isCssRotatedLandscape,
    isCompactLandscape,
    isFullscreen,
    requestLandscapeFullscreen,
  } = useMobileLandscapeState();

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

  const isTableView = activeView === 'table';

  const shellClass = isCssRotatedLandscape
    ? 'mobile-landscape-shell-rotated luxury-ambient-bg text-slate-100 flex flex-col'
    : `mobile-landscape-shell-native ${
        isTableView ? 'h-dvh overflow-hidden' : 'min-h-dvh'
      } w-full luxury-ambient-bg text-slate-100 flex flex-col`;

  if (!currentUser) {
    return (
      <div
        className={
          isCssRotatedLandscape
            ? 'mobile-landscape-shell-rotated luxury-ambient-bg text-slate-100 overflow-y-auto'
            : 'mobile-landscape-shell-native min-h-dvh w-full luxury-ambient-bg text-slate-100 overflow-y-auto'
        }
      >
        <AuthView />
        <NotificationCenter />
      </div>
    );
  }

  const handleNavClick = (view: AppView) => {
    if (view === 'profile') {
      setInspectedPlayerId(null);
    }
    setActiveView(view);
  };

  return (
    <div className={shellClass}>
      {/* Top Bar: ultra-compact single row on landscape phones */}
      <header
        className={`sticky top-0 z-40 w-full bg-[#0A0B0F]/95 border-b border-white/10 shrink-0 flex items-center justify-between ${
          isCompactLandscape
            ? 'px-2.5 h-9 gap-2'
            : 'px-3 sm:px-5 h-12 gap-4 sm:gap-6'
        }`}
      >
        <button
          type="button"
          onClick={() => handleNavClick('table')}
          className="whitespace-nowrap shrink-0 cursor-pointer"
        >
          <BrandMark size="sm" showWordmark={!isCompactLandscape} />
        </button>

        <nav
          className={
            isCompactLandscape
              ? 'flex items-center gap-1.5 sm:gap-3 text-[11px] font-semibold overflow-x-auto no-scrollbar'
              : 'hidden md:flex items-center gap-5 text-sm font-medium'
          }
        >
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            const Icon = item.icon;
            return (
              <GameTooltip key={item.id} title={item.label} content={item.tip} side="bottom">
                <button
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center ${
                    isCompactLandscape
                      ? `px-2 py-1 rounded-lg gap-1 border ${
                          active
                            ? 'bg-white/[0.08] text-white border-[#E2BD6C]/60'
                            : 'text-slate-400 hover:text-white border-transparent'
                        }`
                      : `py-1.5 gap-1.5 border-b-2 ${
                          active
                            ? 'text-white border-[#E2BD6C]'
                            : 'text-slate-400 hover:text-white border-transparent'
                        }`
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#E2BD6C]' : 'text-slate-500'}`} />
                  <span>{isCompactLandscape ? item.shortLabel : item.label}</span>
                </button>
              </GameTooltip>
            );
          })}
        </nav>

        <div className={`flex items-center shrink-0 ${isCompactLandscape ? 'gap-1' : 'gap-2 sm:gap-2.5'}`}>
          <GameTooltip
            title="Estudio de Streams en Vivo"
            content="Explora streams públicos o con contraseña y gestiona tus partidas en directo."
            side="bottom"
          >
            <button
              type="button"
              onClick={() =>
                openLiveStreamHub(activeLiveStreams.length > 0 ? 'market' : 'my_games')
              }
              className={`flex items-center gap-1 rounded-xl border font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                activeLiveStreams.length > 0
                  ? 'bg-rose-600 hover:bg-rose-500 border-rose-400/70 text-white shadow-[0_0_12px_rgba(225,29,72,0.4)]'
                  : 'bg-[#13161E] hover:bg-[#1B1F2A] border-rose-500/35 text-rose-300 hover:text-white'
              } ${isCompactLandscape ? 'px-1.5 py-1 text-[10px]' : 'px-2.5 py-1 text-[11px]'}`}
            >
              <Radio className={`w-3 h-3 ${activeLiveStreams.length > 0 ? 'animate-pulse' : ''}`} />
              <span className="hidden sm:inline">
                {activeLiveStreams.length > 0 ? 'En Vivo' : 'Streams'}
              </span>
              {activeLiveStreams.length > 0 && (
                <span className="font-mono">({activeLiveStreams.length})</span>
              )}
            </button>
          </GameTooltip>

          <GameTooltip
            title="Amigos, Mensajes e Invitaciones"
            content="Agrega jugadores, envía mensajes privados e invita amigos a mesas o torneos."
            side="bottom"
          >
            <button
              type="button"
              onClick={() => openFriendsModal('friends')}
              className={`relative flex items-center gap-1.5 rounded-xl bg-[#13161E] hover:bg-[#1B1F2A] border border-white/10 text-slate-200 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isCompactLandscape ? 'px-2 py-1 text-[10px]' : 'px-2.5 py-1.5 text-xs font-semibold'
              }`}
            >
              <Users className={isCompactLandscape ? 'w-3.5 h-3.5 text-[#E2BD6C]' : 'w-3.5 h-3.5 text-[#E2BD6C]'} />
              <span className="hidden sm:inline">Amigos</span>
              {unreadSocialCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px] font-bold font-mono leading-tight">
                  {unreadSocialCount}
                </span>
              )}
            </button>
          </GameTooltip>

          {nextScheduledTour && (
            <GameTooltip
              title={`Sit & Go Programado: ${nextScheduledTour.name}`}
              content="Tienes alerta o reserva activa. Pulsa para entrar directamente a la mesa del torneo."
              side="bottom"
            >
              <button
                type="button"
                onClick={() => joinTournament(nextScheduledTour.id)}
                className={`hidden sm:flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-mono font-bold tabular-nums cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  nextTourSecLeft <= 30
                    ? 'bg-rose-600/25 border-rose-400/70 text-rose-200 animate-pulse'
                    : 'bg-[#13161E] hover:bg-[#1B1F2A] border-[#E2BD6C]/45 text-[#F3D68A]'
                }`}
              >
                <CalendarClock className="w-3 h-3" />
                <span>
                  {String(Math.floor(nextTourSecLeft / 60)).padStart(2, '0')}:
                  {String(nextTourSecLeft % 60).padStart(2, '0')}
                </span>
              </button>
            </GameTooltip>
          )}

          {isMobileDevice && (
            <GameTooltip
              title={isFullscreen ? 'Pantalla Completa Activa' : 'Pantalla Completa Horizontal'}
              content="Bloquea la orientación horizontal nativa de tu teléfono a pantalla completa."
              side="bottom"
            >
              <button
                type="button"
                onClick={() => {
                  if (isFullscreen && document.exitFullscreen) {
                    void document.exitFullscreen().catch(() => {});
                  } else {
                    void requestLandscapeFullscreen();
                  }
                }}
                aria-label="Modo pantalla completa horizontal"
                className={`${
                  isCompactLandscape ? 'p-1.5 rounded-lg' : 'p-2 rounded-xl'
                } bg-[#13161E] hover:bg-[#1B1F2A] border border-[#E2BD6C]/35 text-[#F3D68A] transition-colors cursor-pointer`}
              >
                {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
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
              className={`${
                isCompactLandscape ? 'p-1.5 rounded-lg' : 'p-2 rounded-xl'
              } bg-[#13161E] hover:bg-[#1B1F2A] border border-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer`}
            >
              {isMuted ? (
                <VolumeX className={isCompactLandscape ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
              ) : (
                <Volume2 className={isCompactLandscape ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
              )}
            </button>
          </GameTooltip>

          <GameTooltip
            title={`Rol: ${ROLE_LABELS[currentUser.role]}`}
            content={`Puntos Reales: ${currentUser.pointsBalance.toLocaleString('es-ES')} pts · Puntos Amistosos: ${(currentUser.friendlyPoints ?? DEFAULT_FRIENDLY_POINTS).toLocaleString('es-ES')} pts (se restablecen al salir de mesas amistosas).`}
            hint={supabaseReady ? 'Sincronizado con Supabase Realtime' : 'Modo local activo'}
            side="bottom"
          >
            <button
              type="button"
              onClick={() => handleNavClick('profile')}
              className={`flex items-center rounded-xl bg-[#13161E] hover:bg-[#1B1F2A] border border-[#E2BD6C]/25 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isCompactLandscape ? 'gap-1.5 px-2 py-1' : 'gap-2 px-2.5 sm:px-3 py-1.5'
              }`}
            >
              <span
                className={`${
                  isCompactLandscape ? 'w-4 h-4 text-[9px]' : 'w-5 h-5 text-[10px]'
                } rounded-full font-bold text-white flex items-center justify-center ring-1 ring-white/20`}
                style={{ backgroundColor: currentUser.avatarColor }}
              >
                {currentUser.avatarInitials}
              </span>
              {!isCompactLandscape && (
                <span
                  className={`hidden xl:inline-flex px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${
                    currentUser.role === 'admin'
                      ? 'bg-rose-500/20 text-rose-300 border border-rose-500/35'
                      : currentUser.role === 'club_privado'
                        ? 'bg-[#E2BD6C]/15 text-[#F3D68A] border border-[#E2BD6C]/35'
                        : 'bg-white/5 text-slate-300 border border-white/10'
                  }`}
                >
                  {ROLE_LABELS[currentUser.role]}
                </span>
              )}
              <span className="font-mono text-[11px] sm:text-xs font-bold text-[#E2BD6C] tabular-nums">
                {currentUser.pointsBalance.toLocaleString('es-ES')} <span className="hidden lg:inline text-[10px] text-amber-200/70 font-normal">real</span>
              </span>
              <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-md bg-emerald-500/12 border border-emerald-500/30 font-mono text-[10px] font-semibold text-emerald-300 tabular-nums">
                {(currentUser.friendlyPoints ?? DEFAULT_FRIENDLY_POINTS).toLocaleString('es-ES')} amist.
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
              className={`${
                isCompactLandscape ? 'p-1.5 rounded-lg' : 'p-2 rounded-xl'
              } bg-[#13161E] hover:bg-rose-950/60 border border-white/10 hover:border-rose-500/40 text-slate-300 hover:text-rose-200 transition-colors cursor-pointer`}
            >
              <LogOut className={isCompactLandscape ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
            </button>
          </GameTooltip>
        </div>
      </header>

      <main
        className={`flex-1 w-full flex flex-col ${
          isTableView
            ? isCompactLandscape
              ? 'min-h-0 px-1.5 pt-1 pb-1 overflow-hidden'
              : 'min-h-0 px-2 sm:px-3 pt-1.5 pb-15 md:pb-2.5 overflow-hidden'
            : isCssRotatedLandscape
              ? 'min-h-0 overflow-y-auto px-3 py-3'
              : isCompactLandscape
                ? 'px-3 py-3'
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

      {/* Bottom mobile bar only on narrow desktop/tablet non-landscape viewports */}
      {!isCompactLandscape && (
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
      )}

      <SpinGoWheelModal
        open={Boolean(spinGoPending)}
        entryPoints={spinGoPending?.table.entryPoints ?? 1000}
        targetMultiplier={spinGoPending?.multiplier ?? 5}
        onComplete={confirmSpinGoModal}
        onClose={closeSpinGoModal}
      />

      <FriendsSocialModal />
      <LiveStreamModal />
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
