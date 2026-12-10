import React from 'react';
import { motion } from 'framer-motion';
import { GameTooltip } from './GameTooltip';

interface PokerChipButtonProps {
  value: number;
  disabled?: boolean;
  compact?: boolean;
  onClick: () => void;
}

const CHIP_STYLES: Record<
  number,
  { outer: string; inner: string; ring: string; text: string; glow: string }
> = {
  25: {
    outer: '#059669',
    inner: '#043B2C',
    ring: '#A7F3D0',
    text: '#ECFDF5',
    glow: 'rgba(16, 185, 129, 0.45)',
  },
  50: {
    outer: '#2563EB',
    inner: '#172E6E',
    ring: '#BFDBFE',
    text: '#EFF6FF',
    glow: 'rgba(37, 99, 235, 0.45)',
  },
  100: {
    outer: '#232733',
    inner: '#0A0C10',
    ring: '#E2BD6C',
    text: '#F3D68A',
    glow: 'rgba(226, 189, 108, 0.45)',
  },
  250: {
    outer: '#7C3AED',
    inner: '#3E157A',
    ring: '#DDD6FE',
    text: '#F5F3FF',
    glow: 'rgba(124, 58, 237, 0.45)',
  },
  500: {
    outer: '#E11D48',
    inner: '#7A0E2E',
    ring: '#FECDD3',
    text: '#FFF1F2',
    glow: 'rgba(225, 29, 72, 0.5)',
  },
};

export const PokerChipButton: React.FC<PokerChipButtonProps> = ({
  value,
  disabled = false,
  compact = false,
  onClick,
}) => {
  const style = CHIP_STYLES[value] ?? CHIP_STYLES[100];

  return (
    <GameTooltip
      title={`Ficha +${value} pts`}
      content={
        disabled
          ? 'Disponible en tu turno para sumar puntos a tu subida.'
          : `Añade +${value} puntos al monto de tu apuesta actual.`
      }
      side="top"
    >
      <motion.button
        type="button"
        disabled={disabled}
        onClick={onClick}
        aria-label={`Sumar ${value} puntos`}
        whileHover={disabled ? undefined : { y: -4, scale: 1.08 }}
        whileTap={disabled ? undefined : { y: 1, scale: 0.92 }}
        transition={{ type: 'spring', stiffness: 450, damping: 22 }}
        className={`relative rounded-full flex items-center justify-center cursor-pointer transition-opacity shrink-0 ${
          compact ? 'w-9 h-9 sm:w-9 sm:h-9' : 'w-11 h-11 sm:w-12 sm:h-12'
        } ${disabled ? 'opacity-65 cursor-not-allowed' : 'opacity-100'}`}
        style={{
          backgroundColor: style.outer,
          border: `${compact ? '2.5px' : '3px'} dashed ${style.ring}`,
          boxShadow: disabled
            ? '0 4px 10px rgba(0,0,0,0.45)'
            : `0 8px 18px rgba(0,0,0,0.65), 0 0 14px ${style.glow}`,
        }}
      >
        {/* Specular top rim */}
        <span
          className={`rounded-full flex items-center justify-center border border-white/30 ${
            compact ? 'w-6 h-6' : 'w-8 h-8 sm:w-9 sm:h-9'
          }`}
          style={{
            background: `radial-gradient(circle at 30% 25%, rgba(255,255,255,0.22), ${style.inner} 70%)`,
          }}
        >
          <span
            className={`font-mono font-extrabold tabular-nums tracking-tight drop-shadow ${
              compact ? 'text-[9px]' : 'text-[10px] sm:text-[11px]'
            }`}
            style={{ color: style.text }}
          >
            +{value}
          </span>
        </span>
      </motion.button>
    </GameTooltip>
  );
};
