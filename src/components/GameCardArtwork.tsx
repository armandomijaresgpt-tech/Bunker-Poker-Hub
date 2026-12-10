import React from 'react';
import { PokerGameVariant, TableMode } from '../types/poker';

interface GameCardArtworkProps {
  variant?: PokerGameVariant;
  mode?: TableMode | 'tournament' | 'league';
}

/**
 * Subtle matte-obsidian, champagne-gold and crimson vector motifs for Lobby selector cards.
 */
export const GameCardArtwork: React.FC<GameCardArtworkProps> = ({ variant, mode }) => {
  if (mode === 'tournament') {
    return (
      <svg
        viewBox="0 0 120 90"
        className="w-28 h-20 opacity-85 pointer-events-none select-none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="goldTrophy" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#F3D68A" />
            <stop offset="100%" stopColor="#A67621" />
          </linearGradient>
        </defs>
        <circle cx="88" cy="54" r="30" fill="rgba(226,189,108,0.06)" />
        <path
          d="M72 24 H104 L100 48 C98 57 93 62 88 62 C83 62 78 57 76 48 Z"
          fill="#151820"
          stroke="url(#goldTrophy)"
          strokeWidth="2"
        />
        <path d="M72 29 H64 C64 41 69 45 75 45" fill="none" stroke="url(#goldTrophy)" strokeWidth="2" />
        <path d="M104 29 H112 C112 41 107 45 101 45" fill="none" stroke="url(#goldTrophy)" strokeWidth="2" />
        <rect x="85" y="62" width="6" height="11" fill="url(#goldTrophy)" />
        <rect x="76" y="73" width="24" height="5" rx="2" fill="url(#goldTrophy)" />
        <text x="88" y="45" textAnchor="middle" fill="#F3D68A" fontSize="13" fontWeight="700" fontFamily="Outfit">
          ★
        </text>
      </svg>
    );
  }

  if (mode === 'league') {
    return (
      <svg
        viewBox="0 0 120 90"
        className="w-28 h-20 opacity-85 pointer-events-none select-none"
        aria-hidden="true"
      >
        <circle cx="86" cy="48" r="30" fill="#13161E" stroke="#E2BD6C" strokeWidth="1.5" strokeDasharray="5 4" />
        <circle cx="86" cy="48" r="21" fill="#0B0D12" stroke="rgba(16,185,129,0.5)" strokeWidth="1.5" />
        <path d="M86 35 L95 43 L86 60 L77 43 Z" fill="rgba(226,189,108,0.2)" stroke="#E2BD6C" strokeWidth="1.5" />
      </svg>
    );
  }

  // Table variant fanned dark matte cards (inspired by reference card fan)
  const accent =
    variant === 'omaha'
      ? '#10B981'
      : variant === 'short_deck'
        ? '#E11D48'
        : variant === 'pineapple'
          ? '#E2BD6C'
          : '#E2BD6C';

  return (
    <svg
      viewBox="0 0 130 90"
      className="w-28 h-20 opacity-90 pointer-events-none select-none"
      aria-hidden="true"
    >
      <g transform="translate(46, 18) rotate(-14)">
        <rect width="38" height="54" rx="5" fill="#171A22" stroke="rgba(255,255,255,0.14)" strokeWidth="1.2" />
      </g>
      <g transform="translate(62, 14) rotate(-3)">
        <rect width="38" height="54" rx="5" fill="#1A1E28" stroke="rgba(255,255,255,0.18)" strokeWidth="1.2" />
        <text x="8" y="16" fill={accent} fontSize="11" fontWeight="700" fontFamily="JetBrains Mono">
          A
        </text>
      </g>
      <g transform="translate(78, 16) rotate(11)">
        <rect width="38" height="54" rx="5" fill="#12141B" stroke={accent} strokeOpacity="0.65" strokeWidth="1.4" />
        <text x="19" y="34" textAnchor="middle" fill={accent} fontSize="18">
          ♠
        </text>
      </g>
    </svg>
  );
};
