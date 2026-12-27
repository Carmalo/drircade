// coast: route points are [x, z, height, width?]. The road runs through them in order; the start line is at the first one.
import * as THREE from 'three';
import * as P from '../world/props.js';
import { station } from '../world/station.js';
import { fbm, ridge, smooth, lerp } from '../world/noise.js';

// the petrol station from the menus, just after the start on the left
const STATION = { x: 18.5, z: 62 };
const yard = (x, z) => smooth(36, 24, Math.hypot(x - STATION.x + 2, z - STATION.z - 2));

export default {
  id: 'coast',
  width: 13,
  shoulder: 3.5,
  route: [
    [0, 0, 14],
    [0, 150, 15],
    [10, 300, 20],
    [60, 420, 30],
    [170, 470, 40],
    [270, 430, 47],
    [310, 330, 48],
    [390, 270, 44],
    [490, 300, 34],
    [560, 390, 22],
    [660, 420, 12],
    [750, 350, 6],
    [760, 240, 4],
    [700, 150, 4],
    [590, 120, 6],
    [520, 40, 9],
    [540, -70, 13],
    [620, -150, 18],
    [600, -260, 24],
    [490, -300, 28],
    [380, -250, 27],
    [330, -150, 22],
    [240, -90, 17],
    [170, -150, 15],
    [130, -240, 14],
    [50, -250, 13],
    [5, -150, 13],
  ],
  cut: {
    width: 8,
    barrier: 'fence',
    pts: [
      [519, 15],
      [500, -60, 11],
      [452, -128, 13],
      [394, -158, 17],
      [333, -150],
    ],
    surface: {
      type: 'dirt',
      loose: 'grass',
      ragged: 1.2,
      base: '#94754c',
      looseCol: '#7d6f3a',
      wet: 0.3,
      puddles: 0.2,
    },
  },
  seed: 1,
  barrier: 'rail',
  sea: 0,
  seaCol: '#0a3138',
  surface: {
    type: 'asphalt',
    loose: 'gravel',
    wet: 0.3,
    puddles: 0.2,
    ragged: 0.5,
    base: '#524e4a',
    looseCol: '#9a8159',
  },
  ground: { a: '#6e6432', b: '#9c8146', rock: '#8a6a4b', slope: 0.26 },
  horizon: { h: 230, freq: 1.7, depth: 800, base: -12, pow: 1.5, gap: [0.42, 0.62] },
  light: {
    elev: 14,
    az: -48,
    sun: [11, 6.3, 3.0],
    zenith: [0.11, 0.29, 0.6],
    horizon: [0.76, 0.62, 0.46],
    glow: [1.5, 0.62, 0.2],
    cloudCol: [1, 0.84, 0.68],
    clouds: 0.5,
    ground: [0.16, 0.12, 0.08],
    fog: [0.00085, 0.035, 0, 0.92],
    fogCol: [0.72, 0.55, 0.4],
    exposure: 1.05,
    envI: 1.15,
  },
  // inland hills on the inside of the loop, cliffs and sea outside it
  terrain: (x, z, s, y) =>
    s > 0
      ? y +
        (smooth(20, 150, s) * (18 + 46 * fbm(x * 0.006, z * 0.006, 4)) + fbm(x * 0.03, z * 0.03, 3) * 5) *
          (1 - yard(x, z))
      : lerp(
          y - 0.5 + ridge(x * 0.02, z * 0.02, 3) * 3,
          -14,
          smooth(-9, -30 - 46 * fbm(x * 0.008 + 3, z * 0.008, 2), s),
        ),
  hazards: [
    { type: 'surge', s: 0.435, len: 34, period: 9 },
    { type: 'surge', s: 0.47, len: 30, period: 7.5, phase: 3 },
  ],
  ambience: 'sea',
  traffic: ['hatch', 'van', 'pickup', 'semi'],
  dress(w) {
    const { mats } = w,
      land = (x, y, z) => y > 3 && yard(x, z) < 0.5;
    w.scatter(420, { min: 4, max: 120, ok: land, clump: 0.4 }, (x, y, z, r) => {
      const m = P.broadleaf(1 + Math.floor(r() * 3), '#262a10', '#8a7d2e');
      w.add('bl' + Math.floor(r() * 3), m, mats.leaf, x, y, z, r() * 6, 0.7 + r() * 0.7);
    });
    w.scatter(120, { min: 2, max: 26, ok: land }, (x, y, z, r) => {
      const k = 1 + Math.floor(r() * 2);
      w.add('palm' + k, P.palm(k), mats.leaf, x, y, z, r() * 6, 0.85 + r() * 0.4, { reflect: true, lod: 90 });
    });
    w.scatter(900, { min: 0.8, max: 50, ok: land }, (x, y, z, r) =>
      w.add('shr', P.shrub('#33341a', '#a3924c'), mats.leaf, x, y, z, r() * 6, 0.7 + r() * 1.1, {
        max: 260,
        lod: 70,
      }),
    );
    w.scatter(6500, { min: 0.2, max: 22, ok: land }, (x, y, z, r) =>
      w.add('gr', P.grass('#4a4720', '#c2a65c'), mats.leaf, x, y, z, r() * 6, 0.8 + r() * 0.9, {
        cast: false,
        max: 75,
        lod: 75,
      }),
    );
    w.scatter(260, { min: 2, max: 90, ok: (x, y, z) => yard(x, z) < 0.5 }, (x, y, z, r) => {
      const k = 1 + Math.floor(r() * 3),
        s = 1 + r() ** 3 * 7;
      w.add('rk' + k, P.rock(k), mats.rock, x, y, z, r() * 6, [s, s * 0.8, s], { rx: r(), lod: 80 });
    });
    w.scatter(70, { min: 26, max: 170, side: 0, ok: (x, y, z, s) => y > 6 && s > 24 }, (x, y, z, r) => {
      const s = 6 + r() * 4;
      const band = ['#1b4c9c', '#1b4c9c', '#d9a01c', '#9c3a2a'][Math.floor(r() * 4)];
      w.add(
        'hs' + band,
        P.house(band),
        mats.prop,
        x,
        y - 0.6,
        z,
        r() * 6,
        [s, 4.6 + r() * 2, s * (0.8 + r() * 0.5)],
        { reflect: true },
      );
    });
    w.along(
      62,
      2.4,
      [1],
      (x, y, z, h) =>
        w.add('pole', { near: P.pole(), far: P.pole() }, mats.prop, x, y, z, h, 1, {
          ground: true,
          reflect: true,
        }),
      { ground: true },
    );
    const st = station(),
      sy = w.y(STATION.x, STATION.z),
      place = P.mat4(STATION.x, sy, STATION.z, 0, -Math.PI / 2);
    w.add('station', st.body, mats.prop, STATION.x, sy, STATION.z, 0, 1, { m: place, reflect: true });
    w.add('yard', P.slab(38, 14), mats.prop, 0, 0, 0, 0, 1, {
      m: place.clone().multiply(P.mat4(-2, 0.02, 0.6)),
      cast: false,
    });
    st.signs.forEach(([geo, m], i) =>
      w.add('sign' + i, geo, mats.sign, 0, 0, 0, 0, 1, { m: place.clone().multiply(m), cast: false }),
    );
    w.crowd(110);
    w.along(240, 0.9, [-1], w.stone);
    const m = w.track.main,
      L = m.point(m.len * 0.4, 0),
      a = -58,
      lx = L.x + L.tz * a,
      lz = L.z - L.tx * a; // lighthouse on the headland
    for (const sd of [1, -1]) {
      const X = L.x + L.tz * 44 * sd,
        Z = L.z - L.tx * 44 * sd;
      if (w.side(X, Z) < 0) {
        w.add('lh', P.lighthouse(), mats.prop, X, Math.max(1.5, w.y(X, Z)) - 1, Z, 0, 1.5, { reflect: true });
        w.add('rk1', P.rock(1), mats.rock, X, 0, Z, 1, [13, 7, 13]);
      }
    }
    for (let i = 0; i < 16; i++) {
      const p = m.point(w.r() * m.len, 0),
        d = 150 + w.r() * 260;
      for (const sd of [1, -1]) {
        const X = p.x + p.tz * d * sd,
          Z = p.z - p.tx * d * sd;
        if (w.y(X, Z) < -6 && w.road(X, Z) > 80)
          w.add('boat', P.boat(), mats.prop, X, -0.2, Z, w.r() * 6, 1 + w.r());
      }
    }
    w.along(410, 7, [1], (x, y, z, h) => w.billboard(x, y, z, h + Math.PI + 0.4), {
      ground: true,
      from: 170,
    });
  },
};
