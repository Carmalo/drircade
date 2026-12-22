import * as THREE from 'three';
import { boxAt, type Box } from '../engine/collision.ts';
import { FOODS, FOOD_IDS, type FoodId } from '../sim/life.ts';
import { StaticBuilder } from './builder.ts';
import { dayK, type Lights } from './lights.ts';
import type { Materials, TownMaterials } from './materials.ts';
import type { Place } from './place.ts';
import { canvasTexture } from './textures.ts';

type V3 = [number, number, number];
const shell = (b: StaticBuilder, c: Box[], X: number, Z: number, H: number, floor: THREE.Material, wall: THREE.Material, ceil: THREE.Material, tile: number) => {
  b.box(floor, [X * 2, 0.1, Z * 2], [0, -0.05, 0], { tile }); b.box(ceil, [X * 2, 0.1, Z * 2], [0, H + 0.05, 0]);
  for (const s of [-1, 1]) { b.box(wall, [X * 2 + 0.4, H, 0.2], [0, H / 2, s * (Z + 0.1)], { tile: 2 }); b.box(wall, [0.2, H, Z * 2], [s * (X + 0.1), H / 2, 0], { tile: 2 }); }
  c.push({ x0: -X - 1, x1: X + 1, y0: 0, y1: H, z0: -Z - 1, z1: -Z }, { x0: -X - 1, x1: X + 1, y0: 0, y1: H, z0: Z, z1: Z + 1 }, { x0: -X - 1, x1: -X, y0: 0, y1: H, z0: -Z, z1: Z }, { x0: X, x1: X + 1, y0: 0, y1: H, z0: -Z, z1: Z });
};

/** What a product looks like on the shelf. */
function pack(id: FoodId): { geo: THREE.BufferGeometry; w: number; h: number; d: number } {
  const cyl = (r: number, h: number, r2 = r) => ({ geo: new THREE.CylinderGeometry(r2, r, h, 20).translate(0, h / 2, 0), w: r * 2.1, h, d: r * 2.1 });
  const box = (w: number, h: number, d: number) => ({ geo: new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), w: w * 1.06, h, d: d * 1.05 });
  const lathe = (p: number[][]) => { const geo = new THREE.LatheGeometry(p.map(q => new THREE.Vector2(q[0], q[1])), 22), r = Math.max(...p.map(q => q[0])); return { geo, w: r * 2.1, h: p[p.length - 1][1], d: r * 2.1 }; };
  switch (id) {
    case 'bread': return { geo: new THREE.SphereGeometry(0.055, 18, 12).scale(1.35, 0.72, 0.9).translate(0, 0.035, 0), w: 0.15, h: 0.08, d: 0.1 };
    case 'apple': return lathe([[0, 0.008], [0.018, 0], [0.036, 0.018], [0.041, 0.04], [0.034, 0.062], [0.014, 0.071], [0, 0.062]]);
    case 'nata': return cyl(0.03, 0.026, 0.041);
    case 'sandwich': { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.13, 0); s.lineTo(0, 0.13); s.closePath(); return { geo: new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: false }).translate(-0.05, 0, -0.035), w: 0.15, h: 0.13, d: 0.08 }; }
    case 'soup': return cyl(0.037, 0.105); case 'noodles': return cyl(0.036, 0.105, 0.048); case 'chocolate': return box(0.075, 0.016, 0.155);
    case 'water': return lathe([[0, 0], [0.042, 0], [0.045, 0.02], [0.041, 0.1], [0.045, 0.11], [0.045, 0.2], [0.03, 0.245], [0.014, 0.275], [0.014, 0.3], [0, 0.3]]);
    case 'juice': return box(0.09, 0.2, 0.07); case 'coffee': return cyl(0.029, 0.15);
  }
}
function wrapper(id: FoodId) {
  const f = FOODS[id];
  if (id === 'bread' || id === 'apple' || id === 'nata') return new THREE.MeshStandardMaterial({ color: f.colour, roughness: id === 'apple' ? 0.3 : 0.8 });
  if (id === 'water') return new THREE.MeshPhysicalMaterial({ color: 0xbfe0ee, roughness: 0.08, transparent: true, opacity: 0.5, clearcoat: 1 });
  const t = canvasTexture(512, 256, g => {
    g.fillStyle = f.colour; g.fillRect(0, 0, 512, 256); g.fillStyle = 'rgba(255,255,255,.9)'; for (const x of [0, 256]) { g.fillRect(x + 28, 66, 200, 112); }
    g.fillStyle = '#20282a'; g.font = '600 40px Geist, sans-serif'; g.textAlign = 'center'; const [a, ...rest] = f.name.split(' '); for (const x of [128, 384]) { g.fillText(a, x, 114); g.font = '500 30px Geist, sans-serif'; g.fillText(rest.join(' '), x, 152); g.font = '600 40px Geist, sans-serif'; }
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 214, 512, 12);
  });
  return new THREE.MeshStandardMaterial({ map: t, roughness: id === 'soup' || id === 'coffee' ? 0.3 : 0.55, metalness: id === 'coffee' ? 0.4 : 0 });
}

