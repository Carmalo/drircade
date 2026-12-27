import * as THREE from 'three';
import { azulejo, brushed, concrete, grain, stones, wood } from './textures.ts';
import { surface } from '../../../appfiles/gfx/fx.js';

/** Large soft patches, fine grain and hairline cracks on top of the repeating textures, so no repeat shows. */
function weather<T extends Record<string, THREE.MeshStandardMaterial>>(set: T, how: Partial<Record<keyof T, object>>) {
  for (const k in how) surface(THREE, set[k as keyof T], how[k as keyof T]);
  return set;
}
const PLASTER = { size: 3, tone: 0.26, grain: 0.1, bump: 0.16, rough: 0.2, cracks: 0.4 }, STONE = { size: 1.2, tone: 0.34, grain: 0.18, bump: 0.3, rough: 0.35, cracks: 0.35 }, TILE = { size: 2.4, tone: 0.16, grain: 0.05, bump: 0.03, rough: 0.6 }, TIMBER = { size: 0.9, tone: 0.24, grain: 0.1, bump: 0.08, rough: 0.3 };

export function makeMaterials() {
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o);
  const steel = brushed(5), rubber = grain(9, 1.6), plasticGrain = grain(21, 0.8);
  const n = (v: number) => new THREE.Vector2(v, v);
  return weather({
    wall: std({ ...concrete([146, 149, 149], 62, 11), roughness: 1, normalScale: n(0.2) }),
    floor: std({ ...concrete([104, 107, 108], 60, 31, true), roughness: 1, normalScale: n(0.12) }),
    ceiling: std({ color: 0x73787a, roughness: 0.95 }),
    steel: std({ color: 0x9aa1a4, metalness: 0.9, roughness: 1, ...steel, normalScale: n(0.35) }),
    paint: std({ color: 0x454d50, metalness: 0.2, roughness: 0.55, normalMap: plasticGrain, normalScale: n(0.3) }),
    cabinet: std({ color: 0x717a7d, metalness: 0.2, roughness: 0.5, normalMap: plasticGrain, normalScale: n(0.3) }),
    teal: std({ color: 0x3f6d6a, metalness: 0.2, roughness: 0.55, normalMap: plasticGrain, normalScale: n(0.3) }),
    black: std({ color: 0x1d2021, roughness: 0.62, normalMap: plasticGrain, normalScale: n(0.4) }),
    rubber: std({ color: 0x24292a, roughness: 0.92, normalMap: rubber, normalScale: n(0.5) }),
    esd: std({ color: 0x263635, roughness: 0.9, normalMap: rubber, normalScale: n(0.22) }),
    white: std({ color: 0xc9cfd0, roughness: 0.6 }),
    card: std({ color: 0x8a7355, roughness: 0.95 }),
    wood: std({ ...wood([92, 66, 44], [142, 106, 72], 71), roughness: 1, normalScale: n(0.35) }),
    drawer: std({ color: 0x9fb0b2, roughness: 0.25, metalness: 0, transparent: true, opacity: 0.55 }),
    glass: std({ color: 0x0a0d0e, roughness: 0.08, metalness: 0.2 }),
    tube: std({ color: 0xffffff, emissive: 0xe8f1f2, emissiveIntensity: 1.6 }),
    bulb: std({ color: 0xffffff, emissive: 0xfff3df, emissiveIntensity: 5 }),
  }, { wall: PLASTER, ceiling: PLASTER, floor: { ...STONE, size: 2.6, bump: 0.12 } });
}

