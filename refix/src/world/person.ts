// People: blended volumes meshed per body segment, hung on joints and animated by hand.
import * as THREE from 'three';
import type { Hair, Look } from '../sim/people.ts';
import { surface, type P3 } from './surface.ts';
import { grain } from './textures.ts';

const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);
const egg = (p: P3, x: number, y: number, z: number, a: number, b: number, c: number) => { const u = (p[0] - x) / a, v = (p[1] - y) / b, w = (p[2] - z) / c, k = Math.hypot(u, v, w), g = Math.hypot(u / a, v / b, w / c); return g < 1e-6 ? -Math.min(a, b, c) : (k * (k - 1)) / g; };
const cap = (p: P3, ax: number, ay: number, az: number, bx: number, by: number, bz: number, ra: number, rb: number) => {
  const dx = bx - ax, dy = by - ay, dz = bz - az, px = p[0] - ax, py = p[1] - ay, pz = p[2] - az, t = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)));
  return Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - (ra + (rb - ra) * t);
};
const fold = (p: P3, k: number) => (Math.sin(p[1] * 38 + Math.sin(p[0] * 17 + p[2] * 13 + p[1] * 9) * 2.6 + p[0] * 8) * 0.5 + Math.sin(p[1] * 61 - p[0] * 33 + p[2] * 29) * Math.sin(p[1] * 13 + p[0] * 21) * 0.5) * k * 0.8;

function head(q: P3) {
  const p: P3 = [Math.abs(q[0]), q[1], q[2]];
  let d = egg(p, 0, 0.188, -0.01, 0.077, 0.096, 0.095);
  d = smin(d, egg(p, 0, 0.12, 0.016, 0.061, 0.062, 0.066), 0.055); d = smin(d, egg(p, 0.034, 0.138, 0.044, 0.03, 0.034, 0.032), 0.04); d = smin(d, egg(p, 0.045, 0.108, 0.006, 0.02, 0.028, 0.03), 0.04);
  d = smin(d, cap(p, 0, 0.199, 0.074, 0.04, 0.196, 0.066, 0.012, 0.009), 0.022);
  d = -smin(-d, egg(p, 0.031, 0.173, 0.098, 0.017, 0.011, 0.018), 0.012);
  d = smin(d, cap(p, 0, 0.178, 0.086, 0, 0.146, 0.103, 0.006, 0.0105), 0.014); d = smin(d, egg(p, 0.009, 0.143, 0.094, 0.008, 0.007, 0.009), 0.008);
  d = smin(d, egg(p, 0, 0.111, 0.068, 0.026, 0.016, 0.017), 0.02); d = smin(d, egg(p, 0, 0.078, 0.066, 0.02, 0.015, 0.015), 0.03);
  d = smin(d, egg(p, 0.078, 0.166, -0.008, 0.008, 0.029, 0.017), 0.008);
  return smin(d, cap(p, 0, -0.05, -0.02, 0, 0.09, -0.012, 0.047, 0.043), 0.03);
}
const HAIR: Record<Exclude<Hair, 'bald'>, (p: P3) => number> = {
  short: p => smax(smax(egg(p, 0, 0.2, -0.016, 0.086, 0.1, 0.103), p[2] - (0.03 + (p[1] - 0.2) * 1.25), 0.012), 0.125 - p[1] - Math.max(0, -p[2]) * 0.2, 0.012) + Math.sin(p[0] * 260 + p[2] * 90) * 0.0008,
  curly: p => smax(smax(egg(p, 0, 0.212, -0.02, 0.1, 0.108, 0.113), p[2] - (0.04 + (p[1] - 0.205) * 1.2), 0.015), 0.118 - p[1], 0.02) + Math.sin(p[0] * 150) * Math.sin(p[1] * 150) * Math.sin(p[2] * 150) * 0.007,
  long: p => { const top = smax(egg(p, 0, 0.2, -0.016, 0.088, 0.102, 0.105), p[2] - (0.028 + (p[1] - 0.2) * 1.25), 0.012), back = smax(egg(p, 0, 0.085, -0.045, 0.098, 0.17, 0.068), p[2] - 0.012 + Math.max(0, 0.055 - Math.abs(p[0])) * 1.1, 0.012); return smin(top, back, 0.03) + Math.sin(p[0] * 210 + Math.sin(p[1] * 40)) * 0.0014; },
  bun: p => smin(HAIR.short(p), egg(p, 0, 0.262, -0.098, 0.042, 0.038, 0.04), 0.015) + Math.sin(p[1] * 180 + p[0] * 160) * 0.0006,
};
const torso = (p: P3) => {
  // A loose top: straight sides, open hem, a collar standing off the neck
  let d = egg(p, 0, 0.33, 0, 0.18, 0.24, 0.118); d = smin(d, egg(p, 0, 0.08, 0.004, 0.172, 0.3, 0.122), 0.09); d = smin(d, cap(p, 0, 0.462, -0.01, Math.sign(p[0] || 1) * 0.158, 0.424, -0.01, 0.062, 0.062), 0.07);
  d = smin(d, cap(p, 0, 0.45, -0.014, 0, 0.51, -0.012, 0.082, 0.064), 0.04);
  d = smax(d, -cap(p, 0, 0.47, -0.012, 0, 0.6, -0.008, 0.05, 0.056), 0.006); d = smax(d, -egg(p, 0, -0.17, 0, 0.162, 0.13, 0.112), 0.006);
  return smax(smax(d, p[1] - 0.522, 0.006), -0.125 - p[1], 0.006) + fold(p, 0.0045 * (1.2 - p[1]));
};
const hips = (p: P3) => smin(egg(p, 0, -0.045, 0, 0.152, 0.115, 0.108), cap(p, -0.08, -0.08, 0, 0.08, -0.08, 0, 0.082, 0.082), 0.05);
const upper = (p: P3) => smin(cap(p, 0, -0.03, 0, 0, -0.285, 0, 0.055, 0.05), egg(p, 0, 0.002, 0, 0.055, 0.052, 0.058), 0.03) + fold(p, 0.004);
const fore = (p: P3) => smax(cap(p, 0, 0, 0, 0, -0.245, 0.004, 0.05, 0.039), -0.238 - p[1], 0.005) + fold(p, 0.0042);
const palm = (p: P3) => {
  let d = cap(p, 0, -0.225, 0.003, 0, -0.262, 0.004, 0.024, 0.024); d = smin(d, egg(p, 0, -0.3, 0.006, 0.017, 0.046, 0.039), 0.02);
  for (let i = 0; i < 4; i++) { const z = 0.031 - i * 0.0175, l = [0.058, 0.066, 0.061, 0.046][i]; d = smin(d, cap(p, 0, -0.335, z, 0.012, -0.338 - l, z * 0.85, 0.0088, 0.0068), 0.007); }
  return smin(d, cap(p, 0, -0.285, 0.03, 0.012, -0.332, 0.056, 0.0115, 0.0085), 0.012);
};
const thigh = (p: P3) => cap(p, 0, 0, 0, 0, -0.42, 0, 0.088, 0.066) + fold(p, 0.0045);
const shin = (p: P3) => smax(cap(p, 0, 0, 0, 0, -0.41, -0.006, 0.067, 0.062), -0.402 - p[1], 0.006) + fold(p, 0.0048);
const shoe = (p: P3) => smax(smin(cap(p, 0, 0, -0.012, 0, -0.03, -0.01, 0.045, 0.047), cap(p, 0, -0.03, -0.03, 0, -0.036, 0.135, 0.042, 0.037), 0.03), -0.062 - p[1], 0.006);

