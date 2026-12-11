import React, { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Award,
  Calendar,
  CalendarClock,
  Check,
  ChevronRight,
  Clock,
  Crown,
  Edit3,
  Flame,
  Gift,
  Layers,
  MessageSquare,
  Minus,
  Plus,
  Search,
  Sparkles,
  Trophy,
  UserPlus,
  Zap,
} from 'lucide-react';
import { usePokerApp } from '../context/PokerAppContext';
import { MONTHLY_LEAGUE_RANKS } from '../data/seedData';
import { LeagueItem, LeagueTier, TournamentFormat } from '../types/poker';
import { LeagueManagerModal } from './LeagueManagerModal';

type RankingMode = 'monthly' | 'weekly' | 'by_tournament' | 'tournaments' | 'quick';

const TOURNAMENT_FORMAT_FILTERS: readonly ('Todos' | TournamentFormat)[] = [
  'Todos',
  'Sit & Go Estructurado',
  'Sit & Go Turbo',
  'Multi-Mesa (MTT) Profundo',
  'Knockout Progresivo (Bounty)',
  'Spin & Go 3-Max',
  'Freeroll de Puntos',
  'Heads-Up Eliminatorio',
];

const TIER_FILTERS: readonly ('Todas' | LeagueTier)[] = [
  'Todas',
  'Sasori Legend',
  'Diamante',
  'Oro',
  'Plata',
  'Bronce',
];

