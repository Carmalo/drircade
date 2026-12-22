import * as THREE from 'three';

export type P3 = [number, number, number];
/** Meshes the zero surface of a distance field (surface nets). Used for hands and people. */
export function surface(f: (p: P3) => number, lo: P3, hi: P3, step: number, uvScale: number) {
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / step) + 1), [nx, ny, nz] = n, at = (x: number, y: number, z: number) => x + nx * (y + ny * z);
  const v = new Float32Array(nx * ny * nz);
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) v[at(x, y, z)] = f([lo[0] + x * step, lo[1] + y * step, lo[2] + z * step]);
  const id = new Int32Array(v.length).fill(-1), pos: number[] = [], idx: number[] = [];
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    let sx = 0, sy = 0, sz = 0, c = 0;
    const cross = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => {
      const a = v[at(x + x0, y + y0, z + z0)], b = v[at(x + x1, y + y1, z + z1)];
      if (a < 0 === b < 0) return;
      const t = a / (a - b); sx += x0 + (x1 - x0) * t; sy += y0 + (y1 - y0) * t; sz += z0 + (z1 - z0) * t; c++;
    };
    for (const i of [0, 1]) for (const j of [0, 1]) { cross(0, i, j, 1, i, j); cross(i, 0, j, i, 1, j); cross(i, j, 0, i, j, 1); }
    if (!c) continue;
    id[at(x, y, z)] = pos.length / 3;
    pos.push(lo[0] + (x + sx / c) * step, lo[1] + (y + sy / c) * step, lo[2] + (z + sz / c) * step);
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => { if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const a = v[at(x, y, z)] < 0;
    if (a !== v[at(x + 1, y, z)] < 0) quad(id[at(x, y - 1, z - 1)], id[at(x, y, z - 1)], id[at(x, y, z)], id[at(x, y - 1, z)], !a);
    if (a !== v[at(x, y + 1, z)] < 0) quad(id[at(x - 1, y, z - 1)], id[at(x - 1, y, z)], id[at(x, y, z)], id[at(x, y, z - 1)], !a);
    if (a !== v[at(x, y, z + 1)] < 0) quad(id[at(x - 1, y - 1, z)], id[at(x, y - 1, z)], id[at(x, y, z)], id[at(x - 1, y, z)], !a);
  }
  const g = new THREE.BufferGeometry(), nor: number[] = [], uv: number[] = [], e = step * 0.25, q = new THREE.Vector3();
  for (let i = 0; i < pos.length; i += 3) { // normals straight from the field, so the mesh can stay coarse
    const p: P3 = [pos[i], pos[i + 1], pos[i + 2]], d = f(p);
    q.set(f([p[0] + e, p[1], p[2]]) - d, f([p[0], p[1] + e, p[2]]) - d, f([p[0], p[1], p[2] + e]) - d).normalize();
    nor.push(q.x, q.y, q.z); uv.push((p[0] + p[2]) / uvScale, (p[1] + p[2] * 0.4) / uvScale);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