/** Where the face is, straight ahead at a given height. */
const front = (y: number) => { let z = 0.13; while (head([0, y, z]) > 0 && z > 0) z -= 0.0005; return z; };

type Seg = 'head' | 'torso' | 'hips' | 'upper' | 'fore' | 'palm' | 'thigh' | 'shin' | 'shoe' | `hair-${Exclude<Hair, 'bald'>}`;
const cache = new Map<Seg, THREE.BufferGeometry>();
function seg(id: Seg): THREE.BufferGeometry {
  let g = cache.get(id); if (g) return g;
  const make = (f: (p: P3) => number, lo: P3, hi: P3, step: number) => surface(f, lo, hi, step, 0.09);
  if (id.startsWith('hair-')) g = make(HAIR[id.slice(5) as Exclude<Hair, 'bald'>], [-0.125, -0.1, -0.16], [0.125, 0.34, 0.125], 0.0075);
  else g = ({
    head: () => make(head, [-0.1, -0.06, -0.12], [0.1, 0.3, 0.13], 0.0052), torso: () => make(torso, [-0.25, -0.15, -0.155], [0.25, 0.56, 0.155], 0.012), hips: () => make(hips, [-0.19, -0.19, -0.13], [0.19, 0.1, 0.13], 0.014),
    upper: () => make(upper, [-0.08, -0.36, -0.08], [0.08, 0.08, 0.08], 0.011), fore: () => make(fore, [-0.065, -0.27, -0.065], [0.065, 0.065, 0.065], 0.01), palm: () => make(palm, [-0.035, -0.42, -0.05], [0.04, -0.19, 0.075], 0.0052),
    thigh: () => make(thigh, [-0.11, -0.52, -0.11], [0.11, 0.11, 0.11], 0.014), shin: () => make(shin, [-0.085, -0.43, -0.085], [0.085, 0.085, 0.085], 0.013), shoe: () => make(shoe, [-0.06, -0.08, -0.09], [0.06, 0.055, 0.19], 0.009),
  } as Record<string, () => THREE.BufferGeometry>)[id]();
  cache.set(id, g!);
  return g!;
}

