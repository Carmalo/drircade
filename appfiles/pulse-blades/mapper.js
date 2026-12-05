// Pulse Blades auto-mapper: audio -> onset envelope -> tempo grid -> playable note charts.
// Pure functions, no DOM. Used by mapper-worker.js (browser) and by tests (node).

export const MAPPER_VERSION = 2;

// dir: 0 down, 1 up, 2 left, 3 right, 4 down-left, 5 down-right, 6 up-left, 7 up-right, 8 any (dot)
export const DIRVEC = [[0, -1], [0, 1], [-1, 0], [1, 0], [-0.7071, -0.7071], [0.7071, -0.7071], [-0.7071, 0.7071], [0.7071, 0.7071], [0, 0]];

export const DIFFS = {
  easy:   { label: 'Easy',   sub: 1, nps: 1.15, njs: 10, react: 1.35, doubles: 0.00, bombs: 0.00, walls: 0.00, diag: 0.00, dots: 0.20, gap: 1.0,  handGap: 1.0 },
  normal: { label: 'Normal', sub: 2, nps: 1.9,  njs: 12, react: 1.2,  doubles: 0.05, bombs: 0.03, walls: 0.02, diag: 0.15, dots: 0.06, gap: 0.5,  handGap: 1.0 },
  hard:   { label: 'Hard',   sub: 2, nps: 2.9,  njs: 14, react: 1.0,  doubles: 0.10, bombs: 0.05, walls: 0.04, diag: 0.30, dots: 0.03, gap: 0.5,  handGap: 0.5 },
  expert: { label: 'Expert', sub: 4, nps: 4.1,  njs: 17, react: 0.85, doubles: 0.14, bombs: 0.07, walls: 0.06, diag: 0.40, dots: 0.02, gap: 0.25, handGap: 0.5 },
};

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

function fftInPlace(re, im, cos, sin, rev) {
  const n = re.length;
  for (let i = 0; i < n; i++) {
    const j = rev[i];
    if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1, step = n / size;
    for (let i = 0; i < n; i += size) {
      for (let j = 0, k = 0; j < half; j++, k += step) {
        const a = i + j, b = a + half;
        const tr = re[b] * cos[k] + im[b] * sin[k];
        const ti = -re[b] * sin[k] + im[b] * cos[k];
        re[b] = re[a] - tr; im[b] = im[a] - ti;
        re[a] += tr; im[a] += ti;
      }
    }
  }
}

export function analyze(samples, sampleRate) {
  const ds = Math.max(1, Math.round(sampleRate / 22050));
  const sr = sampleRate / ds;
  const n = Math.floor(samples.length / ds);
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0; const o = i * ds;
    for (let j = 0; j < ds; j++) s += samples[o + j];
    x[i] = s / ds;
  }
  const N = 1024, H = 256, half = N / 2;
  const nf = Math.max(0, Math.floor((n - N) / H) + 1);
  const win = new Float32Array(N);
  for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1));
  const cos = new Float64Array(half), sin = new Float64Array(half);
  for (let k = 0; k < half; k++) { cos[k] = Math.cos((2 * Math.PI * k) / N); sin[k] = Math.sin((2 * Math.PI * k) / N); }
  const rev = new Uint32Array(N); const bits = Math.log2(N);
  for (let i = 0; i < N; i++) { let r = 0; for (let b = 0; b < bits; b++) r = (r << 1) | ((i >> b) & 1); rev[i] = r; }
  const re = new Float64Array(N), im = new Float64Array(N);
  const prev = new Float32Array(half);
  const binHz = sr / N;
  const lowEnd = Math.ceil(160 / binHz), highStart = Math.floor(2500 / binHz);
  const env = new Float32Array(nf), low = new Float32Array(nf), high = new Float32Array(nf), rms = new Float32Array(nf);
  for (let f = 0; f < nf; f++) {
    const o = f * H;
    let e = 0;
    for (let i = 0; i < N; i++) { const v = x[o + i]; re[i] = v * win[i]; im[i] = 0; if (i < H) e += v * v; }
    rms[f] = Math.sqrt(e / H);
    fftInPlace(re, im, cos, sin, rev);
    let fl = 0, ll = 0, hh = 0;
    for (let k = 1; k < half; k++) {
      const m = Math.log1p(Math.hypot(re[k], im[k]));
      const d = m - prev[k];
      if (d > 0) { fl += d; if (k <= lowEnd) ll += d * 3; else if (k >= highStart) hh += d; }
      prev[k] = m;
    }
    env[f] = fl; low[f] = ll; high[f] = hh;
  }
  const fps = sr / H;
  return { fps, env: detrend(env, fps), low: detrend(low, fps), high: detrend(high, fps), rms, duration: samples.length / sampleRate };
}

