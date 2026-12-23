import * as THREE from 'three';
import type { Materials } from '../world/materials.ts';
import { gloveMaterial, handGeometry, sleeveMaterial } from './hands.ts';

export type ToolId = 'hand' | 'driver' | 'spudger' | 'tweezers' | 'extractor' | 'heat' | 'brush' | 'meter' | 'iron';
export const TOOLS: { id: ToolId; name: string; use: string }[] = [
  { id: 'hand', name: 'Hand', use: 'Lift, press clips and plugs' },
  { id: 'driver', name: 'Driver', use: 'Hold to press, drag to turn' },
  { id: 'spudger', name: 'Spudger', use: 'Pry clips, lift connectors' },
  { id: 'tweezers', name: 'Tweezers', use: 'Move small parts, straighten pins' },
  { id: 'extractor', name: 'Extractor', use: 'Pull stripped screws' },
  { id: 'heat', name: 'Heat gun', use: 'Hold on the seam, scroll for distance' },
  { id: 'brush', name: 'Brush', use: 'Hold and scrub the dirt off' },
  { id: 'meter', name: 'Meter', use: 'Hold on a part to see if it is dead' },
  { id: 'iron', name: 'Iron', use: 'Hold on a cracked joint until it flows' },
];

/** Tool meshes in millimetres with the working tip at the origin. */
export class ToolRack {
  readonly group = new THREE.Group();
  /** Rides on the driver tip, so a magnetised screw follows and spins with it. */
  readonly bit = new THREE.Group();
  private tools = new Map<ToolId, THREE.Group>();
  private jaws: THREE.Object3D[] = [];
  private spin = new THREE.Group();
  private drill = new THREE.Group();
  private hand: Record<'grip' | 'point', THREE.Group>;
  private wantHands = true;

