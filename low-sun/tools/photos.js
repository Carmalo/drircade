// Runs in a headless browser (see photos.py): shoots the pictures the menus use.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Pipeline } from '../src/gfx/pipeline.js';
import { resolve } from '../src/gfx/quality.js';
import { patchTree } from '../src/gfx/materials.js';
import { U } from '../src/gfx/shared.js';
import { World } from '../src/world/build.js';
import { Track } from '../src/world/track.js';
import { MAPS } from '../src/maps/index.js';
import { VEHICLES } from '../src/vehicles/stats.js';
import { REAL, loadVehicles } from '../src/vehicles/real.js';
import { buildVehicle } from '../src/vehicles/build.js';
import { defaultLook, Store } from '../src/progress/store.js';
import { injectFonts } from '../src/ui/fonts.js';

// at: where along the road (0..1). cam and look are [metres along, metres to the left, height].
// cars: [vehicle, metres along, metres to the left, paint, turn]
const RED = { color: '#b8301f', number: 27 };
const CREAM = { color: '#ece6d6', stripe: 'offset', stripeColor: '#1b4c9c', number: 8 };
const GREEN = { color: '#2f6f73', finish: 'metallic', number: 64 };
const YELLOW = { color: '#e0a11b', number: 7 };
const BLUE = { color: '#1b4c9c', stripe: 'twin', stripeColor: '#f3f3ec', number: 46 };
const ROADS = {
  coast: {
    at: 0.14,
    cam: [10, -5.6, 1],
    look: [-2, 1.6, 1.75],
    fov: 38,
    cars: [
      ['hatch', 2.6, -0.6, YELLOW, 0.22],
      ['muscle', -5.5, 2.6, RED],
      ['rally', -13, -0.6, BLUE],
    ],
  },
  desert: {
    at: 0.24,
    cam: [10, -5.6, 0.9],
    look: [-2, 1.4, 2.1],
    fov: 38,
    cars: [
      ['muscle', 2.4, 0.2, RED, 0.2],
      ['pickup', -9, -1.4, CREAM],
    ],
  },
  forest: {
    at: 0.08,
    cam: [10, 5.6, 1],
    look: [-2, -1.2, 1.9],
    fov: 38,
    cars: [
      ['rally', 2.6, 1, CREAM, -0.3],
      ['pickup', -10, -0.6, GREEN],
    ],
  },
  city: {
    at: 0.5,
    cam: [11, 6, 1.1],
    look: [-2, -1.8, 2.3],
    fov: 40,
    cars: [
      ['super', 2.6, 1, RED, -0.12],
      ['van', -8, -1.5, CREAM],
    ],
  },
  docks: {
    at: 0.24,
    cam: [11, -6, 1.1],
    look: [-2, 1.6, 2.1],
    fov: 40,
    cars: [
      ['hatch', 3, 0.4, GREEN, 0.18],
      ['semi', -10, -1.2, BLUE],
    ],
  },
  snow: {
    at: 0.5,
    cam: [10, 5.6, 1],
    look: [-2, -1.2, 2.2],
    fov: 40,
    cars: [
      ['rally', 2.6, 1, RED, -0.35],
      ['hatch', -9, -1.4, GREEN],
    ],
  },
};

let pipe,
  map,
  scene,
  world,
  track,
  extra = [];
const sun = new THREE.DirectionalLight();

