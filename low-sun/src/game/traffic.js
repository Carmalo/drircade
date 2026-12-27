// Ordinary traffic. Keeps its lane until somebody hits it.
import { Car } from './physics.js';
import { vehicle } from '../vehicles/stats.js';
import { tuned } from '../progress/upgrades.js';
import { rng, lerp } from '../world/noise.js';
const PAINT = ['#d9d4c7', '#4b5458', '#7d2a20', '#2f4f6b', '#a88a4a', '#23292a', '#5e6b52', '#b5b8b8'];
export class Traffic {
  constructor(track, n, oncoming, dimsOf) {
    this.track = track;
    this.r = rng(77);
    this.list = [];
    const L = track.main.len;
    for (let i = 0; i < n; i++) {
      const id = track.map.traffic[Math.floor(this.r() * track.map.traffic.length)],
        v = vehicle(id),
        c = new Car(track, v, tuned(v), dimsOf(id));
      c.traffic = true;
      c.on = this.r() < oncoming ? -1 : 1;
      c.lane = c.on > 0 ? -1 : 1;
      c.cruise = (c.on > 0 ? 17 : 19) + this.r() * 6;
      c.S = (90 + (i / n) * L + this.r() * 40) % L;
      c.look = { color: PAINT[Math.floor(this.r() * 8)], finish: 'gloss' };
      this.put(c);
      this.list.push(c);
    }
  }
  put(c) {
    const m = this.track.main,
      i = m.at(Math.floor(c.S / m.ds));
    c.place(c.S, c.lane * m.hw[i] * 0.48, 0);
    if (c.on < 0) {
      c.h += Math.PI;
      c.snap();
    }
    c.loose = 0;
    c.near = 0;
  }
  step(dt, you, hz) {
    const m = this.track.main,
      L = m.len;
    for (const c of this.list) {
      if (c.shoveT > 0 && !c.loose) c.loose = 3.5;
      if (c.loose > 0) {
        c.in.gas = 0;
        c.in.brake = 0.35;
        c.in.steer = 0;
        c.step(dt);
        c.loose -= dt;
        if (c.loose <= 0) {
          c.loose = -1;
        }
        continue;
      }
      const gap = ((c.S - you.s + L * 1.5) % L) - L / 2;
      if (c.loose < 0 || gap < -120) {
        if (gap < -60 || (c.loose < 0 && Math.abs(gap) > 90)) {
          c.S = (you.s + 330 + this.r() * 260) % L;
          if (this.list.some(o => o !== c && Math.abs(((o.S - c.S + L * 1.5) % L) - L / 2) < 22)) continue;
          this.put(c);
        } else if (c.loose < 0) {
          c.in.brake = 1;
          c.step(dt);
          continue;
        }
      }
      let v = c.cruise;
      if (hz.caution(c) < 20 && c.on > 0) v = Math.min(v, hz.caution(c) - 3.9);
      for (const o of this.list)
        if (o !== c && o.on === c.on) {
          const g = ((((o.S - c.S) * c.on) % L) + L) % L;
          if (g < 24) v = Math.min(v, o.speed * 0.95);
        }
      c.speed = lerp(c.speed || v, Math.max(0, v), dt * 1.5);
      c.snap();
      c.S = (c.S + c.on * c.speed * dt + L) % L;
      const p = m.point(c.S, 0),
        q = m.point(c.S, c.lane * p.hw * 0.48);
      c.x = q.x;
      c.y = q.y;
      c.z = q.z;
      c.h = Math.atan2(q.tx, q.tz) + (c.on < 0 ? Math.PI : 0);
      c.vx = q.tx * c.on * c.speed;
      c.vz = q.tz * c.on * c.speed;
      c.vf = c.speed;
      c.loc.s = c.S;
      c.loc.lat = c.lane * p.hw * 0.48;
      c.loc.i = q.i;
      c.pitch = Math.atan(m.slope[q.i]) * c.on;
      c.roll = Math.atan(m.bank[q.i]) * c.on;
      c.wheelRot += c.speed * dt;
      c.hitCd = 0;
      c.ghost = 0;
      c.events.length = 0;
    }
  }
}
