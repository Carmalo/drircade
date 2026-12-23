// People built from MakeHuman's CC0 bodies: see tools/people.py for how people.bin is made.
import * as THREE from 'three';
import { PEOPLE, type Look } from '../sim/people.ts';

type Ref = [number, number, string];
interface Item { n: number; ref: Ref; w: Ref; off: Ref; src: Ref; uv: Ref; tri: Ref; scale: ([number, number, number] | null)[]; hide?: Ref; map?: string; normal?: string }
interface Cast { d: Ref; hair: string | null; hairColor: number; brow: string; eye: string; wear: [string, number][]; work: [string, number][]; extra: string[] }
interface Head {
  n: number; scale: number; bones: string[]; parent: number[]; joints: number[][]; mean: Ref; skinIndex: Ref; skinWeight: Ref; teal: number;
  body: { n: number; src: Ref; uv: Ref; tri: Ref }; items: Record<string, Item>; under: Record<string, Ref>; morphs: Record<string, [Ref, Ref]>; cast: Record<string, Cast>;
}
const IDS = ['alex', 'marta', 'tiago', 'ines', 'rui', 'beatriz', 'nuno', 'sofia', 'hugo', 'carla', 'miguel', 'leonor', 'paulo', 'joana', 'vasco'];
export const UNIFORM = 0x3f6d6a;
/** Work shirts, one colour a player. The first is what technicians wear. */
export const SHIRTS = [UNIFORM, 0xb98a3c, 0x96493a, 0x4a5a86];
/** Which body a saved look belongs to. Every townsperson has their own skin colour, so old saves find theirs. */
export const whoIs = (l: Look) => IDS[Math.max(0, PEOPLE.findIndex(p => p.look.skin === l.skin && p.look.hair === l.hair))];

let H: Head, buf: ArrayBuffer, base = 0, meanPos: Int16Array;
const BASE = 'people/';
let loading: Promise<void> | null = null;
export function loadPeople(): Promise<void> {
  return loading ??= (async () => {
    const r = await fetch(BASE + 'people.bin'); if (!r.ok || !r.body) throw new Error('people.bin ' + r.status);
    // Some servers unpack .gz themselves; look at the first bytes rather than trusting the headers
    const raw = await r.arrayBuffer(), z = new Uint8Array(raw, 0, 2);
    buf = z[0] === 0x1f && z[1] === 0x8b ? await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : raw;
    const n = new DataView(buf).getUint32(0, true);
    H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); base = 4 + n;
    meanPos = planes(H.mean);
  })().catch(e => { loading = null; throw e; });
}
function arr(r: Ref) { const o = base + r[0]; return r[2] === 'u2' ? new Uint16Array(buf, o, r[1]) : r[2] === 'i2' ? new Int16Array(buf, o, r[1]) : new Uint8Array(buf, o, r[1]); }
function planes(r: Ref) { const b = arr(r), n = b.length / 2, m = n / 3, out = new Int16Array(n); for (let k = 0; k < 3; k++) for (let i = 0; i < m; i++) { const j = k * m + i; out[i * 3 + k] = b[j] | (b[n + j] << 8); } return out; }

// ------------------------------------------------------------------ geometry
interface Shape { pos: Float32Array; joints: THREE.Vector3[]; floor: number }
const faces = ['blink', 'smile', 'frown', 'browUp', 'browDown', 'aa', 'ee', 'oh', 'mm', 'ff'] as const;
export type Face = typeof faces[number];
let deltas: Float32Array[] | null = null;
const faceDeltas = () => deltas ??= faces.map(f => { const [i, d] = H.morphs[f], idx = arr(i), v = arr(d), out = new Float32Array(H.n * 3); idx.forEach((q, k) => { for (let a = 0; a < 3; a++) out[q * 3 + a] = v[k * 3 + a] / 80000; }); return out; });