/** Only needed once you step outside. */
export function makeTownMaterials() {
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o);
  const n = (v: number) => new THREE.Vector2(v, v);
  const plaster = (c: [number, number, number], s: number) => std({ ...concrete(c, 34, s), roughness: 1, normalScale: n(0.18) });
  const tile = (g: string, i: string, s: string) => std({ map: azulejo(g, i, s), roughness: 0.22 });
  const setts = stones(12, 12, 0.07, 5, r => { const v = 96 + r * 52; return [v, v - 2, v - 7]; }, 0.35);
  const path = stones(20, 20, 0.05, 8, (r, u, v) => { const band = Math.abs(v - 0.5 - Math.sin(u * Math.PI * 2) * 0.17) < 0.1; const c = band ? 44 + r * 22 : 178 + r * 44; return [c, c - 2, c - 9]; }, 0.6);
  return weather({
    setts: std({ ...setts, roughness: 1, normalScale: n(0.9) }), path: std({ ...path, roughness: 1, normalScale: n(0.7) }),
    granite: std({ ...concrete([158, 154, 146], 80, 91), roughness: 1, normalScale: n(0.25) }),
    white: plaster([222, 218, 208], 41), ochre: plaster([205, 164, 98], 42), rose: plaster([190, 134, 116], 43), grey: plaster([164, 168, 166], 44),
    blueTile: tile('#e6e4da', '#2f5a94', '#d9a441'), greenTile: tile('#e4e6d6', '#3f7358', '#ecd9a0'),
    roof: std({ ...stones(16, 10, 0.03, 15, r => [150 + r * 40, 78 + r * 24, 52 + r * 16], 0.15), roughness: 1 }),
    pane: std({ color: 0x16202a, roughness: 0.06, metalness: 0.55 }),
    lit: std({ color: 0x8f8a7c, roughness: 0.25, emissive: 0xffc27a, emissiveIntensity: 0 }),
    iron: std({ color: 0x1b2022, roughness: 0.5, metalness: 0.5 }), door: std({ ...wood([38, 58, 48], [58, 84, 70], 77), roughness: 0.9, normalScale: n(0.3) }),
    redDoor: std({ ...wood([96, 32, 28], [126, 48, 40], 78), roughness: 0.9, normalScale: n(0.3) }),
    bark: std({ color: 0x5b4a3b, roughness: 1 }), soil: std({ color: 0x33271e, roughness: 1 }),
    floorboards: std({ ...wood([118, 82, 52], [176, 130, 86], 79, 6), roughness: 0.9, normalScale: n(0.4) }),
    warmWall: plaster([224, 214, 196], 45), shopTile: std({ ...stones(4, 4, 0.012, 21, r => { const v = 206 + r * 14; return [v, v, v - 4]; }, 0), roughness: 0.4 }),
    cloth: std({ color: 0x55707a, roughness: 1, normalMap: grain(63, 3), normalScale: n(0.7) }), linen: std({ color: 0xd8d4c8, roughness: 1, normalMap: grain(64, 2.4), normalScale: n(0.6) }),
    enamel: std({ color: 0xe4e6e3, roughness: 0.25 }), glow: std({ color: 0xffffff, emissive: 0xf4f7f4, emissiveIntensity: 1.7 }), shade: std({ color: 0xe8d6b4, roughness: 0.9, emissive: 0xffc98a, emissiveIntensity: 1.1 }),
  }, { setts: { ...STONE, size: 2.2, rough: 0.5 }, path: { ...STONE, size: 2, cracks: 0 }, granite: STONE, white: PLASTER, ochre: PLASTER, rose: PLASTER, grey: PLASTER, warmWall: PLASTER, blueTile: TILE, greenTile: TILE, roof: STONE, floorboards: TIMBER });
}
export type TownMaterials = ReturnType<typeof makeTownMaterials>;
export type Materials = ReturnType<typeof makeMaterials>;

/** Small dark studio for reflections: strips of light on a black room. */
export function makeEnvironment(gl: THREE.WebGLRenderer, outdoors = false) {
  const s = new THREE.Scene();
  const box = (c: number, i: number, p: number[], d: number[]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...(d as [number, number, number])), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }));
    m.position.set(p[0], p[1], p[2]); s.add(m);
  };
  if (outdoors) { box(0x9db4c4, 1.1, [0, 0, 0], [12, 8, 12]); box(0x5a5750, 0.7, [0, -3.8, 0], [11.9, 0.1, 11.9]); box(0xffeed0, 9, [3, 3, 4], [1.6, 1.2, 0.1]); box(0xb0a48e, 0.6, [0, -1.4, -5.8], [11.8, 3.4, 0.1]); box(0xb0a48e, 0.5, [0, -1.4, 5.9], [11.8, 3.4, 0.1]); }
  else {
  box(0x24292b, 1, [0, 0, 0], [12, 8, 12]);
  box(0xeaf2f3, 7, [0, 3.7, 0.5], [0.8, 0.1, 5]);
  box(0xfff0dc, 9, [-1.5, 2.4, -3], [1.3, 0.1, 0.9]);
  box(0x8fb4b2, 2, [-5.8, 0.5, -1], [0.1, 1.6, 2.2]);
  box(0x9fb1bb, 1.6, [5.8, 2.4, 1], [0.1, 0.8, 2.6]);
  }
  const pm = new THREE.PMREMGenerator(gl), t = pm.fromScene(s, 0.03).texture;
  pm.dispose();
  return t;
}
