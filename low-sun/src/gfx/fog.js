// Effect 9: height fog, thick near the ground and tinted by the sun. With rays on, it marches through the shadow map, so trees and buildings cut beams into it.
import { Pass, rt, DEPTH_FN, GLSL_NOISE, GLSL_SKY, GLSL_SHADOW, U } from './shared.js';
export const GLSL_FOG = /* glsl */ `
uniform vec4 uFogD; uniform vec3 uFogCol,uCam;
float lsFogAmt(vec3 a, vec3 d, float t){ float k=uFogD.y, y0=max(a.y-uFogD.z,-20.); float dy=d.y*t; float e=exp(-k*y0); float I=abs(dy)>.01?(1.-exp(-k*dy))/(k*dy):1.; return uFogD.x*e*I*t+uFogD.x*.10*t; }
vec4 lsFog(vec3 w, float isSky, float lit){ vec3 v=w-uCam; float t=min(length(v),isSky>.5?1800.:4000.); vec3 d=v/max(length(v),1e-3); float T=exp(-lsFogAmt(uCam,d,t)); T=max(T,1.-uFogD.w);
  float s=max(dot(d,uSun),0.); vec3 air=lsAir(normalize(vec3(d.x,max(d.y,.015),d.z))); vec3 c=mix(uFogCol,air,smoothstep(40.,600.,t)*.85); c+=uSunCol*(pow(s,10.)*.16+pow(s,2.)*.02)*lit; return vec4(c,T); }
`;
export class Fog {
  constructor() {
    this.t = rt();
    this.b = rt();
    this.u = {
      ...U,
      tDepth: { value: null },
      uInvP: { value: null },
      uInvV: { value: null },
      uPx: { value: null },
      uSunS: U.uSun,
    };
    this.p = new Pass(
      /* glsl */ `precision highp sampler2DShadow; ${GLSL_NOISE} uniform vec3 uSunS; ${GLSL_SKY}${GLSL_SHADOW}${DEPTH_FN}${GLSL_FOG}
    void main(){ float z=texture2D(tDepth,vUv).r; vec3 w=(uInvV*vec4(lsView(vUv),1.)).xyz; float sky=step(1.,z); float lit=1.;
      #ifdef RAYS
      vec3 v=w-uCam; float L=min(length(v),150.); v=normalize(v); float j=lsIGN(gl_FragCoord.xy), s=0., ws=0.; for(int i=0;i<RAYS;i++){ float t=(float(i)+j)/float(RAYS); t=t*t*L; vec3 q=uCam+v*t; float k=exp(-uFogD.y*max(q.y-uFogD.z,0.))*(t+4.); s+=lsShadowAt(q)*k; ws+=k; } lit=s/ws; lit=lit*lit*1.6;
      #endif
      vec4 f=lsFog(w,sky,lit); gl_FragColor=f; }`,
      this.u,
      { SMAP: 2048 },
    );
    this.bl = new Pass(
      /* glsl */ `uniform sampler2D tA; uniform vec2 uPx; void main(){ vec4 s=vec4(0.); vec4 c=texture2D(tA,vUv); float w=0.; for(int y=-1;y<=2;y++) for(int x=-1;x<=2;x++){ vec4 t=texture2D(tA,vUv+(vec2(x,y)-.5)*uPx); float k=exp(-abs(t.a-c.a)*28.); s+=t*k; w+=k; } gl_FragColor=s/w; }`,
      { tA: { value: this.t.texture }, uPx: this.u.uPx },
    );
  }
  size(w, h) {
    this.t.setSize(w, h);
    this.b.setSize(w, h);
    this.u.uPx.value = { x: 1 / w, y: 1 / h, isVector2: true };
  }
  render(r, depth, cam) {
    const u = this.u;
    u.tDepth.value = depth;
    u.uInvP.value = cam.projectionMatrixInverse;
    u.uInvV.value = cam.matrixWorld;
    this.p.render(r, this.t);
    this.bl.render(r, this.b);
    return this.b.texture;
  }
}
