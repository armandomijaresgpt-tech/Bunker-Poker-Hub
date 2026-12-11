import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Card } from '../types/poker';
import { formatRank, isRedSuit, suitSymbol } from '../utils/pokerEngine';

interface PlayingCardProps {
  card?: Card;
  faceDown?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  highlight?: boolean;
  dimmed?: boolean;
  interactiveTilt?: boolean;
  revealGlint?: boolean;
}

const SIZE_CLASSES: Record<'xs' | 'sm' | 'md' | 'lg', string> = {
  xs: 'w-7 h-10 rounded text-[10px]',
  sm: 'w-9 h-[52px] rounded-md text-xs',
  md: 'w-12 h-[68px] sm:w-14 sm:h-20 rounded-lg text-sm',
  lg: 'w-14 h-20 sm:w-16 sm:h-[92px] rounded-lg text-base',
};

export const PlayingCard: React.FC<PlayingCardProps> = ({
  card,
  faceDown = false,
  size = 'md',
  highlight = false,
  dimmed = false,
  interactiveTilt = false,
  revealGlint = true,
}) => {
  const sizeCls = SIZE_CLASSES[size];

  const [tilt, setTilt] = useState<{
    active: boolean;
    rx: number;
    ry: number;
    gx: number;
    gy: number;
  }>({ active: false, rx: 0, ry: 0, gx: 50, gy: 50 });

  const canTilt = interactiveTilt && !dimmed && !faceDown && Boolean(card);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canTilt) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;

    const nx = (px - 0.5) * 2;
    const ny = (py - 0.5) * 2;

    const maxDeg = 18;
    const rx = Number((-ny * maxDeg).toFixed(2));
    const ry = Number((nx * maxDeg).toFixed(2));

    setTilt({
      active: true,
      rx,
      ry,
      gx: Math.round(px * 100),
      gy: Math.round(py * 100),
    });
  };

  const handlePointerLeave = () => {
    if (!canTilt) return;
    setTilt({ active: false, rx: 0, ry: 0, gx: 50, gy: 50 });
  };

  if (faceDown || !card) {
    return (
      <div
        className={`${sizeCls} relative select-none overflow-hidden border border-white/15 bg-[#12151E] shadow-md transition-transform duration-200 ${
          dimmed ? 'opacity-40' : ''
        }`}
      >
        <div
          className="absolute inset-1 rounded border border-rose-500/35"
          style={{
            backgroundImage:
              'repeating-linear-gradient(45deg, rgba(225,29,72,0.14) 0px, rgba(225,29,72,0.14) 3px, transparent 3px, transparent 7px)',
          }}
        />
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="h-3 w-3 rotate-45 border border-rose-500/60 bg-rose-600/25" />
        </div>
      </div>
    );
  }

  const red = isRedSuit(card.suit);
  const symbol = suitSymbol(card.suit);
  const rank = formatRank(card.rank);

  const tiltStyle: React.CSSProperties = canTilt
    ? {
        transform: tilt.active
          ? `perspective(640px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateZ(12px) scale3d(1.08, 1.08, 1.08)`
          : 'perspective(640px) rotateX(0deg) rotateY(0deg) translateZ(0px) scale3d(1, 1, 1)',
        transition: tilt.active
          ? 'transform 65ms ease-out, box-shadow 120ms ease-out'
          : 'transform 280ms cubic-bezier(0.16, 1, 0.3, 1), box-shadow 280ms ease-out',
        transformStyle: 'preserve-3d',
        boxShadow: tilt.active
          ? `${-tilt.ry * 0.55}px ${tilt.rx * 0.55 + 14}px 28px rgba(0,0,0,0.65), 0 0 18px rgba(226,189,108,0.28)`
          : undefined,
        willChange: 'transform',
      }
    : {};

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={tiltStyle}
      className={`${sizeCls} relative flex flex-col justify-between select-none overflow-hidden bg-[#F8FAFC] p-1 sm:p-1.5 shadow-lg ${
        canTilt ? 'cursor-pointer' : ''
      } ${
        highlight
          ? 'ring-2 ring-[#E2BD6C] -translate-y-1 shadow-[0_10px_24px_rgba(226,189,108,0.4)]'
          : 'border border-slate-300'
      } ${dimmed ? 'opacity-45 grayscale-[35%]' : ''}`}
    >
      {/* Specular Holographic Reveal Glint on Card Appearance */}
      {revealGlint && !dimmed && (
        <motion.div
          key={`glint-${card.id}`}
          aria-hidden="true"
          initial={{ x: '-140%', opacity: 0.75 }}
          animate={{ x: '180%', opacity: 0 }}
          transition={{ duration: 0.72, ease: [0.16, 1, 0.3, 1] }}
          className="pointer-events-none absolute inset-y-0 -left-1/2 w-2/3 z-20 skew-x-[-22deg] bg-gradient-to-r from-transparent via-white/80 to-transparent"
        />
      )}

      {/* Dynamic specular glare reflection during 3D CSS tilt */}
      {canTilt && tilt.active && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 rounded-[inherit]"
          style={{
            background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.52) 0%, rgba(226,189,108,0.18) 34%, transparent 68%)`,
          }}
        />
      )}

      <div
        className={`relative z-10 flex flex-col items-start leading-none font-bold font-mono ${
          red ? 'text-rose-600' : 'text-slate-900'
        }`}
      >
        <span>{rank}</span>
        <span className="text-[0.8em]">{symbol}</span>
      </div>

      <div
        className={`relative z-10 self-center leading-none ${
          size === 'xs' ? 'text-xs' : size === 'sm' ? 'text-base' : 'text-xl sm:text-2xl'
        } ${red ? 'text-rose-600' : 'text-slate-900'}`}
      >
        {symbol}
      </div>

      <div
        className={`relative z-10 flex flex-col items-end leading-none font-bold font-mono rotate-180 ${
          red ? 'text-rose-600' : 'text-slate-900'
        }`}
      >
        <span>{rank}</span>
      </div>
    </div>
  );
};
