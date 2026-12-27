// desert: route points are [x, z, height, width?]. The road runs through them in order; the start line is at the first one.
import * as THREE from 'three';
import * as P from '../world/props.js';
import { fbm, ridge, smooth, lerp } from '../world/noise.js';

export default {
  id: 'desert',
  width: 15,
  shoulder: 6,
  route: [
    [0, 0, 2],
    [0, 220, 2],
    [30, 420, 5],
    [150, 540, 12],
    [330, 560, 22],
    [480, 500, 30],
    [560, 380, 32],
    [690, 330, 26],
    [820, 390, 16],
    [930, 340, 9],
    [950, 210, 5],
    [860, 110, 4],
    [700, 90, 5],
    [600, 10, 8],
    [640, -110, 12],
    [620, -240, 14],
    [480, -300, 10],
    [330, -250, 5],
    [210, -300, 3],
    [80, -280, 2],
    [10, -160, 2],
  ],
  cut: {
    width: 9,
    barrier: 'none',
    pts: [
      [893, 137],
      [832, 62, 2],
      [765, -15, 1],
      [695, -105, 5],
      [634, -190],
    ],
    surface: {
      type: 'gravel',
      loose: 'sand',
      ragged: 1.4,
      cover: 0.4,
      base: '#a8794c',
      looseCol: '#c9955d',
      wet: 0,
      puddles: 0,
    },
  },
  seed: 2,
  barrier: 'rail',
  surface: {
    type: 'asphalt',
    loose: 'sand',
    cover: 0.34,
    ragged: 1.3,
    base: '#544c45',
    looseCol: '#c08a54',
    marks: 0.75,
  },
  ground: { a: '#b67c49', b: '#cf9a62', rock: '#9b4e2c', slope: 0.2, bump: 1.2 },
  horizon: { h: 330, freq: 2.6, depth: 900, base: -6, pow: 1.15 },
  light: {
    elev: 14,
    az: 62,
    sun: [12.5, 6.7, 3.0],
    zenith: [0.12, 0.3, 0.6],
    horizon: [0.86, 0.66, 0.46],
    glow: [1.6, 0.66, 0.2],
    cloudCol: [1, 0.72, 0.55],
    clouds: 0.3,
    ground: [0.32, 0.19, 0.1],
    fog: [0.0011, 0.03, 0, 0.9],
    fogCol: [0.84, 0.58, 0.38],
    exposure: 1.0,
    envI: 1.1,
  },
  terrain: (x, z, s, y) =>
    y -
    1 +
    fbm(x * 0.012, z * 0.012, 4) * 9 * smooth(4, 60, Math.abs(s)) +
    ridge(x * 0.004 + 2, z * 0.004, 4) * 24 * smooth(90, 280, Math.abs(s)) +
    Math.sin((x + fbm(x * 0.01, z * 0.01, 2) * 60) * 0.11) * 0.7,
  hazards: [
    { type: 'gust', s: 0.16, span: 260, speed: 16 },
    { type: 'gust', s: 0.55, span: 220, speed: 13, phase: 5 },
  ],
  ambience: 'wind',
  traffic: ['pickup', 'semi', 'muscle', 'van'],
  dust: true,
  dress(w) {
    const { mats } = w,
      m = w.track.main;
    for (let i = 0; i < 26; i++) {
      const p = m.point(((i + w.r() * 0.8) / 26) * m.len, 0),
        sd = w.r() < 0.5 ? 1 : -1,
        d = 120 + w.r() * 200,
        X = p.x + p.tz * d * sd,
        Z = p.z - p.tx * d * sd,
        R = 34 + w.r() * 46;
      if (w.road(X, Z) < R * 1.55 + 8) continue;
      const k = 1 + (i % 3);
      w.add(
        'mesa' + k,
        P.mesa(k),
        mats.rock,
        X,
        w.y(X, Z) - 5,
        Z,
        w.r() * 6,
        [R, 42 + w.r() * 64, R * (0.7 + w.r() * 0.7)],
        { lod: 260, reflect: true },
      );
    }
    w.scatter(330, { min: 2, max: 110, clump: 0.32 }, (x, y, z, r) =>
      w.add('cac', P.cactus(), mats.prop, x, y, z, r() * 6, 0.7 + r() * 0.9, { lod: 90 }),
    );
    w.scatter(1100, { min: 0.5, max: 80 }, (x, y, z, r) =>
      w.add('shr', P.shrub('#4a4426', '#a8955a'), mats.leaf, x, y, z, r() * 6, 0.45 + r() * 0.8, {
        max: 280,
        lod: 60,
      }),
    );
    w.scatter(3500, { min: 0.2, max: 24 }, (x, y, z, r) =>
      w.add('gr', P.grass('#7a6334', '#dcb873'), mats.leaf, x, y, z, r() * 6, 0.6 + r() * 0.7, {
        cast: false,
        max: 75,
        lod: 75,
      }),
    );
    w.scatter(420, { min: 1, max: 90 }, (x, y, z, r) => {
      const k = 1 + Math.floor(r() * 3),
        s = 0.5 + r() ** 3 * 6;
      w.add('rk' + k, P.rock(k), mats.rock, x, y, z, r() * 6, [s, s * 0.7, s], { rx: r(), lod: 70 });
    });
    w.along(
      54,
      5,
      [1],
      (x, y, z, h) => w.add('pole', { near: P.pole(), far: P.pole() }, mats.prop, x, y, z, h, 1),
      { ground: true },
    );
    w.crowd(40);
    w.along(430, 9, [-1], (x, y, z, h) => w.billboard(x, y, z, h - 0.4, 1.1), {
      ground: true,
      from: 260,
    });
  },
};