let weave: THREE.Texture | null = null;
export type Pose = 'stand' | 'talk' | 'work';

export class Person {
  readonly group = new THREE.Group();
  private body = new THREE.Group();
  private chest = new THREE.Group();
  private neck = new THREE.Group();
  private arms: [THREE.Group, THREE.Group][] = [];
  private legs: [THREE.Group, THREE.Group, THREE.Group][] = [];
  private lids: THREE.Mesh[] = [];
  private mats: THREE.Material[] = [];
  private t = Math.random() * 20;
  private stride = 0;
  private gait = 0;
  pose: Pose = 'stand';
  /** World point to look at, if any. */
  look: THREE.Vector3 | null = null;

  constructor(o: Look) {
    weave ??= grain(71, 2.6);
    const std = (p: THREE.MeshStandardMaterialParameters) => { const m = new THREE.MeshStandardMaterial(p); this.mats.push(m); return m; };
    const skin = std({ color: o.skin, roughness: 0.55 }), lip = std({ color: new THREE.Color(o.skin).multiply(new THREE.Color(0xc98a84)), roughness: 0.45 }), cloth = { roughness: 0.95, normalMap: weave, normalScale: new THREE.Vector2(0.5, 0.5) };
    const top = std({ color: o.top, ...cloth }), legs = std({ color: o.legs, ...cloth }), hair = std({ color: o.hair, roughness: 0.6 }), shoes = std({ color: 0x1b1a19, roughness: 0.5 }), white = std({ color: 0xe9e6e0, roughness: 0.2 }), iris = std({ color: [0x4a2f1c, 0x35505c, 0x3f4d34][o.top % 3], roughness: 0.1 }), pupil = std({ color: 0x050505, roughness: 0.05 });
    const add = (p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; p.add(q); return q; };
    const at = (p: THREE.Object3D, x: number, y: number, z: number) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };
    this.group.add(this.body); this.group.scale.set(o.broad * (o.height / 1.76), o.height / 1.76, (0.5 + o.broad / 2) * (o.height / 1.76));
    add(this.body, seg('hips'), legs, 0, 0.93, 0);
    this.chest.position.y = 0.95; this.body.add(this.chest); add(this.chest, seg('torso'), top);
    this.neck.position.set(0, 0.525, -0.004); this.chest.add(this.neck); add(this.neck, seg('head'), skin);
    if (o.style !== 'bald') add(this.neck, seg(`hair-${o.style}`), hair);
    for (const s of [-1, 1]) {
      const eye = at(this.neck, s * 0.031, 0.1715, 0.0725);
      add(eye, new THREE.SphereGeometry(0.0128, 18, 14), white).castShadow = false; add(eye, new THREE.SphereGeometry(0.01295, 22, 8, 0, Math.PI * 2, 0, 0.52).rotateX(Math.PI / 2), iris).castShadow = false; add(eye, new THREE.SphereGeometry(0.0131, 16, 6, 0, Math.PI * 2, 0, 0.24).rotateX(Math.PI / 2), pupil).castShadow = false;
      const lid = add(eye, new THREE.SphereGeometry(0.0138, 18, 8, 0, 6.3, 0, 1.35), skin); lid.rotation.x = -0.09; this.lids.push(lid);
      const brow = add(this.neck, new THREE.CapsuleGeometry(0.0024, 0.024, 3, 8).rotateZ(Math.PI / 2), hair, s * 0.032, 0.1985, 0.0825); brow.rotation.set(0, s * 0.42, s * -0.04);
      const sh = at(this.chest, s * 0.186, 0.418, -0.01); add(sh, seg('upper'), top); const el = at(sh, 0, -0.285, 0); add(el, seg('fore'), top); add(el, seg('palm'), skin).scale.x = -s;
      sh.rotation.z = s * 0.1; this.arms.push([sh, el]);
      const hip = at(this.body, s * 0.083, 0.9, 0); add(hip, seg('thigh'), legs); const kn = at(hip, 0, -0.42, 0); add(kn, seg('shin'), legs); const an = at(kn, 0, -0.418, 0); add(an, seg('shoe'), shoes); this.legs.push([hip, kn, an]);
    }
    const mouth = (y: number, tube: number, z: number) => add(this.neck, new THREE.TorusGeometry(0.05, tube, 8, 20, 0.72).rotateZ(Math.PI / 2 - 0.36).rotateX(Math.PI / 2), lip, 0, y, z - 0.0502);
    mouth(0.1128, 0.0026, front(0.1128)); mouth(0.1082, 0.0032, front(0.1082));
  }

  update(dt: number, moved: number) {
    this.t += dt; this.stride += moved * 4.6;
    const speed = moved / Math.max(dt, 1e-3); this.gait += (Math.min(1, speed / 0.9) - this.gait) * Math.min(1, dt * 7);
    const k = this.gait, t = this.t, idle = 1 - k, breathe = Math.sin(t * 1.5);
    this.legs.forEach(([hip, knee, foot], i) => {
      const a = this.stride + i * Math.PI, sw = Math.sin(a), bend = Math.max(0, Math.cos(a));
      hip.rotation.x = -sw * 0.42 * k; knee.rotation.x = (0.06 + bend * 0.85) * k; foot.rotation.x = (sw * 0.22 - bend * 0.3) * k;
    });
    this.body.position.y = -0.018 * k + Math.abs(Math.sin(this.stride)) * 0.02 * k - 0.004 * idle;
    this.body.rotation.z = Math.sin(t * 0.45) * 0.012 * idle; this.chest.rotation.set(0.03 * k + breathe * 0.006 + (this.pose === 'work' ? 0.2 : 0), Math.sin(this.stride) * 0.09 * k, 0);
    this.arms.forEach(([sh, el], i) => {
      const sw = Math.sin(this.stride + (1 - i) * Math.PI), talk = this.pose === 'talk' && i === 1, work = this.pose === 'work';
      const up = work ? -0.72 + Math.sin(t * 2.3 + i * 2) * 0.03 : talk ? -0.35 + Math.sin(t * 1.7) * 0.12 : 0, bend = work ? -1.05 + Math.sin(t * 3.1 + i) * 0.05 : talk ? -1.25 + Math.sin(t * 2.6) * 0.25 : -0.16;
      sh.rotation.x += (up * idle - sw * 0.36 * k - sh.rotation.x) * Math.min(1, dt * 8); el.rotation.x += (bend * idle - (0.35 + Math.max(0, sw) * 0.3) * k - el.rotation.x) * Math.min(1, dt * 8);
      sh.rotation.y = work ? (i ? -0.35 : 0.35) : 0;
    });
    let yaw = Math.sin(t * 0.31) * 0.16 * idle, pitch = Math.sin(t * 0.23) * 0.04;
    if (this.pose === 'work') { yaw = Math.sin(t * 0.4) * 0.05; pitch = 0.42; }
    if (this.look) { const v = this.group.worldToLocal(this.look.clone()); yaw = Math.max(-1.1, Math.min(1.1, Math.atan2(v.x, v.z))); pitch = Math.max(-0.4, Math.min(0.5, -Math.atan2(v.y - 1.62, Math.hypot(v.x, v.z)))); }
    const q = Math.min(1, dt * 6); this.neck.rotation.y += (yaw - this.neck.rotation.y) * q; this.neck.rotation.x += (pitch - this.neck.rotation.x) * q;
    const blink = (t % 4.1) < 0.12; for (const l of this.lids) l.rotation.x = blink ? 1.2 : -0.09;
  }
  dispose() { this.group.removeFromParent(); for (const m of this.mats) m.dispose(); this.group.traverse(o => { const g = (o as THREE.Mesh).geometry; if (g && ![...cache.values()].includes(g)) g.dispose(); }); }
}

