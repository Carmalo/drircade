// Meshes for everything that isn't a phone. Units are the gadget's own, see gadgets.ts.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { StaticBuilder } from '../world/builder.ts';
import { canvasTexture, grain, pcb } from '../world/textures.ts';
import { TURNS, type Screw } from './fastener.ts';
import { GADGETS, type Gadget, type GadgetId, type GPartDef, type Spot } from './gadgets.ts';
import { test, type GadgetState, type GPart } from './gadget.ts';
import { SCREW_LENGTHS } from './layout.ts';
import { slab } from './phoneView.ts';

const FONT = '"Geist Mono", ui-monospace, monospace', TAU = Math.PI * 2;
type V3 = [number, number, number];

/** Seen from above. `inset` pulls every edge in. */
function outline(b: Gadget['body'], inset = 0): THREE.Shape {
  const w = b.w - inset * 2, l = b.l - inset * 2, s = new THREE.Shape();
  if (b.shape === 'round') { s.absarc(0, 0, w / 2, 0, TAU, false); return s; }
  if (b.shape === 'box') {
    const r = Math.max(0.5, b.r - inset), x = w / 2, y = l / 2;
    s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0, false); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2, false);
    s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
    return s;
  }
  const i = inset, half: [number, number][] = b.shape === 'grip' // right half, top to bottom
    ? [[0, -43 + i], [34, -43 + i], [52 - i * 0.7, -38 + i * 0.7], [61 - i, -24], [66 - i, 6], [66 - i, 30], [58 - i * 0.5, 43 - i], [44 + i * 0.3, 41 - i], [34 + i * 0.6, 26 - i], [22, 20 - i], [0, 19 - i]]
    : [];
  if (b.shape === 'grip') { const pts = [...half, ...half.slice(1, -1).reverse().map(([x, y]): [number, number] => [-x, y])]; const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0)), true, 'centripetal').getPoints(90); s.setFromPoints(c.map(p => new THREE.Vector2(p.x, p.y))); return s; }
  const e = i, pts: [number, number][] = [[-68 + e, -52 + e], [-68 + e, -4 - e], [-40, 0 - e], [4 + e, 2 - e], [10 + e, 14], [8 + e, 58 - e], [44 - e, 58 - e], [48 - e, 10], [66 - e, -8], [68 - e, -30], [60 - e * 0.7, -50 + e * 0.7], [38, -57 + e], [-30, -56 + e]];
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0)), true, 'catmullrom', 0.25).getPoints(110); s.setFromPoints(c.map(p => new THREE.Vector2(p.x, p.y)));
  return s;
}
const punch = (s: THREE.Shape, x: number, z: number, r: number) => { const h = new THREE.Path(); h.absarc(x, z, r, 0, TAU, true); s.holes.push(h); };

export class GadgetView {
  /** The thing itself. Carried about, laid on the bench. */
  readonly body = new THREE.Group();
  /** Loose parts, screws and the parts tray, in the same units. */
  readonly bench = new THREE.Group();
  tint = 0;
  private loose = new THREE.Group();
  private tray = new THREE.Group();
  private shell = new THREE.Group();
  private parts = new Map<string, THREE.Group>();
  private screws = new Map<number, THREE.Group>();
  private dirt = new Map<string, THREE.Group>();
  private joints = new Map<string, THREE.Mesh>();
  private built = '';
  private g: Gadget = GADGETS.grip;
  private m;
  private skin: THREE.MeshStandardMaterial; private glow: THREE.MeshStandardMaterial;
  private screwGeo: THREE.BufferGeometry[] = []; private recess: THREE.BufferGeometry;

