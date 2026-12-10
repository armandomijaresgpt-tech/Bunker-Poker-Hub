import {
  AnteMode,
  BlindLevel,
  ChipSpec,
  ClockBlindRow,
  ClockBlindTemplate,
  ClockTournamentPreset,
  DirectorLeagueSeason,
  PokerTableConfig,
  TournamentItem,
} from '../../types/poker';

export const DEFAULT_CHIPS: ChipSpec[] = [
  { id: 'chip-25', value: 25, color: '#DC2626' },
  { id: 'chip-100', value: 100, color: '#1E293B' },
  { id: 'chip-500', value: 500, color: '#2563EB' },
  { id: 'chip-1000', value: 1000, color: '#16A34A' },
  { id: 'chip-5000', value: 5000, color: '#D97706' },
];

export function makeNormalRows(durationMin = 20): ClockBlindRow[] {
  return [
    { id: 'r1', type: 'level', smallBlind: 25, bigBlind: 50, ante: 0, durationMin },
    { id: 'r2', type: 'level', smallBlind: 50, bigBlind: 100, ante: 0, durationMin },
    { id: 'r3', type: 'level', smallBlind: 75, bigBlind: 150, ante: 25, durationMin },
    { id: 'r4', type: 'level', smallBlind: 100, bigBlind: 200, ante: 25, durationMin },
    { id: 'r5', type: 'level', smallBlind: 150, bigBlind: 300, ante: 25, durationMin },
    { id: 'r6', type: 'level', smallBlind: 200, bigBlind: 400, ante: 50, durationMin },
    { id: 'r7', type: 'level', smallBlind: 250, bigBlind: 500, ante: 50, durationMin },
    { id: 'r8', type: 'level', smallBlind: 300, bigBlind: 600, ante: 75, durationMin },
    { id: 'b1', type: 'break', label: 'Descanso', smallBlind: 0, bigBlind: 0, ante: 0, durationMin: 10 },
    { id: 'r9', type: 'level', smallBlind: 400, bigBlind: 800, ante: 100, durationMin },
    { id: 'r10', type: 'level', smallBlind: 500, bigBlind: 1000, ante: 100, durationMin },
    { id: 'r11', type: 'level', smallBlind: 600, bigBlind: 1200, ante: 200, durationMin },
    { id: 'r12', type: 'level', smallBlind: 800, bigBlind: 1600, ante: 200, durationMin },
    { id: 'r13', type: 'level', smallBlind: 1000, bigBlind: 2000, ante: 300, durationMin },
    { id: 'r14', type: 'level', smallBlind: 1500, bigBlind: 3000, ante: 400, durationMin },
    { id: 'r15', type: 'level', smallBlind: 2000, bigBlind: 4000, ante: 500, durationMin },
    { id: 'r16', type: 'level', smallBlind: 3000, bigBlind: 6000, ante: 1000, durationMin },
  ];
}

