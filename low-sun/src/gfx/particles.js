// Smoke, dust, spray, snow, sparks and nitro flame. One pooled, instanced mesh for soft stuff and one for glowing stuff.
import * as THREE from 'three';
import { U, GLSL_NOISE, GLSL_SKY } from './shared.js';
import { preserveMask } from './materials.js';
const mk = (n, glow) => {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3),
  );
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4),
    b = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4),
    c = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
  for (const x of [a, b, c]) x.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aP', a);
  g.setAttribute('aC', b);
  g.setAttribute('aV', c);
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: U,
    vertexShader: /* glsl */ `attribute vec4 aP,aC,aV; varying vec2 q; varying vec4 vC; varying float vS; varying vec3 vW;
    void main(){ q=position.xy*2.; vC=aC; vS=aV.w; vec4 v=viewMatrix*vec4(aP.xyz,1.); vec2 o=position.xy*aP.w; ${glow ? 'vec3 vv=(viewMatrix*vec4(aV.xyz,0.)).xyz; float l=length(vv.xy); if(l>.05){ vec2 d=vv.xy/l; o=vec2(d.x*o.y*(1.+l*.12)-d.y*o.x, d.y*o.y*(1.+l*.12)+d.x*o.x); }' : 'float a=aV.w*6.28+aV.x; o=mat2(cos(a),sin(a),-sin(a),cos(a))*o;'} v.xy+=o; vW=aP.xyz; gl_Position=projectionMatrix*v; }`,
    fragmentShader: glow
      ? 'varying vec2 q; varying vec4 vC; varying float vS; void main(){ float d=1.-min(1.,length(q)); float a=pow(d,1.6)*vC.a; gl_FragColor=vec4(vC.rgb*a*(1.+3.*pow(d,4.)),min(1.,a*2.)); }'
      : /* glsl */ `${GLSL_NOISE}${GLSL_SKY} varying vec2 q; varying vec4 vC; varying float vS; varying vec3 vW; uniform vec3 uCam; void main(){ float r=length(q); if(r>1.) discard; float n=texture2D(uNoise,q*.16+vS*3.7).r*.6+texture2D(uNoise,q*.42+vS).b*.4; float a=smoothstep(1.,.15,r+(n-.5)*.9)*vC.a*smoothstep(.8,2.6,distance(uCam,vW)); vec3 N=vec3(q,sqrt(max(0.,1.-r*r))); float back=pow(max(dot(normalize(vW-uCam),uSun),0.),3.); vec3 l=lsAir(vec3(0.,1.,0.))*1.1+uHor*.5+uSunCol*(.10+.18*back+.05*n); gl_FragColor=vec4(vC.rgb*l,a); }`,
  });
  preserveMask(m, glow);
  const me = new THREE.Mesh(g, m);
  me.frustumCulled = false;
  me.renderOrder = glow ? 6 : 5;
  me.userData.noVel = true;
  g.instanceCount = 0;
  return { me, a, b, c, g, n, list: [] };
};
export class Particles {
  constructor(scale = 1) {
    this.k = scale;
    this.soft = mk(Math.round(520 * scale), false);
    this.glow = mk(Math.round(420 * scale), true);
    this.root = new THREE.Group();
    this.root.add(this.soft.me, this.glow.me);
  }
  dispose() {
    for (const P of [this.soft, this.glow]) {
      P.g.dispose();
      P.me.material.dispose();
    }
  }
  // {x,y,z, vx,vy,vz, size, grow, life, r,g,b, a, drag, gv:gravity}
  puff(o) {
    this.push(this.soft, o);
  }
  spark(o) {
    this.push(this.glow, o);
  }
  push(P, o) {
    if (this.k < 1 && Math.random() > this.k + 0.2) return;
    if (P.list.length >= P.n) P.list.shift();
    o.t = 0;
    o.seed = Math.random();
    P.list.push(o);
  }
  update(dt) {
    for (const P of [this.soft, this.glow]) {
      let n = 0;
      const A = P.a.array,
        B = P.b.array,
        C = P.c.array;
      for (let i = P.list.length - 1; i >= 0; i--) {
        const o = P.list[i];
        o.t += dt;
        if (o.t >= o.life) {
          P.list.splice(i, 1);
          continue;
        }
        const d = Math.exp(-dt * (o.drag || 0));
        o.vx *= d;
        o.vy = o.vy * d - (o.gv || 0) * dt;
        o.vz *= d;
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        o.z += o.vz * dt;
        if (o.floor != null && o.y < o.floor) {
          o.y = o.floor;
          o.vy *= -0.4;
        }
        o.size += (o.grow || 0) * dt;
      }
      for (const o of P.list) {
        const t = o.t / o.life,
          k = n * 4;
        A[k] = o.x;
        A[k + 1] = o.y;
        A[k + 2] = o.z;
        A[k + 3] = o.size;
        B[k] = o.r;
        B[k + 1] = o.g;
        B[k + 2] = o.b;
        B[k + 3] = o.a * Math.min(1, t * 12) * (1 - t) ** 1.3;
        C[k] = o.vx;
        C[k + 1] = o.vy;
        C[k + 2] = o.vz;
        C[k + 3] = o.seed;
        n++;
      }
      P.g.instanceCount = n;
      for (const x of [P.a, P.b, P.c]) {
        x.clearUpdateRanges();
        x.addUpdateRange(0, n * 4);
        x.needsUpdate = true;
      }
    }
  }
}
// Tyre marks: a ring buffer of quads laid on the road
export class Skids {
  constructor(n = 900) {
    this.n = n;
    this.i = 0;
    this.last = {};
    const g = new THREE.BufferGeometry();
    this.p = new Float32Array(n * 12);
    this.a = new Float32Array(n * 4);
    const ix = [];
    for (let i = 0; i < n; i++) ix.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aA', new THREE.BufferAttribute(this.a, 1).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(ix);
    this.g = g;
    this.me = new THREE.Mesh(
      g,
      preserveMask(
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: 2,
          polygonOffset: true,
          polygonOffsetFactor: -4,
          polygonOffsetUnits: -8,
          uniforms: { ...U, uC: { value: new THREE.Color(0.012, 0.011, 0.01) } },
          vertexShader:
            'attribute float aA; varying float v; varying vec3 w; void main(){ v=aA; w=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
          fragmentShader: `${GLSL_NOISE} varying float v; varying vec3 w; uniform vec3 uC; void main(){ gl_FragColor=vec4(uC,v*(.45+.75*lsFine(w.xz*1.7))); }`,
        }),
      ),
    );
    this.me.frustumCulled = false;
    this.me.renderOrder = 1;
    this.me.userData.noVel = true;
  }
  mark(key, x, y, z, nx, nz, w, a) {
    const l = this.last[key];
    if (a <= 0.02) {
      this.last[key] = null;
      return;
    }
    const e = [x - nx * w, y, z - nz * w, x + nx * w, y, z + nz * w, a];
    if (!l) {
      this.last[key] = e;
      return;
    }
    const d = Math.hypot(e[0] - l[0], e[2] - l[2]);
    if (d < 0.35) return;
    if (d > 5) {
      this.last[key] = e;
      return;
    }
    const i = this.i;
    this.i = (i + 1) % this.n;
    this.p.set([l[0], l[1], l[2], l[3], l[4], l[5], e[0], e[1], e[2], e[3], e[4], e[5]], i * 12);
    this.a.set([l[6], l[6], a, a], i * 4);
    this.last[key] = e;
    this.dirty = true;
  }
  flush() {
    if (!this.dirty) return;
    this.dirty = false;
    this.g.attributes.position.needsUpdate = true;
    this.g.attributes.aA.needsUpdate = true;
  }
}
