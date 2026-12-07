/* ================= drircade core ================= */
const DC = window.DC = { games: [] };
DC.rand = (a, b) => a + Math.random() * (b - a);
DC.randi = (a, b) => Math.floor(DC.rand(a, b + 1));
DC.pick = arr => arr[Math.floor(Math.random() * arr.length)];
DC.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
DC.lerp = (a, b, t) => a + (b - a) * t;
DC.store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem('drc_' + k)); return v ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('drc_' + k, JSON.stringify(v)); } catch {} }
};
DC.opts = DC.store.get('opts', { sound: true, volume: 0.75, shake: true });
DC.saveOpts = () => DC.store.set('opts', DC.opts);
DC.PALETTE = ['#FF6FA3', '#FFD34D', '#5EE07A', '#5CC8FF', '#B98CFF', '#FF8A4C'];

/* ---------------- sound: everything is synthesized ---------------- */
const A = DC.audio = { ctx: null, master: null, noise: null };
A.get = () => {
  if (!A.ctx) {
    try {
      A.ctx = new (window.AudioContext || window.webkitAudioContext)();
      A.master = A.ctx.createGain(); A.master.connect(A.ctx.destination);
      const comp = A.ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
      A.master.disconnect(); A.master.connect(comp); comp.connect(A.ctx.destination);
      A.noise = A.ctx.createBuffer(1, A.ctx.sampleRate * 0.6, A.ctx.sampleRate);
      const d = A.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch { return null; }
  }
  if (A.ctx.state === 'suspended') A.ctx.resume();
  A.master.gain.value = DC.opts.sound ? DC.opts.volume : 0;
  return DC.opts.sound ? A.ctx : null;
};
function tone(type, f0, f1, dur, vol, when = 0, lin = false) {
  const a = A.get(); if (!a) return null;
  const t = a.currentTime + when, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) lin ? o.frequency.linearRampToValueAtTime(f1, t + dur) : o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(A.master); o.start(t); o.stop(t + dur + 0.03);
  return { o, g, t };
}
function hiss(dur, vol, type, f0, f1, q = 1, when = 0) {
  const a = A.get(); if (!a) return;
  const t = a.currentTime + when, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  s.buffer = A.noise; s.playbackRate.value = 0.8 + Math.random() * 0.4; f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(A.master); s.start(t, Math.random() * 0.3); s.stop(t + dur + 0.03);
}
function wobble(r, rate, depth) {
  if (!r) return; const a = A.ctx, l = a.createOscillator(), lg = a.createGain();
  l.frequency.value = rate; lg.gain.value = depth; l.connect(lg).connect(r.o.frequency); l.start(r.t); l.stop(r.t + 0.6);
}
const vary = (p = 1) => p * (0.96 + Math.random() * 0.08);
DC.sfx = {
  pop(p = 1) { p = vary(p); tone('sine', 380 * p, 1500 * p, 0.07, 0.5); hiss(0.03, 0.32, 'bandpass', 2600 * p, 1800 * p, 2); tone('sine', 900 * p, 2400 * p, 0.05, 0.16, 0.025); },
  bigpop(p = 1) { p = vary(p); tone('sine', 220 * p, 900 * p, 0.12, 0.55); hiss(0.08, 0.45, 'bandpass', 1500 * p, 600, 1.5); tone('triangle', 600 * p, 1600 * p, 0.08, 0.2, 0.03); },
  click(p = 1) { p = vary(p); hiss(0.016, 0.55, 'highpass', 3800, 3000, 0.7); tone('square', 1900 * p, 1200 * p, 0.016, 0.1); tone('sine', 160 * p, 90, 0.05, 0.3); hiss(0.013, 0.3, 'highpass', 4600, 4000, 0.7, 0.07); tone('square', 2500 * p, 1700 * p, 0.011, 0.06, 0.07); },
  tick(p = 1) { p = vary(p); hiss(0.012, 0.4, 'highpass', 5000 * p, 4200, 0.8); tone('square', 2600 * p, 2000 * p, 0.01, 0.05); },
  squish(p = 1) { p = vary(p); const r = tone('sine', 260 * p, 95 * p, 0.3, 0.45); wobble(r, 22, 40 * p); hiss(0.24, 0.35, 'lowpass', 1400 * p, 180, 6); tone('triangle', 520 * p, 300 * p, 0.1, 0.1, 0.04); },
  boing(p = 1) { const r = tone('sine', 180 * p, 760 * p, 0.4, 0.38); wobble(r, 16, 60 * p); },
  thud(p = 1) { hiss(0.08, 0.4, 'lowpass', 700 * p, 100, 1); tone('sine', 130 * p, 55, 0.1, 0.4); },
  ding(p = 1) { p = vary(p); tone('sine', 1046 * p, 1046 * p, 0.35, 0.22); tone('sine', 2093 * p, 2093 * p, 0.2, 0.06); tone('triangle', 1568 * p, 1568 * p, 0.25, 0.05, 0.01); },
  coin(p = 1) { tone('square', 988 * p, 988 * p, 0.06, 0.08); tone('square', 1319 * p, 1319 * p, 0.18, 0.08, 0.06); },
  buzz() { tone('sawtooth', 150, 90, 0.25, 0.16); hiss(0.18, 0.2, 'lowpass', 900, 200, 1); },
  whoosh(p = 1) { hiss(0.18, 0.35, 'bandpass', 600 * p, 2400 * p, 1.2); },
  slice(p = 1) { hiss(0.12, 0.45, 'highpass', 2200 * p, 6000, 0.9); tone('sine', 1800 * p, 600 * p, 0.08, 0.08); },
  zap(p = 1) { tone('sawtooth', 880 * p, 220 * p, 0.12, 0.08); },
  note(f, dur = 0.25, vol = 0.2, type = 'triangle') { tone(type, f, f, dur, vol); tone('sine', f * 2, f * 2, dur * 0.6, vol * 0.25); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone('triangle', f, f * 0.97, 0.22, 0.18, i * 0.13, true)); },
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => { tone('triangle', f, f, 0.3, 0.2, i * 0.08, true); tone('sine', f * 2, f * 2, 0.2, 0.05, i * 0.08, true); }); },
  level() { [659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.2, 0.2, i * 0.07, true)); },
  ui() { tone('sine', 700, 950, 0.05, 0.12); hiss(0.01, 0.18, 'highpass', 4000, 3500, 0.7); },
  hover() { tone('sine', 1200, 1300, 0.025, 0.04); },
  sizzle(p = 1) { hiss(0.25, 0.12, 'highpass', 3000 * p, 6000, 0.5); },
  splash(p = 1) { hiss(0.2, 0.25, 'bandpass', 900 * p, 300, 1.5); tone('sine', 500 * p, 250 * p, 0.12, 0.1); },
};
const NOTES = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];
DC.scale = i => NOTES[((i % NOTES.length) + NOTES.length) % NOTES.length] * (i >= NOTES.length ? 2 : 1);

