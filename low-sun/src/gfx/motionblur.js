// Effect 10: velocity buffer + directional blur. Still scenery gets its velocity from depth and the camera; moving vehicles write their own.
import * as THREE from 'three';
import { Pass, rt, DEPTH_FN, GLSL_NOISE, U } from './shared.js';
export class MotionBlur {
  constructor() {
    this.vt = rt(4, 4, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.out = rt();
    this.prevVP = new THREE.Matrix4();
    this.vp = new THREE.Matrix4();
    this.delta = new THREE.Matrix4();
    this.vm = new THREE.ShaderMaterial({
      uniforms: {
        uD: { value: new THREE.Matrix4() },
        uVP: { value: this.vp },
        uPVP: { value: this.prevVP },
        uId: { value: 0 },
      },
      side: 2,
      vertexShader:
        'uniform mat4 uD,uVP,uPVP; varying vec4 a,b; void main(){ vec4 w=modelMatrix*vec4(position,1.); a=uVP*w; b=uPVP*uD*w; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader:
        'varying vec4 a,b; uniform float uId; void main(){ gl_FragColor=vec4((a.xy/a.w-b.xy/b.w)*.5,a.w/1000.,uId); }',
    });
    this.u = {
      tDepth: { value: null },
      tCol: { value: null },
      tVel: { value: this.vt.texture },
      uInvP: { value: null },
      uInvV: { value: null },
      uPVP: { value: this.prevVP },
      uK: { value: 1 },
      uNoise: U.uNoise,
      uTime: U.uTime,
      uFrame: U.uFrame,
    };
    this.p = new Pass(
      /* glsl */ `${GLSL_NOISE}${DEPTH_FN} uniform sampler2D tCol,tVel; uniform mat4 uPVP; uniform float uK;
    void main(){ vec4 c0=texture2D(tCol,vUv); vec3 v=lsView(vUv); vec4 o=texture2D(tVel,vUv); vec2 vel; float obj=0.; if(o.z>0.&&abs(o.z*1000.+v.z)<.6+.02*o.z*1000.){ vel=o.xy; obj=o.w; } else { vec4 p=uPVP*(uInvV*vec4(v,1.)); vel=vUv-(p.xy/p.w*.5+.5); }
      vel*=uK*(1.-obj); float l=length(vel); if(l<.0008){ gl_FragColor=c0; return; } vel*=min(1.,.055/l); vec4 s=c0; float w=1.; float j=lsIGNt(gl_FragCoord.xy)-.5;
      for(int i=0;i<SAMPLES;i++){ float t=(float(i)+.5+j)/float(SAMPLES)-.5; vec2 q=vUv+vel*t; vec4 id=texture2D(tVel,q); float k=1.-id.w; s+=texture2D(tCol,q)*k; w+=k; } gl_FragColor=s/w; }`,
      this.u,
      { SAMPLES: 9 },
    );
  }
  size(w, h) {
    this.vt.setSize(Math.ceil(w / 2), Math.ceil(h / 2));
    this.out.setSize(w, h);
  }
  // movers: [{ root, prev:Matrix4 (last frame's world matrix), sharp:bool }]
  render(r, col, depth, cam, movers, strength, dt) {
    this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    r.setRenderTarget(this.vt);
    r.setClearColor(0, 0);
    r.clear();
    const ac = r.autoClear;
    r.autoClear = false;
    for (const m of movers) {
      if (!m.root.visible || m.root.position.distanceToSquared(cam.position) > 14400) continue;
      this.vm.uniforms.uD.value.copy(m.root.matrixWorld).invert().premultiply(m.prev);
      this.vm.uniforms.uId.value = m.sharp ? 1 : 0;
      this.vm.uniformsNeedUpdate = true;
      m.proxy ||= this.proxy(m.root);
      this.scene ||= Object.assign(new THREE.Scene(), { matrixWorldAutoUpdate: false });
      this.scene.children = m.proxy;
      r.render(this.scene, cam);
    }
    r.autoClear = ac;
    const u = this.u;
    u.tCol.value = col;
    u.tDepth.value = depth;
    u.uInvP.value = cam.projectionMatrixInverse;
    u.uInvV.value = cam.matrixWorld;
    u.uK.value = Math.min(2, (strength * 1.5) / 60 / Math.max(dt, 0.004));
    this.p.render(r, this.out);
    return this.out.texture;
  }
  proxy(root) {
    const o = [];
    root.traverse(m => {
      if (m.isMesh && !m.material.transparent && !m.userData.noVel) {
        const p = new THREE.Mesh(m.geometry, this.vm);
        p.matrixWorld = m.matrixWorld;
        p.matrixAutoUpdate = p.matrixWorldAutoUpdate = false;
        p.frustumCulled = false;
        o.push(p);
      }
    });
    return o;
  }
  endFrame(cam) {
    this.prevVP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  }
}
