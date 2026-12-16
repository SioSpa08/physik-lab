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
