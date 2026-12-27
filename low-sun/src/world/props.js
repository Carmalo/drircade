// Scenery models, all built in code with vertex colours. Each returns a geometry (some also a simpler far version).
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, vnoise, fbm, lerp } from './noise.js';
const M = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  E = new THREE.Euler();
export const mat4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    new THREE.Vector3(sx, sy, sz),
  );
export function tint(g, col, fn) {
  const c = new THREE.Color(col),
    p = g.attributes.position,
    a = new Float32Array(p.count * 3),
    t = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    t.copy(c);
    fn?.(t, p.getX(i), p.getY(i), p.getZ(i), i);
    a[i * 3] = t.r;
    a[i * 3 + 1] = t.g;
    a[i * 3 + 2] = t.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
export function join(parts) {
  return mergeGeometries(
    parts.map(([g, col, m]) => {
      g = g.index ? g.toNonIndexed() : g.clone();
      if (!g.attributes.color || col != null) tint(g, col ?? '#888');
      if (m) g.applyMatrix4(m);
      for (const k of Object.keys(g.attributes))
        if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
      return g;
    }),
  );
}
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z),
  cyl = (a, b, h, n = 8, o = false) => new THREE.CylinderGeometry(a, b, h, n, 1, o);
const once = {};
const memo = (k, f) => (once[k] ||= f());

