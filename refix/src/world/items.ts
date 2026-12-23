// Things that can be picked up in first person, and the fixed things you can use.
import * as THREE from 'three';
import { boxAt, rayBox, supportBelow, type Box } from '../engine/collision.ts';
import type { Materials } from './materials.ts';
import { canvasTexture } from './textures.ts';
import { ROOM, SEAT } from './workshop.ts';

/** The intake shelf, where finished work goes back. */
export const onShelf = (i: Item) => i.where === 'world' && Math.abs(i.x + 0.35) < 0.36 && i.z > ROOM.z - 0.4 && Math.abs(i.y - 1.0125) < 0.05;

import { info, isGadget, noun, partName, type AnyModel } from '../repair/catalog.ts';
import { GADGETS } from '../repair/gadgets.ts';
import type { Grade } from '../repair/model.ts';
import type { Order } from '../sim/life.ts';

export type ItemKind = 'phone' | 'bag' | 'mug' | 'box' | 'delivery';
export interface Item { id: string; kind: ItemKind; where: 'world' | 'hand' | 'bench' | 'away'; x: number; y: number; z: number; yaw: number; part?: string; model?: AnyModel; grade?: Grade; order?: Order }
const SPEC: Record<ItemKind, { name: string; w: number; h: number; d: number }> = {
  phone: { name: 'phone', w: 0.078, h: 0.0095, d: 0.158 },
  bag: { name: 'port assembly bag', w: 0.09, h: 0.006, d: 0.12 },
  delivery: { name: 'delivery', w: 0.32, h: 0.2, d: 0.24 },
  mug: { name: 'mug', w: 0.085, h: 0.095, d: 0.085 },
  box: { name: 'parcel', w: 0.24, h: 0.15, d: 0.18 },
};

/** How big it is, in metres. */
function size(i: Item) {
  if (i.kind !== 'phone' || !i.model || !isGadget(i.model)) return SPEC[i.kind];
  const { body: b, k } = GADGETS[i.model]; return { name: noun(i.model), w: b.w * k / 1000, h: (b.h + 2) * k / 1000, d: b.l * k / 1000 };
}

export interface Fixture { id: string; box: Box; label: () => string; use: () => void; /** False shows the label without a key. */ can?: () => boolean }
export type Focus = { k: 'item'; item: Item } | { k: 'fixture'; f: Fixture } | null;

export const startItems = (): Item[] => [
  { id: 'phone', kind: 'phone', where: 'world', x: -0.42, y: 1.0125, z: ROOM.z - 0.18, yaw: 1.35 },
  { id: 'mug', kind: 'mug', where: 'world', x: -1.75, y: 0.75, z: 0.08, yaw: 0.6 },
  { id: 'box', kind: 'box', where: 'world', x: 1.95, y: 0, z: 0.75, yaw: 0.25 },
];

export class Items {
  list: Item[] = [];
  readonly root = new THREE.Group();
  private mesh = new Map<string, THREE.Object3D>();
  private fall = new Map<string, number>();
  private phone = new THREE.Group();
  private gadget: THREE.Group;
  private m: Materials;
  private boxes: Box[];
  onLand: () => void = () => {};
  moved = false;

  constructor(phone: THREE.Group, gadget: THREE.Group, m: Materials, boxes: Box[]) {
    this.m = m; this.boxes = boxes;
    this.phone.scale.setScalar(0.001); this.phone.add(phone, gadget); this.gadget = gadget; gadget.visible = false;
  }

