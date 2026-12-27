// city: route points are [x, z, height, width?]. The road runs through them in order; the start line is at the first one.
import * as THREE from 'three';
import * as P from '../world/props.js';
import { fbm, ridge, smooth, lerp } from '../world/noise.js';

export default {
  id: 'city',
  width: 15,
  shoulder: 3.5,
  route: [
    [0, 0, 6],
    [0, 170, 6],
    [0, 330, 6],
    [35, 395, 6],
    [110, 410, 6],
    [260, 410, 8],
    [330, 440, 10],
    [380, 520, 12],
    [460, 555, 13],
    [560, 540, 13],
    [610, 470, 12],
    [610, 360, 9],
    [640, 300, 8],
    [720, 275, 7],
    [820, 275, 6],
    [875, 235, 6],
    [890, 160, 6],
    [890, 20, 6],
    [860, -50, 6],
    [790, -70, 6],
    [640, -70, 5],
    [570, -100, 5],
    [540, -170, 5],
    [490, -230, 5],
    [400, -245, 5],
    [180, -245, 5],
    [60, -230, 6],
    [10, -170, 6],
  ],
  cut: {
    width: 8,
    barrier: 'jersey',
    pts: [
      [609, 385],
      [592, 310, 8],
      [556, 240, 7],
      [534, 150, 6],
      [532, 50, 6],
      [545, -60, 5],
      [538, -172],
    ],
    surface: { type: 'asphalt', loose: 'asphalt', base: '#38393a', puddles: 0.5 },
  },
  seed: 4,
  barrier: 'jersey',
  surface: {
    type: 'asphalt',
    loose: 'asphalt',
    wetMin: 0.8,
    wet: 0.75,
    puddles: 0.4,
    ragged: 0.1,
    base: '#3f4042',
    looseCol: '#5a5854',
  },
  ground: { a: '#3a3a38', b: '#4a4945', rock: '#4b4742', slope: 0.5, bump: 0.4 },
  light: {
    elev: 24,
    az: 40,
    night: true,
    sun: [0.42, 0.56, 0.85],
    zenith: [0.006, 0.011, 0.026],
    horizon: [0.052, 0.05, 0.064],
    glow: [0.05, 0.06, 0.09],
    cloudCol: [0.05, 0.05, 0.062],
    clouds: 0.5,
    stars: 0.9,
    ground: [0.02, 0.018, 0.02],
    fog: [0.0016, 0.03, 4, 0.85],
    fogCol: [0.045, 0.04, 0.052],
    exposure: 1.35,
    envI: 1.6,
    windows: 1.0,
    lampPower: 13,
    headlights: true,
    cards: [
      { w: 90, h: 24, col: [2.4, 1.1, 0.35], at: [80, 24, 20] },
      { w: 60, h: 34, col: [0.25, 1.5, 1.4], at: [-70, 28, 50] },
      { w: 70, h: 20, col: [1.9, 0.3, 0.2], at: [-20, 22, -85] },
      { w: 26, h: 8, col: [5, 3.6, 2], at: [0, 70, 30] },
    ],
  },
  terrain: (x, z, s, y) => y + 0.1,
  hazards: [
    { type: 'mover', kind: 'tram', s: 0.235, period: 15 },
    { type: 'mover', kind: 'tram', s: 0.86, period: 19, phase: 7 },
  ],
  ambience: 'city',
  traffic: ['hatch', 'van', 'super', 'muscle', 'semi'],
  rain: 0,
  dress(w) {
    const { mats } = w,
      NEON = ['#ff7a2a', '#22d3c5', '#ff3b30', '#f7c531', '#5aa7ff', '#ff5d8a'],
      WALL = ['#6f6a62', '#8a8072', '#5b6064', '#74604f', '#8f8a80', '#4d5459'],
      u = new THREE.BoxGeometry(1, 1, 1);
    u.translate(0, 0.5, 0);
    w.crowd(110, { max: 120 });
    const g = { near: u, far: u },
      r = w.r;
    const tower = (x, y, z, h, W, D, H) => {
      const c = WALL[Math.floor(r() * 6)],
        wW = 2.4 + r() * 1.6,
        fl = 3.2 + r() * 0.9,
        li = 0.25 + r() * 0.4,
        o = b => ({ b, color: c, reflect: true }),
        put = (dx, dy, dz, a, b2, d, b) =>
          w.add(
            'bld',
            g,
            mats.facade,
            x + Math.cos(h) * dx + Math.sin(h) * dz,
            y + dy,
            z - Math.sin(h) * dx + Math.cos(h) * dz,
            h,
            [a, b2, d],
            b,
          );
      const b = [0, li, wW, fl];
      if (H > 34) {
        const p = 9 + r() * 6;
        put(0, 0, 0, W, p, D, o(b));
        put(0, p, 0, W + 0.7, 0.6, D + 0.7, o([1, 0, 1, 1]));
        put(0, p, 0, W * 0.74, H - p, D * 0.78, o(b));
        put(0, H, 0, W * 0.78, 0.9, D * 0.82, o([1, 0, 1, 1]));
        put(W * 0.1, H, 0, W * 0.3, 5 + r() * 6, D * 0.3, o([0, 0.1, wW, fl]));
      } else {
        put(0, 0, 0, W, H, D, o(b));
        put(0, H, 0, W + 0.5, 0.8, D + 0.5, o([1, 0, 1, 1]));
        put(W * 0.2, H, -D * 0.1, W * 0.25, 2.6, D * 0.3, o([1, 0, 1, 1]));
        put(0, 4.1, 0, W + 0.9, 0.35, D + 0.9, o([1, 0, 1, 1]));
      }
      return put;
    };
    const m = w.track.main,
      seen = [];
    for (const sd of [1, -1])
      for (let s = 0; s < m.len;) {
        const W = 13 + r() * 13,
          D = 14 + r() * 10;
        s += W / 2 + 0.6;
        const q = m.point(s, 0),
          k = m.k[q.i],
          d = sd * (q.hw + m.shoulder + 4.5 + D / 2),
          p = m.point(s, d);
        s += W / 2 + 0.6 + (r() < 0.1 ? 9 : 0);
        if (
          w.road(p.x, p.z) < D * 0.5 + 2 ||
          seen.some(e => (e[0] - p.x) ** 2 + (e[1] - p.z) ** 2 < ((e[2] + W) * 0.46) ** 2)
        )
          continue;
        if (Math.abs(k) > 0.012 && k * sd > 0 && r() < 0.5) continue;
        seen.push([p.x, p.z, W]);
        const h = Math.atan2(p.tx, p.tz) + (sd > 0 ? -Math.PI / 2 : Math.PI / 2),
          H = r() < 0.28 ? 38 + r() * 60 : 11 + r() * 20,
          put = tower(p.x, p.y - 0.2, p.z, h, W, D, H);
        if (r() < 0.62) {
          const c = NEON[Math.floor(r() * 6)],
            v = r() < 0.55,
            sw = v ? 1.3 : W * 0.6,
            sh = v ? 5 + r() * 6 : 1.5;
          put(
            v ? W * 0.42 * (r() < 0.5 ? 1 : -1) : 0,
            v ? 5.5 : 4.6,
            D / 2 + (v ? 0.8 : 0.25),
            sw,
            sh,
            v ? 0.5 : 0.3,
            { b: [2, 3.2, 1, 1], color: c, reflect: true },
          );
          const e = m.point(s - W / 2, sd * (q.hw + 2));
          w.lampAt(e.x, e.z, c, 9, 0.55);
        }
      }
    for (let i = 0; i < 150; i++) {
      const a = r() * 6.28,
        R = w.size * (0.36 + r() * 0.3),
        x = w.cx + Math.cos(a) * R,
        z = w.cz + Math.sin(a) * R;
      if (w.road(x, z) < 60) continue;
      const s = 22 + r() * 22;
      tower(x, 4, z, r() * 1.57, s, s, 40 + r() ** 2 * 130);
    }
    w.along(
      34,
      0.9,
      [1, -1],
      (x, y, z, h, s, sd) => {
        w.add('lamp', { near: P.lamp(), far: P.lamp() }, mats.prop, x, y, z, h + Math.PI, 1, {
          reflect: true,
          max: 420,
        });
        w.add('lampH', { near: P.lampHead(), far: P.lampHead() }, mats.glow, x, y, z, h + Math.PI, 1, {
          reflect: true,
          cast: false,
          color: null,
        });
        const q = m.point(s, sd * (m.hw[0] - 1));
        w.lampAt(q.x, q.z, '#ffb469', 11, 1);
      },
      { from: 20 },
    );
    w.scatter(140, { min: 1.4, max: 3 }, (x, y, z, r) =>
      w.add('bl', P.broadleaf(8, '#1a2412', '#4a5a2c'), mats.leaf, x, y, z, r() * 6, 0.62, {
        lod: 60,
        reflect: true,
      }),
    );
    const c = w.track.cut;
    for (let i = 6; i < c.n - 6; i += 5)
      for (const sd of [1, -1]) {
        const x = c.x[i] + c.tz[i] * sd * (c.hw[i] + 11),
          z = c.z[i] - c.tx[i] * sd * (c.hw[i] + 11);
        if (w.road(x, z) < 8) continue;
        tower(x, c.y[i] - 0.2, z, Math.atan2(c.tx[i], c.tz[i]) + Math.PI / 2, 19, 15, 10 + r() * 14);
        if (i % 2) {
          w.lampAt(c.x[i], c.z[i], NEON[i % 6], 9, 0.8);
        }
      }
  },
};
