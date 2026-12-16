/**
 * Clean opt-in WebAudio harmonic synthesizer for the Fourier-Synthese & Akustik-Labor.
 * Zero external files; only activates when explicitly toggled by user gesture, and silences cleanly on stop/switch.
 */
class HarmonicAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private oscs: OscillatorNode[] = [];
  private gains: GainNode[] = [];
  private active = false;

  public update(enabled: boolean, f0Hz: number, harmonics: number[]): void {
    if (!enabled) {
      this.stop();
      return;
    }
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.12;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    if (!this.active) {
      this.oscs = [];
      this.gains = [];
      for (let i = 0; i < 7; i++) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = f0Hz * (i + 1);
        g.gain.value = 0;
        osc.connect(g);
        g.connect(this.masterGain!);
        osc.start();
        this.oscs.push(osc);
        this.gains.push(g);
      }
      this.active = true;
    }

    const now = this.ctx.currentTime;
    const sum = harmonics.reduce((acc, a) => acc + Math.abs(a), 0) || 1;
    for (let i = 0; i < this.oscs.length; i++) {
      const amp = Math.abs(harmonics[i] ?? 0) / sum;
      this.oscs[i].frequency.setTargetAtTime(Math.max(55, Math.min(4400, f0Hz * (i + 1))), now, 0.03);
      this.gains[i].gain.setTargetAtTime(amp * 0.9, now, 0.03);
    }
  }

  public stop(): void {
    if (!this.active) return;
    for (const osc of this.oscs) {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // already stopped
      }
    }
    for (const g of this.gains) {
      try {
        g.disconnect();
      } catch {
        // ignore
      }
    }
    this.oscs = [];
    this.gains = [];
    this.active = false;
  }
}

export const fourierAudio = new HarmonicAudioEngine();

/**
 * Opt-in WebAudio GW150914 Gravitational-Wave Chirp synthesizer for cap-ligo.
 * Tracks live inspiral frequency (35 Hz -> 260 Hz) and ringdown envelope smoothly.
 */
class LigoChirpAudioEngine {
  private ctx: AudioContext | null = null;
  private osc: OscillatorNode | null = null;
  private gain: GainNode | null = null;
  private active = false;
  public enabled = false;

  public setEnabled(on: boolean): void {
    this.enabled = on;
    if (!on) this.stop();
  }

  public update(playing: boolean, freqHz: number, mergerFrac: number): void {
    if (!this.enabled || !playing) {
      this.stop();
      return;
    }
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.active) {
      this.osc = this.ctx.createOscillator();
      this.gain = this.ctx.createGain();
      this.osc.type = 'sine';
      this.osc.frequency.value = Math.max(35, Math.min(480, freqHz));
      this.gain.gain.value = 0.001;
      this.osc.connect(this.gain);
      this.gain.connect(this.ctx.destination);
      this.osc.start();
      this.active = true;
    }
    const now = this.ctx.currentTime;
    const clampedF = Math.max(38, Math.min(420, freqHz));
    // Realistic inspiral rise -> merger peak around 0.84 -> exponential ringdown silence
    const env =
      mergerFrac < 0.85
        ? 0.015 + 0.12 * Math.pow(Math.max(0, mergerFrac / 0.85), 2.2)
        : 0.135 * Math.exp(-(mergerFrac - 0.85) * 28);
    this.osc?.frequency.setTargetAtTime(clampedF, now, 0.025);
    this.gain?.gain.setTargetAtTime(Math.max(0.0005, env), now, 0.025);
  }

  public stop(): void {
    if (!this.active) return;
    try {
      this.osc?.stop();
      this.osc?.disconnect();
      this.gain?.disconnect();
    } catch {
      // ignore
    }
    this.osc = null;
    this.gain = null;
    this.active = false;
  }
}

export const ligoChirpAudio = new LigoChirpAudioEngine();