  load(list: Item[]) {
    for (const o of this.mesh.values()) o.removeFromParent();
    this.mesh.clear(); this.fall.clear();
    this.list = list;
    for (const i of list) {
      if (this.buried(i)) { const home = startItems().find(q => q.kind === i.kind) ?? startItems()[0]; Object.assign(i, { x: home.x, y: home.y, z: home.z }); }
      this.build(i);
    }
    this.place();
  }
  private build(i: Item) {
    const o = i.kind === 'phone' ? this.phone : this.model(i);
    this.mesh.set(i.id, o); this.root.add(o);
  }
  add(i: Item) { this.list.push(i); this.build(i); this.place(); }
  remove(i: Item) { this.list.splice(this.list.indexOf(i), 1); this.mesh.get(i.id)?.removeFromParent(); this.mesh.delete(i.id); }
  /** What the customer brought in: a phone, or something else entirely. */
  setModel(id: AnyModel) {
    const i = this.phoneItem, g = isGadget(id); i.model = id;
    this.phone.children[0].visible = !g; this.gadget.visible = g; if (g) this.gadget.scale.setScalar(GADGETS[id].k);
  }
  get held() { return this.list.find(i => i.where === 'hand'); }
  get phoneItem() { return this.list.find(i => i.kind === 'phone')!; }

  private model(i: Item) {
    const kind = i.kind, g = new THREE.Group(), s = size(i), m = this.m;
    const put = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    if (kind === 'mug') {
      put(new THREE.LatheGeometry([[0, 0], [0.036, 0], [0.04, 0.004], [0.04, 0.095], [0.0365, 0.095], [0.0365, 0.008], [0, 0.008]].map(p => new THREE.Vector2(p[0], p[1])), 40), m.teal);
      put(new THREE.TorusGeometry(0.024, 0.005, 10, 24, Math.PI).rotateZ(-Math.PI / 2), m.teal, 0.04, 0.05); put(new THREE.CircleGeometry(0.036, 30).rotateX(-Math.PI / 2), m.black, 0, 0.078);
    } else if (kind === 'box' || kind === 'delivery') {
      put(new THREE.BoxGeometry(s.w, s.h, s.d), m.card, 0, s.h / 2); put(new THREE.BoxGeometry(s.w + 0.001, 0.001, 0.045), m.wood, 0, s.h); put(new THREE.PlaneGeometry(0.08, 0.055).rotateX(-Math.PI / 2), m.white, 0.06, s.h + 0.0008, 0.05);
    } else {
      const t = canvasTexture(256, 340, c => { c.fillStyle = '#727b80'; c.fillRect(0, 0, 256, 340); c.fillStyle = '#dfe4e4'; c.fillRect(28, 40, 200, 92); c.fillStyle = '#1b2224'; c.font = '500 30px "Geist Mono", monospace'; c.fillText(info(i.model ?? 'x1').name, 44, 80); c.font = '500 22px "Geist Mono", monospace'; c.fillText(partName(i.model ?? 'x1', i.part ?? 'port').slice(0, 14), 44, 114); });
      put(new THREE.BoxGeometry(s.w, 0.004, s.d), new THREE.MeshStandardMaterial({ map: t, metalness: 0.55, roughness: 0.35 }), 0, 0.002);
    }
    return g;
  }

  /** Stuck inside a cabinet or bench, where it can't be seen or reached. */
  private buried(i: Item) {
    const y = i.y + size(i).h / 2;
    return i.where === 'world' && this.boxes.some(b => i.x > b.x0 && i.x < b.x1 && i.z > b.z0 && i.z < b.z1 && y > b.y0 && y < b.y1);
  }
  /** Plain words for where something was left. */
  whereIs(i: Item) {
    if (onShelf(i)) return 'on the intake shelf by the door';
    if (i.y < 0.1) return 'on the floor';
    if (i.x < -1.5 && i.z < 0.3) return 'on the computer desk';
    if (i.x < -1.8) return 'on the storage shelves';
    if (i.x > ROOM.x1 - 0.6) return 'on the parts cabinet';
    return i.z < -1.1 ? 'on the workbench, but not on the green mat' : 'somewhere in the workshop';
  }

  hitbox(i: Item): Box {
    const s = size(i), a = Math.abs(Math.cos(i.yaw)), b = Math.abs(Math.sin(i.yaw)), pad = 0.02;
    return boxAt(i.x, i.y + s.h / 2 + 0.01, i.z, s.w * a + s.d * b + pad, s.h + pad, s.w * b + s.d * a + pad);
  }
  name(i: Item) { return i.kind === 'bag' ? `${info(i.model ?? 'x1').name} ${partName(i.model ?? 'x1', i.part ?? 'port').toLowerCase()}` : size(i).name; }

