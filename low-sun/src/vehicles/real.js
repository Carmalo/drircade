// The vehicles that started as downloaded models (see CREDITS.md). tools/cars turns them into static/models/<id>.bin,
// which is fetched the first time somebody needs that car. Wheels come from kit.js like everyone else's.
import * as THREE from 'three';
import { Kit } from './kit.js';

export const REAL = ['roadster', 'tuner', 'brake', 'coupe', 'gt', 'concept'];
const STRIPE = {
  roadster: { w: 1, y: 0.33, h: 0.08, z: 0.95 },
  tuner: { w: 1, y: 0.3, h: 0.08, z: 1.2 },
  brake: { w: 1, y: 0.3, h: 0.08, z: 1.2 },
  coupe: { w: 1, y: 0.3, h: 0.08, z: 1.2 },
  gt: { w: 1, y: 0.33, h: 0.08, z: 1.2 },
  concept: { w: 1, y: 0.5, h: 0.07, z: 1.2 },
};
const ready = new Map(),
  coming = new Map();

export const isReady = id => !REAL.includes(id) || ready.has(id);

// Resolves when every listed vehicle can be built. A failed download is not fatal: build.js uses a stand-in.
export const loadVehicles = ids =>
  Promise.all(
    [...new Set(ids)]
      .filter(id => !isReady(id))
      .map(id => {
        if (!coming.has(id))
          coming.set(
            id,
            fetchModel(id)
              .then(m => ready.set(id, m))
              .catch(e => console.warn('Could not load', id, e))
              .finally(() => coming.delete(id)),
          );
        return coming.get(id);
      }),
  );

async function fetchModel(id) {
  const file = fetch(`models/${id}.bin`).then(r => {
    if (!r.ok) throw new Error(r.status);
    return r.arrayBuffer();
  });
  const image = (name, space) =>
    new THREE.TextureLoader().loadAsync(`models/${id}-${name}.webp`).then(t => {
      t.flipY = false;
      t.colorSpace = space;
      t.anisotropy = 8;
      return t;
    });
  const textured = id !== 'concept',
    [buf, base, surface] = await Promise.all([
      file,
      textured && image('colour', THREE.SRGBColorSpace),
      textured && image('surface', THREE.NoColorSpace),
    ]);
  const size = new DataView(buf).getUint32(0, true),
    info = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, size))),
    at = ([offset, n], T) => new T(buf, 4 + size + offset, n);
  const lods = [0, 1, 2].map(() => ({}));
  for (const m of info.meshes) {
    const a = {
      position: new THREE.BufferAttribute(unpackPosition(at(m.position, Int16Array)), 3),
      normal: new THREE.BufferAttribute(at(m.normal, Int8Array), 4, true),
    };
    if (m.uv) a.uv = new THREE.BufferAttribute(at(m.uv, Uint16Array), 2, true);
    if (m.color) {
      const c = at(m.color, Uint8Array),
        glass = m.bucket === 'glass',
        w = glass ? 4 : 3,
        col = new Float32Array((c.length / 4) * w).fill(0.72);
      for (let i = 0; i < c.length / 4; i++)
        for (let k = 0; k < 3; k++) col[i * w + k] = (c[i * 4 + k] / 255) ** 2;
      a.color = new THREE.BufferAttribute(col, w);
      a.surf = new THREE.BufferAttribute(at(m.surf, Uint8Array), 4, true);
    }
    // glossy black panels live with the rest of the unpainted parts
    m.index.forEach((ref, lod) => {
      const g = new THREE.BufferGeometry();
      for (const k in a) g.setAttribute(k, a[k]);
      g.setIndex(new THREE.BufferAttribute(at(ref, m.wide ? Uint32Array : Uint16Array), 1));
      lods[lod][m.bucket] = g;
    });
  }
  return { info, lods, base, surface };
}
function unpackPosition(q) {
  const p = new Float32Array((q.length / 4) * 3);
  for (let i = 0; i < p.length / 3; i++)
    for (let k = 0; k < 3; k++) p[i * 3 + k] = (q[i * 4 + k] / 32767) * 3;
  return p;
}

// Same shape as what kitFor() makes for the built-in vehicles
export function realKit(id, lod) {
  const m = ready.get(id);
  if (!m) return null;
  const { info } = m,
    k = new Kit(lod),
    { x, z, r, w, rim } = info.wheels;
  z.forEach((zz, i) => {
    for (const s of [1, -1]) k.wheel({ x: x * s, z: zz, r, w, rimR: rim, front: i === 0 });
  });
  k.exhausts = info.exhausts;
  k.heads = info.heads;
  k.tails = info.tails;
  const [len, wid, hei] = info.dims;
  k.dims = { len, wid, hei };
  k.stripe = STRIPE[id];
  k.neon = { x: wid / 2 - 0.2, z0: z[1] + r + 0.08, z1: z[0] - r - 0.08, y: 0.15 };
  k.parts = null;
  return { k, g: m.lods[lod], base: m.base, surface: m.surface };
}
