// Shape tools for the vehicles. Everything is a "soup": an array of triangles, each three
// vertices [x,y,z,nx,ny,nz]. Bodies are lofted, then really cut: windows, lamps, grilles,
// arches and panel gaps are clipped out of the skin instead of being stuck on top.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const { min, max, abs, PI, sin, cos, pow, hypot, sqrt, round, floor, ceil } = Math;
export const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
export const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const lerp = (a, b, t) => a + (b - a) * t;

// ---------- surface styles: colour, roughness, metalness ----------
const C = new THREE.Color();
export const st = (hex, rough = 0.6, metal = 0, a = 1) => {
  C.set(hex);
  return { c: [C.r, C.g, C.b], rough, metal, a };
};
export const S = {
  black: st('#17181a', 0.62),
  gloss: st('#0b0c0e', 0.16),
  dark: st('#0a0a0b', 0.85),
  gap: st('#020203', 0.95),
  rubber: st('#141414', 0.9),
  grey: st('#3a3c40', 0.55),
  cabin: st('#1a1b1f', 0.8),
  seat: st('#26272c', 0.75),
  chrome: st('#dfe3e8', 0.12, 1),
  steel: st('#8b8f95', 0.32, 1),
  alu: st('#b9bdc2', 0.38, 1),
  gun: st('#3c3f45', 0.35, 0.9),
  exhaust: st('#6f6a66', 0.3, 1),
  red: st('#a30f12', 0.35),
  redLens: st('#5a0508', 0.12),
  amber: st('#d06a08', 0.18),
  plate: st('#d8d8d2', 0.45),
  plateBlue: st('#1b4c9c', 0.45),
  white: st('#e6e6e2', 0.4),
  housing: st('#4a4d52', 0.22, 0.9),
  carbon: st('#0e0f11', 0.3),
};
export const GLASS = st('#0a1114', 0.04, 0, 0.5),
  LENS = st('#dfe8ee', 0.03, 0, 0.16),
  PRIV = st('#05080a', 0.05, 0, 0.72);
export const ALL = () => true;
export const HEAD = st('#fff1d8'),
  TAIL = st('#ff0602');

// ---------- curves ----------
// monotone cubic through [[z, v], ...]; a number is a constant
export function curve(k) {
  if (typeof k === 'number') return () => k;
  if (typeof k === 'function') return k;
  const n = k.length,
    z = k.map(p => p[0]),
    v = k.map(p => p[1]),
    d = [],
    m = [];
  if (n < 2) return () => v[0];
  for (let i = 0; i < n - 1; i++) d[i] = (v[i + 1] - v[i]) / (z[i + 1] - z[i]);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]);
  return x => {
    if (x <= z[0]) return v[0];
    if (x >= z[n - 1]) return v[n - 1];
    let i = 0;
    while (x > z[i + 1]) i++;
    const h = z[i + 1] - z[i],
      t = (x - z[i]) / h,
      t2 = t * t,
      t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * v[i] +
      (t3 - 2 * t2 + t) * h * m[i] +
      (3 * t2 - 2 * t3) * v[i + 1] +
      (t3 - t2) * h * m[i + 1]
    );
  };
}
const TAPS = [
  [-1.6, 0.11],
  [-0.8, 0.23],
  [0, 0.32],
  [0.8, 0.23],
  [1.6, 0.11],
];
const blur = (f, s) => (s ? z => TAPS.reduce((a, [o, w]) => a + f(z + o * s) * w, 0) : f);

// ---------- polygons ----------
let LOD = 0; // detail of the vehicle being built; set by Kit
export const rr = (pts, r, n = [4, 1, 0][LOD]) => {
  // round the corners
  if (!n) return pts.map(p => [p[0], p[1]]);
  const out = [],
    N = pts.length;
  pts.forEach((p, i) => {
    const a = pts[(i + N - 1) % N],
      b = pts[(i + 1) % N],
      R = p[2] ?? r;
    const la = hypot(a[0] - p[0], a[1] - p[1]),
      lb = hypot(b[0] - p[0], b[1] - p[1]);
    const ta = min(R / la, 0.48),
      tb = min(R / lb, 0.48);
    for (let j = 0; j <= n; j++) {
      const t = j / n,
        u = 1 - t;
      out.push(
        [0, 1].map(q => u * u * lerp(p[q], a[q], ta) + 2 * u * t * p[q] + t * t * lerp(p[q], b[q], tb)),
      );
    }
  });
  return out;
};
export const circle = (u, v, r, n = 24, a0 = 0) =>
  Array.from({ length: n }, (_, i) => [
    u + r * cos(a0 + (i / n) * 2 * PI),
    v + r * sin(a0 + (i / n) * 2 * PI),
  ]);
const area = p =>
  p.reduce((s, a, i) => {
    const b = p[(i + 1) % p.length];
    return s + a[0] * b[1] - b[0] * a[1];
  }, 0) / 2;
