// docks: route points are [x, z, height, width?]. The road runs through them in order; the start line is at the first one.
import * as THREE from 'three';
import * as P from '../world/props.js';
import { fbm, ridge, smooth, lerp } from '../world/noise.js';

export default {
  id: 'docks',
  width: 14,
  shoulder: 3,
  route: [
    [0, 0, 4],
    [0, 200, 4],
    [30, 290, 4],
    [110, 320, 4],
    [190, 290, 4],
    [260, 310, 4],
    [290, 390, 4],
    [360, 440, 4],
    [540, 440, 4],
    [610, 400, 4],
    [620, 310, 4],
    [570, 250, 4],
    [480, 230, 4],
    [440, 170, 4],
    [480, 110, 4],
    [600, 90, 4],
    [670, 40, 4],
    [680, -60, 4],
    [620, -130, 5],
    [500, -140, 7],
    [380, -130, 8],
    [290, -160, 6],
    [210, -220, 4],
    [100, -215, 4],
    [20, -150, 4],
  ],
  cut: {
    width: 9,
    barrier: 'block',
    pts: [
      [375, 443],
      [425, 424, 4],
      [446, 370, 4],
      [441, 300, 4],
      [433, 230, 4],
      [446, 160],
    ],
    surface: { type: 'concrete', wetMin: 0.1, wet: 0.25, puddles: 0.15 },
  },
  seed: 5,
  barrier: 'block',
  sea: 0,
  seaCol: '#0c1f26',
  surface: {
    type: 'concrete',
    loose: 'gravel',
    wetMin: 0.3,
    wet: 0.6,
    puddles: 0.38,
    ragged: 0.35,
    base: '#6a6761',
    looseCol: '#5e5850',
  },
  ground: { a: '#5a564e', b: '#6b665c', rock: '#5d574e', slope: 0.45, bump: 0.5 },
  horizon: { h: 120, freq: 2, depth: 700, base: -8, pow: 1.4, gap: [0.4, 0.6] },
  light: {
    elev: 9,
    az: -30,
    sun: [6.6, 3.0, 1.35],
    zenith: [0.09, 0.13, 0.2],
    horizon: [0.52, 0.31, 0.22],
    glow: [1.1, 0.4, 0.14],
    cloudCol: [0.44, 0.32, 0.28],
    clouds: 0.72,
    ground: [0.08, 0.07, 0.06],
    fog: [0.0034, 0.05, 1, 0.93],
    fogCol: [0.36, 0.24, 0.18],
    exposure: 1.5,
    envI: 1.1,
    windows: 1.6,
    lampPower: 3,
    headlights: true,
  },
  terrain: (x, z, s, y) => (s > -26 ? y : -7),
  hazards: [
    { type: 'mover', kind: 'loader', s: 0.27, period: 12 },
    { type: 'mover', kind: 'loader', s: 0.63, period: 14, phase: 5 },
  ],
  ambience: 'sea',
  traffic: ['semi', 'van', 'pickup', 'semi'],
  rain: 0.5,
  dress(w) {
    const { mats } = w,
      m = w.track.main,
      r = w.r,
      COL = ['#a63a24', '#2f6f73', '#c98a1c', '#3f5a7a', '#8a8f8c', '#5c7244', '#d2c7ae'],
      u = new THREE.BoxGeometry(1, 1, 1);
    u.translate(0, 0.5, 0);
    w.crowd(26);
    const g = { near: u, far: u },
      c40 = (x, y, z, h, lv) =>
        w.add('cont', g, mats.facade, x, y + lv * 2.62, z, h, [2.5, 2.6, 12.2], {
          b: [3, 0, 1, 1],
          color: COL[Math.floor(r() * 7)],
          reflect: true,
        });
    const seen = [];
    for (let t = 0; t < 1500 && seen.length < 270; t++) {
      const i = Math.floor(r() * m.n),
        sd = r() < 0.5 ? 1 : -1,
        d = m.hw[i] + m.shoulder + 9 + r() ** 1.6 * 90,
        x = m.x[i] + m.tz[i] * d * sd,
        z = m.z[i] - m.tx[i] * d * sd;
      if (w.road(x, z) < 7.6 || w.side(x, z) < -20 || seen.some(e => (e[0] - x) ** 2 + (e[1] - z) ** 2 < 180))
        continue;
      seen.push([x, z]);
      const h = Math.atan2(m.tx[i], m.tz[i]) + (r() < 0.25 ? Math.PI / 2 : 0),
        n = 1 + Math.floor(r() * 4.4),
        y = w.y(x, z) - 0.05;
      for (let k = 0; k < (r() < 0.5 ? 2 : 3); k++)
        for (let l = 0; l < Math.max(1, n - (k && r() < 0.4 ? 1 : 0)); l++)
          c40(
            x + Math.cos(h) * (k - 1) * 2.62,
            y,
            z - Math.sin(h) * (k - 1) * 2.62,
            h + (r() - 0.5) * 0.02,
            l,
          );
    }
    for (let i = 0; i < 9; i++) {
      const p = m.point(((i + 0.5) / 9) * m.len, 0);
      for (const sd of [1, -1]) {
        const d = sd * 34,
          x = p.x + p.tz * d,
          z = p.z - p.tx * d;
        if (w.side(x, z) < 0 && w.road(x, z) > 14) {
          w.add(
            'crane',
            P.crane(),
            mats.prop,
            x,
            3.6,
            z,
            Math.atan2(p.tx, p.tz) + (sd > 0 ? 0 : Math.PI),
            1,
            { reflect: true },
          );
          break;
        }
      }
    }
    for (let i = 0; i < 30; i++) {
      const x = w.cx + (r() - 0.5) * w.size * 0.5,
        z = w.cz + (r() - 0.5) * w.size * 0.5;
      if (w.road(x, z) < 26 || w.side(x, z) < 30) continue;
      const W = 26 + r() * 22,
        H = 9 + r() * 7;
      w.add('wh', g, mats.facade, x, 3.8, z, r() < 0.5 ? 0 : 1.57, [W, H, W * 0.7], {
        b: [r() < 0.5 ? 3 : 0, 0.3, 4.5, 4.5],
        color: ['#8b8576', '#6d5a4b', '#5f6a6c'][Math.floor(r() * 3)],
        reflect: true,
      });
    }
    w.along(
      46,
      1.6,
      [1, -1],
      (x, y, z, h, s, sd) => {
        w.add('lamp', { near: P.lamp(), far: P.lamp() }, mats.prop, x, y, z, h + Math.PI, 1.15, {
          reflect: true,
          max: 420,
        });
        w.add('lampH', { near: P.lampHead(), far: P.lampHead() }, mats.glow, x, y, z, h + Math.PI, 1.15, {
          reflect: true,
          cast: false,
        });
        const q = m.point(s, sd * 5);
        w.lampAt(q.x, q.z, '#ffc98a', 13, 1);
      },
      { from: 25 },
    );
    const c = w.track.cut,
      i = Math.floor(c.n * 0.52),
      s = w.mesh(P.shed(130, c.hw[i] * 2 + 9, 9), mats.prop, { cast: true, reflect: true });
    s.position.set(c.x[i], c.y[i] - 0.3, c.z[i]);
    s.rotation.y = Math.atan2(c.tx[i], c.tz[i]);
  },
};
