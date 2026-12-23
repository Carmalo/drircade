// How people stand, walk, look and talk. The bodies come from human.ts.
import * as THREE from 'three';
import type { Look } from '../sim/people.ts';
import { faceIndex, figure, type Face, type Figure } from './human.ts';

export type Pose = 'stand' | 'talk' | 'work' | 'sit';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const X = V(1), Y = V(0, 1), Z = V(0, 0, 1);
const turn = (axis: THREE.Vector3, a: number) => Q().setFromAxisAngle(axis, a);
const mix = (a: number, b: number, k: number) => a + (b - a) * k, ease = (k: number) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
const TAU = Math.PI * 2;

interface Arm { side: number; shoulder: THREE.Bone; share: THREE.Quaternion; upper: THREE.Bone; fore: THREE.Bone; twist: THREE.Bone; hand: THREE.Bone; hang: THREE.Quaternion; foreHang: THREE.Quaternion; swing: number; flex: number; out: number }
interface Leg { side: number; hip: THREE.Bone; knee: THREE.Bone; foot: THREE.Bone; toe: THREE.Bone; hipAt: THREE.Vector3; thigh: THREE.Vector3; shin: THREE.Vector3; ball: THREE.Vector3; ankle: number }

export class Person {
  readonly group = new THREE.Group();
  /** Resolves once the body is on screen. */
  readonly ready: Promise<void>;
  private fig: Figure | null = null;
  private gone = false;
  private arms: Arm[] = [];
  private legs: Leg[] = [];
  private t = Math.random() * 50;
  private phase = Math.random();
  private gait = 0;
  private lean = Math.random() < 0.5 ? -1 : 1; private leanTo = this.lean; private shiftIn = 3 + Math.random() * 6;
  private yaw = 0; private pitch = 0; private eyeYaw = 0; private eyePitch = 0;
  private blinkIn = 1 + Math.random() * 3; private blink = 0; private dart = { x: 0, y: 0, in: 0 };
  private speech = 0; private sound: Face | null = null; private soundIn = 0;
  private face: Partial<Record<Face, number>> = {};
  /** -1 cross, 0 neutral, 1 friendly */
  mood = 0.35;
  pose: Pose = 'stand';
  /** World point to look at, if any. */
  look: THREE.Vector3 | null = null;

  constructor(o: Look) {
    this.ready = figure(o).then(f => {
      if (this.gone) { f.dispose(); return; }
      this.fig = f; this.group.add(f.root); this.rig(f); this.update(0, 0);
    }, e => console.warn('person', e));
  }

  /** Far away, the small parts of the face are not worth drawing. */
  set close(on: boolean) { if (this.fig && on !== this.near) { this.near = on; for (const m of this.fig.root.children) if (['lashes', 'teeth', 'tongue', 'cornea', 'soft'].includes(m.name)) m.visible = on; } }
  private near = true;

  /** Move the mouth for this many seconds. */
  say(seconds: number) { this.speech = Math.max(this.speech, seconds); }

  private rig(f: Figure) {
    const at = (n: string) => f.joints[Object.keys(f.bones).indexOf(n)];
    for (const [side, s] of [[1, 'L'], [-1, 'R']] as const) {
      const sh = at('upperarm01.' + s), el = at('lowerarm01.' + s), wr = at('wrist.' + s);
      const hang = Q().setFromUnitVectors(el.clone().sub(sh).normalize(), V(side * 0.23, -1, -0.02).normalize());
      const now = wr.clone().sub(el).normalize().applyQuaternion(hang), foreHang = Q().setFromUnitVectors(now, V(side * 0.09, -1, 0.15).normalize()).multiply(hang);
      this.arms.push({ side, shoulder: f.bones['shoulder01.' + s], share: Q().slerp(hang, 0.42), upper: f.bones['upperarm01.' + s], fore: f.bones['lowerarm01.' + s], twist: f.bones['lowerarm02.' + s], hand: f.bones['wrist.' + s], hang, foreHang, swing: 0, flex: 0, out: 0 });
      const hip = at('upperleg01.' + s), kn = at('lowerleg01.' + s), an = at('foot.' + s), toe = at('toe1-1.' + s);
      this.legs.push({ side, hip: f.bones['upperleg01.' + s], knee: f.bones['lowerleg01.' + s], foot: f.bones['foot.' + s], toe: f.bones['toe1-1.' + s], hipAt: hip.clone().sub(at('root')), thigh: kn.clone().sub(hip), shin: an.clone().sub(kn), ball: V(0, toe.y - an.y, toe.z - an.z), ankle: an.y });
    }
  }

