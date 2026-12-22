import * as THREE from 'three';
import type { Materials } from '../world/materials.ts';

export type ToolId = 'hand' | 'driver' | 'spudger' | 'tweezers' | 'extractor';
export const TOOLS: { id: ToolId; name: string; use: string }[] = [
  { id: 'hand', name: 'Hand', use: 'Lift, press clips and plugs' },
  { id: 'driver', name: 'Driver', use: 'Hold to press, drag to turn' },
  { id: 'spudger', name: 'Spudger', use: 'Pry clips, lift connectors' },
  { id: 'tweezers', name: 'Tweezers', use: 'Move small parts, straighten pins' },
  { id: 'extractor', name: 'Extractor', use: 'Pull stripped screws' },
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
    for (const g of this.tools.values()) { g.visible = false; this.group.add(g); }
  }

  show(id: ToolId | null) { for (const [k, g] of this.tools) g.visible = k === id; }
  pose(turns: number, grip: number, lever: number) {
    this.spin.rotation.y = this.drill.rotation.y = -turns * Math.PI * 2;
    for (const j of this.jaws) { const s = j.userData.side; j.position.x = s * (0.9 - grip * 0.6); }
    this.tools.get('spudger')!.rotation.x = lever * 0.4;
  }
}