// Soft foliage: many small bent leaf clumps with rounded normals. Reads as a full crown, not a ball.
function leaves(blobs, count, size, dark, light, seed) {
  const r = rng(seed),
    P = [],
    N = [],
    C = [],
    a = new THREE.Color(dark),
    b = new THREE.Color(light),
    v = new THREE.Vector3(),
    n = new THREE.Vector3(),
    u = new THREE.Vector3(),
    w = new THREE.Vector3(),
    c = new THREE.Color();
  const total = blobs.reduce((s, q) => s + q[3] * q[3], 0);
  for (const [bx, by, bz, R, sy = 0.8] of blobs)
    for (let i = 0, k = Math.ceil((count * R * R) / total); i < k; i++) {
      const z = r() * 2 - 1,
        t = r() * 6.283,
        q = Math.sqrt(1 - z * z);
      n.set(q * Math.cos(t), z, q * Math.sin(t));
      const d = 0.72 + r() * 0.34;
      v.set(bx + n.x * R * d, by + n.y * R * d * sy, bz + n.z * R * d);
      u.set(r() - 0.5, r() - 0.5, r() - 0.5)
        .cross(n)
        .normalize();
      w.crossVectors(n, u)
        .addScaledVector(n, (r() - 0.5) * 1.1)
        .normalize();
      const s = size * (0.6 + r() * 0.8);
      c.lerpColors(
        a,
        b,
        Math.min(1, Math.max(0, (n.y * 0.5 + 0.5) * 0.75 + (d - 0.7) * 0.8 + (r() - 0.5) * 0.3)),
      );
      const pt = (x, y, l) => [
        v.x + u.x * x * s + w.x * y * s + n.x * l * s,
        v.y + u.y * x * s + w.y * y * s + n.y * l * s,
        v.z + u.z * x * s + w.z * y * s + n.z * l * s,
      ];
      const A = pt(-0.5, -0.1, -0.15),
        B = pt(0, -0.62, 0),
        D = pt(0.5, 0.05, -0.15),
        F = pt(0.05, 0.66, 0.02);
      for (const p of [A, B, D, A, D, F]) {
        P.push(...p);
        N.push(n.x, n.y * 0.8 + 0.35, n.z);
        C.push(c.r, c.g, c.b);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.normalizeNormals();
  return g;
}
const trunk = (h, r0, r1, col, bend = 0) => {
  const g = new THREE.CylinderGeometry(r1, r0, h, 7, 5);
  g.translate(0, h / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / h;
    p.setX(i, p.getX(i) + bend * t * t);
  }
  g.computeVertexNormals();
  return tint(g, col, (c, x, y, z) => c.multiplyScalar(0.7 + 0.5 * vnoise(x * 9 + y * 3, z * 9 + y)));
};

export const broadleaf = (seed = 1, dark = '#1d2a10', light = '#66752a') =>
  memo('b' + seed + dark, () => {
    const r = rng(seed),
      h = 3.2 + r(),
      bl = [[0, h + 1.6, 0, 2.3]];
    for (let i = 0; i < 4; i++) {
      const a = i * 1.57 + r();
      bl.push([Math.cos(a) * 1.7, h + 0.7 + r() * 1.8, Math.sin(a) * 1.7, 1.25 + r() * 0.6]);
    }
    const t = trunk(h + 1, 0.27, 0.12, '#3a2c20');
    return {
      near: join([
        [t, null],
        [leaves(bl, 1000, 0.5, dark, light, seed), null],
      ]),
      far: join([
        [trunk(h + 1, 0.25, 0.1, '#3a2c20'), null],
        [leaves(bl, 170, 1.25, dark, light, seed), null],
      ]),
    };
  });
export const pine = (seed = 1, snow = 0, dark = '#101d12', light = '#3c5128') =>
  memo('p' + seed + snow + dark, () => {
    const mk = (rings, per, size) => {
      const r = rng(seed),
        H = 9 + r() * 3,
        P = [],
        N = [],
        C = [],
        a = new THREE.Color(dark),
        b = new THREE.Color(light),
        w = new THREE.Color('#dfe6ee'),
        c = new THREE.Color();
      for (let k = 0; k < rings; k++) {
        const t = k / (rings - 1),
          y = 1.3 + t * (H - 1.5),
          R = (1 - t) ** 0.85 * 2.5 + 0.12;
        for (let i = 0; i < per; i++) {
          const an = (i / per) * 6.283 + k * 2.4 + r() * 0.5,
            L = R * (0.75 + r() * 0.4),
            dx = Math.cos(an),
            dz = Math.sin(an),
            hw = size * L * 0.26 + 0.1,
            drop = L * (0.34 + r() * 0.16),
            y0 = y + (r() - 0.5) * 0.3;
          const tri = [
            [dx * 0.08, y0 + 0.12, dz * 0.08],
            [dx * L * 0.62 - dz * hw, y0 - drop * 0.55, dz * L * 0.62 + dx * hw],
            [dx * L, y0 - drop, dz * L],
            [dx * 0.08, y0 + 0.12, dz * 0.08],
            [dx * L, y0 - drop, dz * L],
            [dx * L * 0.62 + dz * hw, y0 - drop * 0.55, dz * L * 0.62 - dx * hw],
          ];
          tri.forEach((p, q) => {
            P.push(...p);
            N.push(dx * 0.75, 0.62, dz * 0.75);
            const out = Math.hypot(p[0], p[2]) / R;
            c.lerpColors(a, b, Math.min(1, out * 0.8 + r() * 0.15));
            if (snow) c.lerp(w, Math.min(1, snow * (out * 0.9 + 0.15) * (0.6 + r() * 0.6)));
            C.push(c.r, c.g, c.b);
          });
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
      return join([
        [trunk(H * 0.9, 0.2, 0.04, '#33261c'), null],
        [g, null],
      ]);
    };
    return { near: mk(22, 13, 0.72), far: mk(7, 6, 1.9) };
  });
export const palm = (seed = 1) =>
  memo('palm' + seed, () => {
    const mk = (seg, fr) => {
      const r = rng(seed),
        H = 6 + r() * 2.5,
        bend = 1.3,
        P = [],
        N = [],
        C = [],
        a = new THREE.Color('#20300f'),
        b = new THREE.Color('#7b8232'),
        c = new THREE.Color();
      for (let f = 0; f < fr; f++) {
        const an = (f / fr) * 6.283 + r() * 0.3,
          L = 2.7 + r() * 0.8,
          up = 0.5 + r() * 0.7,
          dx = Math.cos(an),
          dz = Math.sin(an);
        const at = t => [bend + dx * L * t, H + up * t * 1.6 - t * t * (2.2 + up), dz * L * t];
        for (let s = 0; s < seg; s++)
          for (const sd of [-1, 1]) {
            const t0 = s / seg,
              t1 = (s + 1) / seg,
              p = at(t0),
              q = at(t1),
              w = 0.85 * Math.sin(Math.min(1, t0 + 0.18) * 2.9) + 0.06,
              e = at(Math.min(1, t0 + 0.3));
            const tip = [e[0] - dz * w * sd, e[1] - 0.3 * w, e[2] + dx * w * sd];
            for (const v of [p, q, tip]) {
              P.push(...v);
              N.push(-dz * sd * 0.3 + dx * 0.2, 0.9, dx * sd * 0.3 + dz * 0.2);
              c.lerpColors(a, b, v === tip ? 0.9 : t0 * 0.5 + r() * 0.1);
              C.push(c.r, c.g, c.b);
            }
          }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
      return join([
        [trunk(H, 0.24, 0.14, '#5b4938', bend), null],
        [g, null],
      ]);
    };
    return { near: mk(9, 13), far: mk(4, 8) };
  });
export const shrub = (dark = '#2a2f16', light = '#8b8a48', seed = 3) =>
  memo('s' + dark, () => ({
    near: leaves(
      [
        [0, 0.35, 0, 0.75, 0.7],
        [0.6, 0.25, 0.2, 0.5, 0.7],
        [-0.5, 0.25, -0.3, 0.45, 0.7],
      ],
      120,
      0.27,
      dark,
      light,
      seed,
    ),
    far: leaves([[0, 0.35, 0, 0.9, 0.7]], 26, 0.5, dark, light, seed),
  }));
export const grass = (dark = '#3a3f1a', light = '#a89b52') =>
  memo('g' + dark, () => {
    const r = rng(9),
      P = [],
      N = [],
      C = [],
      a = new THREE.Color(dark),
      b = new THREE.Color(light);
    for (let i = 0; i < 26; i++) {
      const an = r() * 6.28,
        d = r() * 0.75,
        x = Math.cos(an) * d,
        z = Math.sin(an) * d,
        h = 0.3 + r() * 0.5,
        w = 0.035 + r() * 0.03,
        lx = (r() - 0.5) * 0.35,
        lz = (r() - 0.5) * 0.35,
        t = r() * 3.14;
      const A = [x - Math.cos(t) * w, 0, z - Math.sin(t) * w],
        B = [x + Math.cos(t) * w, 0, z + Math.sin(t) * w],
        T = [x + lx, h, z + lz];
      [A, B, T].forEach((p, k) => {
        P.push(...p);
        N.push(0, 1, 0);
        const c = k === 2 ? b : a;
        C.push(c.r, c.g, c.b);
      });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    return { near: g, far: null };
  });
export const cactus = () =>
  memo('cactus', () => {
    const arm = (h, r) => {
      const g = new THREE.CapsuleGeometry(r, h, 5, 14);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          z = p.getZ(i),
          a = Math.atan2(z, x),
          k = 1 + 0.1 * Math.cos(a * 7);
        p.setX(i, x * k);
        p.setZ(i, z * k);
      }
      g.computeVertexNormals();
      return g;
    };
    const f = [
      [arm(3.4, 0.3), '#46552c', mat4(0, 1.9, 0)],
      [arm(1.1, 0.2), '#4d5c30', mat4(0.85, 2.5, 0)],
      [arm(0.5, 0.19), '#46552c', mat4(0.45, 1.9, 0, 0, 0, 1.57)],
      [arm(0.8, 0.18), '#4d5c30', mat4(-0.75, 2.0, 0.1)],
      [arm(0.35, 0.17), '#46552c', mat4(-0.4, 1.55, 0.05, 0, 0, 1.57)],
    ];
    return {
      near: join(f),
      far: join([
        [cyl(0.3, 0.3, 3.9, 6), '#46552c', mat4(0, 1.95, 0)],
        [cyl(0.2, 0.2, 1.4, 5), '#4d5c30', mat4(0.85, 2.4, 0)],
        [box(0.9, 0.3, 0.3), '#46552c', mat4(0.45, 1.9, 0)],
      ]),
    };
  });
export const rock = (seed = 1) =>
  memo('r' + seed, () => {
    const mk = d => {
      d *= 3;
      let g = new THREE.IcosahedronGeometry(1, d);
      g.deleteAttribute('uv');
      g.deleteAttribute('normal');
      g = mergeVertices(g);
      const p = g.attributes.position,
        v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).normalize();
        const n = fbm(v.x * 1.5 + seed * 7 + v.y, v.z * 1.5 + v.y * 1.3 + seed, 3);
        let k = 0.6 + n * 0.8;
        v.multiplyScalar(k);
        v.y *= 0.75;
        for (let q = 0; q < 5; q++) {
          const a = new THREE.Vector3(
              Math.sin(q * 2.4 + seed),
              Math.cos(q * 1.7 + seed * 2) * 0.8,
              Math.cos(q * 2.4 + seed),
            ).normalize(),
            e = v.dot(a) - 0.72;
          if (e > 0) v.addScaledVector(a, -e * 0.9);
        }
        p.setXYZ(i, v.x, v.y, v.z);
      }
      g.computeVertexNormals();
      return tint(g, '#fff');
    };
    return { near: mk(4), far: mk(1) };
  });
export const mesa = (seed = 1) =>
  memo('mesa' + seed, () => {
    const mk = (a, h) => {
      const g = new THREE.CylinderGeometry(0.62, 1, 1, a, h);
      g.translate(0, 0.5, 0);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i),
          an = Math.atan2(z, x),
          R = Math.hypot(x, z);
        if (R < 0.001) continue;
        const but =
          0.78 +
          0.3 * fbm(Math.cos(an) * 2.2 + seed * 5, Math.sin(an) * 2.2 + seed, 4) +
          0.05 * Math.abs(Math.sin(an * 7 + seed));
        const talus = y < 0.42 ? lerp(1.5, 1, y / 0.42) : 1 - (y - 0.42) * 0.06,
          step = 0.008 * Math.sin(y * 26);
        const k =
          (((y > 0.42 ? 0.74 : lerp(1, 0.74, y / 0.42)) * but * talus) / Math.max(R, 0.001)) * R + step;
        p.setX(i, (x / R) * k * (R > 0.5 ? 1 : R));
        p.setZ(i, (z / R) * k * (R > 0.5 ? 1 : R));
        if (y > 0.97) p.setY(i, 1 + 0.03 * vnoise(x * 5, z * 5));
      }
      g.computeVertexNormals();
      return tint(g, '#fff');
    };
    return { near: mk(72, 26), far: mk(36, 12) };
  });

// ---- roadside
const barrier = {
  rail: () => {
    const pts = [
        [0, 0.38],
        [0.05, 0.44],
        [0.02, 0.52],
        [0.07, 0.58],
        [0.02, 0.64],
        [0.05, 0.72],
        [0, 0.78],
      ],
      P = [],
      ix = [];
    for (const z of [-0.5, 0.5]) for (const [x, y] of pts) P.push(-x, y, z);
    const n = pts.length;
    for (let i = 0; i < n - 1; i++) ix.push(i, i + 1, n + i, i + 1, n + i + 1, n + i);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setIndex(ix);
    g.computeVertexNormals();
    return join([
      [g, '#a7a9a5'],
      [box(0.12, 0.8, 0.035), '#6d6a63', mat4(0.09, 0.36, 0)],
      [box(0.02, 0.07, 0.02), '#c2402a', mat4(-0.075, 0.58, 0.1)],
    ]);
  },
  jersey: () => {
    const s = new THREE.Shape();
    s.moveTo(-0.3, 0);
    s.lineTo(-0.3, 0.12);
    s.lineTo(-0.13, 0.35);
    s.lineTo(-0.09, 0.95);
    s.lineTo(0.09, 0.95);
    s.lineTo(0.13, 0.35);
    s.lineTo(0.3, 0.12);
    s.lineTo(0.3, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.985, bevelEnabled: false });
    g.translate(0, 0, -0.4925);
    return join([[g, '#9a968c']]);
  },
  block: () =>
    join([
      [box(0.35, 0.62, 0.24), '#d8d2c4', mat4(0, 0.31, -0.25)],
      [box(0.35, 0.62, 0.24), '#b03522', mat4(0, 0.31, 0.25)],
    ]),
  fence: () =>
    join([
      [cyl(0.09, 0.1, 1.1, 7), '#4d3d2e', mat4(0, 0.5, -0.45)],
      [cyl(0.07, 0.07, 1, 6), '#6b563f', mat4(-0.08, 0.82, 0, 1.57)],
      [cyl(0.07, 0.07, 1, 6), '#5d4a36', mat4(-0.08, 0.42, 0, 1.57)],
    ]),
  bank: () => {
    const g = new THREE.CylinderGeometry(0.8, 0.8, 1, 12, 6);
    g.rotateX(Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i),
        k = 0.85 + 0.3 * vnoise(p.getX(i) * 2 + 4, z * 2 + p.getY(i)) * (1 - Math.abs(z * 2) ** 3);
      p.setX(i, p.getX(i) * k * 1.05 + 0.3);
      p.setY(i, p.getY(i) * k * 0.95);
    }
    g.computeVertexNormals();
    return join([[g, '#e4eaf0']]);
  },
  none: () => null,
};
export const barrierGeo = k => memo('bar' + k, barrier[k]);
export const chevron = () =>
  memo('chev', () => {
    const p = [
      [box(0.09, 1.3, 0.09), '#55524b', mat4(0, 0.65, 0.8)],
      [box(0.09, 1.3, 0.09), '#55524b', mat4(0, 0.65, -0.8)],
      [box(0.06, 0.8, 2.1), '#1d1f1e', mat4(0, 1.35, 0)],
    ];
    for (let i = -1; i <= 1; i++) {
      p.push(
        [box(0.03, 0.42, 0.17), '#f2b632', mat4(-0.035, 1.53, i * 0.62 + 0.1, 0.6)],
        [box(0.03, 0.42, 0.17), '#f2b632', mat4(-0.035, 1.19, i * 0.62 + 0.1, -0.6)],
      );
    }
    return join(p);
  });
