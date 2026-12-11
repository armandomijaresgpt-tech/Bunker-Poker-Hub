import React, { useState } from 'react';
import { Eye, Sparkles, X } from 'lucide-react';
import { Card } from '../types/poker';
import { formatRank, isRedSuit, suitSymbol } from '../utils/pokerEngine';

interface CardSqueezeModalProps {
  card: Card | null;
  onRevealComplete: () => void;
}

export const CardSqueezeModal: React.FC<CardSqueezeModalProps> = ({ card, onRevealComplete }) => {
  const [peelPct, setPeelPct] = useState(12);

  if (!card) return null;

  const red = isRedSuit(card.suit);
  const rank = formatRank(card.rank);
  const symbol = suitSymbol(card.suit);
  const isRevealed = peelPct >= 88;

  const handleSliderChange = (val: number) => {
    setPeelPct(val);
    if (val >= 95) {
      window.setTimeout(onRevealComplete, 260);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2.5 sm:p-4">
      <div className="w-full max-w-sm rounded-2xl luxury-card border border-[#E2BD6C]/45 p-4 sm:p-5 shadow-2xl max-h-[92%] overflow-y-auto flex flex-col items-center gap-3 sm:gap-4">
        <div className="flex items-center justify-between w-full">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#E2BD6C]" />
            <h2 className="font-display text-base font-bold text-white">Card Squeeze · River</h2>
          </div>
          <button
            type="button"
            onClick={onRevealComplete}
            aria-label="Revelar y cerrar"
            className="p-1 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-400 text-center">
          Desliza para levantar lentamente la esquina de la carta del River.
        </p>

        {/* Interactive Squeeze Card Canvas */}
        <div className="relative w-40 h-56 rounded-2xl bg-[#F8FAFC] border-2 border-[#E2BD6C] shadow-[0_20px_50px_rgba(0,0,0,0.75)] overflow-hidden select-none">
          {/* Revealed Card Face */}
          <div
            className={`absolute inset-0 p-4 flex flex-col justify-between ${
              red ? 'text-rose-600' : 'text-slate-900'
            }`}
          >
            <div className="flex flex-col items-start font-mono font-bold text-2xl leading-none">
              <span>{rank}</span>
              <span className="text-xl mt-0.5">{symbol}</span>
            </div>
            <div className="self-center text-6xl leading-none">{symbol}</div>
            <div className="flex flex-col items-end font-mono font-bold text-2xl leading-none rotate-180">
              <span>{rank}</span>
            </div>
          </div>

          {/* Sliding Card Back Cover Peeling Upwards */}
          <div
            className="absolute inset-0 bg-[#12151E] border-2 border-[#E2BD6C]/60 transition-transform duration-75 flex items-center justify-center"
            style={{
              transform: `translateY(-${peelPct}%) rotateX(${Math.min(35, peelPct * 0.35)}deg)`,
              boxShadow: '0 14px 30px rgba(0,0,0,0.7)',
            }}
          >
            <div
              className="absolute inset-2 rounded-xl border border-rose-500/40"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(45deg, rgba(225,29,72,0.16) 0px, rgba(225,29,72,0.16) 4px, transparent 4px, transparent 9px)',
              }}
            />
            <div className="relative z-10 flex flex-col items-center gap-1.5">
              <img
                src="https://kmegxjmejiaoylccbelc.supabase.co/storage/v1/object/public/Logo/Logo.webp"
                alt="Bunker Poker Hub"
                className="w-12 h-12 object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,0.85)]"
              />
              <span className="font-display text-[10px] uppercase tracking-widest text-[#E2BD6C]">
                BUNKER POKER HUB
              </span>
            </div>
          </div>
        </div>

        <div className="w-full space-y-2">
          <input
            type="range"
            min={0}
            max={100}
            value={peelPct}
            onChange={(e) => handleSliderChange(Number(e.target.value))}
            aria-label="Deslizador de Card Squeeze"
            className="poker-slider w-full"
          />
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Oculta</span>
            <span className="font-mono text-[#E2BD6C]">{peelPct}%</span>
            <span>Revelada</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onRevealComplete}
          className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
        >
          <Eye className="w-4 h-4" />
          <span>{isRevealed ? 'Continuar al Showdown' : 'Revelar Carta del River'}</span>
        </button>
      </div>
    </div>
  );
};
