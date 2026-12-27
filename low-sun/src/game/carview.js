// Puts a vehicle model on a physics car: interpolation, wheels, lights, level of detail, exhaust flame.
import * as THREE from 'three';
import { buildVehicle } from '../vehicles/build.js';
import { patchTree } from '../gfx/materials.js';
import { lerp, angDiff, clamp } from '../world/noise.js';
const flameGeo = (() => {
  const g = new THREE.ConeGeometry(0.13, 1, 10, 6, true);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0, -0.5);
  return g;
})();
export class CarView {
  constructor(car, look, { lods, ghost = false, you = false }) {
    this.car = car;
    this.you = you;
    this.root = new THREE.Group();
    this.root.rotation.order = 'YXZ';
    this.pose = {};
    this.models = lods.map(l => {
      const m = buildVehicle(car.def.id, look, { lod: l }),
        wheel = new Set();
      m.wheels.forEach(w => w.pivot.traverse(o => wheel.add(o)));
      m.root.traverse(o => {
        if (!o.isMesh) return;
        if (!you && !ghost && wheel.has(o)) return;
        /* rivals' wheels skip the shadow and mirror passes */ const ms = Array.isArray(o.material)
          ? o.material
          : [o.material];
        if (ghost) {
          o.material = GHOST;
          return;
        }
        if (!ms[0].transparent) o.layers.enable(1);
        else if (ms[0].blending !== THREE.AdditiveBlending) ms[0].depthWrite = true;
        /* so fog and focus blur see the glass */ o.layers.enable(2);
      });
      if (!ghost) patchTree(m.root, 'car');
      this.root.add(m.root);
      return m;
    });
    this.prev = new THREE.Matrix4();
    this.mover = { root: this.root, prev: this.prev, sharp: you };
    this.show(0);
    this.flames = [];
    if (!ghost) {
      const mt = (this.fm = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: 2,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
        blendSrcAlpha: THREE.OneFactor,
        blendDstAlpha: THREE.OneFactor,
        uniforms: { k: { value: 0 }, t: { value: 0 } },
        vertexShader:
          'varying float z; void main(){ z=-position.z; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader:
          'varying float z; uniform float k,t; void main(){ float a=(1.-z)*(1.-z)*k; vec3 c=mix(vec3(.5,1.3,5.),vec3(6.,2.2,.5),smoothstep(.12,.7,z)); a*=.75+.25*sin(z*30.-t*60.); gl_FragColor=vec4(c*a*1.6,a); }',
      }));
      for (const m of this.models)
        for (const e of m.exhausts || []) {
          const f = new THREE.Mesh(flameGeo, mt);
          f.position.copy(e);
          f.userData.noVel = true;
          (m.body || m.root).add(f);
          this.flames.push(f);
        }
    }
  }
  show(i) {
    this.cur = Math.min(i, this.models.length - 1);
    this.models.forEach((m, k) => (m.root.visible = k === this.cur));
    this.mover.proxy = null;
  }
  update(a, dt, cam) {
    const c = this.car,
      p = c.prev,
      o = this.pose;
    this.prev.copy(this.root.matrixWorld);
    o.x = lerp(p.x, c.x, a);
    o.y = lerp(p.y, c.y, a);
    o.z = lerp(p.z, c.z, a);
    o.h = c.h + angDiff(p.h, c.h) * (1 - a);
    o.pitch = lerp(p.pitch, c.pitch, a);
    o.roll = lerp(p.roll, c.roll, a);
    this.root.position.set(o.x, o.y, o.z);
    this.root.rotation.set(-o.pitch, o.h, o.roll);
    if (cam && this.models.length > 1) {
      const d = Math.hypot(cam.x - o.x, cam.z - o.z),
        w = d > (this.cur ? 42 : 48) ? 1 : 0;
      if (w !== this.cur) this.show(w);
    }
    const m = this.models[this.cur],
      lean = lerp(p.lean, c.lean, a),
      dive = lerp(p.dive, c.dive, a),
      bike = c.def.id === 'bike';
    if (m.body) {
      m.body.rotation.set(dive * (bike ? 0.5 : 1), 0, lean);
      m.body.position.y = bike ? 0 : -Math.abs(lean) * 0.12;
    }
    const st = clamp(
        lerp(p.steer, c.steer, a) * (c.drift ? 0.1 : 0.42 / (1 + c.speed * 0.02)) -
          (c.drift ? c.slip * 0.85 : 0),
        -0.6,
        0.6,
      ),
      roll = lerp(p.wheelRot, c.wheelRot, a);
    for (const w of m.wheels) {
      if (w.front) w.pivot.rotation.y = st;
      w.spin.rotation.x = roll / w.radius;
    }
    const br = c.in.brake > 0.1;
    if (br !== this.br || m !== this.lm) {
      this.br = br;
      this.lm = m;
      m.setBrake?.(br);
    }
    if (this.fm) {
      const k = c.boost > 0.05 ? c.boost : 0;
      this.fm.uniforms.k.value = k;
      this.fm.uniforms.t.value += dt;
      for (const f of this.flames) {
        f.visible = k > 0;
        f.scale.set(1, 1, (0.7 + Math.random() * 0.5) * (0.4 + 1.1 * k));
      }
    }
  }
  lights(on) {
    for (const m of this.models) m.setLights?.(on);
  }
  dispose() {
    this.fm?.dispose();
    this.models.forEach(m => m.dispose?.());
  }
}
const GHOST = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendSrc: THREE.SrcAlphaFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneFactor,
  vertexShader:
    'varying vec3 n,v; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); v=-p.xyz; n=normalMatrix*normal; gl_Position=projectionMatrix*p; }',
  fragmentShader:
    'varying vec3 n,v; void main(){ float f=pow(1.-abs(dot(normalize(n),normalize(v))),1.5); gl_FragColor=vec4(vec3(.95,.72,.25)*(.35+f),.12+f*.4); }',
});
