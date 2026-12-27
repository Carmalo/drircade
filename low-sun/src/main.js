// Low Sun: starts everything, owns the frame loop, and hands the menus the `app` object described in docs/CONTRACT.md.
import * as THREE from 'three';
import { Pipeline } from './gfx/pipeline.js';
import { U } from './gfx/shared.js';
import { sunDir } from './gfx/sky.js';
import { resolve, Governor, LEVELS } from './gfx/quality.js';
import { Particles, Skids } from './gfx/particles.js';
import { MQ } from './gfx/materials.js';
import { Track, Path } from './world/track.js';
import { World } from './world/build.js';
import { MAPS } from './maps/index.js';
import { isReady, loadVehicles } from './vehicles/real.js';
import { mapInfo } from './maps/meta.js';
import { Store } from './progress/store.js';
import { mission, goalMet, goalText, bossLook } from './progress/missions.js';
import { Session, payout, points } from './game/session.js';
import { Hazards } from './game/hazards.js';
import { CarView } from './game/carview.js';
import { ChaseCam, VIEWS } from './game/camera.js';
import { Studio } from './game/studio.js';
import { Input } from './input/input.js';
import { lockPage } from './input/touch.js';
import { Audio } from './audio/audio.js';
import { createUI } from './ui/index.js';
import { clamp, lerp } from './world/noise.js';

const params = new URLSearchParams(location.search),
  store = new Store(),
  S = () => store.settings;
lockPage();
const detected =
  (matchMedia('(pointer: coarse)').matches &&
    !matchMedia('(any-hover: hover) and (any-pointer: fine)').matches) ||
  /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    ? 'mobile'
    : 'computer';
const mode = () => S().mode || detected,
  mobile = () => mode() === 'mobile';
let pipe;
try {
  pipe = new Pipeline(document.getElementById('stage'));
} catch (e) {
  document.getElementById('ui').innerHTML =
    '<p style="position:fixed;inset:0;display:grid;place-items:center;padding:24px;text-align:center;background:#171a19;color:#efe6d2;font:18px system-ui">Low Sun needs WebGL 2. Update your browser, or turn on hardware acceleration, then reload.</p>';
  throw e;
}
const audio = new Audio(S().vol),
  gov = new Governor(),
  chase = new ChaseCam(),
  studio = new Studio(pipe, pipe.sky),
  sun = new THREE.DirectionalLight();
let state = 'menu',
  back = 'showroom',
  race = null,
  level = 'high',
  q = null,
  ui,
  last = 0,
  menuUp = true,
  countShown = null,
  photo = null,
  resumeT = 0,
  frameSkip = 0,
  hidden = false;

// ---------- graphics level
function applyQuality(l = level) {
  level = l;
  const g = S().gfx[mode()];
  q = resolve(level, g.effects, S().battery && mobile());
  pipe.setQuality(q, race?.scene, studio.scene);
  if (race) race.world.q = q;
  if (studio.active && studio.last && isReady(studio.last.vehicle)) studio.set(studio.last, q.lod);
}
function chooseLevel() {
  const g = S().gfx[mode()];
  gov.reset();
  pipe.res = 1;
  applyQuality(g.auto ? (LEVELS.includes(g.found) ? g.found : mobile() ? 'medium' : 'high') : g.level);
}
function govern(dt) {
  const g = S().gfx[mode()],
    cap = S().battery && mobile() ? 30 : 60,
    i = LEVELS.indexOf(level),
    top = mobile() ? 2 : 3;
  if (state !== 'race' || resumeT > 0) return;
  const goal = mobile() && gov.fps < 42 && cap === 60 ? 32 : cap;
  const r = gov.tick(dt, goal, g.auto && i < top, g.auto && i > 0);
  if (r === 'res') {
    pipe.res = gov.res;
    pipe.resize();
  } else if (r === 'down' || r === 'up') {
    g.found = LEVELS[i + (r === 'up' ? 1 : -1)];
    pipe.res = gov.res;
    store.save();
    applyQuality(g.found);
  }
}

