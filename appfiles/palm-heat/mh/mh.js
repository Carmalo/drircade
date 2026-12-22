// Palm Heat characters built from MakeHuman (CC0) bodies, skins, clothes and hair.
// Data is pre-baked by the drircade build into mh.bin / mh.json + texture atlas.
import * as THREE from 'three';

const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'uaL', 'faL', 'hdL', 'uaR', 'faR', 'hdR', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR'];
const PAR = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15];
const SKINS = ['young_caucasian', 'young_caucasian2', 'young_asian', 'young_african', 'old_caucasian', 'old_african'];
// average sRGB of each skin texture, used to tint it to the exact tone picked in game
const SKIN_AVG = {
  m: { young_caucasian: [224, 168, 137], young_caucasian2: [199, 155, 128], young_asian: [199, 155, 130], young_african: [87, 56, 41], old_caucasian: [225, 177, 143], old_african: [101, 57, 35] },
  f: { young_caucasian: [206, 158, 131], young_caucasian2: [205, 153, 127], young_asian: [207, 158, 126], young_african: [96, 56, 41], old_caucasian: [211, 172, 149], old_african: [93, 41, 24] }
};

let META, BIN, ATLAS, HIGH = true, BASE = new URL('./', import.meta.url).href;
const skinTex = {}, skinMats = {}, decoded = new Map();
let clothMat;

export async function loadMH(opts = {}) {
  HIGH = opts.high !== false; BASE = opts.base || BASE;
  const [m, b] = await Promise.all([
    fetch(BASE + 'mh.json').then(r => { if (!r.ok) throw Error('mh.json ' + r.status); return r.json(); }),
    fetch(BASE + 'mh.bin').then(r => { if (!r.ok) throw Error('mh.bin ' + r.status); return r.arrayBuffer(); })
  ]);
  META = m; BIN = b;
  META.parts.forEach((p, i) => p.i = i);
  ATLAS = await new THREE.TextureLoader().loadAsync(BASE + (HIGH ? 'atlas.webp' : 'atlas_lo.webp'));
  ATLAS.colorSpace = THREE.SRGBColorSpace; ATLAS.anisotropy = opts.aniso || 4;
  clothMat = new THREE.MeshStandardMaterial({ map: ATLAS, vertexColors: true, alphaTest: .45, side: THREE.DoubleSide, roughness: .86, metalness: 0 });
  // skins load in the background; materials show the tone colour until the texture lands
  const tl = new THREE.TextureLoader(), jobs = [];
  for (const s of 'mf') for (const k of SKINS) {
    const t = tl.load(BASE + 'skin_' + s + '_' + k + (HIGH ? '' : '_lo') + '.jpg');
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 2; skinTex[s + k] = t;
    jobs.push(new Promise(res => { t.onUpdate = res; setTimeout(res, 8000); }));
  }
  if (opts.waitSkins) await Promise.all(jobs);
  return META;
}

const find = (sex, slot, name) => META.parts.find(p => p.sex === sex && p.slot === slot && p.name === name);

function decode(p, lod, shape) {
  const key = p.i * 16 + lod * 8 + shape;
  let d = decoded.get(key); if (d) return d;
  const L = p.lod[lod], n = L.nv;
  const pos = new Int16Array(BIN, L.pos, n * 3), dl = new Int8Array(BIN, L.dl, n * 12), oct = new Int8Array(BIN, L.oct, n * 2);
  const uvq = new Uint16Array(BIN, L.uv, n * 2), sk = new Uint8Array(BIN, L.sk, n * 4);
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), UV = new Float32Array(n * 2), SI = new Uint16Array(n * 4), SW = new Float32Array(n * 4);
  const o = (shape - 1) * n * 3;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 3; c++) P[i * 3 + c] = pos[i * 3 + c] * 1e-4 + (shape ? dl[o + i * 3 + c] * .0015 : 0);
    let x = oct[i * 2] / 127, y = oct[i * 2 + 1] / 127, z = 1 - Math.abs(x) - Math.abs(y);
    if (z < 0) { const ox = x; x = (1 - Math.abs(y)) * Math.sign(ox || 1); y = (1 - Math.abs(ox)) * Math.sign(y || 1); }
    const l = Math.hypot(x, y, z) || 1; N[i * 3] = x / l; N[i * 3 + 1] = y / l; N[i * 3 + 2] = z / l;
    UV[i * 2] = uvq[i * 2] / 65535; UV[i * 2 + 1] = uvq[i * 2 + 1] / 65535;
    SI[i * 4] = sk[i * 4]; SI[i * 4 + 1] = sk[i * 4 + 1]; const w = sk[i * 4 + 2] / 255; SW[i * 4] = w; SW[i * 4 + 1] = 1 - w;
  }
  const idx = n < 65536 ? new Uint16Array(BIN, L.idx, L.nt * 3) : new Uint32Array(BIN, L.idx, L.nt * 3);
  const mask = L.mask != null ? new Uint16Array(BIN, L.mask, L.nt) : null;
  d = { n, P, N, UV, SI, SW, idx, mask, nt: L.nt };
  decoded.set(key, d); return d;
}