function shape(c: Cast): Shape {
  const d = planes(c.d), pos = new Float32Array(H.n * 3), k = 0.1 / H.scale;
  for (let i = 0; i < pos.length; i++) pos[i] = (meanPos[i] + d[i]) * k;
  const joints = H.joints.map(l => { const v = new THREE.Vector3(); for (const i of l) v.add(new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2])); return v.divideScalar(l.length); });
  return { pos, joints, floor: 0 };
}
/** Smooth normals across uv seams: added up on the original vertices, then handed out. */
function normals(pos: Float32Array, tri: ArrayLike<number>, src: ArrayLike<number>, count: number) {
  const sum = new Float32Array(count * 3), out = new Float32Array(src.length * 3);
  for (let t = 0; t < tri.length; t += 3) {
    const a = tri[t] * 3, b = tri[t + 1] * 3, c = tri[t + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (let k = 0; k < 3; k++) { const s = src[tri[t + k]] * 3; sum[s] += nx; sum[s + 1] += ny; sum[s + 2] += nz; }
  }
  for (let i = 0; i < src.length; i++) { const s = src[i] * 3, l = Math.hypot(sum[s], sum[s + 1], sum[s + 2]) || 1; out[i * 3] = sum[s] / l; out[i * 3 + 1] = sum[s + 1] / l; out[i * 3 + 2] = sum[s + 2] / l; }
  return out;
}
const top = (a: ArrayLike<number>) => { let m = 0; for (let i = 0; i < a.length; i++) if (a[i] > m) m = a[i]; return m; };
const uvs = (r: Ref) => { const a = arr(r), o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) o[i] = a[i] / 32767 - 0.5; return o; };
function geometry(pos: Float32Array, nor: Float32Array, uv: Float32Array, si: Uint8Array | Uint16Array, sw: Uint8Array | Float32Array, tri: number[] | Uint16Array, morphs?: Float32Array[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, sw instanceof Uint8Array)); g.setIndex(new THREE.BufferAttribute(tri instanceof Uint16Array ? tri : new Uint16Array(tri), 1));
  if (morphs) { g.morphTargetsRelative = true; g.morphAttributes.position = morphs.map(m => new THREE.BufferAttribute(m, 3)); }
  return g;
}
/** Cuts a mesh down to the triangles that pass, and drops the vertices nobody uses. */
function trim(tri: ArrayLike<number>, keep: (t: number) => boolean) {
  const map = new Map<number, number>(), order: number[] = [], out: number[] = [];
  for (let t = 0; t < tri.length; t += 3) if (keep(t)) for (let k = 0; k < 3; k++) { const v = tri[t + k]; let n = map.get(v); if (n === undefined) { n = order.length; map.set(v, n); order.push(v); } out.push(n); }
  return { order, tri: out };
}
const pick = (a: ArrayLike<number>, order: number[], n: number, out: any) => { order.forEach((v, i) => { for (let k = 0; k < n; k++) out[i * n + k] = a[v * n + k]; }); return out; };

function bodyParts(s: Shape, hidden: Uint8Array) {
  const src = arr(H.body.src), tri = arr(H.body.tri), n = src.length, pos = new Float32Array(n * 3), si = arr(H.skinIndex), sw = arr(H.skinWeight), uv = uvs(H.body.uv), D = faceDeltas();
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = s.pos[src[i] * 3 + k];
  const nor = normals(pos, tri, src, H.n), chin = s.joints[H.bones.indexOf('neck01')].y, open = (t: number) => !(hidden[src[tri[t]]] && hidden[src[tri[t + 1]]] && hidden[src[tri[t + 2]]]), isHead = (t: number) => pos[tri[t] * 3 + 1] > chin;
  return [true, false].map(top => {
    const { order, tri: ix } = trim(tri, t => open(t) && isHead(t) === top), from = order.map(v => src[v]);
    return geometry(pick(pos, order, 3, new Float32Array(order.length * 3)), pick(nor, order, 3, new Float32Array(order.length * 3)), pick(uv, order, 2, new Float32Array(order.length * 2)), pick(si, from, 4, new Uint8Array(from.length * 4)), pick(sw, from, 4, new Uint8Array(from.length * 4)), ix,
      top ? D.map(d => pick(d, from, 3, new Float32Array(from.length * 3))) : undefined);
  });
}
function itemGeometry(s: Shape, it: Item, drop: Uint16Array | null, face: boolean, puff = 0) {
  const n = it.n, ref = arr(it.ref), w = arr(it.w), off = arr(it.off), tri = arr(it.tri) as Uint16Array, src = arr(it.src), pos = new Float32Array(n * 3), k = it.scale.map((q, a) => q ? Math.abs(s.pos[q[0] * 3 + a] - s.pos[q[1] * 3 + a]) / q[2] : 0.1), SI = arr(H.skinIndex), SW = arr(H.skinWeight), si = new Uint8Array(n * 4), sw = new Float32Array(n * 4);
  const acc = new Float32Array(H.bones.length);
  for (let i = 0; i < n; i++) {
    for (let a = 0; a < 3; a++) { let v = 0; for (let j = 0; j < 3; j++) v += s.pos[ref[i * 3 + j] * 3 + a] * w[i * 3 + j] / 4000; pos[i * 3 + a] = v + off[i * 3 + a] / 10000 * k[a]; }
    acc.fill(0); let sum = 0;
    for (let j = 0; j < 3; j++) { const q = Math.max(0, w[i * 3 + j]) / 4000; if (q) for (let b = 0; b < 4; b++) acc[SI[ref[i * 3 + j] * 4 + b]] += q * SW[ref[i * 3 + j] * 4 + b]; }
    for (let b = 0; b < 4; b++) { let best = 0; for (let j = 1; j < acc.length; j++) if (acc[j] > acc[best]) best = j; si[i * 4 + b] = best; sw[i * 4 + b] = acc[best]; sum += acc[best]; acc[best] = 0; }
    for (let b = 0; b < 4; b++) sw[i * 4 + b] /= sum || 1;
  }
  const nor = normals(pos, tri, src, top(src) + 1);
  if (puff) for (let i = 0; i < pos.length; i++) pos[i] += nor[i] * puff;
  if (drop) for (const v of drop) for (let k = 0; k < 3; k++) pos[v * 3 + k] -= nor[v * 3 + k] * 0.014; // tuck in what is under another layer
  let ix: Uint16Array | number[] = tri;
  if (drop) { const no = new Set(drop); ix = []; for (let t = 0; t < tri.length; t += 3) if (+no.has(tri[t]) + +no.has(tri[t + 1]) + +no.has(tri[t + 2]) < 3) ix.push(tri[t], tri[t + 1], tri[t + 2]); }
  const morphs = face ? faceDeltas().map(d => { const m = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) { const v = (i / 3) | 0, a = i % 3; for (let j = 0; j < 3; j++) m[i] += d[ref[v * 3 + j] * 3 + a] * w[v * 3 + j] / 4000; } return m; }) : undefined;
  return geometry(pos, nor, uvs(it.uv), si, sw, ix, morphs);
}