/** Someone who walks from point to point. */
export class Walker {
  readonly person: Person;
  path: { x: number; z: number }[] = [];
  yaw = 0;
  speed = 1.15;
  private wait = 0;
  x: number; z: number;
  constructor(look: Look, x: number, z: number) { this.person = new Person(look); this.x = x; this.z = z; this.place(); }
  get there() { return !this.path.length; }
  pause(s: number) { this.wait = Math.max(this.wait, s); }
  /** Turn to face a direction while standing. */
  face: number | null = null;
  step(dt: number) {
    let moved = 0;
    if (this.wait > 0) this.wait -= dt;
    else if (this.path.length) {
      const p = this.path[0], dx = p.x - this.x, dz = p.z - this.z, d = Math.hypot(dx, dz), go = Math.min(d, this.speed * dt);
      this.turn(Math.atan2(dx, dz), dt * 7);
      if (d < 0.03) this.path.shift(); else { this.x += (dx / d) * go; this.z += (dz / d) * go; moved = go; }
    } else if (this.face != null) this.turn(this.face, dt * 5);
    this.place(); this.person.update(dt, moved);
  }
  private turn(to: number, k: number) { const d = Math.atan2(Math.sin(to - this.yaw), Math.cos(to - this.yaw)); this.yaw += d * Math.min(1, k); }
  private place() { this.person.group.position.set(this.x, 0, this.z); this.person.group.rotation.y = this.yaw; }
}
