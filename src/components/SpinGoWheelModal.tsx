import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Sparkles, Trophy, X } from 'lucide-react';

interface SpinGoWheelModalProps {
  open: boolean;
  entryPoints: number;
  targetMultiplier: number;
  onComplete: () => void;
  onClose?: () => void;
}

const SEGMENTS = [
  { mult: 2, color: '#334155', label: '2x' },
  { mult: 3, color: '#059669', label: '3x' },
  { mult: 5, color: '#2563EB', label: '5x' },
  { mult: 10, color: '#D97706', label: '10x' },
  { mult: 25, color: '#E11D48', label: '25x' },
  { mult: 100, color: '#E2BD6C', label: '100x' },
];

export const SpinGoWheelModal: React.FC<SpinGoWheelModalProps> = ({
  open,
  entryPoints,
  targetMultiplier,
  onComplete,
  onClose,
}) => {
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    if (!open) {
      setSettled(false);
      return;
    }
    const t = window.setTimeout(() => setSettled(true), 2100);
    return () => window.clearTimeout(t);
  }, [open, targetMultiplier]);

  if (!open) return null;

  const segIndex = Math.max(
    0,
    SEGMENTS.findIndex((s) => s.mult === targetMultiplier)
  );
  const targetRotation = 1080 + (360 - segIndex * 60 - 30);
  const totalPrize = entryPoints * 3 * targetMultiplier;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-2.5 sm:p-4">
      <div className="relative w-full max-w-sm rounded-2xl luxury-card border border-[#E2BD6C]/50 p-4 sm:p-6 shadow-2xl max-h-[92%] overflow-y-auto flex flex-col items-center gap-3.5 sm:gap-5 text-center">
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ruleta Spin & Go"
            className="absolute top-3.5 right-3.5 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
        <div>
          <p className="text-[11px] uppercase tracking-[0.14em] text-[#E2BD6C] font-semibold">
            Spin & Go 3-Max Turbo
          </p>
          <h2 className="font-display text-xl font-bold text-white mt-1">
            Ruleta Multiplicadora de Puntos
          </h2>
        </div>

        <div className="relative w-48 h-48 flex items-center justify-center">
          {/* Pointer Triangle */}
          <div className="absolute -top-2 z-20 w-0 h-0 border-l-[10px] border-r-[10px] border-t-[16px] border-l-transparent border-r-transparent border-t-[#F3D68A]" />

          <motion.div
            initial={{ rotate: 0 }}
            animate={{ rotate: targetRotation }}
            transition={{ duration: 2.0, ease: [0.15, 0.85, 0.2, 1] }}
            className="w-44 h-44 rounded-full border-4 border-[#E2BD6C] relative overflow-hidden shadow-[0_0_35px_rgba(226,189,108,0.35)]"
            style={{
              background:
                'conic-gradient(#334155 0deg 60deg, #059669 60deg 120deg, #2563EB 120deg 180deg, #D97706 180deg 240deg, #E11D48 240deg 300deg, #B45309 300deg 360deg)',
            }}
          >
            {SEGMENTS.map((s, idx) => (
              <span
                key={s.mult}
                className="absolute left-1/2 top-1/2 font-mono text-xs font-extrabold text-white"
                style={{
                  transform: `translate(-50%, -50%) rotate(${idx * 60 + 30}deg) translateY(-56px)`,
                }}
              >
                {s.label}
              </span>
            ))}
            <div className="absolute inset-[34%] rounded-full bg-[#0A0C10] border-2 border-[#E2BD6C] flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-[#E2BD6C]" />
            </div>
          </motion.div>
        </div>

        <div className="w-full rounded-xl bg-[#0A0C10] border border-white/10 p-3.5">
          <span className="text-[11px] text-slate-400 block">
            {settled ? '¡Multiplicador fijado!' : 'Girando multiplicador...'}
          </span>
          <p className="font-mono text-2xl font-extrabold text-[#F3D68A] tabular-nums mt-0.5">
            {settled ? `${targetMultiplier}x · ${totalPrize.toLocaleString('es-ES')} pts` : '---'}
          </p>
        </div>

        <button
          type="button"
          disabled={!settled}
          onClick={onComplete}
          className="w-full py-3 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-45 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
        >
          <Trophy className="w-4 h-4" />
          <span>{settled ? 'Entrar a la Mesa Spin & Go' : 'Calculando Premio...'}</span>
        </button>
      </div>
    </div>
  );
};