// ---------- building a race
const routes = {};
const tracks = {};
const track = id => (tracks[id] ||= new Track(MAPS[id]));
const tick = () => new Promise(r => setTimeout(r, 30));
function lightMap(L) {
  const s = race.scene;
  s.environment = pipe.sky.set(L);
  s.environmentIntensity = L.envI;
  sun.color.setRGB(...L.sun);
  sun.position.copy(U.uSun.value).multiplyScalar(100);
  U.uFogD.value.set(...L.fog);
  U.uFogCol.value.setRGB(...L.fogCol);
  pipe.exposure = L.exposure;
  pipe.shadows.force = true;
}
async function load(cfg) {
  const name = `Loading ${mapInfo(cfg.map).name}`;
  const old = race;
  ui.loading(name, 0.1);
  await tick();
  studio.leave();
  back = 'none';
  const map = MAPS[cfg.map],
    T = track(cfg.map);
  let world = old?.world;
  const same = old && old.cfg.map === cfg.map && old.lv === level;
  if (old) {
    old.views.forEach(v => {
      old.scene.remove(v.root);
      v.dispose();
    });
    old.scene.remove(old.fx.root, old.skids.me, old.hz.root);
    old.skids.g.dispose();
    old.skids.me.material.dispose();
    old.fx.dispose();
    old.hz.dispose();
    if (old.head) {
      old.scene.remove(old.head, old.head.target);
      old.head.dispose();
    }
  }
  let scene = old?.scene;
  if (!same) {
    world?.dispose();
    scene = new THREE.Scene();
    ui.loading(name, 0.35);
    await tick();
    world = new World(T, q);
    scene.add(world.root, sun, sun.target);
  }
  scene.add(pipe.sky.mesh);
  ui.loading(name, 0.7);
  await tick();
  const fx = new Particles(q.particles),
    skids = new Skids(Math.round(900 * Math.min(1, q.particles))),
    hz = new Hazards(T, world, q),
    v = cfg.vehicle;
  scene.add(fx.root, skids.me, hz.root);
  const s = new Session(cfg, {
    track: T,
    ups: store.owns(v) ? store.upgrades(v) : {},
    hazards: hz,
    ghost: cfg.mode === 'timetrial' ? store.ghost(cfg.map) : null,
    input: input.state,
    assist: () => mobile() && S().touch.assist,
    level: store.data.level,
    seed: cfg.seed,
  });
  s.fx = fx;
  await loadVehicles([...s.cars, ...(s.traffic?.list || [])].map(c => c.def.id));
  race = { cfg, scene, world, lv: level, s, fx, skids, hz, views: [], light: map.light, map };
  lightMap(map.light);
  world.useLamps();
  const lods = q.level === 'ultra' ? [0, 1] : [1, 2];
  for (const c of s.cars) {
    const look = c.you ? store.look(v) : aiLook(c, s);
    c.number = look.number;
    c.paint = look.color;
    const V = new CarView(c, look, {
      lods: c.you ? [q.lod] : lods,
      you: c.you,
    });
    if (map.light.headlights) V.lights(true);
    scene.add(V.root);
    race.views.push(V);
    if (c.you) race.you = V;
  }
  for (const c of s.traffic?.list || []) {
    const V = new CarView(c, { ...aiLook(c, s), number: -1, ...c.look }, { lods: [1, 2] });
    if (map.light.headlights) V.lights(true);
    scene.add(V.root);
    race.views.push(V);
  }
  race.addGhost = () => {
    const gc = {
      def: s.you.def,
      dims: s.you.dims,
      prev: {},
      in: {},
      speed: 0,
      steer: 0,
      slip: 0,
      lean: 0,
      dive: 0,
      wheelRot: 0,
      pitch: 0,
      roll: 0,
      drift: 0,
    };
    race.ghost = new CarView(gc, store.look(v), { lods: [1], ghost: true });
    race.ghost.root.visible = false;
    scene.add(race.ghost.root);
    race.views.push(race.ghost);
  };
  if (s.ghost?.d) race.addGhost();
  if (map.light.headlights) {
    const h = (race.head = new THREE.SpotLight('#ffe6c0', 420, 85, 0.52, 0.75, 1.55));
    h.castShadow = false;
    scene.add(h, h.target);
  }
  race.views.filter(v => v !== race.ghost).forEach(v => v.update(1, 0, null));
  chase.snap(race.you.pose);
  chase.update(1, race.you.pose, s.you, pipe.aspect, 0, mobile());
  audio.engine(v);
  audio.music('race', map.seed);
  ui.loading(name, 0.9);
  await tick();
  world.lod(chase.cam.position);
  try {
    await pipe.r.compileAsync(scene, chase.cam);
  } catch {}
  pipe.render(scene, chase.cam, { dt: 1 / 60, blur: 0, reflectY: s.you.y });
  ui.loading(null, 1);
}
// Rival paint jobs. Bosses have their own (see missions.js).
const PAINT = [
  ['#2f6f73', 'none'],
  ['#d8cfb8', 'side', '#1b4c9c'],
  ['#8a2f22', 'none'],
  ['#1b4c9c', 'offset', '#f3f3ec'],
  ['#5c7244', 'none'],
  ['#e0a11b', 'twin', '#20242b'],
  ['#f0efe8', 'offset', '#c2402a'],
  ['#3b4048', 'none'],
];
const NUMBERS = [3, 11, 27, 46, 8, 64, 19, 5];
const RIM = ['five', 'steel', 'mesh', 'dish', 'five', 'turbine', 'mesh', 'steel'];
const aiLook = (c, s) => {
  if (c.boss) return { rim: 'dish', rimColor: '#d5d8d6', ...bossLook(s.m.chapter) };
  const i = Math.max(0, s.cars.indexOf(c)) % 8,
    [color, stripe, stripeColor] = PAINT[i];
  return {
    color,
    stripe,
    stripeColor,
    finish: i === 7 ? 'matte' : i === 0 || i === 4 ? 'metallic' : 'gloss',
    rim: RIM[i],
    rimColor: i % 3 ? '#b9bcbc' : '#33373a',
    number: NUMBERS[i],
  };
};