  focus(o: THREE.Vector3, d: THREE.Vector3, fixtures: Fixture[], walls = this.boxes, loose = true, reach = 1.75): Focus {
    let wall = reach;
    for (const b of walls) wall = Math.min(wall, rayBox(o, d, b).t + 0.06);
    let best: Focus = null, bt = wall;
    if (loose) for (const i of this.list) if (i.where === 'world') { const t = rayBox(o, d, this.hitbox(i)).t; if (t < bt) { bt = t; best = { k: 'item', item: i }; } }
    if (best) return best;
    for (const f of fixtures) { const t = rayBox(o, d, f.box).t; if (t < bt) { bt = t; best = { k: 'fixture', f }; } }
    return best;
  }

  /** Where a held item would go: on the surface you look at, else dropped in front of you. */
  dropPoint(o: THREE.Vector3, d: THREE.Vector3) {
    let t = 1.7, up = false;
    for (const b of this.boxes) { const h = rayBox(o, d, b); if (h.t < t) { t = h.t; up = h.up; } }
    const floor = d.y < 0 ? -o.y / d.y : Infinity;
    if (floor < t) { t = floor; up = true; }
    const p = o.clone().addScaledVector(d, up ? t : Math.max(0.15, Math.min(0.6, t - 0.22)));
    return { p, surface: up };
  }
  drop(i: Item, at: THREE.Vector3, from: THREE.Vector3) {
    // Never let go of something on the far side of a cabinet door.
    const dir = at.clone().sub(from).setY(0), far = dir.length();
    if (far > 1e-4) {
      dir.divideScalar(far);
      const o = { x: from.x, y: at.y + 0.02, z: from.z };
      let t = far;
      for (const b of this.boxes) { const h = rayBox(o, dir, b); if (!h.up && h.t < t) t = Math.max(0, h.t - 0.03); }
      if (t < far) { at.x = from.x + dir.x * t; at.z = from.z + dir.z * t; }
    }
    Object.assign(i, { where: 'world', x: at.x, y: Math.max(0, at.y), z: at.z });
    const h = size(i), r = Math.max(h.w, h.d) / 2;
    i.x = Math.max(ROOM.x0 + r, Math.min(ROOM.x1 - r, i.x)); i.z = Math.max(-ROOM.z + r, Math.min(ROOM.z - r, i.z));
    this.fall.set(i.id, 0); this.moved = true;
  }

  step(dt: number) {
    for (const [id, v0] of this.fall) {
      const i = this.list.find(q => q.id === id);
      if (!i || i.where !== 'world') { this.fall.delete(id); continue; }
      const ground = supportBelow(i.x, i.z, i.y + 0.03, this.boxes), v = v0 + 9.81 * dt;
      i.y -= v * dt; this.moved = true;
      if (i.y <= ground) { i.y = ground; this.fall.delete(id); this.onLand(); } else this.fall.set(id, v);
    }
  }

  place(cam?: THREE.Camera) {
    for (const i of this.list) {
      const o = this.mesh.get(i.id)!;
      o.visible = i.where !== 'away';
      if (i.where === 'hand' && cam) {
        const s = size(i), big = Math.max(s.w, s.d), flat = i.kind === 'bag' || (i.kind === 'phone' && big < 0.2);
        o.position.set(big > 0.3 ? 0.08 : 0.13 + big * 0.35, -0.17 - s.h / 2, -0.36 - big * 0.7).applyMatrix4(cam.matrixWorld);
        const e = new THREE.Euler().setFromQuaternion(cam.quaternion, 'YXZ');
        o.rotation.set(flat ? 0.75 : 0, e.y + i.yaw, 0, 'YXZ');
      } else if (i.where === 'bench') { o.position.set(SEAT.x, SEAT.y, SEAT.z); o.rotation.set(0, SEAT.yaw, 0); }
      else { o.position.set(i.x, i.y, i.z); o.rotation.set(0, i.yaw, 0); }
    }
  }
}