export interface MarketHooks { take(id: FoodId): void; basket(id: FoodId): number; till(): void; tillLabel(): string; leave(): void }

export function buildMarket(m: Materials, w: TownMaterials, L: Lights, on: MarketHooks): Place {
  const group = new THREE.Group(), b = new StaticBuilder(), colliders: Box[] = [], X = 3.6, Z = 2.9, H = 2.8;
  const place: Place = { id: 'market', group, colliders, fixtures: [], light() {
    L.reset(); L.key.position.set(0.2, 2.7, 0); L.key.target.position.set(0.2, 0, 0.1); L.key.color.setHex(0xf6f7f2); L.key.intensity = 30;
    L.a.position.set(-2.4, 2.4, 1.2); L.b.position.set(2.4, 2.4, -1.2); L.a.color.setHex(0xf6f7f2); L.b.color.setHex(0xf6f7f2); L.a.intensity = 5; L.b.intensity = 5;
    L.hemi.color.setHex(0xf0f2ee); L.hemi.groundColor.setHex(0xb0aa9c); L.hemi.intensity = 1.05;
  } };
  shell(b, colliders, X, Z, H, w.shopTile, w.white, m.white, 1.6);
  for (const x of [-1.8, 0, 1.8]) for (const z of [-1.5, 1.2]) { b.box(w.enamel, [1.24, 0.03, 0.34], [x, H - 0.015, z]); b.box(w.glow, [1.18, 0.006, 0.28], [x, H - 0.033, z]); }
  b.box(w.door, [X * 2, 0.12, 0.012], [0, 2.35, -Z + 0.006]); b.box(w.door, [0.012, 0.12, Z * 2], [X - 0.006, 2.35, 0]); b.box(w.door, [0.012, 0.12, Z * 2], [-X + 0.006, 2.35, 0]);
  const stock = (id: FoodId, x: number, y: number, z: number, width: number, depth: number, rows: number, ry: number, gap = 0.32) => {
    const p = pack(id), nx = Math.max(1, Math.floor(width / p.w)), nz = Math.max(1, Math.min(4, Math.floor(depth / p.d))), loose = id === 'bread' || id === 'apple' || id === 'nata';
    const layers = Math.max(1, Math.min(rows, loose ? 2 : id === 'chocolate' ? 5 : 1)), im = new THREE.InstancedMesh(p.geo, wrapper(id), nx * nz * layers), o = new THREE.Object3D();
    let i = 0;
    for (let k = 0; k < layers; k++) for (let a = 0; a < nx; a++) for (let c = 0; c < nz; c++) {
      const u = (a - (nx - 1) / 2) * p.w, v = depth / 2 - (c + 0.5) * p.d, j = Math.sin(i * 47.3) * 0.5;
      o.position.set(x + u * Math.cos(ry) + v * Math.sin(ry), y + k * p.h * 0.95, z - u * Math.sin(ry) + v * Math.cos(ry)); o.rotation.set(0, ry + j * (loose ? 6 : 0.12) + (id === 'soup' || id === 'noodles' ? Math.PI * 0.5 : 0), 0); o.updateMatrix(); im.setMatrixAt(i++, o.matrix);
    }
    im.castShadow = im.receiveShadow = true; group.add(im);
    const f = FOODS[id], t = canvasTexture(360, 90, g => { g.fillStyle = '#f1eedf'; g.fillRect(0, 0, 360, 90); g.fillStyle = '#1f2829'; g.font = '500 32px Geist, sans-serif'; g.fillText(f.name, 14, 56); g.font = '600 38px Geist, sans-serif'; g.textAlign = 'right'; g.fillText(`€${f.price.toFixed(2)}`, 346, 58); });
    const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.05), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }));
    tag.position.set(x + (depth / 2 + 0.012) * Math.sin(ry), y - 0.03, z + (depth / 2 + 0.012) * Math.cos(ry)); tag.rotation.y = ry; group.add(tag);
    const a = Math.abs(Math.sin(ry)) > 0.5;
    place.fixtures.push({ id: `food-${id}`, box: boxAt(x, y - 0.03 + gap / 2, z, a ? depth + 0.05 : width, gap, a ? width : depth + 0.05), label: () => { const n = on.basket(id); return `${f.name}, €${f.price.toFixed(2)}${n ? ` (${n} in basket)` : ''}`; }, use: () => on.take(id) });
  };
  // Shelving along the back wall, a gondola in the middle, a chiller on the east side
  const rack = (x: number, z: number, len: number, ry: number, ids: FoodId[][]) => {
    const c = Math.cos(ry), s = Math.sin(ry), at = (u: number, y: number, v: number): V3 => [x + u * c + v * s, y, z - u * s + v * c];
    b.box(w.enamel, [len, 1.75, 0.03], at(0, 0.875, -0.2), { rot: [0, ry, 0] });
    for (const e of [-1, 1]) b.box(w.enamel, [0.03, 1.75, 0.42], at(e * len / 2, 0.875, 0), { rot: [0, ry, 0] });
    ids.forEach((row, k) => { const y = 0.22 + k * 0.5; b.box(w.enamel, [len, 0.025, 0.42], at(0, y, 0), { rot: [0, ry, 0] }); b.box(w.door, [len, 0.05, 0.008], at(0, y - 0.01, 0.213), { rot: [0, ry, 0] }); row.forEach((id, i) => { const cell = len / row.length, p = at((i + 0.5) * cell - len / 2, y + 0.013, 0); stock(id, p[0], p[1], p[2], cell - 0.08, 0.38, 2, ry, 0.47); }); });
    const a = Math.abs(s) > 0.5; colliders.push(boxAt(x, 0.88, z, a ? 0.42 : len, 1.76, a ? len : 0.42));
  };
  rack(-1.4, -Z + 0.22, 3.4, 0, [['noodles', 'soup'], ['soup', 'noodles'], ['chocolate', 'coffee']]);
  rack(-0.5, 0.25, 2.6, 0, [['juice', 'coffee'], ['chocolate', 'juice'], ['noodles', 'chocolate']]); rack(-0.5, -0.19, 2.6, Math.PI, [['soup', 'noodles'], ['coffee', 'juice'], ['juice', 'soup']]);
  // Chiller
  b.box(w.enamel, [0.62, 2, 2.4], [X - 0.31, 1, -0.9], { r: 0.01 }); b.box(w.glow, [0.01, 1.7, 2.2], [X - 0.625, 1.02, -0.9]);
  colliders.push(boxAt(X - 0.36, 1, -0.9, 0.75, 2, 2.4));
  (['water', 'juice', 'sandwich', 'water'] as FoodId[]).forEach((id, k) => { b.box(m.steel, [0.16, 0.01, 2.2], [X - 0.7, 0.26 + k * 0.42, -0.9]); stock(id, X - 0.7, 0.268 + k * 0.42, -0.9, 2.1, 0.15, 1, -Math.PI / 2, 0.41); });
  for (const z of [-2, 0.2]) b.box(m.steel, [0.18, 2, 0.03], [X - 0.7, 1, z]);
  // Bakery and fruit
  b.box(m.wood, [1.7, 0.82, 0.62], [-2.5, 0.41, 1.95], { r: 0.01, tile: 0.8 }); colliders.push(boxAt(-2.5, 0.45, 1.95, 1.7, 0.9, 0.62));
  (['bread', 'nata', 'apple'] as FoodId[]).forEach((id, i) => { const x = -3.07 + i * 0.57; b.box(m.wood, [0.53, 0.02, 0.52], [x, 0.84, 1.95], { tile: 0.5 }); for (const s of [-1, 1]) { b.box(m.wood, [0.53, 0.07, 0.02], [x, 0.87, 1.95 + s * 0.25], { tile: 0.5 }); b.box(m.wood, [0.02, 0.07, 0.52], [x + s * 0.255, 0.87, 1.95], { tile: 0.5 }); } stock(id, x, 0.852, 1.95, 0.48, 0.46, 2, Math.PI); });
  // Self checkout
  b.box(w.enamel, [1.1, 0.86, 0.5], [1.3, 0.43, 1.75], { r: 0.012 }); b.box(m.steel, [0.5, 0.012, 0.42], [1.05, 0.866, 1.75], { tile: 0.2 }); b.box(m.black, [0.04, 0.4, 0.04], [1.62, 1.05, 1.75]); colliders.push(boxAt(1.3, 0.5, 1.75, 1.1, 1, 0.5));
  b.box(m.black, [0.4, 0.28, 0.03], [1.58, 1.32, 1.72], { r: 0.008, rot: [0.15, Math.PI, 0] });
  const scr = canvasTexture(400, 270, g => { g.fillStyle = '#eef1ec'; g.fillRect(0, 0, 400, 270); g.fillStyle = '#2c4a3d'; g.fillRect(0, 0, 400, 62); g.fillStyle = '#eef1ec'; g.font = '600 32px Geist, sans-serif'; g.fillText('Self checkout', 20, 42); g.fillStyle = '#20282a'; g.font = '500 28px Geist, sans-serif'; g.fillText('Place your basket', 20, 128); g.fillText('here to pay', 20, 164); });
  const sm = new THREE.Mesh(new THREE.PlaneGeometry(0.37, 0.25), new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffffff, emissiveMap: scr, emissiveIntensity: 0.8 })); sm.position.set(1.58, 1.32, 1.702); sm.rotation.set(-0.15, Math.PI, 0, 'YXZ'); group.add(sm);
  place.fixtures.push({ id: 'till', box: boxAt(1.3, 1.05, 1.75, 1.15, 0.9, 0.55), label: on.tillLabel, use: on.till });
  // Door
  for (const s of [-1, 1]) b.box(w.pane, [0.8, 2.15, 0.03], [0.1 + s * 0.41, 1.08, Z - 0.02]); b.box(m.steel, [1.75, 0.08, 0.08], [0.1, 2.2, Z - 0.03]); for (const s of [-0.86, 0, 0.86]) b.box(m.steel, [0.05, 2.2, 0.06], [0.1 + s, 1.1, Z - 0.03]); b.box(m.rubber, [1.5, 0.01, 0.8], [0.1, 0.005, Z - 0.5]);
  place.fixtures.push({ id: 'exit', box: boxAt(0.1, 1.1, Z, 1.7, 2.2, 0.16), label: () => 'Go out to the street', use: on.leave });
  b.flush(group);
  return place;
}

