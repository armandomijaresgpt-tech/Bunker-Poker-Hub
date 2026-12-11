import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, X } from 'lucide-react';
import { GamePhase, HandRecord } from '../types/poker';
import { VARIANT_LABELS } from '../utils/pokerEngine';
import { PlayingCard } from './PlayingCard';

interface HandReplayerModalProps {
  hand: HandRecord | null;
  onClose: () => void;
}

const STEPS: { phase: GamePhase; label: string; boardCount: number }[] = [
  { phase: 'preflop', label: 'Pre-Flop', boardCount: 0 },
  { phase: 'flop', label: 'Flop', boardCount: 3 },
  { phase: 'turn', label: 'Turn', boardCount: 4 },
  { phase: 'river', label: 'River', boardCount: 5 },
  { phase: 'showdown', label: 'Showdown', boardCount: 5 },
];

export const HandReplayerModal: React.FC<HandReplayerModalProps> = ({ hand, onClose }) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    setStepIdx(0);
    setIsPlaying(false);
  }, [hand]);

  useEffect(() => {
    if (!isPlaying || !hand) return;
    if (stepIdx >= STEPS.length - 1) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setStepIdx((prev) => Math.min(STEPS.length - 1, prev + 1));
    }, 1150);
    return () => window.clearTimeout(timer);
  }, [isPlaying, stepIdx, hand]);

  if (!hand) return null;

  const currentStep = STEPS[stepIdx];
  const visibleBoard = hand.communityCards.slice(0, currentStep.boardCount);
  const stepActions = (hand.actions ?? []).filter((a) => a.phase === currentStep.phase);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-2.5 sm:p-4">
      <div className="w-full max-w-2xl rounded-2xl luxury-card border border-[#E2BD6C]/35 shadow-2xl max-h-[92%] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-[#E2BD6C] font-semibold">
              Reproductor Integrado de Manos
            </p>
            <h2 className="font-display text-lg font-bold text-white">
              Mano #{hand.handNumber} · {hand.tableName} ({VARIANT_LABELS[hand.variant]})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar reproductor"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Felt Replay Stage */}
          <div className="rounded-2xl bg-gradient-to-b from-[#0E4A38] to-[#07261D] border-4 border-[#231915] p-5 flex flex-col items-center gap-4 shadow-inner">
            <div className="flex items-center justify-between w-full text-xs">
              <span className="px-2.5 py-1 rounded-lg bg-black/45 text-[#F3D68A] font-semibold">
                Calle: {currentStep.label}
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-black/45 text-white font-mono tabular-nums">
                Bote: {hand.potPoints.toLocaleString('es-ES')} pts
              </span>
            </div>

            <div className="flex items-center justify-center gap-2 min-h-[82px]">
              {visibleBoard.length > 0 ? (
                visibleBoard.map((c) => <PlayingCard key={c.id} card={c} size="md" interactiveTilt />)
              ) : (
                <span className="text-xs text-emerald-200/70 italic">
                  Sin cartas comunitarias en Pre-Flop
                </span>
              )}
            </div>

            <div className="pt-3 border-t border-white/15 w-full flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex items-center gap-1.5">
                  {hand.holeCards.map((c) => (
                    <PlayingCard key={c.id} card={c} size="sm" highlight={hand.won} interactiveTilt />
                  ))}
                </div>
                <div className="text-xs">
                  <span className="text-slate-300 block">Tus Cartas</span>
                  <span className="font-semibold text-white">{hand.handName}</span>
                </div>
              </div>

              {currentStep.phase === 'showdown' && (
                <div
                  className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold tabular-nums ${
                    hand.won
                      ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-300'
                      : 'bg-rose-500/20 border border-rose-400/50 text-rose-300'
                  }`}
                >
                  {hand.deltaPoints >= 0 ? '+' : ''}
                  {hand.deltaPoints.toLocaleString('es-ES')} pts · {hand.winnerName ?? hand.result}
                </div>
              )}
            </div>
          </div>

          {/* Street Timeline Pills */}
          <div className="grid grid-cols-5 gap-1.5">
            {STEPS.map((st, idx) => (
              <button
                key={st.phase}
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setStepIdx(idx);
                }}
                className={`py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  idx === stepIdx
                    ? 'bg-rose-600 text-white'
                    : idx < stepIdx
                      ? 'bg-[#1D2330] text-[#E2BD6C]'
                      : 'bg-[#0C0E14] text-slate-400 hover:text-white'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          {/* Street Chronicle */}
          <div className="rounded-xl bg-[#0B0D12] border border-white/10 p-3.5 min-h-[88px] space-y-1.5">
            <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
              Acciones en {currentStep.label}
            </p>
            {stepActions.length > 0 ? (
              stepActions.map((act) => (
                <p key={act.id} className="text-xs text-slate-200">
                  <strong className={act.isReferee ? 'text-[#E2BD6C]' : 'text-white'}>
                    {act.playerName}:
                  </strong>{' '}
                  {act.text}
                </p>
              ))
            ) : (
              <p className="text-xs text-slate-400">
                {currentStep.phase === 'showdown'
                  ? `Resultado final: ${hand.handName} (${hand.potBreakdownLabel ?? `${hand.potPoints} pts`}).`
                  : 'Avanza al siguiente tramo para revisar el desarrollo completo de la mano.'}
              </p>
            )}
          </div>

          {/* Transport Controls */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setStepIdx(0);
              }}
              className="px-3 py-2 rounded-xl bg-[#151821] hover:bg-[#1E2330] text-slate-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reiniciar</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={stepIdx === 0}
                onClick={() => {
                  setIsPlaying(false);
                  setStepIdx((i) => Math.max(0, i - 1));
                }}
                className="p-2 rounded-xl bg-[#151821] hover:bg-[#1E2330] disabled:opacity-40 text-white cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  if (stepIdx >= STEPS.length - 1) setStepIdx(0);
                  setIsPlaying((v) => !v);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isPlaying ? 'Pausar' : 'Reproducir'}</span>
              </button>

              <button
                type="button"
                disabled={stepIdx >= STEPS.length - 1}
                onClick={() => {
                  setIsPlaying(false);
                  setStepIdx((i) => Math.min(STEPS.length - 1, i + 1));
                }}
                className="p-2 rounded-xl bg-[#151821] hover:bg-[#1E2330] disabled:opacity-40 text-white cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