const ccw = p => (area(p) < 0 ? p.slice().reverse() : p);
export const grow = (pts, d) => {
  const p = ccw(pts).filter((a, i, l) => {
      const b = l[(i + 1) % l.length];
      return hypot(a[0] - b[0], a[1] - b[1]) > 1e-5;
    }),
    N = p.length;
  return p.map((b, i) => {
    const a = p[(i + N - 1) % N],
      c = p[(i + 1) % N];
    const l1 = hypot(b[0] - a[0], b[1] - a[1]),
      l2 = hypot(c[0] - b[0], c[1] - b[1]);
    const n1 = [(b[1] - a[1]) / l1, -(b[0] - a[0]) / l1],
      n2 = [(c[1] - b[1]) / l2, -(c[0] - b[0]) / l2];
    const k = d / max(0.35, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [b[0] + (n1[0] + n2[0]) * k, b[1] + (n1[1] + n2[1]) * k];
  });
};
const AX = { x: [2, 1, 0, 1], y: [0, 2, 1, 1], z: [0, 1, 2, 1], '-z': [0, 1, 2, -1], '-y': [0, 2, 1, -1] };
const facing = ax => {
  const [, , w, s] = AX[ax];
  return t => (t[0][3 + w] + t[1][3 + w] + t[2][3 + w]) * s > 0.06;
};

function planesOf(ax, poly) {
  const [iu, iv] = AX[ax];
  return poly
    .map((a, i) => {
      const b = poly[(i + 1) % poly.length],
        l = hypot(b[0] - a[0], b[1] - a[1]),
        n = [0, 0, 0];
      if (l < 1e-6) return null;
      n[iu] = (b[1] - a[1]) / l;
      n[iv] = -(b[0] - a[0]) / l;
      return [n[0], n[1], n[2], n[iu] * a[0] + n[iv] * a[1]];
    })
    .filter(Boolean);
}
const isConvex = p =>
  p.every((a, i) => {
    const b = p[(i + 1) % p.length],
      c = p[(i + 2) % p.length];
    return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > -1e-7;
  });
const mixV = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// cut a soup with a convex set of planes (inside: n.p <= d). returns [inside, outside]
export function splitPlanes(tris, planes, ok) {
  const inn = [],
    out = [];
  for (const t of tris) {
    if (ok && !ok(t)) {
      out.push(t);
      continue;
    }
    let cur = t;
    const rej = [];
    for (const P of planes) {
      const d = cur.map(v => {
        const q = v[0] * P[0] + v[1] * P[1] + v[2] * P[2] - P[3];
        return abs(q) < 1e-6 ? 0 : q;
      });
      if (d.every(q => q <= 0)) continue;
      if (d.every(q => q >= 0)) {
        cur = null;
        break;
      }
      const a = [],
        b = [];
      for (let i = 0; i < cur.length; i++) {
        const j = (i + 1) % cur.length;
        if (d[i] <= 0) a.push(cur[i]);
        if (d[i] >= 0) b.push(cur[i]);
        if (d[i] * d[j] < 0) {
          const v =
            d[i] < 0
              ? mixV(cur[i], cur[j], d[i] / (d[i] - d[j]))
              : mixV(cur[j], cur[i], d[j] / (d[j] - d[i]));
          a.push(v);
          b.push(v);
        }
      }
      rej.push(b);
      cur = a;
    }
    if (!cur) {
      out.push(t);
      continue;
    }
    for (let i = 2; i < cur.length; i++) inn.push([cur[0], cur[i - 1], cur[i]]);
    for (const r of rej) for (let i = 2; i < r.length; i++) out.push([r[0], r[i - 1], r[i]]);
  }
  return [inn, out];
}
export function splitPoly(tris, ax, poly, ok = facing(ax), extra = []) {
  poly = ccw(poly);
  if (isConvex(poly)) return splitPlanes(tris, planesOf(ax, poly).concat(extra), ok);
  // concave: triangulate, then glue the triangles back into as few convex pieces as possible
  const ps = THREE.ShapeUtils.triangulateShape(
    poly.map(p => new THREE.Vector2(...p)),
    [],
  ).map(f => (area(f.map(i => poly[i])) < 0 ? f.slice().reverse() : f));
  for (let again = true; again;) {
    again = false;
    for (let a = 0; a < ps.length && !again; a++)
      for (let b = a + 1; b < ps.length && !again; b++)
        for (let i = 0; i < ps[a].length && !again; i++) {
          const A = ps[a],
            B = ps[b],
            p = A[i],
            q = A[(i + 1) % A.length],
            j = B.indexOf(q);
          if (j < 0 || B[(j + 1) % B.length] !== p) continue;
          const m = [];
          for (let n = 1; n <= A.length; n++) m.push(A[(i + n) % A.length]);
          for (let n = 2; n < B.length; n++) m.push(B[(j + n) % B.length]);
          if (isConvex(m.map(n => poly[n]))) {
            ps[a] = m;
            ps.splice(b, 1);
            again = true;
          }
        }
  }
  let inn = [],
    out = tris;
  for (const f of ps) {
    const r = splitPlanes(
      out,
      planesOf(
        ax,
        f.map(i => poly[i]),
      ).concat(extra),
      ok,
    );
    inn = inn.concat(r[0]);
    out = r[1];
  }
  return [inn, out];
}

// ---------- soup helpers ----------
export function remap(tris, fn, flip) {
  const m = new Map(),
    g = v => {
      let r = m.get(v);
      if (!r) m.set(v, (r = fn(v)));
      return r;
    };
  return tris.map(t => (flip ? [g(t[2]), g(t[1]), g(t[0])] : [g(t[0]), g(t[1]), g(t[2])]));
}
export const push = (tris, d) =>
  remap(tris, v => [v[0] + v[3] * d, v[1] + v[4] * d, v[2] + v[5] * d, v[3], v[4], v[5]]);
export const move = (tris, x = 0, y = 0, z = 0) =>
  remap(tris, v => [v[0] + x, v[1] + y, v[2] + z, v[3], v[4], v[5]]);
const flat = (a, b, c) => {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]],
    l = hypot(...n) || 1;
  return [n[0] / l, n[1] / l, n[2] / l];
};
// skirts joining the open edge of `a` to its moved copy `b`
export function walls(a, b) {
  const key = v => round(v[0] * 5e3) + ',' + round(v[1] * 5e3) + ',' + round(v[2] * 5e3),
    E = new Map();
  a.forEach((t, i) => {
    for (let j = 0; j < 3; j++) {
      const p = key(t[j]),
        q = key(t[(j + 1) % 3]);
      if (p === q) continue;
      if (E.has(q + '|' + p)) E.delete(q + '|' + p);
      else E.set(p + '|' + q, [i, j]);
    }
  });
  const out = [];
  for (const [i, j] of E.values()) {
    const p = a[i][j],
      q = a[i][(j + 1) % 3],
      p2 = b[i][j],
      q2 = b[i][(j + 1) % 3];
    if (abs(p[0]) < 1e-4 && abs(q[0]) < 1e-4) continue;
    const n = flat(p, q, q2),
      w = v => [v[0], v[1], v[2], ...n],
      P = w(p),
      Q = w(q),
      Q2 = w(q2),
      P2 = w(p2);
    out.push([P, Q, Q2], [P, Q2, P2]);
  }
  return out;
}
// smooth grid of points; `out(p)` gives a rough outward direction so the winding can never be wrong
export function grid(P, { closed = false, out } = {}) {
  const R = P.length,
    N = P[0].length,
    V = P.map(r => r.map(p => [p[0], p[1], p[2], 0, 0, 0])),
    T = [];
  for (let i = 0; i < R - 1; i++)
    for (let j = 0; j < (closed ? N : N - 1); j++) {
      const a = V[i][j],
        b = V[i][(j + 1) % N],
        c = V[i + 1][(j + 1) % N],
        d = V[i + 1][j];
      T.push([a, b, c], [a, c, d]);
    }
  let sum = 0;
  const keep = [];
  for (const t of T) {
    const [a, b, c] = t,
      u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    if (hypot(...n) < 1e-10) continue;
    keep.push(t);
    for (const v of t) {
      v[3] += n[0];
      v[4] += n[1];
      v[5] += n[2];
    }
    if (out) {
      const o = out(a);
      sum += n[0] * o[0] + n[1] * o[1] + n[2] * o[2];
    }
  }
  const s = sum < 0 ? -1 : 1;
  for (const r of V)
    for (const v of r) {
      const l = (hypot(v[3], v[4], v[5]) || 1) * s;
      v[3] /= l;
      v[4] /= l;
      v[5] /= l;
    }
  // points that share a place share a normal (closed poles)
  return s < 0 ? keep.map(t => [t[2], t[1], t[0]]) : keep;
}
const M = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  EU = new THREE.Euler(),
  P3 = new THREE.Vector3(),
  ONE = new THREE.Vector3(1, 1, 1);
export function geo(g, pos = [0, 0, 0], rot = [0, 0, 0], scale) {
  g.applyMatrix4(
    M.compose(P3.set(...pos), Q.setFromEuler(EU.set(...rot)), scale ? new THREE.Vector3(...scale) : ONE),
  );
  const p = g.attributes.position.array,
    n = g.attributes.normal.array,
    ix = g.index?.array,
    vs = [];
  for (let i = 0; i < p.length; i += 3) vs.push([p[i], p[i + 1], p[i + 2], n[i], n[i + 1], n[i + 2]]);
  const T = [],
    c = ix ? ix.length : vs.length;
  for (let i = 0; i < c; i += 3)
    T.push(ix ? [vs[ix[i]], vs[ix[i + 1]], vs[ix[i + 2]]] : [vs[i], vs[i + 1], vs[i + 2]]);
  return T;
}
export const turn = (tris, rot, pos = [0, 0, 0]) => {
  Q.setFromEuler(EU.set(...rot));
  const q = Q.clone(),
    v3 = new THREE.Vector3();
  return remap(tris, v => {
    const a = v3.set(v[0], v[1], v[2]).applyQuaternion(q).toArray(),
      b = v3.set(v[3], v[4], v[5]).applyQuaternion(q).toArray();
    return [a[0] + pos[0], a[1] + pos[1], a[2] + pos[2], ...b];
  });
};
// revolve [[x, r], ...] round the x axis. inward: the visible side faces the axle
export const revolve = (prof, seg, { inward = false, mod } = {}) => {
  const P = prof.map(([x, r], i) =>
    Array.from({ length: seg }, (_, j) => {
      const a = (j / seg) * 2 * PI,
        q = mod ? mod(r, j, i) : r;
      return [x, q * cos(a), q * sin(a)];
    }),
  );
  const T = grid(P, { closed: true }),
    cr = prof.reduce((s, p, i) => (i ? s + (p[0] - prof[i - 1][0]) : 0), 0);
  // orientation from the profile direction: walking +x with the surface facing out
  let s = 0;
  for (const t of T) for (const v of t) s += v[1] * v[4] + v[2] * v[5];
  if (abs(s) / (T.length * 3) < 1e-3 && !inward) s = cr;
  return s < 0 !== inward ? remap(T, v => [v[0], v[1], v[2], -v[3], -v[4], -v[5]], true) : T;
};
// a flat ring or disc on the axle, facing +x (or -x)
export const ring = (x, r0, r1, seg, dir = 1) => {
  const T = [];
  for (let j = 0; j < seg; j++) {
    const a = (j / seg) * 2 * PI,
      b = ((j + 1) / seg) * 2 * PI,
      v = (r, t) => [x, r * cos(t), r * sin(t), dir, 0, 0];
    const q = [v(r0, a), v(r1, a), v(r1, b), v(r0, b)];
    if (dir < 0) q.reverse();
    T.push([q[0], q[1], q[2]], [q[0], q[2], q[3]]);
  }
  return T.filter(
    t =>
      hypot(t[0][1] - t[1][1], t[0][2] - t[1][2]) + hypot(t[2][1] - t[1][1], t[2][2] - t[1][2]) > 1e-6 &&
      !(r0 === 0 && t[0][1] === t[2][1] && t[0][2] === t[2][2]),
  );
};

// normals from central differences along the grid: calmer reflections than averaging long thin triangles
function fairNormals(tris, G) {
  const at = new Map(),
    R = G.length,
    N = G[0].length,
    key = p => p[0] + ',' + p[1] + ',' + p[2];
  const d = (a, b, c) => {
    const u = [0, 1, 2].map(i => b[i] - a[i]),
      v = [0, 1, 2].map(i => c[i] - b[i]),
      l = hypot(...u),
      m = hypot(...v);
    return l < 1e-7
      ? v.map(q => q / (m || 1))
      : m < 1e-7
        ? u.map(q => q / l)
        : u.map((q, i) => ((q / l) * m + (v[i] / m) * l) / (l + m));
  };
  G.forEach((r, i) => r.forEach((p, j) => at.set(key(p), [i, j])));
  const seen = new Set();
  for (const t of tris)
    for (const v of t) {
      if (seen.has(v)) continue;
      seen.add(v);
      const [i, j] = at.get(key(v)),
        p = G[i][j];
      const a = d(G[max(0, i - 1)][j], p, G[min(R - 1, i + 1)][j]),
        b = d(G[i][max(0, j - 1)], p, G[i][min(N - 1, j + 1)]);
      const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
        l = hypot(...n);
      if (l < 0.05) continue;
      const s = n[0] * v[3] + n[1] * v[4] + n[2] * v[5] < 0 ? -1 / l : 1 / l;
      v[3] = n[0] * s;
      v[4] = n[1] * s;
      v[5] = n[2] * s;
    }
}