function merge(list, hide, shape, lod) {
  // list: [{part, col:[r,g,b]|null}]
  let nv = 0, nt = 0; const ds = [];
  for (const it of list) { const d = decode(it.part, lod, shape); ds.push(d); nv += d.n; nt += d.nt; }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), UV = new Float32Array(nv * 2), SI = new Uint16Array(nv * 4), SW = new Float32Array(nv * 4), C = new Float32Array(nv * 3);
  const I = nv < 65536 ? new Uint16Array(nt * 3) : new Uint32Array(nt * 3);
  let vo = 0, io = 0;
  ds.forEach((d, k) => {
    P.set(d.P, vo * 3); N.set(d.N, vo * 3); UV.set(d.UV, vo * 2); SI.set(d.SI, vo * 4); SW.set(d.SW, vo * 4);
    const c = list[k].col || [1, 1, 1]; for (let i = 0; i < d.n; i++) { C[(vo + i) * 3] = c[0]; C[(vo + i) * 3 + 1] = c[1]; C[(vo + i) * 3 + 2] = c[2]; }
    if (list[k].beard) { const bd = beardMap(list[k].part, lod, shape), bc = list[k].beard; for (let i = 0; i < d.n; i++) { const t = bd[i]; for (let q = 0; q < 3; q++) C[(vo + i) * 3 + q] = 1 + (bc[q] - 1) * t; } }
    for (let t = 0; t < d.nt; t++) {
      if (d.mask && (d.mask[t] & hide)) continue;
      I[io++] = d.idx[t * 3] + vo; I[io++] = d.idx[t * 3 + 1] + vo; I[io++] = d.idx[t * 3 + 2] + vo;
    }
    vo += d.n;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(UV, 2)); g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4));
  g.setIndex(new THREE.BufferAttribute(I.subarray(0, io), 1));
  g.computeBoundingSphere(); g.boundingSphere.radius += .25;
  return g;
}

