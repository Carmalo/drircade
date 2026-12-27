// Effect 5: cascaded soft shadows from one low sun. All cascades share one depth atlas.
// Each cascade is a fixed-size sphere snapped to whole texels, so shadow edges hold still while you drive.
import * as THREE from 'three';
import { U } from './shared.js';
const SPLITS = { 1: [70], 2: [28, 150], 3: [18, 70, 260], 4: [14, 48, 150, 460] };
export class Shadows {
  constructor() {
    this.cam = [0, 1, 2, 3].map(() => {
      const c = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 900);
      c.layers.set(1);
      return c;
    });
    this.mat = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide, colorWrite: false });
    this.n = 0;
    this.tick = 0;
    this.b = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  }
  set(n, size) {
    if (this.n === n && this.size === size) return;
    this.n = n;
    this.size = size;
    this.grid = n > 1 ? 2 : 1;
    this.target?.depthTexture.dispose();
    this.target?.dispose();
    const s = size * this.grid,
      h = n === 2 ? size : s;
    const d = new THREE.DepthTexture(s, s, THREE.UnsignedIntType);
    d.compareFunction = THREE.LessEqualCompare;
    d.minFilter = d.magFilter = THREE.LinearFilter;
    this.target = new THREE.WebGLRenderTarget(s, s, {
      depthTexture: d,
      depthBuffer: true,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
    });
    U.uShadow.value = d;
    U.uSTile.value = this.grid;
    this.force = true;
  }
  render(r, scene, camera) {
    const L = U.uSun.value,
      fwd = new THREE.Vector3(),
      up = Math.abs(L.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    camera.getWorldDirection(fwd);
    this.tick++;
    const rot = new THREE.Matrix4().lookAt(L, new THREE.Vector3(), up),
      inv = rot.clone().invert(),
      sp = SPLITS[this.n],
      texel = [];
    const oldTarget = r.getRenderTarget(),
      auto = r.autoClear;
    scene.overrideMaterial = this.mat;
    const bg = scene.background;
    scene.background = null;
    r.autoClear = false;
    r.setRenderTarget(this.target);
    if (this.force) {
      r.clear();
    }
    for (let i = 0; i < this.n; i++) {
      const R = sp[i],
        w = (2 * R) / this.size;
      texel[i] = w;
      if (!this.force && i > 0 && this.n > 2 && (this.tick + i) % (i === 1 ? 2 : i === 2 ? 3 : 5)) continue; // far cascades refresh less often
      const c = camera.position
        .clone()
        .addScaledVector(fwd, R * 0.82)
        .applyMatrix4(inv);
      c.x = Math.round(c.x / w) * w;
      c.y = Math.round(c.y / w) * w;
      c.z = Math.round(c.z / w) * w;
      c.applyMatrix4(rot);
      const k = this.cam[i],
        far = R + 420;
      k.left = k.bottom = -R;
      k.right = k.top = R;
      k.near = 0;
      k.far = far + R;
      k.position.copy(c).addScaledVector(L, far);
      k.quaternion.setFromRotationMatrix(rot);
      k.updateMatrixWorld();
      k.updateProjectionMatrix();
      const x = (i % 2) * this.size,
        y = Math.floor(i / 2) * this.size;
      this.target.viewport.set(x, y, this.size, this.size);
      this.target.scissor.set(x, y, this.size, this.size);
      this.target.scissorTest = true;
      r.setRenderTarget(this.target);
      r.clearDepth();
      r.render(scene, k);
      U.uSM.value[i].copy(this.b).multiply(k.projectionMatrix).multiply(k.matrixWorldInverse);
    }
    U.uSTex.value.set(texel[0], texel[1] || 1, texel[2] || 1, texel[3] || 1);
    this.target.scissorTest = false;
    scene.overrideMaterial = null;
    scene.background = bg;
    r.autoClear = auto;
    this.force = false;
    r.setRenderTarget(oldTarget);
  }
}
