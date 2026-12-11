import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  Calculator,
  CheckCircle2,
  History,
  Settings2,
  Shuffle,
  Skull,
  Trash2,
  Trophy,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { usePokerApp } from '../context/PokerAppContext';
import {
  DirectorPlayerEntry,
  DirectorSessionHistory,
  DirectorSessionStanding,
  LeagueItem,
  LeagueTier,
  LeagueType,
  SidePotPlayerConfig,
} from '../types/poker';
import { SidePotCalculatorPanel } from './clock/SidePotCalculatorPanel';

type LeagueModalTab = 'general' | 'points' | 'season' | 'pots';

interface LeagueManagerModalProps {
  open: boolean;
  initialLeague?: LeagueItem | null;
  onClose: () => void;
}

const DEFAULT_REGULAR_NAMES = [
  'Alex Mercer',
  'Sofía Lin',
  'Mateo Cruz',
  'Elena Vance',
  'Lucas Weber',
  'Diego Solís',
];

const DEFAULT_LEAGUE_SIDE_POTS: SidePotPlayerConfig[] = [
  { id: 'lsp-1', name: 'Jugador 1', bet: 600, active: true },
  { id: 'lsp-2', name: 'Jugador 2', bet: 350, active: true },
  { id: 'lsp-3', name: 'Jugador 3', bet: 1100, active: true },
];

