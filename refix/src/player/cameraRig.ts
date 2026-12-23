import * as THREE from 'three';
import { SEAT } from '../world/workshop.ts';
import type { Player } from './player.ts';

export type View = 'walk' | 'bench' | 'close';
interface Pose { pos: THREE.Vector3; quat: THREE.Quaternion; fov: number }

const UP = new THREE.Vector3(0, 1, 0);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Three cameras in one: eyes, leaning over the bench, and close-up. Moves between them are eased. */
export class CameraRig {
  readonly cam = new THREE.PerspectiveCamera(68, 1, 0.01, 140);
  view: View = 'walk';
  /** Focus in bench millimetres. */
  private focus = { bench: new THREE.Vector3(14, 0, 4), close: new THREE.Vector3() };
  private orbit = { bench: { yaw: 0, pitch: 1.02, dist: 0.44 }, close: { yaw: 0, pitch: 1.12, dist: 0.125 } };
  private from: Pose = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fov: 68 };
  private t = 1;
  private goal: Pose = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fov: 68 };
  fov = 68;
  /** Size of the work: 1 for a phone, about 3 for a microwave. And how high its middle is, in its own units. */
  k = 1; mid = 0;
  /** Room for a lid on the left as well as the tray on the right. */
  wide = false;
  /** Small screens start closer and may zoom further. */
  touch = false;

  to(view: View, at?: { x: number; z: number }) {
    if (view === 'close' && at) { this.focus.close.set(clamp(at.x, -180, 190), 6, clamp(at.z, -110, 110)); Object.assign(this.orbit.close, { yaw: this.orbit.bench.yaw, pitch: 1.12, dist: 0.125 }); }
    if (view === 'bench' && this.view === 'walk') { this.focus.bench.set(this.wide ? this.touch ? 14 : -20 : 14, 0, this.wide ? 2 : 4); Object.assign(this.orbit.bench, { yaw: 0, pitch: this.touch ? 1.12 : 1.02, dist: this.touch ? Math.min(0.56, Math.max(0.33, 0.3 / this.cam.aspect)) : this.wide ? 0.38 : 0.44 }); }
    if (view === this.view) return;
    this.from = { pos: this.cam.position.clone(), quat: this.cam.quaternion.clone(), fov: this.cam.fov };
    this.t = 0; this.view = view;
  }
  get moving() { return this.t < 1; }

  turn(dx: number, dy: number) {
    if (this.view === 'walk') return;
    const o = this.orbit[this.view];
    o.yaw = clamp(o.yaw - dx * 0.005, -1.1, 1.1); o.pitch = clamp(o.pitch + dy * 0.005, 0.42, 1.5);
  }
  zoom(dir: number) {
    if (this.view === 'walk') return;
    const o = this.orbit[this.view], [a, b] = this.view === 'bench' ? [0.24, 0.62] : [0.055, 0.22];
    o.dist = clamp(o.dist * (dir > 0 ? 1.08 : 0.926), a, b);
  }
  /** Pinch. */
  scale(k: number) { if (this.view === 'walk') return; const o = this.orbit[this.view]; o.dist = clamp(o.dist * k, this.view === 'bench' ? 0.13 : 0.055, this.view === 'bench' ? 0.7 : 0.3); }
  /** Slide the bench under a finger, in pixels. */
  drag(dx: number, dy: number) {
    if (this.view === 'walk') return;
    const o = this.orbit[this.view], mm = 2000 * Math.tan(this.cam.fov * Math.PI / 360) * o.dist / innerHeight;
    this.pan(-dx * mm, -dy * mm / Math.sin(o.pitch), 1 / (this.view === 'bench' ? 190 : 75));
  }
  pan(dx: number, dz: number, dt: number) {
    if (this.view === 'walk') return;
    const f = this.focus[this.view], v = (this.view === 'bench' ? 190 : 75) * dt, y = this.orbit[this.view].yaw;
    f.x = clamp(f.x + (dx * Math.cos(y) + dz * Math.sin(y)) * v, -190, 200); f.z = clamp(f.z + (dz * Math.cos(y) - dx * Math.sin(y)) * v, -120, 120);
  }

  /** A phone held sideways is very wide and upright it is very narrow, so keep the view across sensible. */
  private lens() {
    if (!this.touch) return this.fov;
    const a = this.cam.aspect, across = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(this.fov * 1.36) / 2) / a) * 180 / Math.PI;
    return a > 1 ? Math.min(this.fov, across) : Math.min(84, Math.max(this.fov, across));
  }

  private solve(p: Player, alpha: number, bob: boolean) {
    const g = this.goal;
    if (this.view === 'walk') {
      g.pos.set(p.px + (p.x - p.px) * alpha, p.eye - (bob ? p.bobOffset() : 0), p.pz + (p.z - p.pz) * alpha);
      g.quat.setFromEuler(new THREE.Euler(p.pitch, p.yaw, 0, 'YXZ')); g.fov = this.lens();
      return;
    }
    const f = this.focus[this.view], o = this.orbit[this.view], at = f.clone().setY(f.y + this.mid).multiplyScalar(0.001 * this.k).applyAxisAngle(UP, SEAT.yaw).add(new THREE.Vector3(SEAT.x, SEAT.y, SEAT.z));
    const dist = Math.min(1.75, o.dist * this.k), c = Math.cos(o.pitch) * dist, yaw = o.yaw + SEAT.yaw;
    g.pos.set(at.x + Math.sin(yaw) * c, at.y + Math.sin(o.pitch) * dist, at.z + Math.cos(yaw) * c);
    g.quat.setFromRotationMatrix(new THREE.Matrix4().lookAt(g.pos, at, new THREE.Vector3(0, 1, 0)));
    g.fov = this.view === 'bench' ? 42 : 36;
  }

  update(p: Player, alpha: number, dt: number, bob: boolean) {
    this.solve(p, alpha, bob);
    this.t = Math.min(1, this.t + dt / 0.75);
    const k = this.t * this.t * (3 - 2 * this.t), c = this.cam, g = this.goal;
    if (this.t >= 1) { c.position.copy(g.pos); c.quaternion.copy(g.quat); }
    else { c.position.lerpVectors(this.from.pos, g.pos, k); c.quaternion.slerpQuaternions(this.from.quat, g.quat, k); }
    const fov = this.from.fov + (g.fov - this.from.fov) * k;
    const near = this.view === 'walk' && this.t >= 1 ? 0.04 : 0.01; // more depth precision when nothing is close
    if (Math.abs(c.fov - fov) > 1e-3 || c.near !== near) { c.fov = fov; c.near = near; c.updateProjectionMatrix(); }
    c.updateMatrixWorld();
  }
  resize() { this.cam.aspect = innerWidth / innerHeight; this.cam.updateProjectionMatrix(); }
}
