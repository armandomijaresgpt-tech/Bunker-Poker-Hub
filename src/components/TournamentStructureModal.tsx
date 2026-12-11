import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calculator,
  Clock,
  Coffee,
  Coins,
  Layers,
  Plus,
  Settings2,
  Trash2,
  Trophy,
  Wand2,
  X,
} from 'lucide-react';
import { usePokerApp } from '../context/PokerAppContext';
import {
  AnteMode,
  ChipSpec,
  ClockBlindRow,
  PokerGameVariant,
  SidePotPlayerConfig,
  TournamentFormat,
  TournamentItem,
} from '../types/poker';
import { SidePotCalculatorPanel } from './clock/SidePotCalculatorPanel';
import {
  DEFAULT_BLIND_TEMPLATES,
  DEFAULT_CHIPS,
  clockRowsToBlindSchedule,
  computeChipBreakdown,
  generateBlindIncrementRows,
  getClockRowsForTournament,
  summarizeStructureMeta,
} from './clock/clockDefaults';

type ModalTab = 'general' | 'levels' | 'payouts' | 'chips' | 'pots';

interface TournamentStructureModalProps {
  open: boolean;
  initialTournament?: TournamentItem | null;
  onClose: () => void;
}

const PAYOUT_PRESETS: { label: string; values: number[] }[] = [
  { label: '1 puesto (100%)', values: [100] },
  { label: '2 puestos (65/35)', values: [65, 35] },
  { label: '3 puestos (50/30/20)', values: [50, 30, 20] },
  { label: '4 puestos (45/25/18/12)', values: [45, 25, 18, 12] },
];

const DEFAULT_SIDE_POTS: SidePotPlayerConfig[] = [
  { id: 'tsp-1', name: 'Jugador 1', bet: 500, active: true },
  { id: 'tsp-2', name: 'Jugador 2', bet: 250, active: true },
  { id: 'tsp-3', name: 'Jugador 3', bet: 800, active: true },
];

