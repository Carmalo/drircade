import {
  S,
  ALL,
  st,
  rr,
  box,
  circle,
  cyl,
  headlamp,
  taillamp,
  cabin,
  mirror,
  exhaust,
  scoop,
  mudflap,
  foil,
  plate,
  projector,
  tube,
  bars,
  seat,
  numberPlate,
} from './kit.js';
import { hatchShell, hatchGlass, hatchDoors } from './hatch.js';

export default function rally(k) {
  const sk = hatchShell(k, { flare: 0.05 }),
    wing = st('#0f1012', 0.35);
  hatchGlass(k, sk);
  cabin(k, sk, {
    z0: -1.55,
    z1: 0.98,
    floor: 0.3,
    belt: 0.95,
    w: 0.76,
    dash: [0.87, 0.8, 0.46],
    wheel: [0.36, 0.95, 0.42, 0.16],
  });
  if (k.lod < 2) {
    for (const x of [0.36, -0.36])
      seat(k, x, 0.48, -0.05, { one: true, race: true, w: 0.5, h: 0.66, style: st('#1c2230', 0.7) });
    const cage = st('#c9ccd0', 0.4, 0.2); // roll cage
    k.add(
      'solid',
      tube(
        [
          [0.6, 0.35, -0.55],
          [0.62, 1.0, -0.55],
          [0.53, 1.42, -0.52],
          [0, 1.45, -0.52],
        ],
        0.02,
        { seg: 7 },
      ),
      cage,
    );
    k.add(
      'solid',
      tube(
        [
          [0.53, 1.42, -0.52],
          [0.56, 1.38, 0.24],
          [0.68, 0.98, 0.86],
        ],
        0.02,
        { seg: 7 },
      ),
      cage,
    );
    k.add(
      'solid',
      tube(
        [
          [0.5, 1.4, -0.52],
          [0.0, 0.7, -0.6],
        ],
        0.018,
        { seg: 6 },
      ),
      cage,
    );
    k.add(
      'solid',
      tube(
        [
          [0.5, 1.38, -0.55],
          [0.5, 0.8, -1.3],
        ],
        0.018,
        { seg: 6 },
      ),
      cage,
    );
  }
  headlamp(
    k,
    sk,
    rr(
      [
        [0.5, 0.63],
        [0.76, 0.64],
        [0.845, 0.71],
        [0.82, 0.775],
        [0.53, 0.75],
      ],
      0.02,
    ),
    {
      d: 0.1,
      floor: S.black,
      proj: [
        [0.6, 0.697, 0.042],
        [0.72, 0.71, 0.038],
      ],
      drl: [
        [0.53, 0.64],
        [0.64, 0.647],
        [0.755, 0.655],
        [0.82, 0.71],
      ],
    },
  );
  taillamp(
    k,
    sk,
    rr(
      [
        [0.56, 0.78],
        [0.832, 0.76],
        [0.828, 0.99],
        [0.76, 1.06],
        [0.66, 1.05],
      ],
      0.035,
    ),
    [circle(0.745, 0.945, 0.056, 14), circle(0.715, 0.83, 0.04, 12)],
    { ok: -1.55 },
  );
  // deep front bumper with one big mouth
  sk.recess(
    'z',
    rr(
      [
        [-0.2, 0.56],
        [0.42, 0.56],
        [0.44, 0.74],
        [-0.2, 0.74],
      ],
      0.03,
    ),
    0.05,
    S.dark,
  );
  bars(k, sk, 'z', [0.6, 0.65, 0.7], 0.43);
  sk.recess(
    'z',
    rr(
      [
        [-0.2, 0.25],
        [0.5, 0.25],
        [0.6, 0.34],
        [0.52, 0.48],
        [-0.2, 0.48],
      ],
      0.03,
    ),
    0.07,
    S.dark,
  );
  bars(k, sk, 'z', [0.31, 0.365, 0.42], 0.52, S.gun);
  sk.recess(
    'z',
    rr(
      [
        [0.66, 0.3],
        [0.79, 0.33],
        [0.78, 0.5],
        [0.62, 0.52],
      ],
      0.025,
    ),
    0.05,
    S.black,
  );
  if (k.lod < 2)
    k.one(
      'solid',
      plate(
        k,
        [
          [-0.84, 1.55],
          [0.84, 1.55],
          [0.82, 1.75],
          [0.62, 1.95],
          [0.3, 2.03],
          [-0.3, 2.03],
          [-0.62, 1.95],
          [-0.82, 1.75],
        ],
        0.018,
        0.004,
        [0, 0.19, 0],
        [Math.PI / 2, 0, 0],
      ),
      S.black,
    );
  sk.tint(
    '-z',
    rr(
      [
        [-0.2, 0.1],
        [0.9, 0.1],
        [0.9, 0.36],
        [0.62, 0.46],
        [-0.2, 0.46],
      ],
      0.03,
    ),
    S.black,
    'solid',
    -1.6,
  );
  if (k.lod < 2)
    sk.tint(
      'x',
      [
        [0.88, 0.1],
        [0.88, 0.26],
        [-0.88, 0.26],
        [-0.88, 0.1],
      ],
      S.black,
      'solid',
      ALL,
    );
  hatchDoors(k, sk);
  // bonnet vents
  sk.recess(
    'y',
    rr(
      [
        [0.18, 1.32],
        [0.42, 1.27],
        [0.42, 1.38],
        [0.18, 1.45],
      ],
      0.02,
    ),
    0.035,
    S.dark,
  );
  if (!k.lod)
    for (const d of [0.02, 0.065])
      sk.bead(
        'y',
        [
          [0.19, 1.34 + d],
          [0.41, 1.29 + d],
        ],
        0.008,
        S.black,
        { off: -0.006 },
      );
  for (const z of [1.25, -1.25])
    sk.arch({ z, y: 0.33, R: 0.385, xin: 0.52, plastic: [0.085, 0.045], lipStyle: S.black });
  scoop(k, sk, 0, -0.75, -0.08, 0.34, 0.095);
  // light pod across the nose
  if (k.lod < 2) {
    k.one(
      'solid',
      tube(
        [
          [-0.5, 0.8, 1.93],
          [0, 0.84, 2.02],
          [0.5, 0.8, 1.93],
        ],
        0.014,
        { seg: 6 },
      ),
      S.black,
    );
    for (const x of [0.17, 0.46]) {
      k.add('solid', cyl(k, 0.088, 0.098, 0.11, [x, 0.865, 1.99 - x * 0.12], 'z', 20), S.black);
      projector(k, [x, 0.865, 2.045 - x * 0.12], 0.066);
    }
    k.add('solid', box(k, 0.02, 0.1, 0.04, 0, [0.3, 0.79, 1.94]), S.black);
  }
  // wing on two posts
  k.add('solid', foil(k, 0.72, 0.3, 0.04, [0, 1.655, -1.66], -0.14, 0), wing);
  k.add('solid', foil(k, 0.7, 0.16, 0.025, [0, 1.56, -1.62], -0.1, 0), wing);
  k.add(
    'paint',
    plate(
      k,
      rr(
        [
          [-1.84, 1.5],
          [-1.48, 1.52],
          [-1.46, 1.66],
          [-1.8, 1.73],
        ],
        0.04,
      ),
      0.014,
      0.003,
      [0.72, 0, 0],
    ),
    S.black,
  );
  k.add(
    'solid',
    plate(
      k,
      [
        [-1.68, 1.64],
        [-1.56, 1.64],
        [-1.36, 1.44],
        [-1.52, 1.36],
      ],
      0.018,
      0.003,
      [0.42, 0, 0],
    ),
    wing,
  );
  for (const z of [0.86, -1.67]) mudflap(k, 0.77, 0.25, z, 0.25, 0.26, S.red);
  mirror(k, sk, 0.72, 0.96, { bucket: 'solid' });
  numberPlate(k, sk, '-z', 0.7);
  exhaust(k, -0.45, 0.32, -1.9, 0.048);
  if (!k.lod) {
    k.one(
      'solid',
      tube(
        [
          [0.3, 1.5, -1.0],
          [0.3, 1.8, -1.2],
        ],
        0.005,
        { seg: 5 },
      ),
      S.black,
    );
    k.add(
      'solid',
      tube(
        [
          [0.3, 0.29, 1.94],
          [0.3, 0.27, 2.0],
          [0.22, 0.27, 2.0],
          [0.22, 0.29, 1.94],
        ],
        0.012,
      ),
      S.red,
    );
  }
  k.skin(sk);
  for (const x of [1, -1])
    for (const f of [1, 0])
      k.wheel({
        x: x * 0.79,
        z: f ? 1.25 : -1.25,
        r: 0.335,
        w: 0.235,
        rimR: 0.222,
        knob: 0.008,
        seg: 56,
        front: !!f,
      });
  k.heads = [
    [0.65, 0.7, 1.85],
    [-0.65, 0.7, 1.85],
  ];
  k.tails = [
    [0.74, 0.9, -1.8],
    [-0.74, 0.9, -1.8],
  ];
  k.dims = { len: 4.0, wid: 1.92, hei: 1.68 };
  k.neon = { x: 0.76, z0: -0.8, z1: 0.8, y: 0.18 };
  k.stripe = { w: 1, y: 0.56, h: 0.16, z: -0.1 };
}
