class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterOut: GainNode | null = null;
  private dryBus: GainNode | null = null;
  private reverbSendBus: GainNode | null = null;
  private reverbConvolver: ConvolverNode | null = null;
  private muted: boolean = false;

  // Ambient casino lounge soundscape state
  private ambienceEnabled: boolean = true;
  private ambienceVolume: number = 0.65;
  private ambienceBuffer: AudioBuffer | null = null;
  private ambienceGain: GainNode | null = null;
  private ambienceSource: AudioBufferSourceNode | null = null;
  private ambienceLfoA: OscillatorNode | null = null;
  private ambienceLfoB: OscillatorNode | null = null;
  private ambienceClinkTimer: number | null = null;
  private ambienceRunning: boolean = false;
  private visibilityListenerAttached: boolean = false;

  constructor() {
    try {
      const saved = localStorage.getItem('sasori_poker_muted');
      if (saved === 'true') {
        this.muted = true;
      }
    } catch {
      this.muted = false;
    }
  }

  private ensureAudioGraph(ctx: AudioContext): void {
    if (this.masterOut && this.dryBus && this.reverbSendBus) return;

    // Position 3D listener at the player's chair looking across the VIP table
    try {
      const listener = ctx.listener;
      if (listener.positionX) {
        listener.positionX.setValueAtTime(0, ctx.currentTime);
        listener.positionY.setValueAtTime(1.15, ctx.currentTime);
        listener.positionZ.setValueAtTime(2.85, ctx.currentTime);
        listener.forwardX.setValueAtTime(0, ctx.currentTime);
        listener.forwardY.setValueAtTime(-0.25, ctx.currentTime);
        listener.forwardZ.setValueAtTime(-0.96, ctx.currentTime);
        listener.upX.setValueAtTime(0, ctx.currentTime);
        listener.upY.setValueAtTime(1, ctx.currentTime);
        listener.upZ.setValueAtTime(0, ctx.currentTime);
      }
    } catch {
      // Fallback safely on browsers with partial AudioListener API
    }

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-16, ctx.currentTime);
    compressor.knee.setValueAtTime(18, ctx.currentTime);
    compressor.ratio.setValueAtTime(4, ctx.currentTime);
    compressor.attack.setValueAtTime(0.004, ctx.currentTime);
    compressor.release.setValueAtTime(0.18, ctx.currentTime);

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.95, ctx.currentTime);
    compressor.connect(master);
    master.connect(ctx.destination);

    const dry = ctx.createGain();
    dry.gain.setValueAtTime(0.88, ctx.currentTime);
    dry.connect(compressor);

    // Synthesize luxury VIP poker lounge stereo 3D Impulse Response (early reflections + warm tail)
    const irDuration = 1.45;
    const irLength = Math.floor(ctx.sampleRate * irDuration);
    const irBuffer = ctx.createBuffer(2, irLength, ctx.sampleRate);
    const left = irBuffer.getChannelData(0);
    const right = irBuffer.getChannelData(1);

    // Early lateral reflections (wood walls & velvet ceiling)
    const earlyTaps = [0.011, 0.019, 0.029, 0.043, 0.061];
    earlyTaps.forEach((sec, idx) => {
      const sampleIdx = Math.min(irLength - 1, Math.floor(sec * ctx.sampleRate));
      const amp = 0.42 * Math.pow(0.74, idx);
      left[sampleIdx] += amp * (idx % 2 === 0 ? 1 : 0.72);
      right[sampleIdx] += amp * (idx % 2 === 1 ? 1 : 0.72);
    });

    // Smooth diffuse exponential tail with subtle stereo decorrelation
    for (let i = 0; i < irLength; i++) {
      const t = i / irLength;
      const envelope = Math.pow(1 - t, 2.75) * (1 - Math.exp(-i / (ctx.sampleRate * 0.008)));
      const nL = (Math.random() * 2 - 1) * envelope * 0.34;
      const nR = (Math.random() * 2 - 1) * envelope * 0.34;
      left[i] += nL;
      right[i] += nR;
    }

    const convolver = ctx.createConvolver();
    convolver.buffer = irBuffer;

    // Warm acoustic room damping so chip highs & dealer formants sit naturally in 3D space
    const roomDamping = ctx.createBiquadFilter();
    roomDamping.type = 'lowpass';
    roomDamping.frequency.setValueAtTime(4100, ctx.currentTime);

    const reverbReturn = ctx.createGain();
    reverbReturn.gain.setValueAtTime(0.56, ctx.currentTime);

    const reverbSend = ctx.createGain();
    reverbSend.gain.setValueAtTime(1.0, ctx.currentTime);

    reverbSend.connect(convolver);
    convolver.connect(roomDamping);
    roomDamping.connect(reverbReturn);
    reverbReturn.connect(compressor);

    this.masterOut = master;
    this.dryBus = dry;
    this.reverbSendBus = reverbSend;
    this.reverbConvolver = convolver;
  }

  private getContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.ensureAudioGraph(this.ctx);
    return this.ctx;
  }

  /**
   * Creates a 3D HRTF spatial node at (x, y, z) feeding both the direct path and 3D room reverb bus.
   */
  private createSpatialBus(
    ctx: AudioContext,
    x: number = 0,
    y: number = 0.25,
    z: number = 0,
    wetMix: number = 0.38
  ): GainNode {
    const input = ctx.createGain();
    const dryGain = ctx.createGain();
    dryGain.gain.setValueAtTime(1 - Math.min(0.6, wetMix * 0.45), ctx.currentTime);
    const wetGain = ctx.createGain();
    wetGain.gain.setValueAtTime(wetMix, ctx.currentTime);

    let spatialNode: AudioNode = input;
    if (typeof ctx.createPanner === 'function') {
      const panner = ctx.createPanner();
      panner.panningModel = 'HRTF';
      panner.distanceModel = 'inverse';
      panner.refDistance = 1.6;
      panner.maxDistance = 24;
      panner.rolloffFactor = 0.65;
      if (panner.positionX) {
        panner.positionX.setValueAtTime(x, ctx.currentTime);
        panner.positionY.setValueAtTime(y, ctx.currentTime);
        panner.positionZ.setValueAtTime(z, ctx.currentTime);
      } else {
        panner.setPosition(x, y, z);
      }
      input.connect(panner);
      spatialNode = panner;
    }

    if (this.dryBus && this.reverbSendBus) {
      spatialNode.connect(dryGain);
      dryGain.connect(this.dryBus);
      spatialNode.connect(wetGain);
      wetGain.connect(this.reverbSendBus);
    } else {
      spatialNode.connect(ctx.destination);
    }

    return input;
  }

  public getSeatSpatialCoords(seatIndex: number, totalSeats: number): { x: number; z: number } {
    const safeTotal = Math.max(2, totalSeats);
    const angle = Math.PI / 2 + (seatIndex / safeTotal) * Math.PI * 2;
    return {
      x: Math.cos(angle) * 3.4,
      z: Math.sin(angle) * 1.9,
    };
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      localStorage.setItem('sasori_poker_muted', String(muted));
    } catch {
      // ignore storage errors
    }
    if (muted) {
      this.stopCasinoAmbience();
    } else if (this.ambienceEnabled) {
      this.startCasinoAmbience();
    }
  }

  public unlockAndSyncAmbience(enabled: boolean, volume: number = this.ambienceVolume): void {
    this.ambienceEnabled = enabled;
    this.ambienceVolume = Math.max(0.1, Math.min(1, volume));
    if (enabled && !this.muted) {
      this.startCasinoAmbience();
    } else {
      this.stopCasinoAmbience();
    }
  }

  public setAmbienceEnabled(enabled: boolean): void {
    this.ambienceEnabled = enabled;
    if (enabled && !this.muted) {
      this.startCasinoAmbience();
    } else {
      this.stopCasinoAmbience();
    }
  }

  public setAmbienceVolume(volume: number): void {
    this.ambienceVolume = Math.max(0.1, Math.min(1, volume));
    if (this.ambienceGain && this.ctx) {
      this.ambienceGain.gain.setTargetAtTime(0.058 * this.ambienceVolume, this.ctx.currentTime, 0.15);
    }
  }

  private getOrCreateMurmurBuffer(ctx: AudioContext): AudioBuffer {
    if (this.ambienceBuffer && this.ambienceBuffer.sampleRate === ctx.sampleRate) {
      return this.ambienceBuffer;
    }
    const durationSec = 6;
    const len = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(2, len, ctx.sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let b3 = 0;
      let b4 = 0;
      let b5 = 0;
      let b6 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.095;
        b6 = white * 0.115926;

        // Subtle syllable-like modulation so the murmur sounds like distant conversation
        const t = i / ctx.sampleRate;
        const speechContour =
          0.72 +
          0.16 * Math.sin(t * 2.1 + ch * 1.4) +
          0.12 * Math.sin(t * 5.7 + ch * 2.6);
        data[i] = pink * speechContour;
      }

      // Seamless crossfade between end and start to avoid any loop click
      const fadeSamples = Math.floor(ctx.sampleRate * 0.18);
      for (let i = 0; i < fadeSamples; i++) {
        const u = i / fadeSamples;
        const tailIdx = len - fadeSamples + i;
        const headVal = data[i];
        const tailVal = data[tailIdx];
        data[i] = headVal * u + tailVal * (1 - u);
        data[tailIdx] = tailVal * (1 - u) + headVal * u;
      }
    }

    this.ambienceBuffer = buffer;
    return buffer;
  }

  private scheduleNextDistantClink(): void {
    if (typeof window === 'undefined') return;
    if (this.ambienceClinkTimer !== null) {
      window.clearTimeout(this.ambienceClinkTimer);
      this.ambienceClinkTimer = null;
    }
    if (!this.ambienceRunning || !this.ambienceEnabled || this.muted) return;

    const delayMs = 1700 + Math.random() * 2900;
    this.ambienceClinkTimer = window.setTimeout(() => {
      if (!this.ambienceRunning || !this.ambienceEnabled || this.muted) return;
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        this.playDistantChipClink();
      }
      this.scheduleNextDistantClink();
    }, delayMs);
  }

  // Distant neighboring-table chip clinks across the VIP casino hall
  public playDistantChipClink(): void {
    const ctx = this.getContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const side = Math.random() > 0.5 ? 1 : -1;
    const distX = side * (4.4 + Math.random() * 4.8);
    const distZ = -3.4 - Math.random() * 5.2;
    const out = this.createSpatialBus(ctx, distX, 0.75, distZ, 0.74);

    const clinks = Math.random() > 0.45 ? 3 : 2;
    const volScale = this.ambienceVolume;

    for (let i = 0; i < clinks; i++) {
      const t = now + i * (0.048 + Math.random() * 0.036);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const baseFreq = 2650 + Math.random() * 1450;
      osc.frequency.setValueAtTime(baseFreq, t);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.62, t + 0.034);

      gain.gain.setValueAtTime((0.022 + Math.random() * 0.015) * volScale, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.042);

      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.046);
    }
  }

  public startCasinoAmbience(): void {
    if (this.muted || !this.ambienceEnabled) return;
    if (typeof window === 'undefined') return;
    const ctx = this.getContext();
    if (!ctx) return;

    if (!this.visibilityListenerAttached && typeof document !== 'undefined') {
      this.visibilityListenerAttached = true;
      document.addEventListener('visibilitychange', () => {
        if (!this.ambienceGain || !this.ctx) return;
        const target =
          document.visibilityState === 'visible' && this.ambienceEnabled && !this.muted
            ? 0.058 * this.ambienceVolume
            : 0.0001;
        this.ambienceGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
      });
    }

    if (this.ambienceRunning) {
      if (this.ambienceGain) {
        this.ambienceGain.gain.setTargetAtTime(0.058 * this.ambienceVolume, ctx.currentTime, 0.2);
      }
      return;
    }

    const now = ctx.currentTime;
    const buffer = this.getOrCreateMurmurBuffer(ctx);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    // Dual warm vocal-formant filters simulating distant crowd chatter
    const chestMurmur = ctx.createBiquadFilter();
    chestMurmur.type = 'bandpass';
    chestMurmur.frequency.setValueAtTime(285, now);
    chestMurmur.Q.setValueAtTime(1.15, now);

    const midChatter = ctx.createBiquadFilter();
    midChatter.type = 'bandpass';
    midChatter.frequency.setValueAtTime(760, now);
    midChatter.Q.setValueAtTime(1.65, now);

    const lowShelfCut = ctx.createBiquadFilter();
    lowShelfCut.type = 'lowpass';
    lowShelfCut.frequency.setValueAtTime(1850, now);

    const chestGain = ctx.createGain();
    chestGain.gain.setValueAtTime(0.75, now);
    const midGain = ctx.createGain();
    midGain.gain.setValueAtTime(0.45, now);

    const masterAmbience = ctx.createGain();
    masterAmbience.gain.setValueAtTime(0.0001, now);
    masterAmbience.gain.linearRampToValueAtTime(0.058 * this.ambienceVolume, now + 0.9);

    // Subtle organic LFOs so the crowd volume breathes softly over time
    const lfoA = ctx.createOscillator();
    lfoA.type = 'sine';
    lfoA.frequency.setValueAtTime(0.14, now);
    const lfoAGain = ctx.createGain();
    lfoAGain.gain.setValueAtTime(0.18, now);
    lfoA.connect(lfoAGain);
    lfoAGain.connect(chestGain.gain);

    const lfoB = ctx.createOscillator();
    lfoB.type = 'sine';
    lfoB.frequency.setValueAtTime(0.23, now);
    const lfoBGain = ctx.createGain();
    lfoBGain.gain.setValueAtTime(110, now);
    lfoB.connect(lfoBGain);
    lfoBGain.connect(midChatter.frequency);

    source.connect(chestMurmur);
    source.connect(midChatter);
    chestMurmur.connect(chestGain);
    midChatter.connect(midGain);
    chestGain.connect(lowShelfCut);
    midGain.connect(lowShelfCut);
    lowShelfCut.connect(masterAmbience);

    // Spatialize murmur out into the VIP lounge behind the poker table
    const roomBus = this.createSpatialBus(ctx, 0, 1.4, -4.5, 0.65);
    masterAmbience.connect(roomBus);

    source.start(now);
    lfoA.start(now);
    lfoB.start(now);

    this.ambienceSource = source;
    this.ambienceGain = masterAmbience;
    this.ambienceLfoA = lfoA;
    this.ambienceLfoB = lfoB;
    this.ambienceRunning = true;

    this.scheduleNextDistantClink();
  }

  public stopCasinoAmbience(): void {
    this.ambienceRunning = false;
    if (typeof window !== 'undefined' && this.ambienceClinkTimer !== null) {
      window.clearTimeout(this.ambienceClinkTimer);
      this.ambienceClinkTimer = null;
    }
    try {
      this.ambienceSource?.stop();
    } catch {
      // ignore if already stopped
    }
    try {
      this.ambienceLfoA?.stop();
    } catch {
      // ignore
    }
    try {
      this.ambienceLfoB?.stop();
    } catch {
      // ignore
    }
    this.ambienceSource?.disconnect();
    this.ambienceLfoA?.disconnect();
    this.ambienceLfoB?.disconnect();
    this.ambienceGain?.disconnect();

    this.ambienceSource = null;
    this.ambienceLfoA = null;
    this.ambienceLfoB = null;
    this.ambienceGain = null;
  }

  // Crisp synthesized dual-stage card snap + air slide over felt in 3D space
  public playCardDeal(x: number = 1.2, z: number = -0.8): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.createSpatialBus(ctx, x, 0.35, z, 0.28);

    [0, 0.055].forEach((offset, idx) => {
      const duration = 0.068;
      const bufferSize = Math.floor(ctx.sampleRate * duration);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(idx === 0 ? 2150 : 1750, now + offset);
      filter.Q.setValueAtTime(1.5, now + offset);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(idx === 0 ? 0.12 : 0.085, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + duration);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      noise.start(now + offset);
    });
  }

  // Layered clay-chip clack + ceramic resonance with 3D spatial reverb
  public playChipStack(x: number = 0, z: number = 0.2): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.createSpatialBus(ctx, x, 0.28, z, 0.44);

    [0, 0.032, 0.064, 0.095].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const baseFreq = 2500 + idx * 340;
      osc.frequency.setValueAtTime(baseFreq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(1420, now + offset + 0.034);

      gain.gain.setValueAtTime(0.088, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.042);

      osc.connect(gain);
      gain.connect(out);
      osc.start(now + offset);
      osc.stop(now + offset + 0.046);

      // Subtle ceramic click transient
      const bufLen = Math.floor(ctx.sampleRate * 0.015);
      const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) {
        ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.25));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(3200, now + offset);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.042, now + offset);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.015);
      noise.connect(hp);
      hp.connect(nGain);
      nGain.connect(out);
      noise.start(now + offset);
    });
  }

  // Immersive multi-chip cascade ("aluvión de fichas") in 3D hall reverb
  public playChipCascade(intensity: number = 1, x: number = 0, z: number = -0.35): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const count = Math.min(14, Math.max(7, Math.round(9 * intensity)));
    const out = this.createSpatialBus(ctx, x, 0.3, z, 0.52);

    // Warm felt landing thud at start
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(135, now);
    thud.frequency.exponentialRampToValueAtTime(52, now + 0.14);
    thudGain.gain.setValueAtTime(0.14, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    thud.connect(thudGain);
    thudGain.connect(out);
    thud.start(now);
    thud.stop(now + 0.17);

    for (let i = 0; i < count; i++) {
      const progress = i / count;
      const offset = progress * 0.36 + (i % 2 === 0 ? 0.004 : 0.014);
      const pitchJitter = 2300 + (i % 5) * 390 + Math.sin(i * 2.1) * 180;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(pitchJitter, now + offset);
      osc.frequency.exponentialRampToValueAtTime(pitchJitter * 0.52, now + offset + 0.036);

      const amp = (0.075 - progress * 0.028) * Math.min(1.2, intensity);
      gain.gain.setValueAtTime(Math.max(0.02, amp), now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.044);

      osc.connect(gain);
      gain.connect(out);
      osc.start(now + offset);
      osc.stop(now + offset + 0.048);

      const bufLen = Math.floor(ctx.sampleRate * 0.016);
      const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let j = 0; j < bufLen; j++) {
        data[j] = (Math.random() * 2 - 1) * Math.exp(-j / (bufLen * 0.24));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(3400 + (i % 4) * 500, now + offset);
      bp.Q.setValueAtTime(2.4, now + offset);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.042, now + offset);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.016);

      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(out);
      noise.start(now + offset);
    }
  }

  // 3D spatialized acoustic room resonance cue for the dealer/crupier at far center (0, 1.3, -2.5)
  public playDealerSpatialReverbCue(
    kind: 'deal' | 'street' | 'showdown' | 'voice' = 'voice'
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Dealer stands across the table at (0, 1.35, -2.4) with lush 3D hall reverb
    const out = this.createSpatialBus(ctx, 0, 1.35, -2.4, 0.64);

    if (kind === 'showdown') {
      [392.0, 523.25, 659.25].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        const t = now + idx * 0.055;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(920, t);
        filter.Q.setValueAtTime(1.4, t);
        gain.gain.setValueAtTime(0.045, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(out);
        osc.start(t);
        osc.stop(t + 0.3);
      });
      return;
    }

    // Warm vocal-formant room pre-tone so crupier announcements sit inside the 3D casino hall
    const osc = ctx.createOscillator();
    const formant = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const base = kind === 'deal' ? 293.66 : kind === 'street' ? 329.63 : 349.23;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.18, now + 0.12);

    formant.type = 'bandpass';
    formant.frequency.setValueAtTime(860, now);
    formant.Q.setValueAtTime(2.0, now);

    gain.gain.setValueAtTime(0.036, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(formant);
    formant.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  // Double knuckle-tap on felt + wooden table resonance for Check in 3D space
  public playCheck(x: number = 0, z: number = 0.2): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.createSpatialBus(ctx, x, 0.25, z, 0.32);

    [0, 0.095].forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 185 : 165, now + offset);
      osc.frequency.exponentialRampToValueAtTime(62, now + offset + 0.06);

      gain.gain.setValueAtTime(0.16, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.068);

      osc.connect(gain);
      gain.connect(out);
      osc.start(now + offset);
      osc.stop(now + offset + 0.072);

      const bufLen = Math.floor(ctx.sampleRate * 0.02);
      const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.25));
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(620, now + offset);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.07, now + offset);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.02);
      noise.connect(lp);
      lp.connect(nGain);
      nGain.connect(out);
      noise.start(now + offset);
    });
  }

  // Card whoosh + low felt sweep for Fold
  public playFold(x: number = 0, z: number = 0.2): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.createSpatialBus(ctx, x, 0.25, z, 0.28);

    const duration = 0.14;
    const bufLen = Math.floor(ctx.sampleRate * duration);
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.38));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + duration);
    filter.Q.setValueAtTime(1.2, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.09, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(out);
    noise.start(now);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(98, now + 0.12);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.125);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  // Layered chip stack + crisp ascending confirmation harmonic for Raise in 3D space
  public playRaise(x: number = 0, z: number = 0.2): void {
    const ctx = this.getContext();
    if (!ctx) return;
    this.playChipStack(x, z);
    const now = ctx.currentTime;
    const out = this.createSpatialBus(ctx, x, 0.32, z, 0.44);

    [523.25, 659.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.045;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.12, start + 0.09);

      gain.gain.setValueAtTime(0.065, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.13);

      osc.connect(gain);
      gain.connect(out);
      osc.start(start);
      osc.stop(start + 0.14);
    });
  }

  // Gentle quartz warning tick (8..6s)
  public playCountdownTick(secondsLeft: number): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.createSpatialBus(ctx, 0, 0.8, 0.6, 0.24);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const baseFreq = 720 + Math.max(0, 8 - secondsLeft) * 45;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.7, now + 0.042);

    gain.gain.setValueAtTime(0.048, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.052);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.056);
  }

  // Critical countdown ("cuenta regresiva crítica" for <= 5s)
  public playCriticalCountdown(secondsLeft: number): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const urgency = Math.max(1, 6 - secondsLeft);
    const out = this.createSpatialBus(ctx, 0, 0.9, 1.0, 0.34);

    const heart = ctx.createOscillator();
    const heartGain = ctx.createGain();
    heart.type = 'sine';
    heart.frequency.setValueAtTime(88 + urgency * 8, now);
    heart.frequency.exponentialRampToValueAtTime(42, now + 0.12);
    heartGain.gain.setValueAtTime(0.11 + urgency * 0.018, now);
    heartGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    heart.connect(heartGain);
    heartGain.connect(out);
    heart.start(now);
    heart.stop(now + 0.14);

    const pulses = secondsLeft <= 2 ? [0, 0.075, 0.15] : [0, 0.085];
    pulses.forEach((offset, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const baseFreq = 980 + urgency * 150 + idx * 210;
      osc.frequency.setValueAtTime(baseFreq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.72, now + offset + 0.05);

      gain.gain.setValueAtTime(0.075 + urgency * 0.012, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.06);

      osc.connect(gain);
      gain.connect(out);
      osc.start(now + offset);
      osc.stop(now + offset + 0.065);
    });
  }

  // Dramatic All-In surge with spatial chip cascade + 3D hall tail
  public playAllIn(x: number = 0, z: number = 0): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.createSpatialBus(ctx, x, 0.35, z, 0.56);

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(130, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.34);
    subGain.gain.setValueAtTime(0.24, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    sub.connect(subGain);
    subGain.connect(out);
    sub.start(now);
    sub.stop(now + 0.38);

    this.playChipCascade(1.15, x, z);

    [220, 329.63, 440].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + 0.04);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.06, now + 0.38);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1200 + idx * 450, now + 0.04);
      gain.gain.setValueAtTime(0.001, now + 0.04);
      gain.gain.linearRampToValueAtTime(0.042, now + 0.1);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      osc.start(now + 0.04);
      osc.stop(now + 0.46);
    });
  }

  public playTurnAlert(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.createSpatialBus(ctx, 0, 0.5, 1.5, 0.3);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(784, now);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  // Celebratory multi-voice victory fanfare inside 3D hall reverb
  public playWin(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.createSpatialBus(ctx, 0, 0.7, -0.4, 0.55);
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const harmonic = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * 0.065;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      harmonic.type = 'sine';
      harmonic.frequency.setValueAtTime(freq * 2, start);

      const harmGain = ctx.createGain();
      harmGain.gain.setValueAtTime(0.028, start);
      harmGain.gain.exponentialRampToValueAtTime(0.001, start + 0.36);

      gain.gain.setValueAtTime(0.088, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.38);

      osc.connect(gain);
      harmonic.connect(harmGain);
      harmGain.connect(out);
      gain.connect(out);

      osc.start(start);
      harmonic.start(start);
      osc.stop(start + 0.4);
      harmonic.stop(start + 0.4);
    });
  }

  public playBlindLevelUp(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.createSpatialBus(ctx, 0, 1.0, -1.6, 0.48);
    [440, 587.33, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + idx * 0.075;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.065, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public playElimination(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.createSpatialBus(ctx, 0, 0.5, -0.5, 0.42);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.32);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  public playNotification(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.createSpatialBus(ctx, 0, 0.9, 1.0, 0.32);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.setValueAtTime(880, now + 0.06);

    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.19);
  }
}

export const soundEngine = new SoundEngine();
