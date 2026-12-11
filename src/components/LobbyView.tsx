import React, { useMemo, useState } from 'react';
import { Award, Bell, BellRing, CalendarClock, CheckCircle2, Clock, Edit3, KeyRound, Layers, ListOrdered, Play, Plus, Radio, Share2, Shield, ShieldCheck, Trash2, Trophy, UserPlus, Users, X, Zap } from 'lucide-react';
import { usePokerApp } from '../context/PokerAppContext';
import { buildBlindSchedule } from '../data/seedData';
import {
  LeagueItem,
  PokerGameVariant,
  PotLimitStructure,
  TableMode,
  TournamentItem,
} from '../types/poker';
import {
  DEFAULT_FRIENDLY_POINTS,
  canBroadcastLiveStream,
  canCreateTournamentsOrLeagues,
  hasActiveClubPrivilege,
} from '../utils/authCrypto';
import { VARIANT_LABELS } from '../utils/pokerEngine';
import { GameCardArtwork } from './GameCardArtwork';
import { LeagueManagerModal } from './LeagueManagerModal';
import { PrivateClubsPanel } from './PrivateClubsPanel';
import { TournamentStructureModal } from './TournamentStructureModal';

type LobbyTab = 'tables' | 'clubs' | 'tournaments' | 'leagues';
type TournamentFilter = 'all' | 'scheduled' | 'instant' | 'preregistered';

