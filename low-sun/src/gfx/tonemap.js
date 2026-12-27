// Effect 12: bloom is added, then ACES filmic tone mapping, then sRGB. This is the only place in the game where either conversion happens.
import { Vector3 } from 'three';
import { Pass, GLSL_NOISE, U } from './shared.js';
export class Tonemap {
  constructor() {
    this.u = {
      tCol: { value: null },
      tBloom: { value: null },
      uBloom: { value: 0 },
      uExp: { value: 1 },
      uGrade: { value: new Vector3(1, 1, 1) },
      uVig: { value: 0.22 },
      uNoise: U.uNoise,
      uTime: U.uTime,
      uFrame: U.uFrame,
      uFlash: { value: 0 },
    };
    this.p = new Pass(
      /* glsl */ `${GLSL_NOISE} uniform sampler2D tCol,tBloom; uniform float uBloom,uExp,uVig,uFlash; uniform vec3 uGrade;
    vec3 aces(vec3 c){ // Stephen Hill's fit of the ACES RRT + ODT
      const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777), B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
      c=A*c; vec3 a=c*(c+.0245786)-.000090537, b=c*(.983729*c+.4329510)+.238081; return clamp(B*(a/b),0.,1.); }
    vec3 srgb(vec3 c){ return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); }
    void main(){ vec3 c=texture2D(tCol,vUv).rgb+texture2D(tBloom,vUv).rgb*uBloom; vec2 q=vUv-.5; c*=1.-uVig*smoothstep(.15,.75,dot(q,q)*2.2); c*=uExp*uGrade; c=srgb(aces(max(c,0.))); c+=(lsIGNt(gl_FragCoord.xy)-.5)/255.; gl_FragColor=vec4(c,dot(c,vec3(.299,.587,.114))); }`,
      this.u,
    );
  }
  render(r, col, bloom, target) {
    this.u.tCol.value = col;
    this.u.tBloom.value = bloom;
    this.p.render(r, target);
  }
}
