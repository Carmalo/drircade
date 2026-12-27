// snow: route points are [x, z, height, width?]. The road runs through them in order; the start line is at the first one.
import * as THREE from 'three';
import * as P from '../world/props.js';
import { fbm, ridge, smooth, lerp } from '../world/noise.js';

export default {
  id: 'snow',
  width: 12,
  shoulder: 3.5,
  route: [
    [0, 0, 60],
    [10, 160, 58],
    [60, 280, 54],
    [170, 320, 48],
    [270, 260, 42],
    [290, 150, 37],
    [370, 80, 32],
    [480, 110, 27],
    [530, 210, 22],
    [620, 270, 16],
    [730, 230, 12],
    [760, 110, 10],
    [700, 10, 14],
    [590, -30, 22],
    [500, -90, 30],
    [510, -200, 38],
    [600, -270, 46],
    [580, -370, 54],
    [460, -400, 62],
    [340, -350, 69],
    [300, -240, 74],
    [200, -190, 74],
    [130, -260, 70],
    [40, -250, 66],
    [0, -140, 63],
  ],
  cut: {
    width: 7,
    barrier: 'bank',
    pts: [
      [494, -120],
      [478, -190, 42],
      [430, -248, 53],
      [370, -284, 64],
      [312, -272],
    ],
    surface: { type: 'asphalt', cover: 0.97 },
  },
  seed: 6,
  barrier: 'bank',
  surface: {
    type: 'asphalt',
    loose: 'snow',
    cover: 0.62,
    ragged: 1.1,
    wet: 0.35,
    puddles: 0.06,
    base: '#4c4d50',
    looseCol: '#dbe3ec',
    marks: 0.7,
    bump: 0.7,
  },
  ground: { a: '#5a5548', b: '#6d6656', rock: '#57524d', slope: 0.33, cover: '#e3eaf2', coverFrom: -40 },
  horizon: { h: 520, freq: 2.3, depth: 1000, base: -20, pow: 1.25 },
  light: {
    elev: 14,
    az: -150,
    sun: [10.5, 6.0, 3.2],
    zenith: [0.1, 0.25, 0.56],
    horizon: [0.7, 0.6, 0.56],
    glow: [1.4, 0.58, 0.28],
    cloudCol: [0.9, 0.7, 0.64],
    clouds: 0.45,
    ground: [0.34, 0.33, 0.36],
    fog: [0.0016, 0.02, 0, 0.92],
    fogCol: [0.62, 0.48, 0.46],
    exposure: 0.95,
    envI: 1.0,
  },
  terrain: (x, z, s, y) =>
    s > 0
      ? y + smooth(12, 200, s) * (8 + 40 * ridge(x * 0.005, z * 0.005, 4)) + fbm(x * 0.03, z * 0.03, 3) * 6
      : y -
        smooth(-14, -90, s) * 46 +
        fbm(x * 0.02, z * 0.02, 3) * 12 +
        smooth(-150, -300, s) * 40 * ridge(x * 0.004, z * 0.004, 3),
  hazards: [
    { type: 'roll', kind: 'boulder', s: 0.36, period: 7 },
    { type: 'roll', kind: 'boulder', s: 0.8, period: 8.5, phase: 3 },
  ],
  ambience: 'wind',
  traffic: ['pickup', 'semi', 'rally', 'van'],
  snow: true,
  dress(w) {
    const { mats } = w;
    w.crowd(60);
    w.along(300, 0.9, [-1], w.stone);
    w.scatter(1150, { min: 2.5, max: 150, clump: 0.3 }, (x, y, z, r) => {
      const k = 1 + Math.floor(r() * 3);
      w.add(
        'pine' + k,
        P.pine(k, 0.75, '#16241c', '#4b6150'),
        mats.leaf,
        x,
        y,
        z,
        r() * 6,
        0.75 + r() * 0.9,
        { lod: 62 },
      );
    });
    w.scatter(520, { min: 1.5, max: 120 }, (x, y, z, r) => {
      const k = 1 + Math.floor(r() * 3),
        s = 0.8 + r() ** 3 * 8;
      w.add('rk' + k, P.rock(k), mats.rock, x, y, z, r() * 6, [s, s * 0.8, s], { rx: r() * 0.6, lod: 75 });
    });
    w.scatter(400, { min: 0.8, max: 40 }, (x, y, z, r) =>
      w.add('shr', P.shrub('#5a4a35', '#cfd4d6'), mats.leaf, x, y, z, r() * 6, 0.4 + r() * 0.6, {
        max: 170,
        lod: 50,
      }),
    );
    w.scatter(30, { min: 22, max: 110, ok: (x, y, z, s) => s > 15 }, (x, y, z, r) => {
      const s = 6 + r() * 3;
      w.add('hs', P.house('#7a4a2c'), mats.prop, x, y - 0.8, z, r() * 6, [s, 4.4, s]);
    });
    w.along(
      70,
      2.4,
      [1],
      (x, y, z, h) => w.add('pole', { near: P.pole(), far: P.pole() }, mats.prop, x, y, z, h, 1),
      { ground: true },
    );
  },
};
