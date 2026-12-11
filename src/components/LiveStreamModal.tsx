import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Clock,
  Copy,
  Crown,
  Eye,
  EyeOff,
  Flame,
  Gamepad2,
  Globe,
  KeyRound,
  Lock,
  Play,
  Radio,
  Search,
  Send,
  Settings2,
  ShieldCheck,
  Sparkles,
  StopCircle,
  Trophy,
  Unlock,
  Users,
  Video,
  X,
} from 'lucide-react';
import { usePokerApp } from '../context/PokerAppContext';
import { Card, LiveStreamSession } from '../types/poker';
import { canBroadcastLiveStream } from '../utils/authCrypto';
import { VARIANT_LABELS } from '../utils/pokerEngine';
import { formatClockMMSS } from './clock/clockDefaults';

function rankLabel(rank: number): string {
  if (rank === 14) return 'A';
  if (rank === 13) return 'K';
  if (rank === 12) return 'Q';
  if (rank === 11) return 'J';
  return String(rank);
}

function suitSymbol(suit: Card['suit']): { symbol: string; isRed: boolean } {
  if (suit === 'hearts') return { symbol: '♥', isRed: true };
  if (suit === 'diamonds') return { symbol: '♦', isRed: true };
  if (suit === 'clubs') return { symbol: '♣', isRed: false };
  return { symbol: '♠', isRed: false };
}

const STREAM_REACTIONS = [
  { emoji: '🔥', label: 'Fuego' },
  { emoji: '👑', label: 'Crack' },
  { emoji: '💥', label: 'All-In' },
  { emoji: '👏', label: 'GG' },
  { emoji: '💎', label: 'Diamante' },
];

const StreamCardChip: React.FC<{ card?: Card; hidden?: boolean }> = ({ card, hidden }) => {
  if (hidden || !card) {
    return (
      <div className="w-9 h-12 rounded-lg bg-gradient-to-br from-[#9F1239] to-[#4C0519] border border-[#E2BD6C]/50 flex items-center justify-center shadow-md">
        <span className="text-[10px] font-display font-bold text-[#F3D68A]">B</span>
      </div>
    );
  }
  const { symbol, isRed } = suitSymbol(card.suit);
  return (
    <div className="w-9 h-12 rounded-lg bg-white border border-slate-300 flex flex-col items-center justify-center shadow-md font-mono font-bold leading-none">
      <span className={`text-xs ${isRed ? 'text-rose-600' : 'text-slate-900'}`}>
        {rankLabel(card.rank)}
      </span>
      <span className={`text-xs ${isRed ? 'text-rose-600' : 'text-slate-900'}`}>{symbol}</span>
    </div>
  );
};

