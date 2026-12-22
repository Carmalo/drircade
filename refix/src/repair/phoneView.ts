// Meshes for the ORION X1. Everything here is in millimetres, parented to a 0.001 group.
import * as THREE from 'three';
import { BODY, CLIPS, CONNS, PARTS, SLOTS, slotById, type ConnId } from './layout.ts';
import { TURNS, type Screw } from './fastener.ts';
import { fitted, type Part, type PhoneState } from './model.ts';
import type { Materials } from '../world/materials.ts';
import { canvasTexture, grain, pcb } from '../world/textures.ts';

const FONT = '"Geist Mono", ui-monospace, monospace';

function roundRect(w: number, l: number, r: number, cx = 0, cy = 0) {
  const s = new THREE.Shape(), x = cx - w / 2, y = cy - l / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + l - r); s.absarc(x + w - r, y + l - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + l); s.absarc(x + r, y + l - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}
/** Extrudes a shape drawn in (x, z) so it lies flat, bottom at y = 0. UVs span the footprint. */
function slab(shape: THREE.Shape, h: number, w: number, l: number, bevel = 0) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: h - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 12 });
  g.rotateX(Math.PI / 2).translate(0, h - bevel, 0);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, 0.5 - p.getZ(i) / l);
  return g;
}
const hole = (s: THREE.Shape, x: number, z: number, r: number) => { const h = new THREE.Path(); h.absarc(x, z, r, 0, Math.PI * 2, true); s.holes.push(h); };

export class Ribbon {
  readonly mesh: THREE.Mesh;
  private n = 40;
  private width: number;
  constructor(width: number, mat: THREE.Material) {
    this.width = width;
    const g = new THREE.BufferGeometry(), idx: number[] = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((this.n + 1) * 6), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((this.n + 1) * 4), 2));
    for (let i = 0; i < this.n; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
  }
  set(points: THREE.Vector3[]) {
    const c = new THREE.CatmullRomCurve3(points, false, 'centripetal'), pos = this.mesh.geometry.attributes.position as THREE.BufferAttribute;
    const uv = this.mesh.geometry.attributes.uv as THREE.BufferAttribute;
    const p = new THREE.Vector3(), t = new THREE.Vector3(), w = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i <= this.n; i++) {
      c.getPoint(i / this.n, p); c.getTangent(i / this.n, t);
      w.crossVectors(up, t); if (w.lengthSq() < 1e-4) w.set(1, 0, 0);
      w.normalize().multiplyScalar(this.width / 2);
      pos.setXYZ(i * 2, p.x - w.x, p.y - w.y, p.z - w.z); pos.setXYZ(i * 2 + 1, p.x + w.x, p.y + w.y, p.z + w.z);
      uv.setXY(i * 2, 0, i / 6); uv.setXY(i * 2 + 1, 1, i / 6);
    }
    pos.needsUpdate = uv.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }
}

interface PortView { ribbon: Ribbon; plug: THREE.Group }

export class PhoneView {
  /** Frame, board and battery. Moves with the phone. */
  readonly phone = new THREE.Group();
  /** Loose parts and screws on the bench. */
  readonly bench = new THREE.Group();
  private parts = new Map<string, THREE.Group>();
  private ports = new Map<string, PortView>();
  private screws = new Map<number, THREE.Group>();
  private battPlug = new THREE.Group();
  private battTab: Ribbon;
  private mat;
  private screwGeo: { head: THREE.BufferGeometry; recess: THREE.BufferGeometry };