export const lamp = () =>
  memo('lamp', () => {
    const g = join([
      [cyl(0.06, 0.11, 8, 8), '#3b3f40', mat4(0, 4, 0)],
      [cyl(0.05, 0.05, 2.3, 6), '#3b3f40', mat4(-1.1, 8, 0, 0, 0, 1.45)],
      [box(0.7, 0.1, 0.28), '#2c2f30', mat4(-2.2, 8.16, 0)],
    ]);
    return g;
  });
export const lampHead = () =>
  memo('lampH', () => join([[box(0.6, 0.04, 0.22), '#fff', mat4(-2.2, 8.08, 0)]]));
export const pole = () =>
  memo('pole', () =>
    join([
      [cyl(0.1, 0.15, 9, 7), '#4b3a2b', mat4(0, 4.5, 0)],
      [box(2.4, 0.13, 0.13), '#4b3a2b', mat4(0, 8.2, 0)],
      [box(1.7, 0.11, 0.11), '#4b3a2b', mat4(0, 7.5, 0)],
      ...[-1.1, -0.5, 0.5, 1.1].map(x => [cyl(0.05, 0.07, 0.2, 6), '#8aa39b', mat4(x, 8.36, 0)]),
    ]),
  );
// Whitewashed house: gable roof, a painted band round the bottom, chimney, mismatched shutters. 1 x 1 x 1 plus roof.
export const house = (band = '#1b4c9c') =>
  memo('house' + band, () => {
    const roof = new THREE.CylinderGeometry(0.62, 0.62, 1.1, 3, 1);
    roof.rotateX(Math.PI / 2);
    roof.rotateZ(Math.PI / 2 + Math.PI / 6 + Math.PI / 2);
    roof.scale(1.04, 0.52, 1);
    const p = [
      [box(1, 1, 1), '#f1ece0', mat4(0, 0.5, 0)],
      [box(1.012, 0.17, 1.012), band, mat4(0, 0.085, 0)],
      [roof, '#b0603c', mat4(0, 1.13, 0)],
      [box(0.12, 0.42, 0.12), '#f1ece0', mat4(0.24, 1.34, -0.2)],
      [box(0.15, 0.05, 0.15), '#b0603c', mat4(0.24, 1.56, -0.2)],
      [box(0.02, 0.46, 0.17), '#6b4a30', mat4(0.505, 0.23, 0.08)],
    ];
    for (const [x, z, r, y] of [
      [0.5, 0.33, 0, 0.55],
      [0.5, -0.27, 0, 0.55],
      [-0.5, 0.2, 0, 0.55],
      [-0.5, -0.24, 0, 0.6],
      [0.12, 0.5, 1.57, 0.58],
      [-0.26, 0.5, 1.57, 0.5],
      [0.1, -0.5, 1.57, 0.55],
    ])
      p.push(
        [box(0.012, 0.25, 0.17), band, mat4(x, y, z, 0, r, 0)],
        [box(0.02, 0.2, 0.12), '#1c2731', mat4(x, y, z, 0, r, 0)],
      );
    return join(p);
  });
