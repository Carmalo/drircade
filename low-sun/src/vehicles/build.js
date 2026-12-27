// buildVehicle: geometry is cached per vehicle + lod (+ rim), materials belong to each car.
import * as THREE from 'three';
import { Kit, bake, wheelParts, clamp } from './kit.js';
import hatch from './hatch.js';
import rally from './rally.js';
import muscle from './muscle.js';
import pickup from './pickup.js';
import bike from './bike.js';
import van from './van.js';
import supercar from './super.js';
import semi from './semi.js';
import { realKit } from './real.js';
import { digitStrip } from '../world/signs.js';

const MAKE = { hatch, rally, muscle, pickup, bike, van, super: supercar, semi };
// race number on the doors: centre z, centre y, radius
const DOOR = {
  hatch: [-0.02, 0.63, 0.25],
  rally: [-0.02, 0.66, 0.26],
  muscle: [-0.18, 0.62, 0.25],
  pickup: [0.5, 0.86, 0.27],
  van: [-0.04, 1.3, 0.4],
  super: [0.12, 0.5, 0.19],
  semi: [2.32, 1.42, 0.3],
};
Object.assign(DOOR, {
  roadster: [-0.3, 0.6, 0.2],
  tuner: [-0.15, 0.62, 0.23],
  brake: [-0.05, 0.66, 0.23],
  coupe: [-0.15, 0.62, 0.23],
  gt: [-0.1, 0.66, 0.24],
  concept: [-0.1, 0.66, 0.2],
});
const KITS = new Map(),
  WHEELS = new Map(),
  STRIPES = { none: 0, twin: 1, offset: 2, side: 3, hoop: 4 };

function kitFor(id, lod) {
  const key = id + lod;
  let e = KITS.get(key);
  if (!e && !MAKE[id]) {
    e = realKit(id, lod);
    if (!e) return kitFor('super', lod); // still downloading, or offline
    KITS.set(key, e);
  }
  if (!e) {
    const k = new Kit(lod);
    MAKE[id](k);
    const g = {};
    for (const b in k.parts) g[b] = k.geometry(b);
    k.parts = null;
    KITS.set(key, (e = { k, g }));
  }
  return e;
}
function wheelGeo(id, lod, k, w, rim) {
  const key = [id, lod, lod === 2 ? '' : rim, w.kind || 0].join();
  let e = WHEELS.get(key);
  if (!e) {
    const p = wheelParts(k, w, rim);
    WHEELS.set(
      key,
      (e = { tyre: bake(p.tyre, 'solid'), face: bake(p.face, 'solid'), still: bake(p.still, 'solid') }),
    );
  }
  return e;
}

// ---------- materials ----------
const NOISE = `
float vhash(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
vec3 vhash3(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float vnoise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(vhash(i),vhash(i+vec3(1,0,0)),f.x),mix(vhash(i+vec3(0,1,0)),vhash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(vhash(i+vec3(0,0,1)),vhash(i+vec3(1,0,1)),f.x),mix(vhash(i+vec3(0,1,1)),vhash(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
const vary = (sh, extra = '', attr = '') => {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', `#include <common>\n${attr}varying vec3 vObj; varying vec3 vObjN;`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>\nvObj = position; vObjN = normal;${extra}`);
};

