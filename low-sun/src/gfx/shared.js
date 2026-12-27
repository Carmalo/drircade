// Uniforms and GLSL helpers shared by every material and pass.
import * as THREE from 'three';
export const U = {
  uTime: { value: 0 },
  uSun: { value: new THREE.Vector3(0, 0.24, 0.97) },
  uSunCol: { value: new THREE.Color(1, 0.7, 0.4) },
  uCam: { value: new THREE.Vector3() },
  uFrame: { value: 0 },
  uZen: { value: new THREE.Color() },
  uHor: { value: new THREE.Color() },
  uGlow: { value: new THREE.Color() },
  uCloud: { value: new THREE.Vector4(0.5, 0.5, 1, 0) },
  uCloudCol: { value: new THREE.Color() },
  uStars: { value: 0 },
  uFogD: { value: new THREE.Vector4(0.002, 0.05, 0, 1) },
  uFogCol: { value: new THREE.Color() }, // density, height falloff, base height, max
  uShadow: { value: null },
  uSM: { value: [0, 1, 2, 3].map(() => new THREE.Matrix4()) },
  uSTex: { value: new THREE.Vector4(1, 1, 1, 1) },
  uSTile: { value: 1 },
  uNoise: { value: null },
  uLamp: { value: null },
  uLampBox: { value: new THREE.Vector4(0, 0, 1, 0) },
  uWind: { value: 0.5 },
  uClear: { value: 1 },
  uRefl: { value: null },
  uReflM: { value: new THREE.Matrix4() },
  uReflY: { value: 0 },
  uReflOn: { value: 0 },
};
export const GLSL_NOISE = /* glsl */ `
uniform sampler2D uNoise; uniform float uTime; uniform float uFrame;
float lsIGN(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float lsIGNt(vec2 p){ return lsIGN(p+5.588238*uFrame); }
// two rotated samples at unrelated scales: no visible repeat
float lsN(vec2 p){ return texture2D(uNoise,p).r*.6+texture2D(uNoise,mat2(.8,.6,-.6,.8)*p*.37+.31).r*.4; }
float lsFine(vec2 p){ return texture2D(uNoise,p).g*.5+texture2D(uNoise,mat2(.6,-.8,.8,.6)*p*1.73+.7).g*.5; }
`;
export const GLSL_SKY = /* glsl */ `
uniform vec3 uSun,uSunCol,uZen,uHor,uGlow,uCloudCol; uniform vec4 uCloud; uniform float uStars;
vec3 lsAir(vec3 d){ // sky without disc or clouds. Fog fades to exactly this, so the horizon has no seam.
  float y=max(d.y,0.); float s=max(dot(d,uSun),0.);
  vec3 c=mix(uHor,uZen,1.-exp(-y*4.2)); vec2 h=normalize(d.xz+1e-4), sh=normalize(uSun.xz); float az=max(dot(h,sh),0.);
  c+=uGlow*(pow(s,6.)*.35+pow(s,48.)*.8)+uGlow*pow(az,3.)*exp(-y*7.)*.35; return c;
}
`;
export const GLSL_SHADOW = /* glsl */ `
uniform highp sampler2DShadow uShadow; uniform mat4 uSM[4]; uniform vec4 uSTex; uniform float uSTile;
#ifndef CASCADES
#define CASCADES 3
#endif
#ifndef TAPS
#define TAPS 8
#endif
vec3 lsSC(int c, vec3 w){ return (c==0?uSM[0]*vec4(w,1.):c==1?uSM[1]*vec4(w,1.):c==2?uSM[2]*vec4(w,1.):uSM[3]*vec4(w,1.)).xyz; }
vec2 lsTile(int c, vec2 uv){ return (uv+vec2(mod(float(c),2.),floor(float(c)/2.)))/uSTile; }
int lsCascade(vec3 w, out vec3 p, float dither){
  for(int c=0;c<CASCADES;c++){ p=lsSC(c,w); vec2 e=abs(p.xy-.5); float lim=.485-dither*.045; if(max(e.x,e.y)<lim&&p.z<1.&&p.z>0.) return c; } return -1;
}
float lsShadowAt(vec3 w){ vec3 p; int c=lsCascade(w,p,0.); if(c<0) return 1.; return texture(uShadow,vec3(lsTile(c,p.xy),p.z)); }
float lsShadow(vec3 w, vec3 n, vec2 frag){
  float d=lsIGN(frag); vec3 p; float nl=clamp(dot(n,uSunS),0.,1.); vec3 q; int c=lsCascade(w,q,d); if(c<0) return 1.;
  float texel=c==0?uSTex.x:c==1?uSTex.y:c==2?uSTex.z:uSTex.w; p=lsSC(c,w+n*texel*(1.2+2.2*(1.-nl))); float s=0.; float rad=(TAPS<8?1.3:c==0?2.6:c==1?1.8:1.2)/float(SMAP);
  float a=d*6.2831853; mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));
  for(int i=0;i<TAPS;i++){ float r=sqrt((float(i)+.5)/float(TAPS)), t=float(i)*2.3999632; vec2 o=R*vec2(cos(t),sin(t))*r*rad; s+=texture(uShadow,vec3(lsTile(c,clamp(p.xy+o,.002,.998)),p.z-.00004)); }
  s/=float(TAPS); return c==CASCADES-1?mix(s,1.,smoothstep(.40,.48,max(abs(q.x-.5),abs(q.y-.5)))):s;
}
`;
// Fullscreen pass
const tri = new THREE.BufferGeometry();
tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
export class Pass {
  constructor(fragmentShader, uniforms = {}, defines = {}) {
    this.mat = new THREE.ShaderMaterial({
      vertexShader:
        'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: 'varying vec2 vUv;\n' + fragmentShader,
      uniforms,
      defines,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    this.u = uniforms;
    this.mesh = new THREE.Mesh(tri, this.mat);
    this.mesh.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.add(this.mesh);
    this.scene.matrixWorldAutoUpdate = false;
  }
  render(r, target) {
    r.setRenderTarget(target);
    r.render(this.scene, cam);
  }
  define(k, v) {
    if (this.mat.defines[k] !== v) {
      this.mat.defines[k] = v;
      this.mat.needsUpdate = true;
    }
  }
}
export const rt = (w = 4, h = 4, o = {}) =>
  new THREE.WebGLRenderTarget(w, h, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
    stencilBuffer: false,
    ...o,
  });
export const DEPTH_FN = /* glsl */ `
uniform sampler2D tDepth; uniform mat4 uInvP, uInvV;
vec3 lsView(vec2 uv){ vec4 p=uInvP*vec4(vec3(uv,texture2D(tDepth,uv).r)*2.-1.,1.); return p.xyz/p.w; }
`;