export const lighthouse = () =>
  memo('light', () =>
    join([
      [cyl(1.7, 2.6, 6, 28), '#ece5d6', mat4(0, 3, 0)],
      [cyl(1.45, 1.7, 3.4, 28), '#b03a26', mat4(0, 7.7, 0)],
      [cyl(1.2, 1.45, 4, 28), '#ece5d6', mat4(0, 11.4, 0)],
      [cyl(1.9, 1.7, 0.3, 28), '#2c2f30', mat4(0, 13.5, 0)],
      [cyl(0.9, 0.9, 1.7, 16), '#33464c', mat4(0, 14.5, 0)],
      [cyl(0.05, 1.2, 1.1, 20), '#8f2c1c', mat4(0, 15.9, 0)],
    ]),
  );
// Start arch: scaffold legs, a banner goes in the frame (see signs.js)
export const gantry = w => {
  const p = [];
  for (const s of [-1, 1]) {
    p.push(
      [box(0.3, 6.9, 0.3), '#c9cdcb', mat4(s * w, 3.4, 0)],
      [box(0.3, 6.9, 0.3), '#c9cdcb', mat4(s * w, 3.4, 1.1)],
      [box(1.1, 0.5, 1.9), '#8d918f', mat4(s * w, 0.25, 0.55)],
    );
    for (let i = 0; i < 5; i++)
      p.push([box(0.07, 0.07, 1.45), '#a8adab', mat4(s * w, 1.2 + i * 1.2, 0.55, 0.75 * (i % 2 ? 1 : -1))]);
  }
  p.push(
    [box(w * 2, 0.16, 0.16), '#c9cdcb', mat4(0, 6.85, 0.55)],
    [box(w * 2, 0.16, 0.16), '#c9cdcb', mat4(0, 5.2, 0.55)],
  );
  return join(p);
};
export const crane = () =>
  memo('crane', () => {
    const y = '#d08a1d',
      p = [],
      leg = (x, z) => p.push([box(1, 30, 1), y, mat4(x, 15, z)]);
    for (const x of [-9, 9]) for (const z of [-7, 7]) leg(x, z);
    for (const x of [-9, 9])
      p.push(
        [box(0.8, 0.8, 14), y, mat4(x, 9, 0)],
        [box(0.8, 0.8, 14), y, mat4(x, 29, 0)],
        [box(0.5, 22, 0.5), y, mat4(x, 19, 0, 0.62)],
      );
    for (const z of [-3, 3]) p.push([box(74, 1.3, 0.8), y, mat4(12, 31, z)]);
    for (let i = 0; i < 18; i++) p.push([box(0.3, 0.3, 6), y, mat4(-23 + i * 4.1, 31, 0)]);
    p.push(
      [box(0.7, 13, 0.7), y, mat4(-6, 37, 0)],
      [box(38, 0.35, 0.35), y, mat4(12, 37.5, 0, 0, 0, -0.32)],
      [box(4, 3, 4), '#d9d3c4', mat4(16, 28.6, 0)],
      [box(9, 4, 7), '#3b4346', mat4(-16, 33.5, 0)],
    );
    for (const [x, z] of [
      [-9, -7],
      [-9, 7],
      [9, -7],
      [9, 7],
    ])
      p.push([box(4, 1.4, 1.4), '#2b2e2f', mat4(x, 0.8, z)]);
    return join(p);
  });