// ---------- a lofted skin that can be cut ----------
export class Skin {
  constructor(k, spec) {
    this.k = k;
    this.z0 = spec.z0;
    this.z1 = spec.z1;
    this.arches = spec.arches || [];
    const { z0, z1, nose, tail, s = 0.035, warp } = spec,
      lod = k.lod;
    const rows = spec.rows.map(r => ({
      x: blur(curve(r.x ?? 0), r.s ?? s),
      y: blur(curve(r.y), r.s ?? s),
      r: r.r ?? 0.5,
      n: r.n ?? 3,
    }));
    const pf = (t, p) => (t <= 0 ? 1 : t >= 1 ? 0 : pow(1 - pow(t, p), 1 / p));
    const ctrl = z => {
      let fx = 1,
        ft = 1,
        fb = 1,
        yn = 0;
      for (const [e, d] of [
        [nose, z1 - z],
        [tail, z - z0],
      ])
        if (e) {
          const g = ([l, p]) => pf(1 - max(0, d) / l, p);
          if (d < max(e.plan[0], e.top[0], e.bot[0])) {
            fx = g(e.plan);
            ft = g(e.top);
            fb = g(e.bot);
            yn = e.y;
          }
        }
      return rows.map(r => {
        const x = r.x(z) * fx,
          y = r.y(z);
        return [x, y > yn ? yn + (y - yn) * ft : yn - (yn - y) * fb];
      });
    };
    // stations: spaced by how much the shape changes
    const fine = [],
      F = 260,
      L = z1 - z0,
      el = 0.16;
    for (let i = 1; i <= 60; i++) fine.push(z0 + el * pow(i / 60, 3));
    for (let i = 1; i < F; i++) fine.push(z0 + el + ((L - 2 * el) * i) / F);
    for (let i = 60; i >= 1; i--) fine.push(z1 - el * pow(i / 60, 3));
    fine.unshift(z0);
    fine.push(z1);
    const cs = fine.map(ctrl),
      W = [0];
    let len = 0,
      turnSum = 0;
    const a = [],
      b = [];
    for (let i = 1; i < fine.length; i++) {
      let l = 0,
        tn = 0;
      for (let j = 0; j < rows.length; j++) {
        const u = [cs[i][j][0] - cs[i - 1][j][0], cs[i][j][1] - cs[i - 1][j][1], fine[i] - fine[i - 1]],
          lu = hypot(...u);
        l += lu;
        if (i > 1) {
          const w = [
              cs[i - 1][j][0] - cs[i - 2][j][0],
              cs[i - 1][j][1] - cs[i - 2][j][1],
              fine[i - 1] - fine[i - 2],
            ],
            lw = hypot(...w);
          if (lu > 1e-9 && lw > 1e-9)
            tn += min(0.5, sqrt(max(0, 1 - (u[0] * w[0] + u[1] * w[1] + u[2] * w[2]) / lu / lw)));
        }
      }
      a.push(l);
      b.push(tn);
      len += l;
      turnSum += tn;
    }
    a.forEach((l, i) => W.push(W[i] + l / len + ((spec.bend ?? 0.7) * b[i]) / turnSum));
    const nS = round((spec.stations || [92, 34, 17])[lod] * [0.74, 0.62, 0.56][lod]),
      zs = [];
    for (let i = 0, j = 0; i <= nS; i++) {
      const w = (W[W.length - 1] * i) / nS;
      while (j < W.length - 2 && W[j + 1] < w) j++;
      zs.push(lerp(fine[j], fine[j + 1], clamp((w - W[j]) / (W[j + 1] - W[j] || 1))));
    }
    // sections: quadratic corners joined by straights
    const m = rows.length;
    const cnt = rows.map(r => (lod === 0 ? r.n : lod === 1 ? 1 : 0));
    this.section = z => {
      const c = ctrl(z),
        out = [[...c[0], z]];
      for (let j = 1; j < m - 1; j++) {
        const q = rows[j].r,
          A = c[j - 1],
          B = c[j],
          D = c[j + 1],
          n = cnt[j],
          join = j > 1 && rows[j - 1].r + q > 0.98;
        if (!n) {
          out.push([
            B[0] * (1 - q / 2) + ((A[0] + D[0]) * q) / 4,
            B[1] * (1 - q / 2) + ((A[1] + D[1]) * q) / 4,
            z,
          ]);
          continue;
        }
        for (let i = join ? 1 : 0; i <= n; i++) {
          const t = i / n,
            u = 1 - t;
          out.push(
            [0, 1]
              .map(w => u * u * lerp(B[w], A[w], q) + 2 * u * t * B[w] + t * t * lerp(B[w], D[w], q))
              .concat(z),
          );
        }
      }
      out.push([...c[m - 1], z]);
      for (const p of out) {
        for (const h of this.arches)
          if (h.flare) {
            const d = hypot(p[2] - h.z, p[1] - h.y),
              wide = h.fall ?? 0.2,
              x0 = h.x ?? 0.6;
            const g = d < h.R ? 1 : Math.exp(-pow((d - h.R) / wide, 2));
            p[0] += h.flare * g * smooth(x0 - 0.2, x0, p[0]);
          }
        if (warp) warp(p);
      }
      return out;
    };
    const G = zs.map(this.section);
    this.tris = grid(G, { out: p => [p[0], p[1] - (spec.mid ?? 0.6), 0] });
    fairNormals(this.tris, G);
    for (const t of this.tris)
      for (const v of t)
        if (v[0] < 1e-5) {
          v[0] = 0;
          const l = hypot(v[4], v[5]) || 1;
          v[3] = 0;
          v[4] /= l;
          v[5] /= l;
        }
    this.base = this.tris;
    this.bins = {};
  }
  // outermost point of the uncut skin along an axis
  at(ax, u, v) {
    const [iu, iv, w, s] = AX[ax],
      cell = 0.07;
    let B = this.bins[ax];
    if (!B) {
      B = this.bins[ax] = new Map();
      const ok = facing(ax);
      for (const t of this.base)
        if (ok(t)) {
          const us = t.map(p => p[iu]),
            vs = t.map(p => p[iv]);
          for (let i = floor(min(...us) / cell); i <= floor(max(...us) / cell); i++)
            for (let j = floor(min(...vs) / cell); j <= floor(max(...vs) / cell); j++) {
              const q = i * 4096 + j;
              (B.get(q) || B.set(q, []).get(q)).push(t);
            }
        }
    }
    let best = null;
    for (const [a, b, c] of B.get(floor(u / cell) * 4096 + floor(v / cell)) || []) {
      const D = (b[iv] - c[iv]) * (a[iu] - c[iu]) + (c[iu] - b[iu]) * (a[iv] - c[iv]);
      if (abs(D) < 1e-12) continue;
      const l1 = ((b[iv] - c[iv]) * (u - c[iu]) + (c[iu] - b[iu]) * (v - c[iv])) / D,
        l2 = ((c[iv] - a[iv]) * (u - c[iu]) + (a[iu] - c[iu]) * (v - c[iv])) / D,
        l3 = 1 - l1 - l2;
      if (l1 < -1e-3 || l2 < -1e-3 || l3 < -1e-3) continue;
      const p = a.map((q, i) => q * l1 + b[i] * l2 + c[i] * l3);
      if (!best || p[w] * s > best[w] * s) best = p;
    }
    if (best) {
      const l = hypot(best[3], best[4], best[5]);
      best[3] /= l;
      best[4] /= l;
      best[5] /= l;
    }
    return best;
  }
  // front and rear cuts only reach `lim` (a z) deep, so they never nick the flanks
  cut(ax, poly, ok) {
    let extra;
    const f = ax === 'z',
      r = ax === '-z';
    if ((f || r) && typeof ok !== 'function') {
      const lim = ok ?? (f ? this.z1 - 0.9 : this.z0 + 0.8);
      extra = [f ? [0, 0, -1, -lim] : [0, 0, 1, lim]];
      if (ok !== undefined) {
        const w = f ? 1 : -1;
        ok = t => (t[0][5] + t[1][5] + t[2][5]) * w > -0.02;
      }
    }
    const [i, o] = splitPoly(this.tris, ax, poly, ok, extra);
    this.tris = o;
    return i;
  }
  cutBelow(plane, ok) {
    const [i, o] = splitPlanes(this.tris, [plane], ok);
    this.tris = o;
    return i;
  }
  // glass with a dark seal round it
  window(ax, poly, { seal = 0.014, glass = GLASS, sealStyle = S.black, d = 0.004, ok } = {}) {
    const k = this.k;
    if (k.lod) {
      k.add('glass', push(this.cut(ax, poly, ok), -0.006), glass);
      return;
    }
    const all = push(this.cut(ax, grow(poly, seal), ok), -d),
      [g, r] = splitPoly(all, ax, poly);
    k.add('solid', r, sealStyle);
    k.add('glass', push(g, -d), glass);
  }
  // sink an area by d along the axis (or along the normal). returns the original faces and the floor
  recess(ax, poly, d, floorStyle = S.dark, wallStyle = floorStyle, opt = {}) {
    const face = this.cut(ax, poly, opt.ok),
      [, , w, s] = AX[ax],
      v = [0, 0, 0];
    v[w] = -s * d;
    const fl = opt.normal ? push(face, -d) : move(face, ...v);
    if (floorStyle) this.k.add('solid', fl, floorStyle);
    if (this.k.lod < 2 && wallStyle) this.k.add('solid', walls(face, fl), wallStyle);
    return { face, floor: fl };
  }
  // recolour an area without moving it
  tint(ax, poly, style, bucket = 'solid', ok) {
    this.k.add(bucket, this.cut(ax, poly, ok), style);
  }
  // raised trim that follows the skin
  patch(ax, poly, h, style, bucket = 'solid') {
    const [i] = splitPoly(this.base, ax, poly),
      t = push(i, h);
    this.k.add(bucket, t, style);
    if (this.k.lod === 0 && h > 0.001) this.k.add(bucket, walls(i, t), style);
    return t;
  }
  // panel gap along a polyline
  gap(ax, pts, w = 0.007, lods = 0) {
    if (this.k.lod > lods) return;
    const h = w / 2,
      n = pts.length,
      off = pts.map((p, i) => {
        const a = pts[max(0, i - 1)],
          b = pts[min(n - 1, i + 1)],
          l1 = hypot(b[0] - a[0], b[1] - a[1]);
        let nx = -(b[1] - a[1]) / l1,
          ny = (b[0] - a[0]) / l1;
        if (i && i < n - 1) {
          const l = hypot(p[0] - a[0], p[1] - a[1]),
            c = max(0.4, (-(p[1] - a[1]) * nx + (p[0] - a[0]) * ny) / l);
          nx /= c;
          ny /= c;
        }
        return [nx * h, ny * h];
      });
    for (let i = 0; i < n - 1; i++) {
      const a = pts[i],
        b = pts[i + 1],
        q = [
          [a[0] - off[i][0], a[1] - off[i][1]],
          [b[0] - off[i + 1][0], b[1] - off[i + 1][1]],
          [b[0] + off[i + 1][0], b[1] + off[i + 1][1]],
          [a[0] + off[i][0], a[1] + off[i][1]],
        ];
      this.k.add('solid', push(this.cut(ax, q), -0.004), S.gap);
    }
  }
  // bead that follows the skin
  bead(ax, pts, r, style, { off = 0, bucket = 'solid', seg = 6, sub = 2, closed = false } = {}) {
    const P = [],
      n = pts.length;
    for (let i = 0; i < (closed ? n : n - 1); i++)
      for (let j = 0; j < sub; j++) {
        const b = pts[(i + 1) % n];
        P.push([lerp(pts[i][0], b[0], j / sub), lerp(pts[i][1], b[1], j / sub)]);
      }
    if (!closed) P.push(pts[n - 1]);
    const q = P.map(p => this.at(ax, ...p))
      .filter(Boolean)
      .map(p => [p[0] + p[3] * off, p[1] + p[4] * off, p[2] + p[5] * off]);
    if (q.length > 2) this.k.add(bucket, tube(q, r, { seg, closed, raw: true }), style);
  }
  // wheel arch: opening, dark well, rolled lip or bolted-on flare
  arch(h) {
    const { k } = this,
      { z, y, R, xin = 0.45, lip = 0.012, lipBucket = 'paint', lipStyle = S.black, plastic } = h,
      n = [36, 14, 7][k.lod];
    const a0 = -0.42,
      poly = [];
    for (let i = 0; i <= n; i++) {
      const a = lerp(a0, PI - a0, i / n);
      poly.push([z + R * cos(a), y + R * sin(a)]);
    }
    poly.push([z - R * cos(a0), -1], [z + R * cos(a0), -1]);
    const pl = planesOf('x', ccw(poly));
    pl.push([-1, 0, 0, -xin]);
    this.tris = splitPlanes(this.tris, pl, t => max(t[0][0], t[1][0], t[2][0]) > xin)[1];
    // well
    const ang = Array.from({ length: n + 1 }, (_, i) => lerp(a0, PI - a0, i / n)),
      edge = ang.map(a => this.at('x', z + (R + 0.004) * cos(a), y + (R + 0.004) * sin(a)));
    const row = f =>
      ang.map((a, i) => {
        const [x, r] = f(a, i);
        return [x, max(h.floor ?? 0.12, y + r * sin(a)), z + r * cos(a)];
      });
    const xo = edge.map(p => (p ? p[0] - 0.006 : (h.x ?? 0.7) - 0.1));
    k.add(
      'solid',
      grid([row((a, i) => [xo[i], R]), row(() => [xin, R]), row(() => [xin, 0.01])], {
        out: p => [0, y - p[1], z - p[2]],
      }),
      S.dark,
    );
    if (k.lod === 2) return;
    const e = ang.map((a, i) => edge[i] && [edge[i], a]).filter(Boolean);
    if (plastic) {
      const [w, o] = plastic,
        P = [
          [w, -0.004],
          [w, o * 0.45],
          [w * 0.55, o * 0.85],
          [w * 0.1, o],
          [-0.012, o],
          [-0.018, -0.05],
        ].map(([d, q]) =>
          e.map(([p, a]) => {
            const s =
              this.at('x', z + (R + max(0, d)) * cos(a), max(h.low ?? 0.2, y + (R + max(0, d)) * sin(a))) ||
              p;
            return [max(s[0], p[0] - 0.03) + q, y + (R + d) * sin(a), z + (R + d) * cos(a)];
          }),
        );
      k.add(h.plasticBucket || 'solid', grid(P, { out: p => [1, 0, 0] }), lipStyle);
    } else if (lip)
      k.add(
        lipBucket,
        tube(
          e.map(([p]) => [p[0] - lip * 0.75, p[1], p[2]]),
          lip,
          { seg: k.lod ? 4 : 7, raw: true },
        ),
        lipStyle,
      );
  }
}

