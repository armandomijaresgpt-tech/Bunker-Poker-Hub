import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Aperture,
  Award,
  Camera,
  Copy,
  Crown,
  History,
  LogOut,
  MessageSquare,
  Mic,
  MicOff,
  Plus,
  Rabbit,
  Radio,
  RefreshCw,
  Scale,
  Send,
  Share2,
  ShieldCheck,
  Sliders,
  Sparkles,
  TrendingUp,
  Trophy,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { usePokerApp } from '../context/PokerAppContext';
import {
  Card,
  CardBackThemeId,
  GamePhase,
  NeonColorPreset,
  PokerGameVariant,
  PotLimitStructure,
  PotSlice,
  TableSeat,
  TableThemeId,
} from '../types/poker';
import { VARIANT_LABELS, evaluateBestHand, formatRank, isRedSuit, suitSymbol } from '../utils/pokerEngine';
import {
  CardSparkSystem3D,
  ChipSlidePool3D,
  PlayerAvatarPool,
  applyAvatarCustomization,
  createCardSparkSystem3D,
  createChipSlidePool3D,
  createPlayerAvatarPool,
} from '../utils/threePokerActors';
import { DEFAULT_FRIENDLY_POINTS, canBroadcastLiveStream } from '../utils/authCrypto';
import { triggerHaptic } from '../utils/haptics';
import { SASORI_LOGO_URL } from './BrandMark';
import { CardSqueezeModal } from './CardSqueezeModal';
import {
  ChipFlightEvent,
  ChipFlightOverlay,
  PotAwardEvent,
  getSeatAnchorPct,
} from './ChipFlightOverlay';
import { GameTooltip } from './GameTooltip';
import { GoldenSparksOverlay, PotWinnerTarget } from './GoldenSparksOverlay';
import { PlayingCard } from './PlayingCard';
import { RecentHandsSummary } from './RecentHandsSummary';
import { TableBettingConsole } from './TableBettingConsole';
import { TableCustomizationModal } from './TableCustomizationModal';
import { useMobileLandscapeState } from '../utils/mobileOrientation';

type CameraPreset = 'overhead' | 'first_person' | 'orbital';

interface PokerTable3DProps {
  tableName: string;
  variant: PokerGameVariant;
  potStructure: PotLimitStructure;
  smallBlind: number;
  bigBlind: number;
  pot: number;
  potSlices: PotSlice[];
  phase: GamePhase;
  handNumber: number;
  communityCards: Card[];
  seats: TableSeat[];
  dealerSeatIndex: number;
  activeSeatIndex: number | null;
  winnerIds: string[];
  winningHandName: string | null;
  refereeRuling: string;
  turnSecondsLeft: number;
  onDealNewHand: () => void;
}

const CAMERA_PRESETS: Record<
  CameraPreset,
  { pos: [number, number, number]; look: [number, number, number]; fov: number; label: string; shortLabel: string; tip: string }
> = {
  overhead: {
    pos: [0, 14.8, 3.8],
    look: [0, 0.05, 0.25],
    fov: 42,
    label: 'Cámara Cenital',
    shortLabel: 'Cenital',
    tip: 'Ángulo superior táctico para leer posiciones, avatares 3D, fichas y botes secundarios.',
  },
  first_person: {
    pos: [0, 1.56, 3.28],
    look: [0, 0.42, -1.6],
    fov: 54,
    label: 'Vista de Jugador en Primera Persona',
    shortLabel: '1.ª Persona',
    tip: 'Vista inmersiva en primera persona desde tu asiento frente a tus cartas y los rivales 3D.',
  },
  orbital: {
    pos: [0, 7.6, 12.1],
    look: [0, 0.32, 0.15],
    fov: 44,
    label: 'Vista Dinámica Orbital',
    shortLabel: 'Orbital',
    tip: 'Cámara dinámica orbital continua alrededor de la mesa VIP con inclinación interactiva.',
  },
};

const VARIANT_TOOLTIPS: Record<PokerGameVariant, string> = {
  texas_holdem: '2 cartas ocultas propias + 5 comunitarias. Forma la mejor jugada de 5 cartas.',
  omaha: '4 cartas propias y 5 comunitarias. Debes usar exactamente 2 propias y 3 del centro.',
  short_deck: 'Baraja de 36 cartas (6 al As). El Color supera al Full House.',
  pineapple: '3 cartas propias + 5 comunitarias para combinaciones más agresivas.',
};

const FELT_PALETTES: Record<TableThemeId, { inner: string; mid: string; outer: string; stroke: string }> = {
  emerald: { inner: '#10543F', mid: '#0B3A2C', outer: '#062018', stroke: 'rgba(226, 189, 108, 0.44)' },
  crimson: { inner: '#9B1424', mid: '#6E0C18', outer: '#38050B', stroke: 'rgba(243, 214, 138, 0.55)' },
  obsidian: { inner: '#1D2230', mid: '#12151E', outer: '#08090D', stroke: 'rgba(226, 189, 108, 0.48)' },
  sapphire: { inner: '#133B70', mid: '#0D264A', outer: '#061224', stroke: 'rgba(147, 197, 253, 0.45)' },
  royal: { inner: '#4A1F6E', mid: '#2D1442', outer: '#160822', stroke: 'rgba(252, 211, 77, 0.48)' },
};

const CARD_BACK_PALETTES: Record<CardBackThemeId, { bg: string; border: string; accent: string }> = {
  sasori_crimson: { bg: '#11141D', border: '#E2BD6C', accent: '#E11D48' },
  imperial_gold: { bg: '#18140C', border: '#F3D68A', accent: '#D97706' },
  cyber_jade: { bg: '#091A15', border: '#34D399', accent: '#10B981' },
  minimal_noir: { bg: '#0A0B0E', border: '#94A3B8', accent: '#E2E8F0' },
};

const QUICK_CHAT_PHRASES = ['¡Buena mano!', 'Gran jugada', 'Bien jugado', 'Suerte en el River'];

const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _currentLookAt = new THREE.Vector3(0, 0.2, 0.3);

function getSeatWorldCoords(seatIndex: number, totalSeats: number): [number, number] {
  const angleOffset = Math.PI / 2;
  const angle = angleOffset + (seatIndex / totalSeats) * Math.PI * 2;
  const rx = 4.15;
  const rz = 2.35;
  return [Math.cos(angle) * rx, Math.sin(angle) * rz];
}

function getSeatOverlayPosition(
  seatIndex: number,
  totalSeats: number,
  isCompactLandscape = false
): React.CSSProperties {
  const sideGap = isCompactLandscape ? '6px' : '10px';
  const lowSideBottom = isCompactLandscape ? '86px' : '164px';
  const topEdge = isCompactLandscape ? '4px' : '6px';

  if (totalSeats === 2) {
    if (seatIndex === 0) return { bottom: '8px', left: '50%', transform: 'translateX(-50%)' };
    return { top: topEdge, left: '50%', transform: 'translateX(-50%)' };
  }
  if (totalSeats === 3) {
    const pos3: React.CSSProperties[] = [
      { bottom: '8px', left: '50%', transform: 'translateX(-50%)' },
      { top: isCompactLandscape ? '30%' : '34%', left: sideGap },
      { top: isCompactLandscape ? '30%' : '34%', right: sideGap },
    ];
    return pos3[seatIndex % pos3.length];
  }
  if (totalSeats <= 6) {
    const positions: React.CSSProperties[] = [
      { bottom: '8px', left: '50%', transform: 'translateX(-50%)' },
      { bottom: lowSideBottom, left: sideGap },
      { top: isCompactLandscape ? '16%' : '13%', left: sideGap },
      { top: topEdge, left: '50%', transform: 'translateX(-50%)' },
      { top: isCompactLandscape ? '16%' : '13%', right: sideGap },
      { bottom: lowSideBottom, right: sideGap },
    ];
    return positions[seatIndex % positions.length];
  }
  if (totalSeats === 7) {
    const pos7: React.CSSProperties[] = [
      { bottom: '8px', left: '50%', transform: 'translateX(-50%)' },
      { bottom: lowSideBottom, left: sideGap },
      { top: isCompactLandscape ? '18%' : '15%', left: sideGap },
      { top: topEdge, left: '33%', transform: 'translateX(-50%)' },
      { top: topEdge, left: '67%', transform: 'translateX(-50%)' },
      { top: isCompactLandscape ? '18%' : '15%', right: sideGap },
      { bottom: lowSideBottom, right: sideGap },
    ];
    return pos7[seatIndex % pos7.length];
  }
  if (totalSeats === 8) {
    const pos8: React.CSSProperties[] = [
      { bottom: '8px', left: '50%', transform: 'translateX(-50%)' },
      { bottom: lowSideBottom, left: sideGap },
      { top: isCompactLandscape ? '35%' : '39%', left: sideGap },
      { top: isCompactLandscape ? '9%' : '11%', left: sideGap },
      { top: topEdge, left: '34%', transform: 'translateX(-50%)' },
      { top: topEdge, left: '66%', transform: 'translateX(-50%)' },
      { top: isCompactLandscape ? '15%' : '16%', right: sideGap },
      { bottom: lowSideBottom, right: sideGap },
    ];
    return pos8[seatIndex % pos8.length];
  }
  const pos9: React.CSSProperties[] = [
    { bottom: '8px', left: '50%', transform: 'translateX(-50%)' },
    { bottom: lowSideBottom, left: sideGap },
    { top: isCompactLandscape ? '35%' : '39%', left: sideGap },
    { top: isCompactLandscape ? '9%' : '11%', left: sideGap },
    { top: topEdge, left: '33%', transform: 'translateX(-50%)' },
    { top: topEdge, left: '67%', transform: 'translateX(-50%)' },
    { top: isCompactLandscape ? '9%' : '11%', right: sideGap },
    { top: isCompactLandscape ? '35%' : '39%', right: sideGap },
    { bottom: lowSideBottom, right: sideGap },
  ];
  return pos9[seatIndex % pos9.length];
}

const NEON_HEX_MAP: Record<NeonColorPreset, number> = {
  crimson: 0xe11d48,
  cyber_cyan: 0x06b6d4,
  emerald: 0x10b981,
  gold: 0xf59e0b,
  violet: 0xa855f7,
  rainbow: 0xe11d48,
  off: 0x000000,
};

function drawFeltCanvas(
  ctx: CanvasRenderingContext2D,
  themeId: TableThemeId,
  variant: PokerGameVariant,
  logoImg?: HTMLImageElement | null
): void {
  const pal = FELT_PALETTES[themeId];
  const grad = ctx.createRadialGradient(512, 256, 40, 512, 256, 520);
  grad.addColorStop(0, pal.inner);
  grad.addColorStop(0.65, pal.mid);
  grad.addColorStop(1, pal.outer);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 512;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = pal.stroke;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(512, 256, 390, 175, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(512, 256, 378, 165, 0, 0, Math.PI * 2);
  ctx.stroke();

  if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.drawImage(logoImg, 512 - 34, 126, 68, 68);
    ctx.restore();
  }

  ctx.fillStyle = 'rgba(226, 189, 108, 0.38)';
  ctx.font = '700 22px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BUNKER POKER HUB', 512, 208);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.font = '600 12px Plus Jakarta Sans, sans-serif';
  ctx.fillText(`${VARIANT_LABELS[variant].toUpperCase()} · ARENA 3D POR PUNTOS`, 512, 226);

  const cardW = 54;
  const cardH = 78;
  const gap = 14;
  const totalW = 5 * cardW + 4 * gap;
  const startX = 512 - totalW / 2;
  ctx.strokeStyle = 'rgba(226, 189, 108, 0.24)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 5; i++) {
    const x = startX + i * (cardW + gap);
    const y = 244;
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, cardH, 6);
    ctx.stroke();
  }
}

function createFeltTexture(themeId: TableThemeId, variant: PokerGameVariant): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  drawFeltCanvas(ctx, themeId, variant, null);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  if (typeof Image !== 'undefined') {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      drawFeltCanvas(ctx, themeId, variant, img);
      tex.needsUpdate = true;
    };
    img.src = SASORI_LOGO_URL;
  }

  return tex;
}

function createCardFaceTexture(card: Card): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 360;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, 256, 360);

  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 352);

  const red = isRedSuit(card.suit);
  const color = red ? '#E11D48' : '#0F172A';
  const rank = formatRank(card.rank);
  const symbol = suitSymbol(card.suit);

  ctx.fillStyle = color;
  ctx.font = 'bold 48px JetBrains Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(rank, 22, 58);
  ctx.font = '42px sans-serif';
  ctx.fillText(symbol, 22, 102);

  ctx.font = '112px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(symbol, 128, 222);

  ctx.save();
  ctx.translate(256, 360);
  ctx.rotate(Math.PI);
  ctx.font = 'bold 48px JetBrains Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(rank, 22, 58);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCardBackTexture(backId: CardBackThemeId): THREE.CanvasTexture {
  const pal = CARD_BACK_PALETTES[backId];
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 360;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, 256, 360);

  ctx.strokeStyle = pal.border;
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, 228, 332);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 2;
  for (let i = -360; i < 360; i += 20) {
    ctx.beginPath();
    ctx.moveTo(i, 20);
    ctx.lineTo(i + 220, 340);
    ctx.stroke();
  }

  ctx.fillStyle = pal.accent;
  ctx.beginPath();
  ctx.moveTo(128, 145);
  ctx.lineTo(156, 180);
  ctx.lineTo(128, 215);
  ctx.lineTo(100, 180);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDealerButtonTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F3D68A';
  ctx.fillRect(0, 0, 128, 128);

  ctx.strokeStyle = '#111319';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(64, 64, 52, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 54px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('D', 64, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCasinoCarpetTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const baseGrad = ctx.createRadialGradient(256, 256, 30, 256, 256, 360);
  baseGrad.addColorStop(0, '#2a0814');
  baseGrad.addColorStop(1, '#16040b');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle woven fiber texture
  for (let i = 0; i < 4200; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }

  // Luxury geometric casino diamond & filigree lattice
  ctx.strokeStyle = 'rgba(226, 189, 108, 0.16)';
  ctx.lineWidth = 2;
  const step = 128;
  for (let x = 0; x <= 512; x += step) {
    for (let y = 0; y <= 512; y += step) {
      ctx.beginPath();
      ctx.moveTo(x, y - 48);
      ctx.lineTo(x + 48, y);
      ctx.lineTo(x, y + 48);
      ctx.lineTo(x - 48, y);
      ctx.closePath();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(225, 29, 72, 0.15)';
      ctx.beginPath();
      ctx.arc(x, y, 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(226, 189, 108, 0.16)';
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  return tex;
}

function createCasinoWallTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Rich mahogany base
  ctx.fillStyle = '#1b0d0c';
  ctx.fillRect(0, 0, 512, 512);

  // Upper crimson velvet damask panels
  ctx.fillStyle = '#2d0b16';
  ctx.fillRect(28, 36, 200, 310);
  ctx.fillRect(284, 36, 200, 310);

  // Brass pinstripe frames
  ctx.strokeStyle = 'rgba(226, 189, 108, 0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 36, 200, 310);
  ctx.strokeRect(284, 36, 200, 310);

  // Lower wainscoting panels
  ctx.fillStyle = '#130808';
  ctx.fillRect(20, 374, 216, 114);
  ctx.fillRect(276, 374, 216, 114);
  ctx.strokeStyle = 'rgba(226, 189, 108, 0.3)';
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 374, 216, 114);
  ctx.strokeRect(276, 374, 216, 114);

  // Dado rail trim
  ctx.fillStyle = '#c59b49';
  ctx.fillRect(0, 358, 512, 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(10, 1);
  return tex;
}

function createVipSignTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#12080d';
  ctx.fillRect(0, 0, 512, 128);

  ctx.strokeStyle = '#E2BD6C';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.fillStyle = '#F3D68A';
  ctx.font = '700 34px Outfit, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BUNKER POKER HUB · VIP', 256, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createChipMesh(colorHex: number, stripeHex: number): THREE.Group {
  const g = new THREE.Group();
  const bodyGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.04, 20);
  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.32, metalness: 0.2 });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.castShadow = true;
  g.add(body);

  const ringGeo = new THREE.CylinderGeometry(0.163, 0.163, 0.014, 20);
  const ringMat = new THREE.MeshStandardMaterial({ color: stripeHex, roughness: 0.35, metalness: 0.3 });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  g.add(ring);

  return g;
}

function createReferee3D(): {
  root: THREE.Group;
  headGroup: THREE.Group;
  rightArmGroup: THREE.Group;
  statusLight: THREE.Mesh;
} {
  const root = new THREE.Group();

  const suitMat = new THREE.MeshStandardMaterial({ color: 0x151822, roughness: 0.52, metalness: 0.18 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.6, metalness: 0.05 });
  const crimsonMat = new THREE.MeshStandardMaterial({
    color: 0xe11d48,
    roughness: 0.3,
    metalness: 0.45,
    emissive: 0x4c0519,
    emissiveIntensity: 0.35,
  });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xe2bd6c, roughness: 0.22, metalness: 0.88 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9b398, roughness: 0.62, metalness: 0.05 });
  const visorMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.85 });

  const podium = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.72, 0.65, 24),
    new THREE.MeshStandardMaterial({ color: 0x101218, roughness: 0.4, metalness: 0.5 })
  );
  podium.position.y = 0.32;
  podium.castShadow = true;
  root.add(podium);

  const podiumRim = new THREE.Mesh(new THREE.TorusGeometry(0.63, 0.028, 10, 32), brassMat);
  podiumRim.rotation.x = Math.PI / 2;
  podiumRim.position.y = 0.65;
  root.add(podiumRim);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.27, 0.76, 20), suitMat);
  torso.position.y = 1.02;
  torso.scale.set(1.15, 1, 0.72);
  torso.castShadow = true;
  root.add(torso);

  const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.36, 0.06), shirtMat);
  shirt.position.set(0, 1.18, 0.19);
  root.add(shirt);

  const tie = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.32, 6), crimsonMat);
  tie.rotation.x = Math.PI;
  tie.position.set(0, 1.14, 0.225);
  root.add(tie);

  [-0.36, 0.36].forEach((sx) => {
    const ep = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.18), brassMat);
    ep.position.set(sx, 1.38, 0);
    root.add(ep);
  });

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.56, 0);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 20), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.075, 0.14), visorMat);
  visor.position.set(0, 0.03, 0.14);
  headGroup.add(visor);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.1, 20), suitMat);
  cap.position.y = 0.14;
  headGroup.add(cap);

  const capBand = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.018, 8, 24), brassMat);
  capBand.rotation.x = Math.PI / 2;
  capBand.position.y = 0.1;
  headGroup.add(capBand);

  root.add(headGroup);

  const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.42, 6, 12), suitMat);
  leftArm.position.set(-0.42, 1.08, 0.12);
  leftArm.rotation.set(-0.45, 0, -0.2);
  root.add(leftArm);

  const rightArmGroup = new THREE.Group();
  rightArmGroup.position.set(0.42, 1.3, 0.02);

  const rightArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.42, 6, 12), suitMat);
  rightArm.position.set(0, -0.22, 0.12);
  rightArm.rotation.x = -0.5;
  rightArmGroup.add(rightArm);

  const tablet = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.025, 0.24), visorMat);
  tablet.position.set(-0.04, -0.4, 0.34);
  rightArmGroup.add(tablet);

  const statusLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.045, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0x10b981 })
  );
  statusLight.position.set(-0.04, -0.37, 0.34);
  rightArmGroup.add(statusLight);

  root.add(rightArmGroup);

  return { root, headGroup, rightArmGroup, statusLight };
}