export const shed = (len, w = 14, h = 8) => {
  const p = [],
    n = Math.round(len / 8);
  for (let i = 0; i <= n; i++) {
    const z = -len / 2 + (i * len) / n;
    for (const s of [-1, 1])
      p.push(
        [box(0.4, h, 0.4), '#4c5355', mat4((s * w) / 2, h / 2, z)],
        [box(w / 2 + 0.3, 0.4, 0.4), '#4c5355', mat4((s * w) / 4, h + 0.8, z, 0, 0, -s * 0.23)],
      );
  }
  for (const s of [-1, 1]) {
    p.push(
      [box(w / 2 + 0.9, 0.14, len + 1), '#6d3b2a', mat4((s * w) / 4, h + 1.15, 0, 0, 0, -s * 0.23)],
      [box(0.16, h * 0.62, len), '#77796f', mat4(s * (w / 2 + 0.25), h * 0.66, 0)],
    );
  }
  return join(p);
};
export const boat = () =>
  memo('boat', () => {
    const s = new THREE.Shape();
    s.moveTo(-1.5, -5);
    s.lineTo(1.5, -5);
    s.quadraticCurveTo(1.9, 2, 0, 6.5);
    s.quadraticCurveTo(-1.9, 2, -1.5, -5);
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 1.5,
      bevelEnabled: true,
      bevelSize: 0.15,
      bevelThickness: 0.15,
      curveSegments: 10,
    });
    g.rotateX(Math.PI / 2);
    g.translate(0, 1.3, 0);
    return join([
      [g, '#e8e2d2'],
      [box(2.1, 1.6, 2.6), '#d6cdb8', mat4(0, 2.1, -1.4)],
      [box(2.2, 0.5, 2.2), '#22303a', mat4(0, 2.4, -1.2)],
      [cyl(0.05, 0.07, 6, 6), '#8c8576', mat4(0, 4.3, 0.5)],
      [box(3.2, 0.16, 11), '#b0412b', mat4(0, 0.95, 0, 0, 0, 0, 0.98, 1, 0.9)],
    ]);
  });
