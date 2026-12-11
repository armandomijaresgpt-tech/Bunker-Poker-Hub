import * as THREE from 'three';

// ---------------------------------------------------------------------------
// 1. Three.js 3D Particle System for Community Card Dealing & Flipping
// ---------------------------------------------------------------------------
export interface CardSparkSystem3D {
  points: THREE.Points;
  emitTrail: (x: number, y: number, z: number, hexColor?: number) => void;
  emitBurst: (
    x: number,
    y: number,
    z: number,
    count: number,
    primaryHex?: number,
    secondaryHex?: number
  ) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

function createSparkSpriteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 31);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.25, 'rgba(255, 240, 190, 0.92)');
  grad.addColorStop(0.6, 'rgba(226, 189, 108, 0.35)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const _tmpColor = new THREE.Color();

export function createCardSparkSystem3D(maxParticles = 240): CardSparkSystem3D {
  const positions = new Float32Array(maxParticles * 3);
  const colors = new Float32Array(maxParticles * 3);

  const vx = new Float32Array(maxParticles);
  const vy = new Float32Array(maxParticles);
  const vz = new Float32Array(maxParticles);
  const age = new Float32Array(maxParticles);
  const maxLife = new Float32Array(maxParticles);
  const baseR = new Float32Array(maxParticles);
  const baseG = new Float32Array(maxParticles);
  const baseB = new Float32Array(maxParticles);

  for (let i = 0; i < maxParticles; i++) {
    positions[i * 3 + 1] = -999;
    maxLife[i] = 0;
  }

  const geometry = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(positions, 3);
  const colAttr = new THREE.BufferAttribute(colors, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  colAttr.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', posAttr);
  geometry.setAttribute('color', colAttr);

  const sparkTex = createSparkSpriteTexture();
  const material = new THREE.PointsMaterial({
    size: 0.24,
    map: sparkTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;

  let cursor = 0;

  const spawnOne = (
    x: number,
    y: number,
    z: number,
    velX: number,
    velY: number,
    velZ: number,
    lifeSec: number,
    hex: number
  ) => {
    const idx = cursor;
    cursor = (cursor + 1) % maxParticles;

    positions[idx * 3] = x;
    positions[idx * 3 + 1] = y;
    positions[idx * 3 + 2] = z;

    vx[idx] = velX;
    vy[idx] = velY;
    vz[idx] = velZ;
    age[idx] = 0;
    maxLife[idx] = lifeSec;

    _tmpColor.setHex(hex);
    baseR[idx] = _tmpColor.r;
    baseG[idx] = _tmpColor.g;
    baseB[idx] = _tmpColor.b;
    colors[idx * 3] = _tmpColor.r;
    colors[idx * 3 + 1] = _tmpColor.g;
    colors[idx * 3 + 2] = _tmpColor.b;
  };

  return {
    points,
    emitTrail(x, y, z, hexColor = 0xf3d68a) {
      for (let k = 0; k < 2; k++) {
        spawnOne(
          x + (Math.random() - 0.5) * 0.14,
          y + (Math.random() - 0.5) * 0.08,
          z + (Math.random() - 0.5) * 0.14,
          (Math.random() - 0.5) * 0.45,
          0.35 + Math.random() * 0.65,
          (Math.random() - 0.5) * 0.45,
          0.32 + Math.random() * 0.25,
          hexColor
        );
      }
    },
    emitBurst(x, y, z, count, primaryHex = 0xf3d68a, secondaryHex = 0xffe4a0) {
      for (let k = 0; k < count; k++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 0.6 + Math.random() * 1.85;
        spawnOne(
          x + (Math.random() - 0.5) * 0.18,
          y + Math.random() * 0.08,
          z + (Math.random() - 0.5) * 0.22,
          Math.cos(ang) * spd,
          1.15 + Math.random() * 1.9,
          Math.sin(ang) * spd,
          0.52 + Math.random() * 0.45,
          k % 3 === 0 ? secondaryHex : primaryHex
        );
      }
    },
    update(dt) {
      let anyActive = false;
      const drag = Math.pow(0.18, dt);
      for (let i = 0; i < maxParticles; i++) {
        const ml = maxLife[i];
        if (ml <= 0) continue;
        anyActive = true;
        age[i] += dt;
        if (age[i] >= ml) {
          maxLife[i] = 0;
          positions[i * 3 + 1] = -999;
          colors[i * 3] = 0;
          colors[i * 3 + 1] = 0;
          colors[i * 3 + 2] = 0;
          continue;
        }

        vx[i] *= drag;
        vz[i] *= drag;
        vy[i] = vy[i] * drag - 3.2 * dt;

        positions[i * 3] += vx[i] * dt;
        positions[i * 3 + 1] += vy[i] * dt;
        positions[i * 3 + 2] += vz[i] * dt;

        const fade = Math.pow(Math.max(0, 1 - age[i] / ml), 1.35);
        colors[i * 3] = baseR[i] * fade;
        colors[i * 3 + 1] = baseG[i] * fade;
        colors[i * 3 + 2] = baseB[i] * fade;
      }

      if (anyActive) {
        posAttr.needsUpdate = true;
        colAttr.needsUpdate = true;
      }
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      sparkTex.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// 2. Composite 3D Seated Casino Player Avatars (Customizable VIP Rig Pool x 9)
// ---------------------------------------------------------------------------
import type { AvatarCustomizationConfig } from '../types/poker';

export interface PlayerAvatarRig {
  root: THREE.Group;
  upperBodyGroup: THREE.Group;
  headGroup: THREE.Group;
  rightArmGroup: THREE.Group;
  leftArmGroup: THREE.Group;
  chairBackMesh: THREE.Mesh;
  hairMesh: THREE.Mesh;
  fedoraGroup: THREE.Group;
  capGroup: THREE.Group;
  sunglassesMesh: THREE.Mesh;
  goldFramesGroup: THREE.Group;
  tieMesh: THREE.Mesh;
  bowtieGroup: THREE.Group;
  goldWatchGroup: THREE.Group;
  goldChainMesh: THREE.Mesh;
  tieMat: THREE.MeshStandardMaterial;
  lapelMat: THREE.MeshStandardMaterial;
  jacketMat: THREE.MeshStandardMaterial;
  statusRing: THREE.Mesh;
  statusRingMat: THREE.MeshBasicMaterial;
  targetX: number;
  targetZ: number;
  targetRotY: number;
  targetScale: number;
  isHuman: boolean;
  isTurn: boolean;
  isWinner: boolean;
  isFolded: boolean;
  isEliminated: boolean;
}

export interface PlayerAvatarPool {
  group: THREE.Group;
  rigs: PlayerAvatarRig[];
  dispose: () => void;
}

const SKIN_TONES = [
  0xdcb598, 0xc89a78, 0xf0cbb0, 0x9b6b4d, 0xe2ba9d, 0xb88463, 0xe8c4a8, 0x8d5f44, 0xd4a684,
];
const HAIR_TONES = [
  0x181517, 0x3b2618, 0x101319, 0x5c3c24, 0x221b18, 0x14171d, 0x6f4b2b, 0x201c1a, 0x38281c,
];
const MIXED_JACKET_TONES = [
  0x1a1e2b, 0x541122, 0x123029, 0x281e1b, 0x172438, 0x3d1428, 0x163125, 0x2a2334, 0x231d19,
];

const SUIT_THEME_HEX: Record<AvatarCustomizationConfig['suitTheme'], number> = {
  mixed: 0x1a1e2b,
  midnight: 0x131621,
  crimson_velvet: 0x5e0f22,
  emerald_vip: 0x0e382b,
  gold_tux: 0xd4c3a3,
};

export const AVATAR_BASE_SCALE = 1.22;

export function applyAvatarCustomization(
  rig: PlayerAvatarRig,
  seatIndex: number,
  avatarColor: string,
  config?: AvatarCustomizationConfig
): void {
  const cfg: AvatarCustomizationConfig = config ?? {
    hatStyle: 'mixed',
    eyewearStyle: 'mixed',
    suitTheme: 'mixed',
    accessory: 'gold_watch',
    scale: 1.08,
  };

  // 1. Suit / Jacket Theme
  if (cfg.suitTheme === 'mixed') {
    rig.jacketMat.color.setHex(MIXED_JACKET_TONES[seatIndex % MIXED_JACKET_TONES.length]);
  } else {
    rig.jacketMat.color.setHex(SUIT_THEME_HEX[cfg.suitTheme]);
  }

  // 2. Headwear (Fedora / Cap / Hair)
  let resolvedHat: 'fedora' | 'cap' | 'none';
  if (cfg.hatStyle === 'mixed') {
    const mod = seatIndex % 4;
    resolvedHat = mod === 1 ? 'fedora' : mod === 2 ? 'cap' : 'none';
  } else {
    resolvedHat = cfg.hatStyle;
  }
  rig.fedoraGroup.visible = resolvedHat === 'fedora';
  rig.capGroup.visible = resolvedHat === 'cap';
  rig.hairMesh.visible = resolvedHat === 'none';

  // 3. Eyewear (Sunglasses / Gold Frames / None)
  let resolvedEye: 'sunglasses' | 'gold_frames' | 'none';
  if (cfg.eyewearStyle === 'mixed') {
    const mod = seatIndex % 3;
    resolvedEye = mod === 0 ? 'sunglasses' : mod === 1 ? 'gold_frames' : 'none';
  } else {
    resolvedEye = cfg.eyewearStyle;
  }
  rig.sunglassesMesh.visible = resolvedEye === 'sunglasses';
  rig.goldFramesGroup.visible = resolvedEye === 'gold_frames';

  // 4. VIP Accessories (Gold Watch, Bowtie + Gold Pin, Chain)
  const acc = cfg.accessory;
  const useBowtie = acc === 'bowtie_gold' || acc === 'all';
  rig.tieMesh.visible = !useBowtie;
  rig.bowtieGroup.visible = useBowtie;
  rig.goldWatchGroup.visible = acc === 'gold_watch' || acc === 'all';
  rig.goldChainMesh.visible = acc === 'all';

  if (acc === 'bowtie_gold' || acc === 'all') {
    rig.lapelMat.color.setHex(0xf3d68a);
    rig.tieMat.color.setHex(acc === 'all' ? 0xe2bd6c : 0xe11d48);
  } else {
    rig.lapelMat.color.set(avatarColor);
    rig.tieMat.color.set(avatarColor);
  }

  // 5. Scale multiplier on top of elevated base proportion
  const userScale = Math.max(0.85, Math.min(1.4, cfg.scale ?? 1.08));
  rig.targetScale = AVATAR_BASE_SCALE * userScale;
}

export function createPlayerAvatarPool(): PlayerAvatarPool {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  // Shared Geometries across the 9 pooled seated avatars (taller bar-height casino seats)
  const chairBaseGeo = new THREE.CylinderGeometry(0.42, 0.46, 0.06, 20);
  const chairStemGeo = new THREE.CylinderGeometry(0.072, 0.09, 1.04, 14);
  const cushionGeo = new THREE.CylinderGeometry(0.38, 0.36, 0.12, 20);
  const backrestGeo = new THREE.CylinderGeometry(
    0.42,
    0.38,
    0.64,
    18,
    1,
    true,
    Math.PI * 0.68,
    Math.PI * 0.64
  );
  const thighGeo = new THREE.CapsuleGeometry(0.095, 0.36, 6, 10);
  const torsoGeo = new THREE.CylinderGeometry(0.28, 0.23, 0.68, 16);
  const shirtGeo = new THREE.BoxGeometry(0.19, 0.34, 0.055);
  const tieGeo = new THREE.ConeGeometry(0.048, 0.28, 6);
  const bowtieWingGeo = new THREE.ConeGeometry(0.052, 0.11, 5);
  const bowtieKnotGeo = new THREE.SphereGeometry(0.028, 8, 8);
  const lapelGeo = new THREE.BoxGeometry(0.08, 0.036, 0.055);
  const goldChainGeo = new THREE.TorusGeometry(0.11, 0.015, 8, 20, Math.PI);
  const armGeo = new THREE.CapsuleGeometry(0.072, 0.38, 6, 10);
  const handGeo = new THREE.SphereGeometry(0.068, 10, 10);
  const watchBandGeo = new THREE.TorusGeometry(0.068, 0.014, 8, 16);
  const watchFaceGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.018, 14);
  const headGeo = new THREE.SphereGeometry(0.2, 20, 20);
  const eyeGeo = new THREE.SphereGeometry(0.022, 8, 8);
  const hairCrownGeo = new THREE.SphereGeometry(0.21, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const fedoraCrownGeo = new THREE.CylinderGeometry(0.165, 0.185, 0.16, 18);
  const fedoraBrimGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.024, 22);
  const fedoraBandGeo = new THREE.TorusGeometry(0.182, 0.014, 8, 20);
  const capCrownGeo = new THREE.SphereGeometry(0.208, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.54);
  const capVisorGeo = new THREE.BoxGeometry(0.25, 0.026, 0.19);
  const capBadgeGeo = new THREE.SphereGeometry(0.028, 8, 8);
  const glassesGeo = new THREE.BoxGeometry(0.3, 0.064, 0.085);
  const lensRimGeo = new THREE.TorusGeometry(0.056, 0.011, 8, 18);
  const lensBridgeGeo = new THREE.BoxGeometry(0.05, 0.012, 0.012);
  const statusRingGeo = new THREE.RingGeometry(0.48, 0.58, 28);
  statusRingGeo.rotateX(-Math.PI / 2);

  geos.push(
    chairBaseGeo,
    chairStemGeo,
    cushionGeo,
    backrestGeo,
    thighGeo,
    torsoGeo,
    shirtGeo,
    tieGeo,
    bowtieWingGeo,
    bowtieKnotGeo,
    lapelGeo,
    goldChainGeo,
    armGeo,
    handGeo,
    watchBandGeo,
    watchFaceGeo,
    headGeo,
    eyeGeo,
    hairCrownGeo,
    fedoraCrownGeo,
    fedoraBrimGeo,
    fedoraBandGeo,
    capCrownGeo,
    capVisorGeo,
    capBadgeGeo,
    glassesGeo,
    lensRimGeo,
    lensBridgeGeo,
    statusRingGeo
  );

  // Shared Metallic / Velvet / Cloth Materials
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe2bd6c,
    roughness: 0.2,
    metalness: 0.9,
  });
  const stemMat = new THREE.MeshStandardMaterial({
    color: 0x1b1e28,
    roughness: 0.32,
    metalness: 0.78,
  });
  const velvetChairMat = new THREE.MeshStandardMaterial({
    color: 0x3b0b19,
    roughness: 0.84,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const slacksMat = new THREE.MeshStandardMaterial({
    color: 0x0f1218,
    roughness: 0.7,
    metalness: 0.08,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.62,
    metalness: 0.04,
  });
  const glassesMat = new THREE.MeshStandardMaterial({
    color: 0x080b14,
    roughness: 0.1,
    metalness: 0.88,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.2,
    metalness: 0.3,
  });
  const lensTintMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.18,
    metalness: 0.55,
    transparent: true,
    opacity: 0.38,
  });
  mats.push(brassMat, stemMat, velvetChairMat, slacksMat, shirtMat, glassesMat, eyeMat, lensTintMat);

  const rigs: PlayerAvatarRig[] = [];

  for (let i = 0; i < 9; i++) {
    const root = new THREE.Group();
    root.visible = false;
    root.position.set(0, -1.35, 0);
    root.scale.setScalar(AVATAR_BASE_SCALE * 1.08);

    // 1. Chair Base & Elevated Column (grounded flush at floor -1.35)
    const cBase = new THREE.Mesh(chairBaseGeo, brassMat);
    cBase.position.y = 0.03;
    root.add(cBase);

    const cStem = new THREE.Mesh(chairStemGeo, stemMat);
    cStem.position.y = 0.55;
    root.add(cStem);

    // 2. Velvet Seat Cushion (elevated so seated avatar clearly rises above table rail)
    const cCushion = new THREE.Mesh(cushionGeo, velvetChairMat);
    cCushion.position.y = 1.08;
    cCushion.castShadow = true;
    root.add(cCushion);

    // 3. Curved Chair Backrest
    const chairBackMesh = new THREE.Mesh(backrestGeo, velvetChairMat);
    chairBackMesh.position.set(0, 1.44, -0.02);
    chairBackMesh.castShadow = true;
    root.add(chairBackMesh);

    // 4. Seated Thighs extending toward the table rail (+Z)
    [-0.13, 0.13].forEach((tx) => {
      const thigh = new THREE.Mesh(thighGeo, slacksMat);
      thigh.position.set(tx, 1.16, 0.21);
      thigh.rotation.x = Math.PI / 2 - 0.1;
      root.add(thigh);
    });

    // 5. Upper Body Pivot (at hip height y = 1.14)
    const upperBodyGroup = new THREE.Group();
    upperBodyGroup.position.set(0, 1.14, -0.02);
    root.add(upperBodyGroup);

    const jacketMat = new THREE.MeshStandardMaterial({
      color: MIXED_JACKET_TONES[i % MIXED_JACKET_TONES.length],
      roughness: 0.54,
      metalness: 0.16,
    });
    const tieMat = new THREE.MeshStandardMaterial({
      color: 0xe11d48,
      roughness: 0.34,
      metalness: 0.32,
    });
    const lapelMat = new THREE.MeshStandardMaterial({
      color: 0xe2bd6c,
      roughness: 0.25,
      metalness: 0.78,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: SKIN_TONES[i % SKIN_TONES.length],
      roughness: 0.64,
      metalness: 0.04,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: HAIR_TONES[i % HAIR_TONES.length],
      roughness: 0.74,
      metalness: 0.08,
    });
    mats.push(jacketMat, tieMat, lapelMat, skinMat, hairMat);

    const torso = new THREE.Mesh(torsoGeo, jacketMat);
    torso.position.y = 0.35;
    torso.scale.set(1.18, 1, 0.74);
    torso.castShadow = true;
    upperBodyGroup.add(torso);

    // 6. Dress Shirt, Switchable Tie / Bowtie, Lapel Pin & Optional Gold Chain
    const shirt = new THREE.Mesh(shirtGeo, shirtMat);
    shirt.position.set(0, 0.48, 0.19);
    upperBodyGroup.add(shirt);

    const tieMesh = new THREE.Mesh(tieGeo, tieMat);
    tieMesh.rotation.x = Math.PI;
    tieMesh.position.set(0, 0.44, 0.225);
    upperBodyGroup.add(tieMesh);

    const bowtieGroup = new THREE.Group();
    bowtieGroup.position.set(0, 0.61, 0.22);
    const bwLeft = new THREE.Mesh(bowtieWingGeo, tieMat);
    bwLeft.rotation.z = -Math.PI / 2;
    bwLeft.position.x = -0.05;
    const bwRight = new THREE.Mesh(bowtieWingGeo, tieMat);
    bwRight.rotation.z = Math.PI / 2;
    bwRight.position.x = 0.05;
    const bwKnot = new THREE.Mesh(bowtieKnotGeo, brassMat);
    bowtieGroup.add(bwLeft, bwRight, bwKnot);
    bowtieGroup.visible = false;
    upperBodyGroup.add(bowtieGroup);

    const lapelBadge = new THREE.Mesh(lapelGeo, lapelMat);
    lapelBadge.position.set(-0.15, 0.52, 0.2);
    upperBodyGroup.add(lapelBadge);

    const goldChainMesh = new THREE.Mesh(goldChainGeo, brassMat);
    goldChainMesh.position.set(0, 0.63, 0.17);
    goldChainMesh.rotation.x = Math.PI * 0.78;
    goldChainMesh.visible = false;
    upperBodyGroup.add(goldChainMesh);

    // 7. Articulated Left & Right Arms + Luxury Gold Wristwatch
    const leftArmGroup = new THREE.Group();
    leftArmGroup.position.set(-0.36, 0.58, 0.02);
    const lArm = new THREE.Mesh(armGeo, jacketMat);
    lArm.position.set(0.02, -0.19, 0.17);
    lArm.rotation.set(-0.78, 0, 0.14);
    leftArmGroup.add(lArm);
    const lHand = new THREE.Mesh(handGeo, skinMat);
    lHand.position.set(0.04, -0.33, 0.36);
    leftArmGroup.add(lHand);
    upperBodyGroup.add(leftArmGroup);

    const rightArmGroup = new THREE.Group();
    rightArmGroup.position.set(0.36, 0.58, 0.02);
    const rArm = new THREE.Mesh(armGeo, jacketMat);
    rArm.position.set(-0.02, -0.19, 0.17);
    rArm.rotation.set(-0.78, 0, -0.14);
    rightArmGroup.add(rArm);
    const rHand = new THREE.Mesh(handGeo, skinMat);
    rHand.position.set(-0.04, -0.33, 0.36);
    rightArmGroup.add(rHand);

    const goldWatchGroup = new THREE.Group();
    goldWatchGroup.position.set(-0.035, -0.28, 0.3);
    const watchBand = new THREE.Mesh(watchBandGeo, brassMat);
    watchBand.rotation.x = Math.PI * 0.24;
    const watchFace = new THREE.Mesh(watchFaceGeo, brassMat);
    watchFace.position.set(0, 0.06, 0.01);
    goldWatchGroup.add(watchBand, watchFace);
    rightArmGroup.add(goldWatchGroup);
    upperBodyGroup.add(rightArmGroup);

    // 8. Head + Expressive Eyes + Switchable Headwear & Eyewear
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.88, 0.02);
    const head = new THREE.Mesh(headGeo, skinMat);
    head.castShadow = true;
    headGroup.add(head);

    [-0.068, 0.068].forEach((ex) => {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(ex, 0.025, 0.178);
      headGroup.add(eye);
    });

    const hairMesh = new THREE.Mesh(hairCrownGeo, hairMat);
    hairMesh.position.set(0, 0.035, -0.02);
    headGroup.add(hairMesh);

    const fedoraGroup = new THREE.Group();
    const fBrim = new THREE.Mesh(fedoraBrimGeo, jacketMat);
    fBrim.position.y = 0.12;
    const fCrown = new THREE.Mesh(fedoraCrownGeo, jacketMat);
    fCrown.position.y = 0.2;
    const fBand = new THREE.Mesh(fedoraBandGeo, brassMat);
    fBand.rotation.x = Math.PI / 2;
    fBand.position.y = 0.145;
    fedoraGroup.add(fBrim, fCrown, fBand);
    headGroup.add(fedoraGroup);

    const capGroup = new THREE.Group();
    const capDome = new THREE.Mesh(capCrownGeo, jacketMat);
    capDome.position.set(0, 0.04, -0.01);
    const capVisor = new THREE.Mesh(capVisorGeo, jacketMat);
    capVisor.position.set(0, 0.085, 0.19);
    capVisor.rotation.x = 0.15;
    const capBadge = new THREE.Mesh(capBadgeGeo, brassMat);
    capBadge.position.set(0, 0.15, 0.175);
    capGroup.add(capDome, capVisor, capBadge);
    headGroup.add(capGroup);

    const sunglassesMesh = new THREE.Mesh(glassesGeo, glassesMat);
    sunglassesMesh.position.set(0, 0.028, 0.17);
    headGroup.add(sunglassesMesh);

    const goldFramesGroup = new THREE.Group();
    goldFramesGroup.position.set(0, 0.028, 0.185);
    const leftRim = new THREE.Mesh(lensRimGeo, brassMat);
    leftRim.position.x = -0.072;
    const rightRim = new THREE.Mesh(lensRimGeo, brassMat);
    rightRim.position.x = 0.072;
    const lensDiscGeo = new THREE.CircleGeometry(0.05, 16);
    geos.push(lensDiscGeo);
    const leftLens = new THREE.Mesh(lensDiscGeo, lensTintMat);
    leftLens.position.set(-0.072, 0, 0.002);
    const rightLens = new THREE.Mesh(lensDiscGeo, lensTintMat);
    rightLens.position.set(0.072, 0, 0.002);
    const bridge = new THREE.Mesh(lensBridgeGeo, brassMat);
    bridge.position.y = 0.01;
    goldFramesGroup.add(leftRim, rightRim, leftLens, rightLens, bridge);
    headGroup.add(goldFramesGroup);

    upperBodyGroup.add(headGroup);

    // 10. Ground Status Halo Ring
    const statusRingMat = new THREE.MeshBasicMaterial({
      color: 0xe2bd6c,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    mats.push(statusRingMat);
    const statusRing = new THREE.Mesh(statusRingGeo, statusRingMat);
    statusRing.position.y = 0.015;
    statusRing.visible = false;
    root.add(statusRing);

    group.add(root);

    const rig: PlayerAvatarRig = {
      root,
      upperBodyGroup,
      headGroup,
      rightArmGroup,
      leftArmGroup,
      chairBackMesh,
      hairMesh,
      fedoraGroup,
      capGroup,
      sunglassesMesh,
      goldFramesGroup,
      tieMesh,
      bowtieGroup,
      goldWatchGroup,
      goldChainMesh,
      tieMat,
      lapelMat,
      jacketMat,
      statusRing,
      statusRingMat,
      targetX: 0,
      targetZ: 0,
      targetRotY: 0,
      targetScale: AVATAR_BASE_SCALE * 1.08,
      isHuman: i === 0,
      isTurn: false,
      isWinner: false,
      isFolded: false,
      isEliminated: false,
    };
    applyAvatarCustomization(rig, i, '#E11D48');
    rigs.push(rig);
  }

  return {
    group,
    rigs,
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

// ---------------------------------------------------------------------------
// 3. Pooled Zero-Allocation 3D Chip Slide System (Seat -> Pot & Pot -> Winner)
// ---------------------------------------------------------------------------
export interface ChipSlidePool3D {
  group: THREE.Group;
  launchSlide: (
    startX: number,
    startZ: number,
    endX: number,
    endZ: number,
    count?: number,
    isGoldAward?: boolean
  ) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

interface ChipSlideSlot {
  mesh: THREE.Group;
  active: boolean;
  elapsed: number;
  delay: number;
  duration: number;
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
  arcHeight: number;
  spinSpeed: number;
  isGold: boolean;
}

export function createChipSlidePool3D(poolSize = 28): ChipSlidePool3D {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const bodyGeo = new THREE.CylinderGeometry(0.145, 0.145, 0.042, 20);
  const rimGeo = new THREE.TorusGeometry(0.115, 0.015, 6, 20);
  const coreGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.044, 16);
  geos.push(bodyGeo, rimGeo, coreGeo);

  const palettes: [number, number][] = [
    [0xe11d48, 0xf8fafc],
    [0x18181b, 0xe2bd6c],
    [0x059669, 0xd1fae5],
    [0x2563eb, 0xdbeafe],
  ];
  const goldPalette: [number, number] = [0xe2bd6c, 0xfffbeb];

  const paletteMats = palettes.map(([mainHex, accentHex]) => {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: mainHex,
      roughness: 0.35,
      metalness: 0.2,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: accentHex,
      roughness: 0.28,
      metalness: 0.45,
    });
    mats.push(bodyMat, accentMat);
    return { bodyMat, accentMat };
  });

  const goldBodyMat = new THREE.MeshStandardMaterial({
    color: goldPalette[0],
    emissive: 0x785610,
    emissiveIntensity: 0.38,
    roughness: 0.22,
    metalness: 0.78,
  });
  const goldAccentMat = new THREE.MeshStandardMaterial({
    color: goldPalette[1],
    roughness: 0.2,
    metalness: 0.65,
  });
  mats.push(goldBodyMat, goldAccentMat);

  const slots: ChipSlideSlot[] = [];
  for (let i = 0; i < poolSize; i++) {
    const isGoldSlot = i >= poolSize - 10;
    const pal = isGoldSlot ? { bodyMat: goldBodyMat, accentMat: goldAccentMat } : paletteMats[i % paletteMats.length];

    const chipGrp = new THREE.Group();
    const body = new THREE.Mesh(bodyGeo, pal.bodyMat);
    body.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, pal.accentMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.014;
    const core = new THREE.Mesh(coreGeo, pal.accentMat);
    chipGrp.add(body, rim, core);
    chipGrp.visible = false;
    group.add(chipGrp);

    slots.push({
      mesh: chipGrp,
      active: false,
      elapsed: 0,
      delay: 0,
      duration: 0.56,
      startX: 0,
      startZ: 0,
      endX: 0,
      endZ: 0,
      arcHeight: 0.22,
      spinSpeed: 8,
      isGold: isGoldSlot,
    });
  }

  let regularCursor = 0;
  let goldCursor = Math.max(0, poolSize - 10);

  return {
    group,
    launchSlide(startX, startZ, endX, endZ, count = 4, isGoldAward = false) {
      const clampedCount = Math.min(isGoldAward ? 8 : 6, Math.max(1, count));
      for (let i = 0; i < clampedCount; i++) {
        let slot: ChipSlideSlot;
        if (isGoldAward && poolSize >= 10) {
          const goldStart = poolSize - 10;
          const idx = goldStart + ((goldCursor - goldStart) % 10);
          goldCursor = goldStart + ((goldCursor - goldStart + 1) % 10);
          slot = slots[idx];
        } else {
          const regularCap = Math.max(1, poolSize - 10);
          slot = slots[regularCursor % regularCap];
          regularCursor = (regularCursor + 1) % regularCap;
        }

        const spreadAngle = (i - (clampedCount - 1) / 2) * 0.16;
        slot.active = true;
        slot.elapsed = 0;
        slot.delay = i * 0.042;
        slot.duration = isGoldAward ? 0.82 : 0.52;
        slot.startX = startX + Math.sin(spreadAngle) * 0.14;
        slot.startZ = startZ + Math.cos(spreadAngle) * 0.08;
        slot.endX = endX + (i - (clampedCount - 1) / 2) * 0.055;
        slot.endZ = endZ + (i % 2 === 0 ? -0.04 : 0.04);
        slot.arcHeight = isGoldAward ? 0.34 : 0.18;
        slot.spinSpeed = (i % 2 === 0 ? 1 : -1) * (isGoldAward ? 12 : 9);
        slot.mesh.visible = false;
        slot.mesh.position.set(slot.startX, 0.255, slot.startZ);
        slot.mesh.rotation.set(0, 0, 0);
        slot.mesh.scale.setScalar(1);
      }
    },
    update(dt) {
      for (let i = 0; i < slots.length; i++) {
        const slot = slots[i];
        if (!slot.active) continue;
        slot.elapsed += dt;
        const activeT = slot.elapsed - slot.delay;
        if (activeT < 0) continue;

        if (activeT >= slot.duration) {
          slot.active = false;
          slot.mesh.visible = false;
          continue;
        }

        slot.mesh.visible = true;
        const u = activeT / slot.duration;
        const ease = 1 - Math.pow(1 - u, 3);
        const curX = slot.startX + (slot.endX - slot.startX) * ease;
        const curZ = slot.startZ + (slot.endZ - slot.startZ) * ease;
        const bounce = u > 0.78 ? Math.abs(Math.sin(((u - 0.78) / 0.22) * Math.PI)) * 0.055 : 0;
        const curY = 0.258 + Math.sin(u * Math.PI) * slot.arcHeight + bounce;

        slot.mesh.position.set(curX, curY, curZ);
        slot.mesh.rotation.y = activeT * slot.spinSpeed;
        slot.mesh.rotation.x = Math.sin(u * Math.PI) * 0.26;
        const fadeScale = u > 0.86 ? 1 - ((u - 0.86) / 0.14) * 0.45 : 1 + Math.sin(u * Math.PI) * 0.14;
        slot.mesh.scale.setScalar(fadeScale);
      }
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