// ---------- solids ----------
export function tube(pts, r, { seg = 8, closed = false, raw = false, sub = 4, cap = true, up } = {}) {
  let P = pts;
  if (!raw && pts.length > 2)
    P = new THREE.CatmullRomCurve3(
      pts.map(p => new THREE.Vector3(...p)),
      closed,
      'centripetal',
    )
      .getPoints((pts.length - 1) * sub)
      .map(p => p.toArray());
  const n = P.length,
    rows = [],
    v = (a, b) => [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    nm = a => {
      const l = hypot(...a) || 1;
      return a.map(q => q / l);
    },
    X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  let N = null;
  const cen = [];
  for (let i = 0; i < n; i++) {
    const T = nm(v(P[closed ? (i + n - 1) % n : max(0, i - 1)], P[closed ? (i + 1) % n : min(n - 1, i + 1)]));
    if (!N) N = up ? up : abs(T[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const d = N[0] * T[0] + N[1] * T[1] + N[2] * T[2];
    N = nm([N[0] - T[0] * d, N[1] - T[1] * d, N[2] - T[2] * d]);
    const B = X(T, N),
      q = typeof r === 'function' ? r(i / (n - 1)) : r,
      [a, b] = Array.isArray(q) ? q : [q, q];
    rows.push(
      Array.from({ length: seg }, (_, j) => {
        const t = ((j + 0.5) / seg) * 2 * PI,
          c = cos(t) * a,
          s = sin(t) * b;
        return [0, 1, 2].map(w => P[i][w] + N[w] * c + B[w] * s);
      }),
    );
    cen.push(P[i]);
  }
  if (closed) {
    rows.push(rows[0].slice());
    cen.push(P[0]);
  }
  let vol = 0;
  const T = grid(rows, { closed: true });
  // fix the winding from the signed volume
  for (const [a, b, c] of T)
    vol +=
      (a[0] - P[0][0]) * ((b[1] - P[0][1]) * (c[2] - P[0][2]) - (b[2] - P[0][2]) * (c[1] - P[0][1])) -
      (a[1] - P[0][1]) * ((b[0] - P[0][0]) * (c[2] - P[0][2]) - (b[2] - P[0][2]) * (c[0] - P[0][0])) +
      (a[2] - P[0][2]) * ((b[0] - P[0][0]) * (c[1] - P[0][1]) - (b[1] - P[0][1]) * (c[0] - P[0][0]));
  const F = vol < 0 ? remap(T, a => [a[0], a[1], a[2], -a[3], -a[4], -a[5]], true) : T;
  if (cap && !closed)
    for (const [e, o] of [
      [0, 1],
      [n - 1, n - 2],
    ]) {
      const d = nm(v(P[o], P[e])),
        c = [...P[e], ...d],
        R = rows[e].map(p => [...p, ...d]);
      for (let j = 0; j < seg; j++) {
        const a = R[j],
          b = R[(j + 1) % seg],
          f = flat(c, a, b);
        F.push(f[0] * d[0] + f[1] * d[1] + f[2] * d[2] > 0 ? [c, a, b] : [c, b, a]);
      }
    }
  return F;
}
export const box = (k, w, h, d, r, pos, rot) =>
  geo(
    k.lod === 0 && r > 0.012
      ? new RoundedBoxGeometry(w, h, d, k.fine ?? 1, min(r, w / 2.01, h / 2.01, d / 2.01))
      : new THREE.BoxGeometry(w, h, d),
    pos,
    rot,
  );
const ROT = { x: [0, 0, -PI / 2], y: [0, 0, 0], z: [PI / 2, 0, 0] };
export const cyl = (k, r0, r1, h, pos, ax = 'x', seg = 20, open = false) =>
  geo(
    new THREE.CylinderGeometry(r1, r0, h, k.lod ? max(6, ceil(seg / 2)) : seg, 1, open),
    pos,
    Array.isArray(ax) ? ax : ROT[ax],
  );
export const ball = (k, r, pos, scale, seg = 16) =>
  geo(
    new THREE.SphereGeometry(r, k.lod ? ceil(seg / 2) : seg, k.lod ? ceil(seg / 3) : ceil(seg / 1.6)),
    pos,
    [0, 0, 0],
    scale,
  );
export const torus = (k, R, r, pos, rot, seg = 28) =>
  geo(new THREE.TorusGeometry(R, r, k.lod ? 5 : 8, k.lod ? 12 : seg), pos, rot);
// a plate: outline in the (z, y) plane by default, thickness across x
export const plate = (k, pts, t, bevel, pos = [0, 0, 0], rot = [0, -PI / 2, 0]) => {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), {
    depth: max(0.001, t - 2 * bevel),
    bevelEnabled: bevel > 0 && k.lod === 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelOffset: -bevel,
    bevelSegments: 1,
    curveSegments: 4,
  });
  g.translate(0, 0, -t / 2 + bevel);
  return geo(g, pos, rot);
};
// aerofoil spanning x: chord c, thickness t, tilted
export const foil = (k, half, c, t, pos, tilt = 0, sweep = 0, drop = 0) => {
  const prof = [
      [0.5, 0],
      [0.42, 0.5],
      [0.2, 0.9],
      [-0.1, 0.75],
      [-0.5, 0.12],
      [-0.5, -0.05],
      [-0.1, -0.12],
      [0.3, -0.2],
      [0.47, -0.2],
    ],
    n = k.lod ? 2 : 8,
    rows = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n,
      sc = 1 - 0.25 * pow(u, 4);
    rows.push(
      prof.map(([a, b]) => {
        const z = a * c * sc,
          y = b * t;
        return [
          u * half,
          pos[1] + y * cos(tilt) + z * sin(tilt) + drop * u * u,
          pos[2] + z * cos(tilt) - y * sin(tilt) - sweep * u * u,
        ];
      }),
    );
  }
  return grid(rows, { closed: true, out: p => [0, p[1] - pos[1] - drop * pow(p[0] / half, 2) - 0.1 * t, 0] });
};

