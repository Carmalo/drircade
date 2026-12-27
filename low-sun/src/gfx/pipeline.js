// The frame, in order: shadows > reflection > scene in HDR > AO > fog > motion blur > (photo focus) > bloom > ACES > sRGB > anti-aliasing. The HUD is DOM on top.
import * as THREE from 'three';
import { U, Pass, rt, DEPTH_FN, GLSL_NOISE, GLSL_SKY } from './shared.js';
import { makeTextures } from './textures.js';
import { Sky } from './sky.js';
import { Shadows } from './shadows.js';
import { Reflection } from './reflection.js';
import { AO } from './ao.js';
import { Fog, GLSL_FOG } from './fog.js';
import { MotionBlur } from './motionblur.js';
import { Bloom } from './bloom.js';
import { Tonemap } from './tonemap.js';
import { Antialias } from './antialias.js';
import { DOF } from './dof.js';
import { MQ, T, refresh } from './materials.js';

export class Pipeline {
  constructor(host) {
    const r = (this.r = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
      depth: false,
      stencil: false,
    }));
    host.appendChild(r.domElement);
    r.toneMapping = THREE.NoToneMapping;
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.info.autoReset = false;
    r.autoClear = true;
    r.setClearColor(0, 0);
    Object.assign(T, makeTextures(Math.min(8, r.capabilities.getMaxAnisotropy())));
    U.uNoise.value = T.noise;
    U.uLamp.value = T.noise;
    this.sky = new Sky(r);
    this.shadows = new Shadows();
    this.reflection = new Reflection();
    this.ao = new AO();
    this.fog = new Fog();
    this.mb = new MotionBlur();
    this.bloom = new Bloom();
    this.tone = new Tonemap();
    this.aa = new Antialias();
    this.dof = new DOF();
    this.scene = rt(4, 4, {
      depthBuffer: true,
      depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType),
      magFilter: THREE.LinearFilter,
    });
    this.comp = rt();
    this.ldr = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
    this.cu = {
      ...U,
      tCol: { value: null },
      tDepth: { value: this.scene.depthTexture },
      tAO: { value: null },
      tFog: { value: null },
      uInvP: { value: null },
      uInvV: { value: null },
    };
    this.compose = new Pass(
      /* glsl */ `${GLSL_NOISE}${GLSL_SKY}${DEPTH_FN}${GLSL_FOG} uniform sampler2D tCol,tAO,tFog; void main(){ vec4 c=texture2D(tCol,vUv); if(!(c.r+c.g+c.b<6e4)) c=vec4(0.); // one bad pixel must not spread through the blurs
      #ifdef USE_AO
      c.rgb*=mix(texture2D(tAO,vUv).r,1.,clamp(c.a,0.,1.));
      #endif
      #if FOG==1
      vec4 f=texture2D(tFog,vUv); c.rgb=c.rgb*f.a+f.rgb*(1.-f.a); c.a*=f.a;
      #elif FOG==2
      float z=texture2D(tDepth,vUv).r; vec3 w=(uInvV*vec4(lsView(vUv),1.)).xyz; vec4 f=lsFog(w,step(1.,z),.8); c.rgb=c.rgb*f.a+f.rgb*(1.-f.a); c.a*=f.a;
      #elif FOG==3
      float z=texture2D(tDepth,vUv).r; if(z<1.){ vec3 v=lsView(vUv); float t=length(v); float T=max(exp(-uFogD.x*.55*t),1.-uFogD.w); c.rgb=mix(uFogCol*.4+uHor*.6,c.rgb,T); c.a*=T; }
      #endif
      gl_FragColor=c; }`,
      this.cu,
      { FOG: 1 },
    );
    this.q = null;
    this.res = 1;
    this.photo = null;
    this.exposure = 1;
    this.bloomK = 0.55;
    this.w = this.h = 0;
    this.black = rt(1, 1);
    r.setRenderTarget(this.black);
    r.clear();
    r.setRenderTarget(null);
  }
  setQuality(q, ...scenes) {
    this.q = q;
    this.shadows.set(q.cascades, q.smap);
    const same =
      MQ.cascades === q.cascades &&
      MQ.taps === q.taps &&
      MQ.smap === q.smap &&
      MQ.normalMaps === q.normalMaps;
    Object.assign(MQ, {
      cascades: q.cascades,
      taps: q.taps,
      smap: q.smap,
      normalMaps: q.normalMaps,
      clearcoat: q.clearcoat,
    });
    if (!same) refresh(...scenes);
    U.uReflOn.value = q.reflection ? 1 : 0;
    U.uClear.value = q.clearcoat ? 1 : 0;
    this.fog.p.define('CASCADES', q.cascades);
    this.fog.p.define('SMAP', q.smap);
    if (q.rays) this.fog.p.define('RAYS', q.rays);
    else if (this.fog.p.mat.defines.RAYS) {
      delete this.fog.p.mat.defines.RAYS;
      this.fog.p.mat.needsUpdate = true;
    }
    this.compose.define('FOG', q.fog === 'none' ? 0 : q.fog === 'simple' ? 3 : q.fog === 'height' ? 2 : 1);
    if (q.ao) this.compose.define('USE_AO', 1);
    else if (this.compose.mat.defines.USE_AO) {
      delete this.compose.mat.defines.USE_AO;
      this.compose.mat.needsUpdate = true;
    }
    this.w = 0;
    this.resize();
  }
  resize(force) {
    const el = this.r.domElement.parentElement,
      cw = Math.max(1, el.clientWidth),
      ch = Math.max(1, el.clientHeight),
      q = this.q;
    let k = Math.min(window.devicePixelRatio || 1, 2) * (q?.scale || 1) * this.res;
    const px = cw * ch * k * k;
    if (q && px > q.maxPx) k *= Math.sqrt(q.maxPx / px);
    if (force) k = force;
    const w = Math.max(2, Math.round(cw * k)),
      h = Math.max(2, Math.round(ch * k));
    this.aspect = cw / ch;
    if (w === this.w && h === this.h) return;
    this.w = w;
    this.h = h;
    this.r.setPixelRatio(1);
    this.r.setSize(w, h, false);
    this.scene.setSize(w, h);
    this.comp.setSize(w, h);
    this.ldr.setSize(w, h);
    this.mb.size(w, h);
    this.dof.size(this.photo ? w : 4, this.photo ? h : 4);
    if (!q) return;
    const s = k => [Math.max(2, Math.ceil(w * k)), Math.max(2, Math.ceil(h * k))];
    if (q.ao) this.ao.size(...s(q.ao));
    if (typeof q.fog === 'number') this.fog.size(...s(q.fog));
    if (q.reflection) this.reflection.size(...s(q.reflection * 0.8));
    if (q.bloom !== 'none') this.bloom.size(w, h, q.bloom === 'cheap');
  }
  // o: { movers, dt, blur, reflectY, studio }
  render(scene, cam, o = {}) {
    const r = this.r,
      q = this.q;
    r.info.reset();
    U.uCam.value.copy(cam.position);
    U.uFrame.value = (U.uFrame.value + 1) % 64;
    cam.updateMatrixWorld();
    scene.updateMatrixWorld();
    this.shadows.render(r, scene, cam);
    if (q.reflection && o.reflectY != null) this.reflection.render(r, scene, cam, o.reflectY);
    r.setRenderTarget(this.scene);
    r.setClearColor(0, 0);
    r.clear();
    r.render(scene, cam);
    const depth = this.scene.depthTexture;
    let col = this.scene.texture;
    const c = this.cu;
    c.tCol.value = col;
    c.uInvP.value = cam.projectionMatrixInverse;
    c.uInvV.value = cam.matrixWorld;
    if (q.ao) c.tAO.value = this.ao.render(r, depth, cam);
    if (typeof q.fog === 'number') c.tFog.value = this.fog.render(r, depth, cam);
    this.compose.render(r, this.comp);
    col = this.comp.texture;
    if (q.motionBlur && o.blur > 0 && !this.photo)
      col = this.mb.render(r, col, depth, cam, o.movers || [], o.blur, o.dt);
    this.mb.endFrame(cam);
    if (this.photo?.blur > 0) {
      if (this.dof.t.width !== this.w) this.dof.size(this.w, this.h);
      col = this.dof.render(r, col, depth, cam, this.photo.focus, this.photo.blur);
    }
    const b = q.bloom === 'none' ? this.black.texture : this.bloom.render(r, col);
    this.tone.u.uBloom.value = q.bloom === 'none' ? 0 : this.bloomK;
    this.tone.u.uExp.value = this.exposure * (this.photo?.exposure || 1);
    this.tone.render(r, col, b, this.ldr);
    this.aa.render(r, this.ldr.texture, this.w, this.h, q.antialias);
  }
}
