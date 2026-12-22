import * as THREE from 'three';
import { boxAt, type Box } from '../engine/collision.ts';
import { StaticBuilder } from './builder.ts';
import { dayK, type Lights } from './lights.ts';
import type { Materials, TownMaterials } from './materials.ts';
import type { Place } from './place.ts';
import { canvasTexture } from './textures.ts';

export const DOORS = { shop: { x: 0, side: -1 }, home: { x: -11.4, side: -1 }, market: { x: 8.6, side: 1 } } as const;
const FACE = 4.2, END = 20;

const SKY = `
varying vec3 d; uniform vec3 sun; uniform float k; uniform float t;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
void main(){
  vec3 v=normalize(d); float y=max(v.y,0.);
  float low=1.-smoothstep(.0,.35,sun.y);
  vec3 day=mix(vec3(.62,.74,.84),vec3(.13,.29,.55),pow(y,.55));
  day=mix(day,mix(vec3(1.05,.55,.28),vec3(.3,.34,.52),pow(y,.45)),low*.8);
  vec3 c=mix(mix(vec3(.018,.026,.05),vec3(.004,.007,.018),y),day,k);
  float cl=smoothstep(.48,.8,fbm(v.xz/(v.y+.22)*1.5+t));
  vec3 cc=mix(vec3(.02,.025,.035),mix(vec3(1.),vec3(1.15,.68,.46),low),k);
  c=mix(c,cc,cl*.75*smoothstep(.02,.25,v.y));
  float s=max(dot(v,normalize(sun)),0.);
  c+=k*vec3(1.,.82,.58)*(pow(s,700.)*9.+pow(s,14.)*.16);
  if(k<.4){float st=step(.9975,h(floor(v.xz/(v.y+.3)*240.)));c+=st*(1.-k*2.5)*(1.-cl)*.6;}
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** A front door you can knock on. */
export interface FrontDoor { n: number; x: number; side: number; /** 0 shut, 1 wide open. */ swing(k: number): void }
const DOOR = { w: 0.98, h: 2.155, deep: 1.6 };

export function buildStreet(m: Materials, w: TownMaterials, L: Lights): Place & { setTime(min: number): void; doors: FrontDoor[] } {
  const doors: FrontDoor[] = [];
  const group = new THREE.Group(), b = new StaticBuilder(), colliders: Box[] = [];
  const r = (() => { let s = 9; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
  // Ground: granite setts down the middle, patterned pavement either side
  b.box(w.setts, [END * 2, 0.1, 4.4], [0, -0.05, 0], { tile: 1.5 });
  for (const s of [-1, 1]) { b.box(w.path, [END * 2, 0.1, 2], [0, -0.045, s * 3.2], { tile: 1.6 }); b.box(w.granite, [END * 2, 0.1, 0.16], [0, -0.042, s * 2.2], { tile: 0.8 }); }
  for (let i = 0; i < 6; i++) b.box(w.iron, [0.36, 0.008, 0.24], [-17 + i * 7, 0.004, 2.02]);

  const lampPos: [number, number][] = [[-6.5, -2.5], [4.5, 2.5], [14, -2.5], [-15.5, 2.5]];
  const sign = (text: string, x: number, y: number, side: number, wd: number, bg: string, fg: string) => {
    const t = canvasTexture(1024, 160, g => { g.fillStyle = bg; g.fillRect(0, 0, 1024, 160); g.fillStyle = fg; g.font = '600 92px Geist, sans-serif'; g.textAlign = 'center'; g.fillText(text, 512, 112); });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(wd, wd * 0.156), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.12 }));
    o.position.set(x, y, side * (FACE - 0.075)); o.rotation.y = side > 0 ? Math.PI : 0; group.add(o);
    b.box(w.iron, [wd + 0.06, wd * 0.156 + 0.06, 0.07], [x, y, side * (FACE - 0.035)]);
  };

  type Front = 'shop' | 'market' | 'home' | null;
  const plate = (text: string, x: number, side: number) => {
    const t = canvasTexture(128, 128, g => { g.fillStyle = '#2f5a94'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#eee9da'; g.fillRect(8, 8, 112, 112); g.fillStyle = '#2f5a94'; g.font = '600 72px Geist, sans-serif'; g.textAlign = 'center'; g.fillText(text, 64, 90); });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.25 })); o.position.set(x, 1.72, side * (FACE - 0.012)); o.rotation.y = side > 0 ? Math.PI : 0; group.add(o);
  };
  const building = (x0: number, x1: number, side: number, floors: number, wall: THREE.Material, trim: THREE.Material, front: Front, tile = 1.8, n = 0) => {
    const W = x1 - x0, cx = (x0 + x1) / 2, G = 3.3, F = 2.9, top = G + floors * F, z = (d: number) => side * (FACE - d);
    const at = (size: [number, number, number], x: number, y: number, d: number, mat: THREE.Material, rr = 0) => b.box(mat, size, [x, y, z(d)], { r: rr, tile: mat === wall ? tile : 1 });
    const bays = Math.max(2, Math.floor(W / 1.75)), gap = W / bays, dx = x0 + gap * 0.5;
    const solid = (a: number, c: number) => { b.box(wall, [c - a, top - 0.7, 4], [(a + c) / 2, (top + 0.7) / 2, side * (FACE + 2)], { tile }); b.box(w.granite, [c - a, 0.7, 4.1], [(a + c) / 2, 0.35, side * (FACE + 1.99)], { tile: 1.1 }); };
    if (n) { // a real doorway with a hall behind it
      const hw = DOOR.w / 2, z0 = FACE, mid = side * (z0 + DOOR.deep / 2);
      solid(x0, dx - hw); solid(dx + hw, x1); b.box(wall, [DOOR.w, top - DOOR.h, 4], [dx, (top + DOOR.h) / 2, side * (FACE + 2)], { tile });
      for (const s of [-1, 1]) b.box(w.warmWall, [0.02, DOOR.h, DOOR.deep], [dx + s * (hw - 0.008), DOOR.h / 2, mid]);
      b.box(w.warmWall, [DOOR.w, DOOR.h, 0.05], [dx, DOOR.h / 2, side * (z0 + DOOR.deep)]); b.box(w.warmWall, [DOOR.w, 0.02, DOOR.deep], [dx, DOOR.h - 0.008, mid]); b.box(w.floorboards, [DOOR.w, 0.03, DOOR.deep], [dx, 0.005, mid]);
      b.box(m.wood, [0.76, 1.98, 0.03], [dx, 1, side * (z0 + DOOR.deep - 0.035)]); b.cyl(m.steel, 0.022, 0.05, [dx + 0.3, 1, side * (z0 + DOOR.deep - 0.07)], { rot: [Math.PI / 2, 0, 0] }); b.cyl(w.shade, 0.09, 0.05, [dx, DOOR.h - 0.05, mid]);
      b.box(w.cloth, [0.62, 0.012, 0.4], [dx, 0.026, side * (z0 + 0.34)]);
    } else solid(x0, x1);
    b.box(w.granite, [W + 0.1, 0.22, 0.4], [cx, top, z(0.1)], { r: 0.02 }); b.box(w.granite, [W, 0.14, 0.16], [cx, G + 0.02, z(0.04)]);
    b.box(w.roof, [W + 0.3, 0.12, 4.9], [cx, top + 0.95, side * (FACE + 2)], { rot: [side * -0.36, 0, 0], tile: 2.4 });
    for (const s of [x0 + 0.06, x1 - 0.06]) b.box(w.granite, [0.2, top, 0.1], [s, top / 2, z(0.02)], { tile: 0.9 });
    b.rod(w.iron, 0.035, [x1 - 0.32, 0.1, z(0.1)], [x1 - 0.32, top - 0.1, z(0.1)]);
    const opening = (x: number, y: number, ww: number, hh: number, glass: THREE.Material | null, door = false) => {
      at([ww + 0.26, 0.14, 0.12], x, y + hh / 2 + 0.07, 0.05, trim); if (!door) at([ww + 0.34, 0.09, 0.2], x, y - hh / 2 - 0.045, 0.08, trim);
      for (const s of [-1, 1]) at([0.13, hh, 0.12], x + s * (ww / 2 + 0.065), y, 0.05, trim);
      if (glass) at([ww, hh, 0.02], x, y, 0.008, glass);
      if (!door) { for (const s of [-1, 0, 1]) at([0.05, hh, 0.045], x + s * (ww / 2 - 0.025), y, 0.028, w.enamel); for (const q of [-1, 0.3, 1]) at([ww, 0.05, 0.045], x, y + q * (hh / 2 - 0.025), 0.028, w.enamel); }
    };
    for (let f = 0; f < floors; f++) for (let i = 0; i < bays; i++) {
      const x = x0 + gap * (i + 0.5), y = G + f * F + 1.35, tall = f === 0 && (i + Math.floor(x0)) % 2 === 0;
      opening(x, tall ? y - 0.16 : y, 0.9, tall ? 2.0 : 1.5, r() > 0.62 ? w.lit : w.pane);
      if (tall) { // small balcony
        at([1.3, 0.09, 0.5], x, G + 0.16, 0.25, w.granite, 0.01);
        for (const q of [0.2, 0.98]) { b.rod(w.iron, 0.011, [x - 0.62, G + 0.05 + q, z(0.47)], [x + 0.62, G + 0.05 + q, z(0.47)]); for (const s of [-1, 1]) b.rod(w.iron, 0.011, [x + s * 0.62, G + 0.05 + q, z(0.47)], [x + s * 0.62, G + 0.05 + q, z(0)]); }
        for (let k = 0; k <= 11; k++) b.rod(w.iron, 0.007, [x - 0.62 + k * 0.1127, G + 0.2, z(0.47)], [x - 0.62 + k * 0.1127, G + 1.03, z(0.47)]);
      } else if (r() > 0.7) { at([0.8, 0.14, 0.16], x, y - 0.74, 0.22, w.roof, 0.01); for (let k = 0; k < 7; k++) leaves.push([x - 0.33 + k * 0.11, y - 0.6 + r() * 0.08, z(0.22), 0.16]); }
    }
    if (front === 'shop') {
      opening(cx, 1.03, 1, 2.05, m.paint, true); at([1, 0.26, 0.02], cx, 0.15, 0.03, m.steel); at([0.03, 0.16, 0.05], cx - 0.4, 1.02, 0.05, m.steel);
      for (const s of [-1, 1]) { opening(cx + s * 2, 1.55, 1.7, 1.5, w.lit); }
      sign('Refix', cx, 2.72, side, 2.1, '#18201f', '#8fcfc8');
    } else if (front === 'market') {
      opening(cx + 0.3, 1.13, 1.7, 2.25, w.lit, true); at([0.05, 2.25, 0.05], cx + 0.3, 1.13, 0.04, m.steel); for (const s of [-1, 1]) at([0.03, 0.5, 0.05], cx + 0.3 + s * 0.12, 1.1, 0.07, m.steel);
      for (const s of [-1, 1]) opening(cx + 0.3 + s * 2.35, 1.5, 2, 1.7, w.lit);
      for (let i = 0; i < 12; i++) b.box(i % 2 ? w.enamel : w.door, [W / 12.6, 0.03, 1.15], [x0 + W / 25 + (i * W) / 12.4 + 0.1, 2.66, z(0.55)], { rot: [side * -0.32, 0, 0] });
      sign('Mercearia da Rua', cx, 3.12, side, 3.4, '#2c4a3d', '#efe8d2');
      for (const [i, c] of [w.roof, w.door, w.ochre].entries()) { at([0.55, 0.3, 0.4], cx - 3.2 + i * 0.62, 0.5, 0.34, m.wood, 0.01); at([0.5, 0.08, 0.35], cx - 3.2 + i * 0.62, 0.66, 0.34, c, 0.03); }
      colliders.push(boxAt(cx - 2.6, 0.4, z(0.34), 1.9, 0.8, 0.45));
    } else {
      const x = front === 'home' ? DOORS.home.x : x0 + gap * 0.5;
      opening(x, 1.08, 0.98, 2.15, front === 'home' ? w.redDoor : null, true);
      if (n) { leaf(n, x, side); plate(String(n), x + 0.86, side); } else { at([0.98, 0.03, 0.03], x, 1.3, 0.025, w.iron); b.cyl(m.steel, 0.03, 0.05, [x + 0.36, 1.05, z(0.05)], { rot: [Math.PI / 2, 0, 0] }); plate('12', x + 0.86, side); }
      for (let i = 0; i < bays; i++) { const q = x0 + gap * (i + 0.5); if (Math.abs(q - x) > 1.25) opening(q, 1.6, 0.95, 1.35, r() > 0.5 ? w.lit : w.pane); }
    }
  };
  const leaves: [number, number, number, number][] = [];
  const paints = [0xffffff, 0xb9c4d8, 0xd8c7a8, 0xc9b0a8].map(c => { const q = w.door.clone(); q.color.setHex(c); return q; });
  const leaf = (n: number, x: number, side: number) => {
    const hinge = new THREE.Group(), paint = paints[n % paints.length], out = -side; hinge.position.set(x - DOOR.w / 2 + 0.01, 0, side * (FACE + 0.02));
    const metal = new StaticBuilder(); metal.box(paint, [DOOR.w - 0.02, DOOR.h - 0.01, 0.045], [DOOR.w / 2 - 0.01, DOOR.h / 2, 0]);
    metal.box(m.steel, [0.26, 0.06, 0.012], [0.49, 1.02, out * 0.027]); metal.cyl(m.steel, 0.028, 0.06, [0.86, 1.05, out * 0.05], { rot: [Math.PI / 2, 0, 0] }); metal.cyl(m.steel, 0.028, 0.06, [0.86, 1.05, -out * 0.05], { rot: [Math.PI / 2, 0, 0] });
    metal.box(w.iron, [0.05, 0.09, 0.02], [0.49, 1.52, out * 0.03], { r: 0.006 }); metal.add(w.iron, new THREE.TorusGeometry(0.045, 0.009, 8, 20), [0.49, 1.46, out * 0.045]);
    // Raised panels
    for (const [py, ph] of [[0.5, 0.72], [1.68, 0.62]]) for (const px of [0.27, 0.71]) metal.box(paint, [0.32, ph, 0.012], [px, py, out * 0.026]);
    metal.flush(hinge); group.add(hinge);
    doors.push({ n, x, side, swing: k => { hinge.rotation.y = -side * k * 1.45; } });
  };
  building(-20, -14.4, -1, 2, w.greenTile, w.granite, null, 0.56, 14); building(-14.4, -8.2, -1, 2, w.white, w.granite, 'home'); building(-8.2, -3.6, -1, 3, w.ochre, w.granite, null, 1.8, 10);
  building(-3.6, 3.6, -1, 1, w.grey, w.granite, 'shop'); building(3.6, 9.2, -1, 2, w.blueTile, w.granite, null, 0.56, 6); building(9.2, 14.6, -1, 3, w.rose, w.granite, null, 1.8, 4); building(14.6, 20, -1, 2, w.white, w.granite, null, 1.8, 2);
  building(-20, -13.4, 1, 3, w.white, w.granite, null, 1.8, 13); building(-13.4, -7.6, 1, 2, w.blueTile, w.granite, null, 0.56, 11); building(-7.6, -1.4, 1, 2, w.rose, w.granite, null, 1.8, 9); building(-1.4, 4.2, 1, 3, w.greenTile, w.granite, null, 0.56, 7);
  building(4.2, 12.4, 1, 2, w.ochre, w.granite, 'market'); building(12.4, 20, 1, 2, w.grey, w.granite, null, 1.8, 3);
  // The street bends at both ends, so a house closes the view
  for (const s of [-1, 1]) {
    b.box(s > 0 ? w.ochre : w.white, [4, 9, 9.4], [s * (END + 2), 4.5, 0], { tile: 1.8 }); b.box(w.granite, [4.1, 0.7, 9.4], [s * (END + 1.99), 0.35, 0]); b.box(w.granite, [0.4, 0.22, 9.4], [s * (END - 0.1), 9, 0]);
    for (const f of [0, 1, 2]) for (const z of [-2.6, 0, 2.6]) { const y = 1.6 + f * 2.8; b.box(w.granite, [0.12, 1.8, 1.2], [s * (END - 0.04), y, z]); b.box(r() > 0.5 ? w.lit : w.pane, [0.03, 1.5, 0.9], [s * (END - 0.11), y, z]); b.box(w.enamel, [0.04, 1.5, 0.05], [s * (END - 0.12), y, z]); b.box(w.enamel, [0.04, 0.05, 0.9], [s * (END - 0.12), y + 0.25, z]); }
  }
  // Street furniture
  for (const [x, z] of lampPos) {
    b.cyl(w.iron, 0.09, 0.5, [x, 0.25, z], { r2: 0.06 }); b.rod(w.iron, 0.035, [x, 0.4, z], [x, 3.3, z]); b.cyl(w.iron, 0.12, 0.05, [x, 3.32, z]); b.cyl(w.iron, 0.17, 0.12, [x, 3.78, z], { r2: 0.03 });
    b.cyl(w.lit, 0.1, 0.36, [x, 3.53, z], { r2: 0.14, seg: 6 }); colliders.push(boxAt(x, 1.5, z, 0.16, 3, 0.16));
  }
  for (const [x, z] of [[-3, 2.75], [11.5, -2.8], [-13, -2.8]]) {
    b.box(w.granite, [1, 0.42, 1], [x, 0.21, z], { r: 0.02 }); b.box(w.soil, [0.84, 0.03, 0.84], [x, 0.42, z]); b.rod(w.bark, 0.055, [x, 0.4, z], [x + 0.05, 2, z]);
    for (let i = 0; i < 5; i++) { const a = i * 1.26; b.rod(w.bark, 0.022, [x + 0.05, 1.7 + i * 0.07, z], [x + Math.cos(a) * 0.6, 2.6 + (i % 3) * 0.2, z + Math.sin(a) * 0.6]); }
    for (let i = 0; i < 330; i++) { const a = r() * 6.28, q = Math.acos(r() * 1.7 - 0.7), e = Math.cbrt(r()) * 1; leaves.push([x + Math.sin(q) * Math.cos(a) * e, 2.75 + Math.cos(q) * e * 0.8, z + Math.sin(q) * Math.sin(a) * e, 0.2 + r() * 0.1]); }
    colliders.push(boxAt(x, 0.6, z, 1, 1.2, 1));
  }
  for (const [x, z, ry] of [[-8.5, 3.1, 0], [16.6, 3.1, 0]]) { // benches
    for (let i = 0; i < 4; i++) b.box(m.wood, [1.6, 0.035, 0.085], [x, 0.46, z - 0.16 + i * 0.105], { rot: [0, ry, 0], tile: 0.5 }); for (let i = 0; i < 3; i++) b.box(m.wood, [1.6, 0.085, 0.03], [x, 0.6 + i * 0.12, z + 0.26], { tile: 0.5 });
    for (const s of [-0.65, 0.65]) { b.box(w.iron, [0.05, 0.46, 0.42], [x + s, 0.23, z]); b.box(w.iron, [0.04, 0.5, 0.04], [x + s, 0.66, z + 0.24]); } colliders.push(boxAt(x, 0.4, z + 0.05, 1.6, 0.8, 0.5));
  }
  for (const [x, z] of [[2.7, -2.9], [6, 2.9], [-16.5, -2.9]]) { b.cyl(w.door, 0.2, 0.78, [x, 0.43, z], { r2: 0.23, seg: 24 }); b.cyl(w.iron, 0.24, 0.05, [x, 0.84, z], { seg: 24 }); colliders.push(boxAt(x, 0.4, z, 0.44, 0.8, 0.44)); }
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const x = -18 + i * 4.4 + (s > 0 ? 1.5 : 0); b.cyl(w.iron, 0.045, 0.8, [x, 0.4, s * 2.32]); b.cyl(m.steel, 0.047, 0.05, [x, 0.7, s * 2.32]); colliders.push(boxAt(x, 0.4, s * 2.32, 0.1, 0.8, 0.1)); }
  for (const [x, f] of [[-9.6, 7], [1.2, 6.4], [12.4, 7.6]]) for (const s of [0, 0.35]) { const c = new THREE.CatmullRomCurve3([new THREE.Vector3(x, f, -FACE), new THREE.Vector3(x + 1 + s, f - 0.55 - s * 0.4, 0), new THREE.Vector3(x + 2 + s, f + 0.3, FACE)]); b.add(w.iron, new THREE.TubeGeometry(c, 20, 0.012, 5), [0, 0, 0]); }
  colliders.push({ x0: -30, x1: 30, y0: 0, y1: 9, z0: -9, z1: -FACE }, { x0: -30, x1: 30, y0: 0, y1: 9, z0: FACE, z1: 9 }, { x0: -30, x1: -END, y0: 0, y1: 9, z0: -9, z1: 9 }, { x0: END, x1: 30, y0: 0, y1: 9, z0: -9, z1: 9 });
  b.flush(group);

  const leafTex = canvasTexture(64, 64, g => { g.clearRect(0, 0, 64, 64); for (const [x, y, a] of [[20, 26, 0.6], [42, 22, -0.7], [30, 46, 0.1]]) { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#6f8a4a'; g.beginPath(); g.ellipse(0, 0, 8, 17, 0, 0, 7); g.fill(); g.strokeStyle = '#a3b377'; g.beginPath(); g.moveTo(0, -15); g.lineTo(0, 15); g.stroke(); g.restore(); } });
  const foliage = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: leafTex, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8 }), leaves.length);
  const o = new THREE.Object3D(), c = new THREE.Color();
  leaves.forEach(([x, y, z, s], i) => { o.position.set(x, y, z); o.rotation.set(r() * 3, r() * 6.3, r() * 3); o.scale.setScalar(s * 1.25); o.updateMatrix(); foliage.setMatrixAt(i, o.matrix); foliage.setColorAt(i, c.setHSL(0.24 + r() * 0.06, 0.3, 0.42 + r() * 0.3)); });
  foliage.castShadow = foliage.receiveShadow = true; group.add(foliage);

  const uni = { sun: { value: new THREE.Vector3(0, 1, 0) }, k: { value: 1 }, t: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 20), new THREE.ShaderMaterial({ uniforms: uni, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: SKY }));
  group.add(sky);

  const setTime = (min: number) => {
    const h = (min / 60) % 24, a = ((h - 6.5) / 13) * Math.PI, el = Math.max(0.06, Math.sin(a)) * 0.85;
    uni.sun.value.set(Math.cos(a), el, 0.72).normalize(); uni.k.value = dayK(min); uni.t.value = min * 0.0012;
    w.lit.emissiveIntensity = 0.04 + 1.5 * (1 - Math.min(1, dayK(min) * 1.7));
  };
  return {
    id: 'street', group, colliders, fixtures: [], outdoors: true, setTime, doors,
    light(min) {
      const k = dayK(min), s = uni.sun.value, warm = 1 - Math.min(1, s.y * 2.2), night = 1 - Math.min(1, k * 1.7);
      L.reset(); setTime(min);
      L.sun.position.copy(s).multiplyScalar(36); L.sun.target.position.set(0, 1, 0); L.sun.color.setRGB(1, 0.94 - warm * 0.3, 0.86 - warm * 0.52); L.sun.intensity = 3.4 * k * Math.min(1, s.y * 4);
      L.hemi.color.setRGB(0.62 + warm * 0.2, 0.74, 0.9); L.hemi.groundColor.setHex(0x8a7f6c); L.hemi.intensity = 0.16 + 1.5 * k;
      L.key.position.set(lampPos[0][0], 3.45, lampPos[0][1]); L.key.target.position.set(lampPos[0][0], 0, lampPos[0][1] + 0.4);
      for (const q of [L.key, L.a, L.b]) q.color.setHex(0xffb768);
      L.key.intensity = 34 * night; L.a.position.set(lampPos[1][0], 3.2, lampPos[1][1] - 0.2); L.b.position.set(DOORS.shop.x, 2.4, -3.2); L.a.intensity = 20 * night; L.b.intensity = 7 * night;
    },
  };
}