  constructor() {
    const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o), fine = grain(40, 1); fine.repeat.set(0.06, 0.06);
    this.m = {
      steel: std({ color: 0xb4babb, metalness: 1, roughness: 0.34 }), dull: std({ color: 0x8b9294, metalness: 0.9, roughness: 0.55 }), dark: std({ color: 0x0c0e0f, roughness: 0.55 }), black: std({ color: 0x1b1e20, roughness: 0.6 }), grey: std({ color: 0x4c5356, roughness: 0.6 }),
      white: std({ color: 0xd9d8d0, roughness: 0.55 }), copper: std({ color: 0xb06b3c, metalness: 1, roughness: 0.38 }), gold: std({ color: 0xc19a4b, metalness: 1, roughness: 0.34 }), green: std({ color: 0x1b4a3a, roughness: 0.6 }), blue: std({ color: 0x2d5577, roughness: 0.45 }), red: std({ color: 0xa33a30, roughness: 0.55 }),
      cream: std({ color: 0xc9bfa2, roughness: 0.8 }), teal: std({ color: 0x3f6d6a, roughness: 0.5 }), glass: std({ color: 0x090c0e, roughness: 0.08, metalness: 0.3 }), screw: std({ color: 0xd3d8d9, metalness: 0.55, roughness: 0.38 }), solder: std({ color: 0xc5cacb, metalness: 1, roughness: 0.25 }), burnt: std({ color: 0x120d09, roughness: 1 }), mica: std({ color: 0xb8a57c, roughness: 0.7 }),
      dust: std({ color: 0x85817c, roughness: 1 }), scale: std({ color: 0xddd7c6, roughness: 1 }), crumbs: std({ color: 0x6b4326, roughness: 1 }), syrup: std({ color: 0x3b1d10, roughness: 0.25 }), hair: std({ color: 0x4d3a2c, roughness: 0.9 }),
    };
    this.skin = std({ color: 0xffffff, roughness: 0.5, normalMap: fine, normalScale: new THREE.Vector2(0.12, 0.12) });
    this.glow = std({ color: 0x20282a, emissive: 0x9fd8d0, emissiveIntensity: 0, roughness: 0.3 });
    // One screw per length, all in one piece
    const cross = new THREE.Shape(); cross.absarc(0, 0, 1.25, 0, TAU); const x = new THREE.Path(), a = 0.22, l = 0.82;
    ([[-a, -l], [-a, -a], [-l, -a], [-l, a], [-a, a], [-a, l], [a, l], [a, a], [l, a], [l, -a], [a, -a], [a, -l]] as const).forEach(([u, v], i) => (i ? x.lineTo(u, v) : x.moveTo(u, v))); cross.holes.push(x);
    const head = new THREE.ExtrudeGeometry(cross, { depth: 0.42, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.1, bevelOffset: -0.1, bevelSegments: 1, curveSegments: 12 }).rotateX(-Math.PI / 2).translate(0, 0.1, 0);
    for (const len of SCREW_LENGTHS) { const bits: THREE.BufferGeometry[] = [head.clone(), new THREE.CylinderGeometry(0.52, 0.42, len, 10).toNonIndexed().translate(0, -len / 2, 0)]; for (let i = 0; i < Math.round(len / 0.5); i++) bits.push(new THREE.TorusGeometry(0.52, 0.09, 4, 12).rotateX(Math.PI / 2).toNonIndexed().translate(0, -0.35 - i * 0.5, 0)); this.screwGeo.push(mergeGeometries(bits)); }
    this.recess = new THREE.CylinderGeometry(1.08, 1.08, 0.12, 16).translate(0, 0.06, 0);
    this.body.add(this.shell); this.bench.add(this.loose, this.tray); this.buildTray();
  }

  /** Magnetic mat and the box of spare screws, sized to the work. */
  private buildTray() {
    const b = new StaticBuilder(), T = this.tray;
    const mat = canvasTexture(660, 600, g => { g.fillStyle = '#1b2425'; g.fillRect(0, 0, 660, 600); g.lineWidth = 1.5; g.strokeStyle = '#33484a'; for (let i = 1; i < 11; i++) { g.beginPath(); g.moveTo(i * 60, 20); g.lineTo(i * 60, 580); g.stroke(); if (i < 10) { g.beginPath(); g.moveTo(20, i * 60); g.lineTo(640, i * 60); g.stroke(); } } g.strokeStyle = '#56797a'; g.lineWidth = 3; g.strokeRect(20, 20, 620, 560); });
    const top = new THREE.Mesh(new THREE.PlaneGeometry(74, 78).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: mat, roughness: 0.85 })); top.position.set(0, 1.02, 22); top.receiveShadow = true; T.add(top);
    b.box(this.m.black, [74, 1, 78], [0, 0.5, 22]); b.box(this.m.dull, [74, 0.8, 26], [0, 0.4, -40]);
    for (let i = 0; i <= 4; i++) b.box(this.m.steel, [0.7, 5, 26], [-37 + i * 18.5, 2.5, -40]);
    for (const z of [-53, -27]) b.box(this.m.steel, [74.7, 5, 0.7], [0, 2.5, z]);
    SCREW_LENGTHS.forEach((len, i) => { for (let j = 0; j < 12; j++) { const r = (n: number) => { const v = Math.sin((i * 31 + j * 7 + n) * 91.7) * 4375.5; return v - Math.floor(v); }; b.cyl(this.m.screw, 0.5, len * 1.3, [-37 + (i + 0.2 + r(1) * 0.6) * 18.5, 1.5 + r(4), -40 + (r(2) - 0.5) * 18], { rot: [Math.PI / 2, 0, r(3) * 6.3], r2: 1.1, seg: 8 }); } });
    const tag = canvasTexture(740, 90, g => { g.fillStyle = '#14191a'; g.fillRect(0, 0, 740, 90); g.fillStyle = '#cfd8d9'; g.font = `500 50px ${FONT}`; g.textAlign = 'center'; ['M2', 'M2.5', 'M3', 'M4'].forEach((t, i) => g.fillText(t, 92 + i * 185, 62)); });
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(74, 7).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tag, roughness: 0.8 })); lab.position.set(0, 0.9, -22.5); T.add(lab);
    b.flush(T);
  }

  // --- the closed thing ---

  private buildShell() {
    const G = this.g, B = G.body, M = this.m, b = new StaticBuilder(), top = B.h - 0.4, base = B.lift, wall = B.shape === 'box' ? 2 : 2.4;
    const ring = outline(B); ring.holes.push(outline(B, wall) as THREE.Path);
    const cover = G.parts.lid.look === 'grille';
    b.add(this.skin, slab(ring, top - base, B.w, B.l, 0.5), [0, base, 0]);
    b.add(cover ? this.skin : M.grey, slab(outline(B, 1), 1.6, B.w, B.l), [0, base + 0.2, 0]);
    // Posts for the lid screws, sockets for the rest
    for (const o of G.slots) {
      const p = G.parts[o.part], y0 = base + 1.5, y1 = p.ears ? p.y : o.part === 'lid' ? top : p.y;
      if (y1 - y0 > 0.4) b.cyl(o.part === 'lid' ? M.black : M.gold, o.part === 'lid' ? 2.4 : 1.7, y1 - y0, [o.x, (y0 + y1) / 2, o.z], { seg: 16 });
      b.cyl(M.dark, 0.7, 0.1, [o.x, Math.max(y0, y1) + 0.02, o.z], { seg: 12 });
    }
    for (const c of G.clips) { const v = Math.abs(c.x) > B.w / 2 - 6 && Math.abs(c.x) > Math.abs(c.z) * 0.6; b.box(M.dark, v ? [1, 1.6, 8] : [8, 1.6, 1], [c.x * (1 - (wall + 0.8) / Math.hypot(c.x, c.z)), top - 2.4, c.z * (1 - (wall + 0.8) / Math.hypot(c.x, c.z))]); }
    DRESS[G.id](b, { M, skin: this.skin, glow: this.glow, G, top, b: B });
    b.flush(this.shell);
    const name = canvasTexture(512, 128, g => { g.clearRect(0, 0, 512, 128); g.fillStyle = '#9aa4a5'; g.font = '600 62px Geist, sans-serif'; g.textAlign = 'center'; g.fillText(G.brand.toUpperCase(), 256, 56); g.font = `400 34px ${FONT}`; g.fillText(G.name.toUpperCase(), 256, 106); });
    this.badge = new THREE.Mesh(new THREE.PlaneGeometry(28, 7).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: name, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -1 }));
    // What soldered joints look like
    for (const j of G.joints) { const p = new THREE.Mesh(new THREE.SphereGeometry(1.7, 14, 8).scale(1, 0.55, 1), M.solder.clone()); p.position.set(j.x, j.y - 0.9, j.z); p.castShadow = true; const ring = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.16, 6, 20).rotateX(Math.PI / 2), M.burnt); ring.position.y = 0.75; ring.name = 'crack'; p.add(ring); this.shell.add(p); this.joints.set(j.id, p); }
    for (const d of G.spots) { const g = grime(d, M); this.shell.add(g); this.dirt.set(d.id, g); }
  }
  private badge: THREE.Mesh | null = null;

  // --- parts ---

  private buildPart(p: GPart) {
    const d = this.g.parts[p.kind], g = new THREE.Group(), b = new StaticBuilder(), M = this.m;
    if (p.kind === 'lid') {
      const s = outline(this.g.body, 0.6);
      if (d.look === 'grille') {
        for (let r = 12; r < d.w / 2 - 2; r += 6.4) b.add(M.steel, new THREE.TorusGeometry(r, 0.45, 6, 60).rotateX(Math.PI / 2), [0, 3.4 - (r / d.w) * 5, 0]);
        for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, R = d.w / 2 - 1.5; b.rod(M.steel, 0.5, [Math.cos(a) * 8, 3, Math.sin(a) * 8], [Math.cos(a) * R, 0.8, Math.sin(a) * R]); }
        b.cyl(this.skin, 9, 2, [0, 3.2, 0], { seg: 36 }); b.add(this.skin, new THREE.TorusGeometry(d.w / 2 - 1.4, 1.5, 8, 72).rotateX(Math.PI / 2), [0, 1, 0]);
      } else {
        for (const [x, z] of d.screws) punch(s, x, z, 1.7);
        b.add(this.skin, slab(s, d.h, d.w, d.l, 0.4), [0, 0, 0]);
        for (const [x, z] of d.screws) b.add(M.dull, new THREE.TorusGeometry(1.75, 0.16, 6, 24).rotateX(Math.PI / 2), [x, d.h - 0.02, z]);
        LID[this.g.id]?.(b, { M, skin: this.skin, glow: this.glow, G: this.g, top: d.h, b: this.g.body });
      }
    } else {
      LOOK[d.look](b, d, M, !!p.dead && !p.fresh, this.g);
      if (d.ears) for (const [x, z] of d.screws) { // a tab from the foot of the part out to its screw
        const ox = Math.max(0, Math.abs(x) - d.w / 2), oz = Math.max(0, Math.abs(z) - d.l / 2), along = ox > oz;
        b.box(M.dull, along ? [ox + 5, 1.6, 5.4] : [5.4, 1.6, oz + 5], [along ? Math.sign(x) * (d.w / 2 + ox / 2) : x, 1, along ? z : Math.sign(z) * (d.l / 2 + oz / 2)], { r: 0.4 });
        b.cyl(M.dull, 2.7, 1.6, [x, 1, z], { seg: 18 });
      }
      if (d.look === 'pcb') { const face = new THREE.Mesh(new THREE.PlaneGeometry(d.w - 0.4, d.l - 0.4).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: this.pcb(d), roughness: 0.55, metalness: 0.05 })); face.position.y = d.h + 0.02; face.receiveShadow = true; g.add(face); }
    }
    b.flush(g);
    if (d.plug) for (const on of [true, false]) { // its cable, plugged in and hanging loose
      const c = new THREE.Group(), k = new StaticBuilder(), end: V3 = [d.plug.x - d.x, (on ? 0.6 : 3.4) + (this.g.body.lift + 3.2 - d.y), d.plug.z - d.z], n = Math.hypot(end[0], end[2]) || 1, from: V3 = [Math.max(-d.w / 2, Math.min(d.w / 2, end[0])) * 0.94, Math.min(d.h * 0.5, 7), Math.max(-d.l / 2, Math.min(d.l / 2, end[2])) * 0.94];
      if (!on) { end[0] *= 0.93; end[2] *= 0.93; }
      const curve = (o: number) => new THREE.CatmullRomCurve3([new THREE.Vector3(...from), new THREE.Vector3((from[0] + end[0]) / 2 + end[2] / n * (3 + o), Math.max(from[1], end[1]) + (on ? 2.2 : 4), (from[2] + end[2]) / 2 - end[0] / n * (3 + o)), new THREE.Vector3(end[0], end[1] + 2.4, end[2])]);
      for (const [o, mat] of [[0, M.red], [1.3, M.black]] as const) k.add(mat, new THREE.TubeGeometry(curve(o), 20, 0.6, 6), [o * 0.7, 0, 0]);
      k.box(M.white, [6.4, 3, 4.4], [end[0], end[1] + 1.4, end[2]], { r: 0.5, rot: on ? undefined : [0.3, 0.2, 0.15] }); k.box(M.black, [4.4, 0.5, 2.6], [end[0], end[1] + 3, end[2]], { rot: on ? undefined : [0.3, 0.2, 0.15] });
      if (on) k.box(M.black, [7.6, 1.4, 5.6], [end[0], end[1] - 0.2, end[2]], { r: 0.4 });
      k.flush(c); c.name = on ? 'plug-on' : 'plug-off'; g.add(c);
    }
    this.parts.set(p.id, g);
    return g;
  }
  private art = new Map<string, THREE.Texture>();
  private pcb(d: GPartDef) { const k = this.g.id + d.id; let t = this.art.get(k); if (!t) this.art.set(k, t = pcb(d.w, d.l, 11 + k.length * 7 + d.w)); return t; }

  private buildScrew(sc: Screw) {
    const g = new THREE.Group(), i = SCREW_LENGTHS.reduce((a, l, n) => Math.abs(l - sc.len) < Math.abs(SCREW_LENGTHS[a] - sc.len) ? n : a, 0);
    const main = new THREE.Mesh(this.screwGeo[i], this.m.screw), r = new THREE.Mesh(this.recess, this.m.dark), burr = new THREE.Mesh(new THREE.CircleGeometry(0.8, 9).rotateX(-Math.PI / 2), this.m.grey);
    main.castShadow = main.receiveShadow = true; burr.position.y = 0.66; burr.name = 'burr'; g.add(main, r, burr); this.screws.set(sc.id, g);
    return g;
  }

  // --- keeping up with the state ---

  private use(id: GadgetId) {
    this.reset(); this.g = GADGETS[id]; this.built = id;
    this.shell.traverse(o => { const q = o as THREE.Mesh; if (q.isMesh) q.geometry.dispose(); }); this.shell.clear(); this.joints.clear(); this.dirt.clear();
    this.buildShell(); this.tray.position.x = trayX(id);
  }
  reset() {
    for (const g of [...this.parts.values(), ...this.screws.values()]) { g.removeFromParent(); g.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && m.geometry !== this.recess && !this.screwGeo.includes(m.geometry)) m.geometry.dispose(); }); }
    this.parts.clear(); this.screws.clear();
  }
  /** Lights, screens and hot wires, while it is being tested. */
  power(on: boolean) { this.glow.emissiveIntensity = on ? 1.1 : 0; }

  sync(s: GadgetState, bit: THREE.Object3D | null, heldY = 15) {
    if (this.built !== s.model) this.use(s.model);
    const G = this.g; this.skin.color.setHex(G.finishes[this.tint % G.finishes.length]);
    for (const p of s.parts) {
      const d = G.parts[p.kind], g = this.parts.get(p.id) ?? this.buildPart(p), home = p.at === 'slot' ? this.shell : this.loose;
      if (g.parent !== home) home.add(g);
      const gap = p.kind === 'lid' && p.at === 'slot' ? s.clips.filter(c => c === 'open').length * 0.25 : 0;
      g.position.set(p.x, p.at === 'slot' ? d.y + gap : p.at === 'held' ? heldY + (d.h > 20 ? 4 : 0) : 0.2, p.z); g.rotation.y = p.yaw;
      if (d.plug) { const on = p.at === 'slot' && s.plugs[p.kind].on; g.getObjectByName('plug-on')!.visible = on; g.getObjectByName('plug-off')!.visible = !on; g.getObjectByName('plug-off')!.rotation.z = p.at === 'slot' && s.plugs[p.kind].bent ? 0.06 : 0; }
      if (p.kind === 'lid' && this.badge && d.look !== 'grille' && p.at === 'slot') { this.badge.position.set(0, d.h + 0.03, G.body.shape === 'dryer' ? -26 : 0); if (this.badge.parent !== g) g.add(this.badge); }
    }
    for (const [id, m] of this.joints) { const j = s.joints[id], q = G.joints.find(o => o.id === id)!, mat = m.material as THREE.MeshStandardMaterial; m.visible = s.parts.some(p => p.kind === q.on && p.at === 'slot'); m.getObjectByName('crack')!.visible = !j.ok; mat.emissive.setRGB(j.heat * 0.5, j.heat * 0.18, 0); mat.roughness = j.ok ? 0.2 : 0.75; }
    for (const [id, g] of this.dirt) { const v = s.dirt[id]; g.visible = v > 0; g.scale.setScalar(0.4 + v * 0.6); }
    const seen = new Set<number>();
    for (const sc of s.screws) {
      if (sc.at.k === 'gone') continue; seen.add(sc.id);
      const g = this.screws.get(sc.id) ?? this.buildScrew(sc); g.getObjectByName('burr')!.visible = sc.wear >= 1;
      if (sc.at.k === 'bit') { if (!bit) { g.removeFromParent(); continue; } if (g.parent !== bit) bit.add(g); g.position.set(0, -0.45, 0); g.rotation.set(0, 0, 0); continue; }
      const home = sc.at.k === 'slot' ? this.shell : this.loose; if (g.parent !== home) home.add(g);
      if (sc.at.k === 'slot') { const id = sc.at.id, o = G.slots.find(q => q.id === id)!; g.position.set(o.x, o.y + (o.part === 'lid' ? 0.05 : 0) + sc.depth * sc.len, o.z); g.rotation.set(0, -sc.depth * TURNS * TAU - sc.torque * 0.8, 0); }
      else { g.position.set(sc.at.x, 1.1 + sc.len, sc.at.z); g.rotation.set(0.16, sc.id * 1.3, 0, 'YXZ'); }
    }
    for (const [id, g] of this.screws) if (!seen.has(id)) { g.removeFromParent(); this.screws.delete(id); }
  }
  /** Is it any good? Drives the lights during a test. */
  lights(s: GadgetState, on: boolean) { this.power(on && test(s).on); }
  hideTray(on: boolean) { this.tray.visible = !on; }
}
/** Centre of the parts tray, clear of the widest thing it sits next to. */
export const trayX = (id: GadgetId) => GADGETS[id].body.w / 2 + 48;