function formatCountdownMs(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const TABLE_MODE_LABELS: Record<TableMode, string> = {
  mesa_libre: 'Mesa Libre',
  fast_fold: 'Fast-Fold Zoom',
  spin_go: 'Spin & Go 3-Max',
  torneo: 'Torneo',
  liga: 'Liga Oficial',
  club_privado: 'Sala Privada',
};

export const LobbyView: React.FC = () => {
  const {
    currentUser,
    tables,
    tournaments,
    leagues,
    privateClubs,
    activeTable,
    joinTable,
    joinLeague,
    joinTournament,
    preRegisterTournament,
    cancelTournamentPreReg,
    toggleTournamentReminder,
    tournamentClockNow,
    quickSeat,
    joinPrivateClubByCode,
    copyRoomInvite,
    createTable,
    deleteTable,
    assignClockToTarget,
    liveStreams,
    openLiveStreamHub,
    watchLiveStream,
    openFriendsModal,
    setActiveView,
  } = usePokerApp();

  const [tab, setTab] = useState<LobbyTab>('tables');
  const [confirmDeleteTableId, setConfirmDeleteTableId] = useState<string | null>(null);
  const [tourFilter, setTourFilter] = useState<TournamentFilter>('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showTournamentModal, setShowTournamentModal] = useState(false);
  const [editingTournament, setEditingTournament] = useState<TournamentItem | null>(null);
  const [showLeagueModal, setShowLeagueModal] = useState(false);
  const [editingLeague, setEditingLeague] = useState<LeagueItem | null>(null);

  // Quick Seat & Fast Filters
  const [quickVariant, setQuickVariant] = useState<'all' | PokerGameVariant>('all');
  const [variantFilter, setVariantFilter] = useState<'all' | PokerGameVariant>('all');
  const [modeFilter, setModeFilter] = useState<'all' | TableMode>('all');
  const [leagueFilter, setLeagueFilter] = useState<'all' | string>('all');
  const [clubCodeInput, setClubCodeInput] = useState('');
  const [clubPasswordInput, setClubPasswordInput] = useState('');
  const [needsClubPassword, setNeedsClubPassword] = useState(false);

  const canCreateOfficial = canCreateTournamentsOrLeagues(currentUser);
  const canStream = canBroadcastLiveStream(currentUser);
  const isUnpaidClubUser = Boolean(
    currentUser?.role === 'club_privado' && !hasActiveClubPrivilege(currentUser)
  );

  // Create Table state
  const [tableName, setTableName] = useState('');
  const [tableIsFriendly, setTableIsFriendly] = useState(true);
  const [tableMode, setTableMode] = useState<TableMode>('mesa_libre');
  const [tableInviteCode, setTableInviteCode] = useState('');
  const [tableVariant, setTableVariant] = useState<PokerGameVariant>('texas_holdem');
  const [potStructure, setPotStructure] = useState<PotLimitStructure>('Sin Límite');
  const [blindsPreset, setBlindsPreset] = useState<'25-50' | '50-100' | '100-200'>('25-50');
  const [maxSeats, setMaxSeats] = useState<2 | 3 | 6 | 8 | 9>(6);
  const [startingStack, setStartingStack] = useState(DEFAULT_FRIENDLY_POINTS);
  const [selectedLeague, setSelectedLeague] = useState(leagues[0]?.name ?? 'Liga Diamante Élite');
  const [tableAllowBotFill, setTableAllowBotFill] = useState(false);
  const [selectedStructureTour, setSelectedStructureTour] = useState<TournamentItem | null>(null);

  const filteredTables = useMemo(() => {
    return tables.filter((t) => {
      if (variantFilter !== 'all' && t.variant !== variantFilter) return false;
      if (modeFilter !== 'all' && t.mode !== modeFilter) return false;
      if (leagueFilter !== 'all' && t.leagueName !== leagueFilter) return false;
      return true;
    });
  }, [tables, variantFilter, modeFilter, leagueFilter]);

  const scheduledSpotlight = useMemo(() => {
    return tournaments
      .filter((t) => t.isScheduled && t.status === 'Abierto')
      .sort((a, b) => (a.scheduledStartAt ?? Number.MAX_SAFE_INTEGER) - (b.scheduledStartAt ?? Number.MAX_SAFE_INTEGER));
  }, [tournaments]);

  const filteredTournaments = useMemo(() => {
    return tournaments.filter((t) => {
      if (tourFilter === 'scheduled') return Boolean(t.isScheduled);
      if (tourFilter === 'instant') return !t.isScheduled;
      if (tourFilter === 'preregistered') return Boolean(t.preRegisteredByUser || t.joinedByUser || t.reminderEnabled);
      return true;
    });
  }, [tournaments, tourFilter]);

  const handleJoinPrivateClub = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = clubCodeInput.trim().toUpperCase();
    if (!clean) return;
    const matchClub = privateClubs.find(
      (c) => c.inviteCode.toUpperCase() === clean || c.id.toUpperCase() === clean
    );
    if (matchClub?.requiresPassword && !needsClubPassword) {
      setNeedsClubPassword(true);
      return;
    }
    const ok = await joinPrivateClubByCode(clean, clubPasswordInput);
    if (ok) {
      setClubCodeInput('');
      setClubPasswordInput('');
      setNeedsClubPassword(false);
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const [sb, bb] = blindsPreset.split('-').map(Number);
    const effectiveFriendly = !canCreateOfficial ? true : tableIsFriendly;
    const effectiveMode: TableMode = effectiveFriendly ? 'mesa_libre' : tableMode;
    const effectiveMaxPlayers = effectiveMode === 'spin_go' ? 3 : maxSeats;
    const effectiveStack = effectiveFriendly ? DEFAULT_FRIENDLY_POINTS : startingStack;
    createTable({
      name: tableName.trim() || (effectiveFriendly ? 'Mesa Amistosa entre Amigos' : 'Sala Privada Bunker'),
      mode: effectiveMode,
      variant: tableVariant,
      potStructure,
      smallBlind: sb,
      bigBlind: bb,
      startingStack: effectiveStack,
      entryPoints: effectiveFriendly ? 0 : Math.round(effectiveStack * 0.5),
      maxPlayers: effectiveMaxPlayers,
      leagueName: effectiveFriendly ? 'Circuito Amistoso' : selectedLeague,
      allowBotFill: tableAllowBotFill,
      isFriendly: effectiveFriendly,
      isRealPlayersRoom: true,
      inviteCode:
        tableInviteCode.trim().toUpperCase() ||
        `BUNKER-${Math.floor(1000 + Math.random() * 8999)}`,
    });
    setTableName('');
    setTableInviteCode('');
    setShowCreateModal(false);
  };

  return (
    <section className="max-w-[1280px] mx-auto w-full space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-white/10">
        <div>
          <p className="text-xs font-semibold text-[#E2BD6C] tracking-[0.12em] uppercase">
            Salas Oficiales Bunker Poker Hub
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
            Partidas, Torneos y Ligas
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Elige modalidad, estructura de ciegas y liga asociada con botes principales y secundarios.
          </p>
        </div>

        {tab !== 'clubs' && (
          tab === 'tables' || canCreateOfficial ? (
            <button
              type="button"
              onClick={() => {
                if (tab === 'tournaments') {
                  setEditingTournament(null);
                  setShowTournamentModal(true);
                } else if (tab === 'leagues') {
                  setEditingLeague(null);
                  setShowLeagueModal(true);
                } else {
                  setTableIsFriendly(true);
                  setStartingStack(DEFAULT_FRIENDLY_POINTS);
                  setShowCreateModal(true);
                }
              }}
              className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold shadow-lg shadow-rose-950/40 transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>
                {tab === 'tables'
                  ? canCreateOfficial
                    ? 'Crear Partida'
                    : 'Crear Mesa Amistosa'
                  : tab === 'tournaments'
                    ? 'Crear Torneo'
                    : 'Crear Liga'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => (isUnpaidClubUser ? setTab('clubs') : setShowCreateModal(true))}
              className="px-3.5 py-2 rounded-xl bg-[#131722] border border-[#E2BD6C]/35 text-[#F3D68A] text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>
                {isUnpaidClubUser
                  ? 'Activa tu Club Privado para crear'
                  : 'Solo Admin / Club Privado crea Torneos y Ligas'}
              </span>
            </button>
          )
        )}
      </div>

      {/* Quick Seat (≤2 Taps) + Private Club Joiner */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-7 rounded-2xl luxury-card border border-[#E2BD6C]/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-[#E2BD6C] font-semibold flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5" />
              <span>Asiento Rápido (1–2 Toques)</span>
            </p>
            <p className="text-xs text-slate-300 mt-0.5">
              Salta directo a una mesa activa según tu variante preferida.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <select
              value={quickVariant}
              onChange={(e) => setQuickVariant(e.target.value as 'all' | PokerGameVariant)}
              aria-label="Variante para Asiento Rápido"
              className="rounded-xl bg-[#08090C] border border-white/10 px-3 py-2 text-xs text-white focus:border-[#E2BD6C] focus:outline-none"
            >
              <option value="all">Cualquier Variante</option>
              <option value="texas_holdem">Texas Hold’em</option>
              <option value="omaha">Omaha (4 Cartas)</option>
              <option value="short_deck">Short Deck 6+</option>
              <option value="pineapple">Pineapple</option>
            </select>
            <button
              type="button"
              onClick={() => quickSeat(quickVariant)}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer shadow-md shadow-rose-950/40"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Asiento Rápido</span>
            </button>
          </div>
        </div>

        <form
          onSubmit={handleJoinPrivateClub}
          className="lg:col-span-5 rounded-2xl luxury-card border border-white/10 p-4 flex flex-col gap-2.5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-slate-300 font-semibold flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-[#E2BD6C]" />
                <span>Unirse por Código de Sala</span>
              </p>
              <p className="text-[11px] text-slate-400">Ej: BUNKER-CLUB · AMIGOS-20K · OBSIDIANA-01</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <input
                type="text"
                value={clubCodeInput}
                onChange={(e) => {
                  setClubCodeInput(e.target.value);
                  setNeedsClubPassword(false);
                }}
                placeholder="Código de sala..."
                className="w-36 sm:w-40 rounded-xl bg-[#08090C] border border-white/10 px-3 py-2 text-xs text-white font-mono uppercase focus:border-[#E2BD6C] focus:outline-none"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl bg-[#181C26] hover:bg-[#222836] border border-white/15 text-xs font-semibold text-white cursor-pointer"
              >
                Entrar
              </button>
            </div>
          </div>
          {needsClubPassword && (
            <div className="flex items-center gap-2 pt-2 border-t border-white/10">
              <input
                type="password"
                autoFocus
                value={clubPasswordInput}
                onChange={(e) => setClubPasswordInput(e.target.value)}
                placeholder="Contraseña del Club Privado..."
                className="flex-1 rounded-xl bg-[#08090C] border border-[#E2BD6C]/50 px-3 py-1.5 text-xs text-white focus:outline-none"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
              >
                Confirmar Clave
              </button>
            </div>
          )}
        </form>
      </div>

      {/* Dedicated Scheduled Tournaments Countdown & Quick Registration Section */}
      {(tab === 'tables' || tab === 'tournaments') && scheduledSpotlight.length > 0 && (
        <section className="rounded-2xl luxury-card border border-[#E2BD6C]/25 p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#E2BD6C] flex items-center gap-1.5">
                <CalendarClock className="w-3.5 h-3.5" />
                <span>Torneos Programados · Cuenta Atrás y Registro Rápido</span>
              </p>
              <p className="text-xs text-slate-400 mt-0.5">
                Reserva asiento al instante o activa alertas previas antes del inicio automático de mesa.
              </p>
            </div>
            {tab !== 'tournaments' && (
              <button
                type="button"
                onClick={() => {
                  setTab('tournaments');
                  setTourFilter('scheduled');
                }}
                className="px-3 py-1.5 rounded-xl bg-[#161A24] hover:bg-[#1F2534] border border-white/10 text-xs font-semibold text-[#E2BD6C] self-start sm:self-auto cursor-pointer whitespace-nowrap"
              >
                Ver Todos ({scheduledSpotlight.length})
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {scheduledSpotlight.slice(0, 3).map((tour) => {
              const remainingMs = tour.scheduledStartAt
                ? Math.max(0, tour.scheduledStartAt - tournamentClockNow)
                : 0;
              const isImminent = remainingMs <= 60_000;
              const fillPct = Math.min(100, Math.round((tour.registeredCount / tour.maxPlayers) * 100));

              return (
                <div
                  key={`spotlight-${tour.id}`}
                  className={`rounded-xl border bg-[#090B10] p-3.5 flex flex-col justify-between gap-3 ${
                    tour.preRegisteredByUser ? 'border-[#E2BD6C]/50' : 'border-white/10'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider">
                        <span className="text-rose-400">{tour.speedLabel ?? 'Turbo'}</span>
                        <span className="text-slate-600">·</span>
                        <span className="text-slate-400 truncate">{VARIANT_LABELS[tour.variant]}</span>
                      </div>
                      <h3 className="font-display text-sm font-bold text-white truncate mt-0.5">
                        {tour.name}
                      </h3>
                      <p className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
                        Bote {tour.prizePoolPoints.toLocaleString('es-ES')} pts ·{' '}
                        {tour.entryPoints === 0 ? 'Gratis' : `${tour.entryPoints.toLocaleString('es-ES')} pts`}
                      </p>
                    </div>

                    <span
                      className={`px-2 py-1 rounded-lg border font-mono text-xs font-bold tabular-nums shrink-0 ${
                        isImminent
                          ? 'bg-rose-600/25 border-rose-400/60 text-rose-200 animate-pulse'
                          : 'bg-sky-500/15 border-sky-400/35 text-sky-300'
                      }`}
                    >
                      {formatCountdownMs(remainingMs)}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono tabular-nums">
                      <span>Cupo {tour.registeredCount}/{tour.maxPlayers}</span>
                      <span>{fillPct}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          tour.preRegisteredByUser ? 'bg-[#E2BD6C]' : 'bg-rose-500'
                        }`}
                        style={{ width: `${fillPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleTournamentReminder(tour.id)}
                      title={tour.reminderEnabled ? 'Desactivar alerta' : 'Activar alerta previa'}
                      className={`p-2 rounded-xl border text-xs cursor-pointer shrink-0 ${
                        tour.reminderEnabled
                          ? 'bg-emerald-600/20 border-emerald-400/50 text-emerald-300'
                          : 'bg-[#151923] border-white/10 text-slate-400 hover:text-white'
                      }`}
                    >
                      {tour.reminderEnabled ? <BellRing className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />}
                    </button>

                    {tour.preRegisteredByUser ? (
                      <>
                        <button
                          type="button"
                          onClick={() => cancelTournamentPreReg(tour.id)}
                          className="px-2.5 py-2 rounded-xl bg-[#161A24] hover:bg-[#202636] border border-white/15 text-slate-300 text-xs font-semibold cursor-pointer"
                        >
                          Salir
                        </button>
                        <button
                          type="button"
                          onClick={() => joinTournament(tour.id)}
                          className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5" />
                          <span>Entrar Ya</span>
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => preRegisterTournament(tour.id)}
                        className="flex-1 py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <CalendarClock className="w-3.5 h-3.5" />
                        <span>Registro Rápido</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Segmented Luxury Tabs + Fast Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-2xl bg-[#0D0F14] border border-white/10 self-start">
          <button
            type="button"
            onClick={() => setTab('tables')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2 ${
              tab === 'tables'
                ? 'bg-[#1A1E28] text-white border border-white/10'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Layers className="w-4 h-4 text-[#E2BD6C]" />
            <span>Mesas y Zoom ({tables.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('clubs')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2 ${
              tab === 'clubs'
                ? 'bg-[#1A1E28] text-white border border-white/10'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Shield className="w-4 h-4 text-sky-400" />
            <span>Clubes Privados ({privateClubs.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('tournaments')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2 ${
              tab === 'tournaments'
                ? 'bg-[#1A1E28] text-white border border-white/10'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Trophy className="w-4 h-4 text-rose-400" />
            <span>Torneos ({tournaments.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('leagues')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2 ${
              tab === 'leagues'
                ? 'bg-[#1A1E28] text-white border border-white/10'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Award className="w-4 h-4 text-emerald-400" />
            <span>Ligas ({leagues.length})</span>
          </button>
        </div>

        {tab === 'tables' && (
          <div className="flex flex-wrap items-center gap-2">
            {leagueFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setLeagueFilter('all')}
                className="px-2.5 py-1.5 rounded-xl bg-[#E2BD6C]/15 border border-[#E2BD6C]/40 text-[11px] font-semibold text-[#F3D68A] flex items-center gap-1.5 cursor-pointer"
              >
                <span>Liga: {leagueFilter}</span>
                <X className="w-3 h-3" />
              </button>
            )}
            <select
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value as 'all' | TableMode)}
              aria-label="Filtrar por modalidad"
              className="rounded-xl bg-[#0D0F14] border border-white/10 px-3 py-2 text-xs text-slate-200 focus:border-[#E2BD6C] focus:outline-none"
            >
              <option value="all">Todas las Salas</option>
              <option value="club_privado">Salas Privadas (Usuarios)</option>
              <option value="mesa_libre">Mesas Libres</option>
              <option value="fast_fold">Fast-Fold Zoom</option>
              <option value="spin_go">Spin & Go 3-Max</option>
            </select>
            <select
              value={variantFilter}
              onChange={(e) => setVariantFilter(e.target.value as 'all' | PokerGameVariant)}
              aria-label="Filtrar por variante de poker"
              className="rounded-xl bg-[#0D0F14] border border-white/10 px-3 py-2 text-xs text-slate-200 focus:border-[#E2BD6C] focus:outline-none"
            >
              <option value="all">Todas las Variantes</option>
              <option value="texas_holdem">Texas Hold’em</option>
              <option value="omaha">Omaha (4 Cartas)</option>
              <option value="short_deck">Short Deck 6+</option>
              <option value="pineapple">Pineapple</option>
            </select>
          </div>
        )}

        {tab === 'tournaments' && (
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#0D0F14] border border-white/10">
            {[
              { id: 'all', label: 'Todos' },
              { id: 'scheduled', label: 'Programados' },
              { id: 'instant', label: 'Inicio Inmediato' },
              { id: 'preregistered', label: 'Mis Registros' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setTourFilter(f.id as TournamentFilter)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  tourFilter === f.id
                    ? 'bg-rose-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Private Clubs Management View */}
      {tab === 'clubs' && <PrivateClubsPanel />}

      {/* Tables List */}
      {tab === 'tables' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredTables.length === 0 ? (
            <div className="col-span-full rounded-2xl luxury-card border border-white/10 p-8 text-center space-y-3">
              <p className="text-sm text-slate-300">
                No hay salas activas con los filtros seleccionados.
              </p>
              <button
                type="button"
                onClick={() => {
                  setLeagueFilter('all');
                  setModeFilter('all');
                  setVariantFilter('all');
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
              >
                Ver Todas las Salas
              </button>
            </div>
          ) : (
            filteredTables.map((t) => {
              const isCurrent = t.id === activeTable.id;
              const realCount = Math.max(1, t.joinedUsers?.length ?? 0);
              const inviteCode = t.inviteCode ?? t.id;
              return (
                <article
                  key={t.id}
                  className={`relative overflow-hidden rounded-2xl p-5 border transition-all flex flex-col justify-between gap-5 luxury-card ${
                    isCurrent
                      ? 'border-[#E2BD6C]/50'
                      : 'border-white/10 hover:border-white/20'
                  }`}
                >
                  <div className="relative z-10 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        <span
                          className={
                            t.isFriendly
                              ? 'text-emerald-400'
                              : t.mode === 'fast_fold'
                                ? 'text-sky-400'
                                : t.mode === 'spin_go'
                                  ? 'text-rose-400'
                                  : t.mode === 'club_privado'
                                    ? 'text-emerald-400'
                                    : 'text-[#E2BD6C]'
                          }
                        >
                          {t.isFriendly ? 'Partida Amistosa · 20K' : TABLE_MODE_LABELS[t.mode]}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`px-1.5 py-0.5 rounded border ${
                            t.isFriendly
                              ? 'bg-sky-500/12 border-sky-500/35 text-sky-300'
                              : 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300'
                          }`}
                        >
                          {t.isFriendly
                            ? 'Pts Amistosos (Sin Riesgo)'
                            : t.allowBotFill === false
                              ? 'Solo Usuarios'
                              : 'Usuarios + Práctica'}
                        </span>
                      </div>
                      <h2 className="font-display text-lg font-bold text-white leading-snug mt-1">
                        {t.name}
                      </h2>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                        <span className="text-[#E2BD6C] font-medium">{VARIANT_LABELS[t.variant]}</span>
                        <span aria-hidden="true">·</span>
                        <span>{t.potStructure}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1">
                        {t.leagueName ?? 'Circuito Libre'} · Anfitrión: {t.createdBy}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-1 font-mono">
                        Código: <span className="text-slate-200">{inviteCode}</span> · {realCount} {realCount === 1 ? 'usuario real' : 'usuarios reales'}
                      </p>
                    </div>

                    <div className="-mr-3 -mt-2 shrink-0">
                      <GameCardArtwork variant={t.variant} />
                    </div>
                  </div>

                  <div className="relative z-10 space-y-4">
                    <div className="pt-3.5 border-t border-white/10 grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <span className="text-slate-500 block">Ciegas</span>
                        <span className="font-mono font-semibold text-white tabular-nums">
                          {t.smallBlind}/{t.bigBlind} pts
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Pila Inicial</span>
                        <span className="font-mono font-semibold text-[#E2BD6C] tabular-nums">
                          {t.startingStack.toLocaleString('es-ES')} pts
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Mesa</span>
                        <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                          {t.maxPlayers} asientos
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {tables.length > 1 && (
                        confirmDeleteTableId === t.id ? (
                          <button
                            type="button"
                            onClick={() => {
                              deleteTable(t.id);
                              setConfirmDeleteTableId(null);
                            }}
                            title="Confirmar eliminación de sala"
                            className="py-2.5 px-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Borrar</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteTableId(t.id)}
                            title="Eliminar sala"
                            className="py-2.5 px-2.5 rounded-xl bg-[#141822] hover:bg-rose-600/20 border border-white/15 hover:border-rose-500/40 text-xs font-semibold text-slate-400 hover:text-rose-300 flex items-center justify-center cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )
                      )}
                      <button
                        type="button"
                        onClick={() => openFriendsModal('friends')}
                        title="Invitar amigos a esta mesa"
                        className="py-2.5 px-2.5 rounded-xl bg-[#141822] hover:bg-[#1D2332] border border-white/15 text-xs font-semibold text-emerald-300 flex items-center justify-center cursor-pointer shrink-0"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => copyRoomInvite(inviteCode, t.name)}
                        title="Copiar enlace de invitación"
                        className="py-2.5 px-3 rounded-xl bg-[#141822] hover:bg-[#1D2332] border border-white/15 text-xs font-semibold text-[#E2BD6C] flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Invitar</span>
                      </button>
                      {(() => {
                        const activeStream = liveStreams.find(
                          (s) => s.isLive && s.targetType === 'table' && s.targetId === t.id
                        );
                        if (!activeStream && !canStream) return null;
                        return (
                          <button
                            type="button"
                            onClick={() =>
                              activeStream
                                ? watchLiveStream(activeStream.id)
                                : openLiveStreamHub('my_games', {
                                    targetType: 'table',
                                    targetId: t.id,
                                  })
                            }
                            title={activeStream ? 'Ver streaming en vivo' : 'Transmitir esta mesa en vivo'}
                            className={`py-2.5 px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer shrink-0 ${
                              activeStream
                                ? 'bg-rose-600 text-white border-rose-400'
                                : 'bg-[#141822] hover:bg-[#1D2332] border-rose-500/35 text-rose-300'
                            }`}
                          >
                            <Radio className={`w-3.5 h-3.5 ${activeStream ? 'animate-pulse' : ''}`} />
                            <span className="hidden sm:inline">
                              {activeStream ? 'En Vivo' : 'Stream'}
                            </span>
                          </button>
                        );
                      })()}
                      <button
                        type="button"
                        onClick={() => assignClockToTarget('table', t.id, true)}
                        title="Asignar y abrir reloj para esta partida"
                        className="py-2.5 px-3 rounded-xl bg-[#141822] hover:bg-[#1D2332] border border-white/15 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <Clock className="w-3.5 h-3.5 text-[#E2BD6C]" />
                        <span className="hidden sm:inline">Reloj</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => joinTable(t.id)}
                        className={`flex-1 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer ${
                          isCurrent
                            ? 'bg-[#1D222E] hover:bg-[#252B3A] text-[#E2BD6C] border border-[#E2BD6C]/30'
                            : 'bg-rose-600 hover:bg-rose-500 text-white shadow-md shadow-rose-950/40'
                        }`}
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>
                          {isCurrent
                            ? 'Volver a la Mesa'
                            : t.mode === 'spin_go'
                              ? 'Girar Ruleta y Jugar'
                              : 'Entrar a la Mesa 3D'}
                        </span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {/* Tournaments List */}
      {tab === 'tournaments' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredTournaments.map((tour) => {
            const schedule = tour.blindSchedule ?? buildBlindSchedule(tour.smallBlind, tour.bigBlind, tour.speedLabel ?? 'Turbo');
            const firstLevel = schedule[0];
            const remainingMs =
              tour.isScheduled && tour.scheduledStartAt && tour.status === 'Abierto'
                ? Math.max(0, tour.scheduledStartAt - tournamentClockNow)
                : 0;
            const isImminent = tour.isScheduled && tour.status === 'Abierto' && remainingMs <= 60_000;
            const fillPct = Math.min(100, Math.round((tour.registeredCount / tour.maxPlayers) * 100));

            return (
              <article
                key={tour.id}
                className={`relative overflow-hidden rounded-2xl luxury-card border p-5 flex flex-col justify-between gap-4 transition-colors ${
                  tour.preRegisteredByUser
                    ? 'border-[#E2BD6C]/55'
                    : 'border-white/10 hover:border-white/20'
                }`}
              >
                <div className="relative z-10 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider mb-1">
                      <span className="px-2 py-0.5 rounded-md bg-rose-500/15 border border-rose-500/30 text-rose-300">
                        {tour.speedLabel ?? 'Turbo'}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-[#E2BD6C]/12 border border-[#E2BD6C]/30 text-[#E2BD6C] flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {schedule.length} niveles · c/{firstLevel.handsDuration} manos
                      </span>
                      {tour.isScheduled && tour.status === 'Abierto' && (
                        <span
                          className={`px-2 py-0.5 rounded-md border flex items-center gap-1 font-mono tabular-nums ${
                            isImminent
                              ? 'bg-rose-600/25 border-rose-400/60 text-rose-200 animate-pulse'
                              : 'bg-sky-500/15 border-sky-400/35 text-sky-300'
                          }`}
                        >
                          <CalendarClock className="w-3 h-3" />
                          {formatCountdownMs(remainingMs)}
                        </span>
                      )}
                    </div>
                    <h2 className="font-display text-lg font-bold text-white leading-snug">
                      {tour.name}
                    </h2>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                      <span className="text-[#E2BD6C] font-medium">{VARIANT_LABELS[tour.variant]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{tour.format}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1.5">
                      <span>{tour.leagueName}</span>
                      {tour.bubbleProtected && (
                        <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                          · <ShieldCheck className="w-3 h-3" /> Protec. Burbuja
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="-mr-3 -mt-2 shrink-0">
                    <GameCardArtwork mode="tournament" />
                  </div>
                </div>

                <div className="relative z-10 space-y-3.5">
                  <div className="pt-3 border-t border-white/10 grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-slate-500 block">Bote de Premios</span>
                      <span className="font-mono text-base font-bold text-[#E2BD6C] tabular-nums">
                        {tour.prizePoolPoints.toLocaleString('es-ES')} pts
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Inscripción</span>
                      <span className="font-mono text-base font-semibold text-white tabular-nums">
                        {tour.entryPoints === 0
                          ? 'Gratuita'
                          : `${tour.entryPoints.toLocaleString('es-ES')} pts`}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Cupo / Pila</span>
                      <span className="font-mono font-semibold text-slate-200 tabular-nums">
                        {tour.registeredCount}/{tour.maxPlayers} · {tour.startingStack.toLocaleString('es-ES')}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">
                        {tour.bountyPoints ? 'Bounty KO' : 'Ciegas / Elim.'}
                      </span>
                      <span className="font-semibold text-emerald-400 font-mono tabular-nums">
                        {tour.bountyPoints
                          ? `+${tour.bountyPoints} pts`
                          : `${firstLevel.smallBlind}/${firstLevel.bigBlind} · Auto KO`}
                      </span>
                    </div>
                  </div>

                  {/* Seat Occupancy Bar */}
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span>
                        {tour.preRegisteredByUser && !tour.joinedByUser
                          ? 'Tu asiento está reservado · Inicio automático'
                          : tour.isScheduled && tour.status === 'Abierto'
                            ? 'Sit & Go Programado · Alerta previa activa'
                            : 'Inicio inmediato al abrir mesa'}
                      </span>
                      <span className="font-mono text-slate-300 tabular-nums">{fillPct}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          tour.preRegisteredByUser ? 'bg-[#E2BD6C]' : 'bg-rose-500'
                        }`}
                        style={{ width: `${fillPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {canCreateOfficial && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTournament(tour);
                          setShowTournamentModal(true);
                        }}
                        title="Editar niveles, premios, fichas y botes de este torneo"
                        className="py-2 px-2.5 rounded-xl bg-[#161A24] hover:bg-[#1F2433] border border-[#E2BD6C]/35 text-[#F3D68A] text-xs font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer shrink-0"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Editar</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => assignClockToTarget('tournament', tour.id, true)}
                      title="Asignar y abrir reloj individual para este torneo"
                      className="py-2 px-2.5 rounded-xl bg-[#161A24] hover:bg-[#1F2433] border border-white/10 text-slate-200 text-xs font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer shrink-0"
                    >
                      <Clock className="w-3.5 h-3.5 text-[#E2BD6C]" />
                      <span>Reloj</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedStructureTour(tour)}
                      title="Vista rápida de niveles"
                      className="py-2 px-2 rounded-xl bg-[#161A24] hover:bg-[#1F2433] border border-white/10 text-slate-200 text-xs font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer shrink-0"
                    >
                      <ListOrdered className="w-3.5 h-3.5 text-[#E2BD6C]" />
                    </button>

                    <button
                      type="button"
                      onClick={() => copyRoomInvite(tour.inviteCode || tour.id, tour.name)}
                      title="Copiar enlace de invitación"
                      className="py-2 px-2 rounded-xl bg-[#161A24] hover:bg-[#1F2433] border border-white/10 text-[#E2BD6C] text-xs font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer shrink-0"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                    </button>

                    {(() => {
                      const activeTourStream = liveStreams.find(
                        (s) => s.isLive && s.targetType === 'tournament' && s.targetId === tour.id
                      );
                      if (!activeTourStream && !canStream) return null;
                      return (
                        <button
                          type="button"
                          onClick={() =>
                            activeTourStream
                              ? watchLiveStream(activeTourStream.id)
                              : openLiveStreamHub('my_games', {
                                  targetType: 'tournament',
                                  targetId: tour.id,
                                })
                          }
                          title={activeTourStream ? 'Ver streaming del torneo' : 'Transmitir torneo en vivo'}
                          className={`py-2 px-2.5 rounded-xl border text-xs font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer shrink-0 ${
                            activeTourStream
                              ? 'bg-rose-600 text-white border-rose-400'
                              : 'bg-[#161A24] hover:bg-[#1F2433] border-rose-500/35 text-rose-300'
                          }`}
                        >
                          <Radio className={`w-3.5 h-3.5 ${activeTourStream ? 'animate-pulse' : ''}`} />
                          <span>{activeTourStream ? 'En Vivo' : 'Transmitir'}</span>
                        </button>
                      );
                    })()}

                    {tour.isScheduled && tour.status === 'Abierto' && !tour.joinedByUser && (
                      <button
                        type="button"
                        onClick={() => toggleTournamentReminder(tour.id)}
                        title={tour.reminderEnabled ? 'Desactivar alerta previa' : 'Activar alerta 60s y 15s antes'}
                        className={`py-2 px-2.5 rounded-xl border text-xs font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer shrink-0 ${
                          tour.reminderEnabled
                            ? 'bg-emerald-600/20 border-emerald-400/50 text-emerald-300'
                            : 'bg-[#161A24] hover:bg-[#1F2433] border-white/10 text-slate-300'
                        }`}
                      >
                        {tour.reminderEnabled ? (
                          <BellRing className="w-3.5 h-3.5" />
                        ) : (
                          <Bell className="w-3.5 h-3.5" />
                        )}
                        <span className="hidden sm:inline">Alerta</span>
                      </button>
                    )}

                    {tour.isScheduled && tour.status === 'Abierto' && !tour.joinedByUser ? (
                      tour.preRegisteredByUser ? (
                        <div className="flex-1 flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => cancelTournamentPreReg(tour.id)}
                            className="py-2 px-2.5 rounded-xl bg-[#191D29] hover:bg-[#23293A] border border-white/15 text-slate-300 text-xs font-semibold cursor-pointer shrink-0"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={() => joinTournament(tour.id)}
                            className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>Entrar Ya</span>
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => preRegisterTournament(tour.id)}
                          className="flex-1 py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-rose-950/40"
                        >
                          <CalendarClock className="w-3.5 h-3.5" />
                          <span>Pre-inscribirse</span>
                        </button>
                      )
                    ) : (
                      <button
                        type="button"
                        onClick={() => joinTournament(tour.id)}
                        className="flex-1 py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-rose-950/40"
                      >
                        <Trophy className="w-3.5 h-3.5" />
                        <span>{tour.joinedByUser ? 'Abrir Mesa' : 'Inscribirse y Jugar'}</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Leagues List */}
      {tab === 'leagues' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {leagues.map((lg) => {
            const isJoined = Boolean(
              currentUser && (lg.joinedUserIds ?? []).includes(currentUser.id)
            );
            return (
              <article
                key={lg.id}
                className={`relative overflow-hidden rounded-2xl luxury-card border p-5 flex flex-col justify-between gap-4 ${
                  isJoined ? 'border-emerald-500/45' : 'border-white/10'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 text-xs text-slate-400">
                        <span>{lg.season}</span>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#E2BD6C] font-semibold">{lg.tier}</span>
                      </div>
                      <h2 className="font-display text-lg font-bold text-white mt-1.5">{lg.name}</h2>
                      <p className="text-xs text-slate-400 mt-0.5">{lg.leagueType}</p>
                    </div>
                    <div className="-mr-4 -mt-3 shrink-0 scale-90">
                      <GameCardArtwork mode="league" />
                    </div>
                  </div>

                  <div className="mt-4 pt-4 border-t border-white/10 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Fondo de Puntos</span>
                      <span className="font-mono font-bold text-[#E2BD6C] tabular-nums">
                        {lg.totalPrizePoints.toLocaleString('es-ES')} pts
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Multiplicador</span>
                      <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                        {lg.multiplier}x pts
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Líder actual</span>
                      <span className="font-semibold text-white">{lg.leaderName}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Competidores</span>
                      <span className="font-mono text-slate-200 tabular-nums flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-slate-400" />
                        {lg.activePlayersCount}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Cierre</span>
                      <span className="font-mono text-slate-300 tabular-nums">En {lg.endsInDays} días</span>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/10 space-y-2">
                  <button
                    type="button"
                    onClick={() => joinLeague(lg.id)}
                    className={`w-full py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      isJoined
                        ? 'bg-emerald-600/20 border border-emerald-500/40 text-emerald-300'
                        : 'bg-rose-600 hover:bg-rose-500 text-white'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{isJoined ? 'Inscrito en Liga' : 'Unirse a Liga'}</span>
                  </button>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setLeagueFilter(lg.name);
                        setTab('tables');
                      }}
                      className="py-1.5 px-2 rounded-lg bg-[#141822] hover:bg-[#1E2434] border border-white/10 text-[11px] font-semibold text-slate-200 cursor-pointer"
                    >
                      Ver Mesas
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveView('leaderboard')}
                      className="py-1.5 px-2 rounded-lg bg-[#141822] hover:bg-[#1E2434] border border-white/10 text-[11px] font-semibold text-[#E2BD6C] cursor-pointer"
                    >
                      Ranking
                    </button>
                  </div>
                  {canCreateOfficial && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingLeague(lg);
                        setShowLeagueModal(true);
                      }}
                      className="w-full py-1.5 px-2.5 rounded-lg bg-[#141822] hover:bg-[#1E2434] border border-[#E2BD6C]/30 text-[11px] font-semibold text-[#F3D68A] flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Editar · Puntos y Botes</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Table Creation Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 sm:p-4">
          <div className="w-full max-w-md rounded-2xl luxury-card border border-white/15 p-4 sm:p-6 shadow-2xl max-h-[92%] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <h2 className="font-display text-lg font-bold text-white">Nueva Mesa de Poker</h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                aria-label="Cerrar"
                className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="mt-4 space-y-4">
                <>
                  {/* Friendly vs Competitive Mode Selector */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-slate-300">
                      Economía de la Partida
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setTableIsFriendly(true);
                          setTableMode('mesa_libre');
                          setStartingStack(DEFAULT_FRIENDLY_POINTS);
                        }}
                        className={`p-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
                          tableIsFriendly || !canCreateOfficial
                            ? 'bg-emerald-500/15 border-emerald-400 text-white'
                            : 'bg-[#08090C] border-white/10 text-slate-400'
                        }`}
                      >
                        <span className="block text-xs font-bold text-emerald-300">
                          Partida Amistosa
                        </span>
                        <span className="block text-[10px] text-slate-400 mt-0.5">
                          20,000 pts gratuitos que se restablecen al salir.
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={!canCreateOfficial}
                        onClick={() => {
                          setTableIsFriendly(false);
                          setStartingStack(5000);
                        }}
                        className={`p-2.5 rounded-xl border text-left transition-colors ${
                          !canCreateOfficial
                            ? 'bg-[#08090C] border-white/5 text-slate-500 opacity-50 cursor-not-allowed'
                            : !tableIsFriendly
                              ? 'bg-[#E2BD6C]/15 border-[#E2BD6C] text-white cursor-pointer'
                              : 'bg-[#08090C] border-white/10 text-slate-400 cursor-pointer'
                        }`}
                      >
                        <span className="block text-xs font-bold text-[#F3D68A]">
                          Mesa Competitiva
                        </span>
                        <span className="block text-[10px] text-slate-400 mt-0.5">
                          {canCreateOfficial
                            ? 'Usa puntos reales y suma en liga.'
                            : 'Requiere Admin o Club Privado activo.'}
                        </span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Nombre de la mesa
                    </label>
                    <input
                      type="text"
                      required
                      value={tableName}
                      onChange={(e) => setTableName(e.target.value)}
                      placeholder={tableIsFriendly ? 'Ej. Amistosa Nocturna con Amigos' : 'Ej. Mesa Nocturna Omaha'}
                      className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:border-[#E2BD6C] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        Tipo de Sala
                      </label>
                      <select
                        value={tableIsFriendly || !canCreateOfficial ? 'mesa_libre' : tableMode}
                        disabled={tableIsFriendly || !canCreateOfficial}
                        onChange={(e) => setTableMode(e.target.value as TableMode)}
                        className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2.5 text-sm text-white focus:border-[#E2BD6C] focus:outline-none disabled:opacity-60"
                      >
                        <option value="mesa_libre">Mesa Libre</option>
                        <option value="fast_fold">Fast-Fold Zoom</option>
                        <option value="spin_go">Spin & Go 3-Max</option>
                        <option value="club_privado">Club Privado (Código)</option>
                      </select>
                    </div>
                    {tableMode === 'club_privado' && !tableIsFriendly && canCreateOfficial ? (
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1.5">
                          Código de Club
                        </label>
                        <input
                          type="text"
                          value={tableInviteCode}
                          onChange={(e) => setTableInviteCode(e.target.value)}
                          placeholder="Ej. CLUB-900"
                          className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2.5 text-sm text-white font-mono uppercase focus:border-[#E2BD6C] focus:outline-none"
                        />
                      </div>
                    ) : (
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1.5">
                          Capacidad
                        </label>
                        <select
                          value={!tableIsFriendly && tableMode === 'spin_go' ? 3 : maxSeats}
                          disabled={!tableIsFriendly && tableMode === 'spin_go'}
                          onChange={(e) => setMaxSeats(Number(e.target.value) as 2 | 3 | 6 | 8 | 9)}
                          className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2.5 text-sm text-white focus:border-[#E2BD6C] focus:outline-none disabled:opacity-60"
                        >
                          <option value={9}>Full Ring (9 Jugadores)</option>
                          <option value={8}>8 Jugadores</option>
                          <option value={6}>6-Max (6 Jugadores)</option>
                          <option value={3}>3-Max</option>
                          <option value={2}>Duelo 1v1 (2)</option>
                        </select>
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        Modalidad de Poker
                      </label>
                      <select
                        value={tableVariant}
                        onChange={(e) => setTableVariant(e.target.value as PokerGameVariant)}
                        className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2.5 text-sm text-white focus:border-[#E2BD6C] focus:outline-none"
                      >
                        <option value="texas_holdem">Texas Hold’em</option>
                        <option value="omaha">Omaha (4 Cartas)</option>
                        <option value="short_deck">Short Deck (6+)</option>
                        <option value="pineapple">Pineapple (3 Cartas)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        Tipo de Bote
                      </label>
                      <select
                        value={potStructure}
                        onChange={(e) => setPotStructure(e.target.value as PotLimitStructure)}
                        className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2.5 text-sm text-white focus:border-[#E2BD6C] focus:outline-none"
                      >
                        <option value="Sin Límite">Sin Límite</option>
                        <option value="Pot-Limit">Pot-Limit</option>
                        <option value="Ciegas Progresivas">Ciegas Progresivas</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        Ciegas (pts)
                      </label>
                      <select
                        value={blindsPreset}
                        onChange={(e) =>
                          setBlindsPreset(e.target.value as '25-50' | '50-100' | '100-200')
                        }
                        className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2.5 text-sm text-white focus:border-[#E2BD6C] focus:outline-none"
                      >
                        <option value="25-50">25 / 50 pts</option>
                        <option value="50-100">50 / 100 pts</option>
                        <option value="100-200">100 / 200 pts</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        Pila Inicial (pts)
                      </label>
                      <input
                        type="number"
                        min={1000}
                        max={50000}
                        step={500}
                        disabled={tableIsFriendly || !canCreateOfficial}
                        value={tableIsFriendly || !canCreateOfficial ? DEFAULT_FRIENDLY_POINTS : startingStack}
                        onChange={(e) => setStartingStack(Number(e.target.value))}
                        className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3.5 py-2.5 text-sm text-white font-mono focus:border-[#E2BD6C] focus:outline-none disabled:opacity-65"
                      />
                    </div>
                  </div>
                  {!tableIsFriendly && canCreateOfficial && (
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        Liga asociada
                      </label>
                      <select
                        value={selectedLeague}
                        onChange={(e) => setSelectedLeague(e.target.value)}
                        className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2.5 text-sm text-white focus:border-[#E2BD6C] focus:outline-none"
                      >
                        {leagues.map((l) => (
                          <option key={l.id} value={l.name}>
                            {l.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <label className="flex items-center justify-between gap-3 rounded-xl bg-[#0B0E14] border border-white/10 px-3.5 py-2.5 cursor-pointer">
                    <div>
                      <span className="block text-xs font-semibold text-white">
                        Completar asientos libres con Bots de práctica
                      </span>
                      <span className="block text-[11px] text-slate-400">
                        Desactívalo para salas exclusivas entre usuarios reales por invitación.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={tableAllowBotFill}
                      onChange={(e) => setTableAllowBotFill(e.target.checked)}
                      className="w-4 h-4 accent-rose-600 cursor-pointer shrink-0"
                    />
                  </label>
                </>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-[#1A1D26] text-slate-300 text-xs sm:text-sm font-medium hover:text-white cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs sm:text-sm font-semibold cursor-pointer"
                >
                  Confirmar y Crear
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Sit & Go Blind Schedule & Payout Structure Modal */}
      {selectedStructureTour && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 sm:p-4">
          <div className="w-full max-w-lg rounded-2xl luxury-card border border-[#E2BD6C]/35 p-4 sm:p-6 shadow-2xl max-h-[92%] overflow-y-auto space-y-4">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-white/10">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#E2BD6C] font-semibold">
                  Estructura Sit &amp; Go · {selectedStructureTour.speedLabel ?? 'Turbo'}
                </p>
                <h2 className="font-display text-lg font-bold text-white mt-0.5">
                  {selectedStructureTour.name}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {VARIANT_LABELS[selectedStructureTour.variant]} · Pila inicial{' '}
                  {selectedStructureTour.startingStack.toLocaleString('es-ES')} pts · Eliminación automática al llegar a 0 pts
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStructureTour(null)}
                aria-label="Cerrar estructura"
                className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-[#0A0C10] border border-white/10 p-3">
                <span className="text-slate-400 block">Distribución de Premios (ITM)</span>
                <div className="mt-1.5 space-y-1 font-mono text-slate-200">
                  {(selectedStructureTour.payoutDistribution ?? [65, 35]).map((pct, i) => (
                    <div key={i} className="flex items-center justify-between">
                      <span>{i + 1}.º Puesto ({pct}%)</span>
                      <span className="text-[#E2BD6C] font-bold">
                        {Math.round((selectedStructureTour.prizePoolPoints * pct) / 100).toLocaleString('es-ES')} pts
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-xl bg-[#0A0C10] border border-white/10 p-3">
                <span className="text-slate-400 block">Reglas de Eliminación</span>
                <p className="mt-1.5 text-[11px] text-slate-300 leading-relaxed">
                  Al quedar en 0 pts el asiento se marca como <strong className="text-rose-400">ELIMINADO</strong> y no vuelve a recibir cartas. El campeón se corona automáticamente al quedar un único sobreviviente.
                </p>
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-white/10 bg-[#0A0C10]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#12151E] text-slate-400 text-[11px] uppercase tracking-wider">
                  <tr>
                    <th className="py-2.5 px-3">Nivel</th>
                    <th className="py-2.5 px-3">Ciega Peq.</th>
                    <th className="py-2.5 px-3">Ciega Grande</th>
                    <th className="py-2.5 px-3">Ante</th>
                    <th className="py-2.5 px-3 text-right">Avance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-mono">
                  {(
                    selectedStructureTour.blindSchedule ??
                    buildBlindSchedule(
                      selectedStructureTour.smallBlind,
                      selectedStructureTour.bigBlind,
                      selectedStructureTour.speedLabel ?? 'Turbo'
                    )
                  ).map((lvl) => (
                    <tr key={lvl.level} className="hover:bg-white/[0.03]">
                      <td className="py-2 px-3 font-bold text-[#E2BD6C]">Nvl {lvl.level}</td>
                      <td className="py-2 px-3 text-slate-200">{lvl.smallBlind}</td>
                      <td className="py-2 px-3 text-white font-semibold">{lvl.bigBlind}</td>
                      <td className="py-2 px-3 text-emerald-400">{lvl.ante > 0 ? lvl.ante : '—'}</td>
                      <td className="py-2 px-3 text-right text-slate-400">{lvl.handsDuration} manos</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              {canCreateOfficial && (
                <button
                  type="button"
                  onClick={() => {
                    const tourToEdit = selectedStructureTour;
                    setSelectedStructureTour(null);
                    setEditingTournament(tourToEdit);
                    setShowTournamentModal(true);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#151A25] border border-[#E2BD6C]/40 text-[#F3D68A] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Editar Estructura</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedStructureTour(null)}
                className="px-4 py-2 rounded-xl bg-[#1A1D26] text-slate-300 text-xs font-medium hover:text-white cursor-pointer"
              >
                Cerrar
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = selectedStructureTour.id;
                  setSelectedStructureTour(null);
                  joinTournament(id);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Trophy className="w-3.5 h-3.5" />
                <span>{selectedStructureTour.joinedByUser ? 'Abrir Mesa' : 'Inscribirse y Jugar'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Integrated Per-Tournament Config Modal */}
      <TournamentStructureModal
        open={showTournamentModal}
        initialTournament={editingTournament}
        onClose={() => {
          setShowTournamentModal(false);
          setEditingTournament(null);
        }}
      />

      {/* Integrated Per-League Manager Modal */}
      <LeagueManagerModal
        open={showLeagueModal}
        initialLeague={editingLeague}
        onClose={() => {
          setShowLeagueModal(false);
          setEditingLeague(null);
        }}
      />
    </section>
  );
};