  constructor(m: Materials) {
    const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o);
    const kapton = canvasTexture(64, 64, g => {
      g.fillStyle = '#4a2f12'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#6b4520';
      for (let i = 0; i < 6; i++) g.fillRect(6 + i * 9.5, 0, 4, 64);
    });
    kapton.wrapT = THREE.RepeatWrapping;
    const fine = grain(40, 1); fine.repeat.set(5, 10);
    this.mat = {
      alu: std({ color: 0x70787b, metalness: 0.95, roughness: 0.36, normalMap: grain(3, 0.5), normalScale: new THREE.Vector2(0.15, 0.15) }),
      mid: std({ color: 0x3a4042, metalness: 0.85, roughness: 0.5 }),
      cover: std({ color: 0x1f2527, metalness: 0.2, roughness: 0.44, normalMap: fine, normalScale: new THREE.Vector2(0.1, 0.1) }),
      shield: std({ color: 0xaab0b1, metalness: 1, roughness: 0.34, roughnessMap: m.steel.roughnessMap }),
      steel: std({ color: 0xb9bec0, metalness: 1, roughness: 0.28 }),
      screw: std({ color: 0xd3d8d9, metalness: 0.55, roughness: 0.38 }),
      dark: std({ color: 0x0b0d0e, roughness: 0.5 }),
      black: std({ color: 0x17191a, roughness: 0.6 }),
      gold: std({ color: 0xc19a4b, metalness: 1, roughness: 0.32 }),
      flex: std({ map: kapton, roughness: 0.45, side: THREE.DoubleSide }),
      copper: std({ color: 0x23282a, metalness: 0.6, roughness: 0.55, side: THREE.DoubleSide }),
      scorch: std({ color: 0x120d09, roughness: 1, transparent: true, opacity: 0.85 }),
      verdigris: std({ color: 0x4f8f78, roughness: 1 }),
      glass: std({ color: 0x05070a, roughness: 0.06, metalness: 0.3 }),
      crack: std({ color: 0xb5bcbd, roughness: 0.7 }),
    };
    const cross = new THREE.Shape();
    cross.absarc(0, 0, 1.15, 0, Math.PI * 2);
    const x = new THREE.Path(), a = 0.2, l = 0.78;
    ([[-a, -l], [-a, -a], [-l, -a], [-l, a], [-a, a], [-a, l], [a, l], [a, a], [l, a], [l, -a], [a, -a], [a, -l]] as const).forEach(([u, v], i) => (i ? x.lineTo(u, v) : x.moveTo(u, v)));
    cross.holes.push(x);
    this.screwGeo = {
      head: new THREE.ExtrudeGeometry(cross, { depth: 0.42, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.1, bevelOffset: -0.1, bevelSegments: 2, curveSegments: 16 }).rotateX(-Math.PI / 2).translate(0, 0.1, 0),
      recess: new THREE.CylinderGeometry(1, 1, 0.12, 18).translate(0, 0.06, 0),
    };
    this.battTab = new Ribbon(5, this.mat.copper);
    this.buildBody();
  }

  private mesh(g: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], parent: THREE.Object3D, x = 0, y = 0, z = 0) {
    const o = new THREE.Mesh(g, mat);
    o.position.set(x, y, z); o.castShadow = o.receiveShadow = true;
    parent.add(o);
    return o;
  }
  private box(w: number, h: number, l: number, mat: THREE.Material, parent: THREE.Object3D, x: number, y: number, z: number, r = 0.3) {
    return this.mesh(slab(roundRect(w, l, Math.min(r, w / 2.01, l / 2.01)), h, w, l, Math.min(0.12, h / 4)), mat, parent, x, y, z);
  }

  private buildBody() {
    const M = this.mat, P = this.phone, ring = roundRect(BODY.w, BODY.l, 11);
    ring.holes.push(roundRect(BODY.w - 5.2, BODY.l - 5.2, 8.5) as THREE.Path);
    this.mesh(slab(ring, BODY.h, BODY.w, BODY.l, 0.6), M.alu, P);
    this.mesh(slab(roundRect(BODY.w - 1, BODY.l - 1, 10.5), 1.2, BODY.w, BODY.l, 0.3), M.glass, P, 0, 0.05, 0);
    this.mesh(slab(roundRect(BODY.w - 5, BODY.l - 5, 8.6), 1.2, BODY.w, BODY.l), M.mid, P, 0, 1.3, 0);
    // Side keys and antenna breaks
    this.box(1, 2.4, 22, M.alu, P, -37.1, 2.8, -34, 0.4); this.box(1, 2.4, 11, M.alu, P, 37.1, 2.8, -28, 0.4);
    for (const z of [-58, 60]) for (const s of [-1, 1]) this.box(2.72, 7.6, 1, M.black, P, s * 35.68, 0.25, z, 0.1);
    // Charging port mouth and speaker holes on the bottom edge
    const mouth = new THREE.Shape(roundRect(9.4, 3.2, 1.55).getPoints(10));
    this.mesh(new THREE.ShapeGeometry(mouth), M.dark, P, 0, 4.4, 78.03);
    const ring2 = roundRect(10.2, 4, 1.95); ring2.holes.push(roundRect(9.2, 3, 1.45) as THREE.Path);
    this.mesh(new THREE.ExtrudeGeometry(ring2, { depth: 0.06, bevelEnabled: false }), M.steel, P, 0, 4.4, 78);
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) this.mesh(new THREE.CircleGeometry(0.65, 14), M.dark, P, s * (13 + i * 3), 4.4, 78.03);
    // Bosses the screws bite into
    for (const o of SLOTS) {
      const top = o.y - (o.part === 'cover' ? 0.8 : PARTS[o.part].h) - 0.05;
      const r = o.part === 'cover' ? 2.7 : 2;
      this.mesh(new THREE.CylinderGeometry(r, r, top - 2.4, 20), M.gold, P, o.x, 2.4 + (top - 2.4) / 2, o.z);
      this.mesh(new THREE.CircleGeometry(0.75, 16).rotateX(-Math.PI / 2), M.dark, P, o.x, top + 0.03, o.z);
    }
    // Main board with camera cut-outs
    const w = 66.5, l = 46, cz = -50.5, brd = roundRect(w, l, 5, 0, 0);
    brd.holes.push(roundRect(17, 27, 2, -19, -7) as THREE.Path);
    for (const o of SLOTS.filter(o => o.part === 'cover' && o.z < 0)) hole(brd, o.x, o.z - cz, 3.2);
    this.mesh(slab(brd, 0.9, w, l), std2(pcb(w, l, 77)), P, 0, 2.6, cz);
    this.box(27, 1.6, 17, M.shield, P, 6.5, 3.5, -61.5, 1.2); this.box(20, 1.5, 11, M.shield, P, 7, 3.5, -45.6, 1.2); this.box(8, 1.5, 21, M.shield, P, 26.5, 3.5, -54, 1);
    this.box(17, 1.5, 7, M.shield, P, -22, 3.5, -33, 1);
    this.mesh(new THREE.PlaneGeometry(22, 12).rotateX(-Math.PI / 2), std2(label(['VLT-X1-MB', 'REV 04']), 0.6), P, 6.5, 5.12, -61.5);
    for (const [z, r] of [[-64, 5.6], [-51.5, 4.6]]) { // camera modules
      this.box(13, 3.6, 11.8, M.black, P, -19, 2.7, z, 1); this.mesh(new THREE.CylinderGeometry(r, r, 1.2, 36), M.steel, P, -19, 6.6, z);
      this.mesh(new THREE.CylinderGeometry(r - 0.7, r - 0.7, 0.1, 36), M.glass, P, -19, 7.24, z);
    }
    for (const id of ['battery', 'flex'] as ConnId[]) this.box(9.5, 0.6, 5, M.black, P, CONNS[id].x, 3.45, CONNS[id].z, 0.4);
    // Battery
    this.box(52, 4, 68, M.black, P, -7, 2.5, 10.5, 2);
    this.mesh(new THREE.PlaneGeometry(47, 62).rotateX(-Math.PI / 2), std2(batteryLabel(), 0.55), P, -7, 6.53, 10.5);
    P.add(this.battTab.mesh); this.connHead(this.battPlug); P.add(this.battPlug);
    // Vibration motor, lower antenna
    this.mesh(new THREE.CylinderGeometry(4.4, 4.4, 2.6, 28), M.steel, P, 29, 3.8, 56);
    this.box(9, 0.5, 9, M.gold, P, 29, 2.5, 66, 0.6);
    // Clip pockets along the frame
    for (const c of CLIPS) { const v = Math.abs(c.x) > 30; this.box(v ? 0.8 : 7, 1.2, v ? 7 : 0.8, M.dark, P, v ? Math.sign(c.x) * 34.3 : c.x, 5.9, v ? c.z : Math.sign(c.z) * 75.3, 0.2); }
  }

  private connHead(g: THREE.Group) {
    this.box(8.6, 0.9, 4.2, this.mat.black, g, 0, 0, 0, 0.4);
    for (const s of [-1, 1]) this.box(7.4, 0.12, 0.5, this.mat.gold, g, 0, 0.86, s * 1.1, 0.1);
  }

  private buildPart(p: Part) {
    const g = new THREE.Group(), M = this.mat, d = PARTS[p.kind];
    const holes = (s: THREE.Shape, r: number) => { for (const o of SLOTS) if (o.part === p.kind) hole(s, o.x - d.x, o.z - d.z, r); return s; };
    if (p.kind === 'cover') {
      this.mesh(slab(holes(roundRect(d.w, d.l, 10.2), 1.55), d.h, d.w, d.l, 0.4), M.cover, g);
      for (const o of SLOTS) if (o.part === 'cover') this.mesh(new THREE.TorusGeometry(1.62, 0.14, 8, 28).rotateX(Math.PI / 2), M.alu, g, o.x, d.h - 0.04, o.z);
      this.mesh(slab(roundRect(17, 30, 6), 1.3, 17, 30, 0.45), M.cover, g, -19, d.h, -57.5);
      for (const [z, r] of [[-64, 5.4], [-51.5, 5]]) { this.mesh(new THREE.TorusGeometry(r, 0.35, 10, 40).rotateX(Math.PI / 2), M.alu, g, -19, d.h + 1.3, z); this.mesh(new THREE.CylinderGeometry(r, r, 0.2, 36), M.glass, g, -19, d.h + 1.25, z); }
      const t = canvasTexture(1024, 256, c => { c.clearRect(0, 0, 1024, 256); c.fillStyle = '#8b9597'; c.font = '600 118px Geist, sans-serif'; c.textAlign = 'center'; c.fillText('VELTRON', 512, 118); c.font = `400 44px ${FONT}`; c.fillText('ORION X1', 512, 204); });
      this.mesh(new THREE.PlaneGeometry(30, 7.5).rotateX(-Math.PI / 2), std2(t, 0.4, true), g, 0, d.h + 0.03, 20).castShadow = false;
      const crack = new THREE.Group(); crack.name = 'crack';
      for (const [x, z, len, a] of [[22, 40, 26, 0.9], [27, 52, 15, 2.2], [16, 33, 11, 0.2]]) this.mesh(new THREE.BoxGeometry(len, 0.02, 0.18), M.crack, crack, x, d.h + 0.02, z).rotation.y = a;
      g.add(crack);
    } else if (p.kind === 'plate') {
      this.mesh(slab(holes(roundRect(d.w, d.l, 2), 0.95), d.h, d.w, d.l, 0.1), M.shield, g);
      this.box(9, 0.2, 5, M.black, g, 3.5 - d.x, d.h, 0, 0.5); this.box(9, 0.2, 5, M.black, g, 26 - d.x, d.h, 0, 0.5);
    } else if (p.kind === 'speaker') {
      this.mesh(slab(holes(roundRect(d.w, d.l, 3), 1), d.h, d.w, d.l, 0.35), M.black, g);
      this.box(20, 0.35, 12, M.shield, g, 0, d.h, 3, 1.5);
      for (let i = 0; i < 4; i++) this.box(3, 0.12, 1.4, M.gold, g, 9 + i * 4, d.h, 11, 0.2);
    } else {
      this.mesh(slab(holes(roundRect(d.w, d.l, 2), 0.95), d.h, d.w, d.l, 0.1), std2(pcb(d.w, d.l, 13)), g);
      const shell = roundRect(8.9, 3.1, 1.5); shell.holes.push(roundRect(8.2, 2.4, 1.15) as THREE.Path);
      const port = new THREE.Group(); port.position.set(-d.x, 2.35, 3.5); g.add(port);
      this.mesh(new THREE.ExtrudeGeometry(shell, { depth: 7.4, bevelEnabled: false, curveSegments: 10 }), M.steel, port);
      this.mesh(new THREE.BoxGeometry(8.4, 2.6, 0.4), M.dark, port, 0, 0, 0.3);
      const tongue = this.mesh(new THREE.BoxGeometry(6.6, 0.55, 5), M.black, port, 0, 0, 3);
      for (let i = 0; i < 8; i++) this.mesh(new THREE.BoxGeometry(0.4, 0.06, 3.6), M.gold, tongue, -2.8 + i * 0.8, 0.3, 0.5);
      this.box(4, 1, 3, M.black, g, -15 - d.x + 4, d.h, -5, 0.2); this.box(3, 0.8, 2, M.shield, g, 10 - d.x, d.h, -4, 0.2);
      if (p.port!.worn) { // visible only if you look closely
        port.rotation.set(0.05, 0.05, 0.075); tongue.rotation.set(0.12, 0, 0.17); tongue.position.y = -0.35;
        this.mesh(new THREE.CircleGeometry(3.6, 24).rotateX(-Math.PI / 2).scale(1.4, 1, 0.75), M.scorch, g, -d.x + 1, d.h + 0.03, 1.2);
        for (let i = 0; i < 7; i++) this.mesh(new THREE.IcosahedronGeometry(0.32 + (i % 3) * 0.14, 0), M.verdigris, g, -d.x - 3 + i * 1.1, d.h + 0.1, 2.4 - (i % 2) * 0.7);
      }
      const ribbon = new Ribbon(5, M.flex), plug = new THREE.Group();
      this.connHead(plug); g.add(ribbon.mesh, plug);
      this.ports.set(p.id, { ribbon, plug });
    }
    this.parts.set(p.id, g);
    return g;
  }

  private buildScrew(sc: Screw) {
    const g = new THREE.Group(), M = this.mat;
    this.mesh(this.screwGeo.head, M.screw, g); this.mesh(this.screwGeo.recess, M.dark, g).castShadow = false;
    this.mesh(new THREE.CylinderGeometry(0.5, 0.42, sc.len, 12), M.screw, g, 0, -sc.len / 2, 0);
    const turns = Math.round(sc.len / 0.45);
    for (let i = 0; i < turns; i++) this.mesh(new THREE.TorusGeometry(0.5, 0.085, 5, 14).rotateX(Math.PI / 2), M.steel, g, 0, -0.35 - i * 0.45, 0).castShadow = false;
    const burr = this.mesh(new THREE.CircleGeometry(0.72, 9).rotateX(-Math.PI / 2), M.mid, g, 0, 0.66, 0); burr.name = 'burr'; burr.castShadow = false;
    this.screws.set(sc.id, g);
    return g;
  }

  partObject(id: string) { return this.parts.get(id); }
  screwObject(id: number) { return this.screws.get(id); }

  /** Rebuild from scratch when a different phone state is loaded. */
  reset() {
    for (const g of [...this.parts.values(), ...this.screws.values()]) {
      g.removeFromParent();
      g.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && m.geometry !== this.screwGeo.head && m.geometry !== this.screwGeo.recess) m.geometry.dispose(); });
    }
    this.parts.clear(); this.ports.clear(); this.screws.clear();
  }

  /** Bring every mesh in line with the state. `bit` is the group screws ride on. */
  sync(s: PhoneState, bit: THREE.Object3D, held?: { y: number }) {
    for (const p of s.parts) {
      const g = this.parts.get(p.id) ?? this.buildPart(p), home = p.at === 'slot' ? this.phone : this.bench;
      if (g.parent !== home) home.add(g);
      const shut = p.kind === 'cover' && p.at === 'slot' ? s.clips.filter(c => c === 'open').length * 0.12 : 0;
      const slim = p.at === 'bench' && p.kind !== 'cover' ? 0.2 : 0;
      g.position.set(p.x, p.at === 'slot' ? PARTS[p.kind].y + shut : p.at === 'held' ? held?.y ?? 16 : slim, p.z);
      g.rotation.y = p.yaw;
      if (p.kind === 'cover') g.getObjectByName('crack')!.visible = s.cracked;
      if (p.port) this.flexShape(s, p, g);
    }
    const c = s.conns.battery;
    this.battPlug.position.set(CONNS.battery.x, c.on ? 4.05 : 6, c.on ? CONNS.battery.z : CONNS.battery.z + 1.6);
    this.battPlug.rotation.set(c.on ? 0 : 0.35, 0, c.bent ? 0.14 : 0);
    const b = this.battPlug.position;
    this.battTab.set([new THREE.Vector3(3.5, 5, -23), new THREE.Vector3(3.5, c.on ? 5.4 : 6.6, -26.5), new THREE.Vector3(b.x, b.y + 0.85, b.z + 1)]);
    const seen = new Set<number>();
    for (const sc of s.screws) {
      if (sc.at.k === 'gone') continue;
      seen.add(sc.id);
      const g = this.screws.get(sc.id) ?? this.buildScrew(sc);
      g.getObjectByName('burr')!.visible = sc.wear >= 1;
      if (sc.at.k === 'bit') { if (g.parent !== bit) bit.add(g); g.position.set(0, -0.45, 0); g.rotation.set(0, 0, 0); continue; }
      const inPhone = sc.at.k === 'slot', home = inPhone ? this.phone : this.bench;
      if (g.parent !== home) home.add(g);
      if (sc.at.k === 'slot') {
        const o = slotById(sc.at.id);
        g.position.set(o.x, o.y - (o.part === 'cover' ? 0.35 : 0) + sc.depth * sc.len, o.z);
        g.rotation.set(0, -sc.depth * TURNS * Math.PI * 2 - sc.torque * 0.8, 0);
      } else { g.position.set(sc.at.x, 2.1 + sc.len, sc.at.z); g.rotation.set(0.16, sc.id * 1.3, 0, 'YXZ'); }
    }
    for (const [id, g] of this.screws) if (!seen.has(id)) { g.removeFromParent(); this.screws.delete(id); }
  }

  private flexShape(s: PhoneState, p: Part, g: THREE.Group) {
    const v = this.ports.get(p.id)!, d = PARTS.port, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const root = V(20.5, 1.1, -3), c = CONNS.flex;
    const attached = s.conns.flex.on && fitted(s, 'port')?.id === p.id;
    if (p.port!.torn) {
      v.ribbon.set([root, V(24, 1.6, -9), V(25.5, 3.2, -19), V(24, 5.5, -25)]); v.plug.visible = false;
      return;
    }
    v.plug.visible = true;
    let end: THREE.Vector3;
    if (p.at === 'slot' || attached) {
      end = V(c.x - d.x, attached ? c.y - 0.35 - d.y : c.y + 1.9 - d.y, c.z - d.z + (attached ? 0 : 2));
      if (attached) { g.updateMatrix(); end = V(c.x, 4.05, c.z).applyMatrix4(g.matrix.clone().invert()); }
      v.ribbon.set([root, V(24.8, 1.3, -10), V(25.3, 1.7, -30), V(25, 1.7, -60), V(24.6, attached ? 2.4 : 3.6, -88), V(end.x, end.y + 0.9, end.z + 1.5), V(end.x, end.y + 0.92, end.z)]);
    } else {
      end = V(20, 0.5, -84);
      v.ribbon.set([root, V(24.8, 1.6, -10), V(26, 4.2, -32), V(25, 3.4, -58), V(20, 1.5, -80), V(20, 1.4, -84)]);
    }
    v.plug.position.copy(end); v.plug.rotation.set(attached ? 0 : 0.12, 0, s.conns.flex.bent && p.at === 'slot' ? 0.14 : 0);
  }
}