function grime(d: Spot, M: Record<string, THREE.Material>) {
  const g = new THREE.Group(), geos: THREE.BufferGeometry[] = [], n = d.what === 'hair' ? 26 : 34;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, q = Math.sqrt((i + 0.5) / n), x = Math.cos(a) * q * d.w / 2, z = Math.sin(a) * q * d.l / 2, r = Math.min(d.w, d.l) * (0.09 + ((i * 7) % 5) * 0.018);
    if (d.what === 'hair') geos.push(new THREE.TorusGeometry(r * 2.4, 0.22, 4, 14, 2 + (i % 4)).rotateX(1.2 + (i % 5) * 0.2).rotateY(a).translate(x, (i % 6) * 0.35, z));
    else geos.push(new THREE.IcosahedronGeometry(r, d.what === 'crumbs' ? 0 : 1).scale(1, d.what === 'syrup' ? 0.25 : d.what === 'scale' ? 0.4 : 0.6, 1).rotateY(a).translate(x, (i % 3) * 0.3, z));
  }
  const m = new THREE.Mesh(mergeGeometries(geos.map(q => q.index ? q.toNonIndexed() : q)), M[d.what]); m.castShadow = m.receiveShadow = true; g.add(m); g.position.set(d.x, d.y, d.z);
  return g;
}

// --- what each component looks like. Centred, standing on y = 0. ---

