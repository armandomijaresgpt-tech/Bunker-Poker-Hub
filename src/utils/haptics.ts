export type HapticKind =
  | 'fold'
  | 'check'
  | 'call'
  | 'bet'
  | 'raise'
  | 'allin'
  | 'chip'
  | 'spin'
  | 'card_deal'
  | 'card_flip'
  | 'chip_slide'
  | 'pot_win';

const HAPTIC_PATTERNS: Record<HapticKind, number | number[]> = {
  chip: 12,
  fold: [16],
  check: [18],
  call: [24],
  bet: [18, 22, 26],
  raise: [20, 26, 32],
  allin: [38, 28, 60],
  spin: [22, 28, 22, 28, 45],
  card_deal: [10, 16, 12],
  card_flip: [14, 18, 24],
  chip_slide: [12, 14, 10],
  pot_win: [24, 22, 34, 24, 52],
};

export function triggerHaptic(kind: HapticKind, enabled = true): void {
  if (!enabled) return;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    navigator.vibrate(HAPTIC_PATTERNS[kind]);
  } catch {
    // Ignore unsupported or blocked vibration calls in desktop/sandboxed frames
  }
}