export const log = () =>
  memo('log', () => {
    const g = cyl(0.5, 0.5, 1, 14);
    g.rotateX(Math.PI / 2);
    return join(
      [[g, null, null]].map(([q]) => {
        tint(q, '#6a4c33', (c, x, y, z) => {
          if (Math.abs(z) > 0.49 && Math.hypot(x, y) < 0.47) c.set('#b98f5e');
          else c.multiplyScalar(0.7 + 0.6 * vnoise(Math.atan2(y, x) * 5, z * 3));
        });
        return [q, null];
      }),
    );
  });
export const billboard = () =>
  memo('bill', () =>
    join([
      [box(0.24, 6, 0.24), '#5d5a52', mat4(-2.9, 3, -0.2)],
      [box(0.24, 6, 0.24), '#5d5a52', mat4(2.9, 3, -0.2)],
      [box(0.16, 5.2, 0.16), '#5d5a52', mat4(-2.9, 3, -1.3, 0.42)],
      [box(0.16, 5.2, 0.16), '#5d5a52', mat4(2.9, 3, -1.3, 0.42)],
      [box(9.2, 3.76, 0.14), '#8a867a', mat4(0, 6.3, -0.09)],
      [box(8.4, 0.08, 0.9), '#6d6a60', mat4(0, 4.35, 0.35)],
    ]),
  );