function detrend(a, fps) {
  // subtract a moving average (~0.3 s), clamp >= 0, scale so the 95th percentile is 1
  const w = Math.max(1, Math.round(fps * 0.15));
  const out = new Float32Array(a.length);
  let sum = 0, cnt = 0;
  const pre = new Float64Array(a.length + 1);
  for (let i = 0; i < a.length; i++) pre[i + 1] = pre[i] + a[i];
  for (let i = 0; i < a.length; i++) {
    const lo = Math.max(0, i - w), hi = Math.min(a.length, i + w + 1);
    const mean = (pre[hi] - pre[lo]) / (hi - lo);
    out[i] = Math.max(0, a[i] - mean);
    sum += out[i]; cnt++;
  }
  const sorted = Array.from(out).filter(v => v > 0).sort((p, q) => p - q);
  const p95 = sorted.length ? sorted[Math.floor(sorted.length * 0.95)] : 1;
  const k = p95 > 0 ? 1 / p95 : 1;
  for (let i = 0; i < out.length; i++) out[i] = Math.min(3, out[i] * k);
  return out;
}

function sampleAt(a, fps, t, rad) {
  const c = Math.round(t * fps), r = Math.max(1, Math.round(rad * fps));
  let m = 0;
  for (let i = c - r; i <= c + r; i++) if (i >= 0 && i < a.length && a[i] > m) m = a[i];
  return m;
}

export function estimateTempo(an) {
  const { env, fps } = an;
  const n = env.length;
  const minLag = Math.floor((fps * 60) / 200), maxLag = Math.ceil((fps * 60) / 60);
  const ac = new Float64Array(maxLag + 2);
  for (let l = minLag; l <= maxLag + 1; l++) {
    let s = 0;
    for (let i = 0; i + l < n; i++) s += env[i] * env[i + l];
    ac[l] = s / (n - l);
  }
  let best = minLag, bestScore = -1;
  for (let l = minLag + 1; l <= maxLag; l++) {
    const bpm = (60 * fps) / l;
    const w = Math.exp(-0.5 * Math.pow(Math.log2(bpm / 125) / 0.8, 2));
    const sc = ac[l] * w;
    if (sc > bestScore && ac[l] >= ac[l - 1] && ac[l] >= ac[l + 1]) { bestScore = sc; best = l; }
  }
  const y0 = ac[best - 1], y1 = ac[best], y2 = ac[best + 1];
  const den = y0 - 2 * y1 + y2;
  const lag = best + (den !== 0 ? (0.5 * (y0 - y2)) / den : 0);
  let bpm = (60 * fps) / lag;
  while (bpm < 88) bpm *= 2;
  while (bpm > 186) bpm /= 2;

  // refine bpm + phase with a comb over the whole song
  const dur = an.duration;
  let top = { score: -1, bpm, offset: 0 };
  for (let b = bpm * 0.975; b <= bpm * 1.025; b += 0.025) {
    const period = 60 / b;
    for (let p = 0; p < 40; p++) {
      const ph = (p / 40) * period;
      let s = 0, c = 0;
      for (let t = ph; t < dur; t += period) { s += env[Math.round(t * fps)] || 0; c++; }
      s /= c;
      if (s > top.score) top = { score: s, bpm: b, offset: ph };
    }
  }
  // local phase polish at frame resolution
  const period = 60 / top.bpm;
  let off = top.offset, offScore = -1;
  for (let d = -0.03; d <= 0.03; d += 1 / fps / 2) {
    const ph = top.offset + d;
    let s = 0, c = 0;
    for (let t = ph; t < dur; t += period) { if (t >= 0) { s += sampleAt(env, fps, t, 0.012); c++; } }
    s /= Math.max(1, c);
    if (s > offScore) { offScore = s; off = ph; }
  }
  off = ((off % period) + period) % period;
  // confidence: on-beat vs off-beat (quarter shifted)
  let on = 0, offb = 0, c = 0;
  for (let t = off; t < dur - period; t += period) { on += sampleAt(env, fps, t, 0.012); offb += sampleAt(env, fps, t + period * 0.25, 0.012); c++; }
  return { bpm: Math.round(top.bpm * 100) / 100, beat: period, offset: off, confidence: on / Math.max(1e-6, offb) };
}

