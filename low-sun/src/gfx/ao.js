// Effect 4: screen-space ambient occlusion from the depth buffer, then a depth-aware blur. Kept subtle on purpose.
import { Pass, rt, DEPTH_FN, U, GLSL_NOISE } from './shared.js';
export class AO {
  constructor() {
    this.a = rt();
    this.b = rt();
    const c = {
      tDepth: { value: null },
      uInvP: { value: null },
      uInvV: { value: null },
      uP: { value: null },
      uPx: { value: null },
      uNoise: U.uNoise,
      uTime: U.uTime,
      uFrame: { value: 0 },
    };
    this.main = new Pass(
      /* glsl */ `${GLSL_NOISE}${DEPTH_FN} uniform mat4 uP; uniform vec2 uPx;
    void main(){ float z=texture2D(tDepth,vUv).r; if(z>=1.){ gl_FragColor=vec4(1.); return; } vec3 p=lsView(vUv);
      vec3 l=lsView(vUv-vec2(uPx.x,0.)),r=lsView(vUv+vec2(uPx.x,0.)),d=lsView(vUv-vec2(0.,uPx.y)),u=lsView(vUv+vec2(0.,uPx.y));
      vec3 dx=abs(l.z-p.z)<abs(r.z-p.z)?p-l:r-p, dy=abs(d.z-p.z)<abs(u.z-p.z)?p-d:u-p; vec3 n=normalize(cross(dx,dy));
      float R=.85, rs=clamp(R*uP[1][1]*.5/-p.z,.004,.16), a=lsIGN(gl_FragCoord.xy)*6.283, o=0.;
      for(int i=0;i<10;i++){ float t=(float(i)+.5)/10., q=a+t*17.; vec2 uv=vUv+vec2(cos(q)*uP[0][0]/uP[1][1],sin(q))*rs*t; vec3 v=lsView(uv)-p; float dd=dot(v,v); float f=max(0.,1.-dd/(R*R)); o+=max(0.,dot(v,n)-.025+p.z*.0012)/(sqrt(dd)+.02)*f; }
      float ao=1.-clamp(o/10.*1.9,0.,.72); gl_FragColor=vec4(mix(1.,ao,smoothstep(140.,60.,-p.z)),-p.z/1000.,0.,1.); }`,
      c,
    );
    this.blur = new Pass(
      /* glsl */ `uniform sampler2D tA; uniform vec2 uPx; void main(){ vec2 c=texture2D(tA,vUv).rg; float s=0.,w=0.; for(int y=-1;y<=2;y++) for(int x=-1;x<=2;x++){ vec2 t=texture2D(tA,vUv+(vec2(x,y)-.5)*uPx).rg; float k=exp(-abs(t.g-c.g)/(c.g*.02+1e-5)); s+=t.r*k; w+=k; } gl_FragColor=vec4(s/max(w,1e-3)); }`,
      { tA: { value: this.a.texture }, uPx: c.uPx },
    );
    this.u = c;
  }
  size(w, h, px) {
    this.a.setSize(w, h);
    this.b.setSize(w, h);
    this.u.uPx.value = { x: 1 / w, y: 1 / h, isVector2: true };
  }
  render(r, depth, cam) {
    const u = this.u;
    u.tDepth.value = depth;
    u.uInvP.value = cam.projectionMatrixInverse;
    u.uInvV.value = cam.matrixWorld;
    u.uP.value = cam.projectionMatrix;
    this.main.render(r, this.a);
    this.blur.render(r, this.b);
    return this.b.texture;
  }
}