// ---------- lamps ----------
// projector or bulb: dark bowl, chrome ring, glowing lens
export function projector(k, p, r, dir = 1, bucket = 'lamp', style = HEAD) {
  if (k.lod === 2)
    return k.add(
      bucket,
      move(geo(new THREE.PlaneGeometry(r * 2, r * 2), [0, 0, 0], [0, dir > 0 ? 0 : PI, 0]), ...p),
      style,
    );
  if (k.lod) {
    p = [p[0], p[1], p[2] + dir * 0.008];
    k.add(
      'solid',
      move(
        ring(0, r, r * 1.3, 10).map(t => {
          const q = t.map(v => [v[2], v[1], 0, 0, 0, dir]);
          return dir > 0 ? q.reverse() : q;
        }),
        ...p,
      ),
      S.chrome,
    );
    return k.add(bucket, geo(new THREE.CircleGeometry(r, 10), p, [0, dir > 0 ? 0 : PI, 0]), style);
  }
  k.add(
    'solid',
    cyl(k, r * 1.22, r * 1.3, r * 0.9, [p[0], p[1], p[2] - dir * r * 0.4], 'z', 20, true),
    S.chrome,
  );
  k.add('solid', geo(new THREE.TorusGeometry(r * 1.2, r * 0.13, 5, 20), p), S.chrome);
  k.add(
    bucket,
    geo(
      new THREE.SphereGeometry(r, 14, 4, 0, 2 * PI, 0, PI / 2).scale(1, 0.45, 1),
      [p[0], p[1], p[2] - dir * r * 0.25],
      [(dir * PI) / 2, 0, 0],
    ),
    style,
  );
}

// headlamp: sunken housing, projectors, a running light strip and a clear cover
export function headlamp(
  k,
  sk,
  poly,
  { ax = 'z', d = 0.07, proj = [], drl, drlR = 0.007, inset = 0.045, floor: fl = S.housing, ok } = {},
) {
  if (k.lod === 2) return k.add('lamp', push(sk.cut(ax, poly, ok), -0.002), HEAD);
  const dir = ax === 'z' ? 1 : -1,
    { face } = sk.recess(ax, poly, d, fl, S.black);
  k.add('glass', push(face, -0.002), LENS);
  for (const [x, y, r] of proj) {
    const p = sk.at(ax, x, y);
    if (p) projector(k, ax === 'y' ? [x, p[1] - inset, y] : [x, y, p[2] - dir * inset], r, dir);
  }
  if (drl) {
    const P = drl
      .map(([u, v]) => sk.at(ax, u, v))
      .filter(Boolean)
      .map(p => (ax === 'y' ? [p[0], p[1] - 0.014, p[2]] : [p[0], p[1], p[2] - dir * 0.016]));
    if (P.length > 1) k.add('lamp', tube(P, drlR, { seg: 6, sub: 4 }), HEAD);
  }
}
const REDGLASS = st('#ff1c10', 0.04, 0, 0.22);
export function taillamp(
  k,
  sk,
  poly,
  glow,
  { ax = '-z', d = 0.022, frame = S.redLens, cover = REDGLASS, ok } = {},
) {
  if (k.lod === 2) return k.add('lamp', sk.cut(ax, poly, ok), TAIL);
  const { face, floor: fl } = sk.recess(ax, poly, d, null, S.black, { ok });
  let rest = fl;
  for (const g of glow) {
    const [i, o] = splitPoly(rest, ax, g, ALL);
    rest = o;
    k.add('lamp', push(i, 0.006), TAIL);
  }
  k.add('solid', rest, frame);
  if (cover) k.add('glass', push(face, -0.001), cover);
}

// ---------- cabin ----------
export function seat(
  k,
  x,
  y,
  z,
  { w = 0.48, h = 0.62, style = S.seat, tilt = 0.24, head = true, one, race } = {},
) {
  const put = one ? 'one' : 'add',
    dy = cos(tilt),
    dz = sin(tilt);
  k[put]('solid', box(k, w, 0.15, 0.48, 0.05, [x, y, z + 0.05], [-0.12, 0, 0]), style);
  k[put](
    'solid',
    box(k, w * 0.92, h, 0.13, 0.05, [x, y + 0.02 + (h / 2) * dy, z - 0.2 - (h / 2) * dz], [-tilt, 0, 0]),
    style,
  );
  if (k.lod === 0)
    for (const s of [-1, 1]) {
      k[put](
        'solid',
        box(
          k,
          0.09,
          h * 0.8,
          0.19,
          0.04,
          [x + s * w * 0.44, y + 0.03 + h * 0.4 * dy, z - 0.15 - h * 0.4 * dz],
          [-tilt, 0, 0],
        ),
        style,
      );
    }
  if (head)
    k[put](
      'solid',
      box(
        k,
        w * (race ? 0.7 : 0.5),
        0.18,
        0.1,
        0.045,
        [x, y + 0.1 + (h + 0.02) * dy, z - 0.2 - (h + 0.1) * dz],
        [-tilt, 0, 0],
      ),
      style,
    );
}
export function steeringWheel(k, x, y, z, r = 0.18, tilt = 0.42) {
  const T = [
    ...torus(k, r, 0.016, [0, 0, 0], [0, 0, 0], 32),
    ...ball(k, 0.05, [0, 0, 0.012], [1, 1, 0.5], 10),
  ];
  for (const a of [0, PI, -PI / 2])
    T.push(...box(k, r, 0.032, 0.014, 0.005, [(cos(a) * r) / 2, (sin(a) * r) / 2, 0.006], [0, 0, a]));
  k.one('solid', turn(T, [tilt, 0, 0], [x, y, z]), S.black);
  k.one('solid', turn(cyl(k, 0.028, 0.028, 0.3, [0, 0, 0.16], 'z', 8), [tilt, 0, 0], [x, y, z]), S.black);
}
// dark inner lining of the skin between two stations, plus floor and bulkheads
export function cabin(k, sk, { z0, z1, floor, belt, w, dash, seats = [], wheel, rear, style = S.cabin }) {
  if (k.lod === 2) return;
  const cen = (t, i) => (t[0][i] + t[1][i] + t[2][i]) / 3;
  const lin = sk.tris.filter(t => {
    const z = cen(t, 2);
    return z > z0 && z < z1 && cen(t, 1) > belt - 0.1;
  });
  k.add(
    'solid',
    remap(
      lin,
      v => [v[0] - v[3] * 0.022, v[1] - v[4] * 0.022, v[2] - v[5] * 0.022, -v[3], -v[4], -v[5]],
      true,
    ),
    style,
  );
  const q = (a, b, c, d) => {
    const n = flat(a, b, c),
      v = p => [...p, ...n],
      A = v(a),
      B = v(b),
      D = v(c),
      E = v(d);
    return [
      [A, B, D],
      [A, D, E],
    ];
  };
  k.add('solid', q([0, floor, z0], [0, floor, z1], [w, floor, z1], [w, floor, z0]), style);
  k.add('solid', q([w, floor, z1], [w, belt, z1], [w, belt, z0], [w, floor, z0]), style);
  k.add('solid', q([0, floor, z1], [0, belt, z1], [w, belt, z1], [w, floor, z1]), S.dark);
  k.add('solid', q([w, floor, z0], [w, belt, z0], [0, belt, z0], [0, floor, z0]), S.dark);
  if (dash) {
    k.add(
      'solid',
      box(k, w * (dash[3] ?? 1.78), 0.2, dash[2] ?? 0.42, 0.07, [0, dash[0], dash[1]]),
      S.black,
      true,
    );
    if (wheel)
      k.one('solid', box(k, 0.34, 0.09, 0.2, 0.04, [wheel[0], dash[0] + 0.12, dash[1] - 0.06]), S.black);
  }
  for (const [x, y, z, o] of seats) seat(k, x, y, z, o);
  if (rear) {
    k.add('solid', box(k, w * 1.7, 0.16, 0.46, 0.06, [0, rear[0], rear[1] + 0.05]), S.seat, true);
    k.add(
      'solid',
      box(k, w * 1.7, 0.55, 0.14, 0.06, [0, rear[0] + 0.28, rear[1] - 0.24], [-0.25, 0, 0]),
      S.seat,
      true,
    );
  }
  if (wheel) steeringWheel(k, ...wheel);
}

