import React from 'react';

export const SASORI_LOGO_URL =
  'https://kmegxjmejiaoylccbelc.supabase.co/storage/v1/object/public/Logo/Logo.webp';

interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  subtitle?: string;
}

export const BrandMark: React.FC<BrandMarkProps> = ({
  size = 'sm',
  showWordmark = true,
  subtitle,
}) => {
  const boxCls =
    size === 'lg'
      ? 'w-16 h-16 rounded-2xl'
      : size === 'md'
        ? 'w-10 h-10 rounded-xl'
        : 'w-8 h-8 rounded-[9px]';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`${boxCls} relative flex items-center justify-center shrink-0 border border-[#E2BD6C]/35 bg-[#0A0C10] shadow-[0_8px_24px_rgba(0,0,0,0.65)] overflow-hidden p-0.5`}
      >
        <img
          src={SASORI_LOGO_URL}
          alt="Bunker Poker Hub Logo"
          className="w-full h-full object-contain rounded-[inherit]"
        />
      </div>

      {showWordmark && (
        <div className="flex flex-col leading-none text-left">
          <span
            className={`font-display font-bold tracking-tight text-white ${
              size === 'lg' ? 'text-2xl sm:text-3xl' : size === 'md' ? 'text-lg' : 'text-[15px] sm:text-base'
            }`}
          >
            Bunker<span className="text-rose-500">.</span>{' '}
            <span className="font-medium text-slate-300 text-[0.82em]">Poker Hub</span>
          </span>
          {subtitle && (
            <span className="text-[11px] text-slate-400 mt-1 tracking-wide">{subtitle}</span>
          )}
        </div>
      )}
    </div>
  );
};