type Mats = Record<string, THREE.Material>;
type Draw = (b: StaticBuilder, d: GPartDef, M: Mats, bad: boolean, G: Gadget) => void;
const ring = (b: StaticBuilder, m: THREE.Material, r: number, t: number, at: V3, rot: V3 = [Math.PI / 2, 0, 0], seg = 32) => b.add(m, new THREE.TorusGeometry(r, t, 8, seg), at, rot);
const blades = (b: StaticBuilder, m: THREE.Material, r: number, h: number, n: number, y: number, inner = 0.36) => { for (let i = 0; i < n; i++) { const a = i / n * TAU, m0 = (r + r * inner) / 2; b.box(m, [r * (1 - inner), h * 0.12, h * 0.95], [Math.cos(a) * m0, y, Math.sin(a) * m0], { rot: [0.6, -a, 0] }); } b.cyl(m, r * inner, h, [0, y, 0], { seg: 24 }); };
const LOOK: Record<GPartDef['look'], Draw> = {
  lid: () => {}, grille: () => {},
  pcb: (b, d, M, bad) => {
    b.box(M.green, [d.w, d.h, d.l], [0, d.h / 2, 0], { r: 0.3 });
    const r = (n: number) => { const v = Math.sin(n * 78.2 + d.w) * 4375.5; return v - Math.floor(v); };
    for (let i = 0; i < 5; i++) { const w = 5 + r(i) * d.w * 0.09, l = 5 + r(i + 9) * d.l * 0.12; b.box(M.black, [w, 1, l], [(r(i + 20) - 0.5) * (d.w - w - 10), d.h + 0.5, (r(i + 30) - 0.5) * (d.l - l - 8)], { r: 0.2 }); }
    for (let i = 0; i < 6; i++) { const h = 2 + r(i + 40) * 2; b.cyl(i % 2 ? M.dull : M.blue, 1.3, h, [(r(i + 50) - 0.5) * (d.w - 8), d.h + h / 2, (r(i + 60) - 0.5) * (d.l - 8)], { seg: 14 }); }
    if (bad) b.cyl(M.burnt, Math.min(d.w, d.l) * 0.16, 0.12, [d.w * 0.14, d.h + 0.1, -d.l * 0.1], { seg: 18 });
  },
  fan: (b, d, M, bad) => {
    const flat = d.w >= d.h && d.l >= d.h, r = (flat ? Math.min(d.w, d.l) : Math.min(d.l, d.h)) / 2;
    if (!flat) { b.box(M.black, [d.w, d.h, 1.6], [0, d.h / 2, -d.l / 2 + 0.8]); b.box(M.black, [d.w, d.h, 1.6], [0, d.h / 2, d.l / 2 - 0.8]); b.box(M.black, [d.w, 1.6, d.l], [0, d.h - 0.8, 0]); b.box(M.black, [d.w, 1.6, d.l], [0, 0.8, 0]); ring(b, M.black, r - 1.4, 1.6, [0, d.h / 2, 0], [0, Math.PI / 2, 0]); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; b.box(M.grey, [d.w * 0.5, r * 0.62, 4], [0, d.h / 2 + Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55], { rot: [a, 0.5, 0] }); } b.cyl(M.grey, r * 0.3, d.w * 0.7, [0, d.h / 2, 0], { rot: [0, 0, Math.PI / 2] }); return; }
    b.box(M.black, [d.w, d.h * 0.16, d.l], [0, d.h * 0.08, 0], { r: 1 }); ring(b, M.black, r - 0.9, Math.min(1, d.h * 0.12), [0, d.h * 0.92, 0], undefined, 40);
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box(M.black, [d.w * 0.16, d.h, d.l * 0.16], [x * d.w * 0.42, d.h / 2, z * d.l * 0.42], { r: 0.6 });
    blades(b, bad ? M.burnt : M.grey, r * 0.86, d.h * 0.7, 9, d.h * 0.5); b.cyl(bad ? M.burnt : M.dull, r * 0.24, 0.2, [0, d.h * 0.86, 0], { seg: 22 });
  },
  cooler: (b, d, M, bad) => { b.box(M.copper, [d.w * 0.6, 1.6, d.l * 0.6], [0, 0.8, 0]); for (let i = 0; i < 15; i++) b.box(M.dull, [d.w, d.h * 0.62, 0.6], [0, 1.6 + d.h * 0.31, -d.l / 2 + 1 + i * (d.l - 2) / 14]); const y = d.h * 0.68; b.box(M.black, [d.w, 1.4, d.l], [0, y, 0], { r: 1 }); ring(b, M.black, d.w / 2 - 1, 1, [0, d.h - 1, 0], undefined, 36); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box(M.black, [4, d.h - y, 4], [x * (d.w / 2 - 2), (d.h + y) / 2, z * (d.l / 2 - 2)], { r: 0.8 }); blades(b, bad ? M.burnt : M.grey, d.w * 0.42, 6, 9, (d.h + y) / 2); },
  sink: (b, d, M) => { for (let i = 0; i < 12; i++) b.box(M.dull, [d.w, d.h, 0.7], [0, d.h / 2, -d.l / 2 + 1 + i * (d.l - 2) / 11]); },
  psu: (b, d, M, bad) => {
    if (d.h < 12) { b.box(M.green, [d.w, 1.4, d.l], [0, 0.7, 0], { r: 0.3 }); b.box(M.cream, [d.w * 0.34, 5, d.l * 0.4], [-d.w * 0.2, 3.6, 0], { r: 0.8 }); b.box(M.dull, [d.w * 0.06, 5.2, d.l * 0.7], [d.w * 0.12, 3.8, 0]); for (let i = 0; i < 5; i++) b.cyl(i < 2 ? M.blue : M.black, i < 2 ? 3.4 : 2, i < 2 ? 5 : 3.6, [d.w * (0.24 + (i % 2) * 0.14), i < 2 ? 3.8 : 3, -d.l * 0.32 + i * d.l * 0.16], { seg: 18 }); if (bad) b.cyl(M.burnt, 5, 0.2, [d.w * 0.05, 1.5, d.l * 0.2], { seg: 18 }); return; }
    b.box(bad ? M.grey : M.dull, [d.w, d.h, d.l], [0, d.h / 2, 0], { r: 0.8 }); for (let i = 0; i < 9; i++) b.box(M.dark, [d.w * 0.05, 0.12, d.l * 0.6], [-d.w * 0.34 + i * d.w * 0.055, d.h + 0.02, 0]); b.box(M.white, [d.w * 0.3, 0.14, d.l * 0.62], [d.w * 0.28, d.h + 0.03, 0]); for (let i = 0; i < 4; i++) b.box(M.black, [d.w * 0.22, 0.05, 0.8], [d.w * 0.28, d.h + 0.13, -d.l * 0.2 + i * d.l * 0.13]); if (bad) b.cyl(M.burnt, d.l * 0.18, 0.1, [-d.w * 0.1, d.h + 0.08, d.l * 0.12], { seg: 18 });
  },
  drive: (b, d, M, bad) => { b.box(M.dull, [d.w, d.h, d.l], [0, d.h / 2, 0], { r: 0.8 }); b.cyl(M.steel, d.w * 0.38, 0.4, [0, d.h + 0.1, -d.l * 0.05], { seg: 44 }); b.cyl(M.dark, d.w * 0.11, 0.5, [0, d.h + 0.16, -d.l * 0.05], { seg: 30 }); ring(b, M.dull, d.w * 0.24, 0.3, [0, d.h + 0.24, -d.l * 0.05], undefined, 40); b.box(M.dark, [d.w * 0.8, 1.6, 0.6], [0, d.h * 0.6, d.l / 2 + 0.1]); if (bad) b.box(M.burnt, [d.w * 0.5, 0.1, 0.8], [d.w * 0.1, d.h + 0.36, 0], { rot: [0, 0.7, 0] }); },
  chip: (b, d, M, bad) => { b.box(M.green, [d.w, Math.max(0.8, d.h * 0.4), d.l], [0, d.h * 0.2, 0], { r: 0.2 }); const n = Math.max(1, Math.round(d.w / d.l / 1.2)); for (let i = 0; i < n; i++) b.box(M.black, [d.w / n * 0.7, d.h * 0.6, d.l * 0.72], [-d.w / 2 + (i + 0.5) * d.w / n * 0.86 + 0.6, d.h * 0.7, 0], { r: 0.2 }); for (let i = 0; i < 5; i++) b.box(M.gold, [1.3, 0.12, d.l * 0.14], [d.w / 2 - 1, d.h * 0.42, -d.l * 0.36 + i * d.l * 0.18]); if (bad) b.cyl(M.burnt, d.l * 0.22, 0.1, [-d.w * 0.2, d.h + 0.05, 0], { seg: 14 }); },
  ram: (b, d, M, bad) => { const up = d.h > d.w; b.box(M.green, up ? [1.2, d.h, d.l] : [d.w, 0.9, d.l], [0, up ? d.h / 2 : 0.45, 0]); for (let i = 0; i < 5; i++) for (const s of up ? [-1, 1] : [1]) up ? b.box(bad && i === 2 ? M.burnt : M.black, [1, d.h * 0.5, d.l * 0.13], [s * 1, d.h * 0.58, -d.l * 0.38 + i * d.l * 0.19]) : b.box(bad && i === 2 ? M.burnt : M.black, [d.w * 0.14, 0.9, d.l * 0.6], [-d.w * 0.38 + i * d.w * 0.19, 1.2, -1]); up ? b.box(M.black, [d.w, 3, d.l + 2], [0, 1.5, 0], { r: 0.4 }) : b.box(M.gold, [d.w * 0.92, 0.95, 1.2], [0, 0.46, d.l / 2 - 0.6]); if (up) for (const s of [-1, 1]) b.box(M.white, [d.w * 0.7, 6, 2], [0, 3.6, s * (d.l / 2 + 0.4)], { r: 0.4 }); },
  gpu: (b, d, M, bad) => { b.box(M.black, [d.w, d.h * 0.86, d.l * 0.72], [0, d.h * 0.54, -d.l * 0.06], { r: 1.6 }); b.box(M.green, [d.w * 0.98, d.h * 0.8, 1], [0, d.h * 0.42, d.l * 0.42]); b.box(M.teal, [d.w * 0.5, 0.3, d.l * 0.3], [0, d.h * 0.98, -d.l * 0.06], { r: 0.1 }); b.box(M.steel, [1, d.h, d.l], [-d.w / 2, d.h / 2, 0]); for (const x of [-0.24, 0.24]) { ring(b, M.grey, d.h * 0.33, 0.7, [d.w * x, d.h * 0.52, -d.l * 0.43], [0, 0, 0]); b.cyl(M.grey, d.h * 0.12, 1.4, [d.w * x, d.h * 0.52, -d.l * 0.43], { rot: [Math.PI / 2, 0, 0] }); } b.box(M.gold, [d.w * 0.5, 2, 0.8], [0, 1, d.l * 0.42]); if (bad) b.box(M.burnt, [d.w * 0.2, 0.2, d.l * 0.5], [d.w * 0.3, d.h * 0.98, -d.l * 0.06]); },
  pack: (b, d, M, bad) => { if (d.h > 8) { const n = Math.max(2, Math.round(d.w / d.h)), r = Math.min(d.w / n, d.h) / 2; for (let i = 0; i < n; i++) b.cyl(bad ? M.grey : M.blue, r, d.l - 2, [-d.w / 2 + (i + 0.5) * d.w / n, r, 0], { rot: [Math.PI / 2, 0, 0], seg: 22 }); b.box(M.cream, [d.w, 0.3, d.l * 0.3], [0, r * 2, 0]); return; } b.box(M.black, [d.w, d.h, d.l], [0, d.h / 2, 0], { r: Math.min(1.4, d.h / 2.2) }); const n = Math.max(1, Math.round(d.w / 34)); for (let i = 0; i < n; i++) b.box(M.grey, [d.w / n - 3, 0.2, d.l - 5], [-d.w / 2 + (i + 0.5) * d.w / n, d.h + 0.02, 0]); b.box(M.white, [Math.min(20, d.w * 0.5), 0.1, d.l * 0.3], [0, d.h + 0.14, d.l * 0.12]); b.box(M.red, [Math.min(20, d.w * 0.5), 0.06, 1], [0, d.h + 0.2, d.l * 0.02]); if (bad) b.add(M.grey, new THREE.SphereGeometry(1, 24, 10).scale(d.w * 0.36, d.h * 0.42, d.l * 0.3), [0, d.h * 0.8, 0]); },
  motor: (b, d, M, bad) => { const r = Math.min(d.w, d.l) / 2; b.cyl(M.dull, r * 0.96, d.h * 0.8, [0, d.h * 0.4, 0], { seg: 36 }); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; b.box(bad ? M.burnt : M.copper, [r * 0.16, d.h * 0.5, r * 0.2], [Math.cos(a) * r * 0.97, d.h * 0.42, Math.sin(a) * r * 0.97], { rot: [0, -a, 0] }); } b.cyl(M.steel, r * 0.8, d.h * 0.1, [0, d.h * 0.85, 0], { r2: r * 0.62, seg: 32 }); b.cyl(M.steel, r * 0.13, d.h * 0.18, [0, d.h * 0.92, 0]); },
  pump: (b, d, M, bad) => { const r = d.w * 0.42; b.cyl(M.dull, r, d.l * 0.5, [0, r, -d.l * 0.05], { rot: [Math.PI / 2, 0, 0], seg: 28 }); b.cyl(bad ? M.burnt : M.copper, r * 1.06, d.l * 0.2, [0, r, -d.l * 0.05], { rot: [Math.PI / 2, 0, 0], seg: 28 }); b.cyl(M.white, r * 0.5, d.l * 0.9, [0, r, 0], { rot: [Math.PI / 2, 0, 0], seg: 18 }); b.box(M.black, [d.w * 0.9, 2, d.l * 0.6], [0, 1, 0], { r: 0.6 }); b.cyl(M.steel, r * 0.24, d.h * 0.7, [0, d.h * 0.65, d.l * 0.36], { seg: 14 }); },
  coil: (b, d, M, bad) => { if (d.l < 8) { b.box(M.mica, [d.w, d.h, 0.8], [0, d.h / 2, 0]); for (let i = 0; i < 13; i++) if (!bad || i !== 6) b.box(M.copper, [0.7, d.h * 0.86, 2], [-d.w * 0.45 + i * d.w * 0.075, d.h / 2, 0]); b.box(M.dull, [d.w, 1.4, d.l], [0, d.h - 0.7, 0]); return; } b.box(M.mica, [d.w, d.h, 0.8], [0, d.h / 2, 0]); b.box(M.mica, [d.w, 0.8, d.l * 0.9], [0, d.h / 2, 0]); for (let i = 0; i < 9; i++) ring(b, bad && i === 4 ? M.burnt : M.copper, d.h * 0.44, 0.5, [-d.w * 0.42 + i * d.w * 0.105, d.h / 2, 0], [0, Math.PI / 2, 0], 24); for (const s of [-1, 1]) ring(b, M.dull, d.h * 0.5, 0.9, [s * d.w * 0.48, d.h / 2, 0], [0, Math.PI / 2, 0], 28); },
  boiler: (b, d, M, bad) => { const r = Math.min(d.w, d.l) / 2; if (d.h < 10) { b.cyl(M.steel, r, d.h * 0.4, [0, d.h * 0.2, 0], { seg: 48 }); ring(b, bad ? M.burnt : M.copper, r * 0.7, d.h * 0.26, [0, d.h * 0.5, 0], undefined, 48); b.box(M.white, [r * 0.3, d.h * 0.7, r * 0.18], [r * 0.7, d.h * 0.6, r * 0.2]); return; } b.cyl(M.steel, r * 0.96, d.h * 0.8, [0, d.h * 0.42, 0], { seg: 40 }); b.add(M.steel, new THREE.SphereGeometry(r * 0.96, 32, 10, 0, TAU, 0, Math.PI / 2).scale(1, 0.34, 1), [0, d.h * 0.8, 0]); for (const y of [0.2, 0.62]) ring(b, bad ? M.burnt : M.copper, r * 0.98, 0.9, [0, d.h * y, 0], undefined, 40); b.cyl(M.copper, 1.4, d.h * 0.24, [r * 0.4, d.h * 0.96, 0]); },
  fuse: (b, d, M, bad) => { const r = d.h * 0.42; b.cyl(bad ? M.burnt : M.white, r, d.w * 0.6, [0, r + 0.6, 0], { rot: [0, 0, Math.PI / 2], seg: 16 }); for (const s of [-1, 1]) { b.cyl(M.steel, r * 1.1, d.w * 0.18, [s * d.w * 0.38, r + 0.6, 0], { rot: [0, 0, Math.PI / 2], seg: 16 }); b.box(M.dull, [1.2, r * 1.6, r * 2.4], [s * d.w * 0.4, r * 0.8, 0]); } b.box(M.black, [d.w, 0.8, d.l], [0, 0.4, 0], { r: 0.2 }); },
  cap: (b, d, M, bad) => { const r = d.l / 2; if (d.h > 14) { b.add(M.dull, new THREE.CapsuleGeometry(r, d.w - d.l, 4, 20).rotateZ(Math.PI / 2).scale(1, 1, 1), [0, r, 0]); b.box(M.dull, [d.w * 0.9, d.h - r, d.l * 0.94], [0, (d.h - r) / 2 + r * 0.6, 0], { r: r * 0.7 }); b.box(M.black, [d.w * 0.8, 1, d.l * 0.7], [0, d.h - 0.8, 0], { r: 0.4 }); for (const s of [-1, 1]) b.box(M.gold, [1, 3.6, 3], [s * d.w * 0.22, d.h + 1, 0]); if (bad) b.cyl(M.burnt, r * 0.7, 0.2, [0, d.h - 0.2, 0], { seg: 16 }); return; } b.cyl(bad ? M.burnt : M.white, r * 0.94, d.w, [0, r, 0], { rot: [0, 0, Math.PI / 2], seg: 26 }); b.cyl(M.black, r * 0.7, d.w + 0.3, [0, r, 0], { rot: [0, 0, Math.PI / 2], seg: 22 }); if (bad) b.add(M.burnt, new THREE.SphereGeometry(r * 0.7, 12, 8), [d.w * 0.5, r, 0]); },
  trafo: (b, d, M, bad) => { for (let i = 0; i < 9; i++) b.box(i % 2 ? M.dull : M.grey, [d.w, d.h * 0.9, d.l * 0.055], [0, d.h * 0.46, -d.l * 0.26 + i * d.l * 0.065]); b.box(bad ? M.burnt : M.copper, [d.w * 0.6, d.h * 0.62, d.l], [0, d.h * 0.48, 0], { r: 1.6 }); b.box(M.cream, [d.w * 0.62, d.h * 0.1, d.l * 1.01], [0, d.h * 0.5, 0], { r: 0.4 }); for (const s of [-1, 1]) b.box(M.gold, [1, 3, 2.4], [s * d.w * 0.2, d.h * 0.9, d.l * 0.3]); },
  magnetron: (b, d, M, bad) => { b.box(M.dull, [d.w, 1.6, d.l], [0, 0.8, 0]); b.box(M.dull, [d.w, 1.6, d.l], [0, d.h * 0.72, 0]); for (const s of [-1, 1]) b.box(M.dull, [1.4, d.h * 0.72, d.l], [s * (d.w / 2 - 0.7), d.h * 0.36, 0]); for (let i = 0; i < 6; i++) b.box(M.steel, [d.w * 0.86, 0.5, d.l * 0.9], [0, d.h * (0.12 + i * 0.1), 0]); b.cyl(M.copper, d.w * 0.2, d.h * 0.6, [0, d.h * 0.36, 0], { seg: 24 }); b.cyl(bad ? M.burnt : M.cream, d.w * 0.15, d.h * 0.2, [0, d.h * 0.82, 0], { seg: 24 }); b.cyl(M.steel, d.w * 0.12, d.h * 0.1, [0, d.h * 0.95, 0], { r2: d.w * 0.08, seg: 24 }); },
  switch: (b, d, M, bad) => { b.box(bad ? M.burnt : M.black, [d.w, d.h * 0.7, d.l], [0, d.h * 0.35, 0], { r: 0.8 }); b.box(M.red, [d.w * 0.5, d.h * 0.24, d.l * 0.4], [0, d.h * 0.8, 0], { r: 0.4, rot: [0, 0, 0.18] }); for (const s of [-1, 1]) b.box(M.gold, [1, d.h * 0.3, 1.8], [s * d.w * 0.4, d.h * 0.8, d.l * 0.3]); },
  stick: (b, d, M, bad) => { const r = d.w / 2; b.box(M.black, [d.w, d.h * 0.42, d.l], [0, d.h * 0.21, 0], { r: 0.8 }); for (const [x, z] of [[1, 0], [0, 1]]) b.box(bad ? M.burnt : M.green, [x ? 2 : d.w * 0.6, d.h * 0.4, x ? d.l * 0.6 : 2], [x * r, d.h * 0.24, z * r]); b.cyl(M.grey, r * 0.22, d.h * 0.4, [bad ? -1 : 0, d.h * 0.56, 0], { seg: 16 }); b.cyl(M.black, r * 0.7, d.h * 0.16, [bad ? -1.4 : 0, d.h * 0.84, 0], { seg: 32 }); ring(b, M.grey, r * 0.6, 0.5, [bad ? -1.4 : 0, d.h * 0.93, 0]); },
  speaker: (b, d, M, bad) => { const r = Math.min(d.w, d.l) / 2, y = d.h; b.box(M.black, [d.w, d.h * 0.24, d.l], [0, d.h * 0.88, 0], { r: 0.8 }); b.cyl(M.dull, r * 0.55, d.h * 0.5, [0, d.h * 0.25, 0], { seg: 32 }); b.cyl(M.grey, r * 0.55, d.h * 0.4, [0, d.h * 0.6, 0], { r2: r * 0.9, seg: 32 }); ring(b, M.black, r * 0.8, 0.9, [0, y, 0], undefined, 44); b.cyl(M.grey, r * 0.72, 0.5, [0, y - 0.1, 0], { seg: 40 }); b.add(M.dull, new THREE.SphereGeometry(r * 0.28, 24, 8, 0, TAU, 0, Math.PI / 2).scale(1, 0.5, 1), [0, y + 0.1, 0]); if (bad) for (const a of [0.4, 1.5, 2.5]) b.box(M.dark, [r * 1.2, 0.1, 0.5], [0, y + 0.22, 0], { rot: [0, a, 0] }); },
  blade: (b, d, M, bad, G) => { const r = d.w / 2, m = M.teal; for (let i = 0; i < 5; i++) { if (bad && i === 2) continue; const a = i / 5 * TAU, s = new THREE.Shape(); s.moveTo(r * 0.14, -r * 0.08); s.bezierCurveTo(r * 0.4, -r * 0.36, r * 0.86, -r * 0.4, r * 0.98, -r * 0.12); s.bezierCurveTo(r, r * 0.12, r * 0.6, r * 0.24, r * 0.14, r * 0.12); b.add(m, new THREE.ExtrudeGeometry(s, { depth: 0.9, bevelEnabled: false, curveSegments: 10 }).rotateX(Math.PI / 2).rotateX(0.14), [0, d.h * 0.5, 0], [0, a, 0]); } b.cyl(m, r * 0.17, d.h * 0.9, [0, d.h * 0.45, 0], { seg: 30 }); void G; },
  roller: (b, d, M) => { const r = d.h * 0.42; b.cyl(M.black, r * 0.6, d.w, [0, r, 0], { rot: [0, 0, Math.PI / 2], seg: 20 }); for (let i = 0; i < 36; i++) { const x = -d.w * 0.44 + i * d.w * 0.88 / 35; for (let k = 0; k < 3; k++) { const a = i * 0.24 + k * TAU / 3; b.box(k ? M.teal : M.red, [d.w * 0.02, r * 0.7, 1], [x, r + Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85], { rot: [a, 0, 0] }); } } for (const s of [-1, 1]) b.cyl(M.grey, r, 2.4, [s * (d.w / 2 - 1.2), r, 0], { rot: [0, 0, Math.PI / 2], seg: 20 }); },
  wheel: (b, d, M, bad) => { const r = Math.min(d.h, d.l) / 2; b.box(M.grey, [d.w * 0.6, d.h * 0.7, d.l], [0, d.h * 0.4, 0], { r: 1.4 }); b.cyl(M.black, r, d.w * 0.6, [d.w * 0.12, r, 0], { rot: [0, 0, Math.PI / 2], seg: 32 }); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; b.box(M.dark, [d.w * 0.62, 1.4, 1.6], [d.w * 0.12, r + Math.cos(a) * r, Math.sin(a) * r], { rot: [a, 0, 0] }); } b.cyl(bad ? M.burnt : M.dull, r * 0.4, d.w * 0.68, [d.w * 0.12, r, 0], { rot: [0, 0, Math.PI / 2], seg: 20 }); },
  strip: (b, d, M, bad) => { b.box(M.white, [d.w, d.h * 0.5, d.l], [0, d.h * 0.25, 0]); for (let i = 0; i < 9; i++) { const x = -d.w * 0.44 + i * d.w * 0.11; b.box(bad && i > 0 ? M.burnt : M.cream, [2.6, d.h * 0.5, 2.6], [x, d.h * 0.7, 0], { r: 0.2 }); b.add(M.steel, new THREE.SphereGeometry(1.7, 14, 6, 0, TAU, 0, Math.PI / 2).scale(1, 0.5, 1), [x, d.h * 0.9, 0]); } },
  gear: (b, d, M, bad) => { const r = d.w / 2; b.cyl(M.cream, r * 0.86, d.h * 0.8, [0, d.h * 0.4, 0], { seg: 40 }); for (let i = 0; i < 22; i++) if (!bad || i % 7 > 2) { const a = i / 22 * TAU; b.box(M.cream, [r * 0.2, d.h * 0.8, r * 0.16], [Math.cos(a) * r * 0.92, d.h * 0.4, Math.sin(a) * r * 0.92], { rot: [0, -a, 0] }); } b.cyl(M.steel, r * 0.3, d.h, [0, d.h * 0.5, 0], { seg: 24 }); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; b.cyl(M.grey, r * 0.14, 0.1, [Math.cos(a) * r * 0.58, d.h * 0.81, Math.sin(a) * r * 0.58], { seg: 18 }); } },
  coin: (b, d, M) => { b.cyl(M.black, d.w * 0.56, d.h * 0.6, [0, d.h * 0.3, 0], { seg: 30 }); b.cyl(M.steel, d.w * 0.48, d.h * 0.5, [0, d.h * 0.7, 0], { seg: 34 }); b.box(M.steel, [d.w * 0.3, 0.4, d.l * 0.6], [0, d.h, d.l * 0.2]); },
  lamp: (b, d, M, bad) => { b.cyl(M.dull, d.w * 0.3, d.h * 0.5, [0, d.h * 0.25, 0], { seg: 20 }); b.add(bad ? M.burnt : M.cream, new THREE.SphereGeometry(d.w * 0.36, 22, 14), [0, d.h * 0.66, 0]); },
  shield: (b, d, M) => { const s = new THREE.Shape(); s.moveTo(-d.w / 2, -d.l / 2); s.lineTo(d.w / 2, -d.l / 2); s.lineTo(d.w / 2, d.l / 2); s.lineTo(-d.w / 2, d.l / 2); s.closePath(); for (const [x, z] of d.screws) punch(s, x, z, 1.1); for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) punch(s, -d.w * 0.3 + j * d.w * 0.15, -d.l * 0.3 + i * d.l * 0.1, 1.3); b.add(M.steel, slab(s, d.h, d.w, d.l), [0, 0, 0]); },
};

