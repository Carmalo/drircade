// All sound is synthesised here: engines, tyres, nitro, crashes, ambience, menu clicks and the music.
import { clamp, lerp, rng } from '../world/noise.js';
const ENGINE = {
  hatch: [46, 1, 0.5, 3],
  rally: [44, 1.2, 0.8, 3],
  muscle: [27, 1.5, 1, 4],
  pickup: [30, 1.1, 0.8, 4],
  bike: [78, 0.9, 0.6, 2],
  van: [33, 0.9, 0.6, 3],
  super: [52, 1.1, 0.7, 5],
  semi: [17, 1.7, 1, 6],
  roadster: [40, 1.1, 0.6, 3],
  tuner: [48, 1.3, 0.8, 3],
  brake: [34, 1.2, 0.9, 4],
  coupe: [38, 1.2, 0.8, 4],
  gt: [36, 1.3, 0.8, 6],
  concept: [56, 1, 0.8, 6],
}; // base Hz, growl, sub, cylinders-ish
const CH = [
  [0, 3, 7, 10],
  [-4, 0, 3, 7],
  [-9, -5, -2, 3],
  [-2, 2, 5, 9],
];
export class Audio {
  constructor(vol) {
    this.vol = vol;
    this.ctx = null;
    this.want = null;
    this.last = {};
  }
  // Phones only allow this from inside a tap
  start() {
    if (this.ctx) {
      if (this.ctx.state !== 'running') this.ctx.resume();
      return;
    }
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    const c = (this.ctx = new A());
    const cmp = c.createDynamicsCompressor();
    cmp.threshold.value = -14;
    cmp.ratio.value = 5;
    cmp.connect(c.destination);
    this.master = this.g(0, cmp);
    this.bus = { engine: this.g(1, this.master), sfx: this.g(1, this.master), music: this.g(1, this.master) };
    const n = c.sampleRate * 2,
      b = (this.noise = c.createBuffer(1, n, c.sampleRate)),
      d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.loops = {};
    const loop = (k, type, f, q, bus) => {
      const s = c.createBufferSource();
      s.buffer = b;
      s.loop = true;
      const fl = c.createBiquadFilter();
      fl.type = type;
      fl.frequency.value = f;
      fl.Q.value = q;
      const g = this.g(0, this.bus[bus]);
      s.connect(fl).connect(g);
      s.start(0, Math.random());
      this.loops[k] = { g, fl };
    };
    loop('tyre', 'bandpass', 1500, 5, 'sfx');
    loop('tyre2', 'bandpass', 2600, 9, 'sfx');
    loop('dirt', 'lowpass', 700, 0.5, 'sfx');
    loop('nitro', 'bandpass', 900, 0.7, 'sfx');
    loop('wind', 'lowpass', 500, 0.4, 'sfx');
    loop('amb', 'lowpass', 380, 0.3, 'sfx');
    loop('scrape', 'bandpass', 3400, 2, 'sfx');
    this.volumes(this.vol);
    if (this.want) this.engine(this.want);
    if (this.song) this.music(this.song.kind, this.song.seed);
    c.resume();
  }
  g(v, to) {
    const g = this.ctx.createGain();
    g.gain.value = v;
    g.connect(to);
    return g;
  }
  volumes(v) {
    this.vol = v;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.muted ? 0 : v.master, t, 0.05);
    this.bus.engine.gain.setTargetAtTime(v.engine, t, 0.05);
    this.bus.sfx.gain.setTargetAtTime(v.sfx, t, 0.05);
    this.bus.music.gain.setTargetAtTime(v.music * 0.7, t, 0.05);
  }
  mute(m) {
    this.muted = m;
    this.volumes(this.vol);
    if (this.ctx) m ? setTimeout(() => this.muted && this.ctx.suspend(), 150) : this.ctx.resume();
  }
  engine(id) {
    this.want = id;
    if (!this.ctx) return;
    this.stopEngine(true);
    if (!id) return;
    const c = this.ctx,
      [base, growl, sub, cyl] = ENGINE[id] || ENGINE.hatch,
      out = this.g(0, this.bus.engine),
      lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 1.4;
    const sh = c.createWaveShaper(),
      cv = new Float32Array(257);
    for (let i = 0; i < 257; i++) {
      const x = i / 128 - 1;
      cv[i] = Math.tanh(x * (2 + growl * 2));
    }
    sh.curve = cv;
    sh.connect(lp).connect(out);
    const o = [
      ['sawtooth', 1, 0.34],
      ['square', 0.5, 0.22 * sub],
      ['sawtooth', 1.506, 0.15],
      ['triangle', 2.01, 0.16],
    ].map(([t, m, g]) => {
      const s = c.createOscillator();
      s.type = t;
      s.connect(this.g(g, sh));
      s.start();
      return [s, m];
    });
    const lfo = c.createOscillator(),
      lg = this.g(0, out.gain);
    lfo.type = 'square';
    lfo.connect(lg);
    lfo.start();
    const tb = c.createOscillator(),
      tg = this.g(0, this.bus.engine);
    tb.type = 'sine';
    tb.connect(tg);
    tb.start();
    this.en = {
      base,
      o,
      lp,
      out,
      lfo,
      lg,
      cyl,
      tb,
      tg,
      stop: () => {
        [lfo, tb, ...o.map(x => x[0])].forEach(x => x.stop(c.currentTime + 0.1));
      },
    };
  }
  stopEngine(keep) {
    if (!keep) this.want = null;
    if (this.en) {
      this.en.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03);
      this.en.stop();
      this.en = null;
    }
    if (this.ctx)
      for (const k in this.loops) this.loops[k].g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
  }
  drive(c, amb, dt) {
    // every frame while racing
    if (!this.ctx || !this.en) return;
    const t = this.ctx.currentTime,
      S = (p, v, k = 0.04) => p.setTargetAtTime(v, t, k),
      e = this.en,
      th = c.in.gas,
      f = e.base * (0.75 + 3.1 * c.rpm);
    for (const [o, m] of e.o) S(o.frequency, f * m, 0.03);
    S(e.lp.frequency, 260 + 2600 * c.rpm * (0.35 + 0.65 * th) + 900 * c.boost);
    S(e.out.gain, 0.16 + 0.14 * th + 0.08 * c.rpm);
    S(e.lfo.frequency, f * 0.25);
    S(e.lg.gain, 0.03 * (1 - c.rpm));
    S(e.tb.frequency, 500 + 2600 * c.rpm);
    S(e.tg.gain, 0.012 * c.rpm * th + 0.02 * c.boost);
    const g = c.gnd,
      sl = c.air ? 0 : clamp((Math.abs(c.vl) - 1.5) / 8, 0, 1) * clamp(c.speed / 12, 0, 1),
      hard = 1 - clamp(g.cover * 1.2 + (g.type === 'dirt' ? 1 : 0), 0, 1),
      br = c.in.brake > 0.6 && c.speed > 18 ? 0.25 : 0;
    const L = this.loops;
    S(L.tyre.g.gain, 0.5 * Math.max(sl, br) * hard * (1 - 0.6 * g.wet));
    S(L.tyre.fl.frequency, 900 + 500 * sl + c.speed * 8);
    S(L.tyre2.g.gain, 0.28 * sl * sl * hard * (1 - 0.8 * g.wet));
    S(L.tyre2.fl.frequency, 1700 + 700 * sl + Math.sin(t * 7) * 60);
    S(
      L.dirt.g.gain,
      clamp(c.speed / 45, 0, 1) *
        (0.12 + 0.5 * (1 - hard) + 0.5 * sl * (1 - hard) + 0.35 * g.wet) *
        (c.air ? 0.1 : 1),
    );
    S(L.dirt.fl.frequency, 420 + 900 * g.wet + 300 * sl);
    S(L.nitro.g.gain, 0.42 * c.boost);
    S(L.nitro.fl.frequency, 600 + 1500 * c.boost);
    S(L.wind.g.gain, 0.3 * clamp(c.speed / 75, 0, 1) ** 2);
    S(L.wind.fl.frequency, 300 + c.speed * 11);
    S(
      L.amb.g.gain,
      { sea: 0.12, wind: 0.11, city: 0.06, birds: 0.03 }[amb] * (0.7 + 0.3 * Math.sin(t * 0.5)),
    );
    S(L.scrape.g.gain, 0, 0.08);
  }
  scrape(v) {
    if (this.ctx)
      this.loops.scrape.g.gain.setTargetAtTime(clamp(v / 60, 0, 0.35), this.ctx.currentTime, 0.01);
  }
  burst(type, f, q, v, dur, bus = 'sfx', f1) {
    if (!this.ctx) return;
    const c = this.ctx,
      s = c.createBufferSource();
    s.buffer = this.noise;
    const fl = c.createBiquadFilter();
    fl.type = type;
    fl.frequency.setValueAtTime(f, c.currentTime);
    if (f1) fl.frequency.exponentialRampToValueAtTime(f1, c.currentTime + dur);
    fl.Q.value = q;
    const g = this.g(v, this.bus[bus]);
    g.gain.exponentialRampToValueAtTime(0.0008, c.currentTime + dur);
    s.connect(fl).connect(g);
    s.start(c.currentTime, Math.random());
    s.stop(c.currentTime + dur);
  }
  tone(type, f, f1, v, dur, bus = 'sfx', at = 0) {
    if (!this.ctx) return;
    const c = this.ctx,
      t = c.currentTime + at,
      o = c.createOscillator(),
      g = this.g(0, this.bus[bus]);
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g);
    o.start(t);
    o.stop(t + dur + 0.02);
  }
  crash(v) {
    const k = clamp(v / 22, 0.15, 1);
    this.tone('sine', 110, 38, 0.8 * k, 0.28);
    this.burst('lowpass', 1400, 0.6, 0.8 * k, 0.22);
    this.burst('bandpass', 3200, 2, 0.45 * k, 0.35, 'sfx', 1400);
    if (k > 0.5)
      for (let i = 0; i < 4; i++)
        this.tone('triangle', 1700 + i * 520, 900, 0.05, 0.14, 'sfx', 0.05 + i * 0.045);
  }
  sfx(n) {
    switch (n) {
      case 'move':
        return this.tone('square', 420, 520, 0.05, 0.045);
      case 'ok':
        this.tone('square', 392, 0, 0.07, 0.07);
        return this.tone('square', 588, 0, 0.07, 0.12, 'sfx', 0.06);
      case 'back':
        return this.tone('square', 392, 262, 0.07, 0.11);
      case 'deny':
        this.tone('sawtooth', 150, 120, 0.1, 0.13);
        return this.tone('sawtooth', 120, 95, 0.1, 0.16, 'sfx', 0.12);
      case 'buy':
        this.burst('highpass', 3000, 1, 0.2, 0.08);
        this.tone('triangle', 660, 0, 0.16, 0.12);
        return this.tone('triangle', 990, 0, 0.16, 0.25, 'sfx', 0.09);
      case 'unlock':
        return [0, 4, 7, 12, 16].forEach((s, i) =>
          this.tone('triangle', 392 * 2 ** (s / 12), 0, 0.15, 0.4, 'sfx', i * 0.085),
        );
      case 'count':
        return this.tone('square', 440, 0, 0.14, 0.16);
      case 'go':
        this.tone('square', 880, 0, 0.14, 0.5);
        return this.burst('highpass', 2000, 0.7, 0.15, 0.3);
      case 'near':
        this.burst('bandpass', 700, 1, 0.4, 0.25, 'sfx', 2600);
        return this.tone('triangle', 880, 1175, 0.09, 0.14);
      case 'nitro':
        this.burst('lowpass', 300, 0.8, 0.9, 0.4, 'sfx', 2600);
        return this.tone('sine', 70, 150, 0.5, 0.3);
      case 'shift':
        return this.burst('bandpass', 500, 1.2, 0.16, 0.07);
      case 'land':
        this.tone('sine', 85, 42, 0.45, 0.16);
        return this.burst('lowpass', 600, 0.5, 0.3, 0.12);
      case 'lap':
        this.tone('triangle', 784, 0, 0.13, 0.13);
        return this.tone('triangle', 1047, 0, 0.13, 0.3, 'sfx', 0.11);
      case 'out':
        this.tone('sawtooth', 330, 110, 0.13, 0.5);
        return;
      case 'bell':
        this.tone('sine', 1250, 0, 0.1, 0.35);
        return;
      case 'splash':
        return this.burst('lowpass', 900, 0.5, 0.55, 0.5, 'sfx', 300);
      case 'shutter':
        this.burst('highpass', 2500, 1, 0.3, 0.04);
        return setTimeout(() => this.burst('highpass', 1800, 1, 0.3, 0.06), 70);
    }
  }
  // ---- music: a small step sequencer. Same band everywhere, different key, tempo and energy per place.
  music(kind, seed = 1) {
    this.song = kind ? { kind, seed } : null;
    clearInterval(this.seq);
    if (!this.ctx || !kind) return;
    const c = this.ctx,
      r = rng(seed * 31 + 7),
      race = kind === 'race',
      bpm = race ? 118 + Math.floor(r() * 5) * 4 : 88,
      root = 41 + Math.floor(r() * 7),
      hz = n => 440 * 2 ** ((n - 69) / 12),
      six = 60 / bpm / 4,
      arp = Array.from({ length: 16 }, () => (r() < 0.62 ? Math.floor(r() * 4) : -1)),
      bass = Array.from({ length: 16 }, (_, i) => (i % 4 === 0 || r() < 0.45 ? (r() < 0.16 ? 12 : 0) : null));
    let step = 0,
      next = c.currentTime + 0.08;
    const bus = this.bus.music;
    const note = (type, f, t, d, v, cut, q = 1) => {
      const o = c.createOscillator(),
        o2 = c.createOscillator(),
        l = c.createBiquadFilter(),
        g = c.createGain();
      o.type = o2.type = type;
      o.frequency.value = f;
      o2.frequency.value = f;
      o2.detune.value = 9;
      l.type = 'lowpass';
      l.Q.value = q;
      l.frequency.setValueAtTime(cut, t);
      l.frequency.exponentialRampToValueAtTime(Math.max(120, cut * 0.3), t + d);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0006, t + d);
      o.connect(l);
      o2.connect(l);
      l.connect(g).connect(bus);
      o.start(t);
      o2.start(t);
      o.stop(t + d + 0.03);
      o2.stop(t + d + 0.03);
    };
    const hat = (t, v, d = 0.04) => {
        const s = c.createBufferSource();
        s.buffer = this.noise;
        const f = c.createBiquadFilter();
        f.type = 'highpass';
        f.frequency.value = 7500;
        const g = c.createGain();
        g.gain.setValueAtTime(v, t);
        g.gain.exponentialRampToValueAtTime(0.0005, t + d);
        s.connect(f).connect(g).connect(bus);
        s.start(t, r());
        s.stop(t + d);
      },
      snare = t => {
        const s = c.createBufferSource();
        s.buffer = this.noise;
        const f = c.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.value = 1900;
        f.Q.value = 0.6;
        const g = c.createGain();
        g.gain.setValueAtTime(0.42, t);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.17);
        s.connect(f).connect(g).connect(bus);
        s.start(t, r());
        s.stop(t + 0.18);
      },
      kick = t => {
        const o = c.createOscillator(),
          g = c.createGain();
        o.frequency.setValueAtTime(140, t);
        o.frequency.exponentialRampToValueAtTime(44, t + 0.12);
        g.gain.setValueAtTime(0.75, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        o.connect(g).connect(bus);
        o.start(t);
        o.stop(t + 0.26);
      };
    this.seq = setInterval(() => {
      if (c.state !== 'running') {
        next = c.currentTime + 0.08;
        return;
      }
      if (next < c.currentTime) next = c.currentTime + 0.05;
      while (next < c.currentTime + 0.22) {
        const s = step % 16,
          bar = Math.floor(step / 16),
          ch = CH[Math.floor(bar / 2) % 4],
          sec = bar % 32,
          full = race ? sec > 3 : false,
          brk = race && sec >= 24 && sec < 28,
          t = next + (s % 2 ? six * 0.08 : 0);
        if (race) {
          if (full && !brk && (s % 4 === 0 || (s === 14 && bar % 4 === 3))) kick(t);
          if (full && !brk && s % 8 === 4) snare(t);
          if (sec > 1) hat(t, s % 4 === 2 ? 0.15 : 0.055, s % 4 === 2 ? 0.09 : 0.035);
          if (bass[s] != null)
            note('sawtooth', hz(root - 12 + ch[0] + bass[s]), t, six * 1.7, 0.24, brk ? 380 : 950, 5);
          if (arp[s] >= 0 && sec > 7)
            note('square', hz(root + 24 + ch[arp[s]]), t, six * 1.4, 0.045, 2600, 2);
          if (s === 0 && bar % 2 === 0)
            for (const n of ch) note('sawtooth', hz(root + 12 + n), t, six * 30, 0.035, 1300, 0.7);
        } else {
          if (s === 0 && bar % 2 === 0)
            for (const n of ch) note('triangle', hz(root + 12 + n), t, six * 31, 0.075, 1500, 0.5);
          if (s % 8 === 0) note('triangle', hz(root - 12 + ch[0]), t, six * 6, 0.2, 500);
          if (arp[s] >= 0 && s % 2 === 0 && bar % 8 > 1)
            note('triangle', hz(root + 24 + ch[arp[s]]), t, six * 5, 0.06, 2400);
          if (bar % 8 > 3) hat(t, s % 4 === 2 ? 0.05 : 0.018);
        }
        next += six;
        step++;
      }
    }, 60);
  }
}
