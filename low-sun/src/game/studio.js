// The 3D scene behind the menus: your vehicle at the petrol station.
// 'home' is a fixed camera with the wall on the left (the menu is lettered onto it).
// 'garage' moves the car to open ground so you can walk round it: drag or swipe to turn, scroll or pinch to zoom.
import * as THREE from 'three';
import { buildVehicle } from '../vehicles/build.js';
import { patch, patchTree } from '../gfx/materials.js';
import { U } from '../gfx/shared.js';
import { clamp, lerp, smooth, fbm, rng } from '../world/noise.js';
import { station } from '../world/station.js';
import { signAtlas } from '../world/signs.js';
import * as P from '../world/props.js';

const LIGHT = {
  elev: 14,
  az: -127,
  sun: [10.5, 6.2, 3.1],
  zenith: [0.08, 0.26, 0.66],
  horizon: [0.62, 0.63, 0.6],
  glow: [1.3, 0.56, 0.2],
  cloudCol: [1, 0.86, 0.72],
  clouds: 0.46,
  ground: [0.2, 0.15, 0.1],
  fog: [0.0012, 0.03, 0, 0.92],
  fogCol: [0.62, 0.55, 0.47],
  exposure: 1.08,
  envI: 1.15,
};
const WALL_X = 2.2; // right-hand edge of the wall
const WALL_Z = 1;
const SPOT = new THREE.Vector3(-11, 0, -4);
const rotY = Math.PI;

export class Studio {
  constructor(pipe, sky) {
    this.pipe = pipe;
    this.sky = sky;
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(30, 1.7, 0.2, 3000);
    this.sun = new THREE.DirectionalLight();
    this.scene.add(this.sun, this.sun.target, sky.mesh);
    this.view = 'home';
    this.yaw = -2.6;
    this.pitch = 0.1;
    this.zoom = 1;
    this.spin = 0;
    this.ox = this.tx = this.oy = this.ty = 0;
    this.controls(pipe.r.domElement);
  }