  update(dt: number, moved: number) {
    this.t += dt; const f = this.fig; if (!f) return;
    const b = f.bones, t = this.t, root = b.root, rest = f.joints[0], leg = this.legs[0].thigh.length() + this.legs[0].shin.length();
    const stride = leg * 1.38; this.phase = (this.phase + moved / stride) % 1;
    const speed = moved / Math.max(dt, 1e-3); this.gait += ((speed > 0.05 ? 1 : 0) - this.gait) * Math.min(1, dt * 6);
    const k = ease(this.gait), idle = 1 - k, p = this.phase, wave = (q: number, off = 0) => Math.cos(TAU * (p * q - off));
    if ((this.shiftIn -= dt) < 0) { this.shiftIn = 5 + Math.random() * 9; this.leanTo = this.pose === 'work' ? 0 : -Math.sign(this.lean || 1) * (0.5 + Math.random() * 0.5); }
    this.lean += (this.leanTo - this.lean) * Math.min(1, dt * 1.6);
    const breathe = Math.sin(t * 1.55), work = this.pose === 'work', talk = this.pose === 'talk';

    // Hips: over the standing leg when idle; up, down and across with each step
    root.position.set(rest.x + (this.lean * 0.03 + Math.sin(t * 0.7) * 0.003) * idle + wave(1, 0.3) * 0.018 * k, rest.y - 0.008 * idle - (0.019 + wave(2) * 0.012) * k, rest.z + (Math.sin(t * 0.53) * 0.004 + (work ? 0.02 : 0)) * idle);
    root.rotation.set(0.02 * k + (work ? 0.08 : 0) * idle, -wave(1) * 0.085 * k + this.lean * 0.03 * idle, this.lean * 0.035 * idle + wave(1, 0.27) * 0.04 * k);
    b.spine05.rotation.set(0.01 * idle + (work ? 0.07 : 0) * idle, wave(1) * 0.05 * k, -root.rotation.z * 0.6);
    b.spine03.rotation.set(0.015 * k + breathe * 0.006 + (work ? 0.12 : 0) * idle, wave(1) * 0.06 * k, -root.rotation.z * 0.5);
    b.spine01.rotation.set(-breathe * 0.008 + (work ? 0.14 : 0) * idle, wave(1) * 0.06 * k + Math.sin(t * 0.37) * 0.015 * idle, 0);
    for (const s of ['L', 'R']) b['clavicle.' + s].rotation.z = (s === 'L' ? 1 : -1) * (breathe * 0.008 - 0.02);

    this.sat += ((this.pose === 'sit' ? 1 : 0) - this.sat) * (dt ? Math.min(1, dt * 5) : 1);
    if (this.sat > 0.01) { root.position.y -= leg * 0.46 * this.sat; root.position.z -= 0.06 * this.sat; }
    this.stepLegs(k, p, stride);
    this.moveArms(dt, k, idle, talk, work);
    this.turnHead(dt, idle, work);
    if (this.near) this.moveFace(dt);
  }