function std2(map: THREE.Texture, roughness = 0.6, transparent = false) {
  return new THREE.MeshStandardMaterial({ map, roughness, transparent, metalness: 0.05, polygonOffset: transparent, polygonOffsetFactor: -1 });
}
function label(lines: string[]) {
  return canvasTexture(440, 240, g => { g.fillStyle = '#d0d5d5'; g.fillRect(0, 0, 440, 240); g.fillStyle = '#20282a'; g.font = `500 56px ${FONT}`; lines.forEach((t, i) => g.fillText(t, 36, 96 + i * 80)); });
}
function batteryLabel() {
  return canvasTexture(940, 1240, g => {
    g.fillStyle = '#1d2122'; g.fillRect(0, 0, 940, 1240); g.fillStyle = '#b8c1c2';
    g.font = '600 92px Geist, sans-serif'; g.fillText('VELTRON', 70, 170);
    g.font = `400 40px ${FONT}`; g.fillStyle = '#8b9697';
    ['Rechargeable Li-ion cell', 'Model VB-X1', '3.87 V   4350 mAh   16.8 Wh', '', 'Do not puncture, bend or heat.', 'Disconnect before service.'].forEach((t, i) => g.fillText(t, 70, 270 + i * 62));
    g.strokeStyle = '#5a6465'; g.lineWidth = 3; g.strokeRect(36, 36, 868, 1168);
    g.fillStyle = '#b8c1c2'; for (let i = 0, x = 70; x < 640; i++) { const w = 3 + ((i * 7919) % 5) * 3; g.fillRect(x, 1010, w, 120); x += w + 4 + ((i * 31) % 4) * 3; }
  });
}