// ------------------------------------------------------------------ materials
const loader = new THREE.TextureLoader();
const texCache = new Map<string, { t: Promise<THREE.Texture>; used: number; at: number }>();
let clock = 0, sharp = 8, lite = false;
/** Phones have little memory: quarter-size pictures, and fewer kept around. */
export const travelLight = () => { lite = true; sharp = 4; };
async function picture(url: string): Promise<THREE.Texture> {
  if (lite) try {
    const r = await fetch(url); if (!r.ok) throw new Error(String(r.status));
    const blob = await r.blob(), full = await createImageBitmap(blob), w = full.width >> 1, h = full.height >> 1; full.close();
    const b = await createImageBitmap(blob, { resizeWidth: Math.max(64, w), resizeHeight: Math.max(64, h), resizeQuality: 'high', premultiplyAlpha: 'none', imageOrientation: 'flipY', colorSpaceConversion: 'none' });
    const t = new THREE.Texture(b as unknown as HTMLImageElement); t.flipY = false; t.needsUpdate = true; t.addEventListener('dispose', () => b.close()); return t;
  } catch { /* older Safari: fall through to the plain way */ }
  return loader.loadAsync(url);
}
export const setSharpness = (n: number) => { sharp = Math.min(8, n); };
function texture(name: string, data = false) {
  let e = texCache.get(name);
  if (!e) { e = { used: 0, at: 0, t: picture(`${BASE}${name}.webp`).then(t => { t.colorSpace = data ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = sharp; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }) }; texCache.set(name, e); }
  e.used++; e.at = ++clock; return e.t;
}
/** Pictures nobody is wearing stay around for a while, then make room. */
function letGo(names: string[]) {
  for (const n of names) { const e = texCache.get(n); if (e) e.used--; }
  const idle = [...texCache].filter(([, e]) => e.used <= 0).sort((a, b) => a[1].at - b[1].at);
  for (const [n, e] of idle.slice(0, Math.max(0, idle.length - (lite ? 6 : 24)))) { texCache.delete(n); void e.t.then(t => t.dispose()); }
}

/** The ceiling tube is a single point to the renderer, so a head right under it burns out. Ease that off. */
const softLight = THREE.ShaderChunk.lights_physical_pars_fragment.replace('void RE_Direct_Physical( const in IncidentLight directLight,', 'void RE_Direct_Physical( const in IncidentLight rawLight,').replace(
  'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', `IncidentLight directLight = rawLight;
  directLight.color /= 1.0 + max( 0.0, max( rawLight.color.r, max( rawLight.color.g, rawLight.color.b ) ) - 3.0 ) * 0.24;
  float dotNL = saturate( dot( geometryNormal, directLight.direction ) );`);
