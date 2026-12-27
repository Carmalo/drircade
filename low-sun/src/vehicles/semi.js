import {
  S,
  rr,
  box,
  cyl,
  tube,
  grid,
  plate,
  ball,
  headlamp,
  cabin,
  mirror,
  handle,
  wiper,
  mudflap,
  lerp,
  HEAD,
  TAIL,
  PRIV,
} from './kit.js';

export default function semi(k) {
  const L = k.lod,
    chrome = S.chrome,
    near = L < 2;
  // bonnet, cab and sleeper in one skin
  const sk = k.loft({
    z0: 0.42,
    z1: 4.82,
    s: 0.04,
    mid: 1.6,
    stations: [90, 34, 18],
    nose: { plan: [0.3, 3], top: [0.24, 2.1], bot: [0.08, 3], y: 1.2 },
    tail: { plan: [0.08, 2.6], top: [0.12, 2.2], bot: [0.05, 3], y: 1.8 },
    rows: [
      { y: 0.88 },
      {
        x: [
          [2.7, 1.1],
          [3.05, 0.74],
          [4.8, 0.6],
        ],
        y: 0.88,
        r: 0.25,
      },
      {
        x: [
          [2.72, 1.18],
          [3.08, 0.78],
          [4.8, 0.62],
        ],
        y: 1.0,
        r: 0.4,
      },
      {
        x: [
          [2.72, 1.2],
          [3.08, 0.83],
          [4.8, 0.66],
        ],
        y: [
          [2.7, 1.62],
          [3.1, 1.5],
          [4.8, 1.4],
        ],
        r: 0.3,
      },
      {
        x: [
          [2.72, 1.19],
          [3.08, 0.84],
          [4.8, 0.66],
        ],
        y: [
          [0.4, 1.95],
          [2.7, 1.93],
          [3.1, 1.78],
          [4.8, 1.62],
        ],
        r: 0.2,
        n: 4,
      },
      {
        x: [
          [0.4, 1.12],
          [1.7, 1.1],
          [2.2, 1.02],
          [2.5, 1.0],
          [2.98, 1.03],
          [3.2, 0.66],
          [4.8, 0.52],
        ],
        y: [
          [0.4, 3.3],
          [1.5, 3.26],
          [2.1, 2.9],
          [2.42, 2.78],
          [2.6, 2.64],
          [2.98, 1.99],
          [3.12, 1.92],
          [4.8, 1.73],
        ],
        r: 0.2,
        n: 5,
      },
      {
        x: [
          [0.4, 0.8],
          [2.4, 0.7],
          [3.2, 0.36],
          [4.8, 0.3],
        ],
        y: [
          [0.4, 3.52],
          [1.5, 3.46],
          [2.1, 3.05],
          [2.42, 2.87],
          [2.62, 2.7],
          [3.04, 1.99],
          [3.18, 1.97],
          [4.8, 1.79],
        ],
        r: 0.4,
        n: 4,
      },
      {
        y: [
          [0.4, 3.55],
          [1.5, 3.49],
          [2.1, 3.08],
          [2.42, 2.9],
          [2.64, 2.72],
          [3.08, 1.99],
          [3.22, 1.985],
          [4.8, 1.8],
        ],
      },
    ],
  });
  sk.window(
    'y',
    rr(
      [
        [0.03, 2.62],
        [0.88, 2.6],
        [0.93, 2.93],
        [0.5, 3.02],
        [0.03, 3.045],
      ],
      0.03,
    ),
  ); // split screen
  sk.window(
    'x',
    rr(
      [
        [2.78, 2.0],
        [2.5, 2.6],
        [2.02, 2.66],
        [2.0, 2.0],
      ],
      0.05,
    ),
  );
  sk.window(
    'x',
    rr(
      [
        [1.3, 2.2],
        [1.3, 2.62],
        [0.86, 2.62],
        [0.86, 2.2],
      ],
      0.07,
    ),
    { glass: PRIV },
  );
  cabin(k, sk, {
    z0: 1.6,
    z1: 2.98,
    floor: 1.3,
    belt: 1.94,
    w: 1.08,
    dash: [1.88, 2.72, 0.42],
    seats: [
      [0.5, 1.6, 2.0, { h: 0.7, tilt: 0.12 }],
      [-0.5, 1.6, 2.0, { h: 0.7, tilt: 0.12 }],
    ],
    wheel: [0.5, 2.0, 2.42, 0.23, 0.9],
  });
  if (near) k.one('solid', box(k, 2.1, 1.3, 0.03, 0, [0, 2.15, 1.62]), S.cabin);
  sk.gap(
    'x',
    [
      [2.86, 1.95],
      [2.84, 1.05],
      [2.0, 1.05],
      [1.93, 1.12],
      [1.93, 2.72],
      [2.46, 2.7],
      [2.86, 1.97],
    ],
    0.012,
    1,
  );
  sk.gap(
    'x',
    [
      [1.78, 0.9],
      [1.78, 3.1],
    ],
    0.016,
    1,
  );
  sk.gap(
    'x',
    [
      [3.12, 1.85],
      [3.14, 0.9],
    ],
    0.014,
    1,
  );
  if (!L) {
    sk.gap(
      'x',
      [
        [1.5, 1.1],
        [0.8, 1.1],
        [0.8, 1.6],
        [1.5, 1.6],
        [1.5, 1.1],
      ],
      0.009,
    );
    for (const y of [1.1, 1.18, 1.26])
      sk.recess(
        'x',
        rr(
          [
            [4.3, y + 0.2],
            [3.7, y + 0.24],
            [3.7, y + 0.28],
            [4.3, y + 0.24],
          ],
          0.015,
        ),
        0.02,
        S.dark,
      );
  }
  handle(k, sk, 2.08, 1.8, { w: 0.2 });
  wiper(k, sk, 'y', [0.1, 3.03], [0.84, 2.93]);
  wiper(k, sk, 'y', [0.1, 3.03], [0.84, 2.93], true);
  // upright chrome grille
  const g = rr(
    [
      [-0.4, 0.95],
      [0.47, 0.95],
      [0.5, 1.5],
      [0.36, 1.66],
      [-0.4, 1.68],
    ],
    0.05,
  );
  sk.recess('z', g, 0.07, S.dark, chrome);
  if (near) {
    sk.bead(
      'z',
      [
        [0, 1.7],
        [0.2, 1.695],
        [0.37, 1.67],
        [0.52, 1.5],
        [0.49, 0.95],
        [0.46, 0.93],
        [0, 0.93],
      ],
      0.03,
      chrome,
      { sub: 5, seg: 8 },
    );
    k.one('solid', box(k, 0.045, 0.74, 0.03, 0.01, [0, 1.31, 4.79]), chrome);
  }
  if (!L)
    for (let i = 1; i < 11; i++) {
      const x = i * 0.044;
      k.add('solid', box(k, 0.014, i > 8 ? 0.58 : 0.7, 0.03, 0.005, [x, i > 8 ? 1.25 : 1.31, 4.765]), chrome);
    }
  k.skin(sk);
  // front wings with the lamps in their noses
  const f = k.loft({
    z0: 2.86,
    z1: 4.72,
    s: 0.04,
    mid: 1.0,
    stations: [56, 24, 12],
    nose: { plan: [0.45, 2.4], top: [0.7, 2.1], bot: [0.12, 2.4], y: 0.72 },
    tail: { plan: [0.06, 3], top: [0.75, 1.9], bot: [0.1, 3], y: 0.6 },
    rows: [
      { y: 0.56 },
      { x: 1.1, y: 0.56, r: 0.3 },
      { x: 1.235, y: 0.62, r: 0.4 },
      { x: 1.25, y: 0.95, r: 0.4 },
      { x: 1.2, y: 1.29, r: 0.42, n: 5 },
      { x: 0.7, y: 1.36, r: 0.4 },
      { y: 1.4 },
    ],
  });
  const wingLamp = rr(
    [
      [0.8, 0.8],
      [1.13, 0.82],
      [1.16, 1.0],
      [0.82, 1.06],
    ],
    0.04,
  );
  headlamp(k, f, wingLamp, {
    d: 0.1,
    floor: S.housing,
    ok: 4.0,
    proj: [
      [0.9, 0.93, 0.07],
      [1.06, 0.92, 0.055],
    ],
    drl: [
      [0.83, 0.82],
      [1.0, 0.83],
      [1.12, 0.845],
    ],
    drlR: 0.011,
  });
  if (!L) f.bead('z', wingLamp, 0.012, chrome, { closed: true, sub: 1 });
  f.arch({ z: 3.62, y: 0.53, R: 0.66, xin: 0.62, lip: 0.018, floor: 0.45 });
  f.tris = f.tris.filter(t => t.some(v => v[0] > 0.5));
  k.skin(f);
  // bumper with fog lamps
  if (near) {
    k.fine = 3;
    k.one('solid', box(k, 2.36, 0.36, 0.3, 0.1, [0, 0.54, 4.76]), chrome);
    k.fine = 1;
    k.add('solid', cyl(k, 0.075, 0.075, 0.03, [0.86, 0.53, 4.915], 'z', 20), S.black);
    k.add('lamp', cyl(k, 0.055, 0.055, 0.012, [0.86, 0.53, 4.933], 'z', 18), HEAD);
    k.one('solid', box(k, 0.5, 0.13, 0.02, 0.006, [0, 0.54, 4.915]), S.plate);
    k.one('solid', box(k, 0.94, 0.07, 0.02, 0.01, [0, 0.37, 4.915]), S.black);
  } else k.one('solid', box(k, 2.36, 0.36, 0.3, 0, [0, 0.54, 4.76]), chrome);
  // visor, marker lamps, horns
  if (near) {
    k.one(
      'solid',
      grid(
        [
          [-0.98, 2.76, 2.6],
          [-0.6, 2.86, 2.66],
          [0, 2.89, 2.68],
          [0.6, 2.86, 2.66],
          [0.98, 2.76, 2.6],
        ].map(([x, y, z]) => [
          [x, y, z - 0.06],
          [x, y + 0.012, z + 0.02],
          [x * 1.01, y - 0.13, z + 0.24],
          [x * 1.01, y - 0.145, z + 0.23],
          [x, y - 0.02, z - 0.06],
        ]),
        { out: p => [0, 0, p[2] - 2.72] },
      ),
      S.gloss,
    );
    for (const x of [0, 0.34, 0.68])
      k.add('solid', ball(k, 0.05, [x, sk.at('y', x + 0.01, 2.3)[1], 2.3], [1.2, 0.6, 1.3], 12), S.amber, !x);
    for (const x of [0.42, 0.52]) {
      const y = sk.at('y', x, 2.1)[1] + 0.07;
      k.add(
        'solid',
        tube(
          [
            [x, y, 1.75],
            [x, y, 2.2],
            [x, y, 2.3],
          ],
          t => lerp(0.018, 0.055, t ** 4),
          { seg: 10, sub: 5 },
        ),
        chrome,
      );
    }
  }
  mirror(k, sk, 2.76, 2.12, { size: [0.2, 0.5, 0.1], reach: 0.3, bucket: 'solid' });
  if (near)
    k.add(
      'solid',
      tube(
        [
          [1.0, 2.5, 2.7],
          [1.36, 2.46, 2.76],
          [1.36, 1.9, 2.76],
          [1.12, 1.8, 2.78],
        ],
        0.014,
        { seg: 6, raw: true },
      ),
      chrome,
    );
  // stacks behind the sleeper
  k.add('solid', cyl(k, 0.095, 0.095, 1.7, [1.12, 1.95, 0.27], 'y', 24), chrome);
  if (near) {
    k.add(
      'solid',
      tube(
        [
          [1.12, 2.78, 0.27],
          [1.12, 3.5, 0.27],
          [1.13, 3.72, 0.24],
          [1.18, 3.86, 0.12],
        ],
        0.07,
        { seg: 14, sub: 5, cap: false },
      ),
      chrome,
    );
    k.add('solid', cyl(k, 0.066, 0.066, 0.02, [1.165, 3.83, 0.15], [-0.75, 0, 0.3], 14), S.gap);
    k.add('solid', cyl(k, 0.07, 0.1, 0.5, [1.12, 0.92, 0.27], 'y', 18), S.steel);
    if (!L)
      for (let i = 0; i < 9; i++)
        k.add('solid', cyl(k, 0.1, 0.1, 0.018, [1.12, 1.3 + i * 0.155, 0.27], 'y', 18, true), S.gun);
  }
  k.exhausts.push([1.18, 3.86, 0.1], [-1.18, 3.86, 0.1]);
  // tanks, steps, chassis
  k.add('solid', cyl(k, 0.3, 0.3, 1.35, [0.9, 0.66, 1.98], 'z', 32), chrome);
  if (near) {
    for (const z of [1.42, 1.98, 2.54])
      k.add('solid', cyl(k, 0.308, 0.308, 0.05, [0.9, 0.66, z], 'z', 32), S.gun);
    for (const y of [0.74, 0.98]) k.add('solid', box(k, 0.14, 0.03, 0.62, 0.01, [1.17, y, 2.38]), S.alu);
    k.add('solid', box(k, 0.5, 0.42, 0.62, 0.05, [0.92, 0.66, 0.9]), S.alu);
  }
  k.add('solid', box(k, 0.09, 0.26, 7.0, 0.01, [0.42, 0.84, 1.1]), S.dark);
  if (near) {
    k.one('solid', cyl(k, 0.5, 0.5, 0.08, [0, 1.12, -1.35], 'y', 24), S.gun);
    for (const z of [3.62, -0.8, -2.02, -4.1]) {
      k.one('solid', cyl(k, 0.075, 0.075, 1.7, [0, 0.53, z], 'x', 12), S.gun);
      if (z < 0) k.one('solid', ball(k, 0.2, [0, 0.53, z], [1, 1, 1.2], 14), S.gun);
    }
    k.one('solid', box(k, 0.9, 0.7, 1.1, 0.1, [0, 0.95, 3.6]), S.dark);
  }

  // short box trailer: ribbed painted sides, polished rails, real door hardware
  const z0 = -5.35,
    z1 = 0.02,
    y0 = 1.2,
    y1 = 3.72,
    X = 1.25,
    R = 0.06,
    ribs = L ? 0 : 20;
  const side = [];
  const zs = ribs
    ? Array.from({ length: ribs * 4 + 1 }, (_, i) => [
        lerp(z1 - 0.12, z0 + 0.12, i / (ribs * 4)),
        i % 4 === 1 || i % 4 === 2 ? 0.014 : 0,
      ])
    : [
        [z1 - 0.12, 0],
        [z0 + 0.12, 0],
      ];
  for (const [z, d] of zs)
    side.push([
      [X - d, y0 + 0.12, z],
      [X - d, (y0 + y1) / 2, z],
      [X - d, y1 - 0.12, z],
    ]);
  k.add('paint', grid(side, { out: () => [1, 0, 0] }));
  const end = (z, dir) =>
    k.add(
      'paint',
      grid(
        [
          [
            [0, y0 + 0.1, z],
            [0, y1 - 0.08, z],
          ],
          [
            [X / 2, y0 + 0.1, z],
            [X / 2, y1 - 0.08, z],
          ],
          [
            [X - 0.02, y0 + 0.1, z],
            [X - 0.02, y1 - 0.08, z],
          ],
        ],
        { out: () => [0, 0, dir] },
      ),
    );
  end(z0 + 0.02, -1);
  end(z1 - 0.02, 1);
  k.one('solid', box(k, 2 * X - 0.04, 0.05, z1 - z0 - 0.04, 0.01, [0, y1 - 0.02, (z0 + z1) / 2]), S.white);
  k.one('solid', box(k, 2 * X - 0.06, 0.1, z1 - z0 - 0.06, 0, [0, y0 + 0.05, (z0 + z1) / 2]), S.dark);
  for (const y of [y0 + 0.07, y1 - 0.07])
    k.add('solid', box(k, 0.07, 0.15, z1 - z0, 0.02, [X - 0.02, y, (z0 + z1) / 2]), S.alu);
  for (const z of [z0 + 0.05, z1 - 0.05]) {
    k.add('solid', box(k, 0.09, y1 - y0, 0.1, R / 2, [X - 0.03, (y0 + y1) / 2, z]), S.alu);
    if (near)
      for (const y of [y0 + 0.07, y1 - 0.06])
        k.one('solid', box(k, 2 * X - 0.08, 0.14, 0.09, 0.02, [0, y, z]), S.alu);
  }
  if (near) {
    k.one('solid', box(k, 0.02, y1 - y0 - 0.24, 0.012, 0, [0, (y0 + y1) / 2, z0 + 0.016]), S.gap);
    for (const x of [0.22, 0.86]) {
      k.add('solid', cyl(k, 0.018, 0.018, y1 - y0 - 0.1, [x, (y0 + y1) / 2, z0 - 0.02], 'y', 10), S.chrome);
      if (!L) {
        for (const y of [1.5, 2.3, 3.3])
          k.add('solid', box(k, 0.07, 0.06, 0.05, 0.01, [x, y, z0 + 0.005]), S.steel);
        k.add(
          'solid',
          box(k, 0.24, 0.035, 0.03, 0.008, [x + (x < 0.5 ? 0.12 : -0.12), 1.95, z0 - 0.03]),
          S.steel,
        );
      }
    }
    if (!L)
      for (const y of [1.45, 2.0, 2.6, 3.2, 3.5])
        k.add('solid', box(k, 0.12, 0.05, 0.03, 0.01, [X - 0.1, y, z0 + 0.005]), S.steel);
    // cooling unit on the bulkhead
    k.one('solid', box(k, 1.7, 0.9, 0.3, 0.08, [0, 3.1, 0.12]), S.white);
    if (!L)
      for (let i = 0; i < 6; i++)
        k.one('solid', box(k, 1.3, 0.03, 0.02, 0.005, [0, 2.82 + i * 0.1, 0.275]), S.black);
    // painted aero skirts, landing legs, reflectors
    k.add(
      'paint',
      plate(
        k,
        rr(
          [
            [-2.62, 0.5],
            [-3.34, 0.5],
            [-3.3, 1.2],
            [-2.62, 1.2],
          ],
          0.04,
        ),
        0.03,
        0.006,
        [X - 0.05, 0, 0],
      ),
    );
    k.add('solid', box(k, 0.1, 0.7, 0.1, 0.01, [0.7, 0.82, -2.95]), S.gun);
    if (!L)
      for (let i = 0; i < 7; i++)
        k.add(
          'solid',
          box(k, 0.01, 0.045, 0.3, 0, [X + 0.018, y0 + 0.07, -0.4 - i * 0.75]),
          i % 2 ? S.red : S.white,
        );
    k.one('solid', box(k, 2.3, 0.16, 0.12, 0.02, [0, 0.62, z0 + 0.12]), S.gun);
    k.add('solid', box(k, 0.09, 0.55, 0.09, 0.01, [0.6, 0.9, z0 + 0.14]), S.gun);
    for (const z of [-2.68, -4.72]) mudflap(k, 0.98, 0.52, z, 0.6, 0.6);
    k.add('solid', box(k, 0.62, 0.17, 0.07, 0.02, [0.85, y0 - 0.06, z0 + 0.03]), S.black);
  }
  for (const [x, w, h] of near
    ? [
        [0.64, 0.13, 0.1],
        [0.8, 0.13, 0.1],
        [1.03, 0.2, 0.1],
      ]
    : [[0.85, 0.5, 0.12]])
    k.add('lamp', box(k, w, h, 0.03, 0.012, [x, y0 - 0.06, z0 - 0.012]), TAIL);
  if (near) {
    for (const x of [0, 0.2])
      k.add('lamp', box(k, 0.1, 0.035, 0.02, 0.008, [x, y1 - 0.06, z0 - 0.005]), TAIL, !x);
    k.add('lamp', box(k, 0.05, 0.05, 0.02, 0.01, [X - 0.1, y1 - 0.06, z0 - 0.005]), TAIL);
    k.one('solid', box(k, 0.5, 0.12, 0.02, 0.005, [0, 0.62, z0 + 0.05]), S.plate);
  }

  for (const s of [1, -1]) {
    k.wheel({
      x: s * 1.05,
      z: 3.62,
      r: 0.53,
      w: 0.3,
      rimR: 0.31,
      front: true,
      disc: false,
      dish: 0.05,
      seg: 40,
    });
    for (const z of [-0.8, -2.02, -4.1])
      k.wheel({ x: s * 1.06, z, r: 0.53, w: 0.28, rimR: 0.31, dual: true, kind: 'd', dish: 0.13, seg: 40 });
  }
  k.heads = [
    [1.0, 0.92, 4.55],
    [-1.0, 0.92, 4.55],
  ];
  k.tails = [
    [0.85, 1.14, -5.36],
    [-0.85, 1.14, -5.36],
  ];
  k.dims = { len: 10.4, wid: 2.55, hei: 3.86, cz: -0.2 };
  k.neon = { x: 1.08, z0: -0.2, z1: 2.85, y: 0.3 };
  k.stripe = { w: 1.9, y: 1.5, h: 0.3, z: -3.0 };
}