  private sat = 0;
  private stepLegs(k: number, p: number, stride: number) {
    const root = this.fig!.bones.root, inv = root.quaternion.clone().invert(), STANCE = 0.61, front = stride * 0.27;
    for (const l of this.legs) {
      const q = (p + (l.side > 0 ? 0 : 0.5)) % 1, down = q < STANCE, u = down ? q / STANCE : 1, w = down ? 0 : (q - STANCE) / (1 - STANCE);
      // The foot on the ground moves back exactly as fast as the body moves forward, so it never slides
      const back = front - STANCE * stride, z = down ? front - q * stride : mix(back, front, ease(w * 0.92 + 0.08 * w));
      const off = down ? ease((u - 0.58) / 0.42) * 0.62 : 0.62 * Math.pow(1 - w, 1.4), strike = down ? Math.max(0, 1 - u / 0.16) * 0.3 : ease((w - 0.45) / 0.55) * 0.3, lift = Math.sin(Math.PI * w) * 0.045;
      // Rolling onto the ball of the foot carries the ankle up and forward
      const roll = l.ball.clone().sub(l.ball.clone().applyAxisAngle(X, off));
      const step = V(l.side * 0.052, l.ankle + lift + roll.y + strike * 0.05, z + roll.z), stand = V(l.side * 0.098, l.ankle, l.side * 0.022 + (l.side * this.lean < 0 ? 0.035 : 0) + this.sat * 0.36);
      const goal = stand.lerp(step, k), pitch = (off - strike) * k, splay = mix(0.17, 0.09, k) * l.side;
      const v = goal.sub(root.position).applyQuaternion(inv).sub(l.hipAt), a = l.thigh.length(), c = l.shin.length(), d = Math.min(v.length(), (a + c) * 0.9985), n = v.clone().normalize();
      const bend = Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - c * c) / (2 * a * d)))), pole = V(l.side * 0.12, 0, 1); pole.addScaledVector(n, -pole.dot(n)).normalize();
      const td = n.clone().multiplyScalar(Math.cos(bend)).addScaledVector(pole, Math.sin(bend)), sd = n.multiplyScalar(d).addScaledVector(td, -a).normalize();
      const thigh = Q().setFromUnitVectors(l.thigh.clone().normalize(), td), shin = Q().setFromUnitVectors(l.shin.clone().normalize(), sd);
      l.hip.quaternion.copy(thigh); l.knee.quaternion.copy(thigh.invert().multiply(shin));
      l.foot.quaternion.copy(shin.invert().multiply(inv).multiply(turn(Y, splay)).multiply(turn(X, pitch)));
      l.toe.rotation.x = -off * k * 0.9;
    }
  }

  private moveArms(dt: number, k: number, idle: number, talk: boolean, work: boolean) {
    const t = this.t, q = Math.min(1, dt ? dt * 7 : 1);
    for (const a of this.arms) {
      const step = -a.side * Math.cos(TAU * this.phase), n = (f: number, o = 0) => Math.sin(t * f + o + a.side * 1.7) * 0.6 + Math.sin(t * f * 1.73 + o * 2) * 0.4;
      let swing = n(0.4) * 0.02, flex = 0.1 + n(0.3, 2) * 0.03, out = 0;
      if (talk) { const on = this.speech > 0 ? 1 : 0.35, lead = a.side < 0 ? 1 : 0.55; swing += (0.22 + n(1.9) * 0.14) * lead * on; flex += (0.95 + n(2.6, 1) * 0.3) * lead * on; out = 0.1 * on; }
      if (work) { swing = 0.5 + n(1.3) * 0.03; flex = 1.02 + n(2.1, 1) * 0.06; out = -0.12; }
      swing = swing * idle + (0.03 + step * 0.36) * k; flex = flex * idle + (0.24 + Math.max(0, step) * 0.34) * k;
      a.swing += (swing - a.swing) * q; a.flex += (flex - a.flex) * q; a.out += (out * idle - a.out) * q;
      const lift = turn(X, -a.swing).multiply(turn(Z, a.side * a.out)), up = lift.clone().multiply(a.hang), low = turn(X, -a.swing - a.flex).multiply(turn(Z, -a.side * Math.max(0, a.flex - 0.5) * 0.55)).multiply(a.foreHang);
      a.shoulder.quaternion.copy(a.share); a.upper.quaternion.copy(a.share.clone().invert().multiply(up)); a.fore.quaternion.copy(up.invert().multiply(low));
      const axis = a.hand.position.clone().normalize(); a.twist.quaternion.copy(turn(axis, a.side * mix(-0.05, work ? 0.5 : 0.5, Math.min(1, a.flex * 1.4)))); a.hand.quaternion.copy(turn(X, work ? 0.25 : 0.06));
    }
  }

  private turnHead(dt: number, idle: number, work: boolean) {
    const b = this.fig!.bones, t = this.t; let yaw = (Math.sin(t * 0.31) * 0.2 + Math.sin(t * 0.83) * 0.07) * idle, pitch = Math.sin(t * 0.23) * 0.04;
    if (work) { yaw = Math.sin(t * 0.4) * 0.05; pitch = 0.3; }
    if (this.look) { this.group.updateWorldMatrix(true, false); const v = this.group.worldToLocal(this.look.clone()), h = this.fig!.joints[6]; yaw = Math.atan2(v.x, v.z); pitch = -Math.atan2(v.y - h.y - this.fig!.root.position.y, Math.hypot(v.x, v.z)); }
    if ((this.dart.in -= dt) < 0) this.dart = { x: (Math.random() - 0.5) * 0.09, y: (Math.random() - 0.5) * 0.05, in: 0.4 + Math.random() * 1.8 };
    // The eyes get there first, the head follows most of the way
    const cy = Math.max(-1.05, Math.min(1.05, yaw * 0.82)), cp = Math.max(-0.4, Math.min(0.5, pitch * 0.75)) + (this.speech > 0 ? Math.sin(t * 5.1) * 0.02 + Math.sin(t * 2.3) * 0.025 : 0), q = dt ? Math.min(1, dt * 4.5) : 1;
    this.yaw += (cy - this.yaw) * q; this.pitch += (cp - this.pitch) * q;
    b.neck01.rotation.set(this.pitch * 0.4, this.yaw * 0.4, 0); b.head.rotation.set(this.pitch * 0.6, this.yaw * 0.6, Math.sin(t * 0.43) * 0.02 + this.yaw * -0.06);
    const ey = Math.max(-0.45, Math.min(0.45, yaw - this.yaw + this.dart.x)), ep = Math.max(-0.3, Math.min(0.35, pitch - this.pitch + this.dart.y)), e = dt ? Math.min(1, dt * 22) : 1;
    this.eyeYaw += (ey - this.eyeYaw) * e; this.eyePitch += (ep - this.eyePitch) * e;
    for (const s of ['L', 'R']) b['eye.' + s].rotation.set(this.eyePitch, this.eyeYaw, 0);
  }

  private moveFace(dt: number) {
    const want: Partial<Record<Face, number>> = { smile: Math.max(0, this.mood) * 0.55, frown: Math.max(0, -this.mood) * 0.6, browDown: Math.max(0, -this.mood) * 0.5 + (this.pose === 'work' ? 0.25 : 0), browUp: 0.04 };
    if (this.speech > 0) {
      this.speech -= dt;
      if ((this.soundIn -= dt) < 0) { this.sound = (['aa', 'ee', 'oh', 'mm', 'ee', 'aa', 'ff', null] as const)[Math.floor(Math.random() * 8)]; this.soundIn = 0.07 + Math.random() * 0.1; }
      if (this.sound) want[this.sound] = 0.55 + Math.random() * 0.3;
      want.browUp = 0.15 + Math.max(0, Math.sin(this.t * 1.7)) * 0.45;
    }
    if ((this.blinkIn -= dt) < 0) { this.blinkIn = Math.random() < 0.15 ? 0.25 : 2 + Math.random() * 4.5; this.blink = 0.17; }
    this.blink = Math.max(0, this.blink - dt);
    const shut = Math.sin(Math.PI * Math.min(1, this.blink / 0.17)), q = dt ? Math.min(1, dt * 16) : 1;
    for (const f of ['smile', 'frown', 'browUp', 'browDown', 'aa', 'ee', 'oh', 'mm', 'ff'] as const) this.face[f] = (this.face[f] ?? 0) + ((want[f] ?? 0) - (this.face[f] ?? 0)) * q;
    this.face.blink = Math.max(shut, Math.max(0, this.eyePitch + this.pitch * 0.2) * 0.9);
    for (const m of this.fig!.faces) for (const f in this.face) m.morphTargetInfluences![faceIndex(f as Face)] = this.face[f as Face]!;
  }

  dispose() { this.gone = true; this.group.removeFromParent(); this.fig?.dispose(); this.fig = null; }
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
    if (this.wait > 0) { this.wait -= dt; if (this.face != null) this.turn(this.face, dt * 5); }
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
