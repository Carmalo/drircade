// Chase camera: sits high enough to see the road over the roof, trails the direction of travel, opens up with speed, kicks on impact. Works in any aspect ratio, ultrawide included.
import * as THREE from 'three';
import { clamp, lerp, angDiff } from '../world/noise.js';
export const VIEWS = ['chase', 'far', 'bonnet'];
export class ChaseCam {
  constructor() {
    this.cam = new THREE.PerspectiveCamera(62, 1.77, 0.25, 6000);
    this.view = 0;
    this.h = 0;
    this.sh = 0;
    this.kick = 0;
    this.y = 0;
    this.t = 0;
    this.fov = 62;
    this.ds = 0;
    this.look = 0;
    this.up = 0;
  }
  snap(p, o) {
    this.h = p.h;
    this.y = p.y;
    this.ds = 0;
    this.ready = true;
  }
  hit(v) {
    this.kick = Math.min(1.4, this.kick + v);
  }
  update(dt, p, car, aspect, shake, mobile) {
    // p: interpolated pose
    this.t += dt;
    const L = car.dims.len,
      H = car.dims.hei,
      v = car.speed,
      k = clamp(v / 70, 0, 1.15),
      dirV = v > 5 ? Math.atan2(car.vx, car.vz) : p.h,
      want = car.vf < -2 ? p.h : p.h + angDiff(dirV, p.h) * 0.55;
    this.h += angDiff(want, this.h) * (1 - Math.exp(-dt * (5.2 + k * 2.5)));
    this.y = lerp(this.y, p.y, 1 - Math.exp(-dt * 14));
    this.ds = lerp(this.ds, clamp(car.accF * 0.022, -0.5, 0.65) + car.boost * 0.75, 1 - Math.exp(-dt * 3.5));
    const c = this.cam,
      far = this.view === 1,
      big = Math.max(0, L - 4.3),
      D = (far ? 8 : 5.3) + big * 0.72 + k * 0.5 + this.ds,
      up = (far ? 3.5 : 2.55) + Math.max(0, H - 1.4) * 0.85 + big * 0.1,
      fx = Math.sin(this.h),
      fz = Math.cos(this.h);
    this.kick *= Math.exp(-dt * 5.5);
    const s =
        shake *
        (this.kick * 0.32 + car.boost * 0.018 + Math.max(0, k - 0.75) * 0.02 + (car.gnd.off ? 0.025 * k : 0)),
      n = f => Math.sin(this.t * f) * Math.cos(this.t * f * 0.73 + 1.3),
      base = (mobile ? 58 : 60) + k * 16 + car.boost * 9;
    this.fov = lerp(this.fov, base, 1 - Math.exp(-dt * 5));
    if (this.view === 2) {
      const f = Math.sin(p.h),
        g = Math.cos(p.h),
        z = L * 0.12,
        yy = Math.max(H * 0.86, 1.0);
      c.position.set(p.x + f * z, p.y + yy + n(47) * s, p.z + g * z);
      c.rotation.set(0, 0, 0);
      c.lookAt(p.x + f * 20 + n(39) * s * 3, p.y + yy - 0.8 + p.pitch * 20, p.z + g * 20);
      c.rotateZ(-car.lean * 0.25);
    } else {
      c.position.set(
        p.x - fx * (D + L * 0.5 - 1) + n(43) * s,
        this.y + up + n(51) * s,
        p.z - fz * (D + L * 0.5 - 1) + n(37) * s,
      );
      const a = 7 + k * 5;
      c.up.set(0, 1, 0);
      c.lookAt(p.x + fx * a + n(29) * s * 0.7, this.y + up * 0.42 + p.pitch * 5, p.z + fz * a);
      c.rotateZ(clamp(-car.accL * 0.0011, -0.035, 0.035));
    }
    c.aspect = aspect;
    c.fov = clamp(
      aspect < 1.6
        ? this.fov * 1.06
        : aspect > 2.2
          ? (2 * Math.atan(Math.tan((this.fov * Math.PI) / 360) * Math.pow(2.2 / aspect, 0.25)) * 180) /
            Math.PI
          : this.fov,
      40,
      100,
    );
    c.updateProjectionMatrix();
  }
}