export const DEFAULT_BLIND_TEMPLATES: ClockBlindTemplate[] = [
  {
    id: 'tpl-normal',
    name: 'Normal',
    starred: true,
    anteMode: 'per_player',
    rows: makeNormalRows(20),
  },
  {
    id: 'tpl-turbo',
    name: 'Turbo',
    starred: false,
    anteMode: 'big_blind_ante',
    rows: makeNormalRows(10),
  },
  {
    id: 'tpl-deep',
    name: 'Deep Stack',
    starred: false,
    anteMode: 'per_player',
    rows: [
      { id: 'd1', type: 'level', smallBlind: 25, bigBlind: 50, ante: 0, durationMin: 30 },
      { id: 'd2', type: 'level', smallBlind: 50, bigBlind: 100, ante: 0, durationMin: 30 },
      { id: 'd3', type: 'level', smallBlind: 75, bigBlind: 150, ante: 0, durationMin: 30 },
      { id: 'd4', type: 'level', smallBlind: 100, bigBlind: 200, ante: 25, durationMin: 30 },
      { id: 'db1', type: 'break', label: 'Descanso', smallBlind: 0, bigBlind: 0, ante: 0, durationMin: 15 },
      { id: 'd5', type: 'level', smallBlind: 150, bigBlind: 300, ante: 25, durationMin: 30 },
      { id: 'd6', type: 'level', smallBlind: 200, bigBlind: 400, ante: 50, durationMin: 30 },
      { id: 'd7', type: 'level', smallBlind: 300, bigBlind: 600, ante: 75, durationMin: 30 },
      { id: 'd8', type: 'level', smallBlind: 400, bigBlind: 800, ante: 100, durationMin: 30 },
      { id: 'd9', type: 'level', smallBlind: 500, bigBlind: 1000, ante: 100, durationMin: 30 },
      { id: 'd10', type: 'level', smallBlind: 700, bigBlind: 1400, ante: 200, durationMin: 30 },
      { id: 'd11', type: 'level', smallBlind: 1000, bigBlind: 2000, ante: 300, durationMin: 30 },
      { id: 'd12', type: 'level', smallBlind: 1500, bigBlind: 3000, ante: 400, durationMin: 30 },
    ],
  },
  {
    id: 'tpl-sng',
    name: 'Sit & Go',
    starred: false,
    anteMode: 'none',
    rows: [
      { id: 's1', type: 'level', smallBlind: 25, bigBlind: 50, ante: 0, durationMin: 8 },
      { id: 's2', type: 'level', smallBlind: 50, bigBlind: 100, ante: 0, durationMin: 8 },
      { id: 's3', type: 'level', smallBlind: 100, bigBlind: 200, ante: 0, durationMin: 8 },
      { id: 's4', type: 'level', smallBlind: 150, bigBlind: 300, ante: 25, durationMin: 8 },
      { id: 's5', type: 'level', smallBlind: 250, bigBlind: 500, ante: 50, durationMin: 8 },
      { id: 's6', type: 'level', smallBlind: 400, bigBlind: 800, ante: 100, durationMin: 8 },
      { id: 's7', type: 'level', smallBlind: 600, bigBlind: 1200, ante: 150, durationMin: 8 },
      { id: 's8', type: 'level', smallBlind: 1000, bigBlind: 2000, ante: 250, durationMin: 8 },
    ],
  },
];

export const DEFAULT_CLOCK_PRESET: ClockTournamentPreset = {
  id: 'preset-default-friends',
  name: 'Póker entre Amigos',
  tagLabel: 'Normal',
  starred: false,
  anteMode: 'per_player',
  levels: makeNormalRows(20),
  buyIn: 1000,
  fee: 0,
  rebuyLimitLevel: 6,
  rebuyCost: 1000,
  rebuyStack: 10000,
  addonCost: 1000,
  addonStack: 15000,
  payoutMode: 'auto',
  payoutPercentages: [50, 30, 20],
  payoutFixedAmounts: [500, 300, 200],
  chips: DEFAULT_CHIPS,
  startingStack: 10000,
  variant: 'texas_holdem',
};

export const DEFAULT_DIRECTOR_LEAGUES: DirectorLeagueSeason[] = [
  {
    id: 'dleague-friday',
    name: 'Liga de los Viernes',
    seasonLabel: 'Temporada 1',
    pointsByPosition: [50, 35, 25, 18, 12, 8, 5, 3],
    koPoints: 2,
  },
];