/* ---------------- particles (drawn by each game on its own canvas) ---------------- */
DC.Particles = class {
  constructor() { this.list = []; }
  burst(x, y, color, n = 14, speed = 220, opt = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = speed * (0.35 + Math.random() * 0.8);
      this.list.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (opt.up ?? 60), life: (opt.life ?? 0.6) * (0.7 + Math.random() * 0.6), max: opt.life ?? 0.6,
        color: Array.isArray(color) ? DC.pick(color) : color, r: (opt.size ?? 4) * (0.5 + Math.random()), kind: opt.kind ?? 'dot', g: opt.gravity ?? 600, spin: DC.rand(-8, 8), a: Math.random() * 6 });
    }
  }
  ring(x, y, color, r = 6, grow = 140, life = 0.35) { this.list.push({ x, y, vx: 0, vy: 0, life, max: life, color, r, grow, kind: 'ring', g: 0 }); }
  text(x, y, str, color = '#fff', size = 20) { this.list.push({ x, y, vx: 0, vy: -70, life: 0.8, max: 0.8, color, r: size, kind: 'text', str, g: 0 }); }
  update(dt) {
    for (const p of this.list) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.vx *= 0.985; if (p.grow) p.r += p.grow * dt; if (p.spin) p.a += p.spin * dt; }
    this.list = this.list.filter(p => p.life > 0);
  }
  draw(cx) {
    for (const p of this.list) {
      const k = Math.max(0, p.life / p.max); cx.globalAlpha = Math.min(1, k * 1.4); cx.fillStyle = p.color; cx.strokeStyle = p.color;
      if (p.kind === 'ring') { cx.lineWidth = 3 * k + 0.5; cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 7); cx.stroke(); }
      else if (p.kind === 'sq') { cx.save(); cx.translate(p.x, p.y); cx.rotate(p.a); cx.fillRect(-p.r / 2, -p.r / 2, p.r, p.r); cx.restore(); }
      else if (p.kind === 'text') { cx.font = `700 ${p.r}px Fredoka, system-ui`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.lineWidth = 4; cx.strokeStyle = 'rgba(20,14,40,.8)'; cx.strokeText(p.str, p.x, p.y); cx.fillText(p.str, p.x, p.y); }
      else { cx.beginPath(); cx.arc(p.x, p.y, p.r * (p.kind === 'blob' ? 1.3 : 0.8) * (0.4 + k * 0.6), 0, 7); cx.fill(); }
    }
    cx.globalAlpha = 1;
  }
};

