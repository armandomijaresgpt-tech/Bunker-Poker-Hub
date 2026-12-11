import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Clock,
  Coffee,
  HelpCircle,
  Layers,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Plus,
  Sliders,
  Sparkles,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { usePokerApp } from '../context/PokerAppContext';
import {
  AnteMode,
  ClockBlindRow,
  ClockTournamentPreset,
  PokerGameVariant,
  TournamentFormat,
  TournamentItem,
} from '../types/poker';
import { TournamentStructureModal } from './TournamentStructureModal';
import { TournamentClockPanel } from './clock/TournamentClockPanel';
import {
  clockRowsToBlindSchedule,
  formatClockCompactMMSS,
  generateBlindIncrementRows,
  summarizeStructureMeta,
  tableToClockPreset,
  tournamentToClockPreset,
} from './clock/clockDefaults';

import {
  canBroadcastLiveStream,
  canCreateTournamentsOrLeagues,
} from '../utils/authCrypto';

export const ClockDirectorView: React.FC = () => {
  const {
    currentUser,
    tournaments,
    tables,
    leagues,
    eventClocks,
    focusedClockId,
    clockAudioMuted,
    setClockAudioMuted,
    assignClockToTarget,
    removeEventClock,
    focusEventClock,
    toggleEventClockRun,
    adjustEventClockMinutes,
    resetEventClockLevel,
    resetEventClockMatch,
    stepEventClockLevel,
    jumpEventClockRow,
    updateEventClockCounters,
    updateClockLevelsLive,
    liveStreams,
    startLiveStream,
    watchLiveStream,
    createTournament,
    updateTournament,
    updateTableConfig,
    joinTournament,
    joinTable,
    pushNotification,
  } = usePokerApp();

  const canCreateOfficial = canCreateTournamentsOrLeagues(currentUser);
  const canStream = canBroadcastLiveStream(currentUser);

  const [isTvMode, setIsTvMode] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showIncrementEditor, setShowIncrementEditor] = useState(false);
  const [editingTournament, setEditingTournament] = useState<TournamentItem | null>(null);

  // Interactive Blind Increment & Official Tournament Scheduler State
  const [editorTargetMode, setEditorTargetMode] = useState<'new_official' | 'focused_event'>(
    'new_official'
  );
  const [schedName, setSchedName] = useState('Copa Oficial Bunker Nocturna');
  const [schedVariant, setSchedVariant] = useState<PokerGameVariant>('texas_holdem');
  const [schedFormat, setSchedFormat] = useState<TournamentFormat>('Sit & Go Estructurado');
  const [schedLeague, setSchedLeague] = useState(leagues[0]?.name ?? 'Liga Diamante Élite');
  const [schedMaxPlayers, setSchedMaxPlayers] = useState(9);
  const [schedEntry, setSchedEntry] = useState(1500);
  const [schedStartingStack, setSchedStartingStack] = useState(12000);
  const [schedDelayMin, setSchedDelayMin] = useState(5);

  const [baseSb, setBaseSb] = useState(25);
  const [baseBb, setBaseBb] = useState(50);
  const [incrementPct, setIncrementPct] = useState(40);
  const [roundTo, setRoundTo] = useState(25);
  const [durationMin, setDurationMin] = useState(15);
  const [levelsCount, setLevelsCount] = useState(12);
  const [breakEvery, setBreakEvery] = useState(4);
  const [breakDurationMin, setBreakDurationMin] = useState(10);
  const [anteMode, setAnteMode] = useState<AnteMode>('per_player');
  const [antePct, setAntePct] = useState(12.5);

  const [previewRows, setPreviewRows] = useState<ClockBlindRow[]>(() =>
    generateBlindIncrementRows({
      baseSb: 25,
      baseBb: 50,
      levelsCount: 12,
      incrementPct: 40,
      roundTo: 25,
      durationMin: 15,
      anteMode: 'per_player',
      antePct: 12.5,
      breakEvery: 4,
      breakDurationMin: 10,
    })
  );

  const stageRef = useRef<HTMLDivElement | null>(null);

  const regeneratePreview = useCallback(
    (overrides?: {
      baseSb?: number;
      baseBb?: number;
      levelsCount?: number;
      incrementPct?: number;
      roundTo?: number;
      durationMin?: number;
      anteMode?: AnteMode;
      antePct?: number;
      breakEvery?: number;
      breakDurationMin?: number;
    }) => {
      const sb = overrides?.baseSb ?? baseSb;
      const bb = overrides?.baseBb ?? baseBb;
      const rows = generateBlindIncrementRows({
        baseSb: sb,
        baseBb: bb,
        levelsCount: overrides?.levelsCount ?? levelsCount,
        incrementPct: overrides?.incrementPct ?? incrementPct,
        roundTo: overrides?.roundTo ?? roundTo,
        durationMin: overrides?.durationMin ?? durationMin,
        anteMode: overrides?.anteMode ?? anteMode,
        antePct: overrides?.antePct ?? antePct,
        breakEvery: overrides?.breakEvery ?? breakEvery,
        breakDurationMin: overrides?.breakDurationMin ?? breakDurationMin,
      });
      setPreviewRows(rows);
    },
    [
      baseSb,
      baseBb,
      levelsCount,
      incrementPct,
      roundTo,
      durationMin,
      anteMode,
      antePct,
      breakEvery,
      breakDurationMin,
    ]
  );

  // Sync fullscreen exit
  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement && isTvMode) {
        setIsTvMode(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [isTvMode]);

  const toggleTvMode = useCallback(() => {
    setIsTvMode((prev) => {
      const next = !prev;
      if (next) {
        setShowIncrementEditor(false);
        try {
          void stageRef.current?.requestFullscreen?.();
        } catch {
          // ignore fullscreen refusal
        }
      } else {
        try {
          if (document.fullscreenElement) void document.exitFullscreen?.();
        } catch {
          // ignore
        }
      }
      return next;
    });
  }, []);

  // Resolve hydrated presets for all active event clocks
  const resolvedClocks = useMemo(() => {
    return eventClocks
      .map((clock) => {
        if (clock.targetType === 'tournament') {
          const tour = tournaments.find((t) => t.id === clock.targetId);
          if (!tour) return null;
          return {
            clock,
            targetName: tour.name,
            tournament: tour,
            table: null,
            preset: tournamentToClockPreset(tour),
          };
        }
        const tb = tables.find((t) => t.id === clock.targetId);
        if (!tb) return null;
        return {
          clock,
          targetName: tb.name,
          tournament: null,
          table: tb,
          preset: tableToClockPreset(tb),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [eventClocks, tournaments, tables]);

  const focusedResolved = useMemo(() => {
    if (resolvedClocks.length === 0) return null;
    return resolvedClocks.find((x) => x.clock.id === focusedClockId) ?? resolvedClocks[0];
  }, [resolvedClocks, focusedClockId]);

  const runningCount = useMemo(
    () => resolvedClocks.filter((x) => x.clock.isRunning).length,
    [resolvedClocks]
  );

  const previewMeta = useMemo(() => summarizeStructureMeta(previewRows), [previewRows]);

  const handleApplyToFocused = () => {
    if (!focusedResolved) return;
    const playing = previewRows.filter((r) => r.type === 'level');
    const first = playing[0];
    const blindSchedule = clockRowsToBlindSchedule(previewRows, anteMode);

    if (focusedResolved.tournament) {
      updateTournament(focusedResolved.tournament.id, {
        smallBlind: first?.smallBlind ?? baseSb,
        bigBlind: first?.bigBlind ?? baseBb,
        anteMode,
        clockLevels: previewRows,
        blindSchedule,
      });
    } else if (focusedResolved.table) {
      updateTableConfig(focusedResolved.table.id, {
        smallBlind: first?.smallBlind ?? baseSb,
        bigBlind: first?.bigBlind ?? baseBb,
        anteMode,
        clockLevels: previewRows,
        blindSchedule,
      });
    }

    resetEventClockMatch(focusedResolved.clock.id);
    pushNotification(
      'Incrementos Aplicados',
      `Reloj de «${focusedResolved.targetName}» actualizado con ${playing.length} niveles.`,
      'success'
    );
    setShowIncrementEditor(false);
  };

  const handleScheduleOfficialTournament = () => {
    if (!canCreateOfficial) {
      pushNotification(
        'Permiso Requerido',
        'Solo Admin o Club Privado activo puede programar torneos oficiales.',
        'warning'
      );
      return;
    }
    const playing = previewRows.filter((r) => r.type === 'level');
    const first = playing[0];
    const blindSchedule = clockRowsToBlindSchedule(previewRows, anteMode);
    const created = createTournament({
      name: schedName.trim() || 'Torneo Oficial Bunker',
      format: schedFormat,
      variant: schedVariant,
      entryPoints: Math.max(0, schedEntry),
      prizePoolPoints: Math.max(2000, schedEntry * schedMaxPlayers),
      startingStack: Math.max(1000, schedStartingStack),
      smallBlind: first?.smallBlind ?? baseSb,
      bigBlind: first?.bigBlind ?? baseBb,
      maxPlayers: schedMaxPlayers,
      leagueName: schedLeague,
      speedLabel: durationMin <= 8 ? 'Hyper-Turbo' : durationMin <= 12 ? 'Turbo' : 'Regular',
      blindSchedule,
      payoutDistribution: schedMaxPlayers <= 3 ? [100] : schedMaxPlayers <= 6 ? [65, 35] : [50, 30, 20],
      anteMode,
      clockLevels: previewRows,
      isScheduled: schedDelayMin > 0,
      scheduledStartAt: schedDelayMin > 0 ? Date.now() + schedDelayMin * 60_000 : undefined,
      allowBotFill: true,
    });
    if (!created) return;
    assignClockToTarget('tournament', created.id, false);
    setShowIncrementEditor(false);
    pushNotification(
      'Torneo Oficial Programado',
      `«${created.name}» creado y reloj asignado (${playing.length} niveles).`,
      'success'
    );
  };

  const handleOpenIncrementEditor = () => {
    if (focusedResolved) {
      const firstLvl = focusedResolved.preset.levels.find((r) => r.type === 'level');
      if (firstLvl) {
        setBaseSb(firstLvl.smallBlind);
        setBaseBb(firstLvl.bigBlind);
        setDurationMin(firstLvl.durationMin);
      }
      setAnteMode(focusedResolved.preset.anteMode);
    }
    setShowIncrementEditor((v) => !v);
  };

  return (
    <section
      ref={stageRef}
      className={`${
        isTvMode
          ? 'fixed inset-0 z-50 bg-[#07080B] overflow-y-auto p-4 sm:p-6'
          : 'max-w-[1280px] mx-auto w-full'
      } space-y-5`}
    >
      {/* Top Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-white/10">
        <div>
          <p className="text-xs font-semibold text-[#E2BD6C] tracking-[0.12em] uppercase">
            Director Multi-Evento · Bunker Poker Hub
          </p>
          <div className="flex flex-wrap items-center gap-3 mt-0.5">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
              Relojes de Torneo y Partida
            </h1>
            <span className="px-2.5 py-1 rounded-xl bg-[#131720] border border-white/10 text-xs font-mono text-slate-300">
              {resolvedClocks.length} asignados ·{' '}
              <strong className={runningCount > 0 ? 'text-emerald-400' : 'text-slate-400'}>
                {runningCount} en curso
              </strong>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isTvMode && (
            <>
              <button
                type="button"
                onClick={() => setShowAssignModal(true)}
                className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-md shadow-rose-950/40"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Asignar Reloj</span>
              </button>

              {canCreateOfficial && (
                <button
                  type="button"
                  onClick={handleOpenIncrementEditor}
                  className={`px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                    showIncrementEditor
                      ? 'bg-[#E2BD6C] text-[#08090C] border-[#E2BD6C]'
                      : 'bg-[#12151E] hover:bg-[#1B2030] border-[#E2BD6C]/40 text-[#F3D68A]'
                  }`}
                >
                  <Sliders className="w-3.5 h-3.5" />
                  <span>Editor de Incrementos</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowTutorial(true)}
                className="px-3 py-2 rounded-xl bg-[#12151E] hover:bg-[#1B2030] border border-white/10 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5 text-[#E2BD6C]" />
                <span>Guía</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={toggleTvMode}
            className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
              isTvMode
                ? 'bg-rose-600 border-rose-500 text-white'
                : 'bg-[#12151E] hover:bg-[#1B2030] border-white/10 text-slate-200'
            }`}
          >
            {isTvMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span>{isTvMode ? 'Salir TV' : 'Modo TV'}</span>
          </button>
        </div>
      </div>

      {/* Multi-Clock Concurrent Strip */}
      {!isTvMode && resolvedClocks.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>
              Relojes activos simultáneos (haz clic en cualquiera para gestionarlo en pantalla grande):
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {resolvedClocks.map(({ clock, targetName, preset }) => {
              const isFocused = focusedResolved?.clock.id === clock.id;
              const row = preset.levels[clock.currentRowIndex] ?? preset.levels[0];
              const lvlNumber =
                preset.levels
                  .slice(0, clock.currentRowIndex + 1)
                  .filter((r) => r.type === 'level').length || 1;

              return (
                <div
                  key={clock.id}
                  onClick={() => focusEventClock(clock.id)}
                  className={`rounded-2xl border p-3.5 cursor-pointer transition-all flex flex-col justify-between gap-2.5 ${
                    isFocused
                      ? 'luxury-card border-[#E2BD6C]/65 shadow-[0_0_24px_rgba(226,189,108,0.12)]'
                      : 'bg-[#0C0F16] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider">
                        <span
                          className={
                            clock.targetType === 'tournament' ? 'text-rose-400' : 'text-sky-400'
                          }
                        >
                          {clock.targetType === 'tournament' ? 'Torneo' : 'Partida'}
                        </span>
                        <span className="text-slate-600">·</span>
                        <span
                          className={`flex items-center gap-1 ${
                            clock.isRunning ? 'text-emerald-400' : 'text-slate-400'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              clock.isRunning ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
                            }`}
                          />
                          {clock.isRunning ? 'En curso' : 'Pausado'}
                        </span>
                      </div>
                      <p className="font-display text-sm font-bold text-white truncate mt-0.5">
                        {targetName}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeEventClock(clock.id);
                      }}
                      title="Quitar este reloj"
                      className="p-1 rounded-lg text-slate-500 hover:text-rose-300 hover:bg-white/5 cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/5">
                    <div>
                      <span className="text-[10px] text-slate-400 block">
                        {row?.type === 'break' ? 'Descanso' : `Nivel ${lvlNumber}`} ·{' '}
                        {row?.type === 'break'
                          ? `${row.durationMin}m`
                          : `${row?.smallBlind ?? 0}/${row?.bigBlind ?? 0}`}
                      </span>
                      <span className="font-mono text-xl font-bold text-white tabular-nums">
                        {formatClockCompactMMSS(clock.secondsLeft)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleEventClockRun(clock.id);
                      }}
                      title={clock.isRunning ? 'Pausar reloj' : 'Iniciar reloj'}
                      className={`w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer transition-colors ${
                        clock.isRunning
                          ? 'bg-amber-600 hover:bg-amber-500 text-white'
                          : 'bg-rose-600 hover:bg-rose-500 text-white'
                      }`}
                    >
                      {clock.isRunning ? (
                        <Pause className="w-4 h-4" />
                      ) : (
                        <Play className="w-4 h-4 fill-white" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Interactive Blind Increment & Official Tournament Scheduler Panel */}
      {!isTvMode && showIncrementEditor && (
        <div className="rounded-2xl luxury-card border border-[#E2BD6C]/40 p-5 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-white/10">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#E2BD6C] flex items-center gap-1.5">
                <CalendarClock className="w-3.5 h-3.5" />
                <span>Editor Interactivo de Incrementos y Programación Oficial</span>
              </p>
              <h2 className="font-display text-lg font-bold text-white mt-0.5">
                Diseña incrementos de ciegas, descansos y tiempos para torneos oficiales
              </h2>
            </div>

            <div className="inline-flex p-1 rounded-xl bg-[#0A0C12] border border-white/10 self-start">
              <button
                type="button"
                onClick={() => setEditorTargetMode('new_official')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  editorTargetMode === 'new_official'
                    ? 'bg-rose-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Programar Nuevo Torneo Oficial
              </button>
              <button
                type="button"
                disabled={!focusedResolved}
                onClick={() => setEditorTargetMode('focused_event')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-40 ${
                  editorTargetMode === 'focused_event'
                    ? 'bg-rose-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Aplicar a Reloj Enfocado
              </button>
            </div>
          </div>

          {/* Official Tournament Metadata when scheduling new */}
          {editorTargetMode === 'new_official' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-[#0A0C12] border border-white/10 rounded-xl p-4">
              <div className="sm:col-span-2">
                <label className="block text-[11px] text-slate-400 mb-1">
                  Nombre del Torneo Oficial
                </label>
                <input
                  type="text"
                  value={schedName}
                  onChange={(e) => setSchedName(e.target.value)}
                  className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2 text-xs text-white focus:border-[#E2BD6C] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Variante</label>
                <select
                  value={schedVariant}
                  onChange={(e) => setSchedVariant(e.target.value as PokerGameVariant)}
                  className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2 text-xs text-white"
                >
                  <option value="texas_holdem">Texas Hold’em</option>
                  <option value="omaha">Omaha (4 Cartas)</option>
                  <option value="short_deck">Short Deck 6+</option>
                  <option value="pineapple">Pineapple</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Inicio programado</label>
                <select
                  value={schedDelayMin}
                  onChange={(e) => setSchedDelayMin(Number(e.target.value))}
                  className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2 text-xs text-white"
                >
                  <option value={0}>Inicio Inmediato</option>
                  <option value={2}>En 2 minutos</option>
                  <option value={5}>En 5 minutos</option>
                  <option value={10}>En 10 minutos</option>
                  <option value={30}>En 30 minutos</option>
                  <option value={60}>En 60 minutos</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Formato</label>
                <select
                  value={schedFormat}
                  onChange={(e) => setSchedFormat(e.target.value as TournamentFormat)}
                  className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2 text-xs text-white"
                >
                  <option value="Sit & Go Estructurado">Sit &amp; Go Estructurado</option>
                  <option value="Multi-Mesa (MTT) Profundo">Multi-Mesa (MTT)</option>
                  <option value="Knockout Progresivo (Bounty)">Knockout Bounty</option>
                  <option value="Liga Nocturna">Liga Nocturna</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Liga asociada</label>
                <select
                  value={schedLeague}
                  onChange={(e) => setSchedLeague(e.target.value)}
                  className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2 text-xs text-white"
                >
                  {leagues.map((l) => (
                    <option key={l.id} value={l.name}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Cupo / Inscripción (pts)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={2}
                    max={27}
                    value={schedMaxPlayers}
                    onChange={(e) => setSchedMaxPlayers(Math.max(2, Number(e.target.value) || 6))}
                    className="w-16 rounded-xl bg-[#08090C] border border-white/10 px-2 py-2 text-xs font-mono text-white text-center"
                  />
                  <input
                    type="number"
                    min={0}
                    step={100}
                    value={schedEntry}
                    onChange={(e) => setSchedEntry(Math.max(0, Number(e.target.value) || 0))}
                    className="flex-1 rounded-xl bg-[#08090C] border border-white/10 px-2.5 py-2 text-xs font-mono text-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Stack inicial</label>
                <input
                  type="number"
                  min={1000}
                  step={500}
                  value={schedStartingStack}
                  onChange={(e) =>
                    setSchedStartingStack(Math.max(1000, Number(e.target.value) || 10000))
                  }
                  className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2 text-xs font-mono text-white"
                />
              </div>
            </div>
          )}

          {/* Increment Parameters Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-5 rounded-xl bg-[#0A0C12] border border-white/10 p-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Ciega Peq. Inicial</label>
                  <input
                    type="number"
                    min={5}
                    step={5}
                    value={baseSb}
                    onChange={(e) => {
                      const val = Math.max(5, Number(e.target.value) || 25);
                      setBaseSb(val);
                      setBaseBb(val * 2);
                      regeneratePreview({ baseSb: val, baseBb: val * 2 });
                    }}
                    className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2 text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Ciega Grande Inicial
                  </label>
                  <input
                    type="number"
                    min={10}
                    step={10}
                    value={baseBb}
                    onChange={(e) => {
                      const val = Math.max(10, Number(e.target.value) || 50);
                      setBaseBb(val);
                      regeneratePreview({ baseBb: val });
                    }}
                    className="w-full rounded-xl bg-[#08090C] border border-white/10 px-3 py-2 text-xs font-mono text-white"
                  />
                </div>
              </div>

              {/* Increment % */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-medium">Incremento por nivel</span>
                  <span className="font-mono font-bold text-[#E2BD6C]">+{incrementPct}%</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={110}
                  step={5}
                  value={incrementPct}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setIncrementPct(v);
                    regeneratePreview({ incrementPct: v });
                  }}
                  className="w-full accent-rose-600 cursor-pointer"
                />
                <div className="flex flex-wrap gap-1.5">
                  {[25, 35, 50, 75, 100].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => {
                        setIncrementPct(pct);
                        regeneratePreview({ incrementPct: pct });
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold border cursor-pointer ${
                        incrementPct === pct
                          ? 'bg-rose-600 border-rose-500 text-white'
                          : 'bg-[#121620] border-white/10 text-slate-300'
                      }`}
                    >
                      +{pct}%
                    </button>
                  ))}
                </div>
              </div>

              {/* Time per level */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-medium">Tiempo por nivel (minutos)</span>
                  <span className="font-mono font-bold text-emerald-400">{durationMin} min</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[5, 8, 10, 15, 20, 30].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setDurationMin(m);
                        regeneratePreview({ durationMin: m });
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold border cursor-pointer ${
                        durationMin === m
                          ? 'bg-white text-[#08090C] border-white'
                          : 'bg-[#121620] border-white/10 text-slate-300'
                      }`}
                    >
                      {m}m
                    </button>
                  ))}
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={durationMin}
                    onChange={(e) => {
                      const v = Math.max(1, Number(e.target.value) || 15);
                      setDurationMin(v);
                      regeneratePreview({ durationMin: v });
                    }}
                    className="w-16 rounded-lg bg-[#08090C] border border-white/10 px-2 py-1 text-xs font-mono text-white text-center"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Niveles</label>
                  <input
                    type="number"
                    min={4}
                    max={24}
                    value={levelsCount}
                    onChange={(e) => {
                      const v = Math.max(4, Math.min(24, Number(e.target.value) || 12));
                      setLevelsCount(v);
                      regeneratePreview({ levelsCount: v });
                    }}
                    className="w-full rounded-lg bg-[#08090C] border border-white/10 px-2.5 py-1.5 text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Redondeo</label>
                  <select
                    value={roundTo}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setRoundTo(v);
                      regeneratePreview({ roundTo: v });
                    }}
                    className="w-full rounded-lg bg-[#08090C] border border-white/10 px-2 py-1.5 text-xs font-mono text-white"
                  >
                    <option value={5}>5</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Descanso c/</label>
                  <select
                    value={breakEvery}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setBreakEvery(v);
                      regeneratePreview({ breakEvery: v });
                    }}
                    className="w-full rounded-lg bg-[#08090C] border border-white/10 px-2 py-1.5 text-xs text-white"
                  >
                    <option value={0}>Ninguno</option>
                    <option value={3}>3 niv.</option>
                    <option value={4}>4 niv.</option>
                    <option value={5}>5 niv.</option>
                    <option value={6}>6 niv.</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Modo de Ante</label>
                  <select
                    value={anteMode}
                    onChange={(e) => {
                      const v = e.target.value as AnteMode;
                      setAnteMode(v);
                      regeneratePreview({ anteMode: v });
                    }}
                    className="w-full rounded-lg bg-[#08090C] border border-white/10 px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value="none">Sin Ante</option>
                    <option value="per_player">Por jugador</option>
                    <option value="big_blind_ante">Big Blind Ante</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">
                    Descanso (min) / Ante %
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={breakDurationMin}
                      onChange={(e) => {
                        const v = Math.max(1, Number(e.target.value) || 10);
                        setBreakDurationMin(v);
                        regeneratePreview({ breakDurationMin: v });
                      }}
                      className="w-1/2 rounded-lg bg-[#08090C] border border-white/10 px-2 py-1.5 text-xs font-mono text-white text-center"
                    />
                    <input
                      type="number"
                      min={0}
                      max={25}
                      step={2.5}
                      value={antePct}
                      onChange={(e) => {
                        const v = Math.max(0, Number(e.target.value) || 10);
                        setAntePct(v);
                        regeneratePreview({ antePct: v });
                      }}
                      className="w-1/2 rounded-lg bg-[#08090C] border border-white/10 px-2 py-1.5 text-xs font-mono text-white text-center"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Live Editable Preview Table */}
            <div className="lg:col-span-7 rounded-xl bg-[#0A0C12] border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">
                  Vista previa en vivo ({previewMeta.levelCount} niveles · {previewMeta.breakCount}{' '}
                  desc. · {previewMeta.durationLabel})
                </span>
                <span className="text-[11px] text-slate-400">Edita cualquier celda directo</span>
              </div>

              <div className="max-h-[300px] overflow-y-auto space-y-1.5 pr-1">
                {previewRows.map((row, idx) => {
                  const isBreak = row.type === 'break';
                  const lvlIdx = previewRows
                    .slice(0, idx + 1)
                    .filter((r) => r.type === 'level').length;
                  return (
                    <div
                      key={row.id}
                      className={`grid grid-cols-12 gap-2 items-center px-2.5 py-1.5 rounded-lg border text-xs font-mono ${
                        isBreak
                          ? 'bg-[#E2BD6C]/10 border-[#E2BD6C]/35 text-[#F3D68A]'
                          : 'bg-[#0E121A] border-white/10 text-white'
                      }`}
                    >
                      <div className="col-span-3 font-semibold flex items-center gap-1">
                        {isBreak ? (
                          <>
                            <Coffee className="w-3 h-3" />
                            <span>Descanso</span>
                          </>
                        ) : (
                          <span>Nivel {lvlIdx}</span>
                        )}
                      </div>

                      {isBreak ? (
                        <div className="col-span-6 text-[11px] text-[#F3D68A]">
                          Pausa programada de jugadores
                        </div>
                      ) : (
                        <>
                          <div className="col-span-2">
                            <input
                              type="number"
                              min={1}
                              value={row.smallBlind}
                              onChange={(e) => {
                                const val = Math.max(1, Number(e.target.value) || 1);
                                setPreviewRows((prev) =>
                                  prev.map((x) => (x.id === row.id ? { ...x, smallBlind: val } : x))
                                );
                              }}
                              className="w-full rounded bg-[#08090C] border border-white/10 px-1.5 py-1 text-center text-white"
                            />
                          </div>
                          <div className="col-span-2">
                            <input
                              type="number"
                              min={2}
                              value={row.bigBlind}
                              onChange={(e) => {
                                const val = Math.max(2, Number(e.target.value) || 2);
                                setPreviewRows((prev) =>
                                  prev.map((x) => (x.id === row.id ? { ...x, bigBlind: val } : x))
                                );
                              }}
                              className="w-full rounded bg-[#08090C] border border-white/10 px-1.5 py-1 text-center text-white"
                            />
                          </div>
                          <div className="col-span-2">
                            <input
                              type="number"
                              min={0}
                              disabled={anteMode === 'none'}
                              value={anteMode === 'none' ? 0 : row.ante}
                              onChange={(e) => {
                                const val = Math.max(0, Number(e.target.value) || 0);
                                setPreviewRows((prev) =>
                                  prev.map((x) => (x.id === row.id ? { ...x, ante: val } : x))
                                );
                              }}
                              className="w-full rounded bg-[#08090C] border border-white/10 px-1.5 py-1 text-center text-[#E2BD6C] disabled:opacity-40"
                            />
                          </div>
                        </>
                      )}

                      <div className="col-span-2 flex items-center gap-1">
                        <input
                          type="number"
                          min={1}
                          value={row.durationMin}
                          onChange={(e) => {
                            const val = Math.max(1, Number(e.target.value) || 1);
                            setPreviewRows((prev) =>
                              prev.map((x) => (x.id === row.id ? { ...x, durationMin: val } : x))
                            );
                          }}
                          className="w-full rounded bg-[#08090C] border border-white/10 px-1.5 py-1 text-center text-emerald-300"
                        />
                        <span className="text-[10px] text-slate-400">m</span>
                      </div>

                      <div className="col-span-1 text-right">
                        <button
                          type="button"
                          disabled={previewRows.length <= 1}
                          onClick={() =>
                            setPreviewRows((prev) => prev.filter((x) => x.id !== row.id))
                          }
                          className="p-1 text-slate-500 hover:text-rose-300 cursor-pointer disabled:opacity-30"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setShowIncrementEditor(false)}
                  className="px-4 py-2 rounded-xl bg-[#161B26] text-xs font-semibold text-slate-300 cursor-pointer"
                >
                  Cerrar
                </button>
                {editorTargetMode === 'focused_event' ? (
                  <button
                    type="button"
                    disabled={!focusedResolved}
                    onClick={handleApplyToFocused}
                    className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Aplicar al Reloj Enfocado</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleScheduleOfficialTournament}
                    className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-lg shadow-rose-950/40"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Programar Torneo Oficial y Asignar Reloj</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Focused Live Clock Stage */}
      {focusedResolved ? (
        <TournamentClockPanel
          preset={focusedResolved.preset}
          eventKindLabel={focusedResolved.clock.targetType === 'tournament' ? 'Torneo' : 'Partida'}
          currentRowIndex={focusedResolved.clock.currentRowIndex}
          secondsLeft={focusedResolved.clock.secondsLeft}
          totalElapsedSeconds={focusedResolved.clock.totalElapsedSeconds}
          isRunning={focusedResolved.clock.isRunning}
          clockMuted={clockAudioMuted}
          isTvMode={isTvMode}
          entriesCount={focusedResolved.clock.entriesCount}
          activePlayersCount={focusedResolved.clock.activePlayersCount}
          rebuysCount={focusedResolved.clock.rebuysCount}
          addonsCount={focusedResolved.clock.addonsCount}
          knockoutsCount={focusedResolved.clock.knockoutsCount}
          onToggleRun={() => toggleEventClockRun(focusedResolved.clock.id)}
          onAdjustMinutes={(d) => adjustEventClockMinutes(focusedResolved.clock.id, d)}
          onResetCurrentLevel={() => resetEventClockLevel(focusedResolved.clock.id)}
          onResetMatch={() => resetEventClockMatch(focusedResolved.clock.id)}
          onPrevLevel={() => stepEventClockLevel(focusedResolved.clock.id, -1)}
          onNextLevel={() => stepEventClockLevel(focusedResolved.clock.id, 1)}
          onJumpToRow={(idx) => jumpEventClockRow(focusedResolved.clock.id, idx)}
          onToggleMute={() => setClockAudioMuted(!clockAudioMuted)}
          onToggleTvMode={toggleTvMode}
          onEditEvent={
            focusedResolved.tournament
              ? () => setEditingTournament(focusedResolved.tournament)
              : handleOpenIncrementEditor
          }
          onEnterEventTable={() => {
            if (focusedResolved.tournament) {
              joinTournament(focusedResolved.tournament.id);
            } else if (focusedResolved.table) {
              joinTable(focusedResolved.table.id);
            }
          }}
          onAddPlayer={() =>
            updateEventClockCounters(focusedResolved.clock.id, {
              entriesCount: focusedResolved.clock.entriesCount + 1,
              activePlayersCount: focusedResolved.clock.activePlayersCount + 1,
            })
          }
          onRemovePlayer={() =>
            updateEventClockCounters(focusedResolved.clock.id, {
              activePlayersCount: Math.max(1, focusedResolved.clock.activePlayersCount - 1),
            })
          }
          onChangeRebuys={(d) =>
            updateEventClockCounters(focusedResolved.clock.id, {
              rebuysCount: Math.max(0, focusedResolved.clock.rebuysCount + d),
            })
          }
          onChangeAddons={(d) =>
            updateEventClockCounters(focusedResolved.clock.id, {
              addonsCount: Math.max(0, focusedResolved.clock.addonsCount + d),
            })
          }
          onChangeKnockouts={(d) =>
            updateEventClockCounters(focusedResolved.clock.id, {
              knockoutsCount: Math.max(0, focusedResolved.clock.knockoutsCount + d),
            })
          }
          onUpdateLevelsLive={(nextLevels, anteOverride) =>
            updateClockLevelsLive(focusedResolved.clock.id, nextLevels, anteOverride)
          }
          isLiveStreaming={liveStreams.some(
            (s) =>
              s.isLive &&
              s.targetType === focusedResolved.clock.targetType &&
              s.targetId === focusedResolved.clock.targetId
          )}
          onStartOrViewStream={() => {
            const existing = liveStreams.find(
              (s) =>
                s.isLive &&
                s.targetType === focusedResolved.clock.targetType &&
                s.targetId === focusedResolved.clock.targetId
            );
            if (existing) {
              watchLiveStream(existing.id);
              return;
            }
            if (!canStream) {
              pushNotification(
                'Solo Espectador',
                'Los jugadores comunes pueden ver transmisiones en vivo, pero solo Admin o Club Privado activo puede iniciar streams.',
                'warning'
              );
              return;
            }
            startLiveStream({
              targetType: focusedResolved.clock.targetType,
              targetId: focusedResolved.clock.targetId,
              title: `Torneo en Vivo · ${focusedResolved.targetName}`,
              hideHostHoleCards: true,
            });
          }}
        />
      ) : (
        <div className="rounded-2xl luxury-card border border-dashed border-white/20 p-10 text-center space-y-3">
          <Clock className="w-10 h-10 text-[#E2BD6C] mx-auto" />
          <h2 className="font-display text-xl font-bold text-white">
            No hay ningún reloj asignado todavía
          </h2>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Asigna un reloj individual a cualquier torneo o partida existente para seguir los niveles y tiempos en paralelo.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowAssignModal(true)}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
            >
              + Asignar Reloj a Torneo o Partida
            </button>
            {canCreateOfficial && (
              <button
                type="button"
                onClick={() => setShowIncrementEditor(true)}
                className="px-4 py-2 rounded-xl bg-[#151A25] border border-[#E2BD6C]/40 text-[#F3D68A] text-xs font-semibold cursor-pointer"
              >
                Programar Torneo Oficial
              </button>
            )}
          </div>
        </div>
      )}

      {/* Assign Clock Picker Modal */}
      {showAssignModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-2.5 sm:p-4">
          <div className="w-full max-w-2xl rounded-2xl luxury-card border border-[#E2BD6C]/35 p-4 sm:p-5 shadow-2xl max-h-[92%] flex flex-col gap-3 sm:gap-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div>
                <h2 className="font-display text-lg font-bold text-white">
                  Asignar Reloj a Torneo o Partida Existente
                </h2>
                <p className="text-xs text-slate-400">
                  Puedes tener varios relojes corriendo al mismo tiempo de forma independiente.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAssignModal(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 pr-1">
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-rose-400 flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5" />
                  <span>Torneos Disponibles ({tournaments.length})</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {tournaments.map((t) => {
                    const assigned = eventClocks.find(
                      (c) => c.targetType === 'tournament' && c.targetId === t.id
                    );
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          assignClockToTarget('tournament', t.id, false);
                          setShowAssignModal(false);
                        }}
                        className={`rounded-xl border p-3 text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          assigned
                            ? 'bg-emerald-500/10 border-emerald-500/40'
                            : 'bg-[#0B0E14] border-white/10 hover:border-[#E2BD6C]/45'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-white truncate">{t.name}</p>
                          <p className="text-[10px] text-slate-400 font-mono">
                            {t.smallBlind}/{t.bigBlind} pts · {t.speedLabel ?? 'Turbo'}
                          </p>
                        </div>
                        <span
                          className={`px-2 py-1 rounded-lg text-[10px] font-bold shrink-0 ${
                            assigned
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-rose-600 text-white'
                          }`}
                        >
                          {assigned ? 'Enfocar' : '+ Asignar'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5" />
                  <span>Partidas / Mesas Activas ({tables.length})</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {tables.map((tb) => {
                    const assigned = eventClocks.find(
                      (c) => c.targetType === 'table' && c.targetId === tb.id
                    );
                    return (
                      <button
                        key={tb.id}
                        type="button"
                        onClick={() => {
                          assignClockToTarget('table', tb.id, false);
                          setShowAssignModal(false);
                        }}
                        className={`rounded-xl border p-3 text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          assigned
                            ? 'bg-emerald-500/10 border-emerald-500/40'
                            : 'bg-[#0B0E14] border-white/10 hover:border-[#E2BD6C]/45'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-white truncate">{tb.name}</p>
                          <p className="text-[10px] text-slate-400 font-mono">
                            {tb.smallBlind}/{tb.bigBlind} pts · {tb.maxPlayers} asientos
                          </p>
                        </div>
                        <span
                          className={`px-2 py-1 rounded-lg text-[10px] font-bold shrink-0 ${
                            assigned
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-rose-600 text-white'
                          }`}
                        >
                          {assigned ? 'Enfocar' : '+ Asignar'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quick Edit Tournament Structure straight from Focused Clock */}
      <TournamentStructureModal
        open={Boolean(editingTournament)}
        initialTournament={editingTournament}
        onClose={() => setEditingTournament(null)}
      />

      {/* Tutorial Modal */}
      {showTutorial && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-lg rounded-2xl luxury-card border border-[#E2BD6C]/35 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h2 className="font-display text-lg font-bold text-white">
                Centro Multi-Reloj y Programación Oficial
              </h2>
              <button
                type="button"
                onClick={() => setShowTutorial(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
              <div className="rounded-xl bg-[#0A0C12] border border-white/10 p-3">
                <strong className="text-[#E2BD6C] block mb-0.5">
                  1. Un Reloj por cada Torneo o Partida
                </strong>
                Pulsa «+ Asignar Reloj» (o el botón Reloj en Salas) para vincular cronómetros independientes. Todos siguen corriendo en paralelo aunque cambies de pantalla.
              </div>
              <div className="rounded-xl bg-[#0A0C12] border border-white/10 p-3">
                <strong className="text-[#E2BD6C] block mb-0.5">
                  2. Editor Interactivo de Incrementos Oficiales
                </strong>
                Calcula saltos porcentuales de ciegas, redondeos, descansos y tiempos por nivel para programar nuevos torneos oficiales o actualizar el evento enfocado.
              </div>
              <div className="rounded-xl bg-[#0A0C12] border border-white/10 p-3">
                <strong className="text-[#E2BD6C] block mb-0.5">
                  3. Niveles, Fichas, Ligas y Botes Integrados
                </strong>
                Cada torneo y cada liga guarda sus propios niveles, entradas, fichas y botes paralelos directamente desde Salas → Torneos y Ligas.
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowTutorial(false)}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