// ---------- common fittings ----------
export function mirror(
  k,
  sk,
  z,
  y,
  { reach = 0.13, size = [0.19, 0.12, 0.1], bucket = 'paint', stalk = true } = {},
) {
  const p = sk.at('x', z, y);
  if (!p) return;
  const c = [p[0] + reach, y + 0.05, z - 0.02],
    [w, h, d] = size;
  if (k.lod === 2) return k.add(bucket, box(k, w, h, d, 0, c), S.black);
  // teardrop shell with a flat glass at the back
  const rows = [];
  for (let i = 0; i <= 5; i++) {
    const t = i / 5,
      f = i === 5 ? 0 : sqrt(1 - pow(t, 2.4));
    rows.push(
      Array.from({ length: k.lod ? 8 : 16 }, (_, j) => {
        const a = (j / (k.lod ? 8 : 16)) * 2 * PI,
          sx = Math.sign(cos(a)) * pow(abs(cos(a)), 0.6),
          sy = Math.sign(sin(a)) * pow(abs(sin(a)), 0.6);
        return [c[0] + ((sx * w) / 2) * f, c[1] + ((sy * h) / 2) * f, c[2] - d / 2 + t * d * 1.25];
      }),
    );
  }
  k.add(bucket, grid(rows, { closed: true, out: q => [q[0] - c[0], q[1] - c[1], 0.02] }), S.black);
  const e = rows[0].map(q => [q[0], q[1], q[2], 0, 0, -1]),
    o = [c[0], c[1], c[2] - d / 2, 0, 0, -1],
    F = [],
    G = [];
  e.forEach((a, i) => {
    const b = e[(i + 1) % e.length],
      s = v => [lerp(o[0], v[0], 0.88), lerp(o[1], v[1], 0.88), v[2] - 0.001, 0, 0, -1];
    F.push([o, b, a]);
    G.push([[o[0], o[1], o[2] - 0.001, 0, 0, -1], s(b), s(a)]);
  });
  k.add('solid', F, S.black);
  k.add('solid', G, S.chrome);
  if (stalk)
    k.add(
      'solid',
      tube(
        [
          [p[0] - 0.03, y - 0.01, z + 0.03],
          [c[0] - w * 0.3, c[1] - h * 0.38, c[2] + 0.02],
        ],
        [0.012, 0.03],
        { seg: 6 },
      ),
      S.black,
    );
}
export function handle(k, sk, z, y, { w = 0.17, style, bucket = 'paint' } = {}) {
  if (k.lod) return;
  const p = sk.at('x', z, y);
  if (!p) return;
  sk.patch(
    'x',
    rr(
      [
        [z - w * 0.42, y - 0.022],
        [z + w * 0.42, y - 0.022],
        [z + w * 0.42, y + 0.018],
        [z - w * 0.42, y + 0.018],
      ],
      0.018,
    ),
    0.0005,
    S.gap,
  );
  k.add(
    bucket,
    tube(
      [
        [p[0] - 0.004, y, z - w / 2],
        [p[0] + 0.022, y + 0.002, z - w * 0.38],
        [p[0] + 0.024, y + 0.002, z + w * 0.38],
        [p[0] - 0.004, y, z + w / 2],
      ],
      [0.012, 0.008],
      { seg: 7, sub: 3 },
    ),
    style || S.chrome,
  );
}
export function numberPlate(k, sk, ax, y, { w = 0.48, h = 0.11, off = 0.012 } = {}) {
  if (k.lod === 2) return;
  const s = ax === 'z' ? 1 : -1,
    p = sk.at(ax, 0.01, y) || sk.at(ax, 0.03, y);
  if (!p) return;
  const z = p[2] + s * off,
    tilt = -Math.atan2(p[4], abs(p[5])) * s;
  k.one('solid', box(k, w + 0.03, h + 0.03, 0.02, 0.006, [0, y, z], [tilt, 0, 0]), S.black);
  k.one('solid', box(k, w, h, 0.02, 0.005, [0, y, z + s * 0.004], [tilt, 0, 0]), S.plate);
  // the blue bit with the country on it
  k.one(
    'solid',
    box(k, 0.045, h, 0.02, 0.003, [(s * (w - 0.05)) / 2, y, z + s * 0.006], [tilt, 0, 0]),
    S.plateBlue,
  );
}
export function exhaust(
  k,
  x,
  y,
  z,
  r = 0.035,
  { len = 0.16, mirror: m = false, up = 0, bucket = 'solid', squash = 1 } = {},
) {
  const f = m ? 'add' : 'one',
    sc = [1, squash, 1],
    t = [up, 0, 0];
  const sh = T => turn(T, t, [x, y, z]);
  if (k.lod < 2) {
    k[f](
      bucket,
      sh(
        geo(
          new THREE.CylinderGeometry(r, r, len, k.lod ? 8 : 20, 1, true),
          [0, 0, len / 2],
          [PI / 2, 0, 0],
          sc,
        ),
      ),
      S.chrome,
    );
    k[f](
      'solid',
      sh(
        remap(
          geo(
            new THREE.CylinderGeometry(r * 0.88, r * 0.88, len, k.lod ? 8 : 20, 1, true),
            [0, 0, len / 2],
            [PI / 2, 0, 0],
            sc,
          ),
          v => [v[0], v[1], v[2], -v[3], -v[4], -v[5]],
          true,
        ),
      ),
      S.exhaust,
    );
    k[f]('solid', sh(geo(new THREE.CircleGeometry(r * 0.9, 12), [0, 0, len * 0.7], [0, PI, 0], sc)), S.gap);
    if (!k.lod)
      k[f](bucket, sh(torus(k, r * 0.94, r * 0.07, [0, 0, 0], [0, 0, 0], 20).map(q => q)), S.chrome);
  }
  k.exhausts.push([x, y, z]);
  if (m) k.exhausts.push([-x, y, z]);
}
export function wiper(k, sk, ax, a, b, x2) {
  // along the base of the windscreen
  if (k.lod) return;
  const P = [];
  for (let i = 0; i <= 8; i++) {
    const p = sk.at(ax, lerp(a[0], b[0], i / 8), lerp(a[1], b[1], i / 8));
    if (p) P.push([p[0] * (x2 ? -1 : 1), p[1] + p[4] * 0.012, p[2] + p[5] * 0.012]);
  }
  if (P.length > 2) k.one('solid', tube(P, 0.006, { seg: 5, raw: true }), S.black);
}

// raised scoop with an open mouth: dir 1 breathes forwards, -1 backwards
export function scoop(
  k,
  sk,
  x,
  z0,
  z1,
  w,
  h,
  { bucket = 'paint', style = S.black, single = true, sharp = 0.55, taper = 0.7 } = {},
) {
  const n = k.lod ? 5 : 12,
    m = k.lod ? 8 : 18,
    dir = z1 > z0 ? 1 : -1,
    rows = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      z = lerp(z0, z1, t),
      H = h * smooth(-0.1, 0.75, t),
      W = (w / 2) * lerp(taper, 1, smooth(0, 0.8, t));
    rows.push(
      Array.from({ length: m + 1 }, (_, j) => {
        const a = (j / m) * PI,
          c = cos(a),
          q = x + Math.sign(c) * pow(abs(c), sharp) * W,
          p = sk.at('y', max(0, abs(q)), z);
        return [q, (p ? p[1] : 0) - 0.012 + H * pow(sin(a), sharp), z + dir * -0.25 * H * (1 - sin(a))];
      }),
    );
  }
  const add = single ? (b, t, s) => k.one(b, t, s) : (b, t, s) => k.add(b, t, s);
  add(bucket, grid(rows, { out: p => [0, 1, 0] }), style);
  const e = rows[n],
    c = [x, e[0][1] + h * 0.45, 0],
    inn = e.map(p => [lerp(p[0], c[0], 0.13), lerp(p[1], c[1], 0.13), p[2] + dir * 0.004]),
    back = inn.map(p => [p[0], p[1], p[2] - dir * h * 1.1]);
  add(bucket, grid([e, inn], { out: () => [0, 0, dir] }), style);
  add('solid', grid([inn, back], { out: p => [c[0] - p[0], c[1] - p[1], 0] }), S.dark);
  add('solid', grid([back, back.map(() => [c[0], c[1], back[0][2]])], { out: () => [0, 0, dir] }), S.dark);
}
export function mudflap(k, x, y, z, w = 0.26, h = 0.24, style = S.black) {
  if (k.lod < 2) k.add('solid', box(k, w, h, 0.012, 0.004, [x, y, z], [0.12, 0, 0]), style);
}
// grille of thin bars sunk behind the opening
export function bars(k, sk, ax, ys, x1, style = S.black, { r = 0.009, off = -0.025, vert, tilt = 0 } = {}) {
  if (k.lod) return;
  for (const y of ys)
    sk.bead(
      ax,
      vert
        ? [
            [y, vert[0]],
            [y, (vert[0] + vert[1]) / 2],
            [y, vert[1]],
          ]
        : [
            [0, y],
            [x1 / 2, y + tilt / 2],
            [x1, y + tilt],
          ],
      r,
      style,
      { off, sub: vert ? 1 : 3 },
    );
}

