import React from 'react';
import { Award, MinusCircle, PlayCircle, TrendingDown, TrendingUp } from 'lucide-react';
import { HandRecord } from '../types/poker';
import { VARIANT_LABELS } from '../utils/pokerEngine';
import { PlayingCard } from './PlayingCard';

interface RecentHandsSummaryProps {
  hands: HandRecord[];
  compact?: boolean;
  onReplayHand?: (hand: HandRecord) => void;
}

export const RecentHandsSummary: React.FC<RecentHandsSummaryProps> = ({
  hands,
  compact = false,
  onReplayHand,
}) => {
  const lastFive = hands.slice(0, 5);

  if (lastFive.length === 0) {
    return (
      <div className="rounded-xl bg-[#13161E]/75 border border-white/5 px-3 py-5 text-center text-xs text-slate-400">
        Aún no hay manos finalizadas. Completa tu primera mano para ver el resumen de botes y resultados.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {lastFive.map((hand) => {
        const isWin = hand.result === 'ganador';
        const isTie = hand.result === 'empate';

        const ResultIcon = isWin ? TrendingUp : isTie ? MinusCircle : TrendingDown;
        const resultLabel = isWin ? 'Ganador' : isTie ? 'Empate' : 'Perdedor';
        const resultColor = isWin
          ? 'text-emerald-400'
          : isTie
            ? 'text-[#E2BD6C]'
            : 'text-rose-400';

        return (
          <div
            key={hand.id}
            className="rounded-xl bg-[#0D0F14]/90 border border-white/10 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-xs">
                <span className={`inline-flex items-center gap-1 font-semibold ${resultColor}`}>
                  <ResultIcon className="w-3.5 h-3.5 shrink-0" />
                  <span>{resultLabel}</span>
                </span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="font-medium text-white truncate">{hand.handName}</span>
                {!compact && (
                  <>
                    <span aria-hidden="true" className="text-slate-600">·</span>
                    <span className="text-slate-400 truncate">{VARIANT_LABELS[hand.variant]}</span>
                  </>
                )}
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400">
                <span>{hand.tableName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-[#E2BD6C]">
                  Bote: {hand.potPoints.toLocaleString('es-ES')} pts
                </span>
                {!compact && hand.potBreakdownLabel && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-400">{hand.potBreakdownLabel}</span>
                  </>
                )}
              </div>
            </div>

            {!compact && (hand.communityCards.length > 0 || hand.holeCards.length > 0) && (
              <div className="flex items-center gap-2.5 shrink-0">
                {hand.communityCards.length > 0 && (
                  <div className="flex items-center gap-0.5">
                    {hand.communityCards.slice(0, 5).map((c) => (
                      <PlayingCard key={c.id} card={c} size="xs" />
                    ))}
                  </div>
                )}
                {hand.holeCards.length > 0 && (
                  <div className="flex items-center gap-0.5 pl-2 border-l border-white/10">
                    {hand.holeCards.slice(0, 4).map((c) => (
                      <PlayingCard key={c.id} card={c} size="xs" highlight={isWin} />
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-1 shrink-0">
              <p
                className={`font-mono text-xs sm:text-sm font-bold tabular-nums ${
                  hand.deltaPoints >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {hand.deltaPoints >= 0
                  ? `+${hand.deltaPoints.toLocaleString('es-ES')}`
                  : hand.deltaPoints.toLocaleString('es-ES')}{' '}
                pts
              </p>
              <div className="flex items-center gap-2">
                <p className="text-[10px] font-mono text-slate-500 tabular-nums flex items-center gap-1">
                  <Award className="w-2.5 h-2.5" />
                  <span>Mano #{hand.handNumber}</span>
                </p>
                {!compact && onReplayHand && (
                  <button
                    type="button"
                    onClick={() => onReplayHand(hand)}
                    className="px-2 py-0.5 rounded bg-[#181C26] hover:bg-rose-600 text-[10px] font-semibold text-slate-200 hover:text-white transition-colors flex items-center gap-1 cursor-pointer"
                  >
                    <PlayCircle className="w-3 h-3" />
                    <span>Reproducir</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

