import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';

export interface ChipFlightEvent {
  id: string;
  seatIndex: number;
  totalSeats: number;
  amount: number;
  isAllIn?: boolean;
}

export interface PotAwardEvent {
  id: string;
  winnerSeatIndex: number;
  totalSeats: number;
  amount: number;
  label?: string;
}

interface ChipFlightOverlayProps {
  flights: ChipFlightEvent[];
  potAwards?: PotAwardEvent[];
}

export function getSeatAnchorPct(seatIndex: number, totalSeats: number): [number, number] {
  if (totalSeats === 2) {
    return seatIndex === 0 ? [50, 86] : [50, 7];
  }
  if (totalSeats === 3) {
    const pts: [number, number][] = [
      [50, 86],
      [11, 38],
      [89, 38],
    ];
    return pts[seatIndex % pts.length];
  }
  if (totalSeats <= 6) {
    const pts6: [number, number][] = [
      [50, 86], // bottom human
      [11, 64], // bottom-left
      [11, 18], // top-left
      [50, 7],  // top-center
      [89, 18], // top-right
      [89, 64], // bottom-right (above dock)
    ];
    return pts6[seatIndex % pts6.length];
  }
  if (totalSeats === 7) {
    const pts7: [number, number][] = [
      [50, 86],
      [11, 64],
      [11, 20],
      [33, 7],
      [67, 7],
      [89, 20],
      [89, 64],
    ];
    return pts7[seatIndex % pts7.length];
  }
  if (totalSeats === 8) {
    const pts8: [number, number][] = [
      [50, 86],
      [11, 64],
      [11, 42],
      [12, 16],
      [34, 7],
      [66, 7],
      [89, 21],
      [89, 64],
    ];
    return pts8[seatIndex % pts8.length];
  }
  const pts9: [number, number][] = [
    [50, 86],
    [11, 64],
    [11, 42],
    [12, 16],
    [33, 7],
    [67, 7],
    [89, 16],
    [89, 42],
    [89, 64],
  ];
  return pts9[seatIndex % pts9.length];
}

const CHIP_COLORS = [
  { bg: '#E11D48', ring: '#F8FAFC', border: '#F43F5E' },
  { bg: '#111827', ring: '#E2BD6C', border: '#E2BD6C' },
  { bg: '#059669', ring: '#ECFDF5', border: '#34D399' },
  { bg: '#D97706', ring: '#FEF3C7', border: '#FBBF24' },
];

const GOLD_AWARD_COLORS = [
  { bg: '#E2BD6C', ring: '#FFFBEB', border: '#FDE68A' },
  { bg: '#D97706', ring: '#FEF3C7', border: '#FBBF24' },
  { bg: '#B45309', ring: '#FDE68A', border: '#F59E0B' },
];