function paintMaterial(stripe, door) {
  const m = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    roughness: 0.45,
    specularIntensity: 0.55,
  });
  const u = (m.userData.u = {
    uStripe: { value: 0 },
    uStripeCol: { value: new THREE.Color() },
    uFlake: { value: 0 },
    uDigits: { value: digitStrip() },
    uDoor: { value: new THREE.Vector3(...(door || [0, 0, 0])) },
    uNumber: { value: -1 },
    uS: { value: new THREE.Vector4(stripe.w ?? 1, stripe.y ?? 0.4, stripe.h ?? 0.1, stripe.z ?? 0) },
  });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    vary(sh);
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform sampler2D uDigits; uniform vec3 uDoor; uniform float uNumber; uniform int uStripe; uniform vec3 uStripeCol; uniform float uFlake; uniform vec4 uS; varying vec3 vObj; varying vec3 vObjN;${NOISE}
float band(float v, float a, float b){ float w = fwidth(v) * .75 + 1e-5; return smoothstep(a - w, a + w, v) * (1. - smoothstep(b - w, b + w, v)); }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
{ float s = 0.; vec3 on = normalize(vObjN); float ax = abs(vObj.x), up = 1. - smoothstep(.72, .8, abs(on.x));
  if (uStripe == 1) s = band(ax, .055 * uS.x, .235 * uS.x) * up;
  else if (uStripe == 2) s = max(band(vObj.x, .13 * uS.x, .4 * uS.x), band(vObj.x, .44 * uS.x, .465 * uS.x)) * up;
  else if (uStripe == 3) s = max(band(vObj.y, uS.y, uS.y + uS.z), band(vObj.y, uS.y + uS.z * 1.25, uS.y + uS.z * 1.42)) * smoothstep(.45, .55, abs(on.x));
  else if (uStripe == 4) { float z = vObj.z - uS.w; s = max(band(z, -.17, .17), max(band(z, .23, .27), band(z, -.27, -.23))); }
  diffuseColor.rgb = mix(diffuseColor.rgb, uStripeCol * vColor.rgb, s);
  if (uNumber >= 0. && uDoor.z > 0. && abs(on.x) > .35) { // white disc, dark number, a little scuffed
    vec2 q = vec2(-(vObj.z - uDoor.x) * sign(on.x), vObj.y - uDoor.y) / uDoor.z; float rr = length(q), aa = fwidth(rr);
    float scuff = smoothstep(.2, .32, vnoise(vObj * 34.) * .7 + vnoise(vObj * 9.) * .3);
    if (rr < 1.05) { float two = step(9.5, uNumber), ten = floor(uNumber / 10.), one = uNumber - ten * 10.; vec2 u = vec2(q.x / (two > .5 ? 1.3 : .8) + .5, q.y / 1.36 + .5); float ink = 0.;
      if (u.x > 0. && u.x < 1. && u.y > 0. && u.y < 1.) { float dg = two > .5 ? (u.x < .5 ? ten : one) : one, fx = two > .5 ? fract(u.x * 2.) : u.x; ink = texture2D(uDigits, vec2((dg + .04 + fx * .92) / 10., u.y)).r; }
      float pale = step(.5, dot(diffuse, vec3(.3, .6, .1))); ink = max(ink, pale * step(.9, rr)); vec3 dc = mix(vec3(.86, .85, .8), vec3(.012, .016, .03), ink); diffuseColor.rgb = mix(diffuseColor.rgb, dc, (1. - smoothstep(1. - aa, 1. + aa, rr)) * mix(.55, 1., scuff)); } }
  float n = vnoise(vObj * 3.1) * .6 + vnoise(vObj * 11.) * .3 + vnoise(vObj * 47.) * .1;
  diffuseColor.rgb *= .955 + .09 * n;
  float dust = (1. - smoothstep(.16, .62, vObj.y)) * (.35 + .65 * n) * .16;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.21, .165, .115), dust); }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
