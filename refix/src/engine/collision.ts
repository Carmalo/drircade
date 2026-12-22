export interface Box { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number }

export const boxAt = (x: number, y: number, z: number, w: number, h: number, d: number): Box =>
  ({ x0: x - w / 2, x1: x + w / 2, y0: y - h / 2, y1: y + h / 2, z0: z - d / 2, z1: z + d / 2 });

/** Pushes an upright capsule (feet at y, given height) out of every box it overlaps. */
export function resolveCapsule(p: { x: number; z: number }, feet: number, height: number, r: number, boxes: Box[]) {
  for (let pass = 0; pass < 4; pass++) {
    let moved = false;
    for (const b of boxes) {
      if (b.y1 <= feet + 0.12 || b.y0 >= feet + height) continue;
      const cx = Math.max(b.x0, Math.min(p.x, b.x1)), cz = Math.max(b.z0, Math.min(p.z, b.z1));
      const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r - 1e-9) continue;
      moved = true;
      if (d2 > 1e-10) {
        const d = Math.sqrt(d2), k = (r - d) / d;
        p.x += dx * k; p.z += dz * k;
      } else {
        const outs: [number, number, number][] = [
          [p.x - b.x0 + r, -1, 0], [b.x1 - p.x + r, 1, 0], [p.z - b.z0 + r, 0, -1], [b.z1 - p.z + r, 0, 1],
        ];
        const [d, sx, sz] = outs.reduce((a, c) => (c[0] < a[0] ? c : a));
        p.x += sx * d; p.z += sz * d;
      }
    }
    if (!moved) return;
  }
}

type V3 = { x: number; y: number; z: number };

/** Distance along the ray to the box, or Infinity. `up` is set when the top face was hit. */
export function rayBox(o: V3, d: V3, b: Box): { t: number; up: boolean } {
  let t0 = 0, t1 = Infinity, up = false;
  const axes = [[o.x, d.x, b.x0, b.x1], [o.y, d.y, b.y0, b.y1], [o.z, d.z, b.z0, b.z1]];
  for (let i = 0; i < 3; i++) {
    const [p, v, lo, hi] = axes[i];
    if (Math.abs(v) < 1e-9) { if (p < lo || p > hi) return { t: Infinity, up: false }; continue; }
    let a = (lo - p) / v, c = (hi - p) / v;
    if (a > c) [a, c] = [c, a];
    if (a > t0) { t0 = a; up = i === 1 && v < 0; }
    t1 = Math.min(t1, c);
    if (t0 > t1) return { t: Infinity, up: false };
  }
  return { t: t0, up };
}

/** Highest surface under a point, at or below `from`. The floor is 0. */
export function supportBelow(x: number, z: number, from: number, boxes: Box[]) {
  let y = 0;
  for (const b of boxes) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && b.y1 <= from + 0.01 && b.y1 > y) y = b.y1;
  return y;
}