export function generate(an, tempo, diffKey, seedStr) {
  const D = DIFFS[diffKey];
  const rng = mulberry32(hashStr(seedStr + '|' + diffKey));
  const { fps, env, low, high, rms, duration } = an;
  const { beat, offset } = tempo;
  const step = beat / D.sub;

  // loudness, smoothed over ~2 s
  const w = Math.round(fps * 1.0);
  const pre = new Float64Array(rms.length + 1);
  for (let i = 0; i < rms.length; i++) pre[i + 1] = pre[i] + rms[i];
  const loudAt = t => {
    const i = Math.round(t * fps), lo = Math.max(0, i - w), hi = Math.min(rms.length, i + w + 1);
    return hi > lo ? (pre[hi] - pre[lo]) / (hi - lo) : 0;
  };
  const sortedR = Array.from(rms).sort((a, b) => a - b);
  const ref = sortedR[Math.floor(sortedR.length * 0.8)] || 1e-3;
  let firstSound = 0;
  for (let i = 0; i < rms.length; i++) if (rms[i] > ref * 0.15) { firstSound = i / fps; break; }
  let lastSound = duration;
  for (let i = rms.length - 1; i >= 0; i--) if (rms[i] > ref * 0.12) { lastSound = i / fps; break; }

  const start = Math.max(1.4, firstSound + 0.15), end = Math.min(duration - 0.6, lastSound);
  const slots = [];
  const k0 = Math.ceil((start - offset) / step), k1 = Math.floor((end - offset) / step);
  for (let k = k0; k <= k1; k++) {
    const t = offset + k * step;
    const pos = ((k % D.sub) + D.sub) % D.sub;
    const beatIdx = Math.floor((k - pos) / D.sub);
    let wgt;
    if (pos === 0) wgt = beatIdx % 4 === 0 ? 1.15 : 1.0;
    else if (D.sub === 2) wgt = 0.72;
    else wgt = pos === 2 ? 0.75 : 0.5;
    const s = sampleAt(env, fps, t, 0.03);
    const L = Math.min(1.3, Math.max(0.25, Math.sqrt(loudAt(t) / ref)));
    slots.push({ t, v: s * wgt * L, onBeat: pos === 0, low: sampleAt(low, fps, t, 0.03), high: sampleAt(high, fps, t, 0.03) });
  }
  const target = Math.max(8, Math.round(D.nps * (end - start)));
  const select = thr => {
    const out = []; let last = -1e9;
    for (const s of slots) {
      if (s.v < thr) continue;
      if (s.t - last < D.gap * beat - 1e-3) continue;
      out.push(s); last = s.t;
    }
    return out;
  };
  let lo = 0, hi = 3, picked = select(0);
  for (let it = 0; it < 22; it++) {
    const mid = (lo + hi) / 2, p = select(mid);
    if (p.length > target) lo = mid; else hi = mid;
  }
  picked = select(lo);
  const vs = picked.map(p => p.v).sort((a, b) => a - b);
  const q85 = vs[Math.floor(vs.length * 0.85)] || 1;

  const hands = [{ last: -1e9, next: 0 }, { last: -1e9, next: 0 }]; // next: 0 = down family, 1 = up family
  const notes = [];
  let lastHand = 1, prevT = -1e9;
  const pickRow = (fam, col) => {
    const edge = col === 0 || col === 3;
    const r = rng();
    if (fam === 0) return edge ? (r < 0.45 ? 0 : r < 0.8 ? 1 : 2) : (r < 0.75 ? 0 : 2);
    return edge ? (r < 0.6 ? 0 : 1) : 0;
  };
  for (const s of picked) {
    const t = s.t;
    const longRest = t - prevT > 2 * beat;
    let hand = 1 - lastHand;
    if (longRest) hand = s.low > s.high * 1.2 ? 0 : s.high > s.low * 1.2 ? 1 : (rng() < 0.5 ? 0 : 1);
    const ok = h => t - hands[h].last >= D.handGap * beat - 1e-3;
    if (!ok(hand)) { if (ok(1 - hand)) hand = 1 - hand; else continue; }
    let group = [hand];
    if (D.doubles > 0 && s.v >= q85 && rng() < D.doubles * 4 && ok(0) && ok(1)) {
      if (t - hands[0].last > 2 * beat) hands[0].next = 0;
      if (t - hands[1].last > 2 * beat) hands[1].next = 0;
      if (hands[0].next === hands[1].next) group = [0, 1];
    }
    const sharedRowRoll = rng();
    for (const h of group) {
      const hs = hands[h];
      if (t - hs.last > 2 * beat) hs.next = 0;
      const fam = hs.next;
      let dir, col;
      const r = rng();
      if (r < D.dots) { dir = 8; col = h === 0 ? (rng() < 0.6 ? 1 : 0) : (rng() < 0.6 ? 2 : 3); }
      else if (r < D.dots + D.diag) {
        const outward = rng() < 0.65;
        if (fam === 0) dir = h === 0 ? (outward ? 4 : 5) : (outward ? 5 : 4);
        else dir = h === 0 ? (outward ? 6 : 7) : (outward ? 7 : 6);
        col = h === 0 ? (outward ? 0 : 1) : (outward ? 3 : 2);
      } else { dir = fam === 0 ? 0 : 1; col = h === 0 ? (rng() < 0.62 ? 1 : 0) : (rng() < 0.62 ? 2 : 3); }
      let row = pickRow(fam, col);
      if (group.length === 2) row = fam === 0 ? (sharedRowRoll < 0.6 ? 0 : 2) : 0;
      if (group.length === 2 && (col === 1 || col === 2) && row === 1) row = 0;
      notes.push({ t, type: h, col, row, dir });
      hs.next = 1 - fam; hs.last = t;
    }
    lastHand = group.length === 2 ? (rng() < 0.5 ? 0 : 1) : hand;
    prevT = t;
  }

  // bombs in rests
  const bombs = [];
  if (D.bombs > 0) {
    for (let i = 1; i < notes.length; i++) {
      const a = notes[i - 1].t, b = notes[i].t;
      if (b - a < 1.5 * beat || rng() > D.bombs * 7) continue;
      const tb = a + Math.round((b - a) / 2 / (beat / 2)) * (beat / 2);
      const col = rng() < 0.5 ? 1 : 2, row = 2;
      const clash = notes.some(n => Math.abs(n.t - tb) < beat * 0.75 && n.col === col && n.row === row);
      if (!clash) bombs.push({ t: tb, type: 2, col, row, dir: 8 });
    }
  }
  // walls (VR only in-game)
  const walls = [];
  if (D.walls > 0) {
    let lastWall = -1e9;
    for (let t = Math.max(start + 4, offset); t < end - 4 * beat; t += beat) {
      if (t - lastWall < 8 * beat || rng() > D.walls * 2.5) continue;
      const dur = (rng() < 0.5 ? 2 : 3) * beat;
      const outer = rng() < 0.45;
      const col = outer ? (rng() < 0.5 ? 0 : 3) : (rng() < 0.5 ? 1 : 2);
      const busy = notes.concat(bombs).some(n => n.col === col && n.t > t - beat * 0.5 && n.t < t + dur + beat * 0.5);
      if (busy) continue;
      walls.push({ t, dur, col });
      lastWall = t;
    }
  }
  const all = notes.concat(bombs).sort((a, b) => a.t - b.t);
  return { diff: diffKey, bpm: tempo.bpm, beat, offset, njs: D.njs, react: D.react, notes: all, walls, noteCount: notes.length };
}
