// forest: route points are [x, z, height, width?]. The road runs through them in order; the start line is at the first one.
import * as THREE from 'three';
import * as P from '../world/props.js';
import { fbm, ridge, smooth, lerp } from '../world/noise.js';

export default {
  id: 'forest',
  width: 10,
  shoulder: 3,
  route: [
    [0, 0, 10],
    [-10, 130, 14],
    [40, 240, 20],
    [150, 270, 27],
    [220, 190, 31],
    [300, 130, 34],
    [400, 170, 36],
    [430, 280, 38],
    [380, 380, 42],
    [430, 480, 46],
    [550, 500, 44],
    [640, 430, 36],
    [640, 310, 28],
    [580, 220, 22],
    [600, 110, 17],
    [680, 30, 13],
    [650, -80, 11],
    [530, -110, 12],
    [450, -30, 15],
    [350, -10, 17],
    [280, -90, 14],
    [180, -150, 10],
    [60, -130, 8],
  ],
  cut: {
    width: 7,
    barrier: 'fence',
    pts: [
      [424, 250],
      [442, 318, 36],
      [500, 354, 34],
      [570, 348, 30],
      [616, 326, 29],
      [640, 272],
    ],
    surface: { type: 'dirt', loose: 'gravel', ragged: 1, base: '#7a5c3c', looseCol: '#8a6d49' },
  },
  seed: 3,
  barrier: 'fence',
  surface: {
    type: 'dirt',
    loose: 'grass',
    ragged: 1,
    wet: 0.5,
    puddles: 0.36,
    base: '#6a4f36',
    looseCol: '#5b5a2e',
  },
  ground: { a: '#39401d', b: '#5f5a2a', rock: '#5c5347', slope: 0.3 },
  horizon: { h: 260, freq: 2.2, depth: 800, base: 0, pow: 1.3 },
  light: {
    elev: 14,
    az: 38,
    sun: [11, 6.8, 3.4],
    zenith: [0.18, 0.27, 0.38],
    horizon: [0.8, 0.62, 0.42],
    glow: [1.3, 0.66, 0.26],
    cloudCol: [0.9, 0.78, 0.64],
    clouds: 0.55,
    ground: [0.09, 0.09, 0.05],
    fog: [0.0042, 0.045, 8, 0.93],
    fogCol: [0.66, 0.52, 0.33],
    exposure: 1.4,
    envI: 1.15,
  },
  terrain: (x, z, s, y) =>
    y +
    (fbm(x * 0.009, z * 0.009, 4) - 0.4) * 22 * smooth(4, 70, Math.abs(s)) +
    fbm(x * 0.04, z * 0.04, 2) * 3,
  hazards: [
    { type: 'roll', kind: 'log', s: 0.3, period: 6.5 },
    { type: 'roll', kind: 'log', s: 0.72, period: 8, phase: 2 },
  ],
  ambience: 'birds',
  traffic: ['pickup', 'rally', 'hatch', 'van'],
  dust: true,
  dress(w) {
    const { mats } = w;
    w.crowd(120);
    w.along(300, 0.8, [-1], w.stone);
    w.scatter(1500, { min: 2.5, max: 130 }, (x, y, z, r) => {
      const k = 1 + Math.floor(r() * 3);
      w.add('pine' + k, P.pine(k), mats.leaf, x, y, z, r() * 6, 0.85 + r() * 0.95, {
        lod: 62,
        reflect: r() < 0.3,
      });
    });
    w.scatter(420, { min: 2.5, max: 80, clump: 0.45 }, (x, y, z, r) => {
      const k = 1 + Math.floor(r() * 2);
      w.add(
        'bl' + k,
        P.broadleaf(k + 4, '#2a3010', '#a07a24'),
        mats.leaf,
        x,
        y,
        z,
        r() * 6,
        0.9 + r() * 0.8,
        { lod: 62 },
      );
    });
    w.scatter(1500, { min: 0.6, max: 40 }, (x, y, z, r) =>
      w.add('fern', P.shrub('#1c2a10', '#647c2c'), mats.leaf, x, y, z, r() * 6, 0.5 + r() * 0.7, {
        max: 170,
        lod: 50,
      }),
    );
    w.scatter(6500, { min: 0.1, max: 18 }, (x, y, z, r) =>
      w.add('gr', P.grass('#28330f', '#7d8436'), mats.leaf, x, y, z, r() * 6, 0.7 + r() * 0.8, {
        cast: false,
        max: 70,
        lod: 70,
      }),
    );
    w.scatter(260, { min: 1.5, max: 70 }, (x, y, z, r) => {
      const k = 1 + Math.floor(r() * 3),
        s = 0.6 + r() ** 3 * 4;
      w.add('rk' + k, P.rock(k), mats.rock, x, y, z, r() * 6, [s, s * 0.8, s], { rx: r(), lod: 60 });
    });
    w.scatter(60, { min: 3, max: 16 }, (x, y, z, r) => {
      const h = r() * 6;
      for (const [a, b] of [
        [-1, 0.5],
        [0, 0.5],
        [1, 0.5],
        [-0.5, 1.35],
        [0.5, 1.35],
        [0, 2.2],
      ])
        w.add(
          'log',
          { near: P.log(), far: P.log() },
          mats.prop,
          x + Math.cos(h) * a,
          y + b,
          z - Math.sin(h) * a,
          h,
          [0.98, 0.98, 5.5],
          { max: 300 },
        );
    });
    const c = w.track.cut,
      i = Math.floor(c.n * 0.5),
      s = w.mesh(P.shed(44, c.hw[i] * 2 + 5.5, 7), mats.prop, { cast: true });
    s.position.set(c.x[i], c.y[i] - 0.3, c.z[i]);
    s.rotation.y = Math.atan2(c.tx[i], c.tz[i]);
  },
};