export const HAND_RANKINGS_LIST: {
  rank: string;
  name: string;
  desc: string;
  example: { label: string; isRed: boolean }[];
}[] = [
  {
    rank: '01.',
    name: 'Escalera Real',
    desc: 'Diez al As del mismo palo',
    example: [
      { label: 'A♠', isRed: false },
      { label: 'K♠', isRed: false },
      { label: 'Q♠', isRed: false },
      { label: 'J♠', isRed: false },
      { label: '10♠', isRed: false },
    ],
  },
  {
    rank: '02.',
    name: 'Escalera de Color',
    desc: 'Cinco seguidas del mismo palo',
    example: [
      { label: '9♥', isRed: true },
      { label: '8♥', isRed: true },
      { label: '7♥', isRed: true },
      { label: '6♥', isRed: true },
      { label: '5♥', isRed: true },
    ],
  },
  {
    rank: '03.',
    name: 'Póker',
    desc: 'Cuatro cartas del mismo valor',
    example: [
      { label: 'K♠', isRed: false },
      { label: 'K♥', isRed: true },
      { label: 'K♦', isRed: true },
      { label: 'K♣', isRed: false },
      { label: '4♠', isRed: false },
    ],
  },
  {
    rank: '04.',
    name: 'Full House',
    desc: 'Trío más pareja',
    example: [
      { label: 'J♠', isRed: false },
      { label: 'J♥', isRed: true },
      { label: 'J♦', isRed: true },
      { label: '8♣', isRed: false },
      { label: '8♠', isRed: false },
    ],
  },
  {
    rank: '05.',
    name: 'Color',
    desc: 'Cinco del mismo palo',
    example: [
      { label: 'A♦', isRed: true },
      { label: 'J♦', isRed: true },
      { label: '9♦', isRed: true },
      { label: '6♦', isRed: true },
      { label: '2♦', isRed: true },
    ],
  },
  {
    rank: '06.',
    name: 'Escalera',
    desc: 'Cinco seguidas de distinto palo',
    example: [
      { label: '10♠', isRed: false },
      { label: '9♦', isRed: true },
      { label: '8♥', isRed: true },
      { label: '7♣', isRed: false },
      { label: '6♠', isRed: false },
    ],
  },
  {
    rank: '07.',
    name: 'Trío',
    desc: 'Tres cartas iguales',
    example: [
      { label: 'Q♠', isRed: false },
      { label: 'Q♥', isRed: true },
      { label: 'Q♣', isRed: false },
      { label: '9♦', isRed: true },
      { label: '3♠', isRed: false },
    ],
  },
  {
    rank: '08.',
    name: 'Doble Pareja',
    desc: 'Dos pares distintos',
    example: [
      { label: 'A♠', isRed: false },
      { label: 'A♦', isRed: true },
      { label: '7♣', isRed: false },
      { label: '7♥', isRed: true },
      { label: 'K♥', isRed: true },
    ],
  },
  {
    rank: '09.',
    name: 'Pareja',
    desc: 'Dos cartas iguales',
    example: [
      { label: '10♠', isRed: false },
      { label: '10♥', isRed: true },
      { label: 'A♠', isRed: false },
      { label: '6♣', isRed: false },
      { label: '2♦', isRed: true },
    ],
  },
  {
    rank: '10.',
    name: 'Carta Alta',
    desc: 'Gana la carta más alta',
    example: [
      { label: 'A♠', isRed: false },
      { label: 'J♦', isRed: true },
      { label: '9♣', isRed: false },
      { label: '5♥', isRed: true },
      { label: '2♣', isRed: false },
    ],
  },
];

export function formatClockMMSS(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(mm).padStart(2, '0')} : ${String(ss).padStart(2, '0')}`;
}

export function formatClockCompactMMSS(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function formatClockHMS(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const hh = Math.floor(s / 3600);
  const mm = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  if (hh > 0) {
    return `${hh}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  }
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function summarizeStructureMeta(rows: ClockBlindRow[]): {
  levelCount: number;
  breakCount: number;
  totalMinutes: number;
  durationLabel: string;
} {
  let levelCount = 0;
  let breakCount = 0;
  let totalMinutes = 0;
  for (const r of rows) {
    totalMinutes += Math.max(1, r.durationMin || 0);
    if (r.type === 'break') breakCount++;
    else levelCount++;
  }
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  const durationLabel = h > 0 ? `${h}h ${m}m total` : `${m}m total`;
  return { levelCount, breakCount, totalMinutes, durationLabel };
}