export const slab = (w, d) =>
  join([[new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), '#8f897d', mat4(0, 0, 0)]]);
// Portuguese road marker: white stone, rounded yellow head
export const kmStone = () =>
  memo('km', () => {
    const cap = new THREE.CylinderGeometry(0.24, 0.24, 0.2, 18, 1, false, 0, Math.PI);
    cap.rotateX(Math.PI / 2);
    cap.rotateZ(Math.PI / 2);
    return join([
      [box(0.48, 0.52, 0.2), '#ece9de', mat4(0, 0.26, 0)],
      [cap, '#e8ab1c', mat4(0, 0.52, 0)],
      [box(0.6, 0.1, 0.32), '#a7a296', mat4(0, 0.02, 0)],
    ]);
  });

// People at the side of the road. Four outfits, three ways of standing.
const SKIN = ['#c98f68', '#a9744f', '#dba982', '#7d5438'];
const HAIR = ['#2a1d14', '#4a3222', '#171412', '#8a6a3c'];
export const person = i =>
  memo('person' + i, () => {
    const shirt = ['#c2402a', '#1b4c9c', '#f0efe8', '#e0a11b', '#3f7a4c', '#2a3140'][i % 6],
      legs = ['#28334a', '#4a4338', '#20242b'][i % 3],
      skin = SKIN[i % 4],
      pose = i % 3;
    const p = [
      [cyl(0.075, 0.06, 0.8, 6), legs, mat4(0.1, 0.42, 0, 0, 0, 0.05)],
      [cyl(0.075, 0.06, 0.8, 6), legs, mat4(-0.1, 0.42, 0.03, 0, 0, -0.05)],
      [box(0.12, 0.07, 0.24), '#e9e6dc', mat4(0.12, 0.04, 0.05)],
      [box(0.12, 0.07, 0.24), '#e9e6dc', mat4(-0.12, 0.04, 0.08)],
      [cyl(0.2, 0.15, 0.6, 8), shirt, mat4(0, 1.1, 0, 0.04, 0, 0, 1, 1, 0.72)],
      [cyl(0.055, 0.065, 0.12, 6), skin, mat4(0, 1.44, 0)],
      [new THREE.SphereGeometry(0.115, 9, 7), skin, mat4(0, 1.58, 0.01, 0, 0, 0, 0.92, 1.12, 1)],
      [
        new THREE.SphereGeometry(0.122, 9, 5, 0, 6.3, 0, 1.6),
        HAIR[(i * 3) % 4],
        mat4(0, 1.61, -0.012, -0.25),
      ],
    ];
    const arm = (sd, rz, rx, y = 1.12) => {
      p.push([cyl(0.045, 0.04, 0.34, 5), shirt, mat4(sd * 0.24, y + 0.1, 0, rx, 0, rz)]);
      const c = Math.cos(rz),
        s = Math.sin(rz);
      p.push([
        cyl(0.036, 0.032, 0.32, 5),
        skin,
        mat4(sd * 0.24 + s * 0.3, y + 0.1 - c * 0.3, 0.02, rx, 0, rz),
      ]);
    };
    if (pose === 0) {
      arm(1, 2.7, 0, 1.38);
      arm(-1, -2.6, 0, 1.38);
    } else if (pose === 1) {
      arm(1, 0.12, 0);
      arm(-1, -2.8, 0, 1.38);
    } else {
      arm(1, 0.35, 0);
      arm(-1, -0.35, 0);
    }
    if (i % 4 === 1)
      p.push(
        [cyl(0.13, 0.13, 0.05, 10), '#f0efe8', mat4(0, 1.69, 0.02)],
        [box(0.16, 0.02, 0.14), '#f0efe8', mat4(0, 1.67, 0.15)],
      );
    return join(p);
  });
