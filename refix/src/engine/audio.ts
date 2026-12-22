import type { Settings } from './settings.ts';

type Channel = 'effects' | 'ambience' | 'ui';

/** Every sound is synthesised, so there are no audio files to load or license. */
export class Audio {
  private ctx: AudioContext | null = null;
  private gains = {} as Record<Channel | 'master', GainNode>;
  private noise!: AudioBuffer;
  private levels: Settings;
  constructor(s: Settings) { this.levels = s; }

  /** Must be called from a click or key press. */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    try { this.ctx = new AudioContext(); } catch { return; }
    const c = this.ctx;
    this.gains.master = c.createGain();
    this.gains.master.connect(c.destination);
    for (const k of ['effects', 'ambience', 'ui'] as Channel[]) { this.gains[k] = c.createGain(); this.gains[k].connect(this.gains.master); }
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.apply(this.levels);
    this.room();
  }

  apply(s: Settings) {
    this.levels = s;
    if (!this.ctx) return;
    for (const k of ['master', 'effects', 'ambience', 'ui'] as const) this.gains[k].gain.setTargetAtTime(s[k] ** 1.6, this.ctx.currentTime, 0.03);
  }

  private room() {
    const c = this.ctx!, air = c.createBufferSource(), lp = c.createBiquadFilter(), g = c.createGain();
    air.buffer = this.noise; air.loop = true;
    lp.type = 'lowpass'; lp.frequency.value = 180; g.gain.value = 0.16;
    air.connect(lp).connect(g).connect(this.gains.ambience); air.start();
    for (const [f, v] of [[100, 0.012], [200, 0.006], [300, 0.003]]) {
      const o = c.createOscillator(), og = c.createGain();
      o.frequency.value = f; og.gain.value = v;
      o.connect(og).connect(this.gains.ambience); o.start();
    }
  }

  private burst(freq: number, q: number, len: number, vol: number, type: BiquadFilterType = 'bandpass', ch: Channel = 'effects') {
    const c = this.ctx; if (!c) return;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime;
    s.buffer = this.noise;
    f.type = type; f.frequency.value = freq * (0.94 + Math.random() * 0.12); f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(this.gains[ch]);
    s.start(t, Math.random(), len + 0.02);
  }
  private tone(freq: number, len: number, vol: number, type: OscillatorType = 'sine', ch: Channel = 'effects', to = freq, delay = 0) {
    const c = this.ctx; if (!c) return;
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + delay;
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(this.gains[ch]);
    o.start(t); o.stop(t + len + 0.02);
  }

  step() { this.burst(170, 0.8, 0.13, 0.55, 'lowpass'); this.burst(1400, 0.6, 0.05, 0.05); }
  ratchet(tight = 0) { this.burst(2600 + tight * 900, 5, 0.035, 0.22 + tight * 0.25); }
  snug() { this.burst(1500, 3, 0.09, 0.5); this.tone(620, 0.09, 0.08, 'triangle', 'effects', 380); }
  slip() { this.burst(3400, 2, 0.14, 0.6); this.burst(5200, 6, 0.09, 0.35); }
  tick() { this.burst(5200, 9, 0.05, 0.4); this.tone(3900, 0.06, 0.05); }
  clip() { this.burst(1900, 2.5, 0.05, 0.9); this.tone(420, 0.06, 0.16, 'triangle', 'effects', 180); }
  snap() { this.burst(2600, 1, 0.12, 1); this.tone(240, 0.12, 0.25, 'square', 'effects', 90); }
  connector() { this.burst(3100, 5, 0.03, 0.6); this.tone(1300, 0.03, 0.07, 'triangle', 'effects', 900); }
  lay() { this.burst(520, 1.2, 0.08, 0.5); this.burst(2300, 3, 0.03, 0.14); }
  thud() { this.burst(210, 0.9, 0.16, 0.8, 'lowpass'); }
  tear() { this.burst(4300, 0.8, 0.3, 0.6, 'highpass'); }
  spark() { this.burst(6500, 0.7, 0.07, 0.8, 'highpass'); this.burst(5200, 0.7, 0.16, 0.3, 'highpass'); }
  toggle() { this.burst(1700, 4, 0.04, 0.6); }
  click() { this.burst(2400, 3, 0.03, 0.25, 'bandpass', 'ui'); }
  buzz() { for (const d of [0, 0.22]) this.tone(165, 0.15, 0.2, 'sawtooth', 'effects', 160, d); }
  chime(ok: boolean) { this.tone(ok ? 660 : 300, 0.16, 0.1, 'sine', 'ui'); this.tone(ok ? 880 : 220, 0.26, 0.1, 'sine', 'ui', ok ? 880 : 210, 0.13); }
}