export interface HomeHooks { sleep(): void; sleepLabel(): string; tap(): void; leave(): void; bag(): void }

export function buildHome(m: Materials, w: TownMaterials, L: Lights, on: HomeHooks): Place & { setTime(min: number): void } {
  const group = new THREE.Group(), b = new StaticBuilder(), colliders: Box[] = [], X = 2.5, Z = 2.1, H = 2.6;
  shell(b, colliders, X, Z, H, w.floorboards, w.warmWall, m.white, 1.5);
  for (const s of [-1, 1]) { b.box(w.enamel, [X * 2, 0.1, 0.015], [0, 0.05, s * (Z - 0.008)]); b.box(w.enamel, [0.015, 0.1, Z * 2], [s * (X - 0.008), 0.05, 0]); }
  // Bed
  b.box(m.wood, [1.05, 0.26, 2], [X - 0.6, 0.17, -Z + 1.05], { r: 0.015, tile: 0.7 }); b.box(m.wood, [1.05, 0.85, 0.05], [X - 0.6, 0.45, -Z + 0.04], { r: 0.015, tile: 0.7 });
  b.box(w.linen, [0.98, 0.2, 1.92], [X - 0.6, 0.39, -Z + 1.06], { r: 0.06, tile: 0.4 }); b.box(w.cloth, [1.06, 0.1, 1.36], [X - 0.6, 0.485, -Z + 1.36], { r: 0.048, tile: 0.4 }); b.box(w.linen, [1.07, 0.06, 0.26], [X - 0.6, 0.522, -Z + 0.74], { r: 0.028, tile: 0.4 });
  b.box(w.linen, [0.64, 0.15, 0.4], [X - 0.6, 0.55, -Z + 0.32], { r: 0.072, tile: 0.4, rot: [0.16, 0.05, 0] }); colliders.push(boxAt(X - 0.6, 0.35, -Z + 1.05, 1.05, 0.7, 2.05));
  b.box(m.wood, [0.4, 0.46, 0.36], [X - 1.38, 0.23, -Z + 0.2], { r: 0.008, tile: 0.5 }); b.box(m.black, [0.34, 0.004, 0.002], [X - 1.38, 0.3, -Z + 0.381]); colliders.push(boxAt(X - 1.38, 0.23, -Z + 0.2, 0.4, 0.46, 0.36));
  b.cyl(m.teal, 0.05, 0.16, [X - 1.38, 0.54, -Z + 0.19], { r2: 0.03 }); b.add(w.shade, new THREE.CylinderGeometry(0.07, 0.12, 0.16, 28, 1, true), [X - 1.38, 0.7, -Z + 0.19]);
  // Kitchen run along the west wall
  b.box(w.door, [0.58, 0.84, 1.9], [-X + 0.3, 0.44, -Z + 1.65], { tile: 0.8 }); b.box(w.granite, [0.62, 0.035, 1.94], [-X + 0.31, 0.88, -Z + 1.65], { r: 0.005, tile: 0.6 }); colliders.push(boxAt(-X + 0.31, 0.45, -Z + 1.65, 0.62, 0.9, 1.94));
  for (let i = 0; i < 4; i++) { b.box(w.enamel, [0.012, 0.7, 0.44], [-X + 0.594, 0.44, -Z + 0.94 + i * 0.475], { r: 0.004 }); b.box(m.steel, [0.02, 0.012, 0.13], [-X + 0.61, 0.72, -Z + 0.94 + i * 0.475]); }
  b.box(w.blueTile, [0.012, 0.56, 1.94], [-X + 0.007, 1.18, -Z + 1.65], { tile: 0.3 }); b.box(m.wood, [0.24, 0.03, 1.5], [-X + 0.13, 1.6, -Z + 1.65], { tile: 0.5 });
  for (const [i, c] of [m.teal, w.enamel, w.rose, m.teal, w.enamel].entries()) b.cyl(c, 0.038, 0.09, [-X + 0.13, 1.66, -Z + 1.1 + i * 0.13], { r2: 0.042 });
  for (let i = 0; i < 3; i++) b.cyl(w.enamel, 0.1, 0.012, [-X + 0.13, 1.622 + i * 0.014, -Z + 2.1], { seg: 32 });
  b.box(m.black, [0.4, 0.008, 0.46], [-X + 0.31, 0.9, -Z + 1.08]); for (const z of [-0.11, 0.11]) b.cyl(m.steel, 0.07, 0.004, [-X + 0.31, 0.906, -Z + 1.08 + z], { seg: 32 });
  b.box(m.steel, [0.38, 0.012, 0.5], [-X + 0.31, 0.899, -Z + 2.12], { tile: 0.2 }); b.box(m.black, [0.3, 0.004, 0.4], [-X + 0.32, 0.907, -Z + 2.12]); b.rod(m.steel, 0.012, [-X + 0.12, 0.9, -Z + 2.12], [-X + 0.12, 1.12, -Z + 2.12]); b.rod(m.steel, 0.011, [-X + 0.12, 1.12, -Z + 2.12], [-X + 0.3, 1.1, -Z + 2.12]); b.rod(m.steel, 0.01, [-X + 0.3, 1.1, -Z + 2.12], [-X + 0.3, 1.06, -Z + 2.12]);
  // Fridge
  b.box(w.enamel, [0.6, 1.7, 0.6], [-X + 0.31, 0.86, -Z + 0.32], { r: 0.03 }); b.box(m.black, [0.004, 0.006, 0.58], [-X + 0.612, 1.2, -Z + 0.32]); for (const [y, h] of [[1.42, 0.24], [0.94, 0.34]]) b.box(m.steel, [0.025, h, 0.018], [-X + 0.63, y, -Z + 0.55], { r: 0.005 }); colliders.push(boxAt(-X + 0.31, 0.86, -Z + 0.32, 0.62, 1.72, 0.62));
  // Table, two chairs, sofa, rug, pictures
  b.cyl(m.wood, 0.42, 0.03, [-0.75, 0.735, 0.85], { seg: 48 }); b.cyl(m.black, 0.03, 0.7, [-0.75, 0.37, 0.85]); b.cyl(m.black, 0.24, 0.02, [-0.75, 0.012, 0.85], { seg: 32 }); colliders.push(boxAt(-0.75, 0.38, 0.85, 0.62, 0.76, 0.62));
  b.cyl(w.enamel, 0.11, 0.014, [-0.62, 0.757, 0.78], { r2: 0.13, seg: 32 }); b.cyl(m.teal, 0.035, 0.085, [-0.9, 0.793, 0.95], { r2: 0.04 });
  for (const [x, ry] of [[-1.3, 1.7], [-0.22, -1.4]]) { const c = Math.cos(ry), s = Math.sin(ry); b.box(m.wood, [0.38, 0.03, 0.38], [x, 0.45, 0.85], { r: 0.01, tile: 0.4, rot: [0, ry, 0] }); b.box(m.wood, [0.36, 0.2, 0.02], [x - s * 0.17, 0.76, 0.85 - c * 0.17], { r: 0.008, tile: 0.4, rot: [0, ry, 0] }); for (const u of [-1, 1]) for (const v of [-1, 1]) b.rod(m.wood, 0.013, [x + u * 0.16 * c + v * 0.16 * s, 0, 0.85 - u * 0.16 * s + v * 0.16 * c], [x + u * 0.16 * c + v * 0.16 * s, v < 0 ? 0.84 : 0.44, 0.85 - u * 0.16 * s + v * 0.16 * c]); colliders.push(boxAt(x, 0.3, 0.85, 0.38, 0.6, 0.38)); }
  b.box(w.cloth, [0.8, 0.22, 1.5], [X - 0.45, 0.25, 1.15], { r: 0.05, tile: 0.4 }); b.box(w.cloth, [0.2, 0.55, 1.5], [X - 0.13, 0.5, 1.15], { r: 0.07, tile: 0.4 }); for (const s of [-1, 1]) { b.box(w.cloth, [0.8, 0.4, 0.16], [X - 0.45, 0.36, 1.15 + s * 0.74], { r: 0.06, tile: 0.4 }); b.box(w.cloth, [0.62, 0.13, 0.64], [X - 0.52, 0.41, 1.15 + s * 0.33], { r: 0.055, tile: 0.4 }); } b.box(w.rose, [0.12, 0.36, 0.36], [X - 0.3, 0.6, 0.75], { r: 0.055, rot: [0, 0.2, -0.3] }); colliders.push(boxAt(X - 0.42, 0.35, 1.15, 0.84, 0.7, 1.66));
  b.box(w.linen, [1.5, 0.014, 1.1], [0.75, 0.007, 0.35], { r: 0.006, tile: 0.3 });
  for (const [z, hh, c] of [[1.45, 0.42, w.ochre], [0.92, 0.3, w.blueTile]] as const) { b.box(m.black, [0.02, hh + 0.05, 0.36], [X - 0.012, 1.55, z]); b.box(c, [0.006, hh, 0.31], [X - 0.024, 1.55, z], { tile: 0.3 }); }
  // Window over the table and the front door, south wall
  const sky = new THREE.MeshBasicMaterial({ color: 0xffffff }), pane = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.15), sky); pane.position.set(-0.75, 1.55, Z - 0.004); pane.rotation.y = Math.PI; group.add(pane);
  for (const s of [-1, 0, 1]) b.box(w.enamel, [0.05, 1.2, 0.05], [-0.75 + s * 0.55, 1.55, Z - 0.02]); for (const s of [-1, 0.35, 1]) b.box(w.enamel, [1.15, 0.05, 0.05], [-0.75, 1.55 + s * 0.58, Z - 0.02]); b.box(w.enamel, [1.3, 0.04, 0.16], [-0.75, 0.94, Z - 0.08]);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) b.cyl(w.linen, 0.032, 1.75, [-0.75 + s * (0.62 + i * 0.05), 1.35, Z - 0.09 - (i % 2) * 0.02]); b.rod(m.black, 0.01, [-1.7, 2.24, Z - 0.1], [0.2, 2.24, Z - 0.1]);
  b.box(w.redDoor, [0.88, 2.05, 0.05], [0.95, 1.03, Z - 0.01], { tile: 0.9 }); for (const s of [-1, 1]) b.box(w.enamel, [0.08, 2.1, 0.07], [0.95 + s * 0.48, 1.05, Z - 0.02]); b.box(w.enamel, [1.04, 0.08, 0.07], [0.95, 2.1, Z - 0.02]); b.cyl(m.steel, 0.026, 0.06, [0.6, 1.02, Z - 0.05], { rot: [Math.PI / 2, 0, 0] }); b.box(m.rubber, [0.7, 0.012, 0.42], [0.95, 0.006, Z - 0.3]);
  // Pendant over the table
  b.rod(m.black, 0.003, [-0.75, H, 0.85], [-0.75, 1.95, 0.85]); b.add(w.shade, new THREE.CylinderGeometry(0.05, 0.19, 0.17, 32, 1, true), [-0.75, 1.87, 0.85]);
  w.shade.side = THREE.DoubleSide;
  b.flush(group);
  return {
    id: 'home', group, colliders,
    fixtures: [
      { id: 'bed', box: boxAt(X - 0.6, 0.42, -Z + 1.05, 1.1, 0.5, 2.1), label: on.sleepLabel, use: on.sleep },
      { id: 'tap', box: boxAt(-X + 0.3, 1, -Z + 2.12, 0.6, 0.35, 0.55), label: () => 'Drink from the tap', use: on.tap },
      { id: 'fridge', box: boxAt(-X + 0.31, 0.86, -Z + 0.32, 0.66, 1.72, 0.66), label: () => 'Get something to eat', use: on.bag },
      { id: 'exit', box: boxAt(0.95, 1.05, Z, 0.95, 2.1, 0.16), label: () => 'Go out to the street', use: on.leave },
    ],
    setTime(min) { const k = dayK(min); sky.color.setRGB(0.012 + 0.75 * k, 0.018 + 0.85 * k, 0.04 + 0.95 * k); },
    light(min) {
      const k = dayK(min); L.reset(); this.setTime(min);
      L.key.position.set(-0.75, 1.84, 0.85); L.key.target.position.set(-0.75, 0, 0.8); L.key.color.setHex(0xffd9a8); L.key.intensity = 6;
      L.a.position.set(X - 1.38, 0.78, -Z + 0.28); L.a.color.setHex(0xffc48a); L.a.intensity = 1.5; L.b.position.set(-0.75, 1.7, Z - 0.35); L.b.color.setHex(0xc6d8e4); L.b.intensity = 0.05 + 5 * k;
      L.hemi.color.setHex(0xffeedd); L.hemi.groundColor.setHex(0x9a7f62); L.hemi.intensity = 0.5 + 0.75 * k;
    },
  };
}
export { FOOD_IDS };
