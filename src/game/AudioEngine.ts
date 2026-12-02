// Studio-grade procedural Web Audio API synthesizer with dynamics compression & stereo reverb.
class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private enabled = true;
  private volume = 0.65;
  private ambientActive = false;
  private ambientNodes: AudioNode[] = [];
  private ambientTimer: number | null = null;
  private cachedNoise: AudioBuffer | null = null;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      // Master compressor keeps heavy stacked hits punchy without clipping
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 6;
      comp.attack.value = 0.003;
      comp.release.value = 0.18;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? this.volume : 0;

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 1.0;

      // Procedural stereo arena reverb impulse
      const convolver = this.ctx.createConvolver();
      convolver.buffer = this.createReverbImpulse(this.ctx, 1.15, 2.8);
      this.reverbSend = this.ctx.createGain();
      this.reverbSend.gain.value = 0.24;

      this.sfxBus.connect(comp);
      this.sfxBus.connect(this.reverbSend);
      this.reverbSend.connect(convolver);
      convolver.connect(comp);

      comp.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public configure(enabled: boolean, volume: number): void {
    this.enabled = enabled;
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.enabled ? this.volume : 0, this.ctx.currentTime, 0.03);
    }
    if (!enabled) {
      this.stopAmbient();
    }
  }

  private ensureReady(): { ctx: AudioContext; out: GainNode } | null {
    if (!this.enabled) return null;
    if (!this.ctx || !this.sfxBus) {
      this.unlock();
    }
    if (!this.ctx || !this.sfxBus) return null;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return { ctx: this.ctx, out: this.sfxBus };
  }

  private createReverbImpulse(ctx: AudioContext, duration: number, decay: number): AudioBuffer {
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * duration);
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
    }
    return buf;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.cachedNoise && this.cachedNoise.sampleRate === ctx.sampleRate) {
      return this.cachedNoise;
    }
    const len = ctx.sampleRate * 1.5;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    // Warm pink-ish noise shaping
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.18) * 1.4;
    }
    this.cachedNoise = buf;
    return buf;
  }

  public playUiClick(): void {
    const ready = this.ensureReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.045);
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(370, now);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(gain);
    sub.connect(gain);
    gain.connect(out);
    osc.start(now);
    sub.start(now);
    osc.stop(now + 0.07);
    sub.stop(now + 0.07);
  }

  public playSwing(heavy = false): void {
    const ready = this.ensureReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const dur = heavy ? 0.3 : 0.15;

    // 1. Air whoosh sweep
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(heavy ? 480 : 1200, now);
    filter.frequency.exponentialRampToValueAtTime(heavy ? 110 : 340, now + dur);
    filter.Q.value = heavy ? 1.4 : 2.2;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.01, now);
    nGain.gain.linearRampToValueAtTime(heavy ? 0.38 : 0.24, now + dur * 0.28);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(out);
    noise.start(now);
    noise.stop(now + dur);

    // 2. Subtle steel blade whistle / harmonic shimmer
    const blade = ctx.createOscillator();
    const bGain = ctx.createGain();
    blade.type = 'sine';
    blade.frequency.setValueAtTime(heavy ? 240 : 620, now);
    blade.frequency.exponentialRampToValueAtTime(heavy ? 130 : 320, now + dur * 0.85);
    bGain.gain.setValueAtTime(heavy ? 0.09 : 0.05, now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.85);
    blade.connect(bGain);
    bGain.connect(out);
    blade.start(now);
    blade.stop(now + dur);
  }

  public playHit(heavy = false): void {
    const ready = this.ensureReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;

    // 1. Deep cinematic martial sub-thump (body weight)
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(heavy ? 135 : 170, now);
    sub.frequency.exponentialRampToValueAtTime(heavy ? 34 : 52, now + (heavy ? 0.24 : 0.12));
    subGain.gain.setValueAtTime(heavy ? 0.52 : 0.34, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.26 : 0.13));
    sub.connect(subGain);
    subGain.connect(out);
    sub.start(now);
    sub.stop(now + 0.28);

    // 2. Crisp impact transient crack
    const crack = ctx.createBufferSource();
    crack.buffer = this.getNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(heavy ? 1100 : 1900, now);
    bp.Q.value = 0.9;
    const cGain = ctx.createGain();
    cGain.gain.setValueAtTime(heavy ? 0.42 : 0.26, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    crack.connect(bp);
    bp.connect(cGain);
    cGain.connect(out);
    crack.start(now);
    crack.stop(now + 0.1);

    // 3. Metallic armor clang harmonic on heavy blows
    if (heavy) {
      [512, 795, 1140].forEach((freq) => {
        const ring = ctx.createOscillator();
        const rGain = ctx.createGain();
        ring.type = 'triangle';
        ring.frequency.setValueAtTime(freq, now);
        ring.frequency.exponentialRampToValueAtTime(freq * 0.92, now + 0.18);
        rGain.gain.setValueAtTime(0.06, now);
        rGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        ring.connect(rGain);
        rGain.connect(out);
        ring.start(now);
        ring.stop(now + 0.19);
      });
    }
  }

  public playBlock(parry = false): void {
    const ready = this.ensureReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;

    const partials = parry ? [740, 1180, 1760, 2420] : [340, 515, 790];
    partials.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * (parry ? 1.04 : 0.85), now + (parry ? 0.28 : 0.14));
      gain.gain.setValueAtTime((parry ? 0.16 : 0.11) / (idx + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (parry ? 0.3 : 0.15));
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.32);
    });
  }

  public playJump(): void {
    const ready = this.ensureReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(320, now);
    hp.frequency.exponentialRampToValueAtTime(920, now + 0.12);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    noise.connect(hp);
    hp.connect(gain);
    gain.connect(out);
    noise.start(now);
    noise.stop(now + 0.15);
  }

  public playDash(): void {
    const ready = this.ensureReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(380, now + 0.16);
    filter.Q.value = 1.6;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    noise.start(now);
    noise.stop(now + 0.18);
  }

  public playProjectile(): void {
    const ready = this.ensureReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.2);

    mod.frequency.value = 48;
    modGain.gain.value = 95;
    mod.connect(modGain);
    modGain.connect(osc.frequency);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2800, now);
    lp.frequency.exponentialRampToValueAtTime(600, now + 0.2);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);

    osc.connect(lp);
    lp.connect(gain);
    gain.connect(out);
    osc.start(now);
    mod.start(now);
    osc.stop(now + 0.22);
    mod.stop(now + 0.22);
  }

  public playElement(element: 'agni' | 'indra' | 'vayu' | 'cryo' | 'kala'): void {
    const ready = this.ensureReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;

    if (element === 'indra') {
      // Multi-snap lightning crackle
      const noise = ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 2400;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.24, now);
      g.gain.setValueAtTime(0.05, now + 0.04);
      g.gain.setValueAtTime(0.22, now + 0.07);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      noise.connect(hp);
      hp.connect(g);
      g.connect(out);
      noise.start(now);
      noise.stop(now + 0.19);
    } else if (element === 'agni') {
      const noise = ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer(ctx);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(920, now);
      lp.frequency.exponentialRampToValueAtTime(210, now + 0.24);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      noise.connect(lp);
      lp.connect(gain);
      gain.connect(out);
      noise.start(now);
      noise.stop(now + 0.26);
    } else {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = element === 'kala' ? 'triangle' : 'sine';
      const startF = element === 'cryo' ? 1480 : element === 'kala' ? 130 : 480;
      const endF = element === 'cryo' ? 2350 : element === 'kala' ? 52 : 210;
      osc.frequency.setValueAtTime(startF, now);
      osc.frequency.exponentialRampToValueAtTime(endF, now + 0.2);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.22);
    }
  }

  public playSpecial(): void {
    const ready = this.ensureReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    [293.66, 440, 587.33, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq * 0.85, now + idx * 0.03);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.15, now + 0.28);
      gain.gain.setValueAtTime(0.11, now + idx * 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + idx * 0.03);
      osc.stop(now + 0.32);
    });
  }

  public playExplosion(): void {
    const ready = this.ensureReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;

    const sub = ctx.createOscillator();
    const sGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(110, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.45);
    sGain.gain.setValueAtTime(0.48, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    sub.connect(sGain);
    sGain.connect(out);
    sub.start(now);
    sub.stop(now + 0.5);

    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1350, now);
    lp.frequency.exponentialRampToValueAtTime(95, now + 0.45);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.42, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
    noise.connect(lp);
    lp.connect(gain);
    gain.connect(out);
    noise.start(now);
    noise.stop(now + 0.48);
  }

  public playAwakening(): void {
    const ready = this.ensureReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;

    // Deep cinematic sub-drop + resonant temple gong harmonic swell
    const sub = ctx.createOscillator();
    const sGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(125, now);
    sub.frequency.exponentialRampToValueAtTime(36, now + 0.65);
    sGain.gain.setValueAtTime(0.5, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    sub.connect(sGain);
    sGain.connect(out);
    sub.start(now);
    sub.stop(now + 0.72);

    const notes = [220, 329.63, 440, 659.25, 880];
    notes.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.04);
      osc.frequency.exponentialRampToValueAtTime(f * 1.12, now + 0.65);
      gain.gain.setValueAtTime(0.12, now + i * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + i * 0.04);
      osc.stop(now + 0.75);
    });
  }

  public playResult(victory: boolean): void {
    const ready = this.ensureReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const now = ctx.currentTime;
    const chord = victory ? [392, 493.88, 587.33, 783.99] : [293.66, 261.63, 220, 174.61];
    chord.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.09);
      gain.gain.setValueAtTime(0.16, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.65);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.68);
    });
  }

  public startAmbient(): void {
    if (this.ambientActive) return;
    const ready = this.ensureReady();
    if (!ready) return;
    const { ctx, out } = ready;
    this.ambientActive = true;

    const drone = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    drone.type = 'triangle';
    drone.frequency.value = 55;
    sub.type = 'sine';
    sub.frequency.value = 82.41;

    filter.type = 'lowpass';
    filter.frequency.value = 190;

    gain.gain.value = 0.045;
    drone.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    gain.connect(out);

    drone.start();
    sub.start();
    this.ambientNodes = [drone, sub, filter, gain];

    this.ambientTimer = window.setInterval(() => {
      if (!this.ambientActive || !this.ctx || !this.sfxBus || !this.enabled) return;
      const now = this.ctx.currentTime;
      const chime = this.ctx.createOscillator();
      const cGain = this.ctx.createGain();
      const scale = [220, 277.18, 329.63, 440, 554.37];
      chime.type = 'sine';
      chime.frequency.value = scale[Math.floor(Math.random() * scale.length)];
      cGain.gain.setValueAtTime(0.001, now);
      cGain.gain.linearRampToValueAtTime(0.032, now + 0.15);
      cGain.gain.exponentialRampToValueAtTime(0.0005, now + 1.9);
      chime.connect(cGain);
      cGain.connect(this.sfxBus);
      chime.start(now);
      chime.stop(now + 1.95);
    }, 3400);
  }

  public stopAmbient(): void {
    this.ambientActive = false;
    if (this.ambientTimer !== null) {
      clearInterval(this.ambientTimer);
      this.ambientTimer = null;
    }
    this.ambientNodes.forEach((n) => {
      try {
        if ('stop' in n && typeof (n as OscillatorNode).stop === 'function') {
          (n as OscillatorNode).stop();
        }
        n.disconnect();
      } catch {
        // ignore
      }
    });
    this.ambientNodes = [];
  }
}

export const audioEngine = new AudioEngine();
