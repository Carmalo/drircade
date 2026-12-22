import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

type V3 = [number, number, number];

/** Collects static geometry and merges it into one mesh per material. */
export class StaticBuilder {
  private bins = new Map<THREE.Material, THREE.BufferGeometry[]>();

  add(mat: THREE.Material, geo: THREE.BufferGeometry, at: V3, rot: V3 = [0, 0, 0], tile = 1) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(1, 1, 1)));
    worldUV(g, tile);
    const bin = this.bins.get(mat);
    bin ? bin.push(g) : this.bins.set(mat, [g]);
  }
  box(mat: THREE.Material, size: V3, at: V3, o: { r?: number; rot?: V3; tile?: number } = {}) {
    this.add(mat, o.r ? new RoundedBoxGeometry(...size, 2, o.r) : new THREE.BoxGeometry(...size), at, o.rot, o.tile);
  }
  cyl(mat: THREE.Material, r: number, h: number, at: V3, o: { rot?: V3; r2?: number; seg?: number } = {}) {
    this.add(mat, new THREE.CylinderGeometry(o.r2 ?? r, r, h, o.seg ?? 20), at, o.rot);
  }
  /** Tube from a to b. */
  rod(mat: THREE.Material, r: number, a: V3, b: V3) {
    const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p);
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
    const m = p.add(q).multiplyScalar(0.5);
    this.add(mat, new THREE.CylinderGeometry(r, r, d.length(), 14), [m.x, m.y, m.z], [e.x, e.y, e.z]);
  }
  flush(parent: THREE.Object3D) {
    for (const [mat, list] of this.bins) {
      const m = new THREE.Mesh(mergeGeometries(list), mat);
      m.castShadow = !mat.transparent; m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      parent.add(m);
    }
    this.bins.clear();
  }
}

/** Box-projects UVs in metres so every surface has the same texel density. */
function worldUV(g: THREE.BufferGeometry, tile: number) {
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = Math.abs(n.getX(i)), y = Math.abs(n.getY(i)), z = Math.abs(n.getZ(i));
    if (y >= x && y >= z) uv.setXY(i, p.getX(i) / tile, p.getZ(i) / tile);
    else if (x >= z) uv.setXY(i, p.getZ(i) / tile, p.getY(i) / tile);
    else uv.setXY(i, p.getX(i) / tile, p.getY(i) / tile);
  }
}
