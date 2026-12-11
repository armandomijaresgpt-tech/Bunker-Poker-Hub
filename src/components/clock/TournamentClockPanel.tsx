import React, { useMemo, useState } from 'react';
import {
  Award,
  ExternalLink,
  Maximize2,
  Minimize2,
  Minus,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Settings2,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AnteMode, ClockBlindRow, ClockTournamentPreset } from '../../types/poker';
import {
  HAND_RANKINGS_LIST,
  formatClockCompactMMSS,
  formatClockHMS,
  formatClockMMSS,
  getEffectiveAnte,
} from './clockDefaults';

interface TournamentClockPanelProps {
  preset: ClockTournamentPreset;
  eventKindLabel?: string;
  currentRowIndex: number;
  secondsLeft: number;
  totalElapsedSeconds: number;
  isRunning: boolean;
  clockMuted: boolean;
  isTvMode: boolean;
  entriesCount: number;
  activePlayersCount: number;
  rebuysCount: number;
  addonsCount: number;
  knockoutsCount: number;
  onToggleRun: () => void;
  onAdjustMinutes: (deltaMin: number) => void;
  onResetCurrentLevel: () => void;
  onResetMatch: () => void;
  onPrevLevel: () => void;
  onNextLevel: () => void;
  onJumpToRow: (index: number) => void;
  onToggleMute: () => void;
  onToggleTvMode: () => void;
  onEditEvent?: () => void;
  onEnterEventTable?: () => void;
  onAddPlayer: () => void;
  onRemovePlayer: () => void;
  onChangeRebuys: (delta: number) => void;
  onChangeAddons: (delta: number) => void;
  onChangeKnockouts: (delta: number) => void;
  onUpdateLevelsLive?: (nextLevels: ClockBlindRow[], anteModeOverride?: AnteMode) => void;
  isLiveStreaming?: boolean;
  onStartOrViewStream?: () => void;
}

