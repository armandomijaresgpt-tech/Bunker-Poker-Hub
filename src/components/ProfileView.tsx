import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  Coins,
  Crown,
  Download,
  History,
  RefreshCw,
  Settings2,
  Shield,
  Sparkles,
  Users,
} from 'lucide-react';
import { usePokerApp } from '../context/PokerAppContext';
import { AVATAR_COLORS } from '../data/seedData';
import { HandRecord, UserRole } from '../types/poker';
import {
  CLUB_PRIVADO_MONTHLY_FEE_POINTS,
  CLUB_PRIVADO_MONTHLY_FEE_USD,
  DEFAULT_FRIENDLY_POINTS,
  ROLE_LABELS,
  hasActiveClubPrivilege,
  isClubFeeExemptUser,
} from '../utils/authCrypto';
import { HandReplayerModal } from './HandReplayerModal';
import { OfflineJournal } from './OfflineJournal';
import { PlayerStats } from './PlayerStats';
import { RecentHandsSummary } from './RecentHandsSummary';

export const ProfileView: React.FC = () => {
  const {
    currentUser,
    allUsers,
    leaderboard,
    inspectedPlayerId,
    setInspectedPlayerId,
    updateProfile,
    rechargePracticePoints,
    resetFriendlyPoints,
    payClubMonthlyFee,
    adminUpdateUserAccount,
    pushNotification,
  } = usePokerApp();

  const inspectedEntry = useMemo(() => {
    if (!inspectedPlayerId) return null;
    return leaderboard.find((p) => p.id === inspectedPlayerId) ?? null;
  }, [inspectedPlayerId, leaderboard]);

  const isOwnProfile = !inspectedEntry || inspectedEntry.id === currentUser?.id;

  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(currentUser?.username ?? '');
  const [editColor, setEditColor] = useState(currentUser?.avatarColor ?? AVATAR_COLORS[0]);
  const [replayingHand, setReplayingHand] = useState<HandRecord | null>(null);
  const [usdRef, setUsdRef] = useState('');
  const [payingClubFee, setPayingClubFee] = useState(false);

  if (!currentUser) return null;

  const isExemptClub = isClubFeeExemptUser(currentUser);
  const hasActiveClub = hasActiveClubPrivilege(currentUser);

  const userXp = currentUser.xp ?? 420;
  const userLevel = Math.floor(userXp / 500) + 1;

  const handleExportAnalyticsJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      platform: 'Bunker Poker Hub Analytics API v1',
      currencyUnit: 'points_only',
      player: {
        id: currentUser.id,
        username: currentUser.username,
        tier: currentUser.tierName,
        level: userLevel,
        xp: userXp,
        pointsBalance: currentUser.pointsBalance,
        leaguePoints: currentUser.leaguePoints,
        quickPoints: currentUser.quickPoints,
        tournamentPoints: currentUser.tournamentPoints,
      },
      stats: currentUser.stats,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `bunker-poker-analytics-${currentUser.username.toLowerCase().replace(/\s+/g, '-')}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    pushNotification(
      'Analytics JSON exportado',
      'Historial y métricas descargadas para tu seguimiento avanzado.',
      'success'
    );
  };

  const profileData = isOwnProfile
    ? {
        name: currentUser.username,
        initials: currentUser.avatarInitials,
        color: currentUser.avatarColor,
        tier: currentUser.tierName,
        pointsBalance: currentUser.pointsBalance,
        leaguePoints: currentUser.leaguePoints,
        quickPoints: currentUser.quickPoints,
        tournamentPoints: currentUser.tournamentPoints,
        handsPlayed: currentUser.stats.handsPlayed,
        winRate:
          currentUser.stats.handsPlayed > 0
            ? Number(((currentUser.stats.handsWon / currentUser.stats.handsPlayed) * 100).toFixed(1))
            : 0,
        showdownWinRate:
          currentUser.stats.showdownsReached > 0
            ? Number(
                ((currentUser.stats.showdownsWon / currentUser.stats.showdownsReached) * 100).toFixed(1)
              )
            : 0,
        vpip:
          currentUser.stats.handsPlayed > 0
            ? Number(((currentUser.stats.vpipHands / currentUser.stats.handsPlayed) * 100).toFixed(1))
            : 0,
        pfr:
          currentUser.stats.handsPlayed > 0
            ? Number(((currentUser.stats.pfrHands / currentUser.stats.handsPlayed) * 100).toFixed(1))
            : 0,
        af:
          currentUser.stats.passiveActions > 0
            ? Number(
                (currentUser.stats.aggressiveActions / currentUser.stats.passiveActions).toFixed(2)
              )
            : currentUser.stats.aggressiveActions > 0
              ? 3.0
              : 1.0,
        currentWinStreak: currentUser.stats.currentWinStreak,
        bestWinStreak: currentUser.stats.bestWinStreak,
        biggestPotWon: currentUser.stats.biggestPotWon,
        bestHandName: currentUser.stats.bestHandName,
        tournamentsWon: currentUser.stats.tournamentsWon,
        pointsHistory: currentUser.stats.pointsHistory.map((p) => ({
          hand: p.hand,
          balance: p.balance,
        })),
        recentHands: currentUser.stats.recentHands,
        sessionHistory:
          currentUser.stats.sessionHistory && currentUser.stats.sessionHistory.length > 0
            ? currentUser.stats.sessionHistory
            : currentUser.stats.handsPlayed > 0
              ? [
                  {
                    id: 'sess-summary',
                    sessionLabel: 'Sesión 1',
                    dateLabel: 'Actual',
                    handsPlayed: currentUser.stats.handsPlayed,
                    handsWon: currentUser.stats.handsWon,
                    netPoints: currentUser.pointsBalance - 15000,
                    mode: 'mesa_libre' as const,
                  },
                ]
              : [],
      }
    : {
        name: inspectedEntry.username,
        initials: inspectedEntry.avatarInitials,
        color: inspectedEntry.avatarColor,
        tier: inspectedEntry.tierName,
        pointsBalance: inspectedEntry.pointsBalance,
        leaguePoints: inspectedEntry.leaguePoints,
        quickPoints: inspectedEntry.quickPoints,
        tournamentPoints: inspectedEntry.tournamentPoints,
        handsPlayed: inspectedEntry.handsPlayed,
        winRate: inspectedEntry.winRate,
        showdownWinRate: Number((inspectedEntry.winRate * 0.94).toFixed(1)),
        vpip: inspectedEntry.vpip,
        pfr: inspectedEntry.pfr,
        af: inspectedEntry.af,
        currentWinStreak: inspectedEntry.currentWinStreak,
        bestWinStreak: inspectedEntry.bestWinStreak,
        biggestPotWon: inspectedEntry.biggestPotWon,
        bestHandName: inspectedEntry.bestHandName,
        tournamentsWon: inspectedEntry.tournamentsWon,
        pointsHistory: inspectedEntry.pointsHistory,
        recentHands: [],
        sessionHistory: inspectedEntry.pointsHistory.slice(1).map((pt, idx, arr) => {
          const prevBal = idx === 0 ? inspectedEntry.pointsHistory[0]?.balance ?? 15000 : arr[idx - 1].balance;
          const prevHand = idx === 0 ? inspectedEntry.pointsHistory[0]?.hand ?? 0 : arr[idx - 1].hand;
          const handsDelta = Math.max(12, pt.hand - prevHand);
          const winsEst = Math.max(1, Math.round((handsDelta * inspectedEntry.winRate) / 100));
          return {
            id: `rival-sess-${idx}`,
            sessionLabel: `Sesión ${idx + 1}`,
            dateLabel: `S${idx + 1}`,
            handsPlayed: handsDelta,
            handsWon: Math.min(handsDelta, winsEst),
            netPoints: pt.balance - prevBal,
            mode: idx % 2 === 0 ? ('mesa_libre' as const) : ('torneo' as const),
          };
        }),
      };

  const rankPosition =
    leaderboard.findIndex((p) => p.id === (isOwnProfile ? currentUser.id : inspectedEntry?.id)) + 1;

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile(editName, editColor);
    setEditing(false);
  };

  return (
    <section className="max-w-[1280px] mx-auto w-full space-y-6">
      {!isOwnProfile && (
        <button
          type="button"
          onClick={() => setInspectedPlayerId(null)}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-300 hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Volver a mi perfil</span>
        </button>
      )}

      {/* Profile Header Banner */}
      <div className="rounded-2xl luxury-card border border-white/10 p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center text-xl font-bold text-white shadow-lg ring-2 ring-[#E2BD6C]/45 shrink-0"
            style={{ backgroundColor: profileData.color }}
          >
            {profileData.initials}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              {isOwnProfile && (
                <>
                  <span
                    className={`px-2 py-0.5 rounded-md border text-[11px] font-bold ${
                      currentUser.role === 'admin'
                        ? 'bg-rose-600/20 border-rose-400/50 text-rose-200'
                        : currentUser.role === 'club_privado'
                          ? 'bg-[#E2BD6C]/20 border-[#E2BD6C]/50 text-[#F3D68A]'
                          : 'bg-sky-500/15 border-sky-400/40 text-sky-300'
                    }`}
                  >
                    {ROLE_LABELS[currentUser.role]}
                  </span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span className="text-emerald-400 font-medium">División {profileData.tier}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-[#E2BD6C] font-semibold">Ranking #{rankPosition || 1}</span>
              {isOwnProfile && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-sky-300 inline-flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-[#E2BD6C]" />
                    Nivel {userLevel} ({userXp.toLocaleString('es-ES')} XP)
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="font-mono text-slate-300 tabular-nums">
                Pts Reales: {profileData.pointsBalance.toLocaleString('es-ES')} pts
              </span>
              {isOwnProfile && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-emerald-300 tabular-nums">
                    Pts Amistosos: {(currentUser.friendlyPoints ?? DEFAULT_FRIENDLY_POINTS).toLocaleString('es-ES')} pts
                  </span>
                </>
              )}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-0.5">
              {profileData.name}
            </h1>
            <p className="text-xs text-slate-400 mt-1 font-mono tabular-nums">
              Torneos: {profileData.tournamentPoints.toLocaleString('es-ES')} pts · Rápidas:{' '}
              {profileData.quickPoints.toLocaleString('es-ES')} pts · Global:{' '}
              {profileData.leaguePoints.toLocaleString('es-ES')} pts
            </p>
          </div>
        </div>

        {isOwnProfile && (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportAnalyticsJson}
              className="px-3.5 py-2.5 rounded-xl bg-[#12151E] hover:bg-[#1A1F2B] border border-white/15 text-xs sm:text-sm font-semibold text-slate-200 flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4 text-emerald-400" />
              <span>Exportar JSON</span>
            </button>
            <button
              type="button"
              onClick={rechargePracticePoints}
              className="px-4 py-2.5 rounded-xl bg-[#161922] hover:bg-[#1E222E] border border-[#E2BD6C]/30 text-xs sm:text-sm font-semibold text-[#F3D68A] flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Coins className="w-4 h-4 text-[#E2BD6C]" />
              <span>+10,000 pts práctica</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEditName(currentUser.username);
                setEditColor(currentUser.avatarColor);
                setEditing((v) => !v);
              }}
              className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Settings2 className="w-4 h-4" />
              <span>Editar Perfil</span>
            </button>
          </div>
        )}
      </div>

      {/* Separated Balances + Club Privado Membership Panel */}
      {isOwnProfile && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 rounded-2xl luxury-card border border-emerald-500/25 p-5 flex flex-col justify-between gap-3">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-emerald-400 font-semibold">
                Saldo Separado · Partidas Amistosas
              </p>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="font-mono text-2xl font-bold text-white tabular-nums">
                  {(currentUser.friendlyPoints ?? DEFAULT_FRIENDLY_POINTS).toLocaleString('es-ES')}
                </span>
                <span className="text-xs text-emerald-300">pts amistosos</span>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Independientes de tus puntos reales. Se usan exclusivamente en mesas amistosas y se restablecen automáticamente a 20,000 pts al salir.
              </p>
            </div>
            <button
              type="button"
              onClick={resetFriendlyPoints}
              className="self-start px-3.5 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-xs font-semibold text-emerald-200 flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Restablecer a 20,000 pts</span>
            </button>
          </div>

          <div className="lg:col-span-7 rounded-2xl luxury-card border border-white/10 p-5 flex flex-col justify-between gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Crown className="w-4 h-4 text-[#E2BD6C]" />
                <h2 className="font-display text-sm font-bold text-white">
                  Permisos de Cuenta: {ROLE_LABELS[currentUser.role]}
                </h2>
              </div>
              {currentUser.role === 'club_privado' && (
                <span
                  className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold border ${
                    isExemptClub
                      ? 'bg-[#E2BD6C]/20 border-[#E2BD6C]/50 text-[#F3D68A]'
                      : hasActiveClub
                        ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-300'
                        : 'bg-rose-500/20 border-rose-400/45 text-rose-200'
                  }`}
                >
                  {isExemptClub
                    ? 'Exento de Cuota'
                    : hasActiveClub
                      ? 'Membresía Activa'
                      : 'Pendiente de Cuota'}
                </span>
              )}
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              {currentUser.role === 'admin'
                ? 'Acceso administrativo total: gestión de cuentas, roles, torneos, ligas, clubes privados y transmisiones en vivo.'
                : currentUser.role === 'club_privado'
                  ? isExemptClub
                    ? 'Cuenta oficial Bunker Club exenta de cuota mensual. Puede crear clubes, torneos, ligas y emitir streams.'
                    : hasActiveClub
                      ? `Privilegios de Club Privado activos hasta ${currentUser.clubSubscriptionPaidUntil?.slice(0, 10) ?? 'próximo ciclo'}.`
                      : `Para crear clubes, torneos, ligas y transmitir en vivo debes cubrir la cuota mensual de ${CLUB_PRIVADO_MONTHLY_FEE_POINTS.toLocaleString('es-ES')} pts reales o $${CLUB_PRIVADO_MONTHLY_FEE_USD} USD/mes.`
                  : 'Jugador Común: puedes unirte a torneos y ligas que cumplas, crear mesas amistosas entre amigos (20,000 pts) y ver cualquier streaming en vivo.'}
            </p>

            {currentUser.role === 'club_privado' && !isExemptClub && !hasActiveClub && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  disabled={payingClubFee}
                  onClick={async () => {
                    setPayingClubFee(true);
                    await payClubMonthlyFee('points');
                    setPayingClubFee(false);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#E2BD6C] hover:bg-[#F3D68A] text-slate-950 text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  Pagar {CLUB_PRIVADO_MONTHLY_FEE_POINTS.toLocaleString('es-ES')} pts reales
                </button>
                <input
                  type="text"
                  value={usdRef}
                  onChange={(e) => setUsdRef(e.target.value)}
                  placeholder="Referencia USD..."
                  className="w-32 rounded-xl bg-[#08090C] border border-white/15 px-2.5 py-2 text-xs text-white"
                />
                <button
                  type="button"
                  disabled={payingClubFee}
                  onClick={async () => {
                    setPayingClubFee(true);
                    await payClubMonthlyFee('real_money', usdRef);
                    setPayingClubFee(false);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  Pagar ${CLUB_PRIVADO_MONTHLY_FEE_USD} USD/mes
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Inline Edit Panel */}
      {isOwnProfile && editing && (
        <form
          onSubmit={handleSaveEdit}
          className="rounded-2xl luxury-card border border-[#E2BD6C]/35 p-5 flex flex-col sm:flex-row sm:items-end gap-4"
        >
          <div className="flex-1">
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Nombre público de jugador
            </label>
            <input
              type="text"
              required
              minLength={3}
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3.5 py-2 text-sm text-white focus:border-[#E2BD6C] focus:outline-none"
            />
          </div>
          <div>
            <span className="block text-xs font-medium text-slate-300 mb-2">Color de insignia</span>
            <div className="flex items-center gap-2">
              {AVATAR_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setEditColor(c)}
                  className={`w-7 h-7 rounded-full cursor-pointer ${
                    editColor === c ? 'ring-2 ring-[#E2BD6C] scale-110' : 'opacity-70'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>Guardar</span>
          </button>
        </form>
      )}

      {/* Recharts PlayerStats Component */}
      <PlayerStats
        handsPlayed={profileData.handsPlayed}
        winRate={profileData.winRate}
        showdownWinRate={profileData.showdownWinRate}
        vpip={profileData.vpip}
        pfr={profileData.pfr}
        af={profileData.af}
        currentWinStreak={profileData.currentWinStreak}
        bestWinStreak={profileData.bestWinStreak}
        pointsHistory={profileData.pointsHistory}
        sessionHistory={profileData.sessionHistory}
      />

      {/* Last 5 Hands Summary + Competitive Milestones */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 rounded-2xl luxury-card border border-white/10 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-white flex items-center gap-2">
              <History className="w-4 h-4 text-[#E2BD6C]" />
              Resumen de las Últimas 5 Manos Jugadas
            </h2>
            <span className="text-xs text-slate-400">Cartas, bote y reproducción calle a calle</span>
          </div>
          <RecentHandsSummary
            hands={profileData.recentHands}
            onReplayHand={isOwnProfile ? (h) => setReplayingHand(h) : undefined}
          />
        </div>

        <div className="lg:col-span-4 rounded-2xl luxury-card border border-white/10 p-5 flex flex-col justify-between gap-4">
          <h2 className="font-display text-base font-semibold text-white flex items-center gap-2">
            <Award className="w-4 h-4 text-[#E2BD6C]" />
            Hitos Competitivos
          </h2>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between py-2 border-b border-white/10">
              <span className="text-slate-400">Mayor bote ganado</span>
              <span className="font-mono font-bold text-[#E2BD6C] tabular-nums">
                {profileData.biggestPotWon.toLocaleString('es-ES')} pts
              </span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-white/10">
              <span className="text-slate-400">Mejor jugada registrada</span>
              <span className="font-semibold text-white">{profileData.bestHandName}</span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-white/10">
              <span className="text-slate-400">Torneos conquistados</span>
              <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                {profileData.tournamentsWon}
              </span>
            </div>
            <div className="flex items-center justify-between py-2">
              <span className="text-slate-400">División en Liga</span>
              <span className="font-semibold text-[#E2BD6C]">{profileData.tier}</span>
            </div>
          </div>
        </div>
      </div>

      {isOwnProfile && <OfflineJournal />}

      {/* Admin User & Role Management Panel */}
      {isOwnProfile && currentUser.role === 'admin' && (
        <div className="rounded-2xl luxury-card border border-rose-500/35 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-rose-400" />
              <h2 className="font-display text-base font-bold text-white">
                Panel de Administración · Roles, Clubes y Exenciones
              </h2>
            </div>
            <span className="text-xs text-slate-400 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[#E2BD6C]" />
              {allUsers.length} cuentas registradas
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[11px] uppercase tracking-wider text-slate-400 border-b border-white/10">
                <tr>
                  <th className="py-2 pr-3">Usuario</th>
                  <th className="py-2 px-3">Rol</th>
                  <th className="py-2 px-3">Pts Reales</th>
                  <th className="py-2 px-3">Amistosos</th>
                  <th className="py-2 px-3">Cuota Club</th>
                  <th className="py-2 pl-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {allUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-7 h-7 rounded-lg text-[10px] font-bold text-white flex items-center justify-center shrink-0"
                          style={{ backgroundColor: u.avatarColor }}
                        >
                          {u.avatarInitials}
                        </span>
                        <div className="min-w-0">
                          <p className="font-semibold text-white truncate">{u.username}</p>
                          <p className="text-[10px] text-slate-500 truncate">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <select
                        value={u.role}
                        onChange={(e) =>
                          adminUpdateUserAccount(u.id, { role: e.target.value as UserRole })
                        }
                        aria-label={`Rol de ${u.username}`}
                        className="rounded-lg bg-[#08090C] border border-white/15 px-2 py-1 text-xs text-white"
                      >
                        <option value="usuario_comun">Usuario Común</option>
                        <option value="club_privado">Club Privado</option>
                        <option value="admin">Admin</option>
                      </select>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[#E2BD6C] tabular-nums">
                      {u.pointsBalance.toLocaleString('es-ES')}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-emerald-300 tabular-nums">
                      {(u.friendlyPoints ?? DEFAULT_FRIENDLY_POINTS).toLocaleString('es-ES')}
                    </td>
                    <td className="py-2.5 px-3">
                      <button
                        type="button"
                        onClick={() =>
                          adminUpdateUserAccount(u.id, { clubFeeExempt: !u.clubFeeExempt })
                        }
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                          u.clubFeeExempt
                            ? 'bg-[#E2BD6C]/20 border-[#E2BD6C]/50 text-[#F3D68A]'
                            : 'bg-[#141822] border-white/15 text-slate-300'
                        }`}
                      >
                        {u.clubFeeExempt
                          ? 'Exento'
                          : u.role === 'club_privado'
                            ? u.clubSubscriptionStatus === 'active'
                              ? 'Activa'
                              : 'Pendiente'
                            : 'N/A'}
                      </button>
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          adminUpdateUserAccount(u.id, { resetFriendlyPoints: true })
                        }
                        className="px-2.5 py-1 rounded-lg bg-[#141822] hover:bg-[#1E2434] border border-white/15 text-[11px] text-slate-200 cursor-pointer"
                      >
                        Reset 20k
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <HandReplayerModal hand={replayingHand} onClose={() => setReplayingHand(null)} />
    </section>
  );
};
