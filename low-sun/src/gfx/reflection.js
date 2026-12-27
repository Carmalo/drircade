// Effect 8: planar reflection. The camera is mirrored below the road, and the road shader reads blurrier mips where it is rougher.
import * as THREE from 'three';
import { U, rt } from './shared.js';
export class Reflection {
  constructor() {
    this.cam = new THREE.PerspectiveCamera();
    this.cam.layers.set(2);
    this.t = rt(4, 4, {
      depthBuffer: true,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
    });
    this.b = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  }
  size(w, h) {
    this.t.setSize(Math.max(4, w), Math.max(4, h));
  }
  render(r, scene, camera, y) {
    const n = new THREE.Vector3(0, 1, 0),
      p = new THREE.Vector3(0, y, 0),
      c = this.cam,
      eye = camera.position,
      look = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).add(eye),
      up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    c.position.set(eye.x, 2 * y - eye.y, eye.z);
    c.up.copy(up).reflect(n);
    c.lookAt(look.x, 2 * y - look.y, look.z);
    c.far = 900;
    c.near = camera.near;
    c.projectionMatrix.copy(camera.projectionMatrix);
    c.updateMatrixWorld();
    U.uReflM.value.copy(this.b).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    U.uReflY.value = y;
    const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(n, p).applyMatrix4(c.matrixWorldInverse),
      cl = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant),
      P = c.projectionMatrix,
      q = new THREE.Vector4(
        (Math.sign(cl.x) + P.elements[8]) / P.elements[0],
        (Math.sign(cl.y) + P.elements[9]) / P.elements[5],
        -1,
        (1 + P.elements[10]) / P.elements[14],
      );
    cl.multiplyScalar(2 / cl.dot(q));
    P.elements[2] = cl.x;
    P.elements[6] = cl.y;
    P.elements[10] = cl.z + 1;
    P.elements[14] = cl.w;
    const on = U.uReflOn.value;
    U.uReflOn.value = 0;
    U.uRefl.value = null;
    r.setRenderTarget(this.t);
    r.clear();
    r.render(scene, c);
    U.uRefl.value = this.t.texture;
    U.uReflOn.value = on;
  }
}