export const TournamentClockPanel: React.FC<TournamentClockPanelProps> = ({
  preset,
  eventKindLabel,
  currentRowIndex,
  secondsLeft,
  totalElapsedSeconds,
  isRunning,
  clockMuted,
  isTvMode,
  entriesCount,
  activePlayersCount,
  rebuysCount,
  addonsCount,
  knockoutsCount,
  onToggleRun,
  onAdjustMinutes,
  onResetCurrentLevel,
  onResetMatch,
  onPrevLevel,
  onNextLevel,
  onJumpToRow,
  onToggleMute,
  onToggleTvMode,
  onEditEvent,
  onEnterEventTable,
  onAddPlayer,
  onRemovePlayer,
  onChangeRebuys,
  onChangeAddons,
  onChangeKnockouts,
  onUpdateLevelsLive,
  isLiveStreaming = false,
  onStartOrViewStream,
}) => {
  const [showHandsModal, setShowHandsModal] = useState(false);
  const [showLiveIntervals, setShowLiveIntervals] = useState(false);

  const rows = preset.levels;
  const safeIdx = Math.min(Math.max(0, currentRowIndex), Math.max(0, rows.length - 1));
  const currentRow = rows[safeIdx];
  const nextRow = rows[safeIdx + 1];
  const prevRow = safeIdx > 0 ? rows[safeIdx - 1] : undefined;

  const levelNumbersByRow = useMemo(() => {
    let n = 0;
    return rows.map((r) => (r.type === 'break' ? null : ++n));
  }, [rows]);

  const currentLevelNumber = levelNumbersByRow[safeIdx] ?? 0;
  const currentDurationSec = Math.max(60, (currentRow?.durationMin ?? 15) * 60);
  const progressPct = Math.min(
    100,
    Math.max(0, Math.round(((currentDurationSec - secondsLeft) / currentDurationSec) * 100))
  );

  // Calculate seconds until next break
  const secondsUntilBreak = useMemo(() => {
    if (!currentRow || currentRow.type === 'break') return 0;
    const nextBreakIdx = rows.findIndex((r, i) => i > safeIdx && r.type === 'break');
    if (nextBreakIdx < 0) return null;
    let total = secondsLeft;
    for (let i = safeIdx + 1; i < nextBreakIdx; i++) {
      total += Math.max(1, rows[i].durationMin) * 60;
    }
    return total;
  }, [rows, safeIdx, currentRow, secondsLeft]);

  // Calculate seconds remaining for rebuys window
  const secondsUntilRebuyClose = useMemo(() => {
    if (preset.rebuyLimitLevel <= 0) return 0;
    let levelCounter = 0;
    let limitRowIdx = -1;
    for (let i = 0; i < rows.length; i++) {
      if (rows[i].type === 'level') {
        levelCounter++;
        if (levelCounter === preset.rebuyLimitLevel) {
          limitRowIdx = i;
          break;
        }
      }
    }
    if (limitRowIdx < 0 || safeIdx > limitRowIdx) return 0;
    let total = secondsLeft;
    for (let i = safeIdx + 1; i <= limitRowIdx; i++) {
      total += Math.max(1, rows[i].durationMin) * 60;
    }
    return total;
  }, [rows, safeIdx, preset.rebuyLimitLevel, secondsLeft]);

  // Compute Prize Pool
  const calculatedPool = useMemo(() => {
    const baseEntries = Math.max(1, entriesCount);
    const total =
      baseEntries * preset.buyIn +
      rebuysCount * preset.rebuyCost +
      addonsCount * preset.addonCost;
    return Math.max(preset.buyIn, total);
  }, [entriesCount, rebuysCount, addonsCount, preset]);

  const payoutItems = useMemo(() => {
    if (preset.payoutMode === 'manual') {
      return preset.payoutFixedAmounts.map((amt, i) => ({
        place: i + 1,
        label: `${i + 1}.º`,
        amount: amt,
      }));
    }
    return preset.payoutPercentages.map((pct, i) => ({
      place: i + 1,
      label: `${i + 1}.º (${pct}%)`,
      amount: Math.round((calculatedPool * pct) / 100),
    }));
  }, [preset, calculatedPool]);

  // Chip & stack stats
  const totalChipsInPlay = useMemo(() => {
    const basePlayers = Math.max(1, entriesCount);
    return (
      basePlayers * preset.startingStack +
      rebuysCount * preset.rebuyStack +
      addonsCount * preset.addonStack
    );
  }, [entriesCount, rebuysCount, addonsCount, preset]);

  const avgStack = useMemo(() => {
    const alive = Math.max(1, activePlayersCount);
    return Math.round(totalChipsInPlay / alive);
  }, [totalChipsInPlay, activePlayersCount]);

  const effectiveAnte = getEffectiveAnte(currentRow, preset.anteMode);
  const nextAnte = getEffectiveAnte(nextRow, preset.anteMode);
  const isCritical = secondsLeft <= 10 && isRunning;

  return (
    <div className="space-y-4">
      {/* Main Grid: Clock Stage + Right Side Info Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Main Clock Panel */}
        <div className="lg:col-span-8 rounded-2xl luxury-card border border-white/10 p-5 sm:p-7 flex flex-col justify-between gap-6">
          {/* Header Row */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                {eventKindLabel && (
                  <span className="px-2 py-0.5 rounded-md bg-rose-500/15 border border-rose-500/35 text-[10px] font-bold uppercase tracking-wider text-rose-300">
                    {eventKindLabel}
                  </span>
                )}
                <p className="text-xs font-medium text-slate-400">{preset.name}</p>
              </div>
              <div className="flex items-center gap-2 mt-1">
                <span
                  className={`font-display text-lg font-bold ${
                    currentRow?.type === 'break' ? 'text-[#E2BD6C]' : 'text-white'
                  }`}
                >
                  {currentRow?.type === 'break'
                    ? currentRow.label || 'Descanso'
                    : `Nivel ${currentLevelNumber}`}
                </span>
                <span className="text-xs text-slate-500">·</span>
                <span className="text-xs font-semibold text-[#E2BD6C]">{preset.tagLabel}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {!isTvMode && onStartOrViewStream && (
                <button
                  type="button"
                  onClick={onStartOrViewStream}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                    isLiveStreaming
                      ? 'bg-rose-600 text-white border-rose-400 shadow-md shadow-rose-950/40'
                      : 'bg-[#131720] hover:bg-[#1B202C] border-rose-500/35 text-rose-300'
                  }`}
                >
                  <Radio className={`w-3.5 h-3.5 ${isLiveStreaming ? 'animate-pulse' : ''}`} />
                  <span>{isLiveStreaming ? 'En Vivo' : 'Transmitir'}</span>
                </button>
              )}
              {!isTvMode && onUpdateLevelsLive && (
                <button
                  type="button"
                  onClick={() => setShowLiveIntervals((v) => !v)}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                    showLiveIntervals
                      ? 'bg-[#E2BD6C]/20 border-[#E2BD6C]/50 text-[#F3D68A]'
                      : 'bg-[#131720] hover:bg-[#1B202C] border-white/15 text-slate-200'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#E2BD6C]" />
                  <span>Intervalos</span>
                </button>
              )}
              {!isTvMode && onEditEvent && (
                <button
                  type="button"
                  onClick={onEditEvent}
                  className="px-3 py-1.5 rounded-xl bg-[#131720] hover:bg-[#1B202C] border border-[#E2BD6C]/35 text-xs font-semibold text-[#F3D68A] flex items-center gap-1.5 cursor-pointer"
                >
                  <Settings2 className="w-3.5 h-3.5" />
                  <span>Editar Evento</span>
                </button>
              )}
              {!isTvMode && onEnterEventTable && (
                <button
                  type="button"
                  onClick={onEnterEventTable}
                  className="px-3 py-1.5 rounded-xl bg-[#131720] hover:bg-[#1B202C] border border-white/10 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Mesa 3D</span>
                </button>
              )}
              <button
                type="button"
                onClick={onResetCurrentLevel}
                title="Reiniciar nivel actual"
                className="p-2 rounded-xl bg-[#131720] hover:bg-[#1B202C] border border-white/10 text-slate-300 hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                title={clockMuted ? 'Activar avisos sonoros' : 'Silenciar avisos'}
                className="p-2 rounded-xl bg-[#131720] hover:bg-[#1B202C] border border-white/10 text-slate-300 hover:text-white cursor-pointer"
              >
                {clockMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={onToggleTvMode}
                title={isTvMode ? 'Salir de Modo TV' : 'Modo TV pantalla completa'}
                className="p-2 rounded-xl bg-[#131720] hover:bg-[#1B202C] border border-white/10 text-slate-300 hover:text-white cursor-pointer"
              >
                {isTvMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Giant Countdown Display */}
          <div className="space-y-4 text-center">
            <div
              className={`font-mono font-bold tracking-tight tabular-nums select-none transition-colors ${
                isTvMode ? 'text-7xl sm:text-8xl lg:text-9xl' : 'text-6xl sm:text-7xl lg:text-[84px]'
              } leading-none ${
                isCritical
                  ? 'text-rose-400 animate-pulse'
                  : currentRow?.type === 'break'
                    ? 'text-[#F3D68A]'
                    : 'text-white'
              }`}
            >
              {formatClockMMSS(secondsLeft)}
            </div>

            {/* Level Progress Bar */}
            <div className="w-full h-2.5 rounded-full bg-[#151923] border border-white/5 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  isCritical
                    ? 'bg-rose-500'
                    : currentRow?.type === 'break'
                      ? 'bg-[#E2BD6C]'
                      : 'bg-rose-600'
                }`}
                style={{ width: `${Math.max(3, 100 - progressPct)}%` }}
              />
            </div>

            {/* Adjust & Meta Timers Strip */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-mono text-slate-400 tabular-nums">
              <div className="flex items-center justify-center sm:justify-start gap-3">
                <button
                  type="button"
                  onClick={() => onAdjustMinutes(-1)}
                  className="hover:text-white cursor-pointer px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/10"
                >
                  -1m
                </button>
                <button
                  type="button"
                  onClick={() => onAdjustMinutes(1)}
                  className="hover:text-white cursor-pointer px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/10"
                >
                  +1m
                </button>
                <button
                  type="button"
                  onClick={onResetCurrentLevel}
                  className="hover:text-white cursor-pointer flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/10"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reiniciar</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-center sm:justify-end gap-x-4 gap-y-1 text-[11px]">
                <span>
                  Descanso en:{' '}
                  <strong className="text-slate-200">
                    {secondsUntilBreak === null
                      ? '—'
                      : currentRow?.type === 'break'
                        ? 'En curso'
                        : formatClockHMS(secondsUntilBreak)}
                  </strong>
                </span>
                <span>
                  Rebuys:{' '}
                  <strong className="text-slate-200">
                    {secondsUntilRebuyClose > 0 ? formatClockCompactMMSS(secondsUntilRebuyClose) : 'Cerrados'}
                  </strong>
                </span>
                <span>
                  Total: <strong className="text-slate-200">{formatClockHMS(totalElapsedSeconds)}</strong>
                </span>
              </div>
            </div>
          </div>

          {/* Primary Play / Pause / Skip Transport Controls */}
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={onPrevLevel}
              disabled={safeIdx <= 0}
              aria-label="Nivel anterior"
              className="w-12 h-12 rounded-xl bg-[#141822] hover:bg-[#1E2433] border border-white/15 text-slate-200 flex items-center justify-center cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            >
              <SkipBack className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={onToggleRun}
              className={`min-w-[172px] h-12 px-6 rounded-xl font-display font-bold text-base text-white flex items-center justify-center gap-2.5 shadow-lg cursor-pointer transition-colors ${
                isRunning
                  ? 'bg-amber-600 hover:bg-amber-500 shadow-amber-950/40'
                  : 'bg-rose-600 hover:bg-rose-500 shadow-rose-950/40'
              }`}
            >
              {isRunning ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 fill-white" />}
              <span>{isRunning ? 'Pausar' : 'Iniciar'}</span>
            </button>

            <button
              type="button"
              onClick={onNextLevel}
              disabled={safeIdx >= rows.length - 1}
              aria-label="Siguiente nivel"
              className="w-12 h-12 rounded-xl bg-[#141822] hover:bg-[#1E2433] border border-white/15 text-slate-200 flex items-center justify-center cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
            >
              <SkipForward className="w-5 h-5" />
            </button>
          </div>

          {/* Blinds & Ante Big Readout */}
          <div className="pt-5 border-t border-white/10 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center text-center">
              <div className="sm:col-span-8">
                <span className="text-xs text-slate-400 block mb-1">
                  {currentRow?.type === 'break' ? 'Estado de Mesa' : 'Ciegas actuales'}
                </span>
                <div className="font-mono text-4xl sm:text-5xl font-bold text-white tabular-nums tracking-tight">
                  {currentRow?.type === 'break'
                    ? 'DESCANSO'
                    : `${(currentRow?.smallBlind ?? 0).toLocaleString('es-ES')} / ${(
                        currentRow?.bigBlind ?? 0
                      ).toLocaleString('es-ES')}`}
                </div>
              </div>
              <div className="sm:col-span-4 sm:border-l sm:border-white/10">
                <span className="text-xs text-slate-400 block mb-1">
                  {preset.anteMode === 'big_blind_ante' ? 'BB Ante' : 'Ante'}
                </span>
                <div className="font-mono text-4xl sm:text-5xl font-bold text-[#E2BD6C] tabular-nums">
                  {currentRow?.type === 'break' ? '—' : effectiveAnte.toLocaleString('es-ES')}
                </div>
              </div>
            </div>

            {/* Previous / Next Blinds Strip */}
            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/5 text-xs">
              <div className="rounded-xl bg-[#0A0C12] border border-white/5 px-3 py-2 flex items-center justify-between gap-2">
                <span className="text-slate-500">Anterior</span>
                <span className="font-mono font-semibold text-slate-300 tabular-nums">
                  {prevRow
                    ? prevRow.type === 'break'
                      ? 'Descanso'
                      : `${prevRow.smallBlind}/${prevRow.bigBlind}`
                    : '—'}
                </span>
              </div>
              <div className="rounded-xl bg-[#0A0C12] border border-white/5 px-3 py-2 flex items-center justify-between gap-2">
                <span className="text-slate-500">Siguiente</span>
                <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                  {nextRow
                    ? nextRow.type === 'break'
                      ? `Descanso (${nextRow.durationMin}m)`
                      : `${nextRow.smallBlind}/${nextRow.bigBlind}${nextAnte > 0 ? ` · A:${nextAnte}` : ''}`
                    : 'Nivel Final'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Side Column: Bolsa, Fichas, Progresión */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          {/* Bolsa de premios */}
          <div className="rounded-2xl luxury-card border border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-white flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#E2BD6C]" />
                <span>Bolsa de premios</span>
              </h3>
              <span className="font-mono text-lg font-bold text-emerald-400 tabular-nums">
                {calculatedPool.toLocaleString('es-ES')}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {payoutItems.slice(0, 6).map((item) => (
                <div
                  key={item.place}
                  className="rounded-xl bg-[#0A0D13] border border-white/10 p-2 text-center"
                >
                  <span className="block text-[10px] text-slate-400">{item.label}</span>
                  <span className="block font-mono text-xs font-bold text-white mt-0.5 tabular-nums">
                    {item.amount.toLocaleString('es-ES')}
                  </span>
                </div>
              ))}
            </div>

            <p className="text-[11px] text-slate-500">
              {preset.payoutMode === 'auto'
                ? 'Cálculo automático según entradas y recompras'
                : 'Distribución fija manual configurada'}
            </p>
          </div>

          {/* Fichas en mesa + Guía de manos */}
          <div className="rounded-2xl luxury-card border border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-white">Fichas en mesa</h3>
              <button
                type="button"
                onClick={() => setShowHandsModal(true)}
                className="text-xs font-semibold text-slate-300 hover:text-[#E2BD6C] flex items-center gap-1 cursor-pointer"
              >
                <Award className="w-3.5 h-3.5 text-[#E2BD6C]" />
                <span>Guía de manos</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {preset.chips.map((chip) => {
                const shortVal =
                  chip.value >= 1000 ? `${(chip.value / 1000).toFixed(chip.value % 1000 === 0 ? 0 : 1)}k` : String(chip.value);
                return (
                  <div
                    key={chip.id}
                    className="w-11 h-11 rounded-full flex items-center justify-center font-mono text-[11px] font-bold text-white shadow-md ring-2 ring-dashed ring-white/40 border-2 border-[#08090C]"
                    style={{ backgroundColor: chip.color }}
                    title={`Ficha ${chip.value.toLocaleString('es-ES')} pts`}
                  >
                    {shortVal}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Progresión de niveles */}
          <div className="rounded-2xl luxury-card border border-white/10 p-4 flex-1 flex flex-col gap-3 min-h-[220px]">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-white">Progresión de niveles</h3>
              <button
                type="button"
                onClick={onResetMatch}
                className="text-[11px] font-semibold text-slate-400 hover:text-rose-300 cursor-pointer"
              >
                Reiniciar partida
              </button>
            </div>

            <div className="flex-1 max-h-[240px] overflow-y-auto pr-1 space-y-1">
              {rows.map((row, idx) => {
                const isActive = idx === safeIdx;
                const lvlNum = levelNumbersByRow[idx];
                const ante = getEffectiveAnte(row, preset.anteMode);
                return (
                  <button
                    key={row.id}
                    type="button"
                    onClick={() => onJumpToRow(idx)}
                    className={`w-full px-3 py-2 rounded-xl text-xs font-mono flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-rose-600/20 border border-rose-500/50 text-white font-bold'
                        : row.type === 'break'
                          ? 'bg-[#E2BD6C]/10 border border-[#E2BD6C]/25 text-[#F3D68A]'
                          : 'hover:bg-white/[0.04] text-slate-400 border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-8 text-left shrink-0 text-[11px]">
                        {row.type === 'break' ? 'DESC' : `N${lvlNum}`}
                      </span>
                      <span className="truncate">
                        {row.type === 'break'
                          ? row.label || 'Descanso'
                          : `${row.smallBlind}/${row.bigBlind}`}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0 text-[11px] tabular-nums">
                      {row.type === 'level' && ante > 0 && (
                        <span className="text-[#E2BD6C]">A:{ante}</span>
                      )}
                      <span className="text-slate-400">{row.durationMin}m</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Real-Time Interactive Blind Interval Customizer Panel */}
      {!isTvMode && showLiveIntervals && onUpdateLevelsLive && (
        <div className="rounded-2xl luxury-card border border-[#E2BD6C]/40 p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/10">
            <div>
              <h3 className="font-display text-sm font-bold text-white flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#E2BD6C]" />
                <span>Personalización de Intervalos y Ciegas en Tiempo Real</span>
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Ajusta los minutos, ciegas o ante por nivel al instante sin detener el reloj en marcha.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] text-slate-400 uppercase tracking-wider mr-1">
                Todos los niveles:
              </span>
              {[5, 10, 15, 20].map((presetMin) => (
                <button
                  key={presetMin}
                  type="button"
                  onClick={() => {
                    const updated = rows.map((r) =>
                      r.type === 'level' ? { ...r, durationMin: presetMin } : r
                    );
                    onUpdateLevelsLive(updated);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#131722] hover:bg-[#1D2434] border border-white/15 text-[11px] font-mono font-semibold text-emerald-300 cursor-pointer"
                >
                  {presetMin}m
                </button>
              ))}
              <select
                value={preset.anteMode}
                onChange={(e) => onUpdateLevelsLive(rows, e.target.value as AnteMode)}
                className="rounded-lg bg-[#131722] border border-white/15 px-2 py-1 text-[11px] text-[#E2BD6C] focus:outline-none cursor-pointer"
              >
                <option value="none">Sin Ante</option>
                <option value="per_player">Ante por jugador</option>
                <option value="big_blind_ante">Big Blind Ante</option>
              </select>
              <button
                type="button"
                onClick={() => setShowLiveIntervals(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2 max-h-[260px] overflow-y-auto pr-1">
            {rows.map((row, idx) => {
              const isCurrent = idx === safeIdx;
              const isBreak = row.type === 'break';
              const lvlNum = levelNumbersByRow[idx];

              const patchRow = (patch: Partial<ClockBlindRow>) => {
                const updated = rows.map((r, rIdx) => (rIdx === idx ? { ...r, ...patch } : r));
                onUpdateLevelsLive(updated);
              };

              return (
                <div
                  key={row.id}
                  className={`rounded-xl border p-2.5 space-y-2 ${
                    isCurrent
                      ? 'bg-rose-950/30 border-rose-500/50'
                      : isBreak
                        ? 'bg-[#E2BD6C]/10 border-[#E2BD6C]/30'
                        : 'bg-[#0B0E14] border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-xs font-mono font-bold ${
                          isCurrent ? 'text-rose-300' : isBreak ? 'text-[#F3D68A]' : 'text-white'
                        }`}
                      >
                        {isBreak ? row.label || 'Descanso' : `Nivel ${lvlNum}`}
                      </span>
                      {isCurrent && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px] font-bold uppercase">
                          En curso
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => patchRow({ durationMin: Math.max(1, row.durationMin - 1) })}
                        className="w-6 h-6 rounded bg-[#151A25] border border-white/10 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <input
                        type="number"
                        min={1}
                        max={120}
                        value={row.durationMin}
                        onChange={(e) =>
                          patchRow({ durationMin: Math.max(1, Number(e.target.value) || 1) })
                        }
                        className="w-11 rounded bg-[#08090C] border border-white/10 py-0.5 text-center text-xs font-mono font-bold text-emerald-300 tabular-nums"
                      />
                      <span className="text-[10px] text-slate-400">m</span>
                      <button
                        type="button"
                        onClick={() => patchRow({ durationMin: Math.min(120, row.durationMin + 1) })}
                        className="w-6 h-6 rounded bg-[#151A25] border border-white/10 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {!isBreak && (
                    <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                      <label className="block">
                        <span className="text-slate-500 block mb-0.5">SB</span>
                        <input
                          type="number"
                          min={1}
                          value={row.smallBlind}
                          onChange={(e) =>
                            patchRow({ smallBlind: Math.max(1, Number(e.target.value) || 1) })
                          }
                          className="w-full rounded bg-[#08090C] border border-white/10 px-1.5 py-1 text-center font-mono text-white tabular-nums"
                        />
                      </label>
                      <label className="block">
                        <span className="text-slate-500 block mb-0.5">BB</span>
                        <input
                          type="number"
                          min={2}
                          value={row.bigBlind}
                          onChange={(e) =>
                            patchRow({ bigBlind: Math.max(2, Number(e.target.value) || 2) })
                          }
                          className="w-full rounded bg-[#08090C] border border-white/10 px-1.5 py-1 text-center font-mono text-white tabular-nums"
                        />
                      </label>
                      <label className="block">
                        <span className="text-slate-500 block mb-0.5">Ante</span>
                        <input
                          type="number"
                          min={0}
                          disabled={preset.anteMode === 'none'}
                          value={preset.anteMode === 'none' ? 0 : row.ante}
                          onChange={(e) =>
                            patchRow({ ante: Math.max(0, Number(e.target.value) || 0) })
                          }
                          className="w-full rounded bg-[#08090C] border border-white/10 px-1.5 py-1 text-center font-mono text-[#E2BD6C] tabular-nums disabled:opacity-40"
                        />
                      </label>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Live Table Control Strip */}
      <div className="rounded-2xl luxury-card border border-white/10 p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 flex-1">
          <div className="rounded-xl bg-[#0A0D13] border border-white/10 px-3 py-2.5">
            <span className="text-[11px] text-slate-400 block">Stack prom</span>
            <span className="font-mono text-base font-bold text-white tabular-nums">
              {avgStack.toLocaleString('es-ES')}
            </span>
          </div>
          <div className="rounded-xl bg-[#0A0D13] border border-white/10 px-3 py-2.5">
            <span className="text-[11px] text-slate-400 block">En juego</span>
            <span className="font-mono text-base font-bold text-emerald-400 tabular-nums">
              {activePlayersCount} / {entriesCount}
            </span>
          </div>
          <div className="rounded-xl bg-[#0A0D13] border border-white/10 px-3 py-2.5">
            <span className="text-[11px] text-slate-400 block">Rebuys</span>
            <span className="font-mono text-base font-bold text-white tabular-nums">
              {rebuysCount}
            </span>
          </div>
          <div className="rounded-xl bg-[#0A0D13] border border-white/10 px-3 py-2.5">
            <span className="text-[11px] text-slate-400 block">Add-ons</span>
            <span className="font-mono text-base font-bold text-white tabular-nums">
              {addonsCount}
            </span>
          </div>
          <div className="rounded-xl bg-[#0A0D13] border border-white/10 px-3 py-2.5">
            <span className="text-[11px] text-slate-400 block">Knockouts</span>
            <span className="font-mono text-base font-bold text-[#E2BD6C] tabular-nums">
              {knockoutsCount}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onAddPlayer}
            className="px-3 py-2 rounded-xl bg-[#161B26] hover:bg-[#1F2737] border border-white/15 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
          >
            <Users className="w-3.5 h-3.5 text-emerald-400" />
            <span>+ Jugador</span>
          </button>
          <button
            type="button"
            onClick={onRemovePlayer}
            disabled={activePlayersCount <= 1}
            className="px-3 py-2 rounded-xl bg-[#161B26] hover:bg-rose-950/60 border border-white/15 text-xs font-semibold text-slate-200 flex items-center gap-1 cursor-pointer disabled:opacity-40"
          >
            <Minus className="w-3.5 h-3.5 text-rose-400" />
            <span>Jugador</span>
          </button>

          <div className="flex items-center rounded-xl border border-white/15 bg-[#121620] overflow-hidden">
            <button
              type="button"
              onClick={() => onChangeRebuys(1)}
              className="px-3 py-2 text-xs font-semibold text-white hover:bg-white/[0.06] flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-sky-400" />
              <span>Rebuy</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeRebuys(-1)}
              disabled={rebuysCount <= 0}
              className="px-2 py-2 text-xs text-slate-400 hover:text-white border-l border-white/10 cursor-pointer disabled:opacity-35"
            >
              -1
            </button>
          </div>

          <div className="flex items-center rounded-xl border border-white/15 bg-[#121620] overflow-hidden">
            <button
              type="button"
              onClick={() => onChangeAddons(1)}
              className="px-3 py-2 text-xs font-semibold text-white hover:bg-white/[0.06] flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-emerald-400" />
              <span>Add-on</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeAddons(-1)}
              disabled={addonsCount <= 0}
              className="px-2 py-2 text-xs text-slate-400 hover:text-white border-l border-white/10 cursor-pointer disabled:opacity-35"
            >
              -1
            </button>
          </div>

          <div className="flex items-center rounded-xl border border-white/15 bg-[#121620] overflow-hidden">
            <button
              type="button"
              onClick={() => onChangeKnockouts(1)}
              className="px-3 py-2 text-xs font-semibold text-white hover:bg-white/[0.06] flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[#E2BD6C]" />
              <span>KO</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeKnockouts(-1)}
              disabled={knockoutsCount <= 0}
              className="px-2 py-2 text-xs text-slate-400 hover:text-white border-l border-white/10 cursor-pointer disabled:opacity-35"
            >
              -1
            </button>
          </div>
        </div>
      </div>

      {/* Hand Rankings Quick Guide Modal */}
      {showHandsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2.5 sm:p-4">
          <div className="w-full max-w-lg rounded-2xl luxury-card border border-[#E2BD6C]/35 p-4 sm:p-6 shadow-2xl max-h-[92%] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div>
                <h2 className="font-display text-lg font-bold text-white">
                  Orden de manos de póker
                </h2>
                <p className="text-xs text-slate-400">
                  De mayor a menor valor en Texas Hold’em
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowHandsModal(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="divide-y divide-white/10">
              {HAND_RANKINGS_LIST.map((h) => (
                <div
                  key={h.rank}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-white">
                      <span className="font-mono text-slate-400 mr-1.5">{h.rank}</span>
                      {h.name}
                    </div>
                    <p className="text-[11px] text-slate-400">{h.desc}</p>
                  </div>
                  <div className="flex items-center gap-1 font-mono font-bold shrink-0">
                    {h.example.map((c, idx) => (
                      <span
                        key={idx}
                        className={`px-1.5 py-0.5 rounded bg-[#0A0C12] border border-white/10 ${
                          c.isRed ? 'text-rose-400' : 'text-slate-100'
                        }`}
                      >
                        {c.label}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