  controls(el) {
    const fingers = new Map();
    let gap = 0;
    const on = (type, fn) =>
      el.addEventListener(type, e => this.active && this.view === 'garage' && fn(e), { passive: false });
    on('pointerdown', e => {
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      el.setPointerCapture(e.pointerId);
      gap = 0;
      this.held = true;
    });
    on('pointermove', e => {
      const last = fingers.get(e.pointerId);
      if (!last) return;
      if (fingers.size === 1) {
        this.spin = -(e.clientX - last[0]) * 0.008;
        this.yaw += this.spin;
        this.pitch = clamp(this.pitch + (e.clientY - last[1]) * 0.004, 0.02, 0.9);
      }
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (fingers.size === 2) {
        const [a, b] = [...fingers.values()],
          d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (gap) this.zoom = clamp((this.zoom * gap) / d, 0.55, 1.5);
        gap = d;
      }
    });
    const up = e => {
      fingers.delete(e.pointerId);
      gap = 0;
      if (!fingers.size) this.held = false;
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    on('wheel', e => {
      this.zoom = clamp(this.zoom * (1 + Math.sign(e.deltaY) * 0.07), 0.55, 1.5);
      e.preventDefault();
    });
  }

  // Everything around the car. Built the first time a menu needs it.
  build() {
    const add = (geo, mat, cast = true) => {
      const m = new THREE.Mesh(geo, mat);
      if (cast) m.layers.enable(1);
      this.scene.add(m);
      return m;
    };
    const std = (o, kind = 'prop', u) => patch(new THREE.MeshStandardMaterial(o), kind, u);
    const prop = std({ vertexColors: true, roughness: 0.82 }),
      leaf = std({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }, 'leaf'),
      metal = std({ vertexColors: true, roughness: 0.45, metalness: 0.5, side: THREE.DoubleSide }),
      sign = std({ map: signAtlas(), roughness: 0.65, side: THREE.DoubleSide });

    const st = station();
    this.wall = add(st.body, prop);
    this.wall.position.set(WALL_X, 0, WALL_Z);
    for (const [g, m] of st.signs) {
      const q = add(g, sign, false);
      q.applyMatrix4(m);
      q.position.add(this.wall.position);
    }

    // ground: level forecourt, hill on the left, cliff down to the sea past the road
    const N = 64,
      size = 420,
      g = new THREE.PlaneGeometry(size, size, N, N).rotateX(-Math.PI / 2),
      p = g.attributes.position;
    const height = (x, z) =>
      (smooth(24, 120, x) * (26 + 34 * fbm(x * 0.012, z * 0.012, 4)) +
        smooth(-26, -120, x) * 12 * fbm(x * 0.02, z * 0.02, 3) +
        smooth(-30, -110, z) * 16 * fbm(x * 0.015 + 4, z * 0.015, 3)) *
        (1 - smooth(18, 30, z)) -
      16 * smooth(20, 36, z) -
      0.06;
    this.height = height;
    for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    const c = v => ({ value: new THREE.Color(v) });
    const groundMat = std({ roughness: 0.95 }, 'ground', {
      uG1: c('#6e6432'),
      uG2: c('#9c8146'),
      uRock: c('#8a6a4b'),
      uCover: c('#fff'),
      uGP: { value: new THREE.Vector4(0.26, 1, 999, 0) },
    });
    add(g, groundMat);

    const slab = [];
    const flat = (w, d, col, x, y, z, ry = 0) =>
      slab.push([new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), col, P.mat4(x, y, z, 0, ry)]);
    flat(46, 25, '#8f897d', -4, 0, -3.5);
    for (let i = -4; i <= 4; i++) flat(0.035, 25, '#5d584e', -4 + i * 5, 0.004, -3.5);
    for (let i = -2; i <= 2; i++) flat(46, 0.035, '#5d584e', -4, 0.004, -3.5 + i * 5);
    flat(420, 7.4, '#4b4844', 0, 0.01, 13.2);
    for (const z of [9.75, 16.65]) flat(420, 0.13, '#dcd8cb', 0, 0.016, z);
    for (let i = -32; i <= 32; i++) flat(2.6, 0.12, '#dcd8cb', i * 6.4, 0.016, 13.2);
    add(join2(slab), prop, false);
    const put = (geo, mat, list, cast = true) => {
      const m = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((a, i) => m.setMatrixAt(i, a));
      m.computeBoundingSphere();
      if (cast) m.layers.enable(1);
      this.scene.add(m);
    };
    const rail = P.barrierGeo('rail'),
      rails = [];
    for (let i = -34; i < 34; i++) rails.push(P.mat4(i * 4, 0, 18.4, 0, Math.PI / 2, 0, 1, 1, 4.02));
    put(rail, metal, rails);
    put(
      P.pole(),
      prop,
      [-46, -8, 30, 68].map(x => P.mat4(x, 0, 8.4, 0, Math.PI / 2)),
    );
    const r = rng(12),
      scatter = (n, x0, x1, z0, z1, s0, s1, ok = () => true) => {
        const o = [];
        for (let t = 0; o.length < n && t < n * 20; t++) {
          const x = lerp(x0, x1, r()),
            z = lerp(z0, z1, r());
          if ((x > -28 && x < 20 && z > -17 && z < 9) || (z > 8.6 && z < 19) || !ok(x, z)) continue;
          o.push(P.mat4(x, height(x, z) - 0.05, z, 0, r() * 6.3, 0, lerp(s0, s1, r())));
        }
        return o;
      };
    put(
      P.broadleaf(2, '#262a10', '#8a7d2e')[this.pipe.q?.lod ? 'far' : 'near'],
      leaf,
      scatter(46, -120, 130, -110, 8, 0.8, 1.5),
    );
    put(P.shrub('#33341a', '#a3924c').far, leaf, scatter(170, -90, 100, -80, 22, 0.7, 1.7));
    put(P.grass('#4a4720', '#c2a65c').near, leaf, scatter(1100, -60, 60, -50, 21, 0.8, 1.7), false);
    put(P.house(), prop, scatter(9, 50, 130, -90, 6, 6, 9));
    // these throw their shadows on the forecourt and the wall
    put(P.palm(1).near, leaf, [
      P.mat4(-17, 0, -18.4, 0, 1.1, 0, 1.55),
      P.mat4(-12.5, 0, -18, 0, 2.4, 0, 1.5),
    ]);
    const stone = add(P.kmStone(), prop);
    stone.position.set(-3.6, 0, 17.6);
    stone.scale.setScalar(1.3);

    const sea = new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2);
    add(sea, std({ color: '#0d3a48', roughness: 0.1, envMapIntensity: 1.15 }, 'water'), false).position.y =
      -11;
    // two headlands across the bay
    for (const [x, z, w, h, k] of [
      [-380, 640, 760, 46, 3],
      [470, 900, 900, 92, 8],
    ]) {
      const land = new THREE.PlaneGeometry(w, w * 0.4, 48, 14).rotateX(-Math.PI / 2),
        v = land.attributes.position;
      for (let i = 0; i < v.count; i++) {
        const a = v.getX(i) / w,
          b = v.getZ(i) / (w * 0.4),
          slope = smooth(0.5, 0.12, Math.abs(a + 0.12 * Math.sin(k))) * smooth(0.5, 0.05, Math.abs(b));
        v.setY(i, h * slope * (0.25 + 1.1 * fbm(a * 7 + k, b * 3 + k, 5)) - 3);
      }
      land.computeVertexNormals();
      add(land, groundMat, false).position.set(x, -12, z);
    }
    this.built = true;
  }

  enter() {
    if (!this.built) this.build();
    this.active = true;
    const s = this.scene;
    s.environment = this.sky.set(LIGHT);
    s.environmentIntensity = LIGHT.envI;
    this.sun.color.setRGB(...LIGHT.sun);
    this.sun.position.copy(U.uSun.value).multiplyScalar(50);
    U.uFogD.value.set(...LIGHT.fog);
    U.uFogCol.value.setRGB(...LIGHT.fogCol);
    U.uLampBox.value.set(0, 0, 0, 0);
    this.pipe.exposure = LIGHT.exposure;
    s.add(this.sky.mesh);
    this.pipe.shadows.force = true;
  }
  leave() {
    this.active = false;
    this.held = false;
  }

  set({ vehicle, look, view = 'home', offsetX = 0, offsetY = 0 }, lod) {
    this.tx = offsetX;
    this.ty = offsetY;
    if (view !== this.view) {
      this.view = view;
      this.ox = offsetX;
      this.oy = offsetY;
      this.pipe.shadows.force = true;
      if (view === 'garage') {
        this.yaw = -2.55;
        this.pitch = 0.1;
        this.zoom = 1;
      }
    }
    const key = vehicle + '|' + lod;
    const dress = () => {
      patchTree(this.model.root);
      this.model.root.traverse(o => o.isMesh && !o.material.transparent && o.layers.enable(1));
    };
    if (key !== this.key) {
      this.key = key;
      if (this.model) {
        this.scene.remove(this.model.root);
        this.model.dispose?.();
      }
      this.model = buildVehicle(vehicle, look, { lod });
      this.scene.add(this.model.root);
      this.model.setLights?.(false);
      for (const w of this.model.wheels) if (w.front) w.pivot.rotation.y = 0.32;
      this.look = null;
      this.pipe.shadows.force = true;
    }
    const j = JSON.stringify(look);
    if (j !== this.look) {
      this.look = j;
      this.model.setLook(look);
      dress();
    }
  }

  render(dt) {
    if (!this.model) return;
    const c = this.cam,
      a = this.pipe.aspect,
      d = this.model.dims,
      root = this.model.root,
      reach = Math.max(d.len * 1.02, d.hei * 2.4) * 2.05;
    c.aspect = a;
    if (this.view === 'home') this.homeCamera(c, a, d, root);
    else {
      if (!this.held) {
        this.yaw += this.spin;
        this.spin *= Math.exp(-dt * 4);
      }
      const k = 1 - Math.exp(-dt * 7);
      this.ox = lerp(this.ox, this.tx, k);
      this.oy = lerp(this.oy, this.ty, k);
      root.position.copy(SPOT);
      root.rotation.y = rotY;
      c.fov = 32;
      const D = reach * this.zoom * Math.max(1, 1.45 / a) * (1 + Math.abs(this.ox) * 0.28),
        y = d.hei * 0.46;
      c.position.set(
        SPOT.x + Math.sin(this.yaw) * Math.cos(this.pitch) * D,
        y + Math.sin(this.pitch) * D + 0.1,
        SPOT.z + Math.cos(this.yaw) * Math.cos(this.pitch) * D,
      );
      c.lookAt(SPOT.x, y, SPOT.z);
      c.setViewOffset(1000 * a, 1000, -this.ox * 500 * a, this.oy * 500, 1000 * a, 1000);
    }
    c.updateProjectionMatrix();
    this.pipe.render(this.scene, c, { dt, blur: 0 });
  }

  // Straight on to the wall. The wall's edge stays at the same place on screen whatever the window shape,
  // and longer vehicles park further back instead of pushing the camera away.
  homeCamera(c, a, d, root) {
    const fov = 30,
      t = Math.tan((fov * Math.PI) / 360),
      eye = 1.62,
      zc = -9.2,
      edge = 0.06; // the wall ends this far left of the middle of the screen (0..1 of half the width)
    const half = (WALL_Z - zc) * t * a,
      x = WALL_X - edge * half,
      need = Math.max(8.9, (Math.max(d.len * 0.8, d.hei * 1.9) + 0.6) / (t * a * 1.02)),
      z = zc + need;
    c.fov = fov;
    c.position.set(x, eye, zc);
    c.rotation.set(0, Math.PI, 0);
    c.setViewOffset(1000 * a, 1000, 0, -this.oy * 500 - 40, 1000 * a, 1000);
    root.position.set(x - 0.5 * need * t * a, 0, z);
    root.rotation.y = d.len > 7 ? 2.3 : 2.45;
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    this.measure(c);
  }

  // Tells the page where the wall is on screen, so the menu can be lettered onto it
  measure(c) {
    const v = new THREE.Vector3(),
      at = (x, y) => {
        v.set(x, y, WALL_Z).project(c);
        return [(v.x * 0.5 + 0.5) * 100, (0.5 - v.y * 0.5) * 100];
      };
    const [right, band] = at(WALL_X + 0.95, 0.78),
      [, foot] = at(WALL_X, 0),
      key = [right, band, foot].map(n => n.toFixed(2)).join();
    if (key === this.wallKey) return;
    this.wallKey = key;
    const css = document.documentElement.style;
    css.setProperty('--wall-right', right + 'vw');
    css.setProperty('--band-top', band + 'vh');
    css.setProperty('--band-foot', foot + 'vh');
  }
}
const join2 = P.join;