export const LeaderboardView: React.FC = () => {
  const {
    currentUser,
    leaderboard,
    leagues,
    friends,
    sendFriendRequest,
    openFriendsModal,
    setInspectedPlayerId,
    setActiveView,
    activeSeasonLabel,
    daysLeftInSeason,
    seasonRewards,
    closeMonthlySeasonNow,
  } = usePokerApp();
  const [rankingMode, setRankingMode] = useState<RankingMode>('monthly');
  const [tournamentFormatFilter, setTournamentFormatFilter] = useState<'Todos' | TournamentFormat>('Todos');
  const [playerScope, setPlayerScope] = useState<'all' | 'real'>('all');
  const [tierFilter, setTierFilter] = useState<'Todas' | LeagueTier>('Todas');
  const [search, setSearch] = useState('');
  const [managedLeague, setManagedLeague] = useState<LeagueItem | null>(null);
  const [showLeagueModal, setShowLeagueModal] = useState(false);

  const humanRankInfo = useMemo(() => {
    const pts = currentUser?.leaguePoints ?? 0;
    const currentIdx = [...MONTHLY_LEAGUE_RANKS]
      .reverse()
      .findIndex((r) => pts >= r.minPoints);
    const resolvedIdx =
      currentIdx === -1 ? 0 : MONTHLY_LEAGUE_RANKS.length - 1 - currentIdx;
    const currentSpec = MONTHLY_LEAGUE_RANKS[resolvedIdx];
    const nextSpec = MONTHLY_LEAGUE_RANKS[resolvedIdx + 1] ?? null;
    const span = nextSpec ? nextSpec.minPoints - currentSpec.minPoints : 1;
    const progressPct = nextSpec
      ? Math.min(100, Math.max(4, Math.round(((pts - currentSpec.minPoints) / span) * 100)))
      : 100;
    return { pts, currentSpec, nextSpec, progressPct };
  }, [currentUser?.leaguePoints]);

  const getPointsForMode = (entry: (typeof leaderboard)[number]) => {
    if (rankingMode === 'weekly') {
      return entry.weeklyPoints ?? Math.round(entry.leaguePoints * 0.34);
    }
    if (rankingMode === 'by_tournament') {
      if (tournamentFormatFilter === 'Todos') return entry.tournamentPoints;
      const mapVal = entry.tournamentPointsByFormat?.[tournamentFormatFilter];
      if (typeof mapVal === 'number') return mapVal;
      return Math.round(entry.tournamentPoints * 0.18);
    }
    if (rankingMode === 'tournaments') return entry.tournamentPoints;
    if (rankingMode === 'quick') return entry.quickPoints;
    return entry.leaguePoints;
  };

  const sortedAndFiltered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const scoreOf = (entry: (typeof leaderboard)[number]) => {
      if (rankingMode === 'weekly') {
        return entry.weeklyPoints ?? Math.round(entry.leaguePoints * 0.34);
      }
      if (rankingMode === 'by_tournament') {
        if (tournamentFormatFilter === 'Todos') return entry.tournamentPoints;
        const mapVal = entry.tournamentPointsByFormat?.[tournamentFormatFilter];
        return typeof mapVal === 'number' ? mapVal : Math.round(entry.tournamentPoints * 0.18);
      }
      if (rankingMode === 'tournaments') return entry.tournamentPoints;
      if (rankingMode === 'quick') return entry.quickPoints;
      return entry.leaguePoints;
    };

    const sorted = [...leaderboard].sort((a, b) => {
      const diff = scoreOf(b) - scoreOf(a);
      if (diff !== 0) return diff;
      return b.tournamentsWon - a.tournamentsWon;
    });

    return sorted
      .map((entry, idx) => ({ ...entry, modeRank: idx + 1 }))
      .filter((entry) => {
        if (playerScope === 'real' && entry.id.startsWith('bot-')) return false;
        if (tierFilter !== 'Todas' && entry.tierName !== tierFilter) return false;
        if (q && !entry.username.toLowerCase().includes(q)) return false;
        return true;
      });
  }, [leaderboard, rankingMode, tournamentFormatFilter, playerScope, tierFilter, search]);

  const handleInspect = (playerId: string) => {
    setInspectedPlayerId(playerId);
    setActiveView('profile');
  };

  const getFriendStatusForEntry = (entryId: string) => {
    if (!currentUser || entryId === currentUser.id || entryId.startsWith('bot-')) return null;
    const conn = friends.find(
      (f) =>
        (f.requesterId === currentUser.id && f.recipientId === entryId) ||
        (f.requesterId === entryId && f.recipientId === currentUser.id)
    );
    return conn ?? null;
  };

  const pointsColumnLabel =
    rankingMode === 'weekly'
      ? 'Pts Semanal'
      : rankingMode === 'by_tournament'
        ? tournamentFormatFilter === 'Todos'
          ? 'Pts Torneos'
          : `Pts ${tournamentFormatFilter}`
        : rankingMode === 'tournaments'
          ? 'Pts Torneos'
          : rankingMode === 'quick'
            ? 'Pts Rápidas'
            : 'Pts Mensual';

  return (
    <section className="max-w-[1280px] mx-auto w-full space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-white/10">
        <div>
          <p className="text-xs font-semibold text-[#E2BD6C] tracking-[0.12em] uppercase">
            Tablas en Tiempo Real
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
            Clasificación y Ligas Mensuales
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Alterna entre rankings mensuales, semanales, por tipo de torneo y mesas rápidas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Ranking Period & Category Switcher */}
          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-2xl bg-[#0D0F14] border border-white/10">
            <button
              type="button"
              onClick={() => setRankingMode('monthly')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                rankingMode === 'monthly'
                  ? 'bg-[#1A1E28] text-[#E2BD6C] border border-[#E2BD6C]/35'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Mensual</span>
            </button>
            <button
              type="button"
              onClick={() => setRankingMode('weekly')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                rankingMode === 'weekly'
                  ? 'bg-[#1A1E28] text-[#E2BD6C] border border-[#E2BD6C]/35'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Semanal</span>
            </button>
            <button
              type="button"
              onClick={() => setRankingMode('by_tournament')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                rankingMode === 'by_tournament'
                  ? 'bg-[#1A1E28] text-[#E2BD6C] border border-[#E2BD6C]/35'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Por Tipo de Torneo</span>
            </button>
            <button
              type="button"
              onClick={() => setRankingMode('tournaments')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                rankingMode === 'tournaments'
                  ? 'bg-[#1A1E28] text-[#E2BD6C] border border-[#E2BD6C]/35'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>Torneos</span>
            </button>
            <button
              type="button"
              onClick={() => setRankingMode('quick')}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                rankingMode === 'quick'
                  ? 'bg-[#1A1E28] text-[#E2BD6C] border border-[#E2BD6C]/35'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Partidas Rápidas</span>
            </button>
          </div>
        </div>
      </div>

      {/* Tournament Type Sub-Filter Bar */}
      {rankingMode === 'by_tournament' && (
        <div className="rounded-2xl luxury-card border border-[#E2BD6C]/25 p-3 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#E2BD6C] px-2">
            Formato:
          </span>
          {TOURNAMENT_FORMAT_FILTERS.map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => setTournamentFormatFilter(fmt)}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                tournamentFormatFilter === fmt
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'bg-[#0D1017] text-slate-300 hover:text-white border border-white/10'
              }`}
            >
              {fmt}
            </button>
          ))}
        </div>
      )}

      {/* Monthly Competitive Season & Automatic Tier Rewards */}
      <div className="rounded-2xl luxury-card border border-[#E2BD6C]/30 p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-2.5 py-0.5 rounded-md bg-[#E2BD6C]/15 border border-[#E2BD6C]/35 text-[#F3D68A] font-semibold flex items-center gap-1.5">
                <Crown className="w-3.5 h-3.5" />
                <span>Temporada {activeSeasonLabel}</span>
              </span>
              <span className="px-2.5 py-0.5 rounded-md bg-[#141822] border border-white/10 text-slate-300 font-mono flex items-center gap-1.5">
                <CalendarClock className="w-3.5 h-3.5 text-emerald-400" />
                <span>Cierre automático en {daysLeftInSeason} días</span>
              </span>
            </div>
            <div className="flex flex-wrap items-baseline gap-2.5">
              <h2 className="font-display text-lg sm:text-xl font-bold text-white">
                Tu Rango Actual:{' '}
                <span style={{ color: humanRankInfo.currentSpec.accentColor }}>
                  {humanRankInfo.currentSpec.tier}
                </span>
              </h2>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {humanRankInfo.pts.toLocaleString('es-ES')} pts de liga · Recompensa de cierre:{' '}
                <strong className="text-[#E2BD6C]">
                  +{humanRankInfo.currentSpec.rewardPoints.toLocaleString('es-ES')} pts
                </strong>{' '}
                y <strong className="text-emerald-400">+{humanRankInfo.currentSpec.rewardXp} XP</strong>
              </span>
            </div>

            {/* Progress Bar to Next Tier */}
            <div className="max-w-xl pt-1">
              <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${humanRankInfo.progressPct}%`,
                    backgroundColor: humanRankInfo.currentSpec.accentColor,
                  }}
                />
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                {humanRankInfo.nextSpec
                  ? `Faltan ${(humanRankInfo.nextSpec.minPoints - humanRankInfo.pts).toLocaleString('es-ES')} pts para ascender a ${humanRankInfo.nextSpec.tier} (+${humanRankInfo.nextSpec.rewardPoints.toLocaleString('es-ES')} pts al cierre).`
                  : 'Has alcanzado la división máxima Sasori Legend. Bono Top 3 incluido al cierre mensual.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeMonthlySeasonNow}
            className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs sm:text-sm font-semibold shadow-lg shadow-rose-950/40 transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer self-start lg:self-center"
          >
            <Gift className="w-4 h-4 text-[#F3D68A]" />
            <span>Cerrar Temporada y Cobrar Recompensa</span>
          </button>
        </div>

        {/* 5 Competitive Ranks Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {MONTHLY_LEAGUE_RANKS.map((rank) => {
            const isCurrent = rank.tier === humanRankInfo.currentSpec.tier;
            return (
              <div
                key={rank.tier}
                className={`rounded-xl p-3 border transition-colors ${
                  isCurrent
                    ? 'bg-[#171A24] border-[#E2BD6C]/60 shadow-[0_0_20px_rgba(226,189,108,0.12)]'
                    : 'bg-[#0C0E13] border-white/10'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className="text-xs font-bold tracking-wide"
                    style={{ color: rank.accentColor }}
                  >
                    {rank.tier}
                  </span>
                  {isCurrent && (
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#E2BD6C]/15 text-[#F3D68A]">
                      Activo
                    </span>
                  )}
                </div>
                <p className="text-[11px] font-mono text-slate-400 mt-1 tabular-nums">
                  {rank.minPoints === 0
                    ? 'Inicio (0+ pts)'
                    : `${rank.minPoints.toLocaleString('es-ES')}+ pts`}
                </p>
                <div className="mt-2 pt-2 border-t border-white/10 flex items-center justify-between text-[11px] font-mono tabular-nums">
                  <span className="text-[#E2BD6C] font-semibold">
                    +{rank.rewardPoints.toLocaleString('es-ES')}
                  </span>
                  <span className="text-emerald-400">+{rank.rewardXp} XP</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Season Rewards History */}
        {seasonRewards.length > 0 && (
          <div className="pt-3 border-t border-white/10 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-400 flex items-center gap-1 font-medium">
              <Sparkles className="w-3.5 h-3.5 text-[#E2BD6C]" />
              <span>Últimas recompensas entregadas:</span>
            </span>
            {seasonRewards.slice(0, 3).map((rec) => (
              <span
                key={rec.id}
                className="px-2.5 py-1 rounded-lg bg-[#0D1017] border border-white/10 text-slate-200 font-mono text-[11px] tabular-nums"
              >
                {rec.seasonLabel} · {rec.tierAchieved} (#{rec.rankPosition}) → +
                {rec.rewardPoints.toLocaleString('es-ES')} pts
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Per-League Points, Season Roster & Side-Pots Management Strip */}
      <div className="rounded-2xl luxury-card border border-white/10 p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#E2BD6C]">
              Configuración Individual por Liga
            </p>
            <p className="text-xs text-slate-400">
              Edita puntos por puesto/KO, jornadas de temporada, ROI y botes paralelos de cada liga.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setManagedLeague(null);
              setShowLeagueModal(true);
            }}
            className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nueva Liga</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {leagues.map((lg) => (
            <button
              key={lg.id}
              type="button"
              onClick={() => {
                setManagedLeague(lg);
                setShowLeagueModal(true);
              }}
              className="px-3 py-2 rounded-xl bg-[#0D1017] hover:bg-[#171C28] border border-white/10 hover:border-[#E2BD6C]/45 text-xs text-left flex items-center gap-2 cursor-pointer transition-colors"
            >
              <div>
                <span className="font-semibold text-white block">{lg.name}</span>
                <span className="text-[10px] text-slate-400 font-mono">
                  {lg.season} · {lg.multiplier}x · KO +{lg.koPoints ?? 2} pts
                </span>
              </div>
              <Edit3 className="w-3.5 h-3.5 text-[#E2BD6C] shrink-0" />
            </button>
          ))}
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-56">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar jugador..."
              className="w-full rounded-xl bg-[#111318] border border-white/10 pl-9 pr-3 py-2 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:border-rose-500 focus:outline-none"
            />
          </div>
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#111318] border border-white/10">
            <button
              type="button"
              onClick={() => setPlayerScope('all')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                playerScope === 'all' ? 'bg-[#1D212C] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Todos
            </button>
            <button
              type="button"
              onClick={() => setPlayerScope('real')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                playerScope === 'real' ? 'bg-emerald-600/25 text-emerald-300 border border-emerald-500/35' : 'text-slate-400 hover:text-white'
              }`}
            >
              Jugadores Reales
            </button>
          </div>
        </div>

        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#111318] border border-white/10">
          {TIER_FILTERS.map((tier) => (
            <button
              key={tier}
              type="button"
              onClick={() => setTierFilter(tier)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tierFilter === tier ? 'bg-[#1D212C] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {tier}
            </button>
          ))}
        </div>
      </div>

      {/* Top 3 Podium Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {sortedAndFiltered.slice(0, 3).map((player) => (
          <button
            key={player.id}
            type="button"
            onClick={() => handleInspect(player.id)}
            className={`text-left rounded-2xl luxury-card border p-5 transition-colors cursor-pointer ${
              player.modeRank === 1
                ? 'border-[#E2BD6C]/45 hover:border-[#E2BD6C]'
                : 'border-white/10 hover:border-white/25'
            }`}
          >
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="font-mono font-bold text-[#E2BD6C]">Puesto #{player.modeRank}</span>
              <span>División {player.tierName}</span>
            </div>

            <div className="mt-3 flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold text-white ring-1 ring-white/20 shrink-0"
                style={{ backgroundColor: player.avatarColor }}
              >
                {player.avatarInitials}
              </div>
              <div className="min-w-0">
                <p className="font-display text-base font-bold text-white truncate">
                  {player.username} {player.isHuman ? '(Tú)' : ''}
                </p>
                <p className="text-xs text-slate-400 font-mono tabular-nums">
                  {getPointsForMode(player).toLocaleString('es-ES')} pts{' '}
                  {rankingMode === 'weekly'
                    ? 'semanal'
                    : rankingMode === 'by_tournament' || rankingMode === 'tournaments'
                      ? 'torneo'
                      : rankingMode === 'quick'
                        ? 'rápidas'
                        : 'mensual'}
                </p>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-white/10 grid grid-cols-3 gap-2 text-xs">
              <div>
                <span className="text-slate-500 block">Victorias</span>
                <span className="font-mono font-semibold text-white tabular-nums">{player.winRate}%</span>
              </div>
              <div>
                <span className="text-slate-500 block">Racha</span>
                <span className="font-mono font-semibold text-[#E2BD6C] tabular-nums">
                  {player.currentWinStreak} (máx {player.bestWinStreak})
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">
                  {rankingMode === 'tournaments' || rankingMode === 'by_tournament' ? 'Torneos' : 'Manos Ráp.'}
                </span>
                <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                  {rankingMode === 'tournaments' || rankingMode === 'by_tournament'
                    ? player.tournamentsWon
                    : player.quickHandsWon}
                </span>
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* Full Ranking Table */}
      <div className="rounded-2xl luxury-card border border-white/10 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-xs font-medium text-slate-400 bg-[#0D0F14]">
                <th className="py-3.5 px-4">Puesto</th>
                <th className="py-3.5 px-4">Jugador</th>
                <th className="py-3.5 px-4">División</th>
                <th className="py-3.5 px-4 text-right">{pointsColumnLabel}</th>
                <th className="py-3.5 px-4 text-right">Reserva Total</th>
                <th className="py-3.5 px-4 text-right">Victorias</th>
                <th className="py-3.5 px-4 text-right">Racha</th>
                <th className="py-3.5 px-4 text-right">Tendencia</th>
                <th className="py-3.5 px-4 text-right">Social / Perfil</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-sm">
              {sortedAndFiltered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-sm text-slate-400">
                    No se encontraron jugadores con los filtros aplicados.
                  </td>
                </tr>
              ) : (
                sortedAndFiltered.map((entry) => (
                  <tr
                    key={entry.id}
                    onClick={() => handleInspect(entry.id)}
                    className={`hover:bg-white/[0.03] transition-colors cursor-pointer ${
                      entry.isHuman ? 'bg-rose-950/20' : ''
                    }`}
                  >
                    <td className="py-3 px-4 font-mono font-semibold text-slate-300 tabular-nums">
                      #{entry.modeRank}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <div
                          className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold text-white shrink-0"
                          style={{ backgroundColor: entry.avatarColor }}
                        >
                          {entry.avatarInitials}
                        </div>
                        <span className="font-semibold text-white whitespace-nowrap flex items-center gap-1.5">
                          <span>{entry.username}</span>
                          {entry.isHuman ? (
                            <span className="text-xs text-rose-400 font-normal">· Tú</span>
                          ) : !entry.id.startsWith('bot-') ? (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10px] font-semibold">
                              Real
                            </span>
                          ) : null}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-200">{entry.tierName}</td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-amber-400 tabular-nums">
                      {getPointsForMode(entry).toLocaleString('es-ES')} pts
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-slate-200 tabular-nums">
                      {entry.pointsBalance.toLocaleString('es-ES')} pts
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-slate-200 tabular-nums">
                      {entry.winRate}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-slate-200 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Flame className="w-3.5 h-3.5 text-amber-400" />
                        {entry.currentWinStreak}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <span className="inline-flex items-center justify-end gap-1 text-xs font-medium">
                        {entry.trend === 'up' ? (
                          <>
                            <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400" />
                            <span className="text-emerald-400">Sube</span>
                          </>
                        ) : entry.trend === 'down' ? (
                          <>
                            <ArrowDownRight className="w-3.5 h-3.5 text-rose-400" />
                            <span className="text-rose-400">Baja</span>
                          </>
                        ) : (
                          <>
                            <Minus className="w-3.5 h-3.5 text-slate-500" />
                            <span className="text-slate-400">Estable</span>
                          </>
                        )}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        {(() => {
                          if (entry.isHuman || entry.id.startsWith('bot-')) return null;
                          const conn = getFriendStatusForEntry(entry.id);
                          if (conn?.status === 'accepted') {
                            return (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openFriendsModal('messages', entry.id);
                                }}
                                className="px-2 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-[11px] font-semibold text-emerald-300 flex items-center gap-1 hover:bg-emerald-500/25 cursor-pointer"
                              >
                                <MessageSquare className="w-3 h-3" />
                                <span>DM</span>
                              </button>
                            );
                          }
                          if (conn?.status === 'pending') {
                            return (
                              <span className="px-2 py-1 rounded-lg bg-white/5 border border-white/10 text-[11px] text-slate-400 inline-flex items-center gap-1">
                                <Check className="w-3 h-3" />
                                <span>Pendiente</span>
                              </span>
                            );
                          }
                          return (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                sendFriendRequest({
                                  id: entry.id,
                                  username: entry.username,
                                  avatarColor: entry.avatarColor,
                                  avatarInitials: entry.avatarInitials,
                                  tierName: entry.tierName,
                                  leaguePoints: entry.leaguePoints,
                                });
                              }}
                              className="px-2 py-1 rounded-lg bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/40 text-[11px] font-semibold text-rose-300 flex items-center gap-1 cursor-pointer"
                            >
                              <UserPlus className="w-3 h-3" />
                              <span>Agregar</span>
                            </button>
                          );
                        })()}
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-400">
                          <Trophy className="w-3.5 h-3.5" />
                          <ChevronRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      <LeagueManagerModal
        open={showLeagueModal}
        initialLeague={managedLeague}
        onClose={() => {
          setShowLeagueModal(false);
          setManagedLeague(null);
        }}
      />
    </section>
  );
};