export const LiveStreamModal: React.FC = () => {
  const {
    currentUser,
    tables,
    tournaments,
    openTableSummaries,
    activeTable,
    liveStreams,
    activeStreamId,
    isStreamHubOpen,
    streamHubTab,
    preselectedStreamTarget,
    unlockedStreamIds,
    openLiveStreamHub,
    closeLiveStreamViewer,
    startLiveStream,
    updateLiveStreamSettings,
    stopLiveStream,
    toggleStreamHideHoleCards,
    watchLiveStream,
    verifyAndWatchStream,
    sendStreamChatMessage,
    sendStreamReaction,
    copyStreamLink,
    getStreamStateForSession,
  } = usePokerApp();

  const [marketFilter, setMarketFilter] = useState<'all' | 'public' | 'private'>('all');
  const [marketSearch, setMarketSearch] = useState('');
  const [unlockTargetId, setUnlockTargetId] = useState<string | null>(null);
  const [unlockPasswordInput, setUnlockPasswordInput] = useState('');
  const [unlockError, setUnlockError] = useState(false);

  // My Games Go-Live configurator state
  const [selectedTargetKey, setSelectedTargetKey] = useState<string>('');
  const [configTitle, setConfigTitle] = useState('');
  const [configHideCards, setConfigHideCards] = useState(true);
  const [configRequiresPwd, setConfigRequiresPwd] = useState(false);
  const [configPassword, setConfigPassword] = useState('');
  const [configError, setConfigError] = useState<string | null>(null);

  // Live host settings inline editor inside viewer
  const [showHostSettings, setShowHostSettings] = useState(false);
  const [editStreamTitle, setEditStreamTitle] = useState('');
  const [editRequiresPwd, setEditRequiresPwd] = useState(false);
  const [editStreamPwd, setEditStreamPwd] = useState('');

  const [chatText, setChatText] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeLiveStreams = useMemo(
    () => liveStreams.filter((s) => s.isLive),
    [liveStreams]
  );

  const stream = useMemo(
    () => liveStreams.find((s) => s.id === activeStreamId) ?? null,
    [liveStreams, activeStreamId]
  );

  // Sync unlock target if watchLiveStream routed a password-locked stream to market
  useEffect(() => {
    if (!isStreamHubOpen || !stream || !currentUser) return;
    const isHost = stream.hostUserId === currentUser.id;
    const unlocked = unlockedStreamIds.includes(stream.id);
    if (streamHubTab === 'market' && stream.requiresPassword && !isHost && !unlocked) {
      setUnlockTargetId(stream.id);
      setUnlockPasswordInput('');
      setUnlockError(false);
    }
  }, [isStreamHubOpen, stream, streamHubTab, currentUser, unlockedStreamIds]);

  // Build personal broadcast candidates ("Mis Partidas para Transmitir")
  const myBroadcastTargets = useMemo(() => {
    if (!currentUser) return [];
    const openIds = new Set(openTableSummaries.map((o) => o.table.id));
    openIds.add(activeTable.id);

    const items: {
      key: string;
      targetType: 'table' | 'tournament';
      targetId: string;
      name: string;
      subtitle: string;
      variant: LiveStreamSession['variant'];
      isPriority: boolean;
      activeStream: LiveStreamSession | null;
    }[] = [];

    for (const t of tables) {
      const isMineOrJoined =
        t.hostUserId === currentUser.id ||
        t.createdBy === currentUser.username ||
        openIds.has(t.id) ||
        Boolean(t.joinedUsers?.some((u) => u.userId === currentUser.id)) ||
        t.mode === 'club_privado';
      if (!isMineOrJoined) continue;
      const existing =
        activeLiveStreams.find((s) => s.targetType === 'table' && s.targetId === t.id) ?? null;
      items.push({
        key: `table:${t.id}`,
        targetType: 'table',
        targetId: t.id,
        name: t.name,
        subtitle: `${VARIANT_LABELS[t.variant]} · ${t.smallBlind}/${t.bigBlind} pts${
          t.clubId ? ' · Club Privado' : ''
        }`,
        variant: t.variant,
        isPriority: t.id === activeTable.id || openIds.has(t.id),
        activeStream: existing,
      });
    }

    for (const tour of tournaments) {
      const isMineOrJoined =
        tour.hostUserId === currentUser.id ||
        tour.joinedByUser ||
        tour.preRegisteredByUser ||
        Boolean(tour.registeredUsers?.some((u) => u.userId === currentUser.id));
      if (!isMineOrJoined) continue;
      const existing =
        activeLiveStreams.find((s) => s.targetType === 'tournament' && s.targetId === tour.id) ??
        null;
      items.push({
        key: `tournament:${tour.id}`,
        targetType: 'tournament',
        targetId: tour.id,
        name: tour.name,
        subtitle: `Torneo ${tour.format} · Bolsa ${tour.prizePoolPoints.toLocaleString('es-ES')} pts`,
        variant: tour.variant,
        isPriority: Boolean(tour.joinedByUser),
        activeStream: existing,
      });
    }

    return items.sort((a, b) => Number(b.isPriority) - Number(a.isPriority));
  }, [currentUser, tables, tournaments, openTableSummaries, activeTable.id, activeLiveStreams]);

  useEffect(() => {
    if (!isStreamHubOpen) return;
    if (preselectedStreamTarget) {
      const key = `${preselectedStreamTarget.targetType}:${preselectedStreamTarget.targetId}`;
      setSelectedTargetKey(key);
      const found = myBroadcastTargets.find((i) => i.key === key);
      if (found) {
        setConfigTitle(`Arena Live · ${found.name}`);
      }
      return;
    }
    if (!selectedTargetKey && myBroadcastTargets.length > 0) {
      setSelectedTargetKey(myBroadcastTargets[0].key);
      setConfigTitle(`Arena Live · ${myBroadcastTargets[0].name}`);
    }
  }, [isStreamHubOpen, preselectedStreamTarget, myBroadcastTargets, selectedTargetKey]);

  const filteredMarketStreams = useMemo(() => {
    const q = marketSearch.trim().toLowerCase();
    return activeLiveStreams.filter((s) => {
      if (marketFilter === 'public' && s.requiresPassword) return false;
      if (marketFilter === 'private' && !s.requiresPassword) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.tableName.toLowerCase().includes(q) ||
        s.hostUsername.toLowerCase().includes(q)
      );
    });
  }, [activeLiveStreams, marketFilter, marketSearch]);

  const publicCount = useMemo(
    () => activeLiveStreams.filter((s) => !s.requiresPassword).length,
    [activeLiveStreams]
  );
  const privateCount = useMemo(
    () => activeLiveStreams.filter((s) => Boolean(s.requiresPassword)).length,
    [activeLiveStreams]
  );
  const myHostedStreams = useMemo(
    () =>
      currentUser
        ? activeLiveStreams.filter((s) => s.hostUserId === currentUser.id)
        : [],
    [activeLiveStreams, currentUser]
  );

  if (!isStreamHubOpen || !currentUser) return null;

  const canStream = canBroadcastLiveStream(currentUser);
  const effectiveHubTab = !canStream && streamHubTab === 'my_games' ? 'market' : streamHubTab;
  const isHost = Boolean(stream && stream.hostUserId === currentUser.id);
  const canViewStream = Boolean(
    stream &&
      (!stream.requiresPassword || isHost || unlockedStreamIds.includes(stream.id))
  );
  const streamState = stream ? getStreamStateForSession(stream) : null;
  const otherActiveStreams = activeLiveStreams.filter((s) => s.id !== stream?.id);
  const recentReactions = (stream?.reactions ?? []).slice(-6);

  const handleCopy = (id: string) => {
    copyStreamLink(id);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 1800);
  };

  const handleSelectCandidate = (key: string, name: string) => {
    setSelectedTargetKey(key);
    setConfigTitle(`Arena Live · ${name}`);
    setConfigError(null);
  };

  const handleLaunchMyStream = (e: React.FormEvent) => {
    e.preventDefault();
    const target = myBroadcastTargets.find((i) => i.key === selectedTargetKey) ?? myBroadcastTargets[0];
    if (!target) return;

    if (configRequiresPwd && configPassword.trim().length < 3) {
      setConfigError('Ingresa una contraseña de al menos 3 caracteres para el stream privado.');
      return;
    }
    setConfigError(null);

    startLiveStream({
      targetType: target.targetType,
      targetId: target.targetId,
      title: configTitle.trim() || `Arena Live · ${target.name}`,
      hideHostHoleCards: configHideCards,
      requiresPassword: configRequiresPwd,
      streamPassword: configRequiresPwd ? configPassword.trim() : undefined,
    });
  };

  const handleAttemptUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockTargetId) return;
    const ok = verifyAndWatchStream(unlockTargetId, unlockPasswordInput);
    if (ok) {
      setUnlockTargetId(null);
      setUnlockPasswordInput('');
      setUnlockError(false);
    } else {
      setUnlockError(true);
    }
  };

  const handleOpenStreamCard = (item: LiveStreamSession) => {
    const itemIsHost = item.hostUserId === currentUser.id;
    const isUnlocked = unlockedStreamIds.includes(item.id);
    if (item.requiresPassword && !itemIsHost && !isUnlocked) {
      setUnlockTargetId(item.id);
      setUnlockPasswordInput('');
      setUnlockError(false);
      return;
    }
    watchLiveStream(item.id);
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stream || !chatText.trim()) return;
    sendStreamChatMessage(stream.id, chatText);
    setChatText('');
  };

  const openEditHostStream = () => {
    if (!stream) return;
    setEditStreamTitle(stream.title);
    setEditRequiresPwd(Boolean(stream.requiresPassword));
    setEditStreamPwd(stream.streamPassword ?? '');
    setShowHostSettings((v) => !v);
  };

  const saveHostStreamSettings = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stream) return;
    updateLiveStreamSettings(stream.id, {
      title: editStreamTitle,
      requiresPassword: editRequiresPwd,
      streamPassword: editRequiresPwd ? editStreamPwd : undefined,
    });
    setShowHostSettings(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-2 sm:p-4">
      <div className="relative w-full max-w-6xl rounded-2xl bg-[#07090F] border border-rose-500/40 shadow-[0_0_50px_rgba(225,29,72,0.22)] max-h-[92%] flex flex-col overflow-hidden">
        {/* Gamer Top霓虹 Accent Rail */}
        <div className="h-1 w-full bg-gradient-to-r from-rose-600 via-[#E2BD6C] to-cyan-400 shrink-0" />

        {/* Studio Navigation Header */}
        <div className="px-4 py-3 border-b border-white/10 bg-[#0B0E17] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-600 to-rose-900 border border-rose-400/50 flex items-center justify-center shadow-[0_0_16px_rgba(225,29,72,0.45)] shrink-0">
              <Radio className={`w-4 h-4 text-white ${activeLiveStreams.length > 0 ? 'animate-pulse' : ''}`} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-sm sm:text-base font-extrabold tracking-wide text-white uppercase">
                  Bunker Live Studio
                </h2>
                <span className="px-2 py-0.5 rounded bg-rose-600/20 border border-rose-500/40 text-[10px] font-mono font-bold text-rose-300">
                  {activeLiveStreams.length} EN VIVO
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                Mercado de transmisiones en directo, salas con contraseña y consola gamer personal.
              </p>
            </div>
          </div>

          {/* Primary Studio Flow Switcher */}
          <div className="flex flex-wrap items-center gap-1.5 bg-[#07090F] p-1 rounded-xl border border-white/10">
            <button
              type="button"
              onClick={() => openLiveStreamHub('market')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                effectiveHubTab === 'market'
                  ? 'bg-gradient-to-r from-rose-600 to-rose-500 text-white shadow-[0_0_14px_rgba(225,29,72,0.4)]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Mercado Live ({activeLiveStreams.length})</span>
            </button>

            {canStream ? (
              <button
                type="button"
                onClick={() => openLiveStreamHub('my_games')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                  effectiveHubTab === 'my_games'
                    ? 'bg-gradient-to-r from-[#E2BD6C] to-amber-500 text-slate-950 shadow-[0_0_14px_rgba(226,189,108,0.35)]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Gamepad2 className="w-3.5 h-3.5" />
                <span>Mis Partidas ({myHostedStreams.length > 0 ? `${myHostedStreams.length} Live` : myBroadcastTargets.length})</span>
              </button>
            ) : (
              <span className="px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/10 text-[10px] font-semibold text-slate-300 flex items-center gap-1">
                <Eye className="w-3 h-3 text-cyan-400" />
                <span>Modo Espectador</span>
              </span>
            )}

            {stream && canViewStream && (
              <button
                type="button"
                onClick={() => openLiveStreamHub('viewer')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                  effectiveHubTab === 'viewer'
                    ? 'bg-gradient-to-r from-cyan-500 to-emerald-500 text-slate-950 shadow-[0_0_14px_rgba(6,182,212,0.35)]'
                    : 'text-cyan-300 hover:text-white'
                }`}
              >
                <Video className="w-3.5 h-3.5" />
                <span>Arena Activa</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={closeLiveStreamViewer}
            aria-label="Cerrar estudio de streaming"
            className="p-2 rounded-xl bg-[#131826] hover:bg-white/10 border border-white/10 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body Content by Studio Flow */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* ==============================================================
              TAB 1: MERCADO DE STREAMS EN VIVO (PÚBLICOS VS CON CONTRASEÑA)
             ============================================================== */}
          {effectiveHubTab === 'market' && (
            <div className="space-y-4">
              {/* Filter Bar: All / Public (Sin Contraseña) / Private (Con Contraseña) + Search */}
              <div className="rounded-xl bg-[#0C101B] border border-white/10 p-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMarketFilter('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                      marketFilter === 'all'
                        ? 'bg-white/12 border-[#E2BD6C]/60 text-white'
                        : 'bg-[#080B12] border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    Todos ({activeLiveStreams.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setMarketFilter('public')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 cursor-pointer transition-colors ${
                      marketFilter === 'public'
                        ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                        : 'bg-[#080B12] border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    <Unlock className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Sin Contraseña ({publicCount})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMarketFilter('private')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 cursor-pointer transition-colors ${
                      marketFilter === 'private'
                        ? 'bg-amber-500/20 border-amber-400/60 text-amber-200'
                        : 'bg-[#080B12] border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    <Lock className="w-3.5 h-3.5 text-amber-400" />
                    <span>Con Contraseña ({privateCount})</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative flex-1 md:w-64">
                    <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={marketSearch}
                      onChange={(e) => setMarketSearch(e.target.value)}
                      placeholder="Buscar streamer, mesa o torneo..."
                      className="w-full rounded-xl bg-[#07090F] border border-white/10 pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-rose-500 focus:outline-none"
                    />
                  </div>
                  {canStream && (
                    <button
                      type="button"
                      onClick={() => openLiveStreamHub('my_games')}
                      className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer shadow-lg shadow-rose-950/40"
                    >
                      <Radio className="w-3.5 h-3.5" />
                      <span>Transmitir Mi Partida</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Password Unlock Inline Panel */}
              {unlockTargetId && (() => {
                const lockedStream = activeLiveStreams.find((s) => s.id === unlockTargetId);
                if (!lockedStream) return null;
                return (
                  <form
                    onSubmit={handleAttemptUnlock}
                    className="rounded-xl bg-gradient-to-r from-[#1A1308] via-[#121622] to-[#1A0D14] border border-amber-400/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xl"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center shrink-0">
                        <KeyRound className="w-5 h-5 text-amber-300" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-amber-200">
                          Stream Privado · {lockedStream.title}
                        </p>
                        <p className="text-[11px] text-slate-300 truncate">
                          Anfitrión: {lockedStream.hostUsername} · Ingresa la contraseña de acceso para entrar a la arena.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <input
                        type="password"
                        autoFocus
                        value={unlockPasswordInput}
                        onChange={(e) => {
                          setUnlockPasswordInput(e.target.value);
                          setUnlockError(false);
                        }}
                        placeholder="Contraseña..."
                        className={`w-40 rounded-xl bg-[#07090F] border px-3 py-2 text-xs text-white focus:outline-none ${
                          unlockError ? 'border-rose-500' : 'border-amber-400/40 focus:border-amber-300'
                        }`}
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                      >
                        Entrar
                      </button>
                      <button
                        type="button"
                        onClick={() => setUnlockTargetId(null)}
                        className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </form>
                );
              })()}

              {/* Stream Marketplace Grid */}
              {filteredMarketStreams.length === 0 ? (
                <div className="rounded-2xl bg-[#0B0E17] border border-dashed border-white/15 p-10 text-center space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-rose-600/15 border border-rose-500/35 flex items-center justify-center mx-auto">
                    <Radio className="w-7 h-7 text-rose-400" />
                  </div>
                  <h3 className="font-display text-base font-bold text-white">
                    {activeLiveStreams.length === 0
                      ? 'No hay transmisiones activas en este momento'
                      : 'Sin resultados para este filtro'}
                  </h3>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    {canStream
                      ? 'Abre una transmisión pública o privada con contraseña desde tu menú personal de partidas para aparecer en el Mercado Live.'
                      : 'Cuando un Admin o Club Privado activo inicie una transmisión pública o con contraseña podrás verla aquí en tiempo real.'}
                  </p>
                  {canStream && (
                    <button
                      type="button"
                      onClick={() => openLiveStreamHub('my_games')}
                      className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Gamepad2 className="w-4 h-4" />
                      <span>Ir a Mis Partidas para Transmitir</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {filteredMarketStreams.map((item) => {
                    const itemState = getStreamStateForSession(item);
                    const isUnlocked =
                      !item.requiresPassword ||
                      item.hostUserId === currentUser.id ||
                      unlockedStreamIds.includes(item.id);
                    const potPts = itemState.game?.pot ?? 0;

                    return (
                      <div
                        key={item.id}
                        className={`group rounded-2xl border p-4 bg-gradient-to-b from-[#111625] to-[#090C14] flex flex-col justify-between gap-3 transition-all hover:border-rose-500/60 ${
                          item.requiresPassword
                            ? 'border-amber-500/35'
                            : 'border-cyan-500/25'
                        }`}
                      >
                        <div className="space-y-2.5">
                          {/* Top Badges */}
                          <div className="flex items-center justify-between gap-2">
                            <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                              LIVE
                            </span>

                            <div className="flex items-center gap-1.5">
                              {item.requiresPassword ? (
                                <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/45 text-[10px] font-bold text-amber-300 flex items-center gap-1">
                                  <Lock className="w-2.5 h-2.5" />
                                  <span>Con Contraseña</span>
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/45 text-[10px] font-bold text-emerald-300 flex items-center gap-1">
                                  <Unlock className="w-2.5 h-2.5" />
                                  <span>Público</span>
                                </span>
                              )}
                              <span className="px-2 py-0.5 rounded bg-black/50 border border-white/10 text-[10px] font-mono text-slate-200 flex items-center gap-1">
                                <Eye className="w-3 h-3 text-cyan-400" />
                                {item.viewerCount}
                              </span>
                            </div>
                          </div>

                          {/* Title & Table */}
                          <div>
                            <h3 className="font-display text-sm font-bold text-white line-clamp-1 group-hover:text-[#F3D68A] transition-colors">
                              {item.title}
                            </h3>
                            <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                              {item.targetType === 'tournament' ? '🏆 Torneo' : '♠ Mesa'} · {item.tableName}
                            </p>
                          </div>

                          {/* Streamer & Telemetry */}
                          <div className="rounded-xl bg-[#070A11] border border-white/8 p-2.5 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-7 h-7 rounded-lg text-[10px] font-bold text-white flex items-center justify-center shrink-0 ring-1 ring-white/20"
                                style={{ backgroundColor: item.hostColor }}
                              >
                                {item.hostInitials}
                              </span>
                              <div className="min-w-0">
                                <span className="text-xs font-semibold text-white block truncate">
                                  {item.hostUsername}
                                </span>
                                <span className="text-[10px] text-cyan-300 block">
                                  {VARIANT_LABELS[item.variant]}
                                </span>
                              </div>
                            </div>

                            <div className="text-right font-mono shrink-0">
                              <span className="text-[9px] uppercase text-slate-500 block">Bote</span>
                              <span className="text-xs font-bold text-[#F3D68A]">
                                {potPts.toLocaleString('es-ES')}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => handleOpenStreamCard(item)}
                            className={`flex-1 py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                              item.requiresPassword && !isUnlocked
                                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                                : 'bg-rose-600 hover:bg-rose-500 text-white'
                            }`}
                          >
                            {item.requiresPassword && !isUnlocked ? (
                              <>
                                <KeyRound className="w-3.5 h-3.5" />
                                <span>Desbloquear Stream</span>
                              </>
                            ) : (
                              <>
                                <Play className="w-3.5 h-3.5" />
                                <span>Ver Arena en Vivo</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleCopy(item.id)}
                            title="Copiar enlace de espectador"
                            className="p-2 rounded-xl bg-[#131826] hover:bg-[#1B2235] border border-white/10 text-[#E2BD6C] cursor-pointer"
                          >
                            {copiedId === item.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ==============================================================
              TAB 2: MIS PARTIDAS PARA TRANSMITIR (MENU PERSONAL GAMER)
             ============================================================== */}
          {effectiveHubTab === 'my_games' && canStream && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Left: User's Tables & Tournaments List */}
              <div className="lg:col-span-7 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-display text-sm font-bold text-white">
                      Tus Partidas y Torneos Disponibles ({myBroadcastTargets.length})
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Selecciona una sala o torneo propio para emitir en el Mercado Live (público o privado con clave).
                    </p>
                  </div>
                </div>

                {myBroadcastTargets.length === 0 ? (
                  <div className="rounded-xl bg-[#0B0E17] border border-white/10 p-6 text-center text-xs text-slate-400">
                    Únete o crea una mesa o torneo en la pestaña Salas para transmitirlo aquí.
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                    {myBroadcastTargets.map((item) => {
                      const isSelected = selectedTargetKey === item.key;
                      const live = item.activeStream;
                      return (
                        <div
                          key={item.key}
                          onClick={() => handleSelectCandidate(item.key, item.name)}
                          className={`rounded-xl border p-3.5 transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                            isSelected
                              ? 'bg-[#131828] border-[#E2BD6C] shadow-lg shadow-black/40'
                              : 'bg-[#0B0F19] border-white/10 hover:border-white/25'
                          }`}
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="px-2 py-0.5 rounded bg-white/8 text-[10px] font-bold text-cyan-300 uppercase">
                                {item.targetType === 'tournament' ? 'Torneo' : 'Mesa'}
                              </span>
                              {item.isPriority && (
                                <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-semibold text-emerald-300">
                                  En Sesión
                                </span>
                              )}
                              {live && (
                                <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold flex items-center gap-1">
                                  <Radio className="w-2.5 h-2.5 animate-pulse" />
                                  {live.requiresPassword ? 'LIVE 🔐' : 'LIVE'}
                                </span>
                              )}
                            </div>
                            <h4 className="font-display text-sm font-bold text-white truncate">
                              {item.name}
                            </h4>
                            <p className="text-[11px] text-slate-400 truncate">{item.subtitle}</p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {live ? (
                              <>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    watchLiveStream(live.id);
                                  }}
                                  className="px-3 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                                >
                                  Abrir Arena
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    stopLiveStream(live.id);
                                  }}
                                  className="px-3 py-1.5 rounded-xl bg-rose-950/70 hover:bg-rose-600 border border-rose-500/40 text-rose-200 hover:text-white text-xs font-semibold cursor-pointer"
                                >
                                  Detener
                                </button>
                              </>
                            ) : (
                              <span
                                className={`px-3 py-1.5 rounded-xl border text-xs font-semibold ${
                                  isSelected
                                    ? 'bg-[#E2BD6C]/20 border-[#E2BD6C] text-[#F3D68A]'
                                    : 'bg-white/5 border-white/10 text-slate-300'
                                }`}
                              >
                                {isSelected ? 'Seleccionada' : 'Elegir'}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Right: Broadcast Setup & Privacy Configurator */}
              <form
                onSubmit={handleLaunchMyStream}
                className="lg:col-span-5 rounded-2xl bg-[#0C101B] border border-rose-500/35 p-4 space-y-4 h-fit"
              >
                <div className="flex items-center gap-2 pb-2.5 border-b border-white/10">
                  <Sparkles className="w-4 h-4 text-rose-400" />
                  <h3 className="font-display text-sm font-bold text-white">
                    Configurar Emisión en Directo
                  </h3>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Título del Stream
                  </label>
                  <input
                    type="text"
                    required
                    value={configTitle}
                    onChange={(e) => setConfigTitle(e.target.value)}
                    placeholder="Ej. Final Nocturna Texas Hold'em · High Stakes"
                    className="w-full rounded-xl bg-[#07090F] border border-white/10 px-3 py-2 text-xs text-white focus:border-rose-500 focus:outline-none"
                  />
                </div>

                {/* Public vs Password-Protected Toggle */}
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-slate-300">
                    Privacidad de Acceso en el Mercado
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setConfigRequiresPwd(false);
                        setConfigError(null);
                      }}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        !configRequiresPwd
                          ? 'bg-emerald-500/15 border-emerald-400 text-white'
                          : 'bg-[#07090F] border-white/10 text-slate-400'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold">
                        <Unlock className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Público</span>
                      </div>
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        Cualquier jugador puede entrar sin clave.
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setConfigRequiresPwd(true);
                        setConfigError(null);
                      }}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        configRequiresPwd
                          ? 'bg-amber-500/15 border-amber-400 text-white'
                          : 'bg-[#07090F] border-white/10 text-slate-400'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold">
                        <Lock className="w-3.5 h-3.5 text-amber-400" />
                        <span>Con Contraseña</span>
                      </div>
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        Requiere clave secreta para espectar.
                      </span>
                    </button>
                  </div>

                  {configRequiresPwd && (
                    <div className="pt-1">
                      <label className="block text-[11px] font-medium text-amber-200 mb-1">
                        Contraseña de Espectadores
                      </label>
                      <input
                        type="text"
                        value={configPassword}
                        onChange={(e) => {
                          setConfigPassword(e.target.value);
                          setConfigError(null);
                        }}
                        placeholder="Ej. VIP2026"
                        className="w-full rounded-xl bg-[#07090F] border border-amber-400/45 px-3 py-2 text-xs font-mono text-white focus:border-amber-300 focus:outline-none"
                      />
                    </div>
                  )}
                </div>

                {/* Anti-Ghosting Option */}
                <label className="flex items-center justify-between gap-3 rounded-xl bg-[#07090F] border border-white/10 px-3 py-2.5 cursor-pointer">
                  <div>
                    <span className="block text-xs font-semibold text-white flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                      Protección Anti-Ghosting
                    </span>
                    <span className="block text-[10px] text-slate-400">
                      Oculta tus cartas propias a espectadores hasta el Showdown.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={configHideCards}
                    onChange={(e) => setConfigHideCards(e.target.checked)}
                    className="w-4 h-4 accent-emerald-500 cursor-pointer shrink-0"
                  />
                </label>

                {configError && (
                  <p className="text-xs text-rose-400 bg-rose-950/40 border border-rose-500/35 rounded-lg px-3 py-2">
                    {configError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={myBroadcastTargets.length === 0}
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-rose-600 to-rose-500 hover:from-rose-500 hover:to-rose-400 text-white text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-rose-950/50 cursor-pointer disabled:opacity-40"
                >
                  <Radio className="w-4 h-4" />
                  <span>Iniciar Streaming en Vivo</span>
                </button>
              </form>
            </div>
          )}

          {/* ==============================================================
              TAB 3: ARENA GAMER EN VIVO (ESPECTADOR / STREAMER HUD)
             ============================================================== */}
          {effectiveHubTab === 'viewer' && stream && canViewStream && (
            <div className="space-y-3">
              {/* Broadcast Esports HUD Strip */}
              <div className="rounded-xl bg-gradient-to-r from-[#140A12] via-[#0E1322] to-[#0A1618] border border-rose-500/35 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-extrabold uppercase tracking-widest flex items-center gap-1.5 shrink-0 shadow-[0_0_12px_rgba(225,29,72,0.5)]">
                    <span className="w-2 h-2 rounded-full bg-white animate-ping" />
                    ON AIR
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-sm sm:text-base font-extrabold text-white truncate">
                        {stream.title}
                      </h3>
                      {stream.requiresPassword ? (
                        <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/45 text-[10px] font-bold text-amber-300 flex items-center gap-1">
                          <Lock className="w-2.5 h-2.5" />
                          Privado
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/45 text-[10px] font-bold text-emerald-300 flex items-center gap-1">
                          <Unlock className="w-2.5 h-2.5" />
                          Público
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 flex flex-wrap items-center gap-2">
                      <span className="text-white font-semibold">{stream.hostUsername}</span>
                      <span>·</span>
                      <span className="text-cyan-300">{VARIANT_LABELS[stream.variant]}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 text-emerald-300 font-mono">
                        <Eye className="w-3 h-3" />
                        {stream.viewerCount} espectadores
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {isHost && stream.isLive && (
                    <>
                      <button
                        type="button"
                        onClick={() => toggleStreamHideHoleCards(stream.id)}
                        className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                          stream.hideHostHoleCards
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                            : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                        }`}
                      >
                        {stream.hideHostHoleCards ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                        <span>{stream.hideHostHoleCards ? 'Cartas Ocultas' : 'Cartas Visibles'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={openEditHostStream}
                        className="px-2.5 py-1.5 rounded-xl bg-[#141A29] hover:bg-[#1C2438] border border-white/15 text-[11px] font-semibold text-slate-200 flex items-center gap-1 cursor-pointer"
                      >
                        <Settings2 className="w-3.5 h-3.5 text-[#E2BD6C]" />
                        <span>Ajustes</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => stopLiveStream(stream.id)}
                        className="px-2.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-[11px] font-bold text-white flex items-center gap-1 cursor-pointer"
                      >
                        <StopCircle className="w-3.5 h-3.5" />
                        <span>Finalizar</span>
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => handleCopy(stream.id)}
                    className="px-2.5 py-1.5 rounded-xl bg-[#131720] hover:bg-[#1B202C] border border-white/15 text-[11px] font-semibold text-slate-200 flex items-center gap-1 cursor-pointer"
                  >
                    {copiedId === stream.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-[#E2BD6C]" />
                    )}
                    <span>{copiedId === stream.id ? 'Copiado' : 'Compartir'}</span>
                  </button>
                </div>
              </div>

              {/* Host Live Settings Drawer */}
              {isHost && showHostSettings && (
                <form
                  onSubmit={saveHostStreamSettings}
                  className="rounded-xl bg-[#0D111C] border border-[#E2BD6C]/40 p-3 flex flex-wrap items-end gap-3"
                >
                  <div className="flex-1 min-w-[180px]">
                    <label className="block text-[10px] uppercase text-slate-400 mb-1">
                      Título del Stream
                    </label>
                    <input
                      type="text"
                      value={editStreamTitle}
                      onChange={(e) => setEditStreamTitle(e.target.value)}
                      className="w-full rounded-lg bg-[#07090F] border border-white/15 px-3 py-1.5 text-xs text-white"
                    />
                  </div>
                  <label className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#07090F] border border-white/15 text-xs text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editRequiresPwd}
                      onChange={(e) => setEditRequiresPwd(e.target.checked)}
                      className="accent-amber-500"
                    />
                    <span>Proteger con contraseña</span>
                  </label>
                  {editRequiresPwd && (
                    <input
                      type="text"
                      value={editStreamPwd}
                      onChange={(e) => setEditStreamPwd(e.target.value)}
                      placeholder="Nueva clave..."
                      className="w-36 rounded-lg bg-[#07090F] border border-amber-400/45 px-3 py-1.5 text-xs font-mono text-white"
                    />
                  )}
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                  >
                    Guardar
                  </button>
                </form>
              )}

              {/* Split Arena + Gamer Chat */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Left: Live Felt Arena */}
                <div className="lg:col-span-8 space-y-3">
                  {(streamState?.tournament || streamState?.clock) && (
                    <div className="rounded-xl bg-[#0A0D13] border border-[#E2BD6C]/30 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <Trophy className="w-4 h-4 text-[#E2BD6C]" />
                        <span className="font-semibold text-white">
                          {streamState.tournament?.name ?? stream.tableName}
                        </span>
                        {streamState.tournament && (
                          <span className="text-slate-400">
                            · Bolsa {streamState.tournament.prizePoolPoints.toLocaleString('es-ES')} pts
                          </span>
                        )}
                      </div>
                      {streamState.clock && (
                        <div className="flex items-center gap-2 font-mono text-[#F3D68A] tabular-nums">
                          <Clock className="w-3.5 h-3.5" />
                          <span>Nivel {streamState.clock.currentRowIndex + 1}</span>
                          <span className="px-2 py-0.5 rounded bg-rose-600/25 border border-rose-500/40 text-white font-bold">
                            {formatClockMMSS(streamState.clock.secondsLeft)}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {streamState?.game ? (
                    <div className="relative rounded-2xl bg-gradient-to-b from-[#0E2B22] via-[#0A1F18] to-[#07110E] border-2 border-[#E2BD6C]/40 p-4 sm:p-5 space-y-4 shadow-[inset_0_0_50px_rgba(0,0,0,0.65)] overflow-hidden">
                      {/* Animated Gamer Reactions Overlay */}
                      <div className="pointer-events-none absolute top-3 right-3 z-20 flex flex-col items-end gap-1">
                        <AnimatePresence>
                          {recentReactions.map((r) => (
                            <motion.div
                              key={r.id}
                              initial={{ opacity: 0, y: 12, scale: 0.75 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              exit={{ opacity: 0, y: -12, scale: 0.8 }}
                              className="px-2.5 py-1 rounded-full bg-black/70 border border-[#E2BD6C]/40 text-[11px] font-bold text-white flex items-center gap-1.5 shadow-lg"
                            >
                              <span>{r.emoji}</span>
                              <span className="text-[#F3D68A]">{r.senderName}</span>
                            </motion.div>
                          ))}
                        </AnimatePresence>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="px-2.5 py-1 rounded-lg bg-black/55 border border-cyan-500/35 font-mono text-cyan-200 tabular-nums">
                          Mano #{streamState.game.handNumber} · {streamState.game.phase.toUpperCase()}
                        </span>
                        <span className="px-3.5 py-1 rounded-lg bg-black/65 border border-[#E2BD6C]/60 font-mono font-extrabold text-[#F3D68A] tabular-nums shadow-[0_0_16px_rgba(226,189,108,0.25)]">
                          BOTE: {streamState.game.pot.toLocaleString('es-ES')} pts
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-black/55 border border-emerald-500/35 font-mono text-emerald-300 tabular-nums">
                          Ciegas {streamState.game.effectiveSmallBlind}/{streamState.game.effectiveBigBlind}
                        </span>
                      </div>

                      {/* Community Cards */}
                      <div className="flex flex-col items-center justify-center gap-2 py-1">
                        <span className="text-[10px] uppercase tracking-[0.2em] text-emerald-200/75 font-bold">
                          Board en Vivo
                        </span>
                        <div className="flex items-center justify-center gap-2 min-h-[52px]">
                          {streamState.game.communityCards.length > 0 ? (
                            streamState.game.communityCards.map((c) => (
                              <StreamCardChip key={c.id} card={c} />
                            ))
                          ) : (
                            <span className="text-xs text-emerald-200/60">
                              Esperando Flop / Nueva Mano...
                            </span>
                          )}
                        </div>
                      </div>

                      {stream.hideHostHoleCards && (
                        <div className="flex items-center justify-center gap-1.5 text-[11px] text-emerald-300 bg-black/45 rounded-lg py-1 px-3 border border-emerald-500/25">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>
                            Anti-Ghosting Activo: cartas privadas de {stream.hostUsername} ocultas hasta Showdown.
                          </span>
                        </div>
                      )}

                      {/* Seated Players */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {streamState.game.seats.map((seat, idx) => {
                          const isActiveTurn = streamState.game!.activeSeatIndex === idx;
                          const isDealer = streamState.game!.dealerSeatIndex === idx;
                          const isWinner = streamState.game!.winnerIds.includes(seat.id);
                          const isBroadcasterSeat =
                            (seat.userId ?? seat.id) === stream.hostUserId || seat.isHuman;
                          const hideSeatCards =
                            streamState.game!.phase !== 'showdown' &&
                            (seat.folded || !isBroadcasterSeat || stream.hideHostHoleCards);

                          return (
                            <div
                              key={seat.id}
                              className={`rounded-xl p-2.5 border transition-colors ${
                                isWinner
                                  ? 'bg-emerald-950/75 border-emerald-400 shadow-[0_0_18px_rgba(16,185,129,0.3)]'
                                  : isActiveTurn
                                    ? 'bg-[#171B2A]/95 border-[#E2BD6C]'
                                    : 'bg-black/50 border-white/10'
                              } ${seat.folded || seat.isEliminated ? 'opacity-50' : ''}`}
                            >
                              <div className="flex items-center justify-between gap-1.5">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <div
                                    className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0"
                                    style={{ backgroundColor: seat.avatarColor }}
                                  >
                                    {seat.initials}
                                  </div>
                                  <span className="text-xs font-semibold text-white truncate">
                                    {seat.name}
                                  </span>
                                </div>
                                {isDealer && (
                                  <span className="w-5 h-5 rounded-full bg-[#E2BD6C] text-[#08090C] text-[10px] font-bold flex items-center justify-center shrink-0">
                                    D
                                  </span>
                                )}
                              </div>

                              <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono tabular-nums">
                                <span className="text-slate-200 font-bold">
                                  {seat.points.toLocaleString('es-ES')} pts
                                </span>
                                {seat.currentBet > 0 && (
                                  <span className="text-[#F3D68A]">Ap: {seat.currentBet}</span>
                                )}
                              </div>

                              <div className="mt-2 flex items-center justify-between gap-1.5">
                                <div className="flex items-center gap-1">
                                  {seat.cards.slice(0, 2).map((c, cIdx) => (
                                    <StreamCardChip key={c.id + cIdx} card={c} hidden={hideSeatCards} />
                                  ))}
                                </div>
                                {seat.lastActionLabel && (
                                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-slate-300 truncate">
                                    {seat.lastActionLabel}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-2xl bg-[#0A0D13] border border-white/10 p-6 text-center space-y-2">
                      <Users className="w-8 h-8 text-[#E2BD6C] mx-auto" />
                      <p className="text-sm font-bold text-white">
                        {streamState?.tournament
                          ? `Sala de Torneo: ${streamState.tournament.name}`
                          : streamState?.table?.name ?? stream.tableName}
                      </p>
                      <p className="text-xs text-slate-400">
                        Esperando reparto de mano en la mesa 3D.
                      </p>
                    </div>
                  )}

                  {/* Quick Gamer Reaction Strip + Other Streams */}
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#0B0E17] border border-white/10 px-3 py-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold mr-1 flex items-center gap-1">
                        <Flame className="w-3 h-3 text-rose-400" />
                        Reacciones:
                      </span>
                      {STREAM_REACTIONS.map((rx) => (
                        <button
                          key={rx.label}
                          type="button"
                          onClick={() => sendStreamReaction(stream.id, rx.emoji, rx.label)}
                          className="px-2.5 py-1 rounded-lg bg-[#141926] hover:bg-rose-600/25 border border-white/10 hover:border-rose-500/45 text-xs text-white flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <span>{rx.emoji}</span>
                          <span className="text-[10px] text-slate-300">{rx.label}</span>
                        </button>
                      ))}
                    </div>

                    {otherActiveStreams.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {otherActiveStreams.slice(0, 3).map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => handleOpenStreamCard(s)}
                            className="px-2 py-1 rounded-lg bg-[#131720] hover:bg-[#1B202C] border border-rose-500/35 text-[10px] text-rose-200 flex items-center gap-1 cursor-pointer"
                          >
                            {s.requiresPassword && <Lock className="w-2.5 h-2.5 text-amber-300" />}
                            <span>{s.tableName}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right: Gamer Live Chat */}
                <div className="lg:col-span-4 rounded-2xl bg-[#0A0D16] border border-white/10 flex flex-col min-h-[290px] max-h-[450px]">
                  <div className="px-3.5 py-2.5 border-b border-white/10 flex items-center justify-between shrink-0">
                    <span className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Crown className="w-3.5 h-3.5 text-[#E2BD6C]" />
                      Chat Arena Live
                    </span>
                    <span className="text-[10px] font-mono text-emerald-400">En Tiempo Real</span>
                  </div>

                  <div className="flex-1 overflow-y-auto p-3 space-y-2">
                    {stream.chatMessages.map((m) => (
                      <div key={m.id} className="text-xs leading-snug">
                        <span className="font-bold mr-1.5" style={{ color: m.senderColor }}>
                          {m.senderName}:
                        </span>
                        <span className="text-slate-200">{m.text}</span>
                        <span className="text-[10px] text-slate-500 ml-1.5 font-mono">
                          {m.timestamp}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="px-2.5 pt-2 flex flex-wrap gap-1 border-t border-white/5 shrink-0">
                    {['GG 👏', '¡All-In!', 'Buena mano', '¡Vamos!'].map((quick) => (
                      <button
                        key={quick}
                        type="button"
                        onClick={() => sendStreamChatMessage(stream.id, quick)}
                        className="px-2 py-0.5 rounded bg-[#141822] hover:bg-[#1E2534] border border-white/10 text-[10px] text-slate-300 cursor-pointer"
                      >
                        {quick}
                      </button>
                    ))}
                  </div>

                  <form onSubmit={handleSendChat} className="p-2.5 flex items-center gap-1.5 shrink-0">
                    <input
                      type="text"
                      value={chatText}
                      onChange={(e) => setChatText(e.target.value)}
                      placeholder="Comentar en vivo..."
                      className="flex-1 rounded-xl bg-[#111520] border border-white/10 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-rose-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!chatText.trim()}
                      className="p-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white cursor-pointer disabled:opacity-40"
                    >
                      <Send className="w-3.5 h-3.5" />
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