  constructor(m: Materials) {
    const add = (p: THREE.Object3D, g: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z = 0) => {
      const o = new THREE.Mesh(g, mat); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o;
    };
    const cyl = (a: number, b: number, h: number, s = 20) => new THREE.CylinderGeometry(a, b, h, s);
    const driver = (spin: THREE.Group, grip: THREE.Material) => {
      add(spin, cyl(0.75, 0.42, 1.8, 4), m.steel, 0, 0.9); add(spin, cyl(1.5, 0.9, 5), m.steel, 0, 4.2); add(spin, cyl(1.5, 1.5, 34), m.steel, 0, 23);
      add(spin, cyl(4.2, 3, 7, 28), m.steel, 0, 43); add(spin, cyl(4.6, 4.6, 46, 12), grip, 0, 69); add(spin, cyl(4.2, 4.6, 4, 28), m.black, 0, 94); add(spin, cyl(5, 5, 4, 28), m.steel, 0, 98.5);
      const g = new THREE.Group(); g.add(spin); return g;
    };
    this.spin.add(this.bit);
    const sp = new THREE.Group(), lean = new THREE.Group();
    add(lean, new THREE.BoxGeometry(5, 9, 0.7), m.black, 0, 4.5); add(lean, cyl(3, 2.2, 14), m.black, 0, 15); add(lean, cyl(3.2, 3.2, 90), m.black, 0, 66);
    lean.rotation.set(0.5, 0, -0.55); sp.add(lean);
    const tw = new THREE.Group(), body = new THREE.Group();
    for (const s of [-1, 1]) {
      const arm = new THREE.Group();
      add(arm, cyl(1, 0.35, 26, 10), m.steel, 0, 13); add(arm, new THREE.BoxGeometry(1.4, 78, 5), m.steel, 0, 64);
      arm.rotation.z = -s * 0.035; arm.position.x = s * 0.9; arm.userData.side = s;
      body.add(arm); this.jaws.push(arm);
    }
    add(body, new THREE.BoxGeometry(9, 8, 5), m.steel, 0, 104);
    body.rotation.set(0.55, 0, -0.6); tw.add(body);
    this.tools.set('driver', driver(this.spin, m.teal)); this.tools.set('spudger', sp); this.tools.set('tweezers', tw); this.tools.set('extractor', driver(this.drill, m.cabinet));
    this.tools.set('hand', new THREE.Group());
    const gun = new THREE.Group();
    add(gun, cyl(5.5, 4.4, 22, 28), m.steel, 0, 11); add(gun, cyl(9, 7, 14, 28), m.black, 0, 28); add(gun, cyl(12, 12, 58, 28), m.teal, 0, 64); add(gun, cyl(9, 12, 10, 28), m.black, 0, 98);
    this.tools.set('heat', gun);
    const br = new THREE.Group(), held = new THREE.Group(), hair = new THREE.MeshStandardMaterial({ color: 0xd9d2bf, roughness: 1 });
    for (let i = 0; i < 14; i++) add(held, cyl(0.5, 0.3, 9, 5), hair, (i % 7) * 1.1 - 3.3, 4.5, i < 7 ? -0.7 : 0.7);
    add(held, new THREE.BoxGeometry(9, 5, 4), m.steel, 0, 11); add(held, cyl(2.6, 3.4, 96, 14), m.teal, 0, 61);
    held.rotation.set(0.5, 0, -0.55); br.add(held); this.tools.set('brush', br);
    // Two probes side by side, and a soldering iron
    const me = new THREE.Group(), pr = new THREE.Group(), red = new THREE.MeshStandardMaterial({ color: 0xa33a30, roughness: 0.55 });
    for (const s of [-1, 1]) { const one = new THREE.Group(); add(one, cyl(0.7, 0.2, 14, 10), m.steel, 0, 7); add(one, cyl(2.4, 1.6, 10, 14), s < 0 ? red : m.black, 0, 18); add(one, cyl(2.8, 2.6, 62, 14), s < 0 ? red : m.black, 0, 54); one.position.x = s * 3.4; one.rotation.z = -s * 0.05; pr.add(one); }
    pr.rotation.set(0.5, 0, -0.55); me.add(pr); this.tools.set('meter', me);
    const so = new THREE.Group(), ir = new THREE.Group(), hot = new THREE.MeshStandardMaterial({ color: 0x9a7a62, metalness: 0.9, roughness: 0.3, emissive: 0x5a1a04, emissiveIntensity: 0.8 });
    add(ir, cyl(1.5, 0.3, 8, 14), hot, 0, 4); add(ir, cyl(2.2, 2.2, 26, 16), m.steel, 0, 21); add(ir, cyl(5, 5, 3, 20), m.black, 0, 35); add(ir, cyl(3.8, 3.4, 60, 16), m.teal, 0, 66); add(ir, cyl(4.2, 4.2, 6, 16), m.black, 0, 97);
    ir.rotation.set(0.5, 0, -0.55); so.add(ir); this.tools.set('iron', so);
    const glove = gloveMaterial(), cloth = sleeveMaterial();
    const make = (pose: 'grip' | 'point') => { const g = new THREE.Group(), h = handGeometry(pose); add(g, h.hand, glove, 0, 0); add(g, h.sleeve, cloth, 0, 0); this.group.add(g); return g; };
    this.hand = { grip: make('grip'), point: make('point') };
    for (const g of this.tools.values()) { g.visible = false; this.group.add(g); }
  }

  hands(on: boolean) { this.wantHands = on; }
  show(id: ToolId | null) {
    for (const [k, g] of this.tools) g.visible = k === id;
    const on = this.wantHands && id !== null;
    this.hand.point.visible = on && id === 'hand'; this.hand.grip.visible = on && id !== 'hand';
    // The leaning tools are held further along their shaft.
    const p = this.hand.grip.position;
    if (id === 'spudger' || id === 'brush' || id === 'meter' || id === 'iron') p.set(20, -20, 32); else if (id === 'tweezers') p.set(34, -14, 38); else if (id === 'heat') p.set(6, 6, 0); else p.set(0, 0, 0);
  }
  pose(turns: number, grip: number, lever: number) {
    this.spin.rotation.y = this.drill.rotation.y = -turns * Math.PI * 2;
    this.hand.grip.rotation.y = Math.sin(turns * Math.PI * 2) * 0.16;
    this.hand.point.position.y = -grip * 1.5;
    for (const j of this.jaws) { const s = j.userData.side; j.position.x = s * (0.9 - grip * 0.6); }
    this.tools.get('spudger')!.rotation.x = lever * 0.4;
  }
}
