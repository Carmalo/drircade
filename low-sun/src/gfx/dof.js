// Photo mode only: focus blur from depth.
import { Pass, rt, DEPTH_FN, GLSL_NOISE, U } from './shared.js';
export class DOF {
  constructor() {
    this.t = rt();
    this.u = {
      tCol: { value: null },
      tDepth: { value: null },
      uInvP: { value: null },
      uInvV: { value: null },
      uFocus: { value: 8 },
      uBlur: { value: 0 },
      uAsp: { value: 1 },
      uNoise: U.uNoise,
      uTime: U.uTime,
      uFrame: U.uFrame,
    };
    this.p = new Pass(
      /* glsl */ `${GLSL_NOISE}${DEPTH_FN} uniform sampler2D tCol; uniform float uFocus,uBlur,uAsp; float coc(vec2 uv){ float z=-lsView(uv).z; return clamp(abs(z-uFocus)/max(z,.5)*uBlur,0.,1.)*.022; }
    void main(){ float c0=coc(vUv); vec4 s=texture2D(tCol,vUv); float w=1.,a=lsIGN(gl_FragCoord.xy)*6.283; for(int i=0;i<40;i++){ float r=sqrt((float(i)+.5)/40.),t=float(i)*2.39996+a; float R=.022*uBlur*r; vec2 q=vUv+vec2(cos(t)/uAsp,sin(t))*R; float k=smoothstep(R*.8,R*1.1+1e-5,max(coc(q),min(c0,coc(q)+c0*.4))); s+=texture2D(tCol,q)*k; w+=k; } gl_FragColor=s/w; }`,
      this.u,
    );
  }
  size(w, h) {
    this.t.setSize(w, h);
    this.u.uAsp.value = w / h;
  }
  render(r, col, depth, cam, focus, blur) {
    const u = this.u;
    u.tCol.value = col;
    u.tDepth.value = depth;
    u.uInvP.value = cam.projectionMatrixInverse;
    u.uInvV.value = cam.matrixWorld;
    u.uFocus.value = focus;
    u.uBlur.value = blur;
    this.p.render(r, this.t);
    return this.t.texture;
  }
}