async function begin(cfg) {
  if (state === 'loading') return;
  state = 'loading';
  menuUp = true;
  audio.start();
  if (mobile()) input.touch.wake(noTilt);
  resumeT = 0;
  photo = pipe.photo = null;
  try {
    await load(cfg);
  } catch (e) {
    console.error(e);
    ui.loading(null, 1);
    state = 'menu';
    app.quit();
    return;
  }
  state = 'race';
  countShown = null;
  menuUp = false;
  gov.reset();
  gov.res = pipe.res;
  ui.show('hud');
  ui.track(app.route(cfg.map));
  input.showTouch(mobile());
  acc = 0;
  if (document.hidden) app.pause();
}

// ---------- the app object for the UI
const orientationOK = () => !mobile() || innerWidth >= innerHeight;
const noTilt = () => ui.toast('No tilt on this device, using buttons', 'info');
const app = {
  store,
  detected,
  get input() {
    return input;
  },
  setMode(m) {
    const was = S().mode;
    S().mode = m;
    store.save();
    ui.setMode(m);
    if (was !== m) chooseLevel();
    input.showTouch(state === 'race' && m === 'mobile');
    checkRotate();
  },
  applySettings() {
    audio.volumes(S().vol);
    const g = S().gfx[mode()],
      k = JSON.stringify([g.auto, g.level, g.effects, S().battery, mode()]);
    if (k !== app._k) {
      const wasAuto = app._k && JSON.parse(app._k)[0];
      app._k = k;
      if (app._k0 && g.auto && !wasAuto) delete g.found;
      app._k0 = true;
      chooseLevel();
    }
    if (input.touchOn) input.touch.build();
  },
  startRace(cfg) {
    return begin({ laps: 3, diff: 0, ...cfg });
  },
  startMission(id, vehicle) {
    const m = mission(id);
    return begin({
      mode: m.mode,
      map: m.map,
      vehicle: m.vehicle || vehicle || store.data.vehicle,
      laps: m.laps,
      diff: m.diff,
      missionId: id,
    });
  },
  pause() {
    if (state !== 'race') return;
    state = 'pause';
    menuUp = true;
    input.showTouch(false);
    audio.stopEngine(true);
    audio.ctx && clearLoops();
    ui.show('pause');
  },
  resume() {
    if (state !== 'pause') return;
    ui.show('hud');
    menuUp = false;
    input.showTouch(mobile());
    audio.start();
    if (mobile()) input.touch.wake(noTilt);
    audio.engine(race.cfg.vehicle);
    state = 'race';
    resumeT = race.s.phase === 'grid' ? 0 : 3;
    countShown = null;
    gov.cool = 2;
  },
  restart() {
    return begin({ ...race.cfg });
  },
  quit() {
    state = 'menu';
    menuUp = true;
    photo = pipe.photo = null;
    input.showTouch(false);
    audio.engine(null);
    audio.stopEngine();
    audio.music('menu', 3);
    ui.show('home');
  },
  exitToHub() {
    location.href = '../#/';
  },
  backdrop(name, o = {}) {
    back = name;
    if (name === 'showroom') {
      const v = o.vehicle || store.data.vehicle;
      studio.last = { ...o, vehicle: v, look: o.look || store.look(v) };
      if (!studio.active) studio.enter();
      if (isReady(v)) studio.set(studio.last, q.lod);
      else
        loadVehicles([v]).then(
          () => studio.active && studio.last.vehicle === v && studio.set(studio.last, q.lod),
        );
    } else if (studio.active) studio.leave();
  },
  route(id) {
    return (routes[id] ||= (() => {
      const T = track(id),
        m = T.main,
        c = T.cut,
        pts = [],
        cut = [];
      for (let i = 0; i < m.n; i += 4) pts.push([Math.round(m.x[i]), Math.round(m.z[i])]);
      if (c) for (let i = 0; i < c.n; i += 3) cut.push([Math.round(c.x[i]), Math.round(c.z[i])]);
      return { pts, cut, start: [m.x[0], m.z[0]], km: Math.round(m.len / 100) / 10 };
    })());
  },
  photo: {
    enter() {
      const s = race.s,
        c = chase.cam;
      photo = pipe.photo = {
        sunHeight: Math.round(race.light.elev),
        sunDir: (Math.round(race.light.az) + 360) % 360,
        focus: 7,
        blur: 0,
        fov: Math.round(c.fov),
        roll: 0,
        exposure: 1,
        yaw: s.you.h + 2.5,
        pitch: 0.16,
        dist: 7.5,
        x: s.you.x,
        y: s.you.y + s.you.dims.hei * 0.5,
        z: s.you.z,
      };
      state = 'photo';
      menuUp = true;
      ui.show('photo');
    },
    exit() {
      photo = pipe.photo = null;
      lightMap(race.light);
      state = 'pause';
      ui.show('pause');
    },
    get: () => ({ ...photo }),
    set(o) {
      const re =
        ('sunHeight' in o && o.sunHeight !== photo.sunHeight) || ('sunDir' in o && o.sunDir !== photo.sunDir);
      Object.assign(photo, o);
      if (re) {
        const L = race.light,
          k = clamp(photo.sunHeight / 14, 0.15, 4),
          w = clamp((photo.sunHeight - 6) / 30, 0, 1);
        lightMap(
          L.night
            ? { ...L, elev: photo.sunHeight, az: photo.sunDir }
            : {
                ...L,
                elev: photo.sunHeight,
                az: photo.sunDir,
                sun: [
                  L.sun[0] * lerp(1, 0.82, w),
                  L.sun[1] * lerp(k < 1 ? 0.55 + 0.45 * k : 1, 1.28, w),
                  L.sun[2] * lerp(k < 1 ? 0.3 + 0.7 * k : 1, 2.1, w),
                ],
                horizon: L.horizon.map((v, i) => v * lerp(1, [0.62, 0.95, 1.55][i], w)),
                zenith: L.zenith.map((v, i) => v * lerp(1, [0.9, 1.2, 1.35][i], w)),
                exposure: L.exposure * lerp(1, 0.62, w),
              },
        );
      }
    },
    save() {
      photoFrame(0, true);
      const url = pipe.r.domElement.toDataURL('image/png'),
        a = document.createElement('a');
      a.href = url;
      a.download = `low-sun-${race.cfg.map}.png`;
      a.click();
      audio.sfx('shutter');
      if (!store.data.stats.photos) store.award({ stats: { photos: 1 } });
      else {
        store.bump('photos');
        store.save();
      }
      pipe.res = gov.res;
      pipe.resize();
    },
  },
  fullscreen() {
    const d = document,
      e = d.documentElement;
    d.fullscreenElement || d.webkitFullscreenElement
      ? (d.exitFullscreen || d.webkitExitFullscreen).call(d)
      : (e.requestFullscreen || e.webkitRequestFullscreen)
          ?.call(e)
          ?.then?.(() => mobile() && screen.orientation?.lock?.('landscape').catch(() => {}));
  },
  fps: () => Math.round(gov.fps),
  gfxLevel: () => level,
  calibrateTilt() {
    input.touch.calibrate();
  },
  requestTilt: () => input.touch.request(),
  sfx: n => audio.sfx(n),
  editTouch() {
    input.touch.edit(true, () => input.showTouch(state === 'race' && mobile()));
  },
};
function clearLoops() {
  for (const k in audio.loops) audio.loops[k].g.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.05);
}

