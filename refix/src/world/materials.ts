import * as THREE from 'three';
import { brushed, concrete, grain } from './textures.ts';

export function makeMaterials() {
  const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o);
  const steel = brushed(5), rubber = grain(9, 1.6), plasticGrain = grain(21, 0.8);
  const n = (v: number) => new THREE.Vector2(v, v);
  return {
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
    wood: std({ color: 0x5d4c3a, roughness: 0.75, normalMap: steel.normalMap, normalScale: n(0.18) }),
    drawer: std({ color: 0x9fb0b2, roughness: 0.25, metalness: 0, transparent: true, opacity: 0.55 }),
    glass: std({ color: 0x0a0d0e, roughness: 0.08, metalness: 0.2 }),
    tube: std({ color: 0xffffff, emissive: 0xe8f1f2, emissiveIntensity: 1.6 }),
    bulb: std({ color: 0xffffff, emissive: 0xfff3df, emissiveIntensity: 5 }),
  };
}
export type Materials = ReturnType<typeof makeMaterials>;

/** Small dark studio for reflections: strips of light on a black room. */
export function makeEnvironment(gl: THREE.WebGLRenderer) {
  const s = new THREE.Scene();
  const box = (c: number, i: number, p: number[], d: number[]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(...(d as [number, number, number])), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }));
    m.position.set(p[0], p[1], p[2]); s.add(m);
  };
  box(0x24292b, 1, [0, 0, 0], [12, 8, 12]);
  box(0xeaf2f3, 7, [0, 3.7, 0.5], [0.8, 0.1, 5]);
  box(0xfff0dc, 9, [-1.5, 2.4, -3], [1.3, 0.1, 0.9]);
  box(0x8fb4b2, 2, [-5.8, 0.5, -1], [0.1, 1.6, 2.2]);
  box(0x9fb1bb, 1.6, [5.8, 2.4, 1], [0.1, 0.8, 2.6]);
  const pm = new THREE.PMREMGenerator(gl), t = pm.fromScene(s, 0.03).texture;
  pm.dispose();
  return t;
}
