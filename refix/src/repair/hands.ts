// A gloved right hand, modelled as blended capsules and meshed once at load (surface nets).
// Millimetres, with the tool tip at the origin and the forearm leaving towards the player's right.
import * as THREE from 'three';
import { grain } from '../world/textures.ts';
import { surface, type P3 } from '../world/surface.ts';

type P = P3;
interface Cap { a: P; b: P; ra: number; rb: number; k: number }

const chain = (r: number[], k: number, ...p: P[]): Cap[] => p.slice(1).map((b, i) => ({ a: p[i], b, ra: r[i], rb: r[i + 1], k }));

const PALM: Cap[] = [
  ...chain([12, 13, 17], 9, [46, 98, -4], [70, 98, 10], [102, 92, 36]), ...chain([12, 13, 17], 9, [52, 91, -15], [74, 90, 6], [102, 90, 38]),
  ...chain([11, 13, 17], 9, [57, 80, -20], [78, 80, 4], [102, 88, 40]), ...chain([9.5, 12], 9, [60, 67, -20], [82, 74, 10]),
  ...chain([13, 15], 10, [58, 78, 20], [90, 86, 34]),
];
const POSE: Record<'grip' | 'point', Cap[]> = {
  grip: [
    ...PALM,
    ...chain([12, 9.6, 8, 6.8], 4, [62, 80, 22], [40, 78, 24], [22, 76, 17], [8.5, 74, 7]),
    ...chain([10, 8.6, 7.6, 6.6], 3, [44, 99, -5], [24, 104, -14], [10, 92, -14], [6, 78, -8]),
    ...chain([10, 8.6, 7.6, 6.6], 3, [50, 91, -16], [27, 92, -26], [11, 80, -23], [4, 66, -11]),
    ...chain([9.5, 8, 7, 6.2], 3, [56, 80, -21], [36, 78, -33], [19, 68, -31], [11, 56, -20]),
    ...chain([8, 6.8, 6, 5.4], 3, [60, 68, -21], [44, 64, -33], [30, 56, -32], [22, 47, -23]),
  ],
  point: [
    ...PALM.map(c => ({ ...c, a: [c.a[0], c.a[1] - 28, c.a[2]] as P, b: [c.b[0], c.b[1] - 14, c.b[2]] as P })),
    ...chain([12, 9.6, 8, 6.6], 4, [62, 54, 22], [42, 44, 24], [24, 28, 18], [9, 13, 9]),
    ...chain([10, 8.8, 7.8, 6.2], 3, [44, 71, -5], [22, 64, -14], [8, 38, -11], [0, 7, -2]),
    ...chain([10, 8.6, 7.6, 6.6], 3, [50, 63, -16], [30, 58, -28], [22, 36, -26], [24, 20, -14]),
    ...chain([9.5, 8, 7, 6.2], 3, [56, 53, -21], [42, 46, -33], [35, 28, -29], [38, 17, -16]),
    ...chain([8, 6.8, 6, 5.4], 3, [60, 41, -21], [54, 34, -32], [48, 21, -27], [50, 14, -15]),
  ],
};
const ARM: Record<'grip' | 'point', [P, P]> = { grip: [[100, 90, 36], [235, 126, 140]], point: [[100, 76, 36], [235, 118, 140]] };

function capsule(p: P, c: Cap) {
  const bx = c.b[0] - c.a[0], by = c.b[1] - c.a[1], bz = c.b[2] - c.a[2], px = p[0] - c.a[0], py = p[1] - c.a[1], pz = p[2] - c.a[2];
  const t = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (c.ra + (c.rb - c.ra) * t);
}

export function handGeometry(pose: 'grip' | 'point') {
  const caps = POSE[pose], [w, e] = ARM[pose];
  const wrist: Cap = { a: w, b: [w[0] + 32, w[1] + 8, w[2] + 25], ra: 17.5, rb: 19.5, k: 9 };
  const hand = (p: P) => {
    let d = capsule(p, wrist);
    for (const c of caps) { const q = capsule(p, c), h = Math.max(c.k - Math.abs(d - q), 0) / c.k; d = Math.min(d, q) - h * h * c.k * 0.25; }
    // Creases in the nitrile where it bunches
    return d + Math.sin(p[0] * 0.3 + p[1] * 0.42 - p[2] * 0.2) * Math.sin(p[2] * 0.3 + p[0] * 0.2) * 0.1;
  };
  const sleeve = (p: P) => {
    const c: Cap = { a: [w[0] + 26, w[1] + 7, w[2] + 20], b: e, ra: 25, rb: 40, k: 1 };
    const along = (p[0] - w[0]) * 0.75 + (p[2] - w[2]) * 0.6;
    return capsule(p, c) + Math.sin(along * 0.33 + Math.sin(p[1] * 0.12) * 1.6) * 1.5 + Math.sin(along * 0.12 + p[1] * 0.09) * 1.8;
  };
  const low = pose === 'grip' ? 36 : -4;
  return { hand: surface(hand, [-12, low, -52], [142, 124, 74], 2.4, 26), sleeve: surface(sleeve, [88, 34, 14], [292, 180, 200], 6, 26) };
}

export function gloveMaterial() {
  const n = grain(61, 1.4);
  return new THREE.MeshPhysicalMaterial({ color: 0x23343a, roughness: 0.5, normalMap: n, normalScale: new THREE.Vector2(0.35, 0.35), clearcoat: 0.25, clearcoatRoughness: 0.45 });
}
export function sleeveMaterial() {
  const n = grain(62, 3); n.repeat.set(3, 3);
  return new THREE.MeshStandardMaterial({ color: 0x3b4146, roughness: 0.96, normalMap: n, normalScale: new THREE.Vector2(0.9, 0.9) });
}
