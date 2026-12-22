import * as THREE from 'three';

/** Daylight, 0 at night to 1 at midday. */
export function dayK(minutes: number) {
  const h = (minutes / 60) % 24;
  return Math.max(0, Math.min(1, Math.min((h - 6.5) / 2, (19.5 - h) / 2)));
}

/**
 * One fixed set of lights shared by every place. Each place aims them when you walk in.
 * Adding or hiding lights would make Three.js rebuild every shader, which shows as a hitch.
 */
export class Lights {
  readonly group = new THREE.Group();
  readonly lamp = new THREE.SpotLight(0xfff3e4, 0, 4, 0.98, 0.55, 2);
  readonly key = new THREE.SpotLight(0xffffff, 0, 14, 1.32, 1, 1.7);
  readonly sun = new THREE.DirectionalLight(0xffffff, 0);
  readonly a = new THREE.PointLight(0xffffff, 0, 8, 1.8);
  readonly b = new THREE.PointLight(0xffffff, 0, 8, 1.6);
  readonly hemi = new THREE.HemisphereLight(0xffffff, 0x555555, 0);

  constructor() {
    const { lamp, key, sun } = this;
    lamp.position.set(0.105, 1.43, -1.57); lamp.target.position.set(0.255, 0.9, -1.48);
    lamp.shadow.camera.near = 0.08; lamp.shadow.camera.far = 1.6; lamp.shadow.bias = -0.00012; lamp.shadow.normalBias = 0.0006; lamp.shadow.radius = 2.5;
    key.shadow.camera.near = 0.3; key.shadow.camera.far = 9; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; key.shadow.radius = 5;
    Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 14, bottom: -14, near: 1, far: 70 });
    sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04; sun.shadow.radius = 2;
    this.group.add(lamp, lamp.target, key, key.target, sun, sun.target, this.a, this.b, this.hemi);
  }
  reset() { this.lamp.intensity = this.key.intensity = this.sun.intensity = this.a.intensity = this.b.intensity = this.hemi.intensity = 0; }
}