/* ---------------- drawing helpers ---------------- */
DC.rr = (cx, x, y, w, h, r) => { cx.beginPath(); cx.roundRect(x, y, w, h, r); };
DC.shade = (hex, amt) => { // amt -1..1
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const t = amt < 0 ? 0 : 255, p = Math.abs(amt);
  r = Math.round((t - r) * p + r); g = Math.round((t - g) * p + g); b = Math.round((t - b) * p + b);
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
};
DC.bubble = (cx, x, y, r, tint = '170,225,255', alpha = 1) => {
  cx.save(); cx.globalAlpha *= alpha;
  const g = cx.createRadialGradient(x - r * .3, y - r * .35, r * .1, x, y, r);
  g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(0.35, `rgba(${tint},.3)`); g.addColorStop(1, `rgba(${tint},.6)`);
  cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill();
  cx.strokeStyle = `rgba(230,248,255,.85)`; cx.lineWidth = Math.max(1, r * .1); cx.stroke();
  cx.fillStyle = '#fff'; cx.beginPath(); cx.ellipse(x - r * .38, y - r * .4, r * .28, r * .17, -0.6, 0, 7); cx.fill();
  cx.restore();
};
DC.jelly = (cx, x, y, w, h, color, wob = 0, r = 8) => {
  cx.save(); cx.translate(x + w / 2, y + h); cx.scale(1 + wob, 1 - wob);
  cx.fillStyle = DC.shade(color, -0.25); DC.rr(cx, -w / 2, -h, w, h, r); cx.fill();
  cx.fillStyle = color; DC.rr(cx, -w / 2, -h, w, h - 4, r); cx.fill();
  cx.fillStyle = 'rgba(255,255,255,.45)'; DC.rr(cx, -w / 2 + w * .18, -h + h * .14, w * .3, Math.max(3, h * .12), 3); cx.fill();
  cx.restore();
};

/* ---------------- game runner ---------------- */
DC.register = g => DC.games.push(g);
DC.best = (id) => DC.store.get('best_' + id, null);

DC.makeAPI = function (game, stage, ui) {
  const cleanups = [];
  let rafId = 0, running = true, shakeAmt = 0;
  const api = {
    stage, P: new DC.Particles(), sfx: DC.sfx, ended: false,
    on(el, ev, fn, o) { el.addEventListener(ev, fn, o); cleanups.push(() => el.removeEventListener(ev, fn, o)); },
    after(ms, fn) { const id = setTimeout(() => running && fn(), ms); cleanups.push(() => clearTimeout(id)); },
    every(ms, fn) { const id = setInterval(() => running && fn(), ms); cleanups.push(() => clearInterval(id)); },
    canvas(w, h, opt = {}) {
      const cv = document.createElement('canvas'); cv.className = 'gcv'; if (opt.bg) cv.style.background = opt.bg;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = w * dpr; cv.height = h * dpr; const cx = cv.getContext('2d'); cx.scale(dpr, dpr);
      stage.appendChild(cv);
      const fit = () => {
        const cs = getComputedStyle(stage), r = stage.getBoundingClientRect();
        const aw = r.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), ah = r.height - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
        const s = Math.max(0.1, Math.min(aw / w, ah / h));
        cv.style.width = Math.floor(w * s) + 'px'; cv.style.height = Math.floor(h * s) + 'px'; c.scale = s;
      };
      const c = { cv, cx, W: w, H: h, scale: 1, fit,
        pt(e) { const b = cv.getBoundingClientRect(); const t = e.touches ? e.touches[0] || e.changedTouches[0] : e; return { x: (t.clientX - b.left) / b.width * w, y: (t.clientY - b.top) / b.height * h }; } };
      fit(); api.on(window, 'resize', fit); requestAnimationFrame(fit);
      return c;
    },
    loop(fn) {
      let last = performance.now();
      const f = now => { if (!running) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; fn(dt, now / 1000); rafId = requestAnimationFrame(f); };
      rafId = requestAnimationFrame(f);
    },
    shake(n) { if (DC.opts.shake) shakeAmt = Math.max(shakeAmt, n); },
    applyShake(cx, dt) { shakeAmt = Math.max(0, shakeAmt - dt * 40); if (shakeAmt > 0) cx.translate((Math.random() - .5) * shakeAmt, (Math.random() - .5) * shakeAmt); },
    score(n) { ui.score(n); },
    info(html) { ui.info(html); },
    record(score, o = {}) { // save a best without ending the game; returns true if it's a new best
      const prev = DC.best(game.id), better = prev == null || (o.lower ? score < prev : score > prev);
      if (better) { DC.store.set('best_' + game.id, score); ui.best(score); if (window.DRLB && !game.toy && !game.noLb) DRLB.submit(game.id, score); }
      return better;
    },
    end(score, o = {}) { // score: number; o.lower = true when smaller is better; o.unit = 's' | '%' ...
      if (api.ended) return; api.ended = true;
      const prev = DC.best(game.id);
      const better = prev == null || (o.lower ? score < prev : score > prev);
      if (better && (score > 0 || o.lower)) DC.store.set('best_' + game.id, score);
      const lb = window.DRLB && !game.toy && !game.noLb && score > 0 ? DRLB.submit(game.id, score) : null;
      ui.over({ score, prev, isBest: better && (score > 0 || o.lower), unit: o.unit ?? '', title: o.title, msg: o.msg, lb });
    },
  };
  api.stop = () => { running = false; cancelAnimationFrame(rafId); cleanups.forEach(f => f()); stage.innerHTML = ''; stage.removeAttribute('style'); };
  return api;
};