const input = new Input({
  settings: S,
  save: () => store.save(),
  menu: () => menuUp,
  nav: d => ui.nav(d),
  press(a) {
    audio.start();
    if (state !== 'race') return;
    if (a === 'pause') app.pause();
    else if (a === 'camera') {
      chase.view = (chase.view + 1) % VIEWS.length;
      store.data.view = chase.view;
    } else if (a === 'reset' && race.s.phase === 'go' && !race.s.over && !(race.resetT > 0)) {
      const c = race.s.you;
      race.resetT = 2;
      c.place(c.s, 0, 0);
      c.ghost = 1.6;
      chase.snap(c);
      race.s.driftPts = 0;
    }
  },
});
ui = createUI(app);
chase.view = store.data.view || 0;

// ---------- race visuals driven by physics events
const COL = {
  dirt: [0.34, 0.24, 0.15],
  grass: [0.3, 0.25, 0.14],
  sand: [0.62, 0.44, 0.27],
  gravel: [0.42, 0.35, 0.26],
  snow: [0.86, 0.9, 0.96],
};
function effects(dt) {
  const { s, fx, skids, map } = race,
    R = Math.random;
  for (const c of s.bodies) {
    if (c.out && !(c.fade > 0)) {
      if (c.fxq) c.fxq.length = 0;
      continue;
    }
    const near = Math.hypot(c.x - chase.cam.position.x, c.z - chase.cam.position.z);
    if (near > 130) {
      if (c.fxq) c.fxq.length = 0;
      continue;
    }
    const fxv = Math.sin(c.h),
      fz = Math.cos(c.h),
      lx = fz,
      lz = -fxv,
      g = c.gnd,
      slide = Math.abs(c.vl),
      sm = c.air ? 0 : clamp((slide - 2) / 7, 0, 1) * clamp(c.speed / 14, 0, 1),
      burn = c.in.gas > 0.8 && c.speed < 9 && c.speed > 0.5 && s.phase === 'go' ? 0.5 : 0,
      w = c.dims.wid * 0.42,
      bz = -c.dims.len * 0.32,
      d = c.dims;
    const you = c === s.you;
    const soft = COL[g.type],
      wet = g.wet > 0.45 && !(g.cover > 0.5);
    for (const sd of [-1, 1]) {
      const x = c.x + fxv * bz + lx * w * sd,
        z = c.z + fz * bz + lz * w * sd,
        y = c.y + 0.03;
      if (you || near < 60)
        skids.mark(
          c.name + (c.S || '') + sd,
          x,
          y + 0.012 + c.roll * w * sd,
          z,
          fz,
          -fxv,
          0.11,
          c.air ? 0 : soft ? (c.speed > 4 ? 0.32 + 0.4 * sm : 0) : wet ? 0.0 : Math.max(sm * 0.85, burn),
        );
      const n = rate => R() < rate * dt * (you ? 1 : 0.5);
      if (!c.air) {
        if (soft && c.speed > 7 && n(26 * clamp(c.speed / 40, 0.2, 1) + 34 * sm))
          fx.puff({
            x,
            y: y + 0.15,
            z,
            vx: c.vx * 0.28 + (R() - 0.5) * 2,
            vy: 0.8 + R() * 1.4,
            vz: c.vz * 0.28 + (R() - 0.5) * 2,
            size: 0.5 + R() * 0.4,
            grow: 2.2,
            life: 0.8 + R() * 0.7,
            r: soft[0],
            g: soft[1],
            b: soft[2],
            a: g.type === 'snow' ? 0.42 : 0.34 * (1 - g.wet * 0.7),
            drag: 1.4,
          });
        else if (wet && c.speed > 12 && n(30 * clamp(c.speed / 45, 0.2, 1) + 60 * g.puddle))
          fx.puff({
            x,
            y: y + 0.1,
            z,
            vx: c.vx * 0.35 + (R() - 0.5) * 2.4,
            vy: 1 + R() * 2 + g.puddle * 2.4,
            vz: c.vz * 0.35 + (R() - 0.5) * 2.4,
            size: 0.3 + R() * 0.3,
            grow: 1.7,
            life: 0.4 + R() * 0.3,
            r: 0.75,
            g: 0.8,
            b: 0.86,
            a: 0.22 + g.puddle * 0.25,
            drag: 1.2,
            gv: 5,
          });
        if (!soft && !wet && (sm > 0.12 || burn) && n(64 * Math.max(sm, burn)))
          fx.puff({
            x,
            y: y + 0.12,
            z,
            vx: c.vx * 0.16 + (R() - 0.5),
            vy: 0.5 + R() * 0.9,
            vz: c.vz * 0.16 + (R() - 0.5),
            size: 0.55 + R() * 0.3,
            grow: 2.5,
            life: 1.1 + R() * 0.8,
            r: 0.82,
            g: 0.8,
            b: 0.78,
            a: 0.34 * Math.max(sm, burn),
            drag: 1,
          });
      }
    }
    if (c.boost > 0.3 && R() < 40 * dt)
      for (const e of [1])
        fx.spark({
          x: c.x - fxv * d.len * 0.55 + (R() - 0.5) * 0.4,
          y: c.y + 0.35,
          z: c.z - fz * d.len * 0.55 + (R() - 0.5) * 0.4,
          vx: c.vx * 0.75,
          vy: 0.3,
          vz: c.vz * 0.75,
          size: 0.5,
          grow: 1.2,
          life: 0.13,
          r: 0.9,
          g: 1.4,
          b: 4.5,
          a: 0.5,
        });
    for (const e of c.fxq || []) {
      const x = e.x ?? c.x,
        z = e.z ?? c.z,
        y = c.y + 0.5;
      if (e.type === 'scrape' && e.v > 8) {
        for (let i = 0; i < (R() < 0.6 ? 2 : 1); i++) spark(x, y, z, c, 5);
        if (you) audio.scrape(e.v);
      }
      if (e.type === 'hit' || (e.type === 'bump' && e.v > 4)) {
        for (let i = 0; i < Math.min(26, e.v * 1.6); i++) spark(x, y, z, c, 9);
        if (you) {
          chase.hit(clamp(e.v / 16, 0.2, 1.2));
          audio.crash(e.v);
          input.rumble(clamp(e.v / 18, 0.2, 1));
        } else if (near < 40) audio.crash(e.v * 0.35 * (1 - near / 40));
      }
      if (you) {
        if (e.type === 'nitro') audio.sfx('nitro');
        if (e.type === 'shift') audio.sfx('shift');
        if (e.type === 'land') {
          audio.sfx('land');
          chase.hit(clamp(e.v / 26, 0.1, 0.7));
          input.rumble(0.4);
        }
        if (e.type === 'splash') audio.sfx('splash');
      }
    }
    if (c.fxq) c.fxq.length = 0;
  }
  function spark(x, y, z, c, k) {
    fx.spark({
      x,
      y,
      z,
      vx: c.vx * 0.5 + (R() - 0.5) * k,
      vy: 1 + R() * k * 0.5,
      vz: c.vz * 0.5 + (R() - 0.5) * k,
      size: 0.09 + R() * 0.07,
      life: 0.35 + R() * 0.5,
      r: 5,
      g: 2.4,
      b: 0.7,
      a: 1,
      drag: 0.6,
      floor: c.y + 0.03,
      gv: 14,
    });
  }
  // weather around the camera
  const p = chase.cam.position;
  if (map.snow)
    for (let i = 0; i < 3; i++)
      if (R() < 50 * dt)
        fx.puff({
          x: p.x + s.you.vx * 0.5 + (R() - 0.5) * 34,
          y: p.y + 2 + R() * 7,
          z: p.z + s.you.vz * 0.5 + (R() - 0.5) * 34,
          vx: 1.4,
          vy: -1.7,
          vz: 0.6,
          size: 0.07 + R() * 0.06,
          life: 3.4,
          r: 1,
          g: 1,
          b: 1,
          a: 1,
        });
  if (map.rain)
    for (let i = 0; i < 3; i++)
      if (R() < 60 * map.rain * dt * 2)
        fx.spark({
          x: p.x + s.you.vx * 0.3 + (R() - 0.5) * 26,
          y: p.y + 4 + R() * 3,
          z: p.z + s.you.vz * 0.3 + (R() - 0.5) * 26,
          vx: 1,
          vy: -17,
          vz: 0,
          size: 0.035,
          life: 0.5,
          r: 0.35,
          g: 0.36,
          b: 0.4,
          a: 0.5,
        });
}