export function getEffectiveAnte(row: ClockBlindRow | undefined, anteMode: AnteMode): number {
  if (!row || row.type === 'break' || anteMode === 'none') return 0;
  if (anteMode === 'big_blind_ante') {
    return row.ante > 0 ? row.ante : row.bigBlind;
  }
  return row.ante;
}

export function computeChipBreakdown(
  chips: ChipSpec[],
  startingStack: number
): { chip: ChipSpec; count: number }[] {
  const sorted = [...chips].filter((c) => c.value > 0).sort((a, b) => a.value - b.value);
  if (sorted.length === 0 || startingStack <= 0) return [];

  const counts = new Map<string, number>();
  sorted.forEach((c) => counts.set(c.id, 0));

  let remaining = Math.max(0, Math.round(startingStack));
  // Allocate balanced playable starting chips from smallest to largest first (up to 8 base chips each), then fill remainder greedily from largest down
  for (let i = 0; i < sorted.length - 1; i++) {
    const c = sorted[i];
    const targetCount = i === 0 ? 8 : i === 1 ? 8 : i === 2 ? 4 : 2;
    const maxAffordable = Math.floor(remaining / c.value);
    const take = Math.min(targetCount, maxAffordable);
    if (take > 0) {
      counts.set(c.id, take);
      remaining -= take * c.value;
    }
  }

  for (let i = sorted.length - 1; i >= 0; i--) {
    const c = sorted[i];
    if (remaining >= c.value) {
      const add = Math.floor(remaining / c.value);
      counts.set(c.id, (counts.get(c.id) ?? 0) + add);
      remaining -= add * c.value;
    }
  }

  return sorted.map((chip) => ({
    chip,
    count: counts.get(chip.id) ?? 0,
  }));
}

export interface SidePotInputPlayer {
  id: string;
  name: string;
  bet: number;
  active: boolean;
}

export interface SidePotComputed {
  id: string;
  title: string;
  amount: number;
  eligibleNames: string[];
  explanation: string;
}

export function computeSidePots(players: SidePotInputPlayer[]): {
  totalTableChips: number;
  pots: SidePotComputed[];
} {
  const cleaned = players
    .map((p) => ({
      ...p,
      name: p.name.trim() || 'Jugador',
      bet: Math.max(0, Math.round(Number(p.bet) || 0)),
    }))
    .filter((p) => p.bet > 0);

  const totalTableChips = cleaned.reduce((acc, p) => acc + p.bet, 0);
  if (cleaned.length === 0) {
    return { totalTableChips: 0, pots: [] };
  }

  const levels = Array.from(new Set(cleaned.map((p) => p.bet))).sort((a, b) => a - b);
  const pots: SidePotComputed[] = [];
  let prevCap = 0;

  levels.forEach((cap, idx) => {
    const delta = cap - prevCap;
    if (delta <= 0) return;
    const contributors = cleaned.filter((p) => p.bet >= cap);
    const potAmount = delta * contributors.length;
    const eligible = contributors.filter((p) => p.active);

    // If previous pot had the exact same eligible set, merge into it
    const eligibleNames = eligible.map((p) => p.name);
    const contribSummary = contributors.map((p) => `${p.name}: ${delta}`).join(', ');
    const explanation =
      idx === 0
        ? `Apuesta mínima cubierta: ${cap}. Aportan ${contributors.length} jugadores (${contribSummary}).`
        : `Tramo de ${prevCap} a ${cap} (+${delta}). Aportan ${contributors.length} jugadores (${contribSummary}).`;

    const lastPot = pots[pots.length - 1];
    if (
      lastPot &&
      lastPot.eligibleNames.length === eligibleNames.length &&
      lastPot.eligibleNames.every((n, i) => n === eligibleNames[i])
    ) {
      lastPot.amount += potAmount;
      lastPot.explanation += ` + ${explanation}`;
    } else {
      pots.push({
        id: `pot-${idx}`,
        title: pots.length === 0 ? 'Bote Principal (Main Pot)' : `Bote Paralelo ${pots.length}`,
        amount: potAmount,
        eligibleNames,
        explanation,
      });
    }
    prevCap = cap;
  });

  return { totalTableChips, pots };
}