export const PokerTable3D: React.FC<PokerTable3DProps> = ({
  tableName,
  variant,
  potStructure,
  smallBlind,
  bigBlind,
  pot,
  potSlices,
  phase,
  handNumber,
  communityCards,
  seats,
  dealerSeatIndex,
  activeSeatIndex,
  winnerIds,
  winningHandName,
  refereeRuling,
  turnSecondsLeft,
  onDealNewHand,
}) => {
  const {
    activeTable,
    gameState,
    preferences,
    updatePreferences,
    openTableSummaries,
    switchOpenTable,
    addQuickMultiTable,
    closeOpenTable,
    addPlayerToTable,
    performHumanAction,
    openSpinGoWheel,
    spinGoPending,
    respondAllInInsurance,
    triggerRabbitHunt,
    completeCardSqueeze,
    chatMessages,
    sendTableChat,
    copyRoomInvite,
    liveStreams,
    openLiveStreamHub,
    watchLiveStream,
    openFriendsModal,
    pushNotification,
    rebuyTableStack,
    leaveFriendlyMatch,
    currentUser,
  } = usePokerApp();

  const isFriendlyTable = Boolean(activeTable.isFriendly);
  const canStream = canBroadcastLiveStream(currentUser);
  const { isCompactLandscape } = useMobileLandscapeState();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const raiseTargetRef = useRef<number>(bigBlind * 2);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('orbital');
  const [webglLost, setWebglLost] = useState(false);
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [showChatDrawer, setShowChatDrawer] = useState(false);
  const [topDrawerTab, setTopDrawerTab] = useState<'feed' | 'last5' | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [inspectedHudSeatId, setInspectedHudSeatId] = useState<string | null>(null);

  const cameraPresetRef = useRef<CameraPreset>('orbital');
  cameraPresetRef.current = cameraPreset;

  const phaseRef = useRef<GamePhase>(phase);
  phaseRef.current = phase;

  const neonConfigRef = useRef<{ color: NeonColorPreset; intensity: number }>({
    color: preferences.neonColor ?? 'crimson',
    intensity: preferences.neonIntensity ?? 1.0,
  });
  neonConfigRef.current = {
    color: preferences.neonColor ?? 'crimson',
    intensity: preferences.neonIntensity ?? 1.0,
  };

  const pointerOffsetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const dealerPuckRef = useRef<THREE.Group | null>(null);
  const dealerTargetRef = useRef<{ x: number; z: number }>({ x: 0, z: 1.8 });
  const potChipsGroupRef = useRef<THREE.Group | null>(null);
  const potRingRef = useRef<THREE.Mesh | null>(null);
  const potDropHeightRef = useRef<number>(0);

  const communityCardMeshesRef = useRef<THREE.Mesh[]>([]);
  const communityCardTargetsRef = useRef<{ x: number; z: number; visible: boolean }[]>([]);
  const communityCardAnimRef = useRef<
    {
      active: boolean;
      elapsed: number;
      delay: number;
      startX: number;
      startY: number;
      startZ: number;
      targetX: number;
      targetZ: number;
      burstDone: boolean;
      trailAcc: number;
      cardId: string | null;
    }[]
  >([]);
  const seatCardMeshesRef = useRef<THREE.Mesh[][]>([]);
  const seatCardTargetsRef = useRef<
    { x: number; z: number; rotY: number; visible: boolean; isShowdownLift?: boolean }[][]
  >([]);

  const feltMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const cardBackMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const cardBackTexRef = useRef<THREE.CanvasTexture | null>(null);
  const activeHaloRef = useRef<THREE.Mesh | null>(null);
  const activeSeatTargetRef = useRef<{ x: number; z: number; visible: boolean }>({ x: 0, z: 0, visible: false });
  const spotTargetRef = useRef<THREE.Object3D | null>(null);

  const neonTubeMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const neonUnderRingMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const neonLightsRef = useRef<THREE.PointLight[]>([]);

  const refereeHeadRef = useRef<THREE.Group | null>(null);
  const refereeArmRef = useRef<THREE.Group | null>(null);
  const refereeLightRef = useRef<THREE.Mesh | null>(null);
  const refereeYawTargetRef = useRef<number>(0);
  const refereeGestureTimerRef = useRef<number>(0);

  const cardSparksRef = useRef<CardSparkSystem3D | null>(null);
  const chipSlidePoolRef = useRef<ChipSlidePool3D | null>(null);
  const playerAvatarPoolRef = useRef<PlayerAvatarPool | null>(null);

  const snapCamRenderRef = useRef<(() => HTMLCanvasElement | null) | null>(null);

  const [sparksBurst, setSparksBurst] = useState<{
    key: string | null;
    mode: 'pot_and_player' | 'player' | 'pot_to_winner' | 'community_deal';
    targets: PotWinnerTarget[];
  }>({ key: null, mode: 'pot_and_player', targets: [] });
  const lastBurstKeyRef = useRef<string | null>(null);
  const lastAwardedShowdownRef = useRef<string | null>(null);
  const prevCommunityCountRef = useRef<number>(communityCards.length);

  const [chipFlights, setChipFlights] = useState<ChipFlightEvent[]>([]);
  const [potAwards, setPotAwards] = useState<PotAwardEvent[]>([]);
  const prevBetsRef = useRef<Map<string, number>>(new Map());
  const prevFlightHandRef = useRef<number>(handNumber);

  const humanSeat = useMemo(() => seats.find((s) => s.isHuman), [seats]);
  const localHumanSeatIndex = useMemo(() => {
    const idx = seats.findIndex((s) => s.isHuman);
    return idx >= 0 ? idx : 0;
  }, [seats]);
  const realPlayersCount = useMemo(
    () => seats.filter((s) => s.isRealPlayer).length,
    [seats]
  );
  const humanHandEval = useMemo(() => {
    if (!humanSeat || humanSeat.folded || humanSeat.cards.length < 2) return null;
    return evaluateBestHand(humanSeat.cards, communityCards, variant);
  }, [humanSeat, communityCards, variant]);

  const isHumanTurn =
    humanSeat !== undefined &&
    activeSeatIndex === humanSeat.seatIndex &&
    phase !== 'waiting' &&
    phase !== 'showdown' &&
    !gameState.pendingInsuranceRunout &&
    !gameState.pendingSqueezeCard;

  // Configurable Keyboard Shortcuts: F (Fold), C (Check/Call), R (Raise), S (Spin Wheel)
  useEffect(() => {
    if (preferences.hotkeysEnabled === false) return;

    const hotkeys = preferences.hotkeys ?? {
      fold: 'F',
      call: 'C',
      raise: 'R',
      spin: 'S',
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (
        showCustomModal ||
        Boolean(spinGoPending) ||
        Boolean(gameState.pendingSqueezeCard) ||
        Boolean(gameState.pendingInsuranceRunout)
      ) {
        return;
      }

      const activeEl = document.activeElement as HTMLElement | null;
      const tag = activeEl?.tagName?.toUpperCase();
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        activeEl?.isContentEditable
      ) {
        return;
      }

      const pressed = e.key.toUpperCase();
      if (pressed === hotkeys.spin.toUpperCase()) {
        e.preventDefault();
        openSpinGoWheel();
        return;
      }

      if (!isHumanTurn || !humanSeat) return;

      if (pressed === hotkeys.fold.toUpperCase()) {
        e.preventDefault();
        performHumanAction('fold');
        return;
      }

      const toCall = Math.max(0, gameState.highestBet - humanSeat.currentBet);
      if (pressed === hotkeys.call.toUpperCase()) {
        e.preventDefault();
        performHumanAction(toCall === 0 ? 'check' : 'call');
        return;
      }

      if (pressed === hotkeys.raise.toUpperCase()) {
        const rawStackCap = humanSeat.currentBet + humanSeat.points;
        const isPotLimit = activeTable.potStructure === 'Pot-Limit';
        const potLimitCap = isPotLimit ? gameState.highestBet + pot + toCall : rawStackCap;
        const maxBetTotal = Math.min(rawStackCap, potLimitCap);
        const minRaiseTotal = Math.min(
          maxBetTotal,
          gameState.highestBet + Math.max(gameState.minRaiseDelta, gameState.effectiveBigBlind)
        );
        const canRaise = humanSeat.points > toCall && maxBetTotal >= minRaiseTotal;
        if (!canRaise) return;
        e.preventDefault();
        const clampedTarget = Math.min(
          maxBetTotal,
          Math.max(minRaiseTotal, raiseTargetRef.current || minRaiseTotal)
        );
        performHumanAction(clampedTarget >= rawStackCap ? 'allin' : 'raise', clampedTarget);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    preferences.hotkeysEnabled,
    preferences.hotkeys,
    showCustomModal,
    spinGoPending,
    gameState.pendingSqueezeCard,
    gameState.pendingInsuranceRunout,
    gameState.highestBet,
    gameState.minRaiseDelta,
    gameState.effectiveBigBlind,
    activeTable.potStructure,
    pot,
    isHumanTurn,
    humanSeat,
    openSpinGoWheel,
    performHumanAction,
  ]);

  const turnMaxSeconds =
    preferences.speed === 'slow'
      ? 45
      : preferences.speed === 'turbo'
        ? 25
        : preferences.speed === 'instant'
          ? 18
          : 35;

  const needsRebuy =
    Boolean(humanSeat) &&
    (humanSeat?.points ?? 0) < bigBlind * 5 &&
    (phase === 'waiting' || phase === 'showdown');

  // Spawn Framer Motion + 3D WebGL parabolic chip slides whenever any seat commits chips
  useEffect(() => {
    if (prevFlightHandRef.current !== handNumber) {
      prevFlightHandRef.current = handNumber;
      prevBetsRef.current.clear();
      if (handNumber > 0) {
        triggerHaptic('card_deal', preferences.hapticsEnabled);
      }
    }

    const newFlights: ChipFlightEvent[] = [];
    const totalLen = Math.max(1, seats.length);
    for (const s of seats) {
      const prevBet = prevBetsRef.current.get(s.id) ?? 0;
      if (s.totalBetInHand > prevBet) {
        const delta = s.totalBetInHand - prevBet;
        const visualIdx = (s.seatIndex - localHumanSeatIndex + totalLen) % totalLen;
        newFlights.push({
          id: `flight-${handNumber}-${s.id}-${s.totalBetInHand}-${Date.now()}`,
          seatIndex: visualIdx,
          totalSeats: seats.length,
          amount: delta,
          isAllIn: s.allIn,
        });

        const [wx, wz] = getSeatWorldCoords(visualIdx, totalLen);
        const chipCount = s.allIn ? 6 : delta >= 500 ? 5 : delta >= 150 ? 4 : 3;
        chipSlidePoolRef.current?.launchSlide(wx * 0.68, wz * 0.68, 0, -0.55, chipCount, false);
      }
      prevBetsRef.current.set(s.id, s.totalBetInHand);
    }

    if (newFlights.length > 0) {
      triggerHaptic('chip_slide', preferences.hapticsEnabled);
      setChipFlights((cur) => [...cur.slice(-8), ...newFlights]);
      const timer = window.setTimeout(() => {
        const ids = new Set(newFlights.map((f) => f.id));
        setChipFlights((cur) => cur.filter((item) => !ids.has(item.id)));
      }, 950);
      return () => window.clearTimeout(timer);
    }
  }, [seats, handNumber, localHumanSeatIndex, preferences.hapticsEnabled]);

  useEffect(() => {
    if (!humanSeat || phase === 'waiting' || handNumber === 0) {
      return;
    }

    if (phase === 'showdown' && winnerIds.length > 0) {
      const showdownKey = `showdown-${handNumber}-${winnerIds.join(',')}-${pot}`;
      const winningSeats = seats.filter((s) => winnerIds.includes(s.id));
      const totalLen = Math.max(1, seats.length);
      const targets: PotWinnerTarget[] = winningSeats.map((ws) => {
        const visualIdx = (ws.seatIndex - localHumanSeatIndex + totalLen) % totalLen;
        const [ax, ay] = getSeatAnchorPct(visualIdx, seats.length);
        return { xRatio: ax / 100, yRatio: ay / 100 };
      });

      if (lastAwardedShowdownRef.current !== showdownKey && pot > 0 && winningSeats.length > 0) {
        lastAwardedShowdownRef.current = showdownKey;
        const perWinnerAmount = Math.max(1, Math.round(pot / winningSeats.length));
        const awards: PotAwardEvent[] = winningSeats.map((ws, idx) => {
          const visualIdx = (ws.seatIndex - localHumanSeatIndex + totalLen) % totalLen;
          const [wx, wz] = getSeatWorldCoords(visualIdx, totalLen);
          chipSlidePoolRef.current?.launchSlide(0, -0.55, wx * 0.68, wz * 0.68, 7, true);
          return {
            id: `award-${handNumber}-${ws.id}-${idx}-${Date.now()}`,
            winnerSeatIndex: visualIdx,
            totalSeats: seats.length,
            amount: perWinnerAmount,
          };
        });
        triggerHaptic('pot_win', preferences.hapticsEnabled);
        setPotAwards(awards);
        const clearTimer = window.setTimeout(() => {
          const ids = new Set(awards.map((a) => a.id));
          setPotAwards((cur) => cur.filter((a) => !ids.has(a.id)));
        }, 1350);

        const humanWon = winnerIds.includes(humanSeat.id);
        lastBurstKeyRef.current = showdownKey;
        setSparksBurst({
          key: showdownKey,
          mode: humanWon ? 'pot_and_player' : 'pot_to_winner',
          targets,
        });

        return () => window.clearTimeout(clearTimer);
      }
      return;
    }

    if (!humanSeat.folded && humanHandEval && humanHandEval.category >= 4) {
      const premiumKey = `premium-${handNumber}-${humanHandEval.category}`;
      if (lastBurstKeyRef.current !== premiumKey) {
        lastBurstKeyRef.current = premiumKey;
        setSparksBurst({ key: premiumKey, mode: 'player', targets: [] });
      }
    }
  }, [phase, handNumber, winnerIds, humanSeat, humanHandEval, pot, seats, localHumanSeatIndex]);

  const SHOE_POS = { x: 1.95, y: 0.42, z: -1.62 };

  useEffect(() => {
    const totalLen = Math.max(1, seats.length);
    const visualDealer = (dealerSeatIndex - localHumanSeatIndex + totalLen) % totalLen;
    const [sx, sz] = getSeatWorldCoords(visualDealer, seats.length);
    dealerTargetRef.current = { x: sx * 0.62, z: sz * 0.62 };
  }, [dealerSeatIndex, seats.length, localHumanSeatIndex]);

  useEffect(() => {
    if (activeSeatIndex === null || phase === 'waiting' || phase === 'showdown') {
      activeSeatTargetRef.current = { x: 0, z: 0, visible: false };
      refereeYawTargetRef.current = 0;
      if (phase === 'showdown') {
        refereeGestureTimerRef.current = 1.8;
      }
      return;
    }
    const totalLen = Math.max(1, seats.length);
    const visualActive = (activeSeatIndex - localHumanSeatIndex + totalLen) % totalLen;
    const [sx, sz] = getSeatWorldCoords(visualActive, seats.length);
    activeSeatTargetRef.current = { x: sx * 0.85, z: sz * 0.85, visible: true };
    refereeYawTargetRef.current = Math.atan2(sx - 2.55, sz + 4.25) * 0.48;
  }, [activeSeatIndex, seats.length, phase, localHumanSeatIndex]);

  useEffect(() => {
    if (potSlices.length > 1) {
      refereeGestureTimerRef.current = 1.5;
    }
  }, [potSlices.length]);

  // Dynamically swap Felt Theme & Variant Logo in Three.js without recreating scene
  useEffect(() => {
    const feltMat = feltMatRef.current;
    if (!feltMat) return;
    const oldMap = feltMat.map;
    const nextTex = createFeltTexture(preferences.tableTheme, variant);
    feltMat.map = nextTex;
    feltMat.needsUpdate = true;
    oldMap?.dispose();
  }, [preferences.tableTheme, variant]);

  // Dynamically swap 3D Card Back Theme
  useEffect(() => {
    const backMat = cardBackMatRef.current;
    if (!backMat) return;
    const oldTex = backMat.map;
    const nextTex = createCardBackTexture(preferences.cardBack);
    cardBackTexRef.current = nextTex;
    backMat.map = nextTex;
    backMat.needsUpdate = true;
    oldTex?.dispose();
  }, [preferences.cardBack]);

  // Trigger 3D chip drop animation when pot increases
  useEffect(() => {
    const group = potChipsGroupRef.current;
    if (!group) return;

    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }

    if (pot <= 0) return;

    potDropHeightRef.current = 0.75;
    const totalChips = Math.min(30, Math.max(3, Math.ceil(pot / Math.max(25, bigBlind))));
    const palette: [number, number][] = [
      [0xe11d48, 0xf8fafc],
      [0x18181b, 0xe2bd6c],
      [0xd97706, 0xfef3c7],
      [0x059669, 0xd1fae5],
    ];

    const stacksCount = Math.min(5, Math.ceil(totalChips / 6));
    for (let s = 0; s < stacksCount; s++) {
      const stackAngle = (s / stacksCount) * Math.PI * 2;
      const radius = stacksCount === 1 ? 0 : 0.36;
      const sx = Math.cos(stackAngle) * radius;
      const sz = Math.sin(stackAngle) * radius - 0.55;
      const chipsInStack = Math.min(
        8,
        Math.max(1, Math.floor(totalChips / stacksCount) + (s === 0 ? totalChips % stacksCount : 0))
      );
      const [cMain, cStripe] = palette[s % palette.length];

      for (let c = 0; c < chipsInStack; c++) {
        const chip = createChipMesh(cMain, cStripe);
        chip.position.set(
          sx + (Math.random() - 0.5) * 0.015,
          0.25 + c * 0.042,
          sz + (Math.random() - 0.5) * 0.015
        );
        group.add(chip);
      }
    }
  }, [pot, bigBlind]);

  // Update 3D Community Cards with smooth parabolic dealing, 3D flip & particle bursts
  useEffect(() => {
    const meshes = communityCardMeshesRef.current;
    if (meshes.length === 0) return;

    const prevCount = prevCommunityCountRef.current;
    if (communityCards.length > prevCount) {
      triggerHaptic('card_flip', preferences.hapticsEnabled);
      setSparksBurst({
        key: `community-deal-${handNumber}-${communityCards.length}`,
        mode: 'community_deal',
        targets: [],
      });
    }
    prevCommunityCountRef.current = communityCards.length;

    meshes.forEach((mesh, idx) => {
      const card = communityCards[idx];
      const anim = communityCardAnimRef.current[idx];
      if (!card) {
        mesh.visible = false;
        mesh.position.set(SHOE_POS.x, SHOE_POS.y, SHOE_POS.z);
        mesh.rotation.set(0, 0, Math.PI);
        if (communityCardTargetsRef.current[idx]) {
          communityCardTargetsRef.current[idx].visible = false;
        }
        if (anim) {
          anim.active = false;
          anim.cardId = null;
        }
        return;
      }

      const targetX = -1.32 + idx * 0.66;
      const targetZ = 0.16;
      const isNewDeal = !mesh.visible || anim?.cardId !== card.id;
      mesh.visible = true;

      const faceTex = createCardFaceTexture(card);
      const materials = mesh.material as THREE.MeshStandardMaterial[];
      if (materials[2]) {
        if (materials[2].map && materials[2].map !== cardBackTexRef.current) {
          materials[2].map.dispose();
        }
        materials[2].map = faceTex;
        materials[2].needsUpdate = true;
      }

      if (isNewDeal) {
        mesh.position.set(SHOE_POS.x, SHOE_POS.y + 0.18 + idx * 0.03, SHOE_POS.z);
        mesh.rotation.set(0, 0.45, Math.PI);
        communityCardAnimRef.current[idx] = {
          active: true,
          elapsed: 0,
          delay: idx < 3 ? idx * 0.14 : 0,
          startX: SHOE_POS.x,
          startY: SHOE_POS.y + 0.18 + idx * 0.03,
          startZ: SHOE_POS.z,
          targetX,
          targetZ,
          burstDone: false,
          trailAcc: 0,
          cardId: card.id,
        };
      }

      communityCardTargetsRef.current[idx] = {
        x: targetX,
        z: targetZ,
        visible: true,
      };
    });
  }, [communityCards, handNumber]);

  // Synchronize 3D Seated Player Avatars (2 to 9 players) using relative visual seat order
  useEffect(() => {
    const pool = playerAvatarPoolRef.current;
    if (!pool) return;
    const totalLen = Math.max(1, seats.length);

    pool.rigs.forEach((rig, idx) => {
      const seat = seats[idx];
      if (!seat) {
        rig.root.visible = false;
        return;
      }

      const visualSeatIdx = (seat.seatIndex - localHumanSeatIndex + totalLen) % totalLen;
      const angle = Math.PI / 2 + (visualSeatIdx / seats.length) * Math.PI * 2;
      const px = Math.cos(angle) * 5.48;
      const pz = seat.isHuman ? 3.22 : Math.sin(angle) * 3.16;
      const rotY = Math.atan2(-px, -pz);

      applyAvatarCustomization(rig, seat.seatIndex, seat.avatarColor, preferences.avatarCustomization);

      if (!rig.root.visible) {
        rig.root.visible = true;
        rig.root.position.set(px, -1.35, pz);
        rig.root.rotation.y = rotY;
        rig.root.scale.setScalar(rig.targetScale);
      }

      rig.targetX = px;
      rig.targetZ = pz;
      rig.targetRotY = rotY;
      rig.isHuman = seat.isHuman;
      rig.isTurn = activeSeatIndex === seat.seatIndex && phase !== 'waiting' && phase !== 'showdown';
      rig.isWinner = winnerIds.includes(seat.id) && phase === 'showdown';
      rig.isFolded = seat.folded;
      rig.isEliminated = seat.isEliminated;

      rig.chairBackMesh.scale.y = seat.isHuman ? 0.56 : 1;
      rig.upperBodyGroup.visible = !seat.isEliminated;
    });
  }, [seats, activeSeatIndex, winnerIds, phase, preferences.avatarCustomization, localHumanSeatIndex]);

  // Deal miniature 3D hole-card meshes to each seat whenever a new hand begins
  useEffect(() => {
    const seatMeshes = seatCardMeshesRef.current;
    if (seatMeshes.length === 0) return;
    const totalLen = Math.max(1, seats.length);

    for (let sIdx = 0; sIdx < seatMeshes.length; sIdx++) {
      const seat = seats[sIdx];
      const pair = seatMeshes[sIdx];
      const targets = seatCardTargetsRef.current[sIdx];
      if (!seat || seat.cards.length === 0 || seat.folded || phase === 'waiting') {
        pair.forEach((m, cIdx) => {
          m.visible = false;
          m.position.set(SHOE_POS.x, SHOE_POS.y, SHOE_POS.z);
          if (targets[cIdx]) targets[cIdx].visible = false;
        });
        continue;
      }

      const visualSeatIdx = (seat.seatIndex - localHumanSeatIndex + totalLen) % totalLen;
      const [wx, wz] = getSeatWorldCoords(visualSeatIdx, seats.length);
      const baseAngle = Math.atan2(-wx, -wz);
      const cardOffsetX = Math.cos(baseAngle) * 0.16;
      const cardOffsetZ = -Math.sin(baseAngle) * 0.16;

      pair.forEach((m, cIdx) => {
        const wasHidden = !m.visible;
        m.visible = true;
        if (wasHidden) {
          m.position.set(SHOE_POS.x, SHOE_POS.y + 0.12, SHOE_POS.z);
        }
        const spread = cIdx === 0 ? -1 : 1;
        const isWinnerShow = phase === 'showdown' && winnerIds.includes(seat.id);
        targets[cIdx] = {
          x: wx * 0.72 + cardOffsetX * spread,
          z: wz * 0.72 + cardOffsetZ * spread,
          rotY: baseAngle + spread * 0.12,
          visible: true,
          isShowdownLift: isWinnerShow || (phase === 'showdown' && !seat.folded),
        };
      });
    }
  }, [handNumber, seats, phase, winnerIds, localHumanSeatIndex]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 540;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x14080e);
    scene.fog = new THREE.FogExp2(0x14080e, 0.02);

    const initialPreset = CAMERA_PRESETS[cameraPresetRef.current];
    const camera = new THREE.PerspectiveCamera(initialPreset.fov, width / height, 0.1, 100);
    camera.position.set(...initialPreset.pos);
    camera.lookAt(...initialPreset.look);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(width, height);

    container.appendChild(renderer.domElement);

    snapCamRenderRef.current = () => {
      renderer.render(scene, camera);
      return renderer.domElement;
    };

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const handleContextRestored = () => setWebglLost(false);
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const hemiLight = new THREE.HemisphereLight(0xffdfb8, 0x16070d, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1e6, 2.0);
    keyLight.position.set(3.5, 9.5, 4.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -6;
    keyLight.shadow.camera.right = 6;
    keyLight.shadow.camera.top = 5;
    keyLight.shadow.camera.bottom = -5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const spotTarget = new THREE.Object3D();
    spotTarget.position.set(0, 0.24, 0);
    scene.add(spotTarget);
    spotTargetRef.current = spotTarget;

    const casinoSpot = new THREE.SpotLight(0xffe7b3, 18, 18, Math.PI / 4.2, 0.55, 1.5);
    casinoSpot.position.set(0, 7.2, 0.6);
    casinoSpot.target = spotTarget;
    scene.add(casinoSpot);

    const rimLight = new THREE.DirectionalLight(0xe11d48, 1.05);
    rimLight.position.set(-5, 4.5, -6);
    scene.add(rimLight);

    // 3D VIP Casino Lounge Environment (Carpet, Mahogany Walls, Fluted Columns, Back Bar, Velvet Ropes & Chandelier)
    const casinoGeos: THREE.BufferGeometry[] = [];
    const casinoMats: THREE.Material[] = [];
    const casinoTexs: THREE.Texture[] = [];

    const carpetTex = createCasinoCarpetTexture();
    carpetTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    casinoTexs.push(carpetTex);

    const floorGeo = new THREE.PlaneGeometry(52, 52);
    const floorMat = new THREE.MeshStandardMaterial({
      map: carpetTex,
      roughness: 0.9,
      metalness: 0.04,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.35;
    floor.receiveShadow = true;
    scene.add(floor);

    const casinoGroup = new THREE.Group();
    scene.add(casinoGroup);

    const wallTex = createCasinoWallTexture();
    wallTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    casinoTexs.push(wallTex);

    const loungeWallGeo = new THREE.CylinderGeometry(15.2, 15.2, 9.5, 36, 1, true);
    const loungeWallMat = new THREE.MeshStandardMaterial({
      map: wallTex,
      roughness: 0.72,
      metalness: 0.1,
      side: THREE.BackSide,
    });
    casinoGeos.push(loungeWallGeo);
    casinoMats.push(loungeWallMat);
    const loungeWall = new THREE.Mesh(loungeWallGeo, loungeWallMat);
    loungeWall.position.y = 3.4;
    casinoGroup.add(loungeWall);

    const corniceGeo = new THREE.TorusGeometry(15.0, 0.1, 8, 48);
    corniceGeo.rotateX(Math.PI / 2);
    const casinoBrassMat = new THREE.MeshStandardMaterial({
      color: 0xe2bd6c,
      roughness: 0.24,
      metalness: 0.86,
    });
    const mahoganyMat = new THREE.MeshStandardMaterial({
      color: 0x261110,
      roughness: 0.42,
      metalness: 0.14,
    });
    const sconceGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffd27d,
      emissive: 0xffb347,
      emissiveIntensity: 1.65,
      roughness: 0.2,
    });
    const velvetRopeMat = new THREE.MeshStandardMaterial({
      color: 0x9f1239,
      roughness: 0.65,
      metalness: 0.08,
    });
    casinoGeos.push(corniceGeo);
    casinoMats.push(casinoBrassMat, mahoganyMat, sconceGlowMat, velvetRopeMat);

    const upperCornice = new THREE.Mesh(corniceGeo, casinoBrassMat);
    upperCornice.position.y = 5.4;
    casinoGroup.add(upperCornice);

    // 8 Architectural Casino Columns + Art-Deco Glowing Sconces
    const colGeo = new THREE.CylinderGeometry(0.42, 0.48, 8.8, 16);
    const colBaseGeo = new THREE.CylinderGeometry(0.58, 0.64, 0.5, 16);
    const sconceGeo = new THREE.CylinderGeometry(0.14, 0.09, 0.42, 12);
    casinoGeos.push(colGeo, colBaseGeo, sconceGeo);

    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const cx = Math.cos(ang) * 14.2;
      const cz = Math.sin(ang) * 14.2;
      const colMesh = new THREE.Mesh(colGeo, mahoganyMat);
      colMesh.position.set(cx, 3.05, cz);
      casinoGroup.add(colMesh);

      const baseMesh = new THREE.Mesh(colBaseGeo, casinoBrassMat);
      baseMesh.position.set(cx, -1.1, cz);
      casinoGroup.add(baseMesh);

      const sconce = new THREE.Mesh(sconceGeo, sconceGlowMat);
      sconce.position.set(Math.cos(ang) * 13.65, 2.25, Math.sin(ang) * 13.65);
      casinoGroup.add(sconce);
    }

    // Back-Bar Alcove & Illuminated VIP Lounge Sign behind Referee
    const backBarGroup = new THREE.Group();
    backBarGroup.position.set(0, -1.35, -12.4);
    casinoGroup.add(backBarGroup);

    const barCounterGeo = new THREE.BoxGeometry(7.2, 1.35, 1.15);
    const barCounter = new THREE.Mesh(barCounterGeo, mahoganyMat);
    barCounter.position.set(0, 0.68, 0.45);
    backBarGroup.add(barCounter);

    const barTopGeo = new THREE.BoxGeometry(7.4, 0.09, 1.28);
    const barTopMat = new THREE.MeshStandardMaterial({
      color: 0x1e2028,
      roughness: 0.16,
      metalness: 0.35,
    });
    const barTop = new THREE.Mesh(barTopGeo, barTopMat);
    barTop.position.set(0, 1.38, 0.45);
    backBarGroup.add(barTop);

    const barBackPanelGeo = new THREE.BoxGeometry(6.8, 3.8, 0.25);
    const barBackPanel = new THREE.Mesh(barBackPanelGeo, mahoganyMat);
    barBackPanel.position.set(0, 2.2, -0.55);
    backBarGroup.add(barBackPanel);

    const shelfGlowGeo = new THREE.BoxGeometry(5.6, 0.06, 0.35);
    const shelfGlow1 = new THREE.Mesh(shelfGlowGeo, sconceGlowMat);
    shelfGlow1.position.set(0, 2.05, -0.25);
    backBarGroup.add(shelfGlow1);
    const shelfGlow2 = new THREE.Mesh(shelfGlowGeo, sconceGlowMat);
    shelfGlow2.position.set(0, 2.85, -0.25);
    backBarGroup.add(shelfGlow2);

    const bottleGeo = new THREE.CylinderGeometry(0.08, 0.11, 0.42, 10);
    const bottleGlassMat = new THREE.MeshStandardMaterial({
      color: 0x059669,
      roughness: 0.15,
      metalness: 0.3,
      emissive: 0x064e3b,
      emissiveIntensity: 0.5,
    });
    casinoGeos.push(barCounterGeo, barTopGeo, barBackPanelGeo, shelfGlowGeo, bottleGeo);
    casinoMats.push(barTopMat, bottleGlassMat);

    for (let b = -6; b <= 6; b++) {
      if (b === 0) continue;
      const bottle = new THREE.Mesh(bottleGeo, b % 2 === 0 ? casinoBrassMat : bottleGlassMat);
      bottle.position.set(b * 0.4, 2.3, -0.24);
      backBarGroup.add(bottle);
    }

    const vipSignTex = createVipSignTexture();
    casinoTexs.push(vipSignTex);
    const vipSignGeo = new THREE.PlaneGeometry(4.6, 1.15);
    const vipSignMat = new THREE.MeshBasicMaterial({ map: vipSignTex });
    casinoGeos.push(vipSignGeo);
    casinoMats.push(vipSignMat);
    const vipSignMesh = new THREE.Mesh(vipSignGeo, vipSignMat);
    vipSignMesh.position.set(0, 3.65, -0.38);
    backBarGroup.add(vipSignMesh);

    const barWarmLight = new THREE.PointLight(0xffb454, 4.5, 16, 1.6);
    barWarmLight.position.set(0, 3.2, -9.8);
    casinoGroup.add(barWarmLight);

    // VIP Velvet Rope Stanchions behind and flanking the poker table (never obstructing camera view)
    const stanchionAngles = [Math.PI * 0.92, Math.PI * 1.15, Math.PI * 1.38, Math.PI * 1.62, Math.PI * 1.85, Math.PI * 2.08];
    const postGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.05, 12);
    const postBaseGeo = new THREE.CylinderGeometry(0.18, 0.2, 0.07, 16);
    const postTopGeo = new THREE.SphereGeometry(0.085, 12, 12);
    casinoGeos.push(postGeo, postBaseGeo, postTopGeo);

    const postCoords = stanchionAngles.map((a) => [Math.cos(a) * 8.1, Math.sin(a) * 5.6] as [number, number]);
    postCoords.forEach(([px, pz]) => {
      const post = new THREE.Mesh(postGeo, casinoBrassMat);
      post.position.set(px, -0.82, pz);
      casinoGroup.add(post);

      const pBase = new THREE.Mesh(postBaseGeo, casinoBrassMat);
      pBase.position.set(px, -1.31, pz);
      casinoGroup.add(pBase);

      const pTop = new THREE.Mesh(postTopGeo, casinoBrassMat);
      pTop.position.set(px, -0.26, pz);
      casinoGroup.add(pTop);
    });

    for (let i = 0; i < postCoords.length - 1; i++) {
      const [x1, z1] = postCoords[i];
      const [x2, z2] = postCoords[i + 1];
      const ropeCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x1, -0.4, z1),
        new THREE.Vector3((x1 + x2) * 0.5, -0.62, (z1 + z2) * 0.5),
        new THREE.Vector3(x2, -0.4, z2),
      ]);
      const ropeGeo = new THREE.TubeGeometry(ropeCurve, 12, 0.032, 8, false);
      casinoGeos.push(ropeGeo);
      const rope = new THREE.Mesh(ropeGeo, velvetRopeMat);
      casinoGroup.add(rope);
    }

    // Overhead Chandelier Accent Ring
    const chandelierGeo = new THREE.TorusGeometry(2.8, 0.06, 10, 40);
    chandelierGeo.rotateX(Math.PI / 2);
    casinoGeos.push(chandelierGeo);
    const chandelier = new THREE.Mesh(chandelierGeo, sconceGlowMat);
    chandelier.position.set(0, 6.4, -0.4);
    casinoGroup.add(chandelier);

    const tableGroup = new THREE.Group();
    scene.add(tableGroup);

    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x13161f,
      roughness: 0.35,
      metalness: 0.75,
    });
    const pedestalGeo = new THREE.CylinderGeometry(1.5, 2.1, 1.4, 32);
    const pedestal = new THREE.Mesh(pedestalGeo, baseMat);
    pedestal.position.y = -0.68;
    pedestal.scale.set(1.6, 1, 0.85);
    pedestal.castShadow = true;
    tableGroup.add(pedestal);

    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xe2bd6c,
      roughness: 0.22,
      metalness: 0.88,
    });
    const plinthGeo = new THREE.TorusGeometry(2.05, 0.045, 12, 48);
    const plinth = new THREE.Mesh(plinthGeo, brassMat);
    plinth.rotation.x = Math.PI / 2;
    plinth.position.y = -1.32;
    plinth.scale.set(1.6, 0.85, 1);
    tableGroup.add(plinth);

    const outerShape = new THREE.Shape();
    outerShape.absellipse(0, 0, 5.2, 2.95, 0, Math.PI * 2, false, 0);
    const innerHole = new THREE.Path();
    innerHole.absellipse(0, 0, 4.45, 2.25, 0, Math.PI * 2, true, 0);
    outerShape.holes.push(innerHole);

    const railGeo = new THREE.ExtrudeGeometry(outerShape, {
      depth: 0.28,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.09,
      bevelSegments: 4,
      curveSegments: 48,
    });
    railGeo.rotateX(Math.PI / 2);

    const railMat = new THREE.MeshStandardMaterial({
      color: 0x1c1412,
      roughness: 0.28,
      metalness: 0.22,
    });
    const railMesh = new THREE.Mesh(railGeo, railMat);
    railMesh.position.y = 0.34;
    railMesh.castShadow = true;
    railMesh.receiveShadow = true;
    tableGroup.add(railMesh);

    const armrestShape = new THREE.Shape();
    armrestShape.absellipse(0, 0, 5.08, 2.84, 0, Math.PI * 2, false, 0);
    const armrestHole = new THREE.Path();
    armrestHole.absellipse(0, 0, 4.55, 2.34, 0, Math.PI * 2, true, 0);
    armrestShape.holes.push(armrestHole);

    const armrestGeo = new THREE.ExtrudeGeometry(armrestShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.09,
      bevelSize: 0.08,
      bevelSegments: 4,
      curveSegments: 48,
    });
    armrestGeo.rotateX(Math.PI / 2);

    const leatherMat = new THREE.MeshStandardMaterial({
      color: 0x101218,
      roughness: 0.56,
      metalness: 0.08,
    });
    const armrestMesh = new THREE.Mesh(armrestGeo, leatherMat);
    armrestMesh.position.y = 0.44;
    armrestMesh.castShadow = true;
    tableGroup.add(armrestMesh);

    const trimGeo = new THREE.TorusGeometry(1, 0.026, 10, 64);
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xe2bd6c,
      roughness: 0.25,
      metalness: 0.8,
      emissive: 0x5c4312,
      emissiveIntensity: 0.25,
    });
    const trimMesh = new THREE.Mesh(trimGeo, trimMat);
    trimMesh.rotation.x = Math.PI / 2;
    trimMesh.scale.set(4.48, 2.28, 1);
    trimMesh.position.y = 0.25;
    tableGroup.add(trimMesh);

    // Adjustable RGB Neon Perimeter LED Strip & Ambient Underglow
    const neonPoints: THREE.Vector3[] = [];
    const neonSteps = 64;
    for (let i = 0; i < neonSteps; i++) {
      const a = (i / neonSteps) * Math.PI * 2;
      neonPoints.push(new THREE.Vector3(Math.cos(a) * 5.14, 0.14, Math.sin(a) * 2.89));
    }
    const neonCurve = new THREE.CatmullRomCurve3(neonPoints, true);
    const neonTubeGeo = new THREE.TubeGeometry(neonCurve, 96, 0.042, 10, true);
    const initNeonHex = NEON_HEX_MAP[neonConfigRef.current.color];
    const neonTubeMat = new THREE.MeshStandardMaterial({
      color: initNeonHex,
      emissive: initNeonHex,
      emissiveIntensity: neonConfigRef.current.color === 'off' ? 0 : 2.2 * neonConfigRef.current.intensity,
      roughness: 0.15,
      metalness: 0.2,
    });
    neonTubeMatRef.current = neonTubeMat;
    const neonTubeMesh = new THREE.Mesh(neonTubeGeo, neonTubeMat);
    tableGroup.add(neonTubeMesh);

    const neonUnderRingGeo = new THREE.RingGeometry(0.95, 1.07, 64);
    neonUnderRingGeo.rotateX(-Math.PI / 2);
    const neonUnderRingMat = new THREE.MeshBasicMaterial({
      color: initNeonHex,
      transparent: true,
      opacity: neonConfigRef.current.color === 'off' ? 0 : 0.22 * neonConfigRef.current.intensity,
      depthWrite: false,
    });
    neonUnderRingMatRef.current = neonUnderRingMat;
    const neonUnderRingMesh = new THREE.Mesh(neonUnderRingGeo, neonUnderRingMat);
    neonUnderRingMesh.scale.set(5.2, 1, 2.95);
    neonUnderRingMesh.position.y = -1.33;
    tableGroup.add(neonUnderRingMesh);

    const neonLightOffsets: [number, number, number][] = [
      [-4.6, 0.05, 0],
      [4.6, 0.05, 0],
      [0, 0.05, 2.8],
    ];
    const neonLights: THREE.PointLight[] = neonLightOffsets.map(([lx, ly, lz]) => {
      const pl = new THREE.PointLight(initNeonHex, 2.8 * neonConfigRef.current.intensity, 10, 1.8);
      pl.position.set(lx, ly, lz);
      tableGroup.add(pl);
      return pl;
    });
    neonLightsRef.current = neonLights;

    const feltShape = new THREE.Shape();
    feltShape.absellipse(0, 0, 4.55, 2.35, 0, Math.PI * 2, false, 0);
    const feltGeo = new THREE.ShapeGeometry(feltShape, 64);
    feltGeo.rotateX(-Math.PI / 2);

    const posAttr = feltGeo.attributes.position;
    const uvs = new Float32Array(posAttr.count * 2);
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      uvs[i * 2] = (x + 4.55) / 9.1;
      uvs[i * 2 + 1] = 1 - (z + 2.35) / 4.7;
    }
    feltGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));

    const feltTex = createFeltTexture(preferences.tableTheme, variant);
    feltTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const feltMat = new THREE.MeshStandardMaterial({
      map: feltTex,
      roughness: 0.9,
      metalness: 0.02,
    });
    feltMatRef.current = feltMat;
    const feltMesh = new THREE.Mesh(feltGeo, feltMat);
    feltMesh.position.y = 0.23;
    feltMesh.receiveShadow = true;
    tableGroup.add(feltMesh);

    const cupMat = new THREE.MeshStandardMaterial({
      color: 0xe2bd6c,
      roughness: 0.2,
      metalness: 0.92,
    });
    const cupGeo = new THREE.CylinderGeometry(0.16, 0.14, 0.08, 20, 1, true);
    for (let i = 0; i < 9; i++) {
      const angle = Math.PI / 2 + (i / 9) * Math.PI * 2 + 0.22;
      const cx = Math.cos(angle) * 4.82;
      const cz = Math.sin(angle) * 2.6;
      const cup = new THREE.Mesh(cupGeo, cupMat);
      cup.position.set(cx, 0.43, cz);
      tableGroup.add(cup);
    }

    const shoeGroup = new THREE.Group();
    const shoeBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.22, 0.66),
      new THREE.MeshStandardMaterial({ color: 0x13161f, roughness: 0.3, metalness: 0.6 })
    );
    shoeBase.castShadow = true;
    shoeGroup.add(shoeBase);
    const shoeTrim = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.03, 0.68), brassMat);
    shoeTrim.position.y = -0.1;
    shoeGroup.add(shoeTrim);
    shoeGroup.position.set(SHOE_POS.x, 0.34, SHOE_POS.z);
    shoeGroup.rotation.y = -0.45;
    tableGroup.add(shoeGroup);

    const referee = createReferee3D();
    referee.root.position.set(2.55, -0.35, -4.25);
    referee.root.rotation.y = Math.atan2(-2.55, 4.25);
    scene.add(referee.root);
    refereeHeadRef.current = referee.headGroup;
    refereeArmRef.current = referee.rightArmGroup;
    refereeLightRef.current = referee.statusLight;

    const dealerGroup = new THREE.Group();
    const puckGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.055, 24);
    const dealerTex = createDealerButtonTexture();
    const puckSideMat = new THREE.MeshStandardMaterial({ color: 0xe2bd6c, roughness: 0.25, metalness: 0.45 });
    const puckTopMat = new THREE.MeshStandardMaterial({ map: dealerTex, roughness: 0.35, metalness: 0.1 });
    const puckMesh = new THREE.Mesh(puckGeo, [puckSideMat, puckTopMat, puckSideMat]);
    puckMesh.castShadow = true;
    dealerGroup.add(puckMesh);
    dealerGroup.position.set(0, 0.26, 1.5);
    tableGroup.add(dealerGroup);
    dealerPuckRef.current = dealerGroup;

    const potRingGeo = new THREE.RingGeometry(0.56, 0.61, 48);
    potRingGeo.rotateX(-Math.PI / 2);
    const potRingMat = new THREE.MeshBasicMaterial({
      color: 0xe2bd6c,
      transparent: true,
      opacity: 0.38,
    });
    const potRingMesh = new THREE.Mesh(potRingGeo, potRingMat);
    potRingMesh.position.set(0, 0.242, -0.55);
    tableGroup.add(potRingMesh);
    potRingRef.current = potRingMesh;

    const haloGeo = new THREE.RingGeometry(0.34, 0.44, 32);
    haloGeo.rotateX(-Math.PI / 2);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xe2bd6c,
      transparent: true,
      opacity: 0.8,
    });
    const haloMesh = new THREE.Mesh(haloGeo, haloMat);
    haloMesh.position.y = 0.245;
    haloMesh.visible = false;
    tableGroup.add(haloMesh);
    activeHaloRef.current = haloMesh;

    const potGroup = new THREE.Group();
    tableGroup.add(potGroup);
    potChipsGroupRef.current = potGroup;

    const cardBackTex = createCardBackTexture(preferences.cardBack);
    cardBackTexRef.current = cardBackTex;
    const cardEdgeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 });
    const cardBackMat = new THREE.MeshStandardMaterial({ map: cardBackTex, roughness: 0.4 });
    cardBackMatRef.current = cardBackMat;

    const cMeshes: THREE.Mesh[] = [];
    const cTargets: { x: number; z: number; visible: boolean }[] = [];
    const cAnims: {
      active: boolean;
      elapsed: number;
      delay: number;
      startX: number;
      startY: number;
      startZ: number;
      targetX: number;
      targetZ: number;
      burstDone: boolean;
      trailAcc: number;
      cardId: string | null;
    }[] = [];
    const cardGeo = new THREE.BoxGeometry(0.56, 0.014, 0.8);
    for (let i = 0; i < 5; i++) {
      const faceMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
      const cardMesh = new THREE.Mesh(cardGeo, [
        cardEdgeMat,
        cardEdgeMat,
        faceMat,
        cardBackMat,
        cardEdgeMat,
        cardEdgeMat,
      ]);
      cardMesh.position.set(SHOE_POS.x, SHOE_POS.y, SHOE_POS.z);
      cardMesh.castShadow = true;
      cardMesh.visible = false;
      tableGroup.add(cardMesh);
      cMeshes.push(cardMesh);
      cTargets.push({ x: -1.32 + i * 0.66, z: 0.16, visible: false });
      cAnims.push({
        active: false,
        elapsed: 0,
        delay: 0,
        startX: SHOE_POS.x,
        startY: SHOE_POS.y,
        startZ: SHOE_POS.z,
        targetX: -1.32 + i * 0.66,
        targetZ: 0.16,
        burstDone: false,
        trailAcc: 0,
        cardId: null,
      });
    }
    communityCardMeshesRef.current = cMeshes;
    communityCardTargetsRef.current = cTargets;
    communityCardAnimRef.current = cAnims;

    const cardSparks = createCardSparkSystem3D(240);
    scene.add(cardSparks.points);
    cardSparksRef.current = cardSparks;

    const chipSlidePool = createChipSlidePool3D(28);
    scene.add(chipSlidePool.group);
    chipSlidePoolRef.current = chipSlidePool;

    const avatarPool = createPlayerAvatarPool();
    scene.add(avatarPool.group);
    playerAvatarPoolRef.current = avatarPool;
    const initTotalLen = Math.max(1, seats.length);
    seats.forEach((seat, idx) => {
      const rig = avatarPool.rigs[idx];
      if (!rig) return;
      const visualSeatIdx = (seat.seatIndex - localHumanSeatIndex + initTotalLen) % initTotalLen;
      const angle = Math.PI / 2 + (visualSeatIdx / seats.length) * Math.PI * 2;
      const px = Math.cos(angle) * 5.48;
      const pz = seat.isHuman ? 3.22 : Math.sin(angle) * 3.16;
      const rotY = Math.atan2(-px, -pz);
      applyAvatarCustomization(rig, seat.seatIndex, seat.avatarColor, preferences.avatarCustomization);
      rig.root.visible = true;
      rig.root.position.set(px, -1.35, pz);
      rig.root.rotation.y = rotY;
      rig.root.scale.setScalar(rig.targetScale);
      rig.targetX = px;
      rig.targetZ = pz;
      rig.targetRotY = rotY;
      rig.isHuman = seat.isHuman;
      rig.chairBackMesh.scale.y = seat.isHuman ? 0.56 : 1;
      rig.upperBodyGroup.visible = !seat.isEliminated;
    });

    const seatCardGeo = new THREE.BoxGeometry(0.32, 0.012, 0.46);
    const sMeshes: THREE.Mesh[][] = [];
    const sTargets: { x: number; z: number; rotY: number; visible: boolean }[][] = [];
    for (let sIdx = 0; sIdx < 9; sIdx++) {
      const pair: THREE.Mesh[] = [];
      const tPair: { x: number; z: number; rotY: number; visible: boolean }[] = [];
      for (let c = 0; c < 2; c++) {
        const scMesh = new THREE.Mesh(seatCardGeo, [
          cardEdgeMat,
          cardEdgeMat,
          cardBackMat,
          cardBackMat,
          cardEdgeMat,
          cardEdgeMat,
        ]);
        scMesh.position.set(SHOE_POS.x, SHOE_POS.y, SHOE_POS.z);
        scMesh.castShadow = true;
        scMesh.visible = false;
        tableGroup.add(scMesh);
        pair.push(scMesh);
        tPair.push({ x: 0, z: 0, rotY: 0, visible: false });
      }
      sMeshes.push(pair);
      sTargets.push(tPair);
    }
    seatCardMeshesRef.current = sMeshes;
    seatCardTargetsRef.current = sTargets;

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 540;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();

      const mode = cameraPresetRef.current;
      const preset = CAMERA_PRESETS[mode];
      const showdownZoom = phaseRef.current === 'showdown' ? -0.55 : 0;
      const ptrX = pointerOffsetRef.current.x;
      const ptrY = pointerOffsetRef.current.y;

      if (mode === 'orbital') {
        const orbitAngle = Math.PI / 2 + elapsed * 0.14 + ptrX * 0.55;
        const radius = 11.9 + showdownZoom * 0.6;
        const camY = 7.45 + Math.sin(elapsed * 0.42) * 0.95 - ptrY * 1.1;
        _targetCamPos.set(Math.cos(orbitAngle) * radius, camY, Math.sin(orbitAngle) * radius);
        _targetLookAt.set(0, 0.32, 0.15);
      } else if (mode === 'first_person') {
        _targetCamPos.set(ptrX * 0.35, 1.56 - ptrY * 0.14, 3.28 + showdownZoom * 0.15);
        _targetLookAt.set(ptrX * 1.9, 0.42 - ptrY * 0.65, -1.6);
      } else {
        // overhead
        _targetCamPos.set(ptrX * 0.6, 14.8 - ptrY * 0.45 + showdownZoom * 0.35, 3.8 + showdownZoom * 0.25);
        _targetLookAt.set(0, 0.05, 0.25);
      }

      const nextFov = THREE.MathUtils.damp(camera.fov, preset.fov, 5, dt);
      if (Math.abs(camera.fov - nextFov) > 0.01) {
        camera.fov = nextFov;
        camera.updateProjectionMatrix();
      }

      camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, 5.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, 5.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, 5.5, dt);
      _currentLookAt.x = THREE.MathUtils.damp(_currentLookAt.x, _targetLookAt.x, 6, dt);
      _currentLookAt.y = THREE.MathUtils.damp(_currentLookAt.y, _targetLookAt.y, 6, dt);
      _currentLookAt.z = THREE.MathUtils.damp(_currentLookAt.z, _targetLookAt.z, 6, dt);
      camera.lookAt(_currentLookAt);

      if (refereeHeadRef.current) {
        refereeHeadRef.current.rotation.y = THREE.MathUtils.damp(
          refereeHeadRef.current.rotation.y,
          refereeYawTargetRef.current,
          5,
          dt
        );
        refereeHeadRef.current.position.y = 1.56 + Math.sin(elapsed * 2.1) * 0.015;
      }

      if (refereeArmRef.current) {
        if (refereeGestureTimerRef.current > 0) {
          refereeGestureTimerRef.current = Math.max(0, refereeGestureTimerRef.current - dt);
          const raiseAngle = -0.65 + Math.sin(elapsed * 9) * 0.22;
          refereeArmRef.current.rotation.x = THREE.MathUtils.damp(
            refereeArmRef.current.rotation.x,
            raiseAngle,
            10,
            dt
          );
          if (refereeLightRef.current) {
            (refereeLightRef.current.material as THREE.MeshBasicMaterial).color.setHex(0xe2bd6c);
          }
        } else {
          refereeArmRef.current.rotation.x = THREE.MathUtils.damp(refereeArmRef.current.rotation.x, 0, 6, dt);
          if (refereeLightRef.current) {
            (refereeLightRef.current.material as THREE.MeshBasicMaterial).color.setHex(0x10b981);
          }
        }
      }

      if (dealerPuckRef.current) {
        dealerPuckRef.current.position.x = THREE.MathUtils.damp(
          dealerPuckRef.current.position.x,
          dealerTargetRef.current.x,
          7,
          dt
        );
        dealerPuckRef.current.position.z = THREE.MathUtils.damp(
          dealerPuckRef.current.position.z,
          dealerTargetRef.current.z,
          7,
          dt
        );
      }

      if (potChipsGroupRef.current) {
        potDropHeightRef.current = THREE.MathUtils.damp(potDropHeightRef.current, 0, 12, dt);
        potChipsGroupRef.current.position.y = potDropHeightRef.current;
      }
      if (potRingRef.current) {
        potRingRef.current.rotation.z = elapsed * 0.45;
      }

      const cTargetsList = communityCardTargetsRef.current;
      const cAnimsList = communityCardAnimRef.current;
      const dealDur = 0.34;
      const flipDur = 0.32;
      communityCardMeshesRef.current.forEach((cm, idx) => {
        const tgt = cTargetsList[idx];
        const anim = cAnimsList[idx];
        if (!cm.visible || !tgt?.visible) return;

        if (anim && anim.active) {
          anim.elapsed += dt;
          const activeElapsed = anim.elapsed - anim.delay;
          if (activeElapsed < 0) {
            cm.position.set(anim.startX, anim.startY, anim.startZ);
            cm.rotation.set(0, 0.45, Math.PI);
            return;
          }

          if (activeElapsed < dealDur) {
            const u = activeElapsed / dealDur;
            const ease = 1 - Math.pow(1 - u, 3);
            const curX = anim.startX + (anim.targetX - anim.startX) * ease;
            const curZ = anim.startZ + (anim.targetZ - anim.startZ) * ease;
            const curY = anim.startY + (0.25 - anim.startY) * ease + Math.sin(u * Math.PI) * 0.92;
            cm.position.set(curX, curY, curZ);
            cm.rotation.set(Math.sin(u * Math.PI) * 0.28, 0.45 * (1 - ease), Math.PI);
            anim.trailAcc += dt;
            if (anim.trailAcc >= 0.038) {
              anim.trailAcc = 0;
              cardSparks.emitTrail(curX, curY, curZ, 0xf3d68a);
            }
          } else if (activeElapsed < dealDur + flipDur) {
            const v = (activeElapsed - dealDur) / flipDur;
            const easeFlip = 1 - Math.pow(1 - v, 3);
            cm.position.set(anim.targetX, 0.25 + Math.sin(v * Math.PI) * 0.44, anim.targetZ);
            cm.rotation.set(Math.sin(v * Math.PI) * 0.22, 0, Math.PI * (1 - easeFlip));
            if (v >= 0.45 && !anim.burstDone) {
              anim.burstDone = true;
              cardSparks.emitBurst(anim.targetX, 0.36, anim.targetZ, 28, 0xf3d68a, 0x10b981);
            }
          } else {
            anim.active = false;
            cm.position.set(anim.targetX, 0.25, anim.targetZ);
            cm.rotation.set(0, 0, 0);
          }
        } else {
          cm.position.x = THREE.MathUtils.damp(cm.position.x, tgt.x, 9, dt);
          cm.position.y = THREE.MathUtils.damp(cm.position.y, 0.25, 10, dt);
          cm.position.z = THREE.MathUtils.damp(cm.position.z, tgt.z, 9, dt);
          cm.rotation.x = THREE.MathUtils.damp(cm.rotation.x, 0, 9, dt);
          cm.rotation.y = THREE.MathUtils.damp(cm.rotation.y, 0, 9, dt);
          cm.rotation.z = THREE.MathUtils.damp(cm.rotation.z, 0, 9, dt);
        }
      });

      cardSparks.update(dt);
      chipSlidePool.update(dt);

      // Animate 3D Seated Player Avatars (breathing, active turn lean & gesture, winner celebration)
      const isFirstPersonCam = cameraPresetRef.current === 'first_person';
      avatarPool.rigs.forEach((rig, idx) => {
        if (!rig.root.visible) return;
        rig.upperBodyGroup.visible = !rig.isEliminated && !(isFirstPersonCam && rig.isHuman);
        rig.chairBackMesh.visible = !(isFirstPersonCam && rig.isHuman);
        rig.root.position.x = THREE.MathUtils.damp(rig.root.position.x, rig.targetX, 7, dt);
        rig.root.position.z = THREE.MathUtils.damp(rig.root.position.z, rig.targetZ, 7, dt);
        const curScale = THREE.MathUtils.damp(rig.root.scale.x, rig.targetScale, 7, dt);
        rig.root.scale.setScalar(curScale);

        let dRot = rig.targetRotY - rig.root.rotation.y;
        while (dRot > Math.PI) dRot -= Math.PI * 2;
        while (dRot < -Math.PI) dRot += Math.PI * 2;
        rig.root.rotation.y += dRot * Math.min(1, 7 * dt);

        const targetLean = rig.isEliminated || rig.isFolded
          ? -0.14
          : rig.isTurn
            ? 0.14
            : 0.02 + Math.sin(elapsed * 1.5 + idx * 0.9) * 0.015;
        rig.upperBodyGroup.rotation.x = THREE.MathUtils.damp(
          rig.upperBodyGroup.rotation.x,
          targetLean,
          6,
          dt
        );

        const headYaw = rig.isTurn
          ? Math.sin(elapsed * 2.2) * 0.12
          : Math.sin(elapsed * 0.85 + idx * 1.4) * 0.14;
        rig.headGroup.rotation.y = THREE.MathUtils.damp(rig.headGroup.rotation.y, headYaw, 5, dt);

        const armPose = rig.isWinner
          ? -0.78 + Math.sin(elapsed * 7.5 + idx) * 0.22
          : rig.isTurn
            ? -0.34 + Math.sin(elapsed * 5.2) * 0.1
            : 0;
        rig.rightArmGroup.rotation.x = THREE.MathUtils.damp(
          rig.rightArmGroup.rotation.x,
          armPose,
          8,
          dt
        );

        rig.statusRing.visible = (rig.isTurn || rig.isWinner) && !rig.isEliminated;
        if (rig.statusRing.visible) {
          rig.statusRingMat.color.setHex(rig.isWinner ? 0x10b981 : 0xe2bd6c);
          const ringScale = 1 + Math.sin(elapsed * 4.5 + idx) * 0.08;
          rig.statusRing.scale.set(ringScale, ringScale, 1);
        }
      });

      seatCardMeshesRef.current.forEach((pair, sIdx) => {
        pair.forEach((sc, cIdx) => {
          const tgt = seatCardTargetsRef.current[sIdx]?.[cIdx];
          if (!sc.visible || !tgt?.visible) return;
          sc.position.x = THREE.MathUtils.damp(sc.position.x, tgt.x, 8, dt);
          const targetY = tgt.isShowdownLift ? 0.34 + cIdx * 0.016 : 0.246 + cIdx * 0.008;
          sc.position.y = THREE.MathUtils.damp(sc.position.y, targetY, 9, dt);
          sc.position.z = THREE.MathUtils.damp(sc.position.z, tgt.z, 8, dt);
          sc.rotation.y = THREE.MathUtils.damp(sc.rotation.y, tgt.rotY, 8, dt);
          sc.rotation.x = THREE.MathUtils.damp(sc.rotation.x, tgt.isShowdownLift ? -0.36 : 0, 8, dt);
        });
      });

      if (activeHaloRef.current) {
        activeHaloRef.current.visible = activeSeatTargetRef.current.visible;
        if (activeSeatTargetRef.current.visible) {
          activeHaloRef.current.position.x = THREE.MathUtils.damp(
            activeHaloRef.current.position.x,
            activeSeatTargetRef.current.x,
            8,
            dt
          );
          activeHaloRef.current.position.z = THREE.MathUtils.damp(
            activeHaloRef.current.position.z,
            activeSeatTargetRef.current.z,
            8,
            dt
          );
          const s = 1 + Math.sin(elapsed * 4.5) * 0.08;
          activeHaloRef.current.scale.set(s, s, 1);
        }
      }

      if (spotTargetRef.current) {
        const sx = activeSeatTargetRef.current.visible ? activeSeatTargetRef.current.x * 0.35 : 0;
        const sz = activeSeatTargetRef.current.visible ? activeSeatTargetRef.current.z * 0.35 : 0;
        spotTargetRef.current.position.x = THREE.MathUtils.damp(spotTargetRef.current.position.x, sx, 4, dt);
        spotTargetRef.current.position.z = THREE.MathUtils.damp(spotTargetRef.current.position.z, sz, 4, dt);
      }

      // Dynamic adjustable RGB Neon Perimeter Lighting update
      if (neonTubeMatRef.current && neonUnderRingMatRef.current) {
        const cfg = neonConfigRef.current;
        const isOff = cfg.color === 'off';
        const intensity = isOff ? 0 : cfg.intensity;
        if (!isOff && cfg.color === 'rainbow') {
          const hue = (elapsed * 0.14) % 1;
          neonTubeMatRef.current.color.setHSL(hue, 0.92, 0.56);
          neonTubeMatRef.current.emissive.setHSL(hue, 0.92, 0.52);
          neonUnderRingMatRef.current.color.setHSL(hue, 0.92, 0.56);
          neonLightsRef.current.forEach((pl, idx) => {
            pl.color.setHSL((hue + idx * 0.08) % 1, 0.9, 0.56);
            pl.intensity = 2.8 * intensity;
          });
        } else {
          const hex = NEON_HEX_MAP[cfg.color];
          neonTubeMatRef.current.color.setHex(hex);
          neonTubeMatRef.current.emissive.setHex(hex);
          neonUnderRingMatRef.current.color.setHex(hex);
          neonLightsRef.current.forEach((pl) => {
            pl.color.setHex(hex);
            pl.intensity = isOff ? 0 : 2.8 * intensity;
          });
        }
        const breath = isOff ? 0 : 1 + Math.sin(elapsed * 2.2) * 0.08;
        neonTubeMatRef.current.emissiveIntensity = isOff ? 0 : 2.2 * intensity * breath;
        neonUnderRingMatRef.current.opacity = isOff ? 0 : Math.min(0.42, 0.2 * intensity * breath);
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      snapCamRenderRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);

      feltMat.map?.dispose();
      dealerTex.dispose();
      cardBackTexRef.current?.dispose();
      casinoTexs.forEach((t) => t.dispose());
      casinoGeos.forEach((g) => g.dispose());
      casinoMats.forEach((m) => m.dispose());
      floorGeo.dispose();
      floorMat.dispose();
      pedestalGeo.dispose();
      baseMat.dispose();
      plinthGeo.dispose();
      brassMat.dispose();
      railGeo.dispose();
      railMat.dispose();
      armrestGeo.dispose();
      leatherMat.dispose();
      trimGeo.dispose();
      trimMat.dispose();
      neonTubeGeo.dispose();
      neonTubeMat.dispose();
      neonUnderRingGeo.dispose();
      neonUnderRingMat.dispose();
      feltGeo.dispose();
      feltMat.dispose();
      cupGeo.dispose();
      cupMat.dispose();
      puckGeo.dispose();
      puckSideMat.dispose();
      puckTopMat.dispose();
      potRingGeo.dispose();
      potRingMat.dispose();
      haloGeo.dispose();
      haloMat.dispose();
      cardGeo.dispose();
      seatCardGeo.dispose();
      cardEdgeMat.dispose();
      cardBackMat.dispose();

      cardSparks.dispose();
      cardSparksRef.current = null;
      chipSlidePool.dispose();
      chipSlidePoolRef.current = null;
      avatarPool.dispose();
      playerAvatarPoolRef.current = null;

      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    pointerOffsetRef.current = { x: nx, y: ny };
  };

  const handleSnapCam = () => {
    try {
      const glCanvas = snapCamRenderRef.current?.();
      const outCanvas = document.createElement('canvas');
      outCanvas.width = 1280;
      outCanvas.height = 720;
      const ctx = outCanvas.getContext('2d');
      if (!ctx) return;

      if (glCanvas) {
        ctx.drawImage(glCanvas, 0, 0, outCanvas.width, outCanvas.height);
      } else {
        ctx.fillStyle = '#0B3A2C';
        ctx.fillRect(0, 0, outCanvas.width, outCanvas.height);
      }

      // Branded SnapCam Overlay Footer
      ctx.fillStyle = 'rgba(8, 9, 12, 0.88)';
      ctx.fillRect(0, 628, 1280, 92);
      ctx.strokeStyle = '#E2BD6C';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 628);
      ctx.lineTo(1280, 628);
      ctx.stroke();

      ctx.fillStyle = '#F3D68A';
      ctx.font = '700 24px Outfit, sans-serif';
      ctx.fillText('BUNKER POKER HUB · SNAPCAM', 36, 668);

      ctx.fillStyle = '#E2E8F0';
      ctx.font = '500 18px Plus Jakarta Sans, sans-serif';
      const handText = humanSeat?.cards.length
        ? `Tus cartas: ${humanSeat.cards.map((c) => `${formatRank(c.rank)}${suitSymbol(c.suit)}`).join(' ')}`
        : 'Mesa 3D';
      ctx.fillText(`${tableName} · Bote: ${pot.toLocaleString('es-ES')} pts · ${handText}`, 36, 700);

      const url = outCanvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `bunker-poker-snapcam-mano-${handNumber || 0}.png`;
      link.href = url;
      link.click();

      pushNotification('SnapCam Guardada', 'Captura PNG descargada y lista para compartir.', 'success');
    } catch {
      pushNotification('SnapCam', 'No se pudo generar la captura gráfica.', 'warning');
    }
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    sendTableChat(chatInput);
    setChatInput('');
  };

  const phaseLabel = useMemo(() => {
    switch (phase) {
      case 'waiting':
        return 'Esperando inicio';
      case 'preflop':
        return 'Pre-Flop';
      case 'flop':
        return 'Flop';
      case 'turn':
        return 'Turn';
      case 'river':
        return 'River';
      case 'showdown':
        return 'Showdown';
    }
  }, [phase]);

  const rabbitHuntAvailable =
    phase === 'showdown' && communityCards.length < 5 && !gameState.rabbitHuntRevealed && gameState.deck.length > 0;
  const isTourMode = activeTable.mode === 'torneo' || activeTable.mode === 'spin_go';
  const aliveCount = seats.filter((s) => !s.isEliminated).length;

  const centerDealLabel = gameState.tournamentFinished
    ? 'Nuevo Sit & Go'
    : handNumber === 0
      ? isTourMode
        ? 'Iniciar Sit & Go'
        : 'Repartir Primera Mano'
      : isTourMode && gameState.handsInCurrentLevel >= gameState.handsPerLevel
        ? `Nivel ${Math.min(7, gameState.blindLevel + 1)} · Siguiente Mano`
        : 'Siguiente Mano';

  return (
    <div
      onPointerMove={handlePointerMove}
      className="relative flex-1 w-full h-full min-h-0 rounded-2xl overflow-hidden border border-[#E2BD6C]/25 bg-[#08090C] shadow-[0_24px_60px_rgba(0,0,0,0.65)] flex flex-col"
    >
      {/* Top Menu Command Bar: Single ultra-compact row on landscape phones; full 2-row bar on desktop */}
      <div className="relative z-30 shrink-0 bg-[#0A0C10]/96 border-b border-white/10">
        {isCompactLandscape ? (
          <div className="flex items-center justify-between gap-1.5 px-2 py-1 text-[10px]">
            {/* Left: Table, Blinds & Turn Clock */}
            <div className="flex items-center gap-1 min-w-0">
              <span className="font-display font-semibold text-white truncate max-w-[92px]">
                {tableName}
              </span>
              <span className="text-slate-600">·</span>
              <span className="font-mono text-[#E2BD6C] font-bold tabular-nums whitespace-nowrap">
                {smallBlind}/{bigBlind}
              </span>
              {phase !== 'waiting' && phase !== 'showdown' && activeSeatIndex !== null && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#141720] border border-[#E2BD6C]/35 font-mono font-bold text-white tabular-nums">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      turnSecondsLeft <= 5 ? 'bg-rose-500 animate-ping' : 'bg-emerald-400'
                    }`}
                  />
                  {String(Math.max(0, turnSecondsLeft)).padStart(2, '0')}s
                </span>
              )}
            </div>

            {/* Center: Reserva, En Mesa, Bote */}
            <div className="flex items-center gap-1 shrink-0">
              <div className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#12151E] border border-[#E2BD6C]/25">
                <span className="text-[8px] uppercase text-slate-400">Mesa</span>
                <span className="font-mono font-bold text-emerald-400 tabular-nums">
                  {(humanSeat?.points ?? 0).toLocaleString('es-ES')}
                </span>
              </div>
              {needsRebuy && (
                <button
                  type="button"
                  onClick={rebuyTableStack}
                  className="px-1.5 py-0.5 rounded bg-[#E2BD6C]/20 border border-[#E2BD6C]/45 font-semibold text-[#F3D68A] cursor-pointer"
                >
                  Recargar
                </button>
              )}
              <div className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#12151E] border border-amber-400/25">
                <span className="text-[8px] uppercase text-slate-400">Bote</span>
                <span className="font-mono font-bold text-amber-300 tabular-nums">
                  {pot.toLocaleString('es-ES')}
                </span>
              </div>
            </div>

            {/* Right: Camera, + Jugador, En Vivo, Últimas 5, Invitar */}
            <div className="flex items-center gap-1 shrink-0">
              {isFriendlyTable && (
                <button
                  type="button"
                  onClick={() => leaveFriendlyMatch(activeTable.id)}
                  title="Salir de partida amistosa y restablecer 20,000 pts"
                  className="px-1.5 py-0.5 rounded-md bg-rose-600 hover:bg-rose-500 text-white font-semibold flex items-center gap-0.5 cursor-pointer"
                >
                  <LogOut className="w-3 h-3" />
                  <span>Salir</span>
                </button>
              )}

              <div className="flex items-center gap-0.5 p-0.5 rounded-md bg-[#141720] border border-white/10">
                {(['overhead', 'first_person', 'orbital'] as CameraPreset[]).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setCameraPreset(preset)}
                    className={`px-1.5 py-0.5 text-[9px] font-semibold rounded transition-colors cursor-pointer ${
                      cameraPreset === preset
                        ? 'bg-rose-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {CAMERA_PRESETS[preset].shortLabel}
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={seats.length >= 9}
                onClick={addPlayerToTable}
                aria-label="Añadir jugador"
                className="px-1.5 py-0.5 rounded-md border border-[#E2BD6C]/35 bg-[#141722] disabled:opacity-45 text-[#F3D68A] font-semibold flex items-center gap-0.5 cursor-pointer"
              >
                <UserPlus className="w-3 h-3" />
                <span>{seats.length}/9</span>
              </button>

              <button
                type="button"
                onClick={() => setTopDrawerTab((cur) => (cur === 'feed' ? null : 'feed'))}
                aria-label="Registro En Vivo"
                className={`px-1.5 py-0.5 rounded-md border flex items-center gap-0.5 cursor-pointer ${
                  topDrawerTab === 'feed'
                    ? 'bg-rose-600 border-rose-400 text-white'
                    : 'bg-[#121620] border-white/12 text-slate-200'
                }`}
              >
                <TrendingUp className="w-3 h-3 text-rose-400" />
                <span className="font-mono">{gameState.actionFeed.length}</span>
              </button>

              <button
                type="button"
                onClick={() => setTopDrawerTab((cur) => (cur === 'last5' ? null : 'last5'))}
                aria-label="Últimas 5 manos"
                className={`px-1.5 py-0.5 rounded-md border flex items-center cursor-pointer ${
                  topDrawerTab === 'last5'
                    ? 'bg-[#E2BD6C] border-[#F3D68A] text-slate-950'
                    : 'bg-[#121620] border-white/12 text-slate-200'
                }`}
              >
                <History className="w-3 h-3 text-[#E2BD6C]" />
              </button>

              {(() => {
                const tableStream = liveStreams.find(
                  (s) =>
                    s.isLive &&
                    ((s.targetType === 'table' && s.targetId === activeTable.id) ||
                      (activeTable.id.startsWith('tour-table-') &&
                        s.targetType === 'tournament' &&
                        `tour-table-${s.targetId}` === activeTable.id))
                );
                if (!tableStream && !canStream) return null;
                return (
                  <button
                    type="button"
                    onClick={() =>
                      tableStream
                        ? watchLiveStream(tableStream.id)
                        : openLiveStreamHub('my_games', {
                            targetType: activeTable.id.startsWith('tour-table-')
                              ? 'tournament'
                              : 'table',
                            targetId: activeTable.id.startsWith('tour-table-')
                              ? activeTable.id.replace('tour-table-', '')
                              : activeTable.id,
                          })
                    }
                    aria-label="Transmitir partida"
                    className={`px-1.5 py-0.5 rounded-md border flex items-center cursor-pointer ${
                      tableStream
                        ? 'bg-rose-600 border-rose-400 text-white'
                        : 'bg-[#141720] border-rose-500/40 text-rose-300'
                    }`}
                  >
                    <Radio className={`w-3 h-3 ${tableStream ? 'animate-pulse' : ''}`} />
                  </button>
                );
              })()}

              <button
                type="button"
                onClick={() => openFriendsModal('friends')}
                aria-label="Invitar amigos"
                className="px-1.5 py-0.5 rounded-md bg-[#141720] border border-emerald-500/35 text-emerald-300 flex items-center cursor-pointer"
              >
                <Users className="w-3 h-3" />
              </button>

              <button
                type="button"
                onClick={() =>
                  copyRoomInvite(activeTable.inviteCode || activeTable.id, activeTable.name)
                }
                aria-label="Invitar jugadores"
                className="px-1.5 py-0.5 rounded-md bg-[#141720] border border-[#E2BD6C]/35 text-[#F3D68A] flex items-center cursor-pointer"
              >
                <Share2 className="w-3 h-3" />
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Row 1 */}
            <div className="flex flex-wrap xl:flex-nowrap items-center justify-between gap-2 px-3 py-1.5">
              {/* Left: Table, Variant, Blinds, Phase & League */}
              <div className="flex flex-wrap items-center gap-1.5 min-w-0 text-xs shrink-0">
                <span className="font-display font-semibold text-white truncate max-w-[130px] xl:max-w-[175px]">
                  {tableName}
                </span>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <GameTooltip
                  title={`Modalidad: ${VARIANT_LABELS[variant]}`}
                  content={VARIANT_TOOLTIPS[variant]}
                  side="bottom"
                  align="left"
                >
                  <span className="text-[#E2BD6C] font-medium cursor-help whitespace-nowrap">
                    {VARIANT_LABELS[variant]}
                  </span>
                </GameTooltip>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <span className="text-slate-300 font-mono tabular-nums whitespace-nowrap">
                  {smallBlind}/{bigBlind} pts
                  {gameState.ante > 0 ? ` (A ${gameState.ante})` : ''}
                </span>
                <span className="text-slate-600 hidden sm:inline" aria-hidden="true">·</span>
                <span className="text-slate-400 hidden sm:inline whitespace-nowrap">{phaseLabel}</span>

                <GameTooltip
                  title="Liga Asociada"
                  content="Las manos ganadas en esta mesa suman puntos directamente en la clasificación de esta liga."
                  side="bottom"
                  align="left"
                >
                  <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#121620] border border-[#E2BD6C]/25 text-[10px] font-medium text-slate-200 truncate max-w-[150px] cursor-help">
                    <Award className="w-3 h-3 text-[#E2BD6C] shrink-0" />
                    <span className="truncate">{activeTable.leagueName ?? 'Mesa Libre'}</span>
                  </span>
                </GameTooltip>
              </div>

              {/* Center: Reserva (o Amistosos), En Mesa (+ Rebuy), Bote */}
              <div className="order-3 xl:order-2 w-full xl:w-auto flex-1 flex flex-wrap sm:flex-nowrap items-center justify-center gap-1.5 min-w-0">
                <GameTooltip
                  title={isFriendlyTable ? 'Puntos Amistosos (Separados)' : 'Reserva Total de Puntos'}
                  content={
                    isFriendlyTable
                      ? 'Esta partida amistosa usa puntos gratuitos independientes (20,000 pts) que se restablecen al salir sin tocar tu reserva real.'
                      : 'Tu saldo global acumulado en el club. Se actualiza en tiempo real al finalizar cada mano o torneo.'
                  }
                  side="bottom"
                >
                  <div
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#12151E]/95 border cursor-help shrink-0 ${
                      isFriendlyTable ? 'border-emerald-400/40' : 'border-[#E2BD6C]/25'
                    }`}
                  >
                    <span className="text-[9px] uppercase tracking-wider text-slate-400">
                      {isFriendlyTable ? 'Amistosos' : 'Reserva'}
                    </span>
                    <motion.span
                      key={
                        isFriendlyTable
                          ? (currentUser?.friendlyPoints ?? DEFAULT_FRIENDLY_POINTS)
                          : (currentUser?.pointsBalance ?? 0)
                      }
                      initial={{ scale: 0.95 }}
                      animate={{ scale: 1 }}
                      className={`font-mono text-xs font-bold tabular-nums ${
                        isFriendlyTable ? 'text-emerald-300' : 'text-[#E2BD6C]'
                      }`}
                    >
                      {(isFriendlyTable
                        ? (currentUser?.friendlyPoints ?? DEFAULT_FRIENDLY_POINTS)
                        : (currentUser?.pointsBalance ?? 0)
                      ).toLocaleString('es-ES')}{' '}
                      pts
                    </motion.span>
                  </div>
                </GameTooltip>

                <div className="flex items-center gap-1 shrink-0">
                  <GameTooltip
                    title="Fichas en Mesa"
                    content="Puntos disponibles en tu asiento actual para apostar durante esta sesión."
                    side="bottom"
                  >
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#12151E]/95 border border-emerald-500/25 cursor-help">
                      <span className="text-[9px] uppercase tracking-wider text-slate-400">En Mesa</span>
                      <span className="font-mono text-xs font-bold text-emerald-400 tabular-nums">
                        {(humanSeat?.points ?? 0).toLocaleString('es-ES')} pts
                      </span>
                    </div>
                  </GameTooltip>

                  {needsRebuy && (
                    <GameTooltip
                      title="Recarga Rápida"
                      content={
                        isFriendlyTable
                          ? 'Repone tus fichas amistosas hasta 20,000 pts sin afectar tus puntos reales.'
                          : 'Repone tus fichas en mesa hasta el máximo permitido usando tu reserva.'
                      }
                      side="bottom"
                    >
                      <button
                        type="button"
                        onClick={rebuyTableStack}
                        className="px-2 py-1 rounded-lg bg-[#E2BD6C]/20 hover:bg-[#E2BD6C]/30 border border-[#E2BD6C]/45 text-[10px] font-semibold text-[#F3D68A] flex items-center gap-1 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Recargar</span>
                      </button>
                    </GameTooltip>
                  )}
                </div>

                <GameTooltip
                  title="Bote Actual"
                  content="Total de puntos apostados en la mano actual que se repartirán en el showdown."
                  side="bottom"
                >
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#12151E]/95 border border-amber-400/25 cursor-help shrink-0">
                    <span className="text-[9px] uppercase tracking-wider text-slate-400">Bote</span>
                    <span className="font-mono text-xs font-bold text-amber-300 tabular-nums">
                      {pot.toLocaleString('es-ES')} pts
                    </span>
                  </div>
                </GameTooltip>

                {isFriendlyTable && (
                  <GameTooltip
                    title="Salir de Partida Amistosa"
                    content="Abandona la mesa amistosa actual, vuelve al Lobby y restablece automáticamente tus 20,000 puntos amistosos."
                    side="bottom"
                  >
                    <button
                      type="button"
                      onClick={() => leaveFriendlyMatch(activeTable.id)}
                      className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[10px] sm:text-[11px] font-bold flex items-center gap-1 cursor-pointer shadow-sm shadow-rose-950/40 shrink-0"
                    >
                      <LogOut className="w-3 h-3" />
                      <span>Salir de Partida</span>
                    </button>
                  </GameTooltip>
                )}
              </div>

              {/* Right: Turn Clock, Invite Share & 3D Camera Angles */}
              <div className="order-2 xl:order-3 flex items-center gap-1.5 shrink-0 relative">
                {phase !== 'waiting' && phase !== 'showdown' && activeSeatIndex !== null && (
                  <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[#141720] border border-[#E2BD6C]/35">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        turnSecondsLeft <= 5 ? 'bg-rose-500 animate-ping' : 'bg-emerald-400'
                      }`}
                    />
                    <span className="font-mono text-xs font-bold text-white tabular-nums">
                      00:{String(Math.max(0, turnSecondsLeft)).padStart(2, '0')}
                    </span>
                  </div>
                )}

                {(() => {
                  const tableStream = liveStreams.find(
                    (s) =>
                      s.isLive &&
                      ((s.targetType === 'table' && s.targetId === activeTable.id) ||
                        (activeTable.id.startsWith('tour-table-') &&
                          s.targetType === 'tournament' &&
                          `tour-table-${s.targetId}` === activeTable.id))
                  );
                  if (!tableStream && !canStream) return null;
                  return (
                    <GameTooltip
                      title={tableStream ? 'Transmisión en Vivo Activa' : 'Transmitir Partida / Torneo'}
                      content="Inicia o gestiona el streaming en tiempo real con protección anti-ghosting para tus cartas propias."
                      side="bottom"
                      align="right"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          tableStream
                            ? watchLiveStream(tableStream.id)
                            : openLiveStreamHub('my_games', {
                                targetType: activeTable.id.startsWith('tour-table-')
                                  ? 'tournament'
                                  : 'table',
                                targetId: activeTable.id.startsWith('tour-table-')
                                  ? activeTable.id.replace('tour-table-', '')
                                  : activeTable.id,
                              })
                        }
                        className={`px-2 py-1 rounded-lg border text-[10px] sm:text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                          tableStream
                            ? 'bg-rose-600 hover:bg-rose-500 border-rose-400 text-white shadow-sm shadow-rose-950/50'
                            : 'bg-[#141720] hover:bg-[#1E2332] border-rose-500/40 text-rose-300'
                        }`}
                      >
                        <Radio className={`w-3 h-3 shrink-0 ${tableStream ? 'animate-pulse' : ''}`} />
                        <span className="hidden sm:inline">
                          {tableStream ? 'En Vivo' : 'Transmitir'}
                        </span>
                      </button>
                    </GameTooltip>
                  );
                })()}

                <GameTooltip
                  title="Invitar Amigos Directamente"
                  content="Abre tu lista de amigos y mensajes privados para invitarlos con un clic a esta mesa."
                  side="bottom"
                  align="right"
                >
                  <button
                    type="button"
                    onClick={() => openFriendsModal('friends')}
                    className="px-2 py-1 rounded-lg bg-[#141720] hover:bg-[#1E2332] border border-emerald-500/35 text-[10px] sm:text-[11px] font-semibold text-emerald-300 flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Users className="w-3 h-3 shrink-0" />
                    <span className="hidden lg:inline">Amigos</span>
                  </button>
                </GameTooltip>

                <GameTooltip
                  title="Invitar Jugadores Reales"
                  content={`Comparte el código ${activeTable.inviteCode ?? activeTable.id} o el enlace directo para que otros jugadores se sienten contigo en esta mesa.`}
                  side="bottom"
                  align="right"
                >
                  <button
                    type="button"
                    onClick={() =>
                      copyRoomInvite(activeTable.inviteCode || activeTable.id, activeTable.name)
                    }
                    className="px-2 py-1 rounded-lg bg-[#141720] hover:bg-[#1E2332] border border-[#E2BD6C]/35 text-[10px] sm:text-[11px] font-semibold text-[#F3D68A] flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Share2 className="w-3 h-3 shrink-0" />
                    <span className="hidden sm:inline">
                      {activeTable.inviteCode ?? 'Invitar'}
                    </span>
                  </button>
                </GameTooltip>

                <div className="flex items-center gap-0.5 sm:gap-1 p-0.5 rounded-lg bg-[#141720] border border-white/10">
                  <Camera className="w-3.5 h-3.5 text-slate-400 ml-1 sm:ml-1.5 mr-0.5 hidden sm:block" />
                  {(['overhead', 'first_person', 'orbital'] as CameraPreset[]).map((preset) => (
                    <GameTooltip
                      key={preset}
                      title={CAMERA_PRESETS[preset].label}
                      content={CAMERA_PRESETS[preset].tip}
                      side="bottom"
                      align="right"
                    >
                      <button
                        type="button"
                        onClick={() => setCameraPreset(preset)}
                        className={`px-1.5 sm:px-2 py-1 text-[10px] sm:text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          cameraPreset === preset
                            ? 'bg-rose-600 text-white shadow-[0_0_12px_rgba(225,29,72,0.45)]'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {CAMERA_PRESETS[preset].shortLabel}
                      </button>
                    </GameTooltip>
                  ))}
                </div>
              </div>
            </div>

            {/* Row 2: Dictamen Árbitro 3D, Blind Level, + Jugador, En Vivo & Últimas 5 Manos */}
            <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 px-3 py-1 bg-[#07090E]/96 border-t border-white/8 text-[11px]">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <GameTooltip
                  title="Dictamen del Árbitro 3D"
                  content="Supervisa las reglas de la modalidad, valida subidas y calcula botes principales y secundarios."
                  side="bottom"
                  align="left"
                  className="min-w-0 flex-1"
                >
                  <div className="flex items-center gap-1.5 min-w-0 cursor-help">
                    <Scale className="w-3.5 h-3.5 text-[#E2BD6C] shrink-0" />
                    <span className="text-[#F3D68A] font-semibold shrink-0 hidden md:inline">
                      Árbitro 3D:
                    </span>
                    <span className="text-slate-300 truncate">{refereeRuling}</span>
                  </div>
                </GameTooltip>

                {isTourMode && (
                  <span className="hidden lg:inline-flex items-center px-2 py-0.5 rounded bg-emerald-500/12 border border-emerald-400/25 text-[10px] font-mono text-emerald-300 shrink-0 tabular-nums">
                    Nivel {gameState.blindLevel} ({gameState.handsInCurrentLevel}/{gameState.handsPerLevel}) · Vivos {aliveCount}/{seats.length}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/25 text-[10px] font-mono text-emerald-300">
                  <Users className="w-3 h-3 shrink-0" />
                  <span>{realPlayersCount} reales</span>
                </span>

                <GameTooltip
                  title={seats.length >= 9 ? 'Mesa Completa (9/9)' : 'Añadir Jugador de Práctica'}
                  content={
                    seats.length >= 9
                      ? 'La mesa alcanzó el límite de 9 jugadores simultáneos.'
                      : `Sienta un jugador adicional en la mesa (${seats.length}/9 asientos ocupados).`
                  }
                  side="bottom"
                  align="right"
                >
                  <button
                    type="button"
                    disabled={seats.length >= 9}
                    onClick={addPlayerToTable}
                    className="px-2.5 py-0.5 rounded-md border border-[#E2BD6C]/35 bg-[#141722] hover:bg-[#1E2332] disabled:opacity-45 disabled:cursor-not-allowed text-[11px] font-semibold text-[#F3D68A] flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <UserPlus className="w-3 h-3 shrink-0" />
                    <span>+ Jugador</span>
                    <span className="font-mono text-[10px] text-slate-300">({seats.length}/9)</span>
                  </button>
                </GameTooltip>
                <GameTooltip
                  title="Registro En Vivo"
                  content="Despliega el historial en tiempo real de todas las acciones de la mano actual."
                  side="bottom"
                  align="right"
                >
                  <button
                    type="button"
                    onClick={() => setTopDrawerTab((cur) => (cur === 'feed' ? null : 'feed'))}
                    className={`px-2.5 py-0.5 rounded-md border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                      topDrawerTab === 'feed'
                        ? 'bg-rose-600 border-rose-400 text-white'
                        : 'bg-[#121620] hover:bg-[#1A202E] border-white/12 text-slate-200'
                    }`}
                  >
                    <TrendingUp className="w-3 h-3 text-rose-400" />
                    <span>En Vivo</span>
                    <span className="font-mono text-[10px] opacity-75">({gameState.actionFeed.length})</span>
                  </button>
                </GameTooltip>

                <GameTooltip
                  title="Últimas 5 Manos"
                  content="Resumen de tus últimas 5 manos jugadas con resultado (Ganador/Perdedor) y total del bote."
                  side="bottom"
                  align="right"
                >
                  <button
                    type="button"
                    onClick={() => setTopDrawerTab((cur) => (cur === 'last5' ? null : 'last5'))}
                    className={`px-2.5 py-0.5 rounded-md border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                      topDrawerTab === 'last5'
                        ? 'bg-[#E2BD6C] border-[#F3D68A] text-slate-950'
                        : 'bg-[#121620] hover:bg-[#1A202E] border-white/12 text-slate-200'
                    }`}
                  >
                    <History className="w-3 h-3 text-[#E2BD6C]" />
                    <span>Últimas 5 Manos</span>
                  </button>
                </GameTooltip>
              </div>
            </div>
          </>
        )}

        {/* AAA Turn Energy Bar integrated on bottom border of Top Menu */}
        <div className="absolute bottom-0 inset-x-0 h-[2px] bg-white/5 overflow-hidden pointer-events-none">
          <motion.div
            className="h-full"
            animate={{
              width: isHumanTurn
                ? `${Math.max(0, (turnSecondsLeft / turnMaxSeconds) * 100)}%`
                : '100%',
              backgroundColor: isHumanTurn
                ? turnSecondsLeft <= 5
                  ? '#E11D48'
                  : '#E2BD6C'
                : '#10B981',
            }}
            transition={{ duration: 0.45 }}
          />
        </div>

        {/* Anchored Glassmorphic Drawer for En Vivo & Últimas 5 Manos */}
        <AnimatePresence>
          {topDrawerTab && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.16 }}
              className="absolute top-full right-3 mt-1.5 z-50 w-[min(24rem,calc(100%-24px))] max-h-[260px] sm:max-h-[320px] rounded-2xl bg-[#0A0D14]/98 backdrop-blur-md border border-[#E2BD6C]/40 shadow-[0_20px_48px_rgba(0,0,0,0.82)] p-3 flex flex-col gap-2"
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
                <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[#07090D] border border-white/10">
                  <button
                    type="button"
                    onClick={() => setTopDrawerTab('feed')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer ${
                      topDrawerTab === 'feed'
                        ? 'bg-[#1B1F2A] text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <TrendingUp className="w-3 h-3 text-rose-400" />
                    <span>En Vivo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTopDrawerTab('last5')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer ${
                      topDrawerTab === 'last5'
                        ? 'bg-[#1B1F2A] text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <History className="w-3 h-3 text-[#E2BD6C]" />
                    <span>Últimas 5 Manos</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setTopDrawerTab(null)}
                  aria-label="Cerrar panel"
                  className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {isCompactLandscape && (
                <div className="px-2 py-1 rounded-lg bg-[#141720] border border-[#E2BD6C]/25 text-[10px] text-[#F3D68A] truncate">
                  Árbitro 3D: {refereeRuling}
                </div>
              )}

              {topDrawerTab === 'feed' ? (
                <div className="space-y-1.5 overflow-y-auto pr-1 max-h-[180px] sm:max-h-[240px]">
                  {gameState.actionFeed.map((item) => (
                    <div
                      key={item.id}
                      className={`text-xs leading-snug px-2.5 py-1.5 rounded-xl ${
                        item.isReferee
                          ? 'bg-[#E2BD6C]/12 border border-[#E2BD6C]/30 text-[#F3D68A]'
                          : item.highlight
                            ? 'bg-rose-950/40 border border-rose-500/25 text-slate-100'
                            : 'bg-[#151822]/80 text-slate-300'
                      }`}
                    >
                      <span className="font-semibold text-white">{item.playerName}:</span>{' '}
                      <span className="text-slate-300">{item.text}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="overflow-y-auto pr-1 max-h-[180px] sm:max-h-[240px]">
                  <RecentHandsSummary hands={currentUser?.stats.recentHands ?? []} compact />
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Arena Playfield strictly below Top Command Bar so zero overlap is guaranteed */}
      <div className="relative flex-1 min-h-0 w-full overflow-hidden">
        <div ref={mountRef} className="absolute inset-0 w-full h-full" />
        <ChipFlightOverlay flights={chipFlights} potAwards={potAwards} />
        <GoldenSparksOverlay
          burstTriggerKey={sparksBurst.key}
          originMode={sparksBurst.mode}
          potWinnerTargets={sparksBurst.targets}
        />

        {webglLost && (
          <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-b from-[#0C2F24] to-[#08090C] z-0">
            <div className="text-center px-6">
              <p className="font-display text-lg font-semibold text-white">Mesa Profesional 2D/3D</p>
              <p className="text-xs text-slate-400 mt-1">Modo de respaldo gráfico activo</p>
            </div>
          </div>
        )}

      {/* Mode Banner Badge (Fast-Fold / Spin & Go / Bubble Protection) */}
      {(activeTable.mode === 'fast_fold' ||
        activeTable.mode === 'spin_go' ||
        activeTable.bubbleProtection) && (
        <div className="absolute top-1.5 left-2.5 z-10 flex flex-wrap items-center gap-1 max-w-[240px]">
          {activeTable.mode === 'fast_fold' && (
            <span className="px-2 py-0.5 rounded-md bg-[#0B1726]/95 border border-sky-400/40 text-[10px] font-semibold text-sky-300">
              Zoom Fast-Fold
            </span>
          )}
          {activeTable.mode === 'spin_go' && (
            <span className="px-2 py-0.5 rounded-md bg-[#1C1408]/95 border border-[#E2BD6C]/50 text-[10px] font-semibold text-[#F3D68A]">
              Spin & Go {activeTable.spinMultiplier ?? 5}x · {(activeTable.prizePoolPoints ?? 5000).toLocaleString('es-ES')}
            </span>
          )}
          {activeTable.bubbleProtection && (
            <span className="px-2 py-0.5 rounded-md bg-[#0B1F16]/95 border border-emerald-400/40 text-[10px] font-semibold text-emerald-300 flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" />
              Protec. Burbuja
            </span>
          )}
        </div>
      )}

      {/* Unified Center Column: Pot, Community Cards, Insurance, Winner & Deal Action (Zero Overlap) */}
      <div
        className={`pointer-events-none absolute inset-x-0 ${
          isCompactLandscape ? 'top-[48px] gap-1 px-2' : 'top-[68px] sm:top-[72px] gap-1.5 px-4'
        } z-20 flex flex-col items-center`}
      >
        <GameTooltip
          title="Bote Total y Botes Secundarios"
          content="Muestra los puntos acumulados. Si alguien queda All-In con menos puntos, el sistema separa botes secundarios."
          side="right"
          className="pointer-events-auto inline-flex"
        >
          <motion.div
            key={pot}
            initial={{ scale: 0.96 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 420, damping: 24 }}
            className={`${
              isCompactLandscape ? 'px-2.5 py-0.5 rounded-lg gap-1.5' : 'px-3 py-1 rounded-xl gap-2'
            } bg-[#0A0C10]/96 border border-[#E2BD6C]/45 shadow-[0_10px_24px_rgba(0,0,0,0.65)] flex flex-wrap items-center justify-center cursor-help`}
          >
            <div className="flex items-center gap-1.5">
              <span className={isCompactLandscape ? 'text-[10px] text-slate-400' : 'text-[11px] font-medium text-slate-400'}>
                Bote Total
              </span>
              <span
                className={`font-mono font-bold text-[#E2BD6C] tabular-nums ${
                  isCompactLandscape ? 'text-xs' : 'text-sm sm:text-base'
                }`}
              >
                {pot.toLocaleString('es-ES')} pts
              </span>
            </div>
            {potSlices.length > 1 && (
              <div className="flex flex-wrap items-center gap-2 border-l border-white/15 pl-2.5 text-[10px] font-mono text-slate-300 tabular-nums">
                {potSlices.map((slice) => (
                  <span key={slice.id}>
                    {slice.label}: {slice.amount.toLocaleString('es-ES')}
                  </span>
                ))}
              </div>
            )}
          </motion.div>
        </GameTooltip>

        {/* Community Cards with 3D Flip & Parabolic Deal */}
        {communityCards.length > 0 && (
          <div
            className={`flex items-center justify-center ${
              isCompactLandscape ? 'gap-1 min-h-[42px]' : 'gap-1.5 min-h-[54px] sm:min-h-[68px]'
            }`}
            style={{ perspective: '900px' }}
          >
            <AnimatePresence mode="popLayout">
              {communityCards.map((card, idx) => (
                <motion.div
                  key={`${handNumber}-${card.id}`}
                  className="pointer-events-auto"
                  style={{ transformStyle: 'preserve-3d' }}
                  initial={{
                    opacity: 0,
                    y: -90,
                    x: 48,
                    scale: 0.48,
                    rotateY: 180,
                    rotateX: 24,
                    rotateZ: -10,
                  }}
                  animate={{
                    opacity: 1,
                    y: 0,
                    x: 0,
                    scale: 1,
                    rotateY: 0,
                    rotateX: 0,
                    rotateZ: 0,
                  }}
                  exit={{ opacity: 0, scale: 0.72, y: 18, rotateY: -90 }}
                  transition={{
                    type: 'spring',
                    stiffness: 290,
                    damping: 22,
                    delay: idx < 3 ? idx * 0.14 : 0.04,
                  }}
                >
                  <PlayingCard card={card} size={isCompactLandscape ? 'xs' : 'md'} interactiveTilt />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}

        {/* All-In Insurance Offer Banner */}
        {gameState.pendingInsuranceRunout && gameState.allInInsurance && (
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            className="pointer-events-auto max-w-sm w-full rounded-xl bg-[#13100A]/98 border border-[#E2BD6C] p-3 shadow-2xl space-y-2 text-center"
          >
            <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-[#F3D68A]">
              <ShieldCheck className="w-4 h-4 text-[#E2BD6C]" />
              <span>All-In Insurance Disponible</span>
            </div>
            <p className="text-[11px] text-slate-200">
              Asegura{' '}
              <strong className="text-emerald-300 font-mono">
                {gameState.allInInsurance.compensationPoints.toLocaleString('es-ES')} pts
              </strong>{' '}
              si te superan antes del River por{' '}
              <strong className="text-[#E2BD6C] font-mono">
                {gameState.allInInsurance.costPoints.toLocaleString('es-ES')} pts
              </strong>
              .
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => respondAllInInsurance(false)}
                className="py-1.5 px-3 rounded-lg bg-[#1A1D26] hover:bg-[#232836] text-xs font-semibold text-slate-300 cursor-pointer"
              >
                Correr Cartas
              </button>
              <button
                type="button"
                onClick={() => respondAllInInsurance(true)}
                className="py-1.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white cursor-pointer"
              >
                Activar Seguro
              </button>
            </div>
          </motion.div>
        )}

        {/* Dynamic Center Floating Deal Button (Wait / Showdown / Sit & Go Complete) */}
        <AnimatePresence>
          {(phase === 'waiting' || phase === 'showdown') && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: -6 }}
              transition={{ type: 'spring', stiffness: 320, damping: 24 }}
              className="pointer-events-auto flex flex-col items-center gap-1.5 mt-0.5"
            >
              {gameState.tournamentFinished && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="px-3.5 py-1.5 rounded-xl bg-[#141008]/96 border border-[#E2BD6C] text-xs text-[#F3D68A] flex items-center gap-2 shadow-2xl"
                >
                  <Trophy className="w-4 h-4 text-[#E2BD6C] shrink-0" />
                  <span>
                    {gameState.tournamentPlacement === 1
                      ? `¡Campeón Sit & Go! +${gameState.tournamentPayoutPoints.toLocaleString('es-ES')} pts`
                      : `Finalizaste en ${gameState.tournamentPlacement ?? '—'}.º puesto${
                          gameState.tournamentPayoutPoints > 0
                            ? ` · +${gameState.tournamentPayoutPoints.toLocaleString('es-ES')} pts`
                            : ''
                        }`}
                  </span>
                </motion.div>
              )}

              {phase === 'showdown' && winningHandName && !gameState.tournamentFinished && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  className="px-3 py-1 rounded-xl bg-[#0F1A15]/96 border border-emerald-400/50 text-xs text-emerald-300 flex items-center gap-1.5 shadow-xl"
                >
                  <Crown className="w-3.5 h-3.5 text-[#E2BD6C] shrink-0" />
                  <span>
                    {seats
                      .filter((s) => winnerIds.includes(s.id))
                      .map((s) => s.name)
                      .join(' y ')}{' '}
                    gana con <strong>{winningHandName}</strong>
                  </span>
                </motion.div>
              )}

              <div className="relative flex flex-wrap items-center justify-center gap-2">
                {aliveCount < 2 ? (
                  <div className="px-4 py-2.5 rounded-2xl bg-[#0D1018]/96 border border-[#E2BD6C]/45 shadow-2xl flex flex-col items-center gap-2 max-w-sm text-center">
                    <div className="text-xs font-semibold text-[#F3D68A]">
                      Sala lista · Esperando al menos 2 jugadores ({aliveCount}/{activeTable.maxPlayers})
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          copyRoomInvite(activeTable.inviteCode || activeTable.id, activeTable.name)
                        }
                        className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar Enlace ({activeTable.inviteCode ?? activeTable.id})</span>
                      </button>
                      <button
                        type="button"
                        onClick={addPlayerToTable}
                        className="px-3 py-1.5 rounded-xl bg-[#161B26] hover:bg-[#202736] border border-white/15 text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                      >
                        <UserPlus className="w-3.5 h-3.5 text-[#E2BD6C]" />
                        <span>+ Sentar Jugador</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <motion.span
                      aria-hidden="true"
                      animate={{ scale: [1, 1.1, 1], opacity: [0.4, 0.72, 0.4] }}
                      transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                      className="absolute -inset-1 rounded-2xl bg-gradient-to-r from-rose-500/45 via-[#E2BD6C]/45 to-rose-500/45 blur-md pointer-events-none"
                    />

                    <GameTooltip
                      title={centerDealLabel}
                      content="Mezcla la baraja, rota el botón Repartidor (D), cobra ciegas/antes y reparte en 3D."
                      side="bottom"
                    >
                      <motion.button
                        type="button"
                        onClick={() => onDealNewHand()}
                        animate={{ y: [0, -2, 0] }}
                        transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
                        whileHover={{ scale: 1.05, y: -2 }}
                        whileTap={{ scale: 0.95 }}
                        className={`relative overflow-hidden ${
                          isCompactLandscape ? 'px-4 py-1 text-[11px] rounded-lg' : 'px-6 py-2 text-xs sm:text-sm rounded-xl'
                        } bg-gradient-to-r from-rose-600 via-rose-500 to-rose-600 hover:from-rose-500 hover:to-rose-400 text-white font-bold border border-[#F3D68A]/45 shadow-[0_10px_28px_rgba(225,29,72,0.52)] flex items-center justify-center cursor-pointer`}
                      >
                        <span>{centerDealLabel}</span>
                      </motion.button>
                    </GameTooltip>

                    {rabbitHuntAvailable && (
                      <GameTooltip
                        title="Rabbit Hunting"
                        content="Revela qué cartas comunitarias habrían salido si la mano hubiera continuado hasta el River."
                        side="bottom"
                      >
                        <motion.button
                          type="button"
                          whileHover={{ scale: 1.04 }}
                          whileTap={{ scale: 0.96 }}
                          onClick={triggerRabbitHunt}
                          className={`relative ${
                            isCompactLandscape ? 'px-2.5 py-1 text-[10px] rounded-lg' : 'px-3 py-2 text-xs rounded-xl'
                          } bg-[#141720]/96 hover:bg-[#1E2332] border border-[#E2BD6C]/50 text-[#F3D68A] font-semibold flex items-center gap-1.5 cursor-pointer shadow-xl`}
                        >
                          <Rabbit className="w-3.5 h-3.5 text-[#E2BD6C]" />
                          <span>Rabbit Hunt</span>
                        </motion.button>
                      </GameTooltip>
                    )}
                  </>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Left: Chat/Voz ONLY */}
      <div
        className={`absolute ${
          isCompactLandscape ? 'bottom-1.5 left-1.5' : 'bottom-[208px] sm:bottom-3 left-2 sm:left-3'
        } z-20 flex items-center`}
      >
        <GameTooltip
          title="Voz y Chat de Mesa"
          content="Envía reacciones rápidas o activa el modo voz con filtro antitoxicidad automático."
          side="right"
        >
          <button
            type="button"
            onClick={() => setShowChatDrawer((v) => !v)}
            className={`${
              isCompactLandscape ? 'p-2 rounded-lg' : 'px-2.5 sm:px-3 py-2 rounded-xl'
            } border text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-lg ${
              showChatDrawer
                ? 'bg-rose-600 border-rose-400 text-white'
                : 'bg-[#0A0C10]/95 border-white/15 text-slate-200 hover:border-white/30'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            {!isCompactLandscape && <span className="hidden sm:inline">Chat/Voz</span>}
          </button>
        </GameTooltip>
      </div>

      {/* Bottom Right of Table Window: Floating Dock with Controls (Mesa, Multi-Table, +, SnapCam) */}
      <div
        className={`absolute ${
          isCompactLandscape
            ? 'bottom-1.5 right-1.5 flex-row items-center gap-1'
            : 'bottom-[208px] sm:bottom-2.5 right-2 sm:right-3 flex-col items-end gap-1.5'
        } z-20 flex transition-all`}
      >
        {/* Multi-Table Mini Switcher + Add Table "+" */}
        <div className="flex items-center gap-1">
          {!isCompactLandscape && (
            <div className="flex items-center gap-1.5 max-w-[220px] sm:max-w-[300px] overflow-x-auto pb-0.5">
              {openTableSummaries.map((item) => {
                const isCurrent = item.table.id === activeTable.id;
                return (
                  <div
                    key={item.table.id}
                    onClick={() => switchOpenTable(item.table.id)}
                    className={`relative flex items-center gap-1 pl-2 pr-1 py-1 rounded-xl border text-[11px] transition-all cursor-pointer shrink-0 shadow-lg ${
                      isCurrent
                        ? 'bg-[#123326]/95 border-[#E2BD6C]/80 text-white shadow-[0_0_14px_rgba(226,189,108,0.25)]'
                        : 'bg-[#0A0C10]/94 border-white/15 text-slate-300 hover:border-white/30'
                    }`}
                  >
                    {item.humanCards.length >= 2 ? (
                      <span className="font-mono font-bold text-[10px] flex items-center gap-0.5">
                        {item.humanCards.slice(0, 2).map((c) => (
                          <span
                            key={c.id}
                            className={`px-1 rounded bg-white text-[10px] leading-tight ${
                              isRedSuit(c.suit) ? 'text-rose-600' : 'text-slate-900'
                            }`}
                          >
                            {formatRank(c.rank)}
                            {suitSymbol(c.suit)}
                          </span>
                        ))}
                      </span>
                    ) : (
                      <span className="text-[11px] font-medium truncate max-w-[68px]">
                        {item.table.name.split(' ')[0]}
                      </span>
                    )}

                    {item.isHumanTurn && !isCurrent && (
                      <span
                        title="Es tu turno en esta mesa"
                        className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"
                      />
                    )}

                    {openTableSummaries.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          closeOpenTable(item.table.id);
                        }}
                        aria-label="Cerrar mesa"
                        className="p-0.5 text-slate-400 hover:text-white cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <GameTooltip
            title="Abrir Otra Mesa (Multi-Mesa)"
            content="Abre hasta 4 mesas simultáneas y cambia entre ellas con un toque."
            side="top"
            align="right"
          >
            <button
              type="button"
              onClick={addQuickMultiTable}
              aria-label="Abrir mesa adicional"
              className={`${
                isCompactLandscape ? 'w-7 h-7 rounded-lg' : 'w-8 h-8 rounded-xl'
              } bg-[#0A0C10]/95 hover:bg-[#191D29] border border-white/15 text-slate-200 flex items-center justify-center cursor-pointer shrink-0 shadow-lg`}
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </GameTooltip>
        </div>

        {/* Floating Action Icons Row (Mesa & SnapCam) */}
        <div className="flex items-center gap-1">
          <GameTooltip
            title="Personalizar Mesa y Motor"
            content="Cambia entre 5 tapetes 3D, iluminación Neón RGB, velocidad, atajos de teclado y vibración háptica."
            side="top"
            align="right"
          >
            <button
              type="button"
              onClick={() => setShowCustomModal(true)}
              aria-label="Configurar Mesa"
              className={`${
                isCompactLandscape ? 'w-7 h-7 rounded-lg' : 'w-9 h-9 rounded-xl'
              } bg-[#0A0C10]/95 hover:bg-[#181C28] border border-white/15 text-[#E2BD6C] flex items-center justify-center cursor-pointer shadow-lg transition-transform hover:-translate-y-0.5`}
            >
              <Sliders className={isCompactLandscape ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
            </button>
          </GameTooltip>

          <GameTooltip
            title="SnapCam"
            content="Toma una instantánea PNG de la mesa 3D actual con tus cartas y bote."
            side="top"
            align="right"
          >
            <button
              type="button"
              onClick={handleSnapCam}
              aria-label="Capturar SnapCam"
              className={`${
                isCompactLandscape ? 'w-7 h-7 rounded-lg' : 'w-9 h-9 rounded-xl'
              } bg-[#0A0C10]/95 hover:bg-[#181C28] border border-white/15 text-[#E2BD6C] flex items-center justify-center cursor-pointer shadow-lg transition-transform hover:-translate-y-0.5`}
            >
              <Aperture className={isCompactLandscape ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
            </button>
          </GameTooltip>
        </div>
      </div>

      {/* Collapsible Table Voice & Chat Drawer */}
      <AnimatePresence>
        {showChatDrawer && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className={`absolute ${
              isCompactLandscape ? 'bottom-11 left-1.5' : 'bottom-[252px] sm:bottom-14 left-2 sm:left-3'
            } z-30 w-72 max-w-[calc(100%-16px)] rounded-xl bg-[#0B0D13]/98 border border-white/15 p-3 shadow-2xl space-y-2.5`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white">Chat y Voz en Mesa</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => updatePreferences({ voiceModeEnabled: !preferences.voiceModeEnabled })}
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold flex items-center gap-1 cursor-pointer ${
                    preferences.voiceModeEnabled
                      ? 'bg-emerald-600/25 text-emerald-300 border border-emerald-500/40'
                      : 'bg-[#161922] text-slate-400'
                  }`}
                >
                  {preferences.voiceModeEnabled ? (
                    <Mic className="w-3 h-3" />
                  ) : (
                    <MicOff className="w-3 h-3" />
                  )}
                  <span>Voz</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowChatDrawer(false)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1">
              {QUICK_CHAT_PHRASES.map((phrase) => (
                <button
                  key={phrase}
                  type="button"
                  onClick={() => sendTableChat(phrase)}
                  className="px-2 py-0.5 rounded bg-[#161A24] hover:bg-[#222736] text-[10px] text-slate-200 cursor-pointer"
                >
                  {phrase}
                </button>
              ))}
            </div>

            <div className="max-h-28 overflow-y-auto space-y-1 pr-1">
              {chatMessages.length === 0 ? (
                <p className="text-[11px] text-slate-500">Filtro antitoxicidad activo. Envía un saludo.</p>
              ) : (
                chatMessages.map((m) => (
                  <div key={m.id} className="text-[11px] leading-snug text-slate-200">
                    <span className="font-semibold" style={{ color: m.senderColor }}>
                      {m.senderName}:
                    </span>{' '}
                    <span>{m.text}</span>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleChatSubmit} className="flex items-center gap-1.5">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Mensaje (filtro activo)..."
                className="flex-1 rounded-lg bg-[#07090D] border border-white/10 px-2.5 py-1.5 text-xs text-white focus:border-[#E2BD6C] focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Enviar mensaje"
                className="p-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Seat Overlays with Integrated Smart HUD, 3D Tilt Cards & Side-by-Side Bet Console */}
      {seats.map((seat) => {
        const isTurn = activeSeatIndex === seat.seatIndex && phase !== 'waiting' && phase !== 'showdown';
        const isDealer = dealerSeatIndex === seat.seatIndex && handNumber > 0;
        const isWinner = winnerIds.includes(seat.id) && phase === 'showdown';
        const showCardsFaceUp = seat.isHuman || (phase === 'showdown' && !seat.folded);
        const totalLen = Math.max(1, seats.length);
        const visualIdx = (seat.seatIndex - localHumanSeatIndex + totalLen) % totalLen;
        const posStyle = getSeatOverlayPosition(visualIdx, seats.length, isCompactLandscape);
        const humanCardSize = isCompactLandscape ? 'xs' : seat.cards.length >= 3 ? 'sm' : 'md';
        const showHudPopover = inspectedHudSeatId === seat.id;

        if (seat.isHuman) {
          return (
            <div
              key={seat.id}
              className={`absolute ${
                isCompactLandscape
                  ? 'bottom-1 left-1/2 -translate-x-1/2 flex-row items-end gap-1.5 w-auto max-w-[calc(100%-116px)]'
                  : 'bottom-2 left-1/2 -translate-x-1/2 flex-col sm:flex-row items-center sm:items-end gap-1.5 sm:gap-2 w-[calc(100%-16px)] sm:w-auto max-w-[390px] sm:max-w-[calc(100%-210px)]'
              } z-20 flex justify-center`}
            >
              {/* Human Seat Cards + Player Card */}
              <div className="flex flex-col items-center gap-0.5 shrink-0">
                {!isCompactLandscape &&
                  !seat.folded &&
                  phase !== 'waiting' &&
                  humanHandEval &&
                  humanHandEval.category >= 4 && (
                    <motion.div
                      key={`premium-badge-${handNumber}-${humanHandEval.category}`}
                      initial={{ opacity: 0, y: 8, scale: 0.92 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      className="px-2 py-0.5 rounded-lg bg-[#141008]/95 border border-[#E2BD6C]/60 text-[10px] font-semibold text-[#F3D68A] flex items-center gap-1 shadow-[0_6px_18px_rgba(226,189,108,0.28)]"
                    >
                      <Sparkles className="w-3 h-3 text-[#E2BD6C] shrink-0" />
                      <span>Mano Premium · {humanHandEval.name}</span>
                    </motion.div>
                  )}

                {seat.cards.length > 0 && (
                  <div className={`flex items-center ${isCompactLandscape ? 'gap-1' : 'gap-1.5'}`}>
                    <AnimatePresence mode="popLayout">
                      {seat.cards.map((c, cIdx) => (
                        <motion.div
                          key={`${handNumber}-${c.id}`}
                          initial={{
                            opacity: 0,
                            y: -120,
                            x: 30,
                            scale: 0.45,
                            rotate: cIdx === 0 ? -16 : 14,
                          }}
                          animate={{
                            opacity: seat.folded ? 0.45 : 1,
                            y: isWinner ? -6 : 0,
                            x: 0,
                            scale: 1,
                            rotate: 0,
                          }}
                          exit={{ opacity: 0, scale: 0.7 }}
                          transition={{
                            type: 'spring',
                            stiffness: 340,
                            damping: 23,
                            delay: seat.seatIndex * 0.065 + cIdx * 0.09,
                          }}
                        >
                          <PlayingCard
                            card={c}
                            faceDown={!showCardsFaceUp}
                            size={humanCardSize}
                            dimmed={seat.folded}
                            highlight={isWinner}
                            interactiveTilt={showCardsFaceUp && !seat.folded}
                          />
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                )}

                <div className="relative">
                  {showHudPopover && seat.hud && (
                    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 w-44 rounded-xl bg-[#0A0C10]/98 border border-[#E2BD6C]/50 p-2.5 shadow-2xl z-30 text-[10px] space-y-1">
                      <div className="flex items-center justify-between font-bold text-[#F3D68A]">
                        <span>Smart HUD · {seat.name.split(' ')[0]}</span>
                        <button
                          type="button"
                          onClick={() => setInspectedHudSeatId(null)}
                          className="text-slate-400 hover:text-white cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-1 font-mono text-slate-200">
                        <span>VPIP: {seat.hud.vpip}%</span>
                        <span>PFR: {seat.hud.pfr}%</span>
                        <span>3-Bet: {seat.hud.threeBet}%</span>
                        <span>AF: {seat.hud.af}</span>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setInspectedHudSeatId((cur) => (cur === seat.id ? null : seat.id))}
                    title="Clic para abrir Smart HUD (VPIP, PFR, 3-Bet, AF)"
                    className={`text-left ${
                      isCompactLandscape
                        ? 'min-w-[102px] max-w-[122px] rounded-lg px-2 py-1'
                        : 'min-w-[132px] sm:min-w-[146px] max-w-[172px] rounded-xl px-2.5 py-1.5'
                    } border transition-colors cursor-pointer ${
                      seat.isEliminated
                        ? 'bg-[#0C0E13]/85 border-white/8 opacity-40'
                        : isWinner
                          ? 'bg-[#101C16]/96 border-emerald-400 shadow-[0_0_24px_rgba(16,185,129,0.3)]'
                          : isTurn
                            ? 'bg-[#1A1318]/96 border-[#E2BD6C] shadow-[0_0_20px_rgba(226,189,108,0.22)]'
                            : 'bg-[#0F1117]/94 border-white/14 hover:border-white/30'
                    } ${seat.folded && !seat.isEliminated ? 'opacity-55' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <div className={`relative ${isCompactLandscape ? 'w-5 h-5' : 'w-6 h-6'} shrink-0 flex items-center justify-center`}>
                          {isTurn && !seat.isEliminated && (
                            <svg
                              viewBox="0 0 28 28"
                              className={`absolute inset-0 ${isCompactLandscape ? 'w-5 h-5' : 'w-6 h-6'} -rotate-90`}
                              aria-hidden="true"
                            >
                              <circle
                                cx="14"
                                cy="14"
                                r="12"
                                fill="none"
                                stroke="rgba(255,255,255,0.14)"
                                strokeWidth="2"
                              />
                              <circle
                                cx="14"
                                cy="14"
                                r="12"
                                fill="none"
                                stroke="#E2BD6C"
                                strokeWidth="2"
                                strokeDasharray={75.4}
                                strokeDashoffset={
                                  75.4 * (1 - Math.max(0, Math.min(1, turnSecondsLeft / turnMaxSeconds)))
                                }
                                strokeLinecap="round"
                              />
                            </svg>
                          )}
                          <div
                            className={`${isCompactLandscape ? 'w-4 h-4 text-[8px]' : 'w-5 h-5 text-[9px]'} rounded-full flex items-center justify-center font-bold text-white`}
                            style={{ backgroundColor: seat.avatarColor }}
                          >
                            {seat.initials}
                          </div>
                        </div>
                        <span className={`${isCompactLandscape ? 'text-[10px]' : 'text-xs'} font-semibold text-white truncate`}>
                          {seat.name}
                        </span>
                      </div>

                      {isDealer && !seat.isEliminated && (
                        <span className="w-3.5 h-3.5 rounded-full bg-[#E2BD6C] text-slate-950 text-[8px] font-bold flex items-center justify-center shrink-0">
                          D
                        </span>
                      )}
                    </div>

                    <div className={`mt-0.5 flex items-center justify-between gap-1 ${isCompactLandscape ? 'text-[10px]' : 'text-[11px]'}`}>
                      <span className="font-mono font-semibold text-slate-200 tabular-nums">
                        {seat.isEliminated ? 'ELIM.' : `${seat.points.toLocaleString('es-ES')} pts`}
                      </span>
                      {seat.currentBet > 0 && !seat.isEliminated && (
                        <span className="font-mono text-[#E2BD6C] tabular-nums">+{seat.currentBet}</span>
                      )}
                    </div>

                    {!isCompactLandscape && seat.hud && !seat.isEliminated && (
                      <div className="mt-0.5 flex items-center justify-between text-[9px] font-mono text-slate-400">
                        <span>VP {seat.hud.vpip}</span>
                        <span>PF {seat.hud.pfr}</span>
                        <span>AF {seat.hud.af}</span>
                      </div>
                    )}

                    {seat.lastActionLabel && !seat.isEliminated && (
                      <div className="mt-0.5 text-[9px] font-medium text-emerald-300 truncate">
                        {seat.lastActionLabel}
                      </div>
                    )}
                  </button>
                </div>
              </div>

              {/* Relocated Selector de Fichas y Apuesta directly beside Human Player Window */}
              <TableBettingConsole
                raiseTargetRef={raiseTargetRef}
                compactLandscape={isCompactLandscape}
              />
            </div>
          );
        }

        const isTopCenterSeat =
          (seats.length === 2 && visualIdx === 1) ||
          (seats.length >= 4 && seats.length <= 6 && visualIdx === 3) ||
          (seats.length === 7 && (visualIdx === 3 || visualIdx === 4)) ||
          (seats.length >= 8 && (visualIdx === 4 || visualIdx === 5));
        const isLeftSideSeat =
          (seats.length === 3 && visualIdx === 1) ||
          (seats.length >= 4 && seats.length <= 7 && (visualIdx === 1 || visualIdx === 2)) ||
          (seats.length >= 8 && (visualIdx === 1 || visualIdx === 2 || visualIdx === 3));
        const isRightSideSeat =
          (seats.length === 3 && visualIdx === 2) ||
          (seats.length >= 4 && seats.length <= 6 && (visualIdx === 4 || visualIdx === 5)) ||
          (seats.length === 7 && (visualIdx === 5 || visualIdx === 6)) ||
          (seats.length === 8 && (visualIdx === 6 || visualIdx === 7)) ||
          (seats.length >= 9 && (visualIdx === 6 || visualIdx === 7 || visualIdx === 8));

        const hudPopoverPos = isTopCenterSeat
          ? 'top-full left-1/2 -translate-x-1/2 mt-1.5'
          : isLeftSideSeat
            ? 'bottom-full left-0 mb-1.5'
            : isRightSideSeat
              ? 'bottom-full right-0 mb-1.5'
              : 'bottom-full left-1/2 -translate-x-1/2 mb-1.5';

        return (
          <div
            key={seat.id}
            style={posStyle}
            className={`absolute z-10 flex items-center ${isCompactLandscape ? 'gap-1' : 'gap-1.5'} ${
              isRightSideSeat
                ? 'flex-row-reverse'
                : 'flex-row'
            }`}
          >
            {seat.cards.length > 0 && (
              <div
                className={`flex items-center shrink-0 ${
                  seat.cards.length >= 3 ? '-space-x-3' : isCompactLandscape ? '-space-x-2' : '-space-x-1.5'
                }`}
              >
                <AnimatePresence mode="popLayout">
                  {seat.cards.map((c, cIdx) => (
                    <motion.div
                      key={`${handNumber}-${c.id}-${showCardsFaceUp ? 'up' : 'dn'}`}
                      style={{ transformStyle: 'preserve-3d' }}
                      initial={{
                        opacity: 0,
                        y: -30,
                        x: 0,
                        scale: 0.45,
                        rotateY: showCardsFaceUp ? 180 : 0,
                        rotate: cIdx === 0 ? -16 : 14,
                      }}
                      animate={{
                        opacity: seat.folded ? 0.45 : 1,
                        y: isWinner ? -4 : 0,
                        x: 0,
                        scale: isWinner ? 1.06 : 1,
                        rotateY: 0,
                        rotate: 0,
                      }}
                      exit={{ opacity: 0, scale: 0.7 }}
                      transition={{
                        type: 'spring',
                        stiffness: 340,
                        damping: 23,
                        delay: seat.seatIndex * 0.055 + cIdx * 0.08,
                      }}
                    >
                      <PlayingCard
                        card={c}
                        faceDown={!showCardsFaceUp}
                        size="xs"
                        dimmed={seat.folded}
                        highlight={isWinner}
                        interactiveTilt={showCardsFaceUp && !seat.folded}
                        revealGlint={showCardsFaceUp}
                      />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}

            <div className="relative">
              {/* Smart HUD Popover on Click (Margin-Safe Alignment) */}
              {showHudPopover && seat.hud && (
                <div
                  className={`absolute ${hudPopoverPos} w-44 rounded-xl bg-[#0A0C10]/98 border border-[#E2BD6C]/50 p-2.5 shadow-2xl z-30 text-[10px] space-y-1`}
                >
                  <div className="flex items-center justify-between font-bold text-[#F3D68A]">
                    <span>Smart HUD · {seat.name.split(' ')[0]}</span>
                    <button
                      type="button"
                      onClick={() => setInspectedHudSeatId(null)}
                      className="text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1 font-mono text-slate-200">
                    <span>VPIP: {seat.hud.vpip}%</span>
                    <span>PFR: {seat.hud.pfr}%</span>
                    <span>3-Bet: {seat.hud.threeBet}%</span>
                    <span>AF: {seat.hud.af}</span>
                  </div>
                  {seat.botStyle && (
                    <div className="text-slate-400 pt-0.5 border-t border-white/10">
                      Perfil: {seat.botStyle}
                    </div>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => setInspectedHudSeatId((cur) => (cur === seat.id ? null : seat.id))}
                title="Clic para abrir Smart HUD (VPIP, PFR, 3-Bet, AF)"
                className={`text-left ${
                  isCompactLandscape
                    ? 'min-w-[94px] max-w-[116px] rounded-lg px-1.5 py-0.5'
                    : 'min-w-[120px] sm:min-w-[144px] max-w-[172px] rounded-xl px-2 py-1'
                } border transition-colors cursor-pointer ${
                  seat.isEliminated
                    ? 'bg-[#0C0E13]/85 border-white/8 opacity-40'
                    : isWinner
                      ? 'bg-[#101C16]/96 border-emerald-400 shadow-[0_0_24px_rgba(16,185,129,0.3)]'
                      : isTurn
                        ? 'bg-[#1A1318]/96 border-[#E2BD6C] shadow-[0_0_20px_rgba(226,189,108,0.22)]'
                        : 'bg-[#0F1117]/94 border-white/12 hover:border-white/25'
                } ${seat.folded && !seat.isEliminated ? 'opacity-55' : ''}`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <div className={`relative ${isCompactLandscape ? 'w-4 h-4' : 'w-6 h-6'} shrink-0 flex items-center justify-center`}>
                      {isTurn && !seat.isEliminated && (
                        <svg
                          viewBox="0 0 28 28"
                          className={`absolute inset-0 ${isCompactLandscape ? 'w-4 h-4' : 'w-6 h-6'} -rotate-90`}
                          aria-hidden="true"
                        >
                          <circle
                            cx="14"
                            cy="14"
                            r="12"
                            fill="none"
                            stroke="rgba(255,255,255,0.14)"
                            strokeWidth="2"
                          />
                          <circle
                            cx="14"
                            cy="14"
                            r="12"
                            fill="none"
                            stroke={seat.isHuman ? '#E2BD6C' : '#E11D48'}
                            strokeWidth="2"
                            strokeDasharray={75.4}
                            strokeDashoffset={
                              seat.isHuman
                                ? 75.4 * (1 - Math.max(0, Math.min(1, turnSecondsLeft / turnMaxSeconds)))
                                : 18
                            }
                            strokeLinecap="round"
                          />
                        </svg>
                      )}
                      <div
                        className={`${isCompactLandscape ? 'w-3.5 h-3.5 text-[7px]' : 'w-5 h-5 text-[9px]'} rounded-full flex items-center justify-center font-bold text-white`}
                        style={{ backgroundColor: seat.avatarColor }}
                      >
                        {seat.initials}
                      </div>
                    </div>
                    <span className={`${isCompactLandscape ? 'text-[10px]' : 'text-xs'} font-semibold text-white truncate`}>
                      {seat.name}
                    </span>
                    {seat.isRealPlayer && !seat.isHuman && (
                      <span className="px-1 py-0.2 rounded bg-emerald-500/20 text-emerald-300 text-[8px] font-bold uppercase shrink-0">
                        Real
                      </span>
                    )}
                  </div>

                  {isDealer && !seat.isEliminated && (
                    <span className="w-3.5 h-3.5 rounded-full bg-[#E2BD6C] text-slate-950 text-[8px] font-bold flex items-center justify-center shrink-0">
                      D
                    </span>
                  )}
                </div>

                <div className={`mt-0.5 flex items-center justify-between gap-1 ${isCompactLandscape ? 'text-[10px]' : 'text-[11px]'}`}>
                  <span className="font-mono font-semibold text-slate-200 tabular-nums">
                    {seat.isEliminated ? 'ELIM.' : `${seat.points.toLocaleString('es-ES')} pts`}
                  </span>
                  {seat.currentBet > 0 && !seat.isEliminated && (
                    <span className="font-mono text-[#E2BD6C] tabular-nums">+{seat.currentBet}</span>
                  )}
                </div>

                {/* Compact Integrated Smart HUD Line */}
                {!isCompactLandscape && seat.hud && !seat.isEliminated && (
                  <div className="mt-0.5 flex items-center justify-between text-[9px] font-mono text-slate-400">
                    <span>VP {seat.hud.vpip}</span>
                    <span>PF {seat.hud.pfr}</span>
                    <span>AF {seat.hud.af}</span>
                  </div>
                )}

                {seat.lastActionLabel && !seat.isEliminated && (
                  <div className="mt-0.5 text-[9px] font-medium text-emerald-300 truncate">
                    {seat.lastActionLabel}
                  </div>
                )}

                {isTurn && seat.isHuman && !seat.isEliminated && (
                  <div className="mt-1 w-full h-1 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-[#E2BD6C] transition-all duration-700"
                      style={{ width: `${Math.max(0, (turnSecondsLeft / turnMaxSeconds) * 100)}%` }}
                    />
                  </div>
                )}
              </button>
            </div>
          </div>
        );
      })}
      </div>

      {/* Modals */}
      <TableCustomizationModal
        open={showCustomModal}
        onClose={() => setShowCustomModal(false)}
        preferences={preferences}
        onUpdatePreferences={updatePreferences}
      />

      <CardSqueezeModal
        card={gameState.pendingSqueezeCard}
        onRevealComplete={completeCardSqueeze}
      />
    </div>
  );
};
