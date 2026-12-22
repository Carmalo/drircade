import * as THREE from 'three';
import { resolveCapsule, type Box } from '../engine/collision.ts';
import { StaticBuilder } from './builder.ts';
import type { Materials } from './materials.ts';

const R = 0.23, BODY = 0.24;

/** Workshop stool on castors. Walk into it and it rolls. */
export class Chair {
  readonly group = new THREE.Group();
  x = -1.3; z = -0.3; yaw = 0;
  private vx = 0; private vz = 0;
  moving = false;

  constructor(m: Materials) {
    const b = new StaticBuilder();
    b.cyl(m.black, 0.19, 0.03, [0, 0.455, 0], { r2: 0.2, seg: 36 }); b.cyl(m.rubber, 0.2, 0.045, [0, 0.49, 0], { r2: 0.185, seg: 36 });
    b.cyl(m.steel, 0.022, 0.24, [0, 0.33, 0]); b.cyl(m.black, 0.034, 0.16, [0, 0.17, 0]);
    b.rod(m.steel, 0.006, [0.02, 0.43, 0], [0.17, 0.42, 0.05]);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.2566 + 0.3, x = Math.cos(a) * 0.23, z = Math.sin(a) * 0.23;
      b.rod(m.black, 0.014, [0, 0.09, 0], [x, 0.065, z]); b.cyl(m.steel, 0.007, 0.03, [x, 0.055, z]);
      for (const s of [-1, 1]) b.cyl(m.rubber, 0.025, 0.014, [x + Math.sin(a) * 0.012 * s, 0.026, z - Math.cos(a) * 0.012 * s], { rot: [Math.PI / 2, 0, -a] });
    }
    b.flush(this.group);
  }

  get box(): Box { return { x0: this.x - 0.2, x1: this.x + 0.2, y0: 0, y1: 0.52, z0: this.z - 0.2, z1: this.z + 0.2 }; }

  /** Someone else walked into it. */
  bump(p: { x: number; z: number }) {
    const dx = this.x - p.x, dz = this.z - p.z, d = Math.hypot(dx, dz) || 1e-4;
    if (d < R + BODY) { this.vx = (dx / d) * 1.1; this.vz = (dz / d) * 1.1; }
  }

  step(dt: number, p: { x: number; z: number }, boxes: Box[], seated: boolean) {
    const ox = this.x, oz = this.z;
    if (!seated) {
      const dx = this.x - p.x, dz = this.z - p.z, d = Math.hypot(dx, dz) || 1e-4, gap = R + BODY - d;
      if (gap > 0) {
        const nx = dx / d, nz = dz / d, push = Math.min(gap / dt, 2.6), along = this.vx * nx + this.vz * nz;
        if (push * 0.8 > along) { this.vx += nx * (push * 0.8 - along); this.vz += nz * (push * 0.8 - along); }
        this.x += nx * gap; this.z += nz * gap;
      }
    }
    this.x += this.vx * dt; this.z += this.vz * dt;
    const want = { x: this.x, z: this.z };
    resolveCapsule(this, 0, 0.5, R, boxes);
    // Bumping something kills most of the roll in that direction.
    if (Math.abs(want.x - this.x) > 1e-5) this.vx *= -0.2;
    if (Math.abs(want.z - this.z) > 1e-5) this.vz *= -0.2;
    const drag = Math.exp(-dt * 2.6); this.vx *= drag; this.vz *= drag;
    if (Math.hypot(this.vx, this.vz) < 0.02) this.vx = this.vz = 0;
    if (!seated) { // wedged against a table: then it is the player who stops
      const dx = p.x - this.x, dz = p.z - this.z, d = Math.hypot(dx, dz) || 1e-4;
      if (d < R + BODY - 1e-3) { p.x = this.x + (dx / d) * (R + BODY); p.z = this.z + (dz / d) * (R + BODY); }
    }
    const roll = Math.hypot(this.x - ox, this.z - oz);
    this.yaw += roll * 1.7; this.moving = roll > 1e-5;
    this.group.position.set(this.x, 0, this.z); this.group.rotation.y = this.yaw;
  }
}