export function playClockTone(kind: 'tick' | 'level_up' | 'break' | 'warning') {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const scheduleNote = (freq: number, start: number, dur: number, gainPeak = 0.14) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === 'tick' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    };

    if (kind === 'tick') {
      scheduleNote(740, now, 0.07, 0.06);
    } else if (kind === 'warning') {
      scheduleNote(880, now, 0.14, 0.12);
      scheduleNote(880, now + 0.18, 0.14, 0.12);
    } else if (kind === 'break') {
      scheduleNote(523.25, now, 0.25, 0.15);
      scheduleNote(659.25, now + 0.2, 0.35, 0.14);
    } else {
      scheduleNote(587.33, now, 0.16, 0.16);
      scheduleNote(880, now + 0.14, 0.28, 0.18);
    }

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 900);
  } catch {
    // ignore Web Audio failure
  }
}

export interface BlindIncrementGeneratorOptions {
  baseSb: number;
  baseBb: number;
  levelsCount: number;
  incrementPct: number;
  roundTo: number;
  durationMin: number;
  anteMode: AnteMode;
  antePct: number;
  breakEvery: number;
  breakDurationMin: number;
}

export function generateBlindIncrementRows(opts: BlindIncrementGeneratorOptions): ClockBlindRow[] {
  const roundStep = Math.max(5, opts.roundTo || 25);
  const count = Math.max(3, Math.min(24, Math.round(opts.levelsCount) || 10));
  const dur = Math.max(1, Math.min(180, Math.round(opts.durationMin) || 15));
  const factor = 1 + Math.max(10, opts.incrementPct || 35) / 100;
  const rows: ClockBlindRow[] = [];

  let prevSb = Math.max(5, opts.baseSb || 25);
  for (let i = 0; i < count; i++) {
    let sb = i === 0 ? prevSb : Math.round((prevSb * factor) / roundStep) * roundStep;
    if (i > 0 && sb <= prevSb) {
      sb = prevSb + roundStep;
    }
    const bb = sb * 2;
    prevSb = sb;

    const ante =
      opts.anteMode === 'none'
        ? 0
        : i >= 2
          ? Math.max(5, Math.round((bb * (opts.antePct / 100)) / 5) * 5)
          : 0;

    rows.push({
      id: `inc-${i + 1}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      type: 'level',
      smallBlind: sb,
      bigBlind: bb,
      ante,
      durationMin: dur,
    });

    if (opts.breakEvery > 0 && (i + 1) % opts.breakEvery === 0 && i < count - 1) {
      rows.push({
        id: `inc-brk-${i + 1}-${Date.now()}`,
        type: 'break',
        label: 'Descanso',
        smallBlind: 0,
        bigBlind: 0,
        ante: 0,
        durationMin: Math.max(1, opts.breakDurationMin || 10),
      });
    }
  }
  return rows;
}

export function clockRowsToBlindSchedule(rows: ClockBlindRow[], anteMode: AnteMode): BlindLevel[] {
  let lvl = 0;
  return rows
    .filter((r) => r.type === 'level')
    .map((r) => {
      lvl += 1;
      return {
        level: lvl,
        smallBlind: r.smallBlind,
        bigBlind: r.bigBlind,
        ante: anteMode === 'none' ? 0 : r.ante,
        handsDuration: Math.max(2, Math.round((r.durationMin || 15) / 4)),
      };
    });
}

export function getClockRowsForTournament(t: TournamentItem): ClockBlindRow[] {
  if (t.clockLevels && t.clockLevels.length > 0) {
    return t.clockLevels;
  }
  const defaultDur = t.speedLabel === 'Hyper-Turbo' ? 6 : t.speedLabel === 'Turbo' ? 10 : 15;
  if (t.blindSchedule && t.blindSchedule.length > 0) {
    return t.blindSchedule.map((b, idx) => ({
      id: `${t.id}-lvl-${idx + 1}`,
      type: 'level',
      smallBlind: b.smallBlind,
      bigBlind: b.bigBlind,
      ante: b.ante,
      durationMin: Math.max(2, (b.handsDuration || 3) * 3) || defaultDur,
    }));
  }
  return generateBlindIncrementRows({
    baseSb: t.smallBlind || 25,
    baseBb: t.bigBlind || 50,
    levelsCount: 10,
    incrementPct: 40,
    roundTo: 25,
    durationMin: defaultDur,
    anteMode: 'per_player',
    antePct: 12,
    breakEvery: 5,
    breakDurationMin: 10,
  });
}

export function getClockRowsForTable(tb: PokerTableConfig): ClockBlindRow[] {
  if (tb.clockLevels && tb.clockLevels.length > 0) {
    return tb.clockLevels;
  }
  if (tb.blindSchedule && tb.blindSchedule.length > 0) {
    return tb.blindSchedule.map((b, idx) => ({
      id: `${tb.id}-lvl-${idx + 1}`,
      type: 'level',
      smallBlind: b.smallBlind,
      bigBlind: b.bigBlind,
      ante: b.ante,
      durationMin: Math.max(3, b.handsDuration * 3),
    }));
  }
  return generateBlindIncrementRows({
    baseSb: tb.smallBlind || 25,
    baseBb: tb.bigBlind || 50,
    levelsCount: 8,
    incrementPct: 35,
    roundTo: 25,
    durationMin: 20,
    anteMode: tb.anteMode ?? 'none',
    antePct: 10,
    breakEvery: 4,
    breakDurationMin: 10,
  });
}

export function tournamentToClockPreset(t: TournamentItem): ClockTournamentPreset {
  const levels = getClockRowsForTournament(t);
  return {
    id: t.id,
    name: t.name,
    tagLabel: t.speedLabel ?? t.format,
    starred: Boolean(t.isScheduled),
    anteMode: t.anteMode ?? 'per_player',
    levels,
    buyIn: t.entryPoints,
    fee: t.fee ?? 0,
    rebuyLimitLevel: t.rebuyLimitLevel ?? 4,
    rebuyCost: t.rebuyCost ?? t.entryPoints,
    rebuyStack: t.rebuyStack ?? t.startingStack,
    addonCost: t.addonCost ?? t.entryPoints,
    addonStack: t.addonStack ?? Math.round(t.startingStack * 1.5),
    payoutMode: t.payoutMode ?? 'auto',
    payoutPercentages: t.payoutDistribution ?? [65, 35],
    payoutFixedAmounts: t.payoutFixedAmounts ?? [
      Math.round(t.prizePoolPoints * 0.65),
      Math.round(t.prizePoolPoints * 0.35),
    ],
    chips: t.chips && t.chips.length > 0 ? t.chips : DEFAULT_CHIPS,
    startingStack: t.startingStack,
    variant: t.variant,
  };
}

export function tableToClockPreset(tb: PokerTableConfig): ClockTournamentPreset {
  const levels = getClockRowsForTable(tb);
  return {
    id: tb.id,
    name: tb.name,
    tagLabel: tb.potStructure,
    starred: false,
    anteMode: tb.anteMode ?? 'none',
    levels,
    buyIn: tb.entryPoints,
    fee: 0,
    rebuyLimitLevel: 0,
    rebuyCost: tb.entryPoints,
    rebuyStack: tb.startingStack,
    addonCost: 0,
    addonStack: 0,
    payoutMode: 'auto',
    payoutPercentages: tb.payoutDistribution ?? [100],
    payoutFixedAmounts: [tb.prizePoolPoints ?? tb.entryPoints * tb.maxPlayers],
    chips: tb.chips && tb.chips.length > 0 ? tb.chips : DEFAULT_CHIPS,
    startingStack: tb.startingStack,
    variant: tb.variant,
  };
}

