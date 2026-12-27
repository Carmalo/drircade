// Effect 11: bloom. The scene's alpha channel marks light sources (flames, lamps, signs), so sky and paint can never bloom however bright they get.
import { Pass, rt } from './shared.js';
export class Bloom {
  constructor() {
    this.mips = [];
    const px = { value: null };
    this.px = px;
    this.pre = new Pass(
      `uniform sampler2D tA; uniform vec2 uPx; vec3 g(vec2 o){ vec4 c=texture2D(tA,vUv+o*uPx); float b=max(c.r,max(c.g,c.b)); return min(c.rgb*clamp(c.a,0.,1.)*max(0.,b-1.)/max(b,1e-3),vec3(24.)); } void main(){ gl_FragColor=vec4((g(vec2(-.5))+g(vec2(.5))+g(vec2(.5,-.5))+g(vec2(-.5,.5)))*.25,1.); }`,
      { tA: { value: null }, uPx: px },
    );
    this.down = new Pass(
      'uniform sampler2D tA; uniform vec2 uPx; void main(){ gl_FragColor=(texture2D(tA,vUv)*4.+texture2D(tA,vUv+uPx)+texture2D(tA,vUv-uPx)+texture2D(tA,vUv+vec2(uPx.x,-uPx.y))+texture2D(tA,vUv+vec2(-uPx.x,uPx.y)))/8.; }',
      { tA: { value: null }, uPx: px },
    );
    this.up = new Pass(
      'uniform sampler2D tA,tB; uniform vec2 uPx; void main(){ vec4 s=texture2D(tB,vUv+uPx)+texture2D(tB,vUv-uPx)+texture2D(tB,vUv+vec2(uPx.x,-uPx.y))+texture2D(tB,vUv+vec2(-uPx.x,uPx.y)); s=s*2.+texture2D(tB,vUv)*4.; gl_FragColor=texture2D(tA,vUv)+s/12.*.85; }',
      { tA: { value: null }, tB: { value: null }, uPx: px },
    );
  }
  size(w, h, cheap) {
    const n = cheap ? 3 : 5;
    let k = cheap ? 4 : 2;
    for (const m of this.mips) {
      m.d.dispose();
      m.u.dispose();
    }
    this.mips = [];
    for (let i = 0; i < n; i++, k *= 2) {
      const a = Math.max(2, Math.round(w / k)),
        b = Math.max(2, Math.round(h / k));
      this.mips.push({ d: rt(a, b), u: rt(a, b), px: { x: 1 / a, y: 1 / b, isVector2: true } });
    }
  }
  render(r, col) {
    const M = this.mips;
    this.pre.u.tA.value = col;
    this.px.value = M[0].px;
    this.pre.render(r, M[0].d);
    for (let i = 1; i < M.length; i++) {
      this.down.u.tA.value = M[i - 1].d.texture;
      this.px.value = M[i - 1].px;
      this.down.render(r, M[i].d);
    }
    let last = M[M.length - 1].d;
    for (let i = M.length - 2; i >= 0; i--) {
      this.up.u.tA.value = M[i].d.texture;
      this.up.u.tB.value = last.texture;
      this.px.value = M[i + 1].px;
      this.up.render(r, M[i].u);
      last = M[i].u;
    }
    return last.texture;
  }
}