// ---------- frame loop
let acc = 0,
  alpha = 1;
const hudS = { cars: [] };
function hud() {
  const s = race.s,
    c = s.you,
    h = hudS;
  h.mode = s.mode;
  h.kmh = c.speed * 3.6;
  h.gear = c.vf < -1 ? 'R' : c.gear;
  h.rpm = c.rpm;
  h.place = s.place;
  h.field = s.field;
  h.lap = clamp(c.lap + 1, 1, s.laps);
  h.laps = s.laps > 50 || s.mode === 'free' || s.mode === 'traffic' || s.mode === 'elimination' ? 0 : s.laps;
  h.time = s.mode === 'timetrial' ? s.time - s.lapStart : s.time;
  h.best = s.best;
  h.delta = delta(s);
  h.nitro = c.nitro;
  h.tank = c.p.tank;
  h.nitroOn = c.nitroOn;
  h.drift = s.driftPts > 40 ? Math.round(s.driftPts) : 0;
  h.mult = s.mult;
  h.driftTotal = Math.round(s.stats.drift);
  h.near = s.stats.near;
  h.hits = s.stats.hits;
  h.score = Math.round(s.stats.score);
  h.draft = c.draft;
  h.elimIn = s.elim;
  h.timeLeft = s.timeLeft;
  h.goal = s.m ? goalText(s.m.goal) : null;
  h.goalNow = s.goalNow();
  h.heading = c.h;
  h.x = c.x;
  h.z = c.z;
  const L = c.use;
  race.wrong =
    L && c.speed > 6 && Math.sin(c.h) * L.tx + Math.cos(c.h) * L.tz < -0.35 && !c.drift
      ? (race.wrong || 0) + 1
      : 0;
  h.wrongWay = race.wrong > 50;
  h.cars = s.bodies
    .filter(o => !o.out)
    .map(o => ({ x: o.x, z: o.z, you: o === c, boss: o.boss, out: false, traffic: o.traffic }));
  ui.hud(h);
}
function delta(s) {
  const g = s.ghost;
  if (s.mode !== 'timetrial' || !g || s.you.lap < 0) return null;
  race.gi ??= 0;
  const d = g.d;
  if (s.time - s.lapStart < 0.2) race.gi = 0;
  let best = race.gi,
    bd = 1e9;
  for (let i = race.gi; i < Math.min(d.length / 4, race.gi + 14); i++) {
    const e = (d[i * 4] - s.you.x) ** 2 + (d[i * 4 + 2] - s.you.z) ** 2;
    if (e < bd) {
      bd = e;
      best = i;
    }
  }
  race.gi = best;
  return s.time - s.lapStart - best * 0.1;
}
function ghostPose(s) {
  const v = race.ghost,
    g = s.ghost;
  if (!v) return;
  const t = (s.time - s.lapStart) * 10,
    i = Math.floor(t),
    d = g?.d,
    on = d && s.you.lap >= 0 && i * 4 + 7 < d.length && s.phase === 'go';
  v.root.visible = !!on;
  if (!on) return;
  const f = t - i,
    k = i * 4;
  v.root.position.set(lerp(d[k], d[k + 4], f), lerp(d[k + 1], d[k + 5], f), lerp(d[k + 2], d[k + 6], f));
  let dh = d[k + 7] - d[k + 3];
  if (dh > 3.14) dh -= 6.283;
  if (dh < -3.14) dh += 6.283;
  v.root.rotation.set(0, d[k + 3] + dh * f, 0);
  const near = v.root.position.distanceTo(race.you.root.position);
  if (near < 3) v.root.visible = false;
}
function raceFrame(dt) {
  const s = race.s;
  race.resetT = (race.resetT || 0) - dt;
  if (resumeT > 0) {
    resumeT -= dt;
    const n = Math.ceil(resumeT);
    if (n !== countShown) {
      countShown = n;
      ui.count(n > 0 ? n : 0);
      audio.sfx(n > 0 ? 'count' : 'go');
    }
    if (resumeT <= 0) setTimeout(() => ui.count(null), 500);
  } else {
    alpha = s.advance(dt);
    if (s.phase === 'grid') {
      const n = Math.floor(s.count);
      if (n !== countShown && n > 0) {
        countShown = n;
        ui.count(n);
        audio.sfx('count');
      }
    } else if (countShown !== 0 && s.time < 1) {
      countShown = 0;
      ui.count(0);
      audio.sfx('go');
      setTimeout(() => ui.count(null), 800);
    }
    effects(dt);
    race.fx.update(dt);
    race.skids.flush();
  }
  if (s.newGhost) {
    s.newGhost = false;
    store.setGhost(race.cfg.map, s.ghost);
    race.newBest = store.setBest(race.cfg.map, 'lap', s.best) || race.newBest;
    if (!race.ghost) race.addGhost();
  } // saved the moment the lap ends
  if (mobile() && s.phase === 'go' && !s.over && s.you.speed < 2.5 && s.you.in.gas) {
    if ((race.stuckT = (race.stuckT || 0) + dt) > 2.5) {
      race.stuckT = 0;
      input.press('reset');
    }
  } else race.stuckT = 0; // phones have no reset key
  for (const [t, k, snd] of s.toasts.splice(0)) {
    ui.toast(t, k);
    if (snd) audio.sfx(snd);
  }
  for (const v of race.views) {
    if (v === race.ghost) continue;
    const out = v.car.out && !(v.car.fade > 0);
    v.root.visible =
      !out &&
      (v === race.you ||
        Math.hypot(v.car.x - chase.cam.position.x, v.car.z - chase.cam.position.z) >
          v.car.dims.len * 0.5 + 0.4);
    /* never look out from inside a rival */ if (!out) v.update(alpha, dt, chase.cam.position);
  }
  ghostPose(s);
  race.hz.draw(alpha);
  chase.update(dt, race.you.pose, s.you, pipe.aspect, S().shake, mobile());
  race.you.root.visible = chase.view !== 2;
  if (race.head) {
    const p = race.you.pose,
      d = s.you.dims.len * 0.5,
      h = race.head;
    h.position.set(p.x + Math.sin(p.h) * d, p.y + 0.8, p.z + Math.cos(p.h) * d);
    h.target.position.set(p.x + Math.sin(p.h) * 22, p.y - 0.2, p.z + Math.cos(p.h) * 22);
    h.target.updateMatrixWorld();
  }
  audio.drive(s.you, race.map.ambience, dt);
  if ((race.lt = (race.lt || 0) + dt) > 0.2) {
    race.lt = 0;
    race.world.lod(chase.cam.position);
  }
  pipe.render(race.scene, chase.cam, {
    movers: race.views.map(v => v.mover),
    dt,
    blur: S().motionBlur,
    reflectY: s.you.y,
  });
  hud();
  if (s.over) {
    s.endT += dt;
    if (s.endT > (s.mode === 'race' && s.finished ? 2.6 : 1.8) && state === 'race') finish();
  }
}
function finish() {
  const s = race.s,
    r = s.result(),
    cfg = race.cfg,
    m = s.m;
  let newBest = false;
  if (r.finished || cfg.mode === 'timetrial') {
    if (r.bestLap) newBest = store.setBest(cfg.map, 'lap', r.bestLap);
    if (cfg.mode === 'race' && r.finished)
      newBest = store.setBest(cfg.map, `race${cfg.laps}`, r.time) || newBest;
    if (cfg.mode === 'traffic') newBest = store.setBest(cfg.map, 'traffic', r.score, true);
  }
  newBest ||= !!race.newBest;
  if (s.newGhost) store.setGhost(cfg.map, s.ghost);
  const ok = m ? !!goalMet(m.goal, r) : null,
    pay = payout(r, cfg),
    stats = {
      races: 1,
      drift: r.drift,
      near: r.near,
      cleanLaps: r.cleanLaps,
      km: Math.round(r.km * 100) / 100,
      nitro: Math.round(r.nitro),
      draft: Math.round(r.draft),
    };
  if (['race', 'elimination'].includes(cfg.mode) && r.finished && r.place === 1) stats.wins = 1;
  if (s.beatGhost) stats.ghosts = 1;
  if (r.cut && !(store.data.cuts ||= {})[cfg.map]) {
    store.data.cuts[cfg.map] = 1;
    stats.cuts = 1;
  }
  const award = store.award({ ...pay, stats, missionId: ok ? m.id : null });
  state = 'results';
  menuUp = true;
  input.showTouch(false);
  audio.stopEngine(true);
  clearIf();
  if (award.unlocks.length) audio.sfx('unlock');
  ui.show('results', { ...r, newBest: newBest && ok !== false, missionOk: ok, award });
  try {
    const p = points(r);
    if (p > 0) window.DRLB?.report('low-sun', p, { game: 'Low Sun' });
  } catch {}
}
const clearIf = () => audio.ctx && clearLoops();
app.endSession = () => {
  if (state === 'pause' && race && ['timetrial', 'free'].includes(race.s.mode) && race.s.stats.km > 0.5) {
    race.s.end(true);
    finish();
    return true;
  }
  return false;
};
const quit0 = app.quit;
app.quit = () => {
  if (!app.endSession()) quit0();
};