const soften = (s: { fragmentShader: string }) => { s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', softLight); };

/** Light bleeds through skin: the edge of a shadow goes soft and red instead of grey. */
function skinShader(m: THREE.MeshStandardMaterial) {
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', softLight.replace(
      'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',
      `float skinNL = dot( geometryNormal, directLight.direction );
       vec3 skinWrap = vec3( 0.32, 0.14, 0.09 );
       vec3 soak = clamp( ( vec3( skinNL ) + skinWrap ) / ( 1.0 + skinWrap ), 0.0, 1.0 );
       reflectedLight.directDiffuse += soak * soak * ( 3.0 - 2.0 * soak ) * 0.35 * directLight.color * BRDF_Lambert( material.diffuseColor ) + soak * 0.65 * directLight.color * BRDF_Lambert( material.diffuseColor );`));
  };
  m.customProgramCacheKey = () => 'skin';
  return m;
}
/** The dyed part of a garment is marked in the picture's alpha. */
function clothShader(m: THREE.MeshStandardMaterial, dye: number) {
  const c = new THREE.Color(dye).multiplyScalar(1 / 0.6);
  m.onBeforeCompile = s => { soften(s); s.uniforms.dye = { value: c }; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec3 dye;\nvoid main() {').replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= mix( dye, vec3( 1.0 ), smoothstep( 0.6, 0.9, diffuseColor.a ) ); diffuseColor.a = 1.0;'); };
  m.customProgramCacheKey = () => 'cloth';
  return m;
}
/** The lids shade the top of the eye. */
function eyeShader(m: THREE.MeshStandardMaterial, y: number) {
  m.onBeforeCompile = s => {
    soften(s); s.uniforms.eyeY = { value: y };
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying float vEyeY;\nvoid main() { vEyeY = position.y;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float eyeY; varying float vEyeY;\nvoid main() {').replace('#include <map_fragment>', '#include <map_fragment>\n float lid = ( vEyeY - eyeY ) / 0.012; diffuseColor.rgb *= mix( 0.92, 0.38, smoothstep( -0.1, 0.75, lid ) ) * mix( 0.7, 1.0, smoothstep( -0.8, -0.3, lid ) );');
  };
  m.customProgramCacheKey = () => 'eye';
  return m;
}

export interface Figure { root: THREE.Group; bones: Record<string, THREE.Bone>; joints: THREE.Vector3[]; faces: THREE.SkinnedMesh[]; dispose(): void }
export const faceIndex = (f: Face) => faces.indexOf(f);

const geoCache = new Map<string, { parts: { g: THREE.BufferGeometry; kind: string; name: string; dye: number }[]; s: Shape }>();
function dress(id: string, work: boolean) {
  const key = id + (work ? '+' : ''); let e = geoCache.get(key); if (e) return e;
  const c = H.cast[id], s = shape(c), wear = [...(work ? c.work : c.wear)], hidden = new Uint8Array(H.n), parts: { g: THREE.BufferGeometry; kind: string; name: string; dye: number }[] = [];
  for (const [n] of wear) if (H.items[n].hide) for (const i of arr(H.items[n].hide!)) hidden[i] = 1;
  const [head, rest] = bodyParts(s, hidden); parts.push({ g: head, kind: 'head', name: id, dye: 0 }, { g: rest, kind: 'skin', name: id, dye: 0 });
  for (const [n, dye] of wear) { const over = wear.map(([o]) => H.under[`${n}/${o}`]).find(Boolean); parts.push({ g: itemGeometry(s, H.items[n], over ? arr(over) as Uint16Array : null, false, wear.some(([o]) => (o === 'wool' || o === 'tucked') && H.under[`${o}/${n}`]) ? 0.011 : 0), kind: 'cloth', name: n, dye }); }
  let low = Infinity; for (const p of parts) { const a = p.g.attributes.position.array; for (let i = 1; i < a.length; i += 3) low = Math.min(low, a[i]); } s.floor = low;
  for (const n of ['eyes', 'cornea', 'teeth', 'tongue', 'lashes', c.brow]) parts.push({ g: itemGeometry(s, H.items[n], null, n !== 'eyes' && n !== 'cornea'), kind: n === c.brow ? 'brow' : n, name: n, dye: c.hairColor });
  if (c.hair) parts.push({ g: itemGeometry(s, H.items[c.hair], null, false), kind: 'hair', name: c.hair, dye: c.hairColor });
  for (const n of c.extra) parts.push({ g: itemGeometry(s, H.items[n], null, false), kind: 'cloth', name: n, dye: 0 });
  e = { parts, s }; geoCache.set(key, e); return e;
}

export async function figure(look: Look): Promise<Figure> {
  await loadPeople();
  const id = whoIs(look), work = SHIRTS.includes(look.top), { parts, s } = dress(id, work), c = H.cast[id], root = new THREE.Group(), used: string[] = [], mats: THREE.Material[] = [];
  const tex = (n: string, data = false) => { used.push(n); return texture(n, data); };
  const bones = H.bones.map(n => { const b = new THREE.Bone(); b.name = n; return b; });
  bones.forEach((b, i) => { const p = H.parent[i]; b.position.copy(s.joints[i]); if (p < 0) root.add(b); else { b.position.sub(s.joints[p]); bones[p].add(b); } });
  root.position.y = -s.floor;
  const inv = s.joints.map(j => new THREE.Matrix4().makeTranslation(-j.x, -j.y, -j.z)), skeleton = new THREE.Skeleton(bones, inv);
  const skin = tex('skin-' + id).then(map => skinShader(new THREE.MeshStandardMaterial({ map, roughness: 0.52, bumpMap: map, bumpScale: 1.1, envMapIntensity: 0.8 })));
  const strand = (color: number) => new THREE.Color(color).multiplyScalar(1 / 0.216);
  const out: THREE.SkinnedMesh[] = [];
  await Promise.all(parts.map(async p => {
    const it = H.items[p.name], map = ['head', 'skin', 'cornea'].includes(p.kind) ? null : await tex(p.kind === 'eyes' ? 'eye-' + c.eye : it.map!);
    let m: THREE.Material;
    if (p.kind === 'head' || p.kind === 'skin') m = await skin;
    else if (p.kind === 'eyes') m = eyeShader(new THREE.MeshStandardMaterial({ map, roughness: 0.35 }), s.joints[H.bones.indexOf('eye.L')].y);
    else if (p.kind === 'cornea') m = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.04, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, envMapIntensity: 0.9 });
    else if (p.kind === 'hair') m = new THREE.MeshStandardMaterial({ map, color: strand(p.dye), roughness: 0.62, side: THREE.DoubleSide, alphaTest: 0.45, alphaToCoverage: true, envMapIntensity: 0.35 }), m.onBeforeCompile = soften, m.customProgramCacheKey = () => 'hair';
    else if (p.kind === 'brow' || p.kind === 'lashes') m = new THREE.MeshStandardMaterial({ map, color: p.kind === 'brow' ? strand(p.dye).multiplyScalar(0.8) : new THREE.Color(0x0b0807), roughness: 0.8, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    else if (p.kind === 'teeth') m = new THREE.MeshStandardMaterial({ map, color: 0xb0a8a0, roughness: 0.25 });
    else if (p.kind === 'tongue') m = new THREE.MeshStandardMaterial({ map, color: 0x8a6a68, roughness: 0.4 });
    else { const n = it.normal ? await tex(it.normal, true) : null; m = clothShader(new THREE.MeshStandardMaterial({ map, normalMap: n, roughness: 0.88, side: THREE.DoubleSide, envMapIntensity: 0.7 }), work && p.dye === c.work[0][1] ? look.top : p.dye || 0xffffff); }
    mats.push(m);
    const q = new THREE.SkinnedMesh(p.g, m); q.name = p.kind; q.bind(skeleton, new THREE.Matrix4()); q.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.3); q.castShadow = ['head', 'skin', 'cloth', 'hair'].includes(p.kind); q.receiveShadow = p.kind !== 'lashes'; if (p.kind === 'brow' || p.kind === 'lashes') q.renderOrder = 1;
    out.push(q);
    if (p.kind === 'hair') { // a second, see-through pass softens the ends
      const soft = (m as THREE.MeshStandardMaterial).clone(); soft.alphaTest = 0.02; soft.alphaToCoverage = false; soft.transparent = true; soft.depthWrite = false; mats.push(soft);
      const e = new THREE.SkinnedMesh(p.g, soft); e.bind(skeleton, new THREE.Matrix4()); e.name = 'soft'; e.boundingSphere = q.boundingSphere; e.receiveShadow = true; e.renderOrder = 2; out.push(e);
    }
  }));
  root.add(...out);
  return { root, bones: Object.fromEntries(bones.map(b => [b.name, b])), joints: s.joints, faces: out.filter(m => m.geometry.morphAttributes.position), dispose() { root.removeFromParent(); for (const m of new Set(mats)) m.dispose(); skeleton.dispose(); letGo(used); } };
}
/** Fetch someone's pictures ahead of time. */
export const warm = (look: Look) => void figure(look).then(f => f.dispose()).catch(() => {});