export const LeagueManagerModal: React.FC<LeagueManagerModalProps> = ({
  open,
  initialLeague,
  onClose,
}) => {
  const { currentUser, createLeague, updateLeague, deleteLeague, pushNotification } = usePokerApp();
  const isEdit = Boolean(initialLeague);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [activeTab, setActiveTab] = useState<LeagueModalTab>('general');

  // General
  const [name, setName] = useState('');
  const [leagueType, setLeagueType] = useState<LeagueType>('Liga Mensual Élite');
  const [season, setSeason] = useState('Temporada IV');
  const [tier, setTier] = useState<LeagueTier>('Diamante');
  const [totalPrizePoints, setTotalPrizePoints] = useState(100000);
  const [multiplier, setMultiplier] = useState(1.25);
  const [endsInDays, setEndsInDays] = useState(14);
  const [minEntryPoints, setMinEntryPoints] = useState(1000);

  // Points & Payouts
  const [pointsByPosition, setPointsByPosition] = useState<number[]>([50, 35, 25, 18, 12, 8, 5, 3]);
  const [koPoints, setKoPoints] = useState<number>(2);
  const [payoutMode, setPayoutMode] = useState<'auto' | 'manual'>('auto');
  const [payoutDistribution, setPayoutDistribution] = useState<number[]>([50, 30, 20]);
  const [payoutFixedAmounts, setPayoutFixedAmounts] = useState<number[]>([50000, 30000, 20000]);

  // Roster & Sessions
  const [directorPlayers, setDirectorPlayers] = useState<DirectorPlayerEntry[]>([]);
  const [directorHistory, setDirectorHistory] = useState<DirectorSessionHistory[]>([]);
  const [playerInput, setPlayerInput] = useState('');
  const [sessionBuyIn, setSessionBuyIn] = useState(1000);
  const [sessionSubTab, setSessionSubTab] = useState<'roster' | 'history' | 'roi' | 'standings'>('roster');

  // Side Pots
  const [sidePotPlayers, setSidePotPlayers] = useState<SidePotPlayerConfig[]>(DEFAULT_LEAGUE_SIDE_POTS);

  useEffect(() => {
    if (!open) return;
    setActiveTab(initialLeague ? 'points' : 'general');
    setSessionSubTab('roster');
    setConfirmDelete(false);
    if (initialLeague) {
      setName(initialLeague.name);
      setLeagueType(initialLeague.leagueType);
      setSeason(initialLeague.season);
      setTier(initialLeague.tier);
      setTotalPrizePoints(initialLeague.totalPrizePoints);
      setMultiplier(initialLeague.multiplier);
      setEndsInDays(initialLeague.endsInDays);
      setMinEntryPoints(initialLeague.minEntryPoints);
      setPointsByPosition(
        initialLeague.pointsByPosition ?? [50, 35, 25, 18, 12, 8, 5, 3]
      );
      setKoPoints(initialLeague.koPoints ?? 2);
      setPayoutMode(initialLeague.payoutMode ?? 'auto');
      const dist = initialLeague.payoutDistribution ?? [50, 30, 20];
      setPayoutDistribution(dist);
      setPayoutFixedAmounts(
        initialLeague.payoutFixedAmounts ??
          dist.map((p) => Math.round((initialLeague.totalPrizePoints * p) / 100))
      );
      setDirectorPlayers(initialLeague.directorPlayers ?? []);
      setDirectorHistory(initialLeague.directorHistory ?? []);
      setSidePotPlayers(
        initialLeague.sidePotPlayers && initialLeague.sidePotPlayers.length > 0
          ? initialLeague.sidePotPlayers
          : DEFAULT_LEAGUE_SIDE_POTS
      );
    } else {
      setName('');
      setLeagueType('Liga Mensual Élite');
      setSeason('Temporada IV');
      setTier('Diamante');
      setTotalPrizePoints(100000);
      setMultiplier(1.25);
      setEndsInDays(14);
      setMinEntryPoints(1000);
      setPointsByPosition([50, 35, 25, 18, 12, 8, 5, 3]);
      setKoPoints(2);
      setPayoutMode('auto');
      setPayoutDistribution([50, 30, 20]);
      setPayoutFixedAmounts([50000, 30000, 20000]);
      setDirectorPlayers([]);
      setDirectorHistory([]);
      setSidePotPlayers(DEFAULT_LEAGUE_SIDE_POTS);
    }
  }, [open, initialLeague]);

  const pctSum = useMemo(
    () => payoutDistribution.reduce((a, b) => a + (Number(b) || 0), 0),
    [payoutDistribution]
  );

  const roiStats = useMemo(() => {
    const map = new Map<
      string,
      { name: string; games: number; wins: number; itms: number; kos: number; invested: number; won: number; net: number }
    >();
    for (const sess of directorHistory) {
      const approxBuyIn = Math.round(sess.totalPool / Math.max(1, sess.entriesCount));
      for (const st of sess.standings) {
        const cur = map.get(st.name) ?? {
          name: st.name,
          games: 0,
          wins: 0,
          itms: 0,
          kos: 0,
          invested: 0,
          won: 0,
          net: 0,
        };
        const investedThis = Math.max(0, st.prizeWon - st.netDelta) || approxBuyIn;
        cur.games += 1;
        if (st.position === 1) cur.wins += 1;
        if (st.prizeWon > 0) cur.itms += 1;
        cur.kos += st.knockouts;
        cur.invested += investedThis;
        cur.won += st.prizeWon;
        cur.net += st.netDelta;
        map.set(st.name, cur);
      }
    }
    return Array.from(map.values())
      .map((r) => ({ ...r, roi: r.invested > 0 ? Math.round((r.net / r.invested) * 100) : 0 }))
      .sort((a, b) => b.net - a.net);
  }, [directorHistory]);

  const seasonStandings = useMemo(() => {
    const map = new Map<
      string,
      { name: string; points: number; games: number; wins: number; kos: number; prizes: number }
    >();
    for (const sess of directorHistory) {
      for (const st of sess.standings) {
        const cur = map.get(st.name) ?? {
          name: st.name,
          points: 0,
          games: 0,
          wins: 0,
          kos: 0,
          prizes: 0,
        };
        const posPts = pointsByPosition[st.position - 1] ?? 0;
        const koPts = st.knockouts * koPoints;
        cur.points += posPts + koPts;
        cur.games += 1;
        if (st.position === 1) cur.wins += 1;
        cur.kos += st.knockouts;
        cur.prizes += st.prizeWon;
        map.set(st.name, cur);
      }
    }
    return Array.from(map.values()).sort((a, b) => b.points - a.points || b.wins - a.wins);
  }, [directorHistory, pointsByPosition, koPoints]);

  if (!open) return null;

  const addPlayerByName = (rawName: string) => {
    const clean = rawName.trim();
    if (!clean) return;
    if (directorPlayers.some((p) => p.name.toLowerCase() === clean.toLowerCase())) return;
    setDirectorPlayers((prev) => [
      ...prev,
      {
        id: `dp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: clean,
        seatNumber: prev.length + 1,
        active: true,
        rebuys: 0,
        addons: 0,
        knockouts: 0,
      },
    ]);
  };

  const handleShuffleSeats = () => {
    if (directorPlayers.length < 2) return;
    const seats = directorPlayers.map((_, i) => i + 1);
    for (let i = seats.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [seats[i], seats[j]] = [seats[j], seats[i]];
    }
    setDirectorPlayers((prev) => prev.map((p, idx) => ({ ...p, seatNumber: seats[idx] })));
  };

  const toggleBust = (playerId: string) => {
    setDirectorPlayers((prev) => {
      const target = prev.find((p) => p.id === playerId);
      if (!target) return prev;
      if (target.active) {
        const activeCount = prev.filter((p) => p.active).length;
        return prev.map((p) =>
          p.id === playerId ? { ...p, active: false, finishPosition: activeCount } : p
        );
      }
      return prev.map((p) =>
        p.id === playerId ? { ...p, active: true, finishPosition: undefined } : p
      );
    });
  };

  const handleSaveSession = () => {
    if (directorPlayers.length === 0) return;
    const totalPool =
      directorPlayers.length * sessionBuyIn +
      directorPlayers.reduce((s, p) => s + (p.rebuys + p.addons) * sessionBuyIn, 0);

    const activeOnes = directorPlayers.filter((p) => p.active);
    const bustedOnes = directorPlayers
      .filter((p) => !p.active)
      .sort((a, b) => (a.finishPosition ?? 999) - (b.finishPosition ?? 999));
    const ordered = [...activeOnes, ...bustedOnes];

    const standings: DirectorSessionStanding[] = ordered.map((p, idx) => {
      const pos = idx + 1;
      const prizeWon =
        payoutMode === 'manual'
          ? payoutFixedAmounts[idx] ?? 0
          : Math.round((totalPool * (payoutDistribution[idx] ?? 0)) / 100);
      const invested = sessionBuyIn + (p.rebuys + p.addons) * sessionBuyIn;
      const pts = (pointsByPosition[idx] ?? 0) + p.knockouts * koPoints;
      return {
        name: p.name,
        position: pos,
        knockouts: p.knockouts,
        rebuys: p.rebuys,
        addons: p.addons,
        pointsEarned: pts,
        prizeWon,
        netDelta: prizeWon - invested,
      };
    });

    const newSess: DirectorSessionHistory = {
      id: `lsess-${Date.now()}`,
      date: new Date().toLocaleDateString('es-ES', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      tournamentName: `${name.trim() || 'Liga'} · Jornada ${directorHistory.length + 1}`,
      leagueId: initialLeague?.id ?? null,
      entriesCount: directorPlayers.length,
      totalPool,
      standings,
    };

    setDirectorHistory((prev) => [newSess, ...prev]);
    setSessionSubTab('standings');
    pushNotification('Jornada Guardada', 'Clasificación y ROI de la liga actualizados.', 'success');
  };

  const handleSaveLeague = () => {
    const payload = {
      name: name.trim() || 'Liga Élite Nocturna',
      leagueType,
      season: season.trim() || 'Temporada IV',
      tier,
      multiplier,
      totalPrizePoints: Math.max(1000, totalPrizePoints),
      endsInDays: Math.max(1, endsInDays),
      minEntryPoints: Math.max(0, minEntryPoints),
      pointsByPosition,
      koPoints,
      payoutMode,
      payoutDistribution,
      payoutFixedAmounts,
      directorPlayers,
      directorHistory,
      sidePotPlayers,
    };

    if (initialLeague) {
      updateLeague(initialLeague.id, payload);
    } else {
      createLeague({
        ...payload,
        joinedUserIds: currentUser ? [currentUser.id] : [],
      });
    }
    onClose();
  };

  const quickChipsNames = Array.from(
    new Set([currentUser?.username ?? 'Alex Mercer', ...DEFAULT_REGULAR_NAMES])
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-2 sm:p-5">
      <div className="w-full max-w-4xl rounded-2xl luxury-card border border-[#E2BD6C]/35 shadow-2xl flex flex-col max-h-[92%] overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3 bg-[#0B0D13]">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#E2BD6C]">
              {isEdit ? 'Gestión Integral de Liga' : 'Crear Liga Competitiva'}
            </p>
            <h2 className="font-display text-lg sm:text-xl font-bold text-white truncate">
              {name.trim() || (isEdit ? initialLeague?.name : 'Nueva Liga Bunker')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar gestor de liga"
            className="p-2 rounded-xl bg-[#151923] hover:bg-[#1E2434] text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Tabs */}
        <div className="px-5 py-3 border-b border-white/10 bg-[#0D1017] flex flex-wrap items-center gap-1.5">
          {[
            { id: 'general', label: 'General', icon: Settings2 },
            { id: 'points', label: 'Puntos y Premios', icon: Trophy },
            { id: 'season', label: 'Jornadas, Asientos y ROI', icon: Users },
            { id: 'pots', label: 'Botes de Liga', icon: Calculator },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id as LeagueModalTab)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  active
                    ? 'bg-rose-600 text-white shadow-md shadow-rose-950/40'
                    : 'bg-[#141822] hover:bg-[#1D2332] border border-white/10 text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {activeTab === 'general' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Nombre de la liga
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Liga Maestros del Sur"
                  className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:border-[#E2BD6C] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Temporada
                </label>
                <input
                  type="text"
                  value={season}
                  onChange={(e) => setSeason(e.target.value)}
                  placeholder="Temporada IV"
                  className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:border-[#E2BD6C] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Tipo de Liga
                </label>
                <select
                  value={leagueType}
                  onChange={(e) => setLeagueType(e.target.value as LeagueType)}
                  className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3.5 py-2.5 text-sm text-white"
                >
                  <option value="Liga Semanal Sprint">Liga Semanal Sprint</option>
                  <option value="Liga Mensual Élite">Liga Mensual Élite</option>
                  <option value="Liga por Clubes">Liga por Clubes</option>
                  <option value="Clasificatoria Abierta">Clasificatoria Abierta</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  División
                </label>
                <select
                  value={tier}
                  onChange={(e) => setTier(e.target.value as LeagueTier)}
                  className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3.5 py-2.5 text-sm text-white"
                >
                  <option value="Bronce">Bronce</option>
                  <option value="Plata">Plata</option>
                  <option value="Oro">Oro</option>
                  <option value="Diamante">Diamante</option>
                  <option value="Sasori Legend">Sasori Legend</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Fondo de Premio (pts)
                </label>
                <input
                  type="number"
                  min={1000}
                  step={1000}
                  value={totalPrizePoints}
                  onChange={(e) => setTotalPrizePoints(Math.max(1000, Number(e.target.value) || 1000))}
                  className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3.5 py-2.5 text-sm font-mono text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Multiplicador de Puntos
                </label>
                <select
                  value={multiplier}
                  onChange={(e) => setMultiplier(Number(e.target.value))}
                  className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3.5 py-2.5 text-sm font-mono text-white"
                >
                  <option value={1.0}>1.0x</option>
                  <option value={1.15}>1.15x</option>
                  <option value={1.25}>1.25x</option>
                  <option value={1.5}>1.50x</option>
                  <option value={1.75}>1.75x</option>
                  <option value={2.0}>2.00x</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Días hasta el cierre
                </label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={endsInDays}
                  onChange={(e) => setEndsInDays(Math.max(1, Number(e.target.value) || 14))}
                  className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3.5 py-2.5 text-sm font-mono text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Inscripción mínima sugerida (pts)
                </label>
                <input
                  type="number"
                  min={0}
                  step={100}
                  value={minEntryPoints}
                  onChange={(e) => setMinEntryPoints(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3.5 py-2.5 text-sm font-mono text-white"
                />
              </div>
            </div>
          )}

          {activeTab === 'points' && (
            <div className="space-y-4">
              <div className="rounded-xl bg-[#090B10] border border-white/10 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold text-white">
                      Sistema de Puntos por Posición y KO
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Configura los puntos que otorga esta liga del 1.º al 8.º lugar y por eliminación.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-slate-400">Puntos por KO:</span>
                    <input
                      type="number"
                      min={0}
                      value={koPoints}
                      onChange={(e) => setKoPoints(Math.max(0, Number(e.target.value) || 0))}
                      className="w-16 rounded-lg bg-[#08090C] border border-white/10 px-2 py-1 text-xs font-mono text-white text-center"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                  {pointsByPosition.map((pts, idx) => (
                    <div key={idx} className="space-y-1">
                      <span className="block text-center text-[11px] text-slate-400 font-mono">
                        {idx + 1}.º
                      </span>
                      <input
                        type="number"
                        min={0}
                        value={pts}
                        onChange={(e) => {
                          const v = Math.max(0, Number(e.target.value) || 0);
                          setPointsByPosition((prev) => prev.map((x, i) => (i === idx ? v : x)));
                        }}
                        className="w-full rounded-xl bg-[#08090C] border border-white/10 px-2 py-2 text-xs font-mono font-bold text-white text-center"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-[#090B10] border border-white/10 p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold text-white">
                      Reparto de Bolsa de Liga ({totalPrizePoints.toLocaleString('es-ES')} pts)
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      {payoutMode === 'auto'
                        ? `Automático (%) · Suma: ${pctSum}%`
                        : 'Manual (fijos en puntos)'}
                    </p>
                  </div>
                  <div className="inline-flex p-1 rounded-xl bg-[#0D1017] border border-white/10 self-start">
                    <button
                      type="button"
                      onClick={() => setPayoutMode('auto')}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                        payoutMode === 'auto' ? 'bg-rose-600 text-white' : 'text-slate-400'
                      }`}
                    >
                      Automático (%)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPayoutMode('manual')}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                        payoutMode === 'manual' ? 'bg-rose-600 text-white' : 'text-slate-400'
                      }`}
                    >
                      Manual (fijos)
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {(payoutMode === 'auto' ? payoutDistribution : payoutFixedAmounts).map(
                    (val, idx) => (
                      <div key={idx} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-400">{idx + 1}.º puesto</span>
                          {payoutMode === 'auto' && (
                            <span className="font-mono text-[#E2BD6C]">
                              → {Math.round((totalPrizePoints * val) / 100).toLocaleString('es-ES')}
                            </span>
                          )}
                        </div>
                        <input
                          type="number"
                          min={0}
                          value={val}
                          onChange={(e) => {
                            const nextVal = Math.max(0, Number(e.target.value) || 0);
                            if (payoutMode === 'auto') {
                              setPayoutDistribution((prev) =>
                                prev.map((x, i) => (i === idx ? nextVal : x))
                              );
                            } else {
                              setPayoutFixedAmounts((prev) =>
                                prev.map((x, i) => (i === idx ? nextVal : x))
                              );
                            }
                          }}
                          className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2 text-xs font-mono text-white"
                        />
                      </div>
                    )
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPayoutDistribution((prev) => [...prev, 0]);
                      setPayoutFixedAmounts((prev) => [...prev, 1000]);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#141822] border border-white/15 text-xs font-semibold text-white cursor-pointer"
                  >
                    + Añadir puesto
                  </button>
                  <button
                    type="button"
                    disabled={
                      (payoutMode === 'auto'
                        ? payoutDistribution.length
                        : payoutFixedAmounts.length) <= 1
                    }
                    onClick={() => {
                      setPayoutDistribution((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
                      setPayoutFixedAmounts((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#141822] border border-white/15 text-xs font-semibold text-slate-300 cursor-pointer disabled:opacity-40"
                  >
                    - Quitar último
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'season' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { id: 'roster', label: 'Mesa y Asientos', icon: Users },
                    { id: 'standings', label: 'Tabla de Temporada', icon: Award },
                    { id: 'history', label: `Historial (${directorHistory.length})`, icon: History },
                    { id: 'roi', label: 'Estadísticas y ROI', icon: BarChart3 },
                  ].map((s) => {
                    const Icon = s.icon;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSessionSubTab(s.id as typeof sessionSubTab)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                          sessionSubTab === s.id
                            ? 'bg-white text-[#0A0C10]'
                            : 'bg-[#121620] border border-white/10 text-slate-300'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{s.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-400">Buy-in jornada:</span>
                  <input
                    type="number"
                    min={100}
                    step={100}
                    value={sessionBuyIn}
                    onChange={(e) => setSessionBuyIn(Math.max(100, Number(e.target.value) || 1000))}
                    className="w-24 rounded-lg bg-[#08090C] border border-white/10 px-2.5 py-1.5 font-mono text-white"
                  />
                </div>
              </div>

              {sessionSubTab === 'roster' && (
                <div className="rounded-xl bg-[#090B10] border border-white/10 p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-1 max-w-md">
                      <input
                        type="text"
                        value={playerInput}
                        onChange={(e) => setPlayerInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addPlayerByName(playerInput);
                            setPlayerInput('');
                          }
                        }}
                        placeholder="Añadir jugador a esta liga..."
                        className="flex-1 rounded-xl bg-[#08090C] border border-white/10 px-3 py-2 text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          addPlayerByName(playerInput);
                          setPlayerInput('');
                        }}
                        className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Añadir</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleShuffleSeats}
                        disabled={directorPlayers.length < 2}
                        className="px-3 py-2 rounded-xl bg-[#141822] border border-white/15 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                      >
                        <Shuffle className="w-3.5 h-3.5 text-[#E2BD6C]" />
                        <span>Sortear asientos</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveSession}
                        disabled={directorPlayers.length === 0}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Guardar Jornada</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {quickChipsNames.map((n) => {
                      const already = directorPlayers.some(
                        (p) => p.name.toLowerCase() === n.toLowerCase()
                      );
                      return (
                        <button
                          key={n}
                          type="button"
                          disabled={already}
                          onClick={() => addPlayerByName(n)}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                            already
                              ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                              : 'bg-[#121620] border-white/10 text-slate-300 hover:text-white'
                          }`}
                        >
                          {already ? `✓ ${n}` : `+ ${n}`}
                        </button>
                      );
                    })}
                  </div>

                  {directorPlayers.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-white/15 p-6 text-center text-xs text-slate-400">
                      Añade competidores para sortear asientos, contar R/A/KO y registrar jornadas oficiales en esta liga.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {directorPlayers.map((p) => (
                        <div
                          key={p.id}
                          className="rounded-xl border border-white/10 bg-[#0C0F16] px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="px-2 py-0.5 rounded bg-[#161B26] font-mono text-[11px] font-bold text-[#E2BD6C]">
                              Asiento {p.seatNumber ?? '—'}
                            </span>
                            <div>
                              <p className="text-xs font-semibold text-white">{p.name}</p>
                              <p className="text-[10px] text-slate-400">
                                {p.active ? 'En juego' : `Puesto ${p.finishPosition ?? '—'}.º`}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono">
                            <div className="flex items-center gap-1 px-2 py-1 rounded bg-[#141822] border border-white/10">
                              <span className="text-slate-400">R:</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setDirectorPlayers((prev) =>
                                    prev.map((x) =>
                                      x.id === p.id ? { ...x, rebuys: Math.max(0, x.rebuys - 1) } : x
                                    )
                                  )
                                }
                                className="px-1 cursor-pointer"
                              >
                                -
                              </button>
                              <span className="text-white">{p.rebuys}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setDirectorPlayers((prev) =>
                                    prev.map((x) =>
                                      x.id === p.id ? { ...x, rebuys: x.rebuys + 1 } : x
                                    )
                                  )
                                }
                                className="px-1 text-emerald-400 cursor-pointer"
                              >
                                +
                              </button>
                            </div>

                            <div className="flex items-center gap-1 px-2 py-1 rounded bg-[#141822] border border-white/10">
                              <span className="text-[#E2BD6C]">KO:</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setDirectorPlayers((prev) =>
                                    prev.map((x) =>
                                      x.id === p.id
                                        ? { ...x, knockouts: Math.max(0, x.knockouts - 1) }
                                        : x
                                    )
                                  )
                                }
                                className="px-1 cursor-pointer"
                              >
                                -
                              </button>
                              <span className="text-white">{p.knockouts}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setDirectorPlayers((prev) =>
                                    prev.map((x) =>
                                      x.id === p.id ? { ...x, knockouts: x.knockouts + 1 } : x
                                    )
                                  )
                                }
                                className="px-1 text-[#E2BD6C] cursor-pointer"
                              >
                                +
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => toggleBust(p.id)}
                              className={`px-2 py-1 rounded border text-[11px] font-sans font-semibold flex items-center gap-1 cursor-pointer ${
                                p.active
                                  ? 'bg-rose-950/50 border-rose-500/35 text-rose-200'
                                  : 'bg-emerald-950/50 border-emerald-500/35 text-emerald-200'
                              }`}
                            >
                              <Skull className="w-3 h-3" />
                              <span>{p.active ? 'Eliminar' : 'Reintegrar'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setDirectorPlayers((prev) => prev.filter((x) => x.id !== p.id))
                              }
                              className="p-1 text-slate-400 hover:text-rose-300 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {sessionSubTab === 'standings' && (
                <div className="rounded-xl bg-[#090B10] border border-white/10 p-4">
                  {seasonStandings.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-6">
                      Guarda al menos una jornada para calcular la tabla oficial de temporada.
                    </p>
                  ) : (
                    <table className="w-full text-left text-xs">
                      <thead className="text-[11px] uppercase text-slate-400 border-b border-white/10">
                        <tr>
                          <th className="py-2 pr-3">#</th>
                          <th className="py-2 pr-3">Jugador</th>
                          <th className="py-2 pr-3">Jornadas</th>
                          <th className="py-2 pr-3">Victorias</th>
                          <th className="py-2 pr-3">KOs</th>
                          <th className="py-2 text-right">Puntos Liga</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5 font-mono">
                        {seasonStandings.map((r, i) => (
                          <tr key={r.name}>
                            <td className="py-2 pr-3 font-bold text-[#E2BD6C]">{i + 1}.º</td>
                            <td className="py-2 pr-3 font-sans font-semibold text-white">{r.name}</td>
                            <td className="py-2 pr-3 text-slate-300">{r.games}</td>
                            <td className="py-2 pr-3 text-emerald-400">{r.wins}</td>
                            <td className="py-2 pr-3 text-slate-300">{r.kos}</td>
                            <td className="py-2 text-right font-bold text-white">{r.points} pts</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}

              {sessionSubTab === 'history' && (
                <div className="space-y-2.5">
                  {directorHistory.length === 0 ? (
                    <div className="rounded-xl bg-[#090B10] border border-white/10 p-6 text-center text-xs text-slate-400">
                      No hay jornadas guardadas en esta liga todavía.
                    </div>
                  ) : (
                    directorHistory.map((sess) => (
                      <div
                        key={sess.id}
                        className="rounded-xl bg-[#090B10] border border-white/10 p-4 space-y-2"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <div>
                            <strong className="text-white">{sess.tournamentName}</strong>
                            <span className="text-slate-400 ml-2 font-mono">
                              {sess.date} · Bolsa {sess.totalPool.toLocaleString('es-ES')} pts
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setDirectorHistory((prev) => prev.filter((x) => x.id !== sess.id))
                            }
                            className="text-slate-400 hover:text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-2 text-[11px] font-mono">
                          {sess.standings.map((st) => (
                            <span
                              key={st.name}
                              className="px-2 py-1 rounded bg-[#141822] border border-white/10 text-slate-200"
                            >
                              {st.position}.º {st.name} (+{st.pointsEarned} pts)
                            </span>
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {sessionSubTab === 'roi' && (
                <div className="rounded-xl bg-[#090B10] border border-white/10 p-4 overflow-x-auto">
                  {roiStats.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-6">
                      Registra una jornada para ver métricas de ROI por jugador.
                    </p>
                  ) : (
                    <table className="w-full text-left text-xs">
                      <thead className="text-[11px] uppercase text-slate-400 border-b border-white/10">
                        <tr>
                          <th className="py-2 pr-3">Jugador</th>
                          <th className="py-2 pr-3">Partidas</th>
                          <th className="py-2 pr-3">Victorias</th>
                          <th className="py-2 pr-3">KOs</th>
                          <th className="py-2 pr-3 text-right">Neto</th>
                          <th className="py-2 text-right">ROI</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5 font-mono">
                        {roiStats.map((row) => (
                          <tr key={row.name}>
                            <td className="py-2 pr-3 font-sans font-semibold text-white">
                              {row.name}
                            </td>
                            <td className="py-2 pr-3 text-slate-300">{row.games}</td>
                            <td className="py-2 pr-3 text-[#E2BD6C]">{row.wins}</td>
                            <td className="py-2 pr-3 text-slate-300">{row.kos}</td>
                            <td
                              className={`py-2 pr-3 text-right font-bold ${
                                row.net >= 0 ? 'text-emerald-400' : 'text-rose-400'
                              }`}
                            >
                              {row.net >= 0 ? `+${row.net}` : row.net}
                            </td>
                            <td
                              className={`py-2 text-right font-bold ${
                                row.roi >= 0 ? 'text-emerald-400' : 'text-rose-400'
                              }`}
                            >
                              {row.roi >= 0 ? `+${row.roi}%` : `${row.roi}%`}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === 'pots' && (
            <SidePotCalculatorPanel
              players={sidePotPlayers}
              onChangePlayers={setSidePotPlayers}
              title={`Botes paralelos · ${name.trim() || 'Liga'}`}
              subtitle="Resuelve y guarda escenarios All-In específicos de esta liga"
              compact
            />
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 border-t border-white/10 bg-[#0B0D13] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {isEdit && initialLeague ? (
              confirmDelete ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      deleteLeague(initialLeague.id);
                      onClose();
                    }}
                    className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Confirmar Eliminar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2.5 py-1.5 rounded-xl bg-[#1A1D26] text-slate-300 text-xs font-semibold cursor-pointer"
                  >
                    No
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="px-3 py-1.5 rounded-xl bg-rose-500/12 hover:bg-rose-500/20 border border-rose-500/35 text-rose-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Eliminar Liga</span>
                </button>
              )
            ) : (
              <span className="text-[11px] text-slate-400">
                Puntos, jornadas, ROI y botes se guardan individualmente en esta liga.
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#1A1D26] text-slate-300 hover:text-white text-xs font-semibold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSaveLeague}
              className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer shadow-lg shadow-rose-950/40"
            >
              {isEdit ? 'Guardar Liga' : 'Crear Liga'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
