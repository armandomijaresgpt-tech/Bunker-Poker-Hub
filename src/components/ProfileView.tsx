import React, { useMemo, useState } from 'react';
import { ArrowLeft, Award, Check, Coins, Download, History, Settings2, Sparkles } from 'lucide-react';
import { usePokerApp } from '../context/PokerAppContext';
import { AVATAR_COLORS } from '../data/seedData';
import { HandRecord } from '../types/poker';
import { HandReplayerModal } from './HandReplayerModal';
import { OfflineJournal } from './OfflineJournal';
import { PlayerStats } from './PlayerStats';
import { RecentHandsSummary } from './RecentHandsSummary';

export const ProfileView: React.FC = () => {
  const {
    currentUser,
    leaderboard,
    inspectedPlayerId,
    setInspectedPlayerId,
    updateProfile,
    rechargePracticePoints,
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

  if (!currentUser) return null;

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
                Reserva: {profileData.pointsBalance.toLocaleString('es-ES')} pts
              </span>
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

      <HandReplayerModal hand={replayingHand} onClose={() => setReplayingHand(null)} />
    </section>
  );
};