// ---------- photo mode: orbit with drag, move with two fingers or right-drag, pinch or scroll to go closer
{
  const el = pipe.r.domElement,
    P = new Map();
  let pd = 0,
    pc = null;
  el.addEventListener('pointerdown', e => {
    if (state === 'photo') {
      P.set(e.pointerId, [e.clientX, e.clientY, e.button]);
      el.setPointerCapture(e.pointerId);
      pd = 0;
      pc = null;
    }
  });
  const pan = (dx, dy) => {
    const k = photo.dist * 0.0016,
      a = photo.yaw;
    photo.x += -Math.cos(a) * dx * k;
    photo.z += Math.sin(a) * dx * k;
    photo.y = Math.max(race.s.you.y - 0.5, photo.y + dy * k);
  };
  el.addEventListener('pointermove', e => {
    const a = P.get(e.pointerId);
    if (!a || state !== 'photo') return;
    const dx = e.clientX - a[0],
      dy = e.clientY - a[1];
    a[0] = e.clientX;
    a[1] = e.clientY;
    if (P.size === 1) {
      if (a[2] === 2 || e.shiftKey) pan(dx, dy);
      else {
        photo.yaw -= dx * 0.006;
        photo.pitch = clamp(photo.pitch + dy * 0.004, -0.12, 1.45);
      }
    } else if (P.size === 2) {
      const [p, r] = [...P.values()],
        d = Math.hypot(p[0] - r[0], p[1] - r[1]),
        c = [(p[0] + r[0]) / 2, (p[1] + r[1]) / 2];
      if (pd) photo.dist = clamp((photo.dist * pd) / d, 1.2, 60);
      if (pc) pan(c[0] - pc[0], c[1] - pc[1]);
      pd = d;
      pc = c;
    }
  });
  const up = e => {
    P.delete(e.pointerId);
    pd = 0;
    pc = null;
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener(
    'wheel',
    e => {
      if (state === 'photo') {
        photo.dist = clamp(photo.dist * (1 + Math.sign(e.deltaY) * 0.08), 1.2, 60);
        e.preventDefault();
      }
    },
    { passive: false },
  );
}
const pcam = new THREE.PerspectiveCamera(50, 1.7, 0.1, 6000);
function photoFrame(dt, hi) {
  const p = photo,
    w = race.world;
  const cp = Math.cos(p.pitch);
  pcam.position.set(
    p.x + Math.sin(p.yaw) * cp * p.dist,
    p.y + Math.sin(p.pitch) * p.dist,
    p.z + Math.cos(p.yaw) * cp * p.dist,
  );
  const L = race.s.track.main.locate(pcam.position.x, pcam.position.z, -1, {}),
    g = Math.abs(L.lat) < L.hw + 4 ? L.y : w.y(pcam.position.x, pcam.position.z);
  pcam.position.y = Math.max(pcam.position.y, g + 0.22);
  pcam.lookAt(p.x, p.y, p.z);
  pcam.rotateZ((p.roll * Math.PI) / 180);
  if (hi) pipe.resize(Math.min(2, Math.max(1, devicePixelRatio)) * (mobile() ? 1 : 1));
  else pipe.resize();
  pcam.fov = p.fov;
  pcam.aspect = pipe.aspect;
  pcam.updateProjectionMatrix();
  race.you.root.visible = true;
  w.lod(pcam.position);
  pipe.shadows.force = true;
  pipe.render(race.scene, pcam, { dt: 1 / 60, blur: 0, reflectY: race.s.you.y });
}

function checkRotate() {
  const need = mobile() && S().mode && innerWidth < innerHeight;
  ui.rotate(need);
  if (need && state === 'race' && detected === 'mobile') app.pause();
}
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.25, (now - last) / 1000);
  if (S().battery && mobile() && dt < 1 / 31.5) return;
  last = now;
  if (hidden || dt <= 0) return;
  U.uTime.value += state === 'pause' || state === 'photo' ? 0 : dt;
  if (menuUp) input.poll(dt);
  if (state === 'race') {
    input.poll(dt);
    govern(dt);
    /* may resize the canvas, so before drawing */ raceFrame(dt);
  } else if (state === 'photo') photoFrame(dt);
  else if ((state === 'pause' || state === 'results') && race && back !== 'showroom') {
    if ((frameSkip = (frameSkip + 1) % 6) === 0 || pipe.dirty) {
      pipe.dirty = false;
      pipe.render(race.scene, chase.cam, { dt, blur: 0, reflectY: race.s.you.y });
    }
  } else if (back === 'showroom' && state !== 'loading') studio.render(dt);
}
addEventListener('resize', () => {
  pipe.resize();
  pipe.dirty = true;
  checkRotate();
});
new ResizeObserver(() => pipe.resize()).observe(document.getElementById('stage'));
document.addEventListener('visibilitychange', () => {
  hidden = document.hidden;
  if (hidden) {
    if (state === 'race') app.pause();
    audio.mute(true);
  } else {
    audio.mute(false);
    last = performance.now();
  }
});
addEventListener('pagehide', () => {
  if (state === 'race') app.pause();
  store.save();
});
for (const t of ['pointerdown', 'touchend', 'keydown'])
  addEventListener(
    t,
    () => {
      const first = !audio.ctx;
      audio.start();
      if (first && state === 'menu') audio.music('menu', 3);
    },
    { capture: true, passive: true },
  );
pipe.r.domElement.addEventListener('webglcontextlost', e => {
  e.preventDefault();
  if (state === 'race') app.pause();
  ui.toast('Graphics were reset by the phone. Reloading', 'bad');
  setTimeout(() => location.reload(), 1200);
});
app._k = null;
app.applySettings();
ui.setMode(mode());
checkRotate();
ui.show(S().mode ? 'home' : 'mode');
requestAnimationFrame(frame);
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname))
  window.lowsun = {
    app,
    store,
    input,
    pipe,
    chase,
    studio,
    gov,
    ui,
    get race() {
      return race;
    },
    get state() {
      return state;
    },
    Path,
    MQ,
  }; // test hook, local only
