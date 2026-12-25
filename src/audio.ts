// All sound is synthesised; there are no audio files.
export class Sound {
  private ctx: AudioContext | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private noise: AudioBuffer | null = null;

  /** Must be called from a user gesture. */
  start() {
    if (this.ctx) { void this.ctx.resume(); return; }
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    const buf = this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = this.windFilter = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 400; f.Q.value = 0.6;
    const g = this.windGain = ctx.createGain(); g.gain.value = 0.03;
    src.connect(f).connect(g).connect(ctx.destination); src.start();
  }

  /** 0 = calm, 1 = full gust. */
  wind(level: number) {
    if (!this.ctx || !this.windGain || !this.windFilter) return;
    const t = this.ctx.currentTime;
    this.windGain.gain.setTargetAtTime(0.03 + level * 0.22, t, 0.25);
    this.windFilter.frequency.setTargetAtTime(350 + level * 700, t, 0.3);
  }

  bark() {
    const ctx = this.ctx; if (!ctx || !this.noise) return;
    for (const off of [0, 0.19]) {
      const t = ctx.currentTime + off;
      const o = ctx.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(120, t + 0.11);
      const n = ctx.createBufferSource(); n.buffer = this.noise;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      o.connect(lp); n.connect(lp); lp.connect(g).connect(ctx.destination);
      o.start(t); o.stop(t + 0.16); n.start(t); n.stop(t + 0.16);
    }
  }

  hooves() { for (let i = 0; i < 9; i++) this.tone(90 + Math.random() * 40, 0.09, 0.09, 'sine', i * 0.085 + Math.random() * 0.03); }

  crack() { this.tone(1400 + Math.random() * 900, 0.06, 0.05, 'square'); }
  rumble() { for (let i = 0; i < 14; i++) this.tone(45 + Math.random() * 30, 0.7, 0.16, 'sine', i * 0.35); }

  thump() { this.tone(70, 0.35, 0.25, 'sine'); }

  chime() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 2.6, 0.07, 'sine', i * 0.55));
  }

  private tone(freq: number, dur: number, vol: number, type: OscillatorType, delay = 0) {
    const ctx = this.ctx; if (!ctx) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.05);
  }
}
