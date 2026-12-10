import { soundEngine } from './soundEngine';

const BLOCKED_WORDS = [
  'idiota',
  'estupido',
  'estúpido',
  'imbecil',
  'imbécil',
  'tonto',
  'basura',
  'perdedor',
  'maldito',
  'mierda',
  'puta',
  'carajo',
  'pendejo',
];

export function sanitizeTableChatMessage(
  rawText: string,
  filterEnabled: boolean
): { cleanText: string; wasFiltered: boolean } {
  const trimmed = rawText.trim().slice(0, 140);
  if (!filterEnabled || !trimmed) {
    return { cleanText: trimmed, wasFiltered: false };
  }

  let wasFiltered = false;
  let cleanText = trimmed;
  for (const word of BLOCKED_WORDS) {
    const regex = new RegExp(`\\b${word}\\b`, 'gi');
    if (regex.test(cleanText)) {
      wasFiltered = true;
      cleanText = cleanText.replace(regex, '***');
    }
  }
  return { cleanText, wasFiltered };
}

export function stopTableVoice(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore speech cancel errors
  }
}

export function speakTableVoice(
  text: string,
  enabled: boolean,
  rate: number = 0.85
): void {
  if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'es-ES';
    utter.rate = Math.min(1.5, Math.max(0.55, Number.isFinite(rate) ? rate : 0.85));
    utter.pitch = 0.98;
    utter.onstart = () => soundEngine.playDealerSpatialReverbCue('voice');
    window.speechSynthesis.speak(utter);
  } catch {
    // ignore speech errors
  }
}
