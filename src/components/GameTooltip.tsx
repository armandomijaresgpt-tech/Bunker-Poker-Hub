import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

export interface GameTooltipProps {
  title?: string;
  content: string;
  hint?: string;
  side?: 'top' | 'bottom' | 'left' | 'right';
  align?: 'center' | 'left' | 'right';
  className?: string;
  children: React.ReactNode;
}

function getTooltipPositionClass(
  side: 'top' | 'bottom' | 'left' | 'right',
  align: 'center' | 'left' | 'right'
): string {
  if (side === 'left') return 'right-full top-1/2 -translate-y-1/2 mr-2';
  if (side === 'right') return 'left-full top-1/2 -translate-y-1/2 ml-2';

  const horizontal =
    align === 'left'
      ? 'left-0'
      : align === 'right'
        ? 'right-0'
        : 'left-1/2 -translate-x-1/2';

  if (side === 'bottom') return `top-full ${horizontal} mt-2`;
  return `bottom-full ${horizontal} mb-2`;
}

const INITIAL_OFFSET: Record<'top' | 'bottom' | 'left' | 'right', { x?: number; y?: number }> = {
  top: { y: 5 },
  bottom: { y: -5 },
  left: { x: 5 },
  right: { x: -5 },
};

export const GameTooltip: React.FC<GameTooltipProps> = ({
  title,
  content,
  hint,
  side = 'top',
  align = 'center',
  className = 'inline-flex',
  children,
}) => {
  const [open, setOpen] = useState(false);

  return (
    <div
      className={`relative ${className}`}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {children}

      <AnimatePresence>
        {open && (
          <motion.div
            role="tooltip"
            initial={{ opacity: 0, scale: 0.94, ...INITIAL_OFFSET[side] }}
            animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, ...INITIAL_OFFSET[side] }}
            transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
            className={`pointer-events-none absolute z-50 w-max max-w-[215px] rounded-xl bg-[#0B0D13] border border-[#E2BD6C]/50 px-3 py-2 text-left shadow-[0_14px_34px_rgba(0,0,0,0.88)] ${getTooltipPositionClass(side, align)}`}
          >
            {title && (
              <p className="font-display text-[11px] font-bold text-[#F3D68A] leading-tight">
                {title}
              </p>
            )}
            <p className={`text-[11px] text-slate-200 leading-snug ${title ? 'mt-0.5' : ''}`}>
              {content}
            </p>
            {hint && (
              <p className="mt-1 pt-1 border-t border-white/10 font-mono text-[10px] text-emerald-400">
                {hint}
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