roughnessFactor = clamp(roughnessFactor + (vnoise(vObj * 23.) - .5) * .06, .05, 1.);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
if (uFlake > 0.) { // flakes stay about a pixel and a half wide until they are 5 mm, then fade
  float px = length(fwidth(vObj)) * 1.3 + 1e-6, l = max(log2(px / .0011), 0.), f = fract(l), c = .0011 * exp2(floor(l));
  vec3 a = vhash3(floor(vObj / c)) - .5, b = vhash3(floor(vObj / (c * 2.)) + 7.) - .5;
  normal = normalize(normal + mix(a, b, f) * uFlake * (1. - smoothstep(2.2, 4., l))); }`,
      );
  };
  m.customProgramCacheKey = () => 'ls-paint';
  return m;
}
// Paint for the downloaded cars. Their texture says which bits are paint (red channel of `surface`).
function skinMaterial(stripe, door, base, surface) {
  const m = paintMaterial(stripe, door),
    before = m.onBeforeCompile;
  m.vertexColors = false;
  m.onBeforeCompile = (sh, r) => {
    before(sh, r);
    sh.uniforms.uBase = { value: base };
    sh.uniforms.uSurface = { value: surface };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vSkin;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSkin = uv;');
    sh.fragmentShader = sh.fragmentShader
      .replaceAll('vColor.rgb', 'vec3(1.)')
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec2 vSkin; uniform sampler2D uBase, uSurface;',
      )
      .replace(
        'float n = vnoise(vObj * 3.1)',
        `vec3 sk = texture2D(uBase, vSkin).rgb; diffuseColor.rgb = mix(sk * (1. - isPaint), diffuseColor.rgb * sk.r, isPaint);
  float n = vnoise(vObj * 3.1)`,
      )
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\nvec3 sf = texture2D(uSurface, vSkin).rgb; float isPaint = smoothstep(.04, .4, sf.r);',
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = mix(clamp(sf.g, .05, 1.), roughnessFactor, isPaint);',
      )
      .replace(
        '#include <metalnessmap_fragment>',
        '#include <metalnessmap_fragment>\nmetalnessFactor = mix(sf.b, metalnessFactor, isPaint);',
      )
      .replace('* uFlake *', '* uFlake * isPaint *')
      .replace(
        '#include <lights_physical_fragment>',
        '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= isPaint;\n#endif',
      );
  };
  m.customProgramCacheKey = () => 'ls-skin';
  return m;
}
function solidMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 });
  m.onBeforeCompile = sh => {
    vary(sh, ' vSurf = surf;', 'attribute vec2 surf; varying vec2 vSurf;\n');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vObj; varying vec3 vObjN; varying vec2 vSurf;${NOISE}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
float vn = vnoise(vObj * 9.) * .5 + vnoise(vObj * 41.) * .3 + vnoise(vObj * 230.) * .2;
diffuseColor.rgb *= .84 + .32 * vn;`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        'float roughnessFactor = clamp(vSurf.x * (.9 + .2 * vn), .04, 1.);',
      )
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;');
  };
  m.customProgramCacheKey = () => 'ls-solid';
  return m;
}
function lampMaterial() {
  // white faces answer to uHead, red faces to uTail
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.18, metalness: 0 }),
    u = (m.userData.u = { uHead: { value: 0 }, uTail: { value: 0 } });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    vary(sh);
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uHead; uniform float uTail; varying vec3 vObj; varying vec3 vObjN;',
      )
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= .45;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
{ // tail lamps are rows of hot LEDs in deep red, so they stay red up close and still bloom; far away they even out
  vec2 q = vObj.xy / .019; float led = 1. - smoothstep(.16, .4, length(fract(q) - .5)), far = smoothstep(.25, .7, max(fwidth(q.x), fwidth(q.y)));
  totalEmissiveRadiance += vColor.rgb * (vColor.g < .3 ? uTail * mix(mix(.2, 1.25, led), 1., far) : uHead); }`,
      );
  };
  m.customProgramCacheKey = () => 'ls-lamp';
  return m;
}
const glassMaterial = () =>
  new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    transparent: true,
    roughness: 0.04,
    metalness: 0,
    specularIntensity: 1,
    ior: 1.6,
    depthWrite: false,
  });

// tubes under the sills and a soft pool of light on the road
function neonGeo(k, id, lod) {
  const key = 'neon' + id + lod;
  let e = WHEELS.get(key);
  if (e) return e;
  const { x, z0, z1, y } = k.neon,
    g = [];
  const t = (len, px, pz, ry) => {
    const q = new THREE.CylinderGeometry(0.012, 0.012, len, 6);
    q.rotateX(Math.PI / 2);
    q.rotateY(ry);
    q.translate(px, y, pz);
    g.push(q);
  };
  t(z1 - z0, x, (z0 + z1) / 2, 0);
  t(z1 - z0, -x, (z0 + z1) / 2, 0);
  const pos = [],
    nor = [],
    idx = [];
  let o = 0;
  for (const q of g) {
    pos.push(...q.attributes.position.array);
    nor.push(...q.attributes.normal.array);
    idx.push(...Array.from(q.index.array, i => i + o));
    o += q.attributes.position.count;
  }
  const tube = new THREE.BufferGeometry();
  tube.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  tube.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  tube.setIndex(idx);
  const L = k.dims.len / 2,
    m = 0.75,
    W = x + m,
    H = L + m,
    pool = new THREE.PlaneGeometry(W * 2, H * 2, 18, 26);
  pool.rotateX(-Math.PI / 2);
  pool.translate(0, 0, k.dims.cz || 0);
  const p = pool.attributes.position,
    c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const dx = Math.max(0, Math.abs(p.getX(i)) - x * 0.8),
      dz = Math.max(0, Math.abs(p.getZ(i) - (k.dims.cz || 0)) - L * 0.8),
      d = Math.hypot(dx, dz),
      f = Math.pow(clamp(1 - d / (m + 0.1)), 2.2);
    c.fill(f, i * 3, i * 3 + 3);
  }
  pool.setAttribute('color', new THREE.BufferAttribute(c, 3));
  WHEELS.set(key, (e = { tube, pool }));
  return e;
}

export function buildVehicle(id, look = {}, { lod = 0, wheelsOnly = false } = {}) {
  const { k, g, base, surface } = kitFor(id, lod);
  const paint = base ? skinMaterial(k.stripe, DOOR[id], base, surface) : paintMaterial(k.stripe, DOOR[id]),
    solid = solidMaterial(),
    lamp = lampMaterial(),
    rimMat = solidMaterial(),
    glass = lod < 2 ? glassMaterial() : null;
  const neonMat = new THREE.MeshStandardMaterial({ color: 0x000000 }),
    poolMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  const mats = [paint, solid, lamp, rimMat, neonMat, poolMat];
  if (glass) mats.push(glass);
  const root = new THREE.Group(),
    body = new THREE.Group();
  root.name = id;
  root.add(body);
  const mesh = (geo, mat, parent, cast = true) => {
    if (!geo) return null;
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = cast;
    parent.add(m);
    return m;
  };
  if (!wheelsOnly) {
    mesh(g.paint || g.skin, paint, body);
    mesh(g.trim, solid, body);
    mesh(g.solid, solid, body);
    mesh(g.lamp, lamp, body, false);
    const q = mesh(g.glass, glass || solid, body, false);
    if (q) q.renderOrder = 2;
  }

  const wheels = k.wheels.map(w => {
    const pivot = new THREE.Group(),
      spin = new THREE.Group(),
      side = w.x < 0 ? Math.PI : 0;
    // a bike leans as one piece, so its wheels hang from the body and steer about the headstock
    pivot.position.set(w.x, w.r, w.z - (w.trail || 0));
    spin.position.z = w.trail || 0;
    pivot.add(spin);
    (k.lean ? body : root).add(pivot);
    const tyre = mesh(wheelGeo(id, lod, k, w, 'five').tyre, solid, spin),
      face = new THREE.Mesh(undefined, lod === 2 ? solid : rimMat),
      still = new THREE.Mesh(undefined, solid);
    face.castShadow = still.castShadow = false;
    face.receiveShadow = true;
    spin.add(face);
    still.position.z = w.trail || 0;
    pivot.add(still);
    tyre.rotation.y = face.rotation.y = side;
    if (side) still.scale.x = -1;
    if (w.front && k.lean && !wheelsOnly) mesh(g.steer, solid, pivot);
    return { pivot, spin, front: !!w.front, radius: w.r, x: w.x, z: w.z, w, tyre, face, still };
  });

  let neon = null,
    rim = null,
    brake = false,
    lights = false;
  const lamps = () => {
    lamp.userData.u.uHead.value = lights ? 9 : 0.06;
    lamp.userData.u.uTail.value = brake ? 4.9 : lights ? 1.6 : 0.03;
  };
  const model = {
    root,
    body,
    wheels,
    dims: { len: k.dims.len, wid: k.dims.wid, hei: k.dims.hei },
    exhausts: k.exhausts.map(p => new THREE.Vector3(...p)),
    heads: k.heads.map(p => new THREE.Vector3(...p)),
    tails: k.tails.map(p => new THREE.Vector3(...p)),
    setBrake(v) {
      if (brake !== !!v) {
        brake = !!v;
        lamps();
      }
    },
    setLights(v) {
      if (lights !== !!v) {
        lights = !!v;
        lamps();
      }
    },
    setLook(l = {}) {
      const f = l.finish || 'gloss',
        u = paint.userData.u;
      paint.color.set(l.color || '#c8102e');
      u.uStripeCol.value.set(l.stripeColor || '#ffffff');
      u.uStripe.value = STRIPES[l.stripe] || 0;
      u.uNumber.value = l.number ?? -1;
      paint.metalness = f === 'metallic' ? 0.6 : 0;
      paint.roughness = f === 'matte' ? 0.75 : f === 'metallic' ? 0.36 : 0.45;
      paint.clearcoat = f === 'matte' ? 0 : 1;
      paint.clearcoatRoughness = 0.03;
      u.uFlake.value = f === 'metallic' && lod < 2 ? 0.27 : 0;
      rimMat.color.set(l.rimColor || '#c9ccd1');
      const r = l.rim || 'five';
      if (r !== rim) {
        rim = r;
        for (const w of wheels) {
          const q = wheelGeo(id, lod, k, w.w, r);
          w.tyre.geometry = q.tyre;
          w.face.geometry = q.face;
          w.still.visible = !!q.still;
          if (q.still) w.still.geometry = q.still;
        }
      }
      const on = !!l.neon && !wheelsOnly && !!k.neon;
      if (on && !neon) {
        const n = neonGeo(k, id, lod);
        neon = [mesh(n.tube, neonMat, body, false), mesh(n.pool, poolMat, root, false)];
        neon[1].position.y = 0.025;
        neon[1].renderOrder = 1;
      }
      if (neon) neon[0].visible = neon[1].visible = on;
      if (on) {
        neonMat.emissive.set(l.neonColor || '#19d3ff');
        neonMat.emissiveIntensity = 5;
        poolMat.color.set(l.neonColor || '#19d3ff').multiplyScalar(0.55);
      }
    },
    dispose() {
      for (const m of mats) m.dispose();
      root.removeFromParent();
    }, // geometry stays cached for the next car
  };
  lamps();
  model.setLook(look);
  return model;
}
