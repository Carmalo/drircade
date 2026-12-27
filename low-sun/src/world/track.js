// Turns a map's control points into a drivable road: samples every 4 m, a surface map, a racing line.
// Pure maths, no three.js, so the tests can drive it in Node.
import { clamp, lerp, smooth, fbm, vnoise } from './noise.js';

const DS = 4; // metres between samples
function spline(pts, closed) {
  // centripetal Catmull-Rom -> dense points [x, z, y, w]
  const n = pts.length,
    out = [],
    g = i => (closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = g(i - 1),
      p1 = g(i),
      p2 = g(i + 1),
      p3 = g(i + 2),
      d = (a, b) => Math.max(1e-3, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
    const d1 = d(p0, p1),
      d2 = d(p1, p2),
      d3 = d(p2, p3);
    for (let k = 0; k < 40; k++) {
      const t = k / 40,
        r = [];
      for (let c = 0; c < 4; c++) {
        let m1 = d1 > 0.01 ? (p1[c] - p0[c]) / d1 - (p2[c] - p0[c]) / (d1 + d2) + (p2[c] - p1[c]) / d2 : 0,
          m2 = d3 > 0.01 ? (p2[c] - p1[c]) / d2 - (p3[c] - p1[c]) / (d2 + d3) + (p3[c] - p2[c]) / d3 : 0;
        m1 *= d2;
        m2 *= d2;
        const a = 2 * p1[c] - 2 * p2[c] + m1 + m2,
          b = -3 * p1[c] + 3 * p2[c] - 2 * m1 - m2;
        r.push(((a * t + b) * t + m1) * t + p1[c]);
      }
      out.push(r);
    }
  }
  if (!closed) out.push(pts[n - 1].slice());
  return out;
}

export class Path {
  constructor(pts, { closed = true, shoulder = 4, bank = 1 } = {}) {
    const d = spline(pts, closed);
    if (closed) d.push(d[0]);
    const acc = [0];
    for (let i = 1; i < d.length; i++)
      acc.push(acc[i - 1] + Math.hypot(d[i][0] - d[i - 1][0], d[i][1] - d[i - 1][1]));
    this.len = acc[acc.length - 1];
    this.closed = closed;
    this.shoulder = shoulder;
    const n = (this.n = Math.round(this.len / DS) + (closed ? 0 : 1));
    this.ds = this.len / (closed ? n : n - 1);
    for (const k of ['x', 'y', 'z', 'tx', 'tz', 'hw', 'k', 'bank', 'slope', 'line'])
      this[k] = new Float32Array(n);
    let j = 0;
    for (let i = 0; i < n; i++) {
      const s = Math.min(i * this.ds, this.len - 1e-4);
      while (acc[j + 1] < s) j++;
      const t = (s - acc[j]) / Math.max(1e-6, acc[j + 1] - acc[j]),
        a = d[j],
        b = d[j + 1];
      this.x[i] = lerp(a[0], b[0], t);
      this.z[i] = lerp(a[1], b[1], t);
      this.y[i] = lerp(a[2], b[2], t);
      this.hw[i] = lerp(a[3], b[3], t) / 2;
    }
    this.smoothArr('y', 6);
    this.frame(bank);
  }
  at(i) {
    return this.closed ? ((i % this.n) + this.n) % this.n : clamp(i, 0, this.n - 1);
  }
  smoothArr(k, times) {
    const a = this[k],
      n = this.n;
    for (let t = 0; t < times; t++) {
      const b = a.slice();
      for (let i = 0; i < n; i++)
        if (this.closed || (i > 0 && i < n - 1))
          a[i] = (b[this.at(i - 1)] + 2 * b[i] + b[this.at(i + 1)]) / 4;
    }
  }
  frame(bank) {
    const n = this.n;
    for (let i = 0; i < n; i++) {
      const a = this.at(i - 1),
        b = this.at(i + 1),
        dx = this.x[b] - this.x[a],
        dz = this.z[b] - this.z[a],
        l = Math.hypot(dx, dz) || 1;
      this.tx[i] = dx / l;
      this.tz[i] = dz / l;
      this.slope[i] = (this.y[b] - this.y[a]) / l;
    }
    for (let i = 0; i < n; i++) {
      const a = this.at(i - 1),
        b = this.at(i + 1);
      this.k[i] = Math.asin(clamp(this.tz[a] * this.tx[b] - this.tx[a] * this.tz[b], -1, 1)) / (2 * this.ds);
    } // + = turning left
    this.smoothArr('k', 3);
    for (let i = 0; i < n; i++) this.bank[i] = clamp(-this.k[i] * 4.2, -0.09, 0.09) * bank; // height gained per metre to the left: outside of the bend is higher
    this.smoothArr('bank', 10);
  }
  // Nearest point. hint = sample index to search around (or -1 for everywhere)
  locate(x, z, hint, out) {
    let best = -1,
      bd = 1e18;
    if (hint < 0) {
      for (let i = 0; i < this.n; i++) {
        const d = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2;
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
    } else
      for (let k = -7; k <= 7; k++) {
        const i = this.at(hint + k),
          d = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2;
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
    const along = (x - this.x[best]) * this.tx[best] + (z - this.z[best]) * this.tz[best];
    out.i = best;
    out.s = best * this.ds + along;
    out.over = this.closed
      ? 0
      : best === 0 && along < 0
        ? -along
        : best === this.n - 1 && along > 0
          ? along
          : 0;
    if (this.closed) out.s = (out.s + this.len) % this.len;
    const f = out.s / this.ds,
      a = this.at(Math.floor(f)),
      b = this.at(a + 1),
      t = clamp(f - Math.floor(f), 0, 1);
    const tx = lerp(this.tx[a], this.tx[b], t),
      tz = lerp(this.tz[a], this.tz[b], t),
      l = Math.hypot(tx, tz) || 1;
    out.tx = tx / l;
    out.tz = tz / l;
    out.lat = (x - lerp(this.x[a], this.x[b], t)) * out.tz - (z - lerp(this.z[a], this.z[b], t)) * out.tx; // + = left
    out.hw = lerp(this.hw[a], this.hw[b], t);
    out.y = lerp(this.y[a], this.y[b], t) + this.lift(lerp(this.bank[a], this.bank[b], t), out.lat, out.hw);
    out.k = lerp(this.k[a], this.k[b], t);
    out.dist = Math.sqrt(bd);
    return out;
  }
  lift(bank, lat, hw) {
    const c = clamp(lat, -hw, hw);
    return bank * lat - 0.0012 * c * c - Math.max(0, Math.abs(lat) - hw) * 0.035;
  }
  height(i, lat) {
    i = this.at(i);
    return this.y[i] + this.lift(this.bank[i], lat, this.hw[i]);
  }
  point(s, lat, out = {}) {
    const f = (this.closed ? ((s % this.len) + this.len) % this.len : clamp(s, 0, this.len)) / this.ds,
      a = this.at(Math.floor(f)),
      b = this.at(a + 1),
      t = f - Math.floor(f);
    const tx = lerp(this.tx[a], this.tx[b], t),
      tz = lerp(this.tz[a], this.tz[b], t),
      l = Math.hypot(tx, tz) || 1;
    out.tx = tx / l;
    out.tz = tz / l;
    out.hw = lerp(this.hw[a], this.hw[b], t);
    out.x = lerp(this.x[a], this.x[b], t) + out.tz * lat;
    out.z = lerp(this.z[a], this.z[b], t) - out.tx * lat;
    out.y = lerp(this.y[a], this.y[b], t) + this.lift(lerp(this.bank[a], this.bank[b], t), lat, out.hw);
    out.i = a;
    out.heading = Math.atan2(out.tx, out.tz);
    return out;
  }
}

// Grip of each ground type (1 = dry asphalt)
export const GRIP = {
  asphalt: 1,
  concrete: 0.97,
  dirt: 0.78,
  sand: 0.72,
  grass: 0.7,
  snow: 0.66,
  gravel: 0.76,
};
const SW = 2048,
  SH = 32;

export class Track {
  constructor(map) {
    this.map = map;
    const sh = (this.sh = map.shoulder ?? 4);
    this.main = new Path(
      map.route.map(p => [p[0], p[1], p[2] || 0, p[3] || map.width]),
      { shoulder: sh },
    );
    this.cut = null;
    if (map.cut) {
      const m = this.main,
        a = {},
        b = {};
      const c = map.cut;
      const pts = c.pts.map(p => [p[0], p[1], p[2] || 0, c.width]);
      m.locate(pts[0][0], pts[0][1], -1, a);
      m.locate(pts[pts.length - 1][0], pts[pts.length - 1][1], -1, b);
      pts[0][2] = a.y;
      pts[pts.length - 1][2] = b.y;
      this.cut = new Path(pts, { closed: false, shoulder: 2, bank: 0 });
      this.cut.from = a.s;
      this.cut.to = b.s;
      this.cut.span = (b.s - a.s + m.len) % m.len;
      const h = {};
      for (let i = 0; i < this.cut.n; i++) {
        m.locate(this.cut.x[i], this.cut.z[i], -1, h);
        const f = smooth(m.hw[h.i] + sh + 14, m.hw[h.i] + sh * 0.5, Math.abs(h.lat));
        const g = 1 - smooth(m.hw[h.i] + sh * 0.5, m.hw[h.i] + sh + 14, Math.abs(h.lat));
        if (h.dist < 40) this.cut.y[i] = lerp(this.cut.y[i], h.y, g);
      }
      this.cut.smoothArr('y', 4);
      this.cut.frame(0);
    }
    this.surf = [this.bake(this.main, map.surface, false)];
    if (this.cut) this.surf.push(this.bake(this.cut, map.cut.surface, true));
    this.racingLine();
  }
  paths() {
    return this.cut ? [this.main, this.cut] : [this.main];
  }
  // The surface map is the single source of truth: physics reads it for grip, the road shader draws it.
  // r wet, g puddle, b loose cover (dirt / sand / snow over the base), a rubber/wear
  bake(path, s, isCut) {
    const data = new Uint8Array(SW * SH * 4),
      seed = (this.map.seed || 1) * 7.13 + (isCut ? 50 : 0),
      per = Math.max(1, Math.round(path.len / 14));
    for (let u = 0; u < SW; u++) {
      const f = u / SW,
        i = path.at(Math.floor(f * path.n)),
        edge = path.hw[i],
        half = edge + path.shoulder,
        sM = f * path.len;
      const wrap = freq => {
        const p = Math.max(2, Math.round(path.len / freq));
        return [f * p, p];
      };
      for (let v = 0; v < SH; v++) {
        const lat = ((v + 0.5) / SH) * 2 * half - half,
          e = Math.abs(lat) - edge;
        const [a, pa] = wrap(38),
          [b, pb] = wrap(11),
          [c, pc] = wrap(5);
        const big = vnoise(a, lat / 26 + seed, pa),
          mid = vnoise(b, lat / 5 + seed * 2, pb),
          fine = vnoise(c, lat / 2.2 + seed * 3, pc);
        const camber = Math.min(1, Math.abs(lat) / edge) ** 2,
          n = big * 0.55 + mid * 0.3 + fine * 0.15;
        let wet = s.wet ? smooth(1 - s.wet, 1 - s.wet + 0.35, n + camber * 0.08) : 0;
        if (s.wetMin) wet = Math.max(wet, s.wetMin * (0.8 + 0.4 * fine));
        let pud = s.puddles
          ? smooth(1.02 - s.puddles, 1.1 - s.puddles, big * 0.5 + mid * 0.5 + camber * 0.1)
          : 0;
        if (e > 0.6) pud *= 0.35;
        if (!isCut)
          for (const z of this.map.hazards || [])
            if (z.type === 'surge') {
              const d = Math.abs(sM - z.s * path.len) - z.len / 2;
              if (d < 12) {
                const k = smooth(12, 0, d);
                wet = Math.max(wet, k);
                pud = Math.max(pud, k * smooth(0.45, 0.75, n));
              }
            }
        let loose = smooth(-0.5 - s.ragged * mid * 2.2, 0.8, e + (fine - 0.5) * s.ragged);
        if (s.cover) loose = Math.max(loose, smooth(1 - s.cover - 0.08, 1 - s.cover + 0.1, n));
        const o = (v * SW + u) * 4;
        data[o] = 255 * clamp(Math.max(wet, pud), 0, 1);
        data[o + 1] = 255 * pud;
        data[o + 2] = 255 * loose;
        data[o + 3] =
          255 * clamp(Math.exp(-((Math.abs(lat) - edge * 0.36) ** 2) / 1.1) * (0.4 + 0.6 * mid), 0, 1);
      }
    }
    const type = s.type || 'asphalt',
      lt = s.loose || 'dirt';
    return { w: SW, h: SH, data, base: GRIP[type], loose: GRIP[lt], type, looseType: lt, path };
  }
  ground(pi, s, lat, hw, out) {
    // surface under a point
    const S = this.surf[pi],
      half = hw + S.path.shoulder,
      u = clamp(Math.floor((s / S.path.len) * SW), 0, SW - 1),
      v = clamp(Math.floor(((lat + half) / (2 * half)) * SH), 0, SH - 1),
      o = (v * SW + u) * 4;
    out.wet = S.data[o] / 255;
    out.puddle = S.data[o + 1] / 255;
    out.cover = S.data[o + 2] / 255;
    out.off = Math.abs(lat) > hw + 0.4 ? 1 : 0;
    out.mu = lerp(S.base, S.loose, out.cover) * (1 - 0.13 * out.wet - 0.2 * out.puddle);
    out.type = out.cover > 0.5 ? S.looseType : S.type;
    return out;
  }
  // Lateral offset that opens the corners up, by relaxing the line like a stretched string
  racingLine() {
    const p = this.main,
      n = p.n,
      off = p.line,
      lim = i => p.hw[i] - 1.7;
    for (let step of [16, 8, 4, 2, 1])
      for (let it = 0; it < 90; it++)
        for (let i = 0; i < n; i++) {
          const a = p.at(i - step),
            b = p.at(i + step),
            nx = p.tz[i],
            nz = -p.tx[i];
          const mx = (p.x[a] + p.tz[a] * off[a] + p.x[b] + p.tz[b] * off[b]) / 2,
            mz = (p.z[a] - p.tx[a] * off[a] + p.z[b] - p.tx[b] * off[b]) / 2;
          const want = (mx - p.x[i]) * nx + (mz - p.z[i]) * nz;
          off[i] = clamp(lerp(off[i], want, 0.5), -lim(i), lim(i));
        }
    const k = (this.lineK = new Float32Array(n));
    for (let i = 0; i < n; i++) {
      const q = j => {
        j = p.at(j);
        return [p.x[j] + p.tz[j] * off[j], p.z[j] - p.tx[j] * off[j]];
      };
      const a = q(i - 2),
        b = q(i),
        c = q(i + 2),
        ux = b[0] - a[0],
        uz = b[1] - a[1],
        vx = c[0] - b[0],
        vz = c[1] - b[1];
      k[i] =
        Math.asin(clamp((uz * vx - ux * vz) / (Math.hypot(ux, uz) * Math.hypot(vx, vz) || 1), -1, 1)) /
        (Math.hypot(ux + vx, uz + vz) / 2 || 1);
    }
    for (let t = 0; t < 3; t++) {
      const c = k.slice();
      for (let i = 0; i < n; i++) k[i] = (c[p.at(i - 1)] + 2 * c[i] + c[p.at(i + 1)]) / 4;
    }
  }
  // Fastest safe speed at each sample for these handling numbers
  speeds(phys) {
    const p = this.main,
      n = p.n,
      v = new Float32Array(n),
      g = {},
      top = phys.top / 3.6;
    for (let i = 0; i < n; i++) {
      this.ground(0, i * p.ds, p.line[i], p.hw[i], g);
      const mu = muFor(phys, g);
      v[i] = Math.min(top * 1.15, Math.sqrt((phys.grip * mu) / Math.max(1e-4, Math.abs(this.lineK[i]))));
    }
    for (let i = 2 * n - 1; i >= 0; i--) {
      const a = i % n,
        b = (i + 1) % n;
      v[a] = Math.min(v[a], Math.sqrt(v[b] * v[b] + 2 * phys.brake * 0.55 * p.ds));
    }
    return v;
  }
}
// Rough lap time for these numbers, used to line up mixed grids fairly before the start
export function lapEstimate(track, phys) {
  const v = track.speeds(phys),
    m = track.main,
    top = phys.top / 3.6;
  let sp = v[0],
    t = 0;
  for (let k = 0; k < 2; k++) {
    t = 0;
    for (let i = 0; i < m.n; i++) {
      const a = phys.accel * Math.max(0, 1 - Math.pow(sp / top, 2.4));
      sp = Math.min(v[i], Math.sqrt(sp * sp + 2 * a * m.ds));
      t += m.ds / Math.max(5, sp);
    }
  }
  return t;
}
export const muFor = (ph, g) =>
  clamp(
    g.mu + (1 - g.mu) * g.cover * (ph.loose || 0) + (g.wet * 0.13 + g.puddle * 0.2) * (ph.wet || 0) * 2,
    0.3,
    1.05,
  );
