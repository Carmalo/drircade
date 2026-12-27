// One hazard set per map. All of them run on the fixed step, so they are the same for everyone.
//  mover: tram or container loader crossing the road · roll: log or boulder · surge: wave over the road · gust: dust devil
import * as THREE from 'three';
import { clamp, smooth } from '../world/noise.js';
import { mat4, join, tint, rock, log } from '../world/props.js';
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z),
  cyl = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n);
const tram = () => {
  const p = [
    [box(2.6, 2.5, 13.4), '#b8452c', mat4(0, 1.75, 0)],
    [box(2.62, 0.5, 13.42), '#e8dcc2', mat4(0, 1.05, 0)],
    [box(2.3, 0.3, 12.6), '#3b3f40', mat4(0, 3.14, 0)],
    [box(2.2, 0.5, 12.8), '#1b1d1d', mat4(0, 0.4, 0)],
    [box(0.1, 1.1, 1.8), '#2b2f30', mat4(0, 3.8, 1, 0.5)],
    [box(1.5, 0.06, 0.2), '#2b2f30', mat4(0, 4.3, 0.5)],
  ];
  for (const s of [-1, 1])
    for (let i = 0; i < 6; i++)
      p.push([box(0.04, 0.95, 1.7), '#f6d79a', mat4(s * 1.3, 2.25, -5.2 + i * 2.08)]);
  for (const s of [-1, 1]) p.push([box(2.1, 1.1, 0.05), '#1d2a30', mat4(0, 2.3, s * 6.71)]);
  return join(p);
};
const loader = () => {
  const p = [
    [box(2.5, 2.6, 12.2), '#2f6f73', mat4(0, 2.6, 0)],
    [box(2.9, 0.5, 12.6), '#26292a', mat4(0, 0.95, 0)],
    [box(2.6, 2.2, 1.7), '#e0a526', mat4(0, 1.9, 7.2)],
    [box(2.3, 1, 0.06), '#1d2a30', mat4(0, 2.3, 8.07)],
  ];
  for (const s of [-1, 1])
    for (const z of [-4.8, -3.2, 3.6, 7])
      p.push([cyl(0.62, 0.62, 0.5), '#141515', mat4(s * 1.2, 0.62, z, 0, 0, Math.PI / 2)]);
  for (let i = 0; i < 24; i++) p.push([box(2.54, 2.5, 0.1), '#285f63', mat4(0, 2.6, -5.8 + i * 0.5)]);
  return join(p);
};
export class Hazards {
  constructor(track, world, q) {
    this.track = track;
    this.world = world;
    this.root = new THREE.Group();
    this.t = 0;
    this.solids = [];
    const m = track.main;
    this.list = track.map.hazards.map(h => {
      const o = { ...h, t: h.phase || 0, S: h.s * m.len },
        p = m.point(o.S, 0);
      o.p = p;
      o.mesh = null;
      if (h.type === 'mover' || h.type === 'roll') {
        const geo =
            h.kind === 'tram'
              ? tram()
              : h.kind === 'loader'
                ? loader()
                : h.kind === 'log'
                  ? log().clone().scale(1.3, 1.3, 7)
                  : rock(2).near.clone().scale(1.5, 1.9, 1.5),
          mat = h.kind === 'boulder' ? world.mats.rock : world.mats.prop;
        if (h.kind === 'log') geo.rotateY(Math.PI / 2);
        const me = (o.mesh = new THREE.Mesh(geo, mat));
        me.layers.enable(1);
        me.layers.enable(2);
        const g = new THREE.Group();
        g.add(me);
        o.g = g;
        this.root.add(g);
        const dims =
          h.kind === 'tram'
            ? { len: 13.4, wid: 2.6, hei: 3.4 }
            : h.kind === 'loader'
              ? { len: 13.5, wid: 2.9, hei: 4 }
              : h.kind === 'log'
                ? { len: 7, wid: 1.4, hei: 1.4 }
                : { len: 2.6, wid: 2.5, hei: 2.4 };
        o.speed = h.type === 'mover' ? 10.5 : 9.5;
        o.reach = h.type === 'mover' ? 38 : 27;
        o.solid = {
          solid: h.type === 'mover',
          x: 0,
          y: -99,
          z: 0,
          vx: 0,
          vz: 0,
          h: 0,
          dims,
          spin: 0,
          shoveT: 0,
          hitCd: 9,
          ghost: 0,
          p: { mass: h.kind === 'log' ? 900 : 2600 },
          emit() {},
        };
        this.solids.push(o.solid);
        if (h.type === 'mover') {
          o.lights = [1, -1].map(s => {
            const l = new THREE.Mesh(
                box(0.34, 0.34, 0.34),
                new THREE.MeshStandardMaterial({ color: '#200', emissive: '#ff2a14', emissiveIntensity: 0 }),
              ),
              P = m.point(o.S - 9 * s * 1, -s * (p.hw + m.shoulder + 0.3));
            l.position.set(P.x, P.y + 2.3, P.z);
            const post = new THREE.Mesh(box(0.12, 2.3, 0.12), world.mats.prop);
            tint(post.geometry, '#3a3d3c');
            post.position.set(P.x, P.y + 1.1, P.z);
            this.root.add(l, post);
            return l;
          });
          const rail = [];
          if (h.kind === 'tram')
            for (const s of [-0.72, 0.72])
              rail.push([box(2 * (p.hw + m.shoulder + 2), 0.012, 0.1), '#8d9294', mat4(0, 0.03, s)]);
          if (rail.length) {
            const r = new THREE.Mesh(join(rail), world.mats.metal);
            r.position.set(p.x, p.y, p.z);
            r.rotation.y = Math.atan2(p.tx, p.tz);
            this.root.add(r);
          }
        }
      }
      if (h.type === 'surge') {
        const L = m.point(o.S, -(p.hw + 12)),
          R = m.point(o.S, p.hw + 12);
        o.sea = world.y(L.x, L.z) < world.y(R.x, R.z) ? -1 : 1;
      }
      return o;
    });
  }
  dispose() {
    const shared = new Set(Object.values(this.world.mats));
    this.root.traverse(o => {
      if (o.isMesh) {
        o.geometry.dispose();
        if (!shared.has(o.material)) o.material.dispose();
      }
    });
  }
  // cars: every vehicle that can be affected. fx: Particles
  step(dt, cars, fx) {
    this.t += dt;
    const m = this.track.main;
    for (const o of this.list) {
      o.t += dt;
      if (o.type === 'mover' || o.type === 'roll') {
        const T = o.t % o.period,
          run = (o.reach * 2) / o.speed,
          dir = Math.floor(o.t / o.period) % 2 || o.type === 'roll' ? 1 : -1,
          lat = dir * (o.reach - T * o.speed),
          on = T < run,
          s = o.solid,
          P = m.point(o.S, lat);
        o.lat = lat;
        o.on = on;
        s.x = P.x;
        s.z = P.z;
        s.y = on ? (Math.abs(lat) < P.hw + m.shoulder ? P.y : this.world.y(P.x, P.z) + 0.3) : -99;
        s.h =
          Math.atan2(P.tz * -dir, -P.tx * -dir) + (o.type === 'roll' && o.kind === 'log' ? Math.PI / 2 : 0);
        s.vx = P.tz * -dir * o.speed;
        s.vz = -P.tx * -dir * o.speed;
        s.spin = 0;
        o.roll = (o.roll || 0) + (o.speed * dt) / 0.75;
        o.warn = T > o.period - 3.2 || (on && T < run * 0.8);
      } else if (o.type === 'surge') {
        const T = o.t % o.period;
        o.k = T < 1.9 ? Math.sin((T / 1.9) * Math.PI) : 0;
        if (T < dt) o.new = true;
        if (o.k > 0.1 && fx)
          for (let i = 0; i < 3; i++) {
            const S = o.S + (Math.random() - 0.5) * o.len,
              a = m.point(S, o.sea * (o.p.hw + m.shoulder + 1.5 - o.k * 10 * Math.random()));
            fx.puff({
              x: a.x,
              y: a.y + 0.2,
              z: a.z,
              vx: -o.sea * a.tz * (4 + Math.random() * 7),
              vy: 3 + Math.random() * 8 * o.k,
              vz: o.sea * a.tx * (4 + Math.random() * 7),
              size: 0.9 + Math.random(),
              grow: 2.4,
              life: 0.9 + Math.random() * 0.6,
              r: 0.95,
              g: 0.98,
              b: 1,
              a: 0.5,
              drag: 0.6,
              gv: 12,
            });
          }
        if (o.k > 0.25)
          for (const c of cars) {
            const d = Math.abs(c.s - o.S);
            if (d < o.len / 2 && !c.path && !c.air && c.loc.lat * o.sea > -c.loc.hw * (o.k * 1.6 - 0.8)) {
              const f = 15 * o.k * dt * Math.min(1, 1600 / c.p.mass + 0.35);
              c.vx -= o.sea * c.loc.tz * f;
              c.vz += o.sea * c.loc.tx * f;
              c.vx *= 1 - dt * 0.5;
              c.vz *= 1 - dt * 0.5;
              if (!(c.wetCd > 0)) {
                c.wetCd = 2;
                c.emit('splash', 1);
              }
            }
            c.wetCd = (c.wetCd || 0) - dt / 2;
          }
      } else if (o.type === 'gust') {
        const u = (o.t * o.speed) / o.span,
          tri = Math.abs((u % 2) - 1),
          S = o.S + (tri - 0.5) * o.span,
          P = m.point(S, Math.sin(o.t * 0.55) * (o.p.hw + 5));
        o.x = P.x;
        o.y = P.y;
        o.z = P.z;
        if (fx)
          for (let i = 0; i < 2; i++) {
            const a = Math.random() * 6.28,
              h = Math.random(),
              r = 0.8 + h * 3.2;
            fx.puff({
              x: P.x + Math.cos(a) * r,
              y: P.y + h * 9,
              z: P.z + Math.sin(a) * r,
              vx: -Math.sin(a) * 9,
              vy: 2.5,
              vz: Math.cos(a) * 9,
              size: 1.2 + h * 2,
              grow: 1.6,
              life: 0.9,
              r: 0.72,
              g: 0.5,
              b: 0.32,
              a: 0.3,
              drag: 1,
            });
          }
        for (const c of cars) {
          const dx = c.x - P.x,
            dz = c.z - P.z,
            d = Math.hypot(dx, dz);
          if (d < 9 && d > 0.2 && !c.air) {
            const f = 24 * (1 - d / 9) * dt * Math.min(1.2, 1300 / c.p.mass + 0.25);
            c.vx += ((-dz / d) * 0.8 + (dx / d) * 0.4) * f;
            c.vz += ((dx / d) * 0.8 + (dz / d) * 0.4) * f;
            c.spin += dt * 0.8 * (1 - d / 9);
          }
        }
      }
    }
  }
  // where an AI should hold back: speed limit for a car at s, or 999
  caution(c) {
    let v = 999;
    const len = this.track.main.len;
    for (const o of this.list)
      if (o.solid) {
        const ds = (((o.S - c.s) % len) + len) % len;
        if (ds > 4 && ds < 75) {
          const eta = ds / Math.max(6, c.speed),
            T = (o.t + eta) % o.period,
            lat = Math.abs(o.reach - T * o.speed);
          if (T < (o.reach * 2) / o.speed && lat < o.p.hw + 4) v = Math.min(v, Math.max(4, (ds - 9) * 0.75));
        }
      }
    return v;
  }
  draw(a) {
    for (const o of this.list)
      if (o.g) {
        o.g.visible = o.on;
        o.g.position.set(
          o.solid.x,
          o.solid.y + (o.type === 'roll' ? (o.kind === 'log' ? 0.62 : 1) : 0),
          o.solid.z,
        );
        o.g.rotation.y = o.solid.h;
        if (o.type === 'roll')
          o.mesh.rotation.set(o.kind === 'log' ? 0 : o.roll, 0, o.kind === 'log' ? -o.roll : 0);
        if (o.lights)
          for (const [i, l] of o.lights.entries())
            l.material.emissiveIntensity = o.warn && (Math.floor(this.t * 3) + i) % 2 ? 9 : 0;
      }
  }
}
