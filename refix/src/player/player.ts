import { resolveCapsule, type Box } from '../engine/collision.ts';
import type { Input } from '../engine/input.ts';

export const EYE = 1.64;
const RADIUS = 0.24, HEIGHT = 1.76, WALK = 1.45, BRISK = 2.3;

export class Player {
  x = 0.3; z = 0.5; yaw = 0; pitch = -0.12;
  px = 0.3; pz = 0.5; // previous step, for interpolation
  private vx = 0; private vz = 0;
  private stride = 0;
  bob = 0;
  /** Eye height, lower when seated. */
  eye = EYE;
  seated = false;
  /** Slower when hungry or thirsty. */
  pace = 1;
  onStep: () => void = () => {};

  look(dx: number, dy: number, sens: number, invert: boolean) {
    this.yaw -= dx * 0.0021 * sens;
    this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch - dy * 0.0021 * sens * (invert ? -1 : 1)));
  }

  step(dt: number, input: Input | null, boxes: Box[]) {
    this.px = this.x; this.pz = this.z;
    let f = 0, r = 0;
    if (input) { f = input.axis(['KeyS', 'ArrowDown'], ['KeyW', 'ArrowUp']); r = input.axis(['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']); }
    let len = Math.hypot(f, r) || 1, v = input?.held('ShiftLeft', 'ShiftRight') ? BRISK : WALK;
    const push = input ? Math.hypot(input.stick.x, input.stick.y) : 0;
    // The stick is gradual, and pushing it all the way walks faster
    if (push > 0) { f = -input!.stick.y; r = input!.stick.x; len = push; v = push > 0.93 ? BRISK : WALK * Math.min(1, push * 1.25); }
    const seat = this.seated ? 1.16 : EYE;
    this.eye += (seat - this.eye) * Math.min(1, dt * 7);
    if (this.seated) { this.vx = this.vz = this.bob = 0; return; }
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    const tx = ((-s * f + c * r) / len) * v * this.pace, tz = ((-c * f - s * r) / len) * v * this.pace, k = 1 - Math.exp(-dt * 11);
    this.vx += (tx - this.vx) * k; this.vz += (tz - this.vz) * k;
    this.x += this.vx * dt; this.z += this.vz * dt;
    const want = { x: this.x, z: this.z };
    resolveCapsule(this, 0, HEIGHT, RADIUS, boxes);
    if (Math.abs(want.x - this.x) > 1e-5) this.vx *= 0.5;
    if (Math.abs(want.z - this.z) > 1e-5) this.vz *= 0.5;
    const gone = Math.hypot(this.x - this.px, this.z - this.pz), before = Math.floor(this.stride);
    this.stride += gone / 0.72;
    if (Math.floor(this.stride) !== before) this.onStep();
    this.bob += (Math.min(1, gone / dt / WALK) - this.bob) * Math.min(1, dt * 8);
  }
  bobOffset() { return Math.abs(Math.sin(this.stride * Math.PI)) * 0.022 * this.bob; }
}