// --- what you see from the outside ---

interface Dress { M: Mats; skin: THREE.Material; glow: THREE.Material; G: Gadget; top: number; b: Gadget['body'] }
type Paint = (b: StaticBuilder, o: Dress) => void;
const vents = (b: StaticBuilder, m: THREE.Material, x: number, y: number, z: number, n: number, step: number, size: V3) => { for (let i = 0; i < n; i++) b.box(m, size, [x + i * step, y, z]); };
const feet = (b: StaticBuilder, m: THREE.Material, w: number, l: number, y: number) => { for (const x of [-1, 1]) for (const z of [-1, 1]) b.cyl(m, 4, 1.4, [x * w, y, z * l], { seg: 20 }); };

const DRESS: Record<GadgetId, Paint> = {
  grip: (b, { M, glow }) => { b.box(M.black, [15, 4, 5], [-44, 11, -40], { r: 1.6, rot: [0, 0.35, 0] }); b.box(M.black, [15, 4, 5], [44, 11, -40], { r: 1.6, rot: [0, -0.35, 0] }); b.box(M.dark, [9, 3, 1], [0, 8, -43.2], { r: 0.6 }); b.box(glow, [14, 1, 1], [0, 13, -43], { r: 0.3 }); },
  toaster: (b, { M, b: B }) => { b.box(M.black, [3, 18, 8], [B.w / 2 + 0.6, 24, 0], { r: 1 }); b.box(M.dark, [2, 30, 3], [B.w / 2 - 0.4, 26, 0]); b.box(M.black, [7, 5, 14], [B.w / 2 + 4, 32, 0], { r: 1.6 }); b.cyl(M.steel, 6, 4, [B.w / 2 + 1, 26, 24], { rot: [0, 0, Math.PI / 2], seg: 28 }); },
  kettle: (b, { M, skin, b: B }) => { b.cyl(skin, 47, B.lift, [0, B.lift / 2, 0], { r2: 52, seg: 56 }); ringAt(b, M.steel, 52, 0.9, B.lift + 1); b.add(M.black, new THREE.TorusGeometry(26, 4.6, 12, 30, Math.PI).rotateZ(-Math.PI / 2).scale(1, 1, 1.2), [48, 30, 0]); b.box(skin, [16, 12, 20], [-50, 12, 0], { r: 4, rot: [0, 0, 0.5] }); b.box(M.glass, [1.4, 26, 7], [0, 26, 50.4], { rot: [0, 0, 0] }); },
  boom: (b, { M, glow, b: B }) => { for (let i = 0; i < 27; i++) b.box(M.black, [1.8, B.h - 9, 1], [-52 + i * 4, B.h / 2, B.l / 2 + 0.1], { r: 0.3 }); b.add(M.red, new THREE.TorusGeometry(9, 1.6, 8, 26, Math.PI), [B.w / 2 - 1, B.h / 2, 0], [0, 0, -Math.PI / 2]); for (let i = 0; i < 3; i++) b.box(i ? M.black : glow, [5, 1.4, 2], [-8 + i * 8, B.h * 0.55, -B.l / 2 - 0.2], { r: 0.4 }); },
  breeze: (b, { M, skin, glow, b: B }) => { b.box(skin, [14, 14, 40], [0, 8, B.l / 2 + 14], { r: 4 }); b.box(skin, [74, 16, 34], [0, 8, B.l / 2 + 46], { r: 7 }); for (let i = 0; i < 4; i++) b.box(i ? M.black : glow, [9, 1.6, 7], [-18 + i * 12, 16.4, B.l / 2 + 46], { r: 0.8 }); ringAt(b, M.steel, B.w / 2 - 6, 0.5, 6); },
  pocket: (b, { M, b: B }) => { b.box(M.glass, [90, 0.8, B.l - 8], [0, 0.1, 0]); for (const s of [-1, 1]) b.box(M.black, [22, 4, 3], [s * 58, 9, -B.l / 2 - 0.6], { r: 1.2 }); b.box(M.dark, [8, 2.4, 0.8], [14, 6, B.l / 2]); vents(b, M.dark, 24, 6, -B.l / 2 - 0.02, 7, 3, [1.6, 3, 0.4]); },
  laptop: (b, { M, b: B }) => { b.box(M.dark, [B.w - 18, 0.3, B.l - 20], [0, 0.05, 0]); b.cyl(M.black, 2.6, B.w - 30, [0, 4, -B.l / 2 - 1.4], { rot: [0, 0, Math.PI / 2], seg: 18 }); vents(b, M.dark, -66, 6, -B.l / 2 - 0.05, 12, 3.2, [1.8, 3.4, 0.5]); for (const [z, l] of [[-34, 7], [-20, 9], [-4, 9]]) b.box(M.dark, [0.8, 3, l], [B.w / 2, 5, z]); },
  station: (b, { M, glow, b: B }) => { b.box(M.dark, [58, 2, 0.8], [-34, 18, B.l / 2 + 0.1]); b.box(glow, [B.w - 16, 0.8, 0.8], [0, 9, B.l / 2 + 0.2]); b.cyl(M.steel, 3, 1, [56, 20, B.l / 2 + 0.2], { rot: [Math.PI / 2, 0, 0], seg: 24 }); for (let i = 0; i < 2; i++) b.box(M.dark, [8, 3, 0.8], [24 + i * 12, 20, B.l / 2 + 0.1], { r: 0.3 }); vents(b, M.dark, -20, 16, -B.l / 2 - 0.05, 18, 4.4, [2.4, 16, 0.5]); b.box(M.dark, [11, 4, 0.8], [-48, 6, -B.l / 2]); feet(b, M.black, 58, 48, -0.4); },
  dryer: (b, { M }) => { vents(b, M.dark, 0, 0, 0, 0, 0, [1, 1, 1]); b.box(M.black, [6, 24, 46], [-71, 14, -28], { r: 3 }); for (let i = 0; i < 7; i++) b.box(M.dark, [1, 18, 2], [68.4, 14, -44 + i * 5]); b.box(M.red, [8, 1.6, 16], [28, 6, 36], { r: 0.6 }); b.rod(M.black, 2.6, [28, 12, 58], [30, 5, 84]); },
  mixer: (b, { M, b: B }) => { b.cyl(M.steel, 8, 1.6, [0, 12, B.l / 2 + 0.6], { rot: [Math.PI / 2, 0, 0], seg: 36 }); b.cyl(M.black, 10, 4, [0, 20, B.l / 2 + 1.6], { rot: [Math.PI / 2, 0, 0], seg: 36 }); b.box(M.red, [1.4, 7, 1], [0, 23, B.l / 2 + 4]); for (let i = 0; i < 5; i++) b.box(M.white, [1, 2, 0.4], [Math.sin((i - 2) * 0.6) * 14, 20 + Math.cos((i - 2) * 0.6) * 14, B.l / 2 + 0.2]); },
  robot: (b, { M, glow, b: B }) => { b.add(M.black, new THREE.CylinderGeometry(B.w / 2 + 1.4, B.w / 2 + 1.4, 12, 60, 1, true, Math.PI * 0.55, Math.PI * 0.9), [0, 12, 0]); b.cyl(M.dark, 20, 0.6, [0, 0, 0], { seg: 36 }); b.box(glow, [12, 1.4, 1], [0, 18, B.l / 2 - 0.4]); },
  wave: (b, { M, glow, b: B }) => { const z = B.l / 2; b.box(M.black, [B.w - 38, B.h - 8, 3], [-17, B.h / 2, z + 1], { r: 1 }); b.box(M.glass, [B.w - 58, B.h - 22, 0.8], [-20, B.h / 2, z + 2.6]); b.box(M.steel, [3, B.h - 18, 4], [B.w / 2 - 41, B.h / 2, z + 4], { r: 1 }); b.box(M.black, [32, B.h - 8, 2], [B.w / 2 - 18, B.h / 2, z + 0.6], { r: 0.8 }); b.box(glow, [22, 8, 0.8], [B.w / 2 - 18, B.h - 14, z + 1.6]); for (let i = 0; i < 9; i++) b.box(M.grey, [5.4, 4.2, 0.8], [B.w / 2 - 26 + (i % 3) * 8, B.h - 26 - Math.floor(i / 3) * 6.6, z + 1.6], { r: 0.4 }); b.cyl(M.steel, 5, 2, [B.w / 2 - 18, 9, z + 2], { rot: [Math.PI / 2, 0, 0], seg: 26 });
    // The cooking cavity inside
    b.box(M.dull, [104, 34, 96], [-22, 20, 0], { r: 0.6 }); b.box(M.steel, [104, 1, 96], [-22, 38, 0]); b.box(M.dull, [34, 12, 20], [-26, 44, 0]); vents(b, M.dark, -64, 30, -z - 0.05, 12, 4, [2, 14, 0.5]); feet(b, M.black, 66, 46, -0.4); },
  tower: (b, { M, glow, b: B }) => { b.box(M.black, [2, B.h - 6, B.l - 6], [B.w / 2 + 0.6, B.h / 2, 0], { r: 0.8 }); for (let i = 0; i < 11; i++) b.box(M.grey, [0.8, B.h - 14, 5], [B.w / 2 + 1.8, B.h / 2, -46 + i * 8]); b.cyl(glow, 2.6, 1, [B.w / 2 + 2, B.h / 2, 54], { rot: [0, 0, Math.PI / 2], seg: 24 }); for (let i = 0; i < 5; i++) b.box(M.steel, [0.8, 12, 5], [-B.w / 2 - 0.1, 14 + (i % 2) * 16, -50 + i * 9]); b.box(M.dull, [0.8, 30, 30], [-B.w / 2 - 0.1, 22, 46]); },
  espresso: (b, { M, glow, b: B }) => { b.cyl(M.steel, 13, 4, [-14, 24, B.l / 2 + 1.6], { rot: [Math.PI / 2, 0, 0], seg: 36 }); b.rod(M.black, 3.4, [-14, 24, B.l / 2 + 4], [-14, 24, B.l / 2 + 24]); b.box(glow, [18, 5, 1], [34, 34, B.l / 2 + 0.2]); for (let i = 0; i < 3; i++) b.cyl(M.steel, 3, 1.2, [26 + i * 9, 22, B.l / 2 + 0.4], { rot: [Math.PI / 2, 0, 0], seg: 22 }); b.rod(M.steel, 1.4, [46, 10, B.l / 2], [54, 6, B.l / 2 + 22]); b.box(M.black, [B.w - 14, 6, 3], [0, 4, B.l / 2 + 1], { r: 1 }); },
  tv: (b, { M, glow, b: B }) => { b.box(M.black, [B.w + 2, 2.4, B.l + 2], [0, 0.8, 0], { r: 0.8 }); b.box(glow, [2, 0.8, 1], [B.w / 2 - 8, 2.4, B.l / 2 + 1]); b.box(M.cream, [B.w + 26, 0.5, B.l + 18], [0, -0.35, 0]); for (let i = 0; i < 3; i++) b.box(M.dark, [6, 0.6, 3.4], [66, 3, -24 + i * 6]); },
};
const LID: Partial<Record<GadgetId, Paint>> = {
  station: (b, { M, top }) => { vents(b, M.dark, 14, top + 0.02, 16, 14, 3.4, [1.7, 0.1, 40]); }, laptop: (b, { M, top }) => { vents(b, M.dark, -64, top + 0.02, -28, 10, 3, [1.4, 0.1, 22]); feet(b, M.black, 68, 44, top); }, tower: (b, { M, top }) => { b.box(M.glass, [104, 0.2, 88], [-6, top + 0.05, 0]); },
  wave: (b, { M, top }) => { vents(b, M.dark, -60, top + 0.02, -36, 12, 4.4, [2.4, 0.1, 18]); }, toaster: (b, { M, top }) => { feet(b, M.black, 44, 26, top); }, kettle: (b, { M, top }) => { b.cyl(M.black, 15, 1.4, [0, top + 0.3, 0], { seg: 36 }); b.cyl(M.gold, 3, 1.8, [0, top + 0.4, 0], { seg: 20 }); },
  tv: (b, { M, top }) => { vents(b, M.dark, -58, top + 0.02, -26, 26, 4.6, [2.6, 0.1, 9]); for (const [x, z] of [[-14, -10], [14, -10], [-14, 18], [14, 18]]) b.cyl(M.steel, 2.4, 0.4, [x, top + 0.1, z], { seg: 20 }); }, robot: (b, { M, top }) => { for (const s of [-1, 1]) b.box(M.black, [10, 7, 26], [s * 48, top - 1, 4], { r: 3 }); b.box(M.dark, [82, 0.3, 17], [0, top + 0.02, -34]); b.cyl(M.steel, 7, 4, [0, top, -58], { seg: 26 }); },
  boom: (b, { M, top }) => { feet(b, M.black, 40, 12, top); }, mixer: (b, { M, top }) => { feet(b, M.black, 26, 26, top); }, espresso: (b, { M, top }) => { vents(b, M.dark, -24, top + 0.02, 20, 10, 5, [2.6, 0.1, 30]); }, grip: (b, { M, top }) => { b.box(M.black, [40, 0.2, 22], [0, top + 0.02, -8], { r: 0.08 }); }, pocket: (b, { M, top }) => { vents(b, M.dark, 24, top + 0.02, -14, 8, 3, [1.4, 0.1, 14]); },
};
function ringAt(b: StaticBuilder, m: THREE.Material, r: number, t: number, y: number) { b.add(m, new THREE.TorusGeometry(r, t, 8, 60).rotateX(Math.PI / 2), [0, y, 0]); }
