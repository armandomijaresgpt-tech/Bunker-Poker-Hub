import React, { useEffect, useRef } from 'react';

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  color: string;
  rotation: number;
  rotSpeed: number;
  shape: 'diamond' | 'circle' | 'star';
  twinklePhase: number;
  gravity: number;
}

export interface PotWinnerTarget {
  xRatio: number;
  yRatio: number;
}

interface GoldenSparksOverlayProps {
  burstTriggerKey: string | null;
  originMode?: 'pot_and_player' | 'player' | 'pot_to_winner' | 'community_deal';
  potWinnerTargets?: PotWinnerTarget[];
}

const GOLD_PALETTE = ['#F3D68A', '#E2BD6C', '#FFF7D6', '#F59E0B', '#FBBF24', '#FDE68A'];

export const GoldenSparksOverlay: React.FC<GoldenSparksOverlayProps> = ({
  burstTriggerKey,
  originMode = 'pot_and_player',
  potWinnerTargets = [],
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<SparkParticle[]>([]);
  const rafRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(parent.clientWidth * dpr);
      canvas.height = Math.floor(parent.clientHeight * dpr);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) {
      ro.observe(canvas.parentElement);
    }

    return () => {
      ro.disconnect();
      cancelAnimationFrame(rafRef.current);
    };
  }, []);

  useEffect(() => {
    if (!burstTriggerKey) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const canvas = canvasRef.current;
    const parent = canvas?.parentElement;
    if (!canvas || !parent) return;

    const w = parent.clientWidth || 800;
    const h = parent.clientHeight || 560;

    const spawnBurst = (cx: number, cy: number, count: number, power: number) => {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = (0.35 + Math.random() * 0.95) * power;
        const roll = Math.random();
        particlesRef.current.push({
          x: cx + (Math.random() - 0.5) * 34,
          y: cy + (Math.random() - 0.5) * 20,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (1.2 + Math.random() * 1.6),
          size: 2.2 + Math.random() * 4.4,
          alpha: 0.94 + Math.random() * 0.06,
          decay: 0.011 + Math.random() * 0.011,
          color: GOLD_PALETTE[Math.floor(Math.random() * GOLD_PALETTE.length)],
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.2,
          shape: roll > 0.65 ? 'star' : roll > 0.28 ? 'diamond' : 'circle',
          twinklePhase: Math.random() * Math.PI * 2,
          gravity: 0.075,
        });
      }
    };

    const spawnStreamToWinner = (tx: number, ty: number) => {
      const potCx = w * 0.5;
      const potCy = h * 0.18;
      const dx = tx - potCx;
      const dy = ty - potCy;
      const steps = 42;

      for (let i = 0; i < steps; i++) {
        const progress = i / steps;
        const px = potCx + dx * progress + (Math.random() - 0.5) * 26;
        const py =
          potCy +
          dy * progress -
          Math.sin(progress * Math.PI) * 38 +
          (Math.random() - 0.5) * 20;
        const speed = 0.8 + Math.random() * 2.2;
        const angle = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.65;

        particlesRef.current.push({
          x: px,
          y: py,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.4,
          size: 2.4 + Math.random() * 4.2,
          alpha: 0.95,
          decay: 0.012 + Math.random() * 0.01,
          color: GOLD_PALETTE[Math.floor(Math.random() * GOLD_PALETTE.length)],
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.22,
          shape: Math.random() > 0.45 ? 'star' : 'diamond',
          twinklePhase: Math.random() * Math.PI * 2,
          gravity: 0.045,
        });
      }

      spawnBurst(tx, ty, 52, 4.8);
    };

    if (originMode === 'pot_to_winner') {
      spawnBurst(w * 0.5, h * 0.18, 36, 3.8);
      if (potWinnerTargets.length > 0) {
        potWinnerTargets.forEach((tgt) => {
          spawnStreamToWinner(w * tgt.xRatio, h * tgt.yRatio);
        });
      } else {
        spawnBurst(w * 0.5, h * 0.82, 46, 4.4);
      }
    } else if (originMode === 'pot_and_player') {
      spawnBurst(w * 0.5, h * 0.18, 60, 5.0);
      if (potWinnerTargets.length > 0) {
        potWinnerTargets.forEach((tgt) => {
          spawnStreamToWinner(w * tgt.xRatio, h * tgt.yRatio);
        });
      } else {
        spawnBurst(w * 0.45, h * 0.84, 48, 4.5);
      }
    } else if (originMode === 'community_deal') {
      spawnBurst(w * 0.5, h * 0.25, 34, 3.6);
    } else {
      spawnBurst(w * 0.45, h * 0.84, 52, 4.4);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    cancelAnimationFrame(rafRef.current);

    let lastTime = performance.now();

    const animate = (now: number) => {
      const dtScale = Math.min((now - lastTime) / 16.667, 2.2);
      lastTime = now;

      const cw = parent.clientWidth || 800;
      const ch = parent.clientHeight || 560;
      ctx.clearRect(0, 0, cw, ch);

      const list = particlesRef.current;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.vx *= Math.pow(0.976, dtScale);
        p.vy = p.vy * Math.pow(0.98, dtScale) + p.gravity * dtScale;
        p.x += p.vx * dtScale;
        p.y += p.vy * dtScale;
        p.rotation += p.rotSpeed * dtScale;
        p.twinklePhase += 0.24 * dtScale;
        p.alpha -= p.decay * dtScale;

        if (p.alpha <= 0.02) {
          list.splice(i, 1);
          continue;
        }

        const twinkle = 0.65 + 0.35 * Math.sin(p.twinklePhase);
        ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha * twinkle));
        ctx.fillStyle = p.color;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);

        if (p.shape === 'star') {
          const s = p.size * 1.25;
          ctx.beginPath();
          ctx.moveTo(0, -s);
          ctx.lineTo(s * 0.28, -s * 0.28);
          ctx.lineTo(s, 0);
          ctx.lineTo(s * 0.28, s * 0.28);
          ctx.lineTo(0, s);
          ctx.lineTo(-s * 0.28, s * 0.28);
          ctx.lineTo(-s, 0);
          ctx.lineTo(-s * 0.28, -s * 0.28);
          ctx.closePath();
          ctx.fill();
        } else if (p.shape === 'diamond') {
          const s = p.size;
          ctx.beginPath();
          ctx.moveTo(0, -s * 1.35);
          ctx.lineTo(s * 0.72, 0);
          ctx.lineTo(0, s * 1.35);
          ctx.lineTo(-s * 0.72, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.65, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      ctx.restore();

      if (list.length > 0) {
        rafRef.current = requestAnimationFrame(animate);
      } else {
        ctx.clearRect(0, 0, cw, ch);
      }
    };

    rafRef.current = requestAnimationFrame(animate);
  }, [burstTriggerKey, originMode, potWinnerTargets]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 w-full h-full"
    />
  );
};