window.road = (id, change = {}) => {
  const o = { ...ROADS[id], ...change },
    q = resolve('ultra');
  pipe ??= new Pipeline(document.getElementById('stage'));
  if (map !== id) {
    map = id;
    world?.dispose();
    scene = new THREE.Scene();
    track = new Track(MAPS[id]);
    pipe.setQuality(q, scene);
    world = new World(track, q);
    scene.add(world.root, pipe.sky.mesh, sun, sun.target);
    const L = MAPS[id].light;
    scene.environment = pipe.sky.set(L);
    scene.environmentIntensity = L.envI;
    sun.color.setRGB(...L.sun);
    sun.position.copy(U.uSun.value).multiplyScalar(100);
    U.uFogD.value.set(...L.fog);
    U.uFogCol.value.setRGB(...L.fogCol);
    pipe.exposure = L.exposure;
    extra = [];
  }
  for (const m of extra) {
    scene.remove(m.root);
    m.dispose();
  }
  const main = track.main,
    s0 = o.at * main.len,
    spot = (ds, lat) => main.point(s0 + ds, lat);
  extra = o.cars.map(([vehicle, ds, lat, look, turn = 0]) => {
    const m = buildVehicle(vehicle, { ...defaultLook(), ...look }, { lod: 0 }),
      p = spot(ds, lat);
    patchTree(m.root);
    m.root.traverse(x => {
      if (!x.isMesh) return;
      if (!x.material.transparent) x.layers.enable(1);
      x.layers.enable(2);
    });
    m.root.position.set(p.x, p.y, p.z);
    m.root.rotation.y = Math.atan2(p.tx, p.tz) + turn;
    for (const w of m.wheels) if (w.front) w.pivot.rotation.y = -turn * 1.4;
    m.setLights?.(!!MAPS[id].light.headlights);
    scene.add(m.root);
    return m;
  });
  const cam = new THREE.PerspectiveCamera(o.fov, 16 / 9, 0.3, 6000),
    a = spot(o.cam[0], o.cam[1]),
    b = spot(o.look[0], o.look[1]);
  cam.position.set(a.x, a.y + o.cam[2], a.z);
  cam.lookAt(b.x, b.y + o.look[2], b.z);
  pipe.resize();
  cam.aspect = pipe.aspect;
  cam.updateProjectionMatrix();
  world.lod(cam.position);
  U.uTime.value = 3;
  pipe.shadows.force = true;
  for (let i = 0; i < 2; i++) pipe.render(scene, cam, { movers: [], dt: 1 / 60, blur: 0, reflectY: b.y });
  pipe.aa.render(pipe.r, pipe.ldr.texture, pipe.w, pipe.h, 1);
  return pipe.r.domElement.toDataURL('image/png');
};

let studio;
window.car = (id, w, h) => {
  if (!studio) {
    const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }),
      s = new THREE.Scene(),
      l = new THREE.DirectionalLight('#ffd9a8', 3.4);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    s.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.03).texture;
    s.environmentIntensity = 0.75;
    l.position.set(6, 5, 3);
    s.add(l);
    studio = { r, s, store: new Store() };
  }
  const { r, s, store } = studio,
    m = buildVehicle(id, { ...store.look(id), number: NUMBERS[id] }, { lod: 0 }),
    d = m.dims,
    hw = Math.max(d.len * 0.53, (d.hei * 0.56 * w) / h),
    hh = (hw * h) / w,
    y = hh - hw * 0.045,
    c = new THREE.OrthographicCamera(-hw, hw, hh, -hh, 0.1, 60);
  s.add(m.root);
  r.setSize(w, h, false);
  c.position.set(20, y + 0.9, 0);
  c.lookAt(0, y, 0);
  r.render(s, c);
  const url = r.domElement.toDataURL('image/png');
  s.remove(m.root);
  m.dispose();
  return url;
};
const NUMBERS = {
  hatch: 7,
  rally: 27,
  muscle: 44,
  pickup: 11,
  bike: -1,
  van: 28,
  super: 94,
  semi: 18,
  roadster: 3,
  tuner: 86,
  brake: 52,
  coupe: 21,
  gt: 12,
  concept: 99,
};
window.ids = { roads: Object.keys(ROADS), cars: VEHICLES.map(v => v.id) };
injectFonts();
document.fonts
  .load("800 40px 'LS Wide'")
  .then(() => loadVehicles(REAL))
  .then(() => setTimeout(() => (window.ready = true), 400));