// ---------- the collector ----------
export class Kit {
  constructor(lod) {
    LOD = this.lod = lod;
    this.parts = { paint: [], solid: [], glass: [], lamp: [], neon: [], steer: [] };
    this.wheels = [];
    this.exhausts = [];
    this.heads = [];
    this.tails = [];
    this.stripe = {};
    this.dims = { len: 4, wid: 1.8, hei: 1.4 };
  }
  loft(spec) {
    return new Skin(this, spec);
  }
  // mirrored left/right unless `single`
  add(bucket, tris, style = S.black, single = false) {
    if (this.lod === 2 && bucket === 'glass') {
      bucket = 'solid';
      style = S.gloss;
    }
    if (tris.length) this.parts[bucket].push({ tris, style, both: !single });
  }
  one(bucket, tris, style) {
    this.add(bucket, tris, style, true);
  }
  skin(sk, style = S.black) {
    this.add('paint', sk.tris, style);
  }
  wheel(o) {
    this.wheels.push(o);
  }
  geometry(bucket) {
    return bake(this.parts[bucket], bucket, this.dims);
  }
}
export function bake(parts, bucket, dims) {
  const pos = [],
    nor = [],
    col = [],
    srf = [],
    idx = [],
    glass = bucket === 'glass',
    paint = bucket === 'paint';
  for (const { tris, style, both } of parts)
    for (const sx of both ? [1, -1] : [1]) {
      const m = new Map();
      const id = v => {
        let i = m.get(v);
        if (i !== undefined) return i;
        m.set(v, (i = pos.length / 3));
        pos.push(v[0] * sx, v[1], v[2]);
        const l = hypot(v[3], v[4], v[5]) || 1;
        nor.push((v[3] / l) * sx, v[4] / l, v[5] / l);
        // soft baked shade: undersides and anything low down
        const ao = paint
          ? lerp(0.45, 1, smooth(-0.95, 0.05, v[4] / l)) * lerp(0.7, 1, smooth(0.1, 0.5, v[1]))
          : 1;
        if (glass) col.push(...style.c, style.a);
        else if (paint) col.push(ao, ao, ao);
        else col.push(...style.c);
        if (!glass && !paint) srf.push(style.rough, style.metal);
        return i;
      };
      for (const t of tris) {
        const a = id(t[0]),
          b = id(t[1]),
          c = id(t[2]);
        if (sx > 0) idx.push(a, b, c);
        else idx.push(a, c, b);
      }
    }
  if (!idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, glass ? 4 : 3));
  if (srf.length) g.setAttribute('surf', new THREE.Float32BufferAttribute(srf, 2));
  g.setIndex(
    pos.length / 3 > 65535
      ? new THREE.Uint32BufferAttribute(idx, 1)
      : new THREE.Uint16BufferAttribute(idx, 1),
  );
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

