// Last step: FXAA on the finished sRGB image, plus a light sharpen so textures survive it and resolution scaling.
import { Pass } from './shared.js';
export class Antialias {
  constructor() {
    this.u = { tA: { value: null }, uPx: { value: null }, uOn: { value: 1 } };
    this.p = new Pass(
      /* glsl */ `uniform sampler2D tA; uniform vec2 uPx; uniform float uOn;
    void main(){ vec4 m=texture2D(tA,vUv); if(uOn<.5){ gl_FragColor=vec4(m.rgb,1.); return; } float nw=texture2D(tA,vUv+vec2(-1.,1.)*uPx).a,ne=texture2D(tA,vUv+uPx).a,sw=texture2D(tA,vUv-uPx).a,se=texture2D(tA,vUv+vec2(1.,-1.)*uPx).a; float lo=min(m.a,min(min(nw,ne),min(sw,se))),hi=max(m.a,max(max(nw,ne),max(sw,se)));
      if(hi-lo<max(.03,hi*.09)){ vec3 b=(texture2D(tA,vUv+vec2(uPx.x,0.)).rgb+texture2D(tA,vUv-vec2(uPx.x,0.)).rgb+texture2D(tA,vUv+vec2(0.,uPx.y)).rgb+texture2D(tA,vUv-vec2(0.,uPx.y)).rgb)*.25; gl_FragColor=vec4(m.rgb+(m.rgb-b)*.22,1.); return; }
      vec2 d=vec2(-((nw+ne)-(sw+se)),(nw+sw)-(ne+se)); d.y=-d.y; float rd=max((nw+ne+sw+se)*.03125,.0078); d=clamp(d/(min(abs(d.x),abs(d.y))+rd),-8.,8.)*uPx;
      vec3 a=.5*(texture2D(tA,vUv+d*(1./3.-.5)).rgb+texture2D(tA,vUv+d*(2./3.-.5)).rgb); vec3 b=a*.5+.25*(texture2D(tA,vUv-d*.5).rgb+texture2D(tA,vUv+d*.5).rgb); float lb=dot(b,vec3(.299,.587,.114)); gl_FragColor=vec4(lb<lo||lb>hi?a:b,1.); }`,
      this.u,
    );
  }
  render(r, tex, w, h, on, target = null) {
    this.u.tA.value = tex;
    this.u.uPx.value = { x: 1 / w, y: 1 / h, isVector2: true };
    this.u.uOn.value = on ? 1 : 0;
    this.p.render(r, target);
  }
}