export const TournamentStructureModal: React.FC<TournamentStructureModalProps> = ({
  open,
  initialTournament,
  onClose,
}) => {
  const {
    leagues,
    createTournament,
    updateTournament,
    deleteTournament,
    assignClockToTarget,
    resetEventClockMatch,
    pushNotification,
  } = usePokerApp();

  const isEdit = Boolean(initialTournament);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [activeTab, setActiveTab] = useState<ModalTab>('general');

  // General
  const [name, setName] = useState('');
  const [format, setFormat] = useState<TournamentFormat>('Sit & Go Estructurado');
  const [variant, setVariant] = useState<PokerGameVariant>('texas_holdem');
  const [speedLabel, setSpeedLabel] = useState<'Regular' | 'Turbo' | 'Hyper-Turbo'>('Turbo');
  const [maxPlayers, setMaxPlayers] = useState<number>(6);
  const [leagueName, setLeagueName] = useState<string>(leagues[0]?.name ?? 'Liga Diamante Élite');
  const [startDelayMin, setStartDelayMin] = useState<number>(0);
  const [bubbleProtected, setBubbleProtected] = useState<boolean>(false);
  const [allowBotFill, setAllowBotFill] = useState<boolean>(true);
  const [inviteCode, setInviteCode] = useState<string>('');

  // Levels & Blinds
  const [anteMode, setAnteMode] = useState<AnteMode>('per_player');
  const [clockLevels, setClockLevels] = useState<ClockBlindRow[]>([]);
  const [bulkMinutes, setBulkMinutes] = useState<number>(15);
  const [incSb, setIncSb] = useState<number>(25);
  const [incPct, setIncPct] = useState<number>(40);
  const [incBreakEvery, setIncBreakEvery] = useState<number>(4);

  // Payouts & Entries
  const [entryPoints, setEntryPoints] = useState<number>(1000);
  const [fee, setFee] = useState<number>(0);
  const [prizePoolPoints, setPrizePoolPoints] = useState<number>(10000);
  const [bountyPoints, setBountyPoints] = useState<number>(350);
  const [rebuyLimitLevel, setRebuyLimitLevel] = useState<number>(4);
  const [rebuyCost, setRebuyCost] = useState<number>(1000);
  const [rebuyStack, setRebuyStack] = useState<number>(10000);
  const [addonCost, setAddonCost] = useState<number>(1000);
  const [addonStack, setAddonStack] = useState<number>(15000);
  const [payoutMode, setPayoutMode] = useState<'auto' | 'manual'>('auto');
  const [payoutPercentages, setPayoutPercentages] = useState<number[]>([65, 35]);
  const [payoutFixedAmounts, setPayoutFixedAmounts] = useState<number[]>([6500, 3500]);

  // Chips & Stack
  const [startingStack, setStartingStack] = useState<number>(10000);
  const [chips, setChips] = useState<ChipSpec[]>(DEFAULT_CHIPS);

  // Side Pots (per-tournament)
  const [sidePotPlayers, setSidePotPlayers] = useState<SidePotPlayerConfig[]>(DEFAULT_SIDE_POTS);

  useEffect(() => {
    if (!open) return;
    setActiveTab('general');
    setConfirmDelete(false);
    if (initialTournament) {
      setName(initialTournament.name);
      setFormat(initialTournament.format);
      setVariant(initialTournament.variant);
      setSpeedLabel(initialTournament.speedLabel ?? 'Turbo');
      setMaxPlayers(initialTournament.maxPlayers);
      setLeagueName(initialTournament.leagueName || leagues[0]?.name || 'Liga Diamante Élite');
      const remainingMin =
        initialTournament.isScheduled && initialTournament.scheduledStartAt
          ? Math.max(0, Math.round((initialTournament.scheduledStartAt - Date.now()) / 60_000))
          : 0;
      setStartDelayMin(remainingMin);
      setBubbleProtected(Boolean(initialTournament.bubbleProtected));
      setAllowBotFill(initialTournament.allowBotFill !== false);
      setInviteCode(initialTournament.inviteCode ?? '');

      setAnteMode(initialTournament.anteMode ?? 'per_player');
      const rows = getClockRowsForTournament(initialTournament);
      setClockLevels(rows);
      setBulkMinutes(rows[0]?.durationMin ?? 15);
      setIncSb(initialTournament.smallBlind || 25);

      setEntryPoints(initialTournament.entryPoints);
      setFee(initialTournament.fee ?? 0);
      setPrizePoolPoints(initialTournament.prizePoolPoints);
      setBountyPoints(initialTournament.bountyPoints ?? 350);
      setRebuyLimitLevel(initialTournament.rebuyLimitLevel ?? 4);
      setRebuyCost(initialTournament.rebuyCost ?? initialTournament.entryPoints);
      setRebuyStack(initialTournament.rebuyStack ?? initialTournament.startingStack);
      setAddonCost(initialTournament.addonCost ?? initialTournament.entryPoints);
      setAddonStack(initialTournament.addonStack ?? Math.round(initialTournament.startingStack * 1.5));
      setPayoutMode(initialTournament.payoutMode ?? 'auto');
      const dist = initialTournament.payoutDistribution ?? (initialTournament.maxPlayers <= 3 ? [100] : [65, 35]);
      setPayoutPercentages(dist);
      setPayoutFixedAmounts(
        initialTournament.payoutFixedAmounts ??
          dist.map((p) => Math.round((initialTournament.prizePoolPoints * p) / 100))
      );
      setStartingStack(initialTournament.startingStack);
      setChips(
        initialTournament.chips && initialTournament.chips.length > 0
          ? initialTournament.chips
          : DEFAULT_CHIPS
      );
      setSidePotPlayers(
        initialTournament.sidePotPlayers && initialTournament.sidePotPlayers.length > 0
          ? initialTournament.sidePotPlayers
          : DEFAULT_SIDE_POTS
      );
    } else {
      setName('');
      setFormat('Sit & Go Estructurado');
      setVariant('texas_holdem');
      setSpeedLabel('Turbo');
      setMaxPlayers(6);
      setLeagueName(leagues[0]?.name ?? 'Liga Diamante Élite');
      setStartDelayMin(2);
      setBubbleProtected(false);
      setAllowBotFill(true);
      setInviteCode(`TOUR-${Math.floor(1000 + Math.random() * 8999)}`);

      const baseTpl = DEFAULT_BLIND_TEMPLATES[1];
      setAnteMode('per_player');
      setClockLevels(baseTpl.rows.map((r) => ({ ...r, id: `${r.id}-${Date.now()}` })));
      setBulkMinutes(10);
      setIncSb(25);

      setEntryPoints(1000);
      setFee(0);
      setPrizePoolPoints(12000);
      setBountyPoints(350);
      setRebuyLimitLevel(4);
      setRebuyCost(1000);
      setRebuyStack(10000);
      setAddonCost(1000);
      setAddonStack(15000);
      setPayoutMode('auto');
      setPayoutPercentages([65, 35]);
      setPayoutFixedAmounts([7800, 4200]);
      setStartingStack(10000);
      setChips(DEFAULT_CHIPS);
      setSidePotPlayers(DEFAULT_SIDE_POTS);
    }
  }, [open, initialTournament, leagues]);

  const meta = useMemo(() => summarizeStructureMeta(clockLevels), [clockLevels]);

  const levelLabels = useMemo(() => {
    let n = 0;
    return clockLevels.map((r) => (r.type === 'break' ? null : ++n));
  }, [clockLevels]);

  const pctSum = useMemo(
    () => payoutPercentages.reduce((acc, v) => acc + (Number(v) || 0), 0),
    [payoutPercentages]
  );

  const chipBreakdown = useMemo(
    () => computeChipBreakdown(chips, startingStack),
    [chips, startingStack]
  );

  if (!open) return null;

  const updateRow = (rowId: string, patch: Partial<ClockBlindRow>) => {
    setClockLevels((prev) => prev.map((r) => (r.id === rowId ? { ...r, ...patch } : r)));
  };

  const stepBlind = (row: ClockBlindRow, field: 'smallBlind' | 'bigBlind', dir: 1 | -1) => {
    const cur = row[field];
    const step = cur >= 1000 ? 250 : cur >= 200 ? 50 : 25;
    updateRow(row.id, { [field]: Math.max(5, cur + dir * step) });
  };

  const moveRow = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= clockLevels.length) return;
    setClockLevels((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const deleteRow = (rowId: string) => {
    if (clockLevels.length <= 1) return;
    setClockLevels((prev) => prev.filter((r) => r.id !== rowId));
  };

  const addPlayingLevel = () => {
    const playing = clockLevels.filter((r) => r.type === 'level');
    const last = playing[playing.length - 1];
    const nextSb = last ? Math.round((last.smallBlind * 1.45) / 25) * 25 : 25;
    const nextBb = nextSb * 2;
    const nextAnte = anteMode === 'none' ? 0 : Math.max(0, Math.round((nextBb * 0.15) / 25) * 25);
    setClockLevels((prev) => [
      ...prev,
      {
        id: `lvl-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        type: 'level',
        smallBlind: nextSb,
        bigBlind: nextBb,
        ante: nextAnte,
        durationMin: last?.durationMin ?? bulkMinutes,
      },
    ]);
  };

  const addBreakRow = () => {
    setClockLevels((prev) => [
      ...prev,
      {
        id: `brk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        type: 'break',
        label: 'Descanso',
        smallBlind: 0,
        bigBlind: 0,
        ante: 0,
        durationMin: 10,
      },
    ]);
  };

  const applyBulkMinutes = (min: number) => {
    const cleanMin = Math.max(1, Math.min(180, Math.round(min) || 15));
    setBulkMinutes(cleanMin);
    setClockLevels((prev) =>
      prev.map((r) => (r.type === 'level' ? { ...r, durationMin: cleanMin } : r))
    );
  };

  const handleGenerateIncrements = () => {
    const generated = generateBlindIncrementRows({
      baseSb: incSb,
      baseBb: incSb * 2,
      levelsCount: 12,
      incrementPct: incPct,
      roundTo: 25,
      durationMin: bulkMinutes,
      anteMode,
      antePct: 12.5,
      breakEvery: incBreakEvery,
      breakDurationMin: 10,
    });
    setClockLevels(generated);
    pushNotification(
      'Incrementos Generados',
      `Estructura de ${generated.filter((r) => r.type === 'level').length} niveles (+${incPct}% por nivel) lista.`,
      'success'
    );
  };

  const saveAndMaybeOpenClock = (openClockAfter: boolean) => {
    const playingLevels = clockLevels.filter((r) => r.type === 'level');
    const firstLevel = playingLevels[0];
    const cleanEntry = format === 'Freeroll de Puntos' ? 0 : Math.max(0, entryPoints);
    const blindSchedule = clockRowsToBlindSchedule(clockLevels, anteMode);

    const payload = {
      name: name.trim() || 'Torneo Bunker Oficial',
      format,
      variant,
      entryPoints: cleanEntry,
      prizePoolPoints: Math.max(1000, prizePoolPoints),
      bountyPoints: format === 'Knockout Progresivo (Bounty)' ? bountyPoints : undefined,
      startingStack: Math.max(500, startingStack),
      smallBlind: firstLevel?.smallBlind ?? 25,
      bigBlind: firstLevel?.bigBlind ?? 50,
      maxPlayers:
        format === 'Heads-Up Eliminatorio'
          ? 2
          : format === 'Spin & Go 3-Max'
            ? 3
            : maxPlayers,
      leagueName,
      bubbleProtected,
      speedLabel,
      blindSchedule,
      payoutDistribution: payoutPercentages,
      payoutMode,
      payoutFixedAmounts,
      anteMode,
      clockLevels,
      fee,
      rebuyLimitLevel,
      rebuyCost,
      rebuyStack,
      addonCost,
      addonStack,
      chips,
      sidePotPlayers,
      allowBotFill,
      inviteCode: inviteCode.trim().toUpperCase() || undefined,
      isScheduled: startDelayMin > 0,
      scheduledStartAt: startDelayMin > 0 ? Date.now() + startDelayMin * 60_000 : undefined,
    };

    if (initialTournament) {
      updateTournament(initialTournament.id, payload);
      if (openClockAfter) {
        const assigned = assignClockToTarget('tournament', initialTournament.id, true);
        if (assigned && !assigned.isRunning) {
          resetEventClockMatch(assigned.id);
        }
      }
    } else {
      const created = createTournament(payload);
      if (!created) return;
      if (openClockAfter) {
        assignClockToTarget('tournament', created.id, true);
      }
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-2 sm:p-5">
      <div className="w-full max-w-4xl rounded-2xl luxury-card border border-[#E2BD6C]/35 shadow-2xl flex flex-col max-h-[92%] overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3 bg-[#0B0D13]">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#E2BD6C]">
              {isEdit ? 'Editar Configuración de Torneo' : 'Crear Torneo Configurable'}
            </p>
            <h2 className="font-display text-lg sm:text-xl font-bold text-white truncate">
              {name.trim() || (isEdit ? initialTournament?.name : 'Nuevo Torneo Bunker')}
            </h2>
            <p className="text-[11px] font-mono text-slate-400">
              {meta.levelCount} niveles · {meta.breakCount} descansos · {meta.durationLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar editor de torneo"
            className="p-2 rounded-xl bg-[#151923] hover:bg-[#1E2434] text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-Tabs */}
        <div className="px-5 py-3 border-b border-white/10 bg-[#0D1017] flex flex-wrap items-center gap-1.5">
          {[
            { id: 'general', label: 'General', icon: Settings2 },
            { id: 'levels', label: 'Niveles y Ciegas', icon: Layers },
            { id: 'payouts', label: 'Entradas y Premios', icon: Trophy },
            { id: 'chips', label: 'Fichas y Stack', icon: Coins },
            { id: 'pots', label: 'Botes Paralelos', icon: Calculator },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id as ModalTab)}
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
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Nombre del torneo
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ej. Gran Copa Bunker"
                    className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:border-[#E2BD6C] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Liga asociada
                  </label>
                  <select
                    value={leagueName}
                    onChange={(e) => setLeagueName(e.target.value)}
                    className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:border-[#E2BD6C] focus:outline-none"
                  >
                    {leagues.map((l) => (
                      <option key={l.id} value={l.name}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Formato del torneo
                  </label>
                  <select
                    value={format}
                    onChange={(e) => setFormat(e.target.value as TournamentFormat)}
                    className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:border-[#E2BD6C] focus:outline-none"
                  >
                    <option value="Sit & Go Estructurado">Sit &amp; Go Estructurado</option>
                    <option value="Sit & Go Turbo">Sit &amp; Go Turbo</option>
                    <option value="Spin & Go 3-Max">Spin &amp; Go 3-Max</option>
                    <option value="Multi-Mesa (MTT) Profundo">Multi-Mesa (MTT) Profundo</option>
                    <option value="Knockout Progresivo (Bounty)">Knockout Progresivo (Bounty)</option>
                    <option value="Freeroll de Puntos">Freeroll de Puntos</option>
                    <option value="Heads-Up Eliminatorio">Heads-Up Eliminatorio</option>
                    <option value="Liga Nocturna">Liga Nocturna</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Variante de Póker
                  </label>
                  <select
                    value={variant}
                    onChange={(e) => setVariant(e.target.value as PokerGameVariant)}
                    className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:border-[#E2BD6C] focus:outline-none"
                  >
                    <option value="texas_holdem">Texas Hold’em</option>
                    <option value="omaha">Omaha (4 Cartas)</option>
                    <option value="short_deck">Short Deck (6+)</option>
                    <option value="pineapple">Pineapple (3 Cartas)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Velocidad
                  </label>
                  <select
                    value={speedLabel}
                    onChange={(e) =>
                      setSpeedLabel(e.target.value as 'Regular' | 'Turbo' | 'Hyper-Turbo')
                    }
                    className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3.5 py-2.5 text-sm text-white focus:border-[#E2BD6C] focus:outline-none"
                  >
                    <option value="Regular">Regular</option>
                    <option value="Turbo">Turbo</option>
                    <option value="Hyper-Turbo">Hyper-Turbo</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Cupo máximo de jugadores
                  </label>
                  <select
                    value={maxPlayers}
                    onChange={(e) => setMaxPlayers(Number(e.target.value))}
                    className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3.5 py-2.5 text-sm text-white font-mono focus:border-[#E2BD6C] focus:outline-none"
                  >
                    {[2, 3, 4, 6, 8, 9, 12, 18, 27].map((n) => (
                      <option key={n} value={n}>
                        {n} jugadores
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Programación de inicio (minutos desde ahora)
                  </label>
                  <div className="flex items-center gap-2">
                    {[0, 2, 5, 10, 30].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setStartDelayMin(m)}
                        className={`px-2.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                          startDelayMin === m
                            ? 'bg-rose-600 border-rose-500 text-white'
                            : 'bg-[#08090C] border-white/10 text-slate-300'
                        }`}
                      >
                        {m === 0 ? 'Ya' : `${m}m`}
                      </button>
                    ))}
                    <input
                      type="number"
                      min={0}
                      max={1440}
                      value={startDelayMin}
                      onChange={(e) => setStartDelayMin(Math.max(0, Number(e.target.value) || 0))}
                      className="w-20 rounded-xl bg-[#08090C] border border-white/10 px-2.5 py-2 text-xs font-mono text-white text-center focus:border-[#E2BD6C] focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Código de invitación
                  </label>
                  <input
                    type="text"
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value)}
                    placeholder="TOUR-2025"
                    className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3.5 py-2.5 text-sm text-white font-mono uppercase focus:border-[#E2BD6C] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <label className="flex items-center justify-between gap-3 rounded-xl bg-[#0A0C12] border border-white/10 px-4 py-3 cursor-pointer">
                  <div>
                    <span className="block text-xs font-semibold text-white">
                      Protección de Burbuja
                    </span>
                    <span className="block text-[11px] text-slate-400">
                      Reembolsa la inscripción si quedas eliminado justo antes de premios.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={bubbleProtected}
                    onChange={(e) => setBubbleProtected(e.target.checked)}
                    className="w-4 h-4 accent-rose-600 cursor-pointer shrink-0"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 rounded-xl bg-[#0A0C12] border border-white/10 px-4 py-3 cursor-pointer">
                  <div>
                    <span className="block text-xs font-semibold text-white">
                      Completar cupos libres con Bots
                    </span>
                    <span className="block text-[11px] text-slate-400">
                      Desactívalo para torneos exclusivos entre usuarios reales.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={allowBotFill}
                    onChange={(e) => setAllowBotFill(e.target.checked)}
                    className="w-4 h-4 accent-rose-600 cursor-pointer shrink-0"
                  />
                </label>
              </div>
            </div>
          )}

          {activeTab === 'levels' && (
            <div className="space-y-4">
              {/* Quick Template + Increment Generator */}
              <div className="rounded-xl bg-[#090B10] border border-white/10 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white">Plantillas rápidas</span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {DEFAULT_BLIND_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          setAnteMode(tpl.anteMode);
                          setClockLevels(
                            tpl.rows.map((r) => ({ ...r, id: `${r.id}-${Date.now()}` }))
                          );
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#141822] hover:bg-[#1E2434] border border-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
                      >
                        {tpl.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Increment Auto-Generator Row */}
                <div className="pt-3 border-t border-white/10 flex flex-wrap items-end gap-2.5">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">SB Inicial</label>
                    <input
                      type="number"
                      min={5}
                      step={5}
                      value={incSb}
                      onChange={(e) => setIncSb(Math.max(5, Number(e.target.value) || 25))}
                      className="w-20 rounded-lg bg-[#08090C] border border-white/10 px-2.5 py-1.5 text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Incremento (%)</label>
                    <input
                      type="number"
                      min={15}
                      max={120}
                      step={5}
                      value={incPct}
                      onChange={(e) => setIncPct(Math.max(15, Number(e.target.value) || 40))}
                      className="w-20 rounded-lg bg-[#08090C] border border-white/10 px-2.5 py-1.5 text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">Descanso c/</label>
                    <select
                      value={incBreakEvery}
                      onChange={(e) => setIncBreakEvery(Number(e.target.value))}
                      className="rounded-lg bg-[#08090C] border border-white/10 px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value={0}>Sin descansos</option>
                      <option value={3}>Cada 3 niveles</option>
                      <option value={4}>Cada 4 niveles</option>
                      <option value={5}>Cada 5 niveles</option>
                      <option value={6}>Cada 6 niveles</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={handleGenerateIncrements}
                    className="px-3.5 py-1.5 rounded-lg bg-[#181E2B] hover:bg-[#222B3D] border border-[#E2BD6C]/40 text-xs font-semibold text-[#F3D68A] flex items-center gap-1.5 cursor-pointer"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    <span>Generar por Incrementos</span>
                  </button>
                </div>

                {/* Ante Mode + Bulk Minutes */}
                <div className="pt-3 border-t border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-slate-400 mr-1">Modo Ante:</span>
                    {(
                      [
                        { id: 'none', label: 'Sin Ante' },
                        { id: 'per_player', label: 'Por jugador' },
                        { id: 'big_blind_ante', label: 'Big Blind Ante' },
                      ] as { id: AnteMode; label: string }[]
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setAnteMode(m.id)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                          anteMode === m.id
                            ? 'bg-white text-[#0A0C10] border-white'
                            : 'bg-[#121620] text-slate-300 border-white/10'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-slate-400 mr-1">Min/nivel:</span>
                    {[8, 10, 15, 20].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => applyBulkMinutes(m)}
                        className="px-2.5 py-1 rounded-lg bg-[#121620] hover:bg-[#1B2232] border border-white/10 text-xs font-mono text-slate-200 cursor-pointer"
                      >
                        {m}m
                      </button>
                    ))}
                    <input
                      type="number"
                      min={1}
                      max={180}
                      value={bulkMinutes}
                      onChange={(e) => setBulkMinutes(Number(e.target.value))}
                      className="w-14 rounded-lg bg-[#08090C] border border-white/10 px-2 py-1 text-xs font-mono text-white text-center"
                    />
                    <button
                      type="button"
                      onClick={() => applyBulkMinutes(bulkMinutes)}
                      className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
                    >
                      Aplicar
                    </button>
                  </div>
                </div>
              </div>

              {/* Editable Levels Table */}
              <div className="rounded-xl bg-[#090B10] border border-white/10 p-3 overflow-x-auto">
                <div className="min-w-[640px] space-y-2">
                  <div className="grid grid-cols-12 gap-2 px-2 pb-2 border-b border-white/10 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <div className="col-span-2">Nivel</div>
                    <div className="col-span-3">Ciega Peq.</div>
                    <div className="col-span-3">Ciega Grande</div>
                    <div className="col-span-1">Ante</div>
                    <div className="col-span-1">Min</div>
                    <div className="col-span-2 text-right">Acciones</div>
                  </div>

                  {clockLevels.map((row, idx) => {
                    const lvlNum = levelLabels[idx];
                    const isBreak = row.type === 'break';
                    return (
                      <div
                        key={row.id}
                        className={`grid grid-cols-12 gap-2 items-center px-2 py-1.5 rounded-lg border ${
                          isBreak
                            ? 'bg-[#E2BD6C]/10 border-[#E2BD6C]/35'
                            : 'bg-[#0C0F16] border-white/10'
                        }`}
                      >
                        <div className="col-span-2">
                          {isBreak ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#E2BD6C]/20 text-[10px] font-bold text-[#F3D68A]">
                              <Coffee className="w-3 h-3" />
                              DESCANSO
                            </span>
                          ) : (
                            <span className="text-xs font-mono font-semibold text-white">
                              Nivel {lvlNum}
                            </span>
                          )}
                        </div>

                        {isBreak ? (
                          <div className="col-span-7">
                            <input
                              type="text"
                              value={row.label ?? 'Descanso'}
                              onChange={(e) => updateRow(row.id, { label: e.target.value })}
                              className="w-full rounded-lg bg-[#08090C] border border-white/10 px-2.5 py-1 text-xs text-white"
                            />
                          </div>
                        ) : (
                          <>
                            <div className="col-span-3 flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => stepBlind(row, 'smallBlind', -1)}
                                className="w-6 h-7 rounded bg-[#141822] border border-white/10 text-xs text-slate-300 cursor-pointer"
                              >
                                -
                              </button>
                              <input
                                type="number"
                                min={1}
                                value={row.smallBlind}
                                onChange={(e) =>
                                  updateRow(row.id, {
                                    smallBlind: Math.max(1, Number(e.target.value) || 1),
                                  })
                                }
                                className="w-full rounded bg-[#08090C] border border-white/10 px-1.5 py-1 text-xs font-mono text-white text-center"
                              />
                              <button
                                type="button"
                                onClick={() => stepBlind(row, 'smallBlind', 1)}
                                className="w-6 h-7 rounded bg-[#141822] border border-white/10 text-xs text-slate-300 cursor-pointer"
                              >
                                +
                              </button>
                            </div>

                            <div className="col-span-3 flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => stepBlind(row, 'bigBlind', -1)}
                                className="w-6 h-7 rounded bg-[#141822] border border-white/10 text-xs text-slate-300 cursor-pointer"
                              >
                                -
                              </button>
                              <input
                                type="number"
                                min={2}
                                value={row.bigBlind}
                                onChange={(e) =>
                                  updateRow(row.id, {
                                    bigBlind: Math.max(2, Number(e.target.value) || 2),
                                  })
                                }
                                className="w-full rounded bg-[#08090C] border border-white/10 px-1.5 py-1 text-xs font-mono text-white text-center"
                              />
                              <button
                                type="button"
                                onClick={() => stepBlind(row, 'bigBlind', 1)}
                                className="w-6 h-7 rounded bg-[#141822] border border-white/10 text-xs text-slate-300 cursor-pointer"
                              >
                                +
                              </button>
                            </div>

                            <div className="col-span-1">
                              <input
                                type="number"
                                min={0}
                                disabled={anteMode === 'none'}
                                value={anteMode === 'none' ? 0 : row.ante}
                                onChange={(e) =>
                                  updateRow(row.id, {
                                    ante: Math.max(0, Number(e.target.value) || 0),
                                  })
                                }
                                className="w-full rounded bg-[#08090C] border border-white/10 px-1.5 py-1 text-xs font-mono text-white text-center disabled:opacity-40"
                              />
                            </div>
                          </>
                        )}

                        <div className="col-span-1">
                          <input
                            type="number"
                            min={1}
                            max={180}
                            value={row.durationMin}
                            onChange={(e) =>
                              updateRow(row.id, {
                                durationMin: Math.max(1, Number(e.target.value) || 1),
                              })
                            }
                            className="w-full rounded bg-[#08090C] border border-white/10 px-1.5 py-1 text-xs font-mono text-white text-center"
                          />
                        </div>

                        <div className="col-span-2 flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => moveRow(idx, -1)}
                            disabled={idx === 0}
                            className="p-1 rounded bg-[#141822] border border-white/10 text-slate-400 hover:text-white disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveRow(idx, 1)}
                            disabled={idx === clockLevels.length - 1}
                            className="p-1 rounded bg-[#141822] border border-white/10 text-slate-400 hover:text-white disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteRow(row.id)}
                            disabled={clockLevels.length <= 1}
                            className="p-1 rounded bg-[#141822] border border-white/10 text-slate-400 hover:text-rose-300 disabled:opacity-30 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-3">
                  <button
                    type="button"
                    onClick={addPlayingLevel}
                    className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Añadir nivel</span>
                  </button>
                  <button
                    type="button"
                    onClick={addBreakRow}
                    className="px-3.5 py-1.5 rounded-xl bg-[#141822] hover:bg-[#1E2434] border border-white/15 text-xs font-semibold text-[#F3D68A] flex items-center gap-1.5 cursor-pointer"
                  >
                    <Coffee className="w-3.5 h-3.5" />
                    <span>Añadir descanso</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'payouts' && (
            <div className="space-y-4">
              <div className="rounded-xl bg-[#090B10] border border-white/10 p-4 space-y-3">
                <h3 className="font-display text-sm font-bold text-white">
                  Entradas, Rebuys, Add-ons y Bolsa de Premios
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Inscripción (pts)
                    </label>
                    <input
                      type="number"
                      min={0}
                      disabled={format === 'Freeroll de Puntos'}
                      value={format === 'Freeroll de Puntos' ? 0 : entryPoints}
                      onChange={(e) => setEntryPoints(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2 text-xs font-mono text-white disabled:opacity-50"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Reserva / Fee (pts)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={fee}
                      onChange={(e) => setFee(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Bolsa Garantizada (pts)
                    </label>
                    <input
                      type="number"
                      min={1000}
                      step={500}
                      value={prizePoolPoints}
                      onChange={(e) => setPrizePoolPoints(Math.max(1000, Number(e.target.value) || 1000))}
                      className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Límite Rebuys (nivel)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={rebuyLimitLevel}
                      onChange={(e) => setRebuyLimitLevel(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Coste Rebuy</label>
                    <input
                      type="number"
                      min={0}
                      value={rebuyCost}
                      onChange={(e) => setRebuyCost(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Stack Rebuy</label>
                    <input
                      type="number"
                      min={0}
                      value={rebuyStack}
                      onChange={(e) => setRebuyStack(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Coste Add-on</label>
                    <input
                      type="number"
                      min={0}
                      value={addonCost}
                      onChange={(e) => setAddonCost(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Stack Add-on</label>
                    <input
                      type="number"
                      min={0}
                      value={addonStack}
                      onChange={(e) => setAddonStack(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                </div>

                {format === 'Knockout Progresivo (Bounty)' && (
                  <div className="pt-2">
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Bounty por eliminación (pts)
                    </label>
                    <input
                      type="number"
                      min={50}
                      step={50}
                      value={bountyPoints}
                      onChange={(e) => setBountyPoints(Math.max(50, Number(e.target.value) || 50))}
                      className="w-48 rounded-xl bg-[#08090C] border border-white/10 px-3 py-2 text-xs font-mono text-white"
                    />
                  </div>
                )}
              </div>

              <div className="rounded-xl bg-[#090B10] border border-white/10 p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold text-white">
                      Distribución de premios por puesto
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      {payoutMode === 'auto'
                        ? `Porcentaje sobre la bolsa (${pctSum}% asignado)`
                        : 'Importes fijos por puesto en puntos'}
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

                {payoutMode === 'auto' && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {PAYOUT_PRESETS.map((p) => (
                      <button
                        key={p.label}
                        type="button"
                        onClick={() => setPayoutPercentages([...p.values])}
                        className="px-2.5 py-1 rounded-lg bg-[#141822] hover:bg-[#1E2434] border border-white/10 text-[11px] font-semibold text-slate-200 cursor-pointer"
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {(payoutMode === 'auto' ? payoutPercentages : payoutFixedAmounts).map(
                    (val, idx) => (
                      <div key={idx} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-400">
                            {idx + 1}.º ({payoutMode === 'auto' ? '%' : 'pts'})
                          </span>
                          {payoutMode === 'auto' && (
                            <span className="font-mono text-[#E2BD6C]">
                              → {Math.round((prizePoolPoints * val) / 100).toLocaleString('es-ES')}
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
                              setPayoutPercentages((prev) =>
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

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setPayoutPercentages((prev) => [...prev, 0]);
                      setPayoutFixedAmounts((prev) => [...prev, 500]);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-[#141822] border border-white/15 text-xs font-semibold text-white cursor-pointer"
                  >
                    + Añadir puesto
                  </button>
                  <button
                    type="button"
                    disabled={
                      (payoutMode === 'auto'
                        ? payoutPercentages.length
                        : payoutFixedAmounts.length) <= 1
                    }
                    onClick={() => {
                      setPayoutPercentages((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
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

          {activeTab === 'chips' && (
            <div className="space-y-4">
              <div className="rounded-xl bg-[#090B10] border border-white/10 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold text-white">
                      Denominaciones de fichas del torneo
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Define valores y colores para este evento
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const maxVal = chips.reduce((m, c) => Math.max(m, c.value), 500);
                      setChips((prev) => [
                        ...prev,
                        { id: `chip-${Date.now()}`, value: maxVal * 2, color: '#8B5CF6' },
                      ]);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Añadir ficha</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {chips.map((chip) => {
                    const label =
                      chip.value >= 1000
                        ? `${(chip.value / 1000).toFixed(chip.value % 1000 === 0 ? 0 : 1)}k`
                        : String(chip.value);
                    return (
                      <div
                        key={chip.id}
                        className="rounded-xl border border-white/10 bg-[#0C0F16] p-2.5 flex items-center gap-2.5"
                      >
                        <div
                          className="w-9 h-9 rounded-full flex items-center justify-center font-mono text-[10px] font-bold text-white ring-2 ring-dashed ring-white/40 shrink-0"
                          style={{ backgroundColor: chip.color }}
                        >
                          {label}
                        </div>
                        <input
                          type="number"
                          min={1}
                          value={chip.value}
                          onChange={(e) => {
                            const val = Math.max(1, Number(e.target.value) || 1);
                            setChips((prev) =>
                              prev.map((c) => (c.id === chip.id ? { ...c, value: val } : c))
                            );
                          }}
                          className="w-full rounded-lg bg-[#08090C] border border-white/10 px-2 py-1.5 text-xs font-mono text-white"
                        />
                        <input
                          type="color"
                          value={chip.color}
                          onChange={(e) =>
                            setChips((prev) =>
                              prev.map((c) =>
                                c.id === chip.id ? { ...c, color: e.target.value } : c
                              )
                            )
                          }
                          className="w-8 h-7 rounded cursor-pointer bg-transparent border-0 p-0 shrink-0"
                        />
                        <button
                          type="button"
                          disabled={chips.length <= 1}
                          onClick={() => setChips((prev) => prev.filter((c) => c.id !== chip.id))}
                          className="p-1.5 text-slate-400 hover:text-rose-300 cursor-pointer disabled:opacity-35"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl bg-[#090B10] border border-white/10 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold text-white">
                      Stack inicial y reparto sugerido
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Cantidad total de fichas iniciales por asiento
                    </p>
                  </div>
                  <input
                    type="number"
                    min={500}
                    step={500}
                    value={startingStack}
                    onChange={(e) =>
                      setStartingStack(Math.max(500, Number(e.target.value) || 500))
                    }
                    className="w-32 rounded-xl bg-[#08090C] border border-white/10 px-3 py-2 text-sm font-mono text-white text-right"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  {chipBreakdown.map(({ chip, count }) => {
                    const label =
                      chip.value >= 1000
                        ? `${(chip.value / 1000).toFixed(chip.value % 1000 === 0 ? 0 : 1)}k`
                        : String(chip.value);
                    return (
                      <div key={chip.id} className="flex flex-col items-center gap-1">
                        <div
                          className="w-10 h-10 rounded-full flex items-center justify-center font-mono text-[10px] font-bold text-white ring-2 ring-dashed ring-white/40"
                          style={{ backgroundColor: chip.color }}
                        >
                          {label}
                        </div>
                        <span className="font-mono text-xs font-bold text-slate-200">
                          ×{count}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'pots' && (
            <SidePotCalculatorPanel
              players={sidePotPlayers}
              onChangePlayers={setSidePotPlayers}
              title={`Botes paralelos · ${name.trim() || 'Torneo'}`}
              subtitle="Configura escenarios All-In específicos de este torneo y guarda la configuración"
              compact
            />
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 border-t border-white/10 bg-[#0B0D13] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {isEdit && initialTournament ? (
              confirmDelete ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      deleteTournament(initialTournament.id);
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
                  <span>Eliminar Torneo</span>
                </button>
              )
            ) : (
              <span className="text-[11px] text-slate-400">
                Todo se guarda individualmente para este torneo.
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl bg-[#1A1D26] text-slate-300 hover:text-white text-xs font-semibold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => saveAndMaybeOpenClock(true)}
              className="px-3.5 py-2 rounded-xl bg-[#151B27] hover:bg-[#1E2738] border border-[#E2BD6C]/45 text-[#F3D68A] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{isEdit ? 'Guardar y Abrir Reloj' : 'Crear y Asignar Reloj'}</span>
            </button>
            <button
              type="button"
              onClick={() => saveAndMaybeOpenClock(false)}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer shadow-lg shadow-rose-950/40"
            >
              {isEdit ? 'Guardar Cambios' : 'Crear Torneo'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