// ---------- wheels (axle along x, face towards +x) ----------
function spoke(rows, ang, lite) {
  // rows: [r, x, width, thickness, angle offset]
  const T = [],
    ed = lite
      ? [
          [-0.5, -1],
          [-0.45, 0],
          [-0.45, 0],
          [0.45, 0],
          [0.45, 0],
          [0.5, -1],
        ]
      : [
          [-0.5, -1],
          [-0.5, -0.25],
          [-0.36, 0],
          [0.36, 0],
          [0.5, -0.25],
          [0.5, -1],
        ];
  const pt = ([r, x, w, t, da = 0], [a, b]) => {
    const g = ang + da,
      c = cos(g),
      s = sin(g),
      q = a * w;
    return [x + b * t, r * c - q * s, r * s + q * c];
  };
  for (const e of lite ? [0, 2, 4] : [0, 1, 2, 3, 4]) {
    const P = rows.map(q => [pt(q, ed[e]), pt(q, ed[e + 1])]),
      n = e === 2 ? [1, 0, 0] : null,
      side = e < 2 ? -1 : 1;
    T.push(...grid(P, { out: () => n || [e === 1 || e === 3 ? 0.7 : 0, sin(ang) * -side, cos(ang) * side] }));
  }
  return T;
}
// returns parts for { tyre (spins), rim (spins), still (caliper) }
export function wheelParts(k, w, rim) {
  const L = k.lod,
    { r, w: W, rimR: a = r * 0.7, knob = 0, dual, band, bike, cal = S.red, disc = true } = w,
    h = W / 2,
    seg = [w.seg || 40, 14, 8][L];
  const tyre = [],
    face = [],
    still = [],
    T = (t, s) => tyre.push({ tris: t, style: s }),
    F = (t, s) => face.push({ tris: t, style: s }),
    one = st('#ffffff', 0.26, 0.85),
    sat = st('#c9c9c9', 0.42, 0.8),
    dk = st('#33353a', 0.5, 0.6);
  const cx = dual ? -W * 0.98 : 0;
  const prof = o =>
    bike
      ? [
          [h * 0.55, a + 0.004],
          [h * 0.9, lerp(a, r, 0.45)],
          [h, lerp(a, r, 0.72)],
          [h * 0.86, r - 0.028],
          [h * 0.55, r - 0.009],
          [h * 0.2, r - 0.001],
          [-h * 0.2, r - 0.001],
          [-h * 0.55, r - 0.009],
          [-h * 0.86, r - 0.028],
          [-h, lerp(a, r, 0.72)],
          [-h * 0.9, lerp(a, r, 0.45)],
          [-h * 0.55, a + 0.004],
        ]
      : L === 2
        ? [
            [h - 0.01, a],
            [h - 0.01, r],
            [-h + 0.01, r],
            [-h + 0.01, a],
          ].map(([x, q]) => [x + o, q])
        : [
            [h - 0.018, a - 0.002],
            [h - 0.006, a + 0.008],
            [h + 0.004, lerp(a, r, 0.35)],
            [h + 0.006, lerp(a, r, 0.6)],
            [h - 0.002, r - 0.026],
            [h - 0.012, r - 0.012],
            [h - 0.028, r - 0.003],
            ...(L
              ? []
              : [
                  [h * 0.5 + 0.007, r],
                  [h * 0.5 + 0.005, r - 0.009],
                  [h * 0.5 - 0.005, r - 0.009],
                  [h * 0.5 - 0.007, r],
                  [-h * 0.5 + 0.007, r],
                  [-h * 0.5 + 0.005, r - 0.009],
                  [-h * 0.5 - 0.005, r - 0.009],
                  [-h * 0.5 - 0.007, r],
                ]),
            [-h + 0.028, r - 0.003],
            [-h + 0.012, r - 0.012],
            [-h + 0.002, r - 0.026],
            [-h, lerp(a, r, 0.5)],
            [-h + 0.018, a],
          ].map(([x, q]) => [x + o, q]);
  const mod = L === 0 ? (q, j) => (q > r - 0.03 ? q - (j % 2 ? 0 : knob || 0.002) : q) : undefined;
  T(revolve(prof(0), seg, { mod }), S.rubber);
  if (dual) T(revolve(prof(cx), seg, { mod }), S.rubber);
  if (band && L < 2) T(ring(h + 0.0068, lerp(a, r, 0.5), lerp(a, r, 0.6), seg), S.white);
  if (L === 2) {
    F(ring(h - 0.012, 0, a, 8), st('#8a8a8a', 0.4, 0.7));
    T(ring(-h + 0.012, 0, a, 6, -1), S.dark);
    return { tyre, face, still };
  }
  const thin = q => (L ? q.filter((_, i) => i % 2 === 0 || i === q.length - 1) : q);
  // barrel
  const lip = h - 0.008,
    dish = (w.dish ?? 0.03) + (rim === 'dish' ? min(0.09, W * 0.3) : 0),
    fx = lip - dish;
  if (!bike) {
    F(
      revolve(
        thin([
          [-h, a - 0.004],
          [-h * 0.4, a - 0.03],
          [fx - 0.02, a - 0.028],
          [lip - 0.02, a - 0.018],
          [lip - 0.002, a - 0.013],
        ]),
        seg,
        { inward: true },
      ),
      sat,
    );
    F(
      revolve(
        thin([
          [lip - 0.002, a - 0.013],
          [lip + 0.004, a - 0.009],
          [lip + 0.004, a + 0.002],
          [lip - 0.006, a + 0.006],
        ]),
        seg,
      ),
      one,
    );
    T(ring(-h * 0.55, 0, a - 0.02, L ? 12 : 24, -1), S.dark);
    T(ring(-h * 0.5, 0, a - 0.025, L ? 10 : 24, 1), S.dark);
  } else {
    F(
      revolve(
        [
          [h * 0.62, a - 0.012],
          [h * 0.62, a + 0.004],
          [h * 0.4, a + 0.004],
        ],
        seg,
      ),
      one,
    );
    F(
      revolve(
        [
          [-h * 0.4, a + 0.004],
          [-h * 0.62, a + 0.004],
          [-h * 0.62, a - 0.012],
        ],
        seg,
      ),
      one,
    );
    F(
      revolve(
        [
          [-h * 0.62, a - 0.012],
          [-h * 0.3, a - 0.022],
          [h * 0.3, a - 0.022],
          [h * 0.62, a - 0.012],
        ],
        seg,
        { inward: true },
      ),
      one,
    );
  }
  if (disc && !dual) {
    const dr = bike ? a * 0.74 : a * 0.78,
      dx = bike ? h + 0.03 : fx - 0.075,
      ds = L ? 10 : 30;
    for (const s of bike && w.front ? [1, -1] : [1]) {
      T(ring(s * dx + 0.006, dr * (bike ? 0.72 : 0.6), dr, ds), S.steel);
      T(ring(s * dx - 0.006, dr * (bike ? 0.72 : 0.6), dr, ds, -1), S.steel);
      if (!L)
        T(
          revolve(
            [
              [s * dx - 0.006, dr],
              [s * dx + 0.006, dr],
            ],
            ds,
          ),
          S.steel,
        );
      if (L === 0 && bike)
        for (let i = 0; i < 5; i++)
          T(
            geo(
              new THREE.BoxGeometry(0.008, dr * 0.7, 0.014),
              [s * dx, cos(i * 1.2566) * dr * 0.4, sin(i * 1.2566) * dr * 0.4],
              [i * 1.2566, 0, 0],
            ),
            S.gun,
          );
    }
    if (!bike)
      T(
        revolve(
          [
            [dx - 0.01, dr * 0.62],
            [dx + 0.035, dr * 0.55],
            [dx + 0.035, 0.01],
          ],
          L ? 10 : 24,
        ),
        S.gun,
      );
    if (L === 0 || bike)
      for (const s of bike && w.front ? [1, -1] : [1]) {
        // caliper hugging the disc, behind the axle
        const c0 = bike ? -1.85 : -2.07,
          rows = [];
        for (let i = 0; i <= 6; i++) {
          const g = c0 + (i / 6) * (bike ? 0.55 : 1),
            ro = dr + 0.02,
            ri = dr * 0.62,
            t = i === 0 || i === 6 ? 0.7 : 1;
          rows.push(
            [
              [s * dx + 0.036 * t, ri],
              [s * dx + 0.04 * t, (ro + ri) / 2],
              [s * dx + 0.03 * t, ro],
              [s * dx - 0.03, ro],
              [s * dx - 0.03, ri],
            ].map(([x, q]) => [x, q * cos(g), q * sin(g)]),
          );
        }
        still.push({
          tris: grid(rows, {
            closed: true,
            out: q => {
              const l = hypot(q[1], q[2]);
              return [0, (q[1] / l) * (l > dr * 0.8 ? 1 : -1), (q[2] / l) * (l > dr * 0.8 ? 1 : -1)];
            },
          }),
          style: cal,
        });
      }
  }
  // face
  const hub = bike ? 0.05 : min(0.075, a * 0.34),
    n5 = i => (i / 5) * 2 * PI,
    tr = a - 0.018,
    t = bike ? 0.02 : 0.035,
    bx = bike ? h * 0.3 : fx,
    sides = bike ? [1, -1] : [1];
  const flipX = q => remap(q, v => [-v[0], v[1], v[2], -v[3], v[4], v[5]], true),
    SP = (rows, g, s = one) => {
      const q = spoke(L && rows.length > 3 ? [rows[0], rows[2], rows[3]] : rows, g, L > 0);
      F(q, s);
      if (bike) F(flipX(q), s);
    };
  const cap = (R, x, s = one) => {
    const q = revolve(
      [
        [x - 0.05, R],
        [x - 0.006, R],
        [x, R * 0.88],
        [x + 0.003, R * 0.4],
        [x + 0.003, 0.0005],
      ],
      L ? 10 : 22,
    );
    F(q, s);
    if (bike) F(flipX(q), s);
  };
  void sides;
  if (rim === 'mesh') {
    const n = L ? 7 : 11;
    for (let i = 0; i < n; i++) {
      const g = (i / n) * 2 * PI,
        d = PI / n;
      for (const q of [-1, 1])
        SP(
          [
            [hub * 0.9, bx - 0.02, 0.02, t],
            [lerp(hub, tr, 0.45), bx - 0.012, 0.014, t * 0.9, q * d * 0.35],
            [lerp(hub, tr, 0.8), bx, 0.012, t * 0.7, q * d * 0.72],
            [tr, bx + 0.008, 0.016, t * 0.7, q * d],
          ],
          g,
        );
    }
    cap(hub, bx - 0.012);
  } else if (rim === 'turbine') {
    const n = L ? 10 : 16;
    for (let i = 0; i < n; i++)
      SP(
        [
          [hub * 0.9, bx - 0.01, 0.018, t],
          [lerp(hub, tr, 0.4), bx + 0.002, 0.03, t * 0.8, 0.12],
          [lerp(hub, tr, 0.75), bx + 0.004, 0.036, t * 0.6, 0.3],
          [tr, bx - 0.004, 0.034, t * 0.6, 0.46],
        ],
        (i / n) * 2 * PI,
      );
    cap(hub, bx);
  } else if (rim === 'steel') {
    const n = L ? 24 : 48,
      rr_ = [
        hub * 0.9,
        lerp(hub, tr, 0.35),
        lerp(hub, tr, 0.5),
        lerp(hub, tr, 0.68),
        lerp(hub, tr, 0.84),
        tr,
      ],
      xx = [-0.01, 0.0, 0.01, 0.006, -0.012, -0.03];
    const G = rr_.map((q, i) =>
      Array.from({ length: n }, (_, j) => [bx + xx[i], q * cos((j / n) * 2 * PI), q * sin((j / n) * 2 * PI)]),
    );
    let q = grid(G, { closed: true, out: () => [1, 0, 0] });
    for (let i = 0; i < 8; i++) {
      const g = (i / 8) * 2 * PI,
        m = lerp(hub, tr, 0.72),
        pc = circle(m * sin(g), m * cos(g), a * 0.105, L ? 6 : 12);
      const s = splitPoly(q, 'x', pc);
      q = s[1];
      if (!L) {
        const f = move(s[0], -0.02);
        F(walls(s[0], f), dk);
      }
    }
    F(q, sat);
    if (bike) F(flipX(q), sat);
    cap(hub * 1.05, bx + 0.022, one);
  } else if (rim === 'dish') {
    for (let i = 0; i < 5; i++)
      SP(
        [
          [hub * 0.8, bx, 0.085, t],
          [lerp(hub, tr, 0.5), bx + 0.004, a * 0.26, t * 0.9],
          [tr - 0.004, bx - 0.008, a * 0.36, t * 0.8],
        ],
        n5(i),
        sat,
      );
    if (!bike && !L)
      for (let i = 0; i < 20; i++)
        F(
          cyl(
            k,
            0.006,
            0.005,
            0.012,
            [fx - 0.004, (a - 0.036) * cos((i / 20) * 2 * PI), (a - 0.036) * sin((i / 20) * 2 * PI)],
            'x',
            6,
          ),
          one,
        );
    if (!bike) F(ring(fx - 0.01, a - 0.055, a - 0.02, seg), one);
    cap(hub, bx + 0.012);
  } else {
    for (let i = 0; i < 5; i++)
      for (const q of [-1, 1])
        SP(
          [
            [hub * 0.7, bx - 0.012, 0.034, t, q * 0.2],
            [lerp(hub, tr, 0.35), bx + 0.004, 0.03, t, q * 0.15],
            [lerp(hub, tr, 0.75), bx + 0.006, 0.027, t * 0.75, q * 0.165],
            [tr, bx - 0.004, 0.036, t * 0.7, q * 0.2],
          ],
          n5(i),
        );
    cap(hub * 0.95, bx);
  }
  if (L === 0 && !bike)
    for (let i = 0; i < 5; i++)
      F(
        cyl(
          k,
          0.009,
          0.008,
          0.02,
          [
            bx + (rim === 'steel' ? 0.012 : 0.002),
            hub * 0.68 * cos(n5(i) + 0.6),
            hub * 0.68 * sin(n5(i) + 0.6),
          ],
          'x',
          6,
        ),
        dk,
      );
  return { tyre, face, still };
}
