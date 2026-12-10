export type HapticKind = 'fold' | 'check' | 'call' | 'bet' | 'raise' | 'allin' | 'chip' | 'spin';

const HAPTIC_PATTERNS: Record<HapticKind, number | number[]> = {
  chip: 12,
  fold: [16],
  check: [18],
  call: [24],
  bet: [18, 22, 26],
  raise: [20, 26, 32],
  allin: [38, 28, 60],
  spin: [22, 28, 22, 28, 45],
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