const beardCache = new Map();
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function beardMap(part, lod, shape) {
  const key = part.i * 16 + lod * 8 + shape; if (beardCache.has(key)) return beardCache.get(key);
  const d = decode(part, lod, shape), P = d.P, n = d.n;
  let nz = -9, ny = 0, cz = 0, cnt = 0, chin = 9;
  for (let i = 0; i < n; i++) { if (Math.abs(P[i * 3]) < .012 && P[i * 3 + 2] > nz) { nz = P[i * 3 + 2]; ny = P[i * 3 + 1]; } cz += P[i * 3 + 2]; cnt++; }
  cz /= cnt;
  for (let i = 0; i < n; i++) if (Math.abs(P[i * 3]) < .02 && P[i * 3 + 2] > cz) chin = Math.min(chin, P[i * 3 + 1]);
  const my = ny - .036, out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = Math.abs(P[i * 3]), y = P[i * 3 + 1], z = P[i * 3 + 2];
    let t = ss(.006, .02, ny - y - x * .55) * ss(cz - .045, cz - .005, z) * ss(chin - .05, chin - .02, y);
    t *= 1 - ss(.06, .085, x) * ss(my - .005, my + .03, y);       // keep the upper cheeks clean
    const lip = ss(.032, .02, x) * ss(.013, .006, Math.abs(y - my)) * ss(nz - .045, nz - .025, z);
    t = Math.max(0, t - lip * 1.2); out[i] = Math.min(1, t);
  }
  beardCache.set(key, out); return out;
}
const _c = new THREE.Color();
const lin = hex => { _c.set(hex); return [_c.r, _c.g, _c.b]; };
const mul = (a, k) => a.map(v => v * k);
const srgb = hex => { const n = parseInt(hex.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const lum = rgb => (rgb[0] * .3 + rgb[1] * .55 + rgb[2] * .15);

// skin hex -> body shape + skin texture
const SKIN_PICK = {
  '#f1c9a5': [0, 'young_caucasian'], '#f6d7bd': [0, 'young_caucasian'], '#e0ac85': [1, 'young_caucasian2'], '#d9a07a': [1, 'young_caucasian2'],
  '#c68863': [3, 'young_asian'], '#9c6644': [1, 'young_african'], '#6d4528': [2, 'young_african'], '#4a2e1c': [2, 'young_african']
};
function skinChoice(o) {
  const s = o.fem ? 'f' : 'm';
  let [shape, tex] = SKIN_PICK[o.skin] || (lum(srgb(o.skin || '#e0ac85')) > 140 ? [0, 'young_caucasian'] : [2, 'young_african']);
  if (o.old) { shape = 4; tex = lum(srgb(o.skin || '#e0ac85')) > 130 ? 'old_caucasian' : 'old_african'; }
  return { s, shape, tex };
}
function skinMat(s, tex, hex) {
  const k = s + tex + hex; if (skinMats[k]) return skinMats[k];
  const a = SKIN_AVG[s][tex], t = srgb(hex || '#e0ac85');
  const col = [0, 1, 2].map(c => Math.pow(Math.min(1.1, Math.max(.5, t[c] / a[c])), 1.6));
  const m = new THREE.MeshStandardMaterial({ map: skinTex[s + tex], roughness: .62, metalness: 0, vertexColors: true });
  m.color.setRGB(col[0], col[1], col[2]);
  return skinMats[k] = m;
}

// game outfit keys -> baked part names
const TOP_ALIAS = { m: { crop: 'tank', dress: 'shirt', gown: 'suit' }, f: {} };
export const MH_TOPS = { m: ['tee', 'tank', 'long', 'shirt', 'jacket', 'suit', 'none'], f: ['tee', 'tank', 'crop', 'long', 'shirt', 'jacket', 'suit', 'dress', 'gown', 'none'] };
export const MH_BOTTOMS = { m: ['pants', 'shorts'], f: ['pants', 'shorts', 'skirt'] };
export const MH_HAIRS = ['short', 'buzz', 'slick', 'curly', 'afro', 'long', 'bob', 'bun', 'ponytail', 'bald'];
const FULL = { suit: 1, dress: 1, gown: 1 };

export function outfitParts(o) {
  const s = o.fem ? 'f' : 'm', list = [], skin = [];
  let top = o.top || 'tee'; top = TOP_ALIAS[s][top] || top;
  if (top === 'none' && s === 'f') top = 'bikini';
  let bot = o.bottom || 'pants';
  if (bot === 'skirt' && s === 'm') bot = 'shorts';
  const topC = lin(o.topCol || '#ffffff'), botC = lin(o.botCol || '#2b2d42'), hairC = lin(o.hairCol || '#1b1209'), hatC = lin(o.hatCol || '#222222');
  let hide = 0;
  const wear = (slot, name, col) => { const p = find(s, slot, name); if (!p) return null; list.push({ part: p, col }); if (p.bit >= 0) hide |= 1 << p.bit; return p; };
  for (const n of ['body', 'head', 'hands', 'feet']) skin.push({ part: find(s, 'skin', n), beard: n === 'head' && o.beard && s === 'm' ? hairC.map(v => .28 + v * .9) : null });
  if (top === 'bikini') { wear('top', 'bikini', topC); wear('under', 'briefs', topC); }
  else if (top !== 'none') wear('top', top, topC);
  if (!FULL[top] && top !== 'bikini') {
    if (bot === 'briefs') wear('under', 'briefs', botC);
    else wear('bottom', bot, botC);
  }
  if (o.shoes && o.shoes !== 'bare') {
    if (top === 'suit' || o.shoes === 'dress') wear('shoes', 'dress', [1, 1, 1]);
    else { wear('shoes', 'sneaker', mul(lin(o.shoes), 1.05)); wear('shoes', 'sock', [.95, .95, .95]); }
  }
  list.push({ part: find(s, 'eyes', 'eyes') });
  list.push({ part: find(s, 'brow', 'brow'), col: hairC.map(v => Math.min(4, v * 3 + .02)) });
  const hair = o.hair || 'short';
  if (hair !== 'bald') {
    let h = hair;
    if (o.hat === 'fedora') h = 'buzz';
    else if (o.hat && o.hat !== 'none' && ['afro', 'bun', 'curly', 'bob'].includes(h)) h = 'short';
    const p = find(s, 'hair', h); if (p) list.push({ part: p, col: mul(hairC, 1.25) });
  }
  if (o.hat === 'fedora') list.push({ part: find(s, 'hat', 'fedora'), col: mul(hatC, 1.3) });
  return { s, list, skin, hide };
}

// world-space joint positions for a sex/shape (used to place procedural accessories)
export function skeleton(fem, shape) {
  const loc = META.skel[fem ? 'f' : 'm'][shape], W = {};
  BONES.forEach((n, i) => { W[n] = new THREE.Vector3(...loc[i]); if (PAR[i] >= 0) W[n].add(W[BONES[PAR[i]]]); });
  return { loc, W };
}
const headCache = {};
export function headFrame(fem, shape) {
  const k = (fem ? 'f' : 'm') + shape; if (headCache[k]) return headCache[k];
  const d = decode(find(fem ? 'f' : 'm', 'skin', 'head'), 1, shape), b = new THREE.Box3();
  const v = new THREE.Vector3();
  for (let i = 0; i < d.n; i++) { v.fromArray(d.P, i * 3); if (d.SI[i * 4] === 4 && d.SW[i * 4] > .9) b.expandByPoint(v); }
  const c = b.getCenter(new THREE.Vector3()), sz = b.getSize(new THREE.Vector3());
  return headCache[k] = { c, sz, top: b.max.y, front: b.max.z };
}

export function buildMH(o, lod) {
  const { s, list, skin, hide } = outfitParts(o), sc = skinChoice(o);
  return {
    shape: sc.shape,
    skinGeo: merge(skin, hide, sc.shape, lod), clothGeo: merge(list, hide, sc.shape, lod),
    skinMat: skinMat(sc.s, sc.tex, o.skin), clothMat
  };
}
export function mhShape(o) { return skinChoice(o).shape; }
export const MH_INFO = () => META;