export const ChipFlightOverlay: React.FC<ChipFlightOverlayProps> = ({
  flights,
  potAwards = [],
}) => {
  const potX = 50;
  const potY = 18;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
      style={{ perspective: '900px' }}
    >
      <AnimatePresence>
        {/* Seat -> Pot Betting Flights */}
        {flights.map((flight) => {
          const [sx, sy] = getSeatAnchorPct(flight.seatIndex, flight.totalSeats);
          const chipCount = flight.isAllIn
            ? 5
            : flight.amount >= 500
              ? 4
              : flight.amount >= 150
                ? 3
                : 2;
          const midX = (sx + potX) * 0.5;
          const apexY = Math.min(sy, potY) - 8;
          const dx = potX - sx;
          const dy = potY - sy;
          const railLengthPct = Math.hypot(dx, dy);
          const railAngleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;

          return (
            <React.Fragment key={flight.id}>
              {/* Fluid Felt Sliding Rail Glow */}
              <motion.div
                initial={{ opacity: 0, scaleX: 0 }}
                animate={{ opacity: [0, 0.72, 0], scaleX: [0, 1, 1] }}
                transition={{ duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  left: `${sx}%`,
                  top: `${sy}%`,
                  width: `${railLengthPct}%`,
                  transformOrigin: 'left center',
                  rotate: `${railAngleDeg}deg`,
                }}
                className={`absolute h-[3px] -translate-y-1/2 rounded-full ${
                  flight.isAllIn
                    ? 'bg-gradient-to-r from-rose-500/20 via-rose-400 to-[#F3D68A]'
                    : 'bg-gradient-to-r from-white/10 via-[#E2BD6C]/80 to-emerald-400/90'
                } shadow-[0_0_12px_rgba(226,189,108,0.55)]`}
              />

              {Array.from({ length: chipCount }).map((_, idx) => {
                const palette = CHIP_COLORS[(flight.seatIndex + idx) % CHIP_COLORS.length];
                const spreadX = (idx - (chipCount - 1) / 2) * 1.9;
                const spreadY = (idx % 2 === 0 ? -1 : 1) * 1.25;
                const delay = idx * 0.042;

                return (
                  <motion.div
                    key={`${flight.id}-chip-${idx}`}
                    initial={{
                      left: `${sx}%`,
                      top: `${sy}%`,
                      scale: 0.8,
                      opacity: 0,
                      rotateX: 40,
                      rotateY: 0,
                      rotateZ: -20,
                    }}
                    animate={{
                      left: [`${sx}%`, `${midX + spreadX}%`, `${potX + spreadX * 0.45}%`],
                      top: [`${sy}%`, `${apexY + spreadY}%`, `${potY}%`],
                      scale: [0.88, 1.28, 0.76],
                      opacity: [0, 1, 1, 0],
                      rotateX: [40, 180, 360],
                      rotateY: [0, 140, 280],
                      rotateZ: [-20, 110, 250],
                    }}
                    exit={{ opacity: 0 }}
                    transition={{
                      duration: 0.54,
                      delay,
                      times: [0, 0.48, 1],
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    style={{
                      transformStyle: 'preserve-3d',
                      backgroundColor: palette.bg,
                      borderColor: palette.border,
                    }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full border-2 border-dashed shadow-[0_10px_20px_rgba(0,0,0,0.65)] flex items-center justify-center"
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border"
                      style={{ borderColor: palette.ring }}
                    />
                  </motion.div>
                );
              })}

              {/* Sliding Chip Delta Pill */}
              <motion.div
                initial={{
                  left: `${sx}%`,
                  top: `${sy}%`,
                  scale: 0.72,
                  opacity: 0,
                }}
                animate={{
                  left: [`${sx}%`, `${midX}%`, `${potX}%`],
                  top: [`${sy - 2}%`, `${apexY - 2}%`, `${potY - 2}%`],
                  scale: [0.85, 1.08, 0.78],
                  opacity: [0, 0.95, 0],
                }}
                transition={{ duration: 0.56, ease: [0.22, 1, 0.36, 1] }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded-full font-mono text-[10px] font-bold border shadow-lg whitespace-nowrap ${
                  flight.isAllIn
                    ? 'bg-rose-600/95 border-rose-300 text-white'
                    : 'bg-[#0C0F16]/95 border-[#E2BD6C]/70 text-[#F3D68A]'
                }`}
              >
                {flight.isAllIn ? 'ALL-IN ' : '+'}
                {flight.amount.toLocaleString('es-ES')}
              </motion.div>

              {Array.from({ length: 7 }).map((_, pIdx) => {
                const t = 0.18 + (pIdx / 7) * 0.72;
                const inv = 1 - t;
                const px = inv * inv * sx + 2 * inv * t * midX + t * t * potX;
                const py = inv * inv * sy + 2 * inv * t * apexY + t * t * potY;
                const jitterX = (pIdx % 2 === 0 ? 1 : -1) * (1.2 + (pIdx % 3) * 0.8);
                const jitterY = ((pIdx % 3) - 1) * 1.4;

                return (
                  <motion.span
                    key={`${flight.id}-spark-${pIdx}`}
                    initial={{
                      left: `${px}%`,
                      top: `${py}%`,
                      scale: 0.2,
                      opacity: 0,
                    }}
                    animate={{
                      left: `${px + jitterX}%`,
                      top: `${py + jitterY}%`,
                      scale: [0.2, 1.25, 0],
                      opacity: [0, 0.95, 0],
                    }}
                    transition={{
                      duration: 0.38,
                      delay: t * 0.42,
                      ease: 'easeOut',
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full ${
                      flight.isAllIn || pIdx % 2 === 0
                        ? 'w-1.5 h-1.5 bg-[#F3D68A] shadow-[0_0_8px_#E2BD6C]'
                        : 'w-1.5 h-1.5 bg-rose-400 shadow-[0_0_8px_#E11D48]'
                    }`}
                  />
                );
              })}

              <motion.div
                initial={{
                  left: `${potX}%`,
                  top: `${potY}%`,
                  scale: 0.35,
                  opacity: 0,
                }}
                animate={{
                  scale: [0.35, 1.6, 2.25],
                  opacity: [0, 0.8, 0],
                }}
                transition={{
                  duration: 0.42,
                  delay: 0.42,
                  ease: 'easeOut',
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full border-2 ${
                  flight.isAllIn ? 'border-rose-400/80' : 'border-[#E2BD6C]/80'
                }`}
              />
            </React.Fragment>
          );
        })}

        {/* Pot -> Winner Fluid Gold Convoy & Particle Trail */}
        {potAwards.map((award) => {
          const [wx, wy] = getSeatAnchorPct(award.winnerSeatIndex, award.totalSeats);
          const midX = (potX + wx) * 0.5 + (wx >= potX ? 5 : -5);
          const midY = Math.min(potY, wy) - 6;
          const goldChipCount = award.amount >= 1500 ? 9 : award.amount >= 500 ? 7 : 6;

          return (
            <React.Fragment key={award.id}>
              {/* Launching Golden Halo at Pot */}
              <motion.div
                initial={{
                  left: `${potX}%`,
                  top: `${potY}%`,
                  scale: 0.5,
                  opacity: 0,
                }}
                animate={{
                  scale: [0.5, 1.8, 2.5],
                  opacity: [0, 0.9, 0],
                }}
                transition={{ duration: 0.55, ease: 'easeOut' }}
                className="absolute -translate-x-1/2 -translate-y-1/2 w-14 h-14 rounded-full border-2 border-[#FDE68A] shadow-[0_0_24px_rgba(226,189,108,0.85)]"
              />

              {/* Staggered Golden Chip Convoy Gliding from Pot to Winner */}
              {Array.from({ length: goldChipCount }).map((_, idx) => {
                const pal = GOLD_AWARD_COLORS[idx % GOLD_AWARD_COLORS.length];
                const fanX = (idx - (goldChipCount - 1) / 2) * 1.9;
                const fanY = (idx % 2 === 0 ? -1 : 1) * 1.6;
                const delay = idx * 0.055;

                return (
                  <motion.div
                    key={`${award.id}-goldchip-${idx}`}
                    initial={{
                      left: `${potX}%`,
                      top: `${potY}%`,
                      scale: 0.72,
                      opacity: 0,
                      rotateX: 25,
                      rotateY: 0,
                      rotateZ: 0,
                    }}
                    animate={{
                      left: [`${potX}%`, `${midX + fanX}%`, `${wx + fanX * 0.25}%`],
                      top: [`${potY}%`, `${midY + fanY}%`, `${wy}%`],
                      scale: [0.78, 1.38, 0.82],
                      opacity: [0, 1, 1, 0],
                      rotateX: [25, 220, 420],
                      rotateY: [0, 260, 520],
                      rotateZ: [0, 140, 320],
                    }}
                    exit={{ opacity: 0 }}
                    transition={{
                      duration: 0.92,
                      delay,
                      times: [0, 0.45, 0.88, 1],
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    style={{
                      transformStyle: 'preserve-3d',
                      backgroundColor: pal.bg,
                      borderColor: pal.border,
                    }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full border-2 border-dashed shadow-[0_0_18px_rgba(243,214,138,0.85)] flex items-center justify-center"
                  >
                    <span
                      className="w-4 h-4 rounded-full border"
                      style={{ borderColor: pal.ring }}
                    />
                  </motion.div>
                );
              })}

              {/* Floating Golden Award Points Tag Traveling with the Pot */}
              <motion.div
                initial={{
                  left: `${potX}%`,
                  top: `${potY}%`,
                  scale: 0.75,
                  opacity: 0,
                }}
                animate={{
                  left: [`${potX}%`, `${midX}%`, `${wx}%`],
                  top: [`${potY}%`, `${midY - 3}%`, `${wy - 4}%`],
                  scale: [0.85, 1.15, 1, 0.85],
                  opacity: [0, 1, 1, 0],
                }}
                transition={{
                  duration: 1.15,
                  times: [0, 0.42, 0.84, 1],
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="absolute -translate-x-1/2 -translate-y-1/2 px-2.5 py-1 rounded-full bg-gradient-to-r from-[#F3D68A] via-[#E2BD6C] to-[#F59E0B] text-slate-950 font-mono text-[11px] font-extrabold shadow-[0_0_24px_rgba(243,214,138,0.9)] border border-white/60 whitespace-nowrap"
              >
                +{award.amount.toLocaleString('es-ES')} pts
              </motion.div>

              {/* Shimmering Gold Stardust Comet Trail along the Bezier Curve */}
              {Array.from({ length: 14 }).map((_, sIdx) => {
                const t = 0.08 + (sIdx / 14) * 0.86;
                const inv = 1 - t;
                const px = inv * inv * potX + 2 * inv * t * midX + t * t * wx;
                const py = inv * inv * potY + 2 * inv * t * midY + t * t * wy;
                const jx = (sIdx % 2 === 0 ? 1 : -1) * (1.1 + (sIdx % 4) * 0.6);
                const jy = ((sIdx % 3) - 1) * 1.6;

                return (
                  <motion.span
                    key={`${award.id}-golddust-${sIdx}`}
                    initial={{
                      left: `${px}%`,
                      top: `${py}%`,
                      scale: 0.2,
                      opacity: 0,
                    }}
                    animate={{
                      left: `${px + jx}%`,
                      top: `${py + jy}%`,
                      scale: [0.2, 1.55, 0],
                      opacity: [0, 1, 0],
                    }}
                    transition={{
                      duration: 0.55,
                      delay: t * 0.65,
                      ease: 'easeOut',
                    }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 w-2 h-2 rotate-45 bg-[#FFF7D6] shadow-[0_0_12px_#F3D68A]"
                  />
                );
              })}

              {/* Winner Seat Golden Reception Pulse */}
              <motion.div
                initial={{
                  left: `${wx}%`,
                  top: `${wy}%`,
                  scale: 0.35,
                  opacity: 0,
                }}
                animate={{
                  scale: [0.35, 1.75, 2.55],
                  opacity: [0, 0.95, 0],
                }}
                transition={{
                  duration: 0.62,
                  delay: 0.78,
                  ease: 'easeOut',
                }}
                className="absolute -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-full border-2 border-[#F3D68A] shadow-[0_0_28px_rgba(226,189,108,0.85)]"
              />
            </React.Fragment>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
