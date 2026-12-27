// AI drivers. They read the same road, drive the same physics and get no speed help from your position (no rubber-banding).
import { clamp, lerp, angDiff, rng } from '../world/noise.js';

// corner: share of the possible corner speed they dare · power: engine output · nitro: how eagerly they use it
const DIFF = [
  { corner: 0.75, power: 0.85, nitro: 0.25 },
  { corner: 0.86, power: 0.925, nitro: 0.6 },
  { corner: 0.885, power: 0.945, nitro: 0.8 },
];
export const STYLES = {
  clean: { corner: 0.98, room: 1.35, late: 0.96, slip: 0.35, push: 0 }, // tidy, gives space
  aggressive: { corner: 1.0, room: 0.72, late: 1.03, slip: 0.8, push: 0.5 }, // dives inside, leans on people
  risky: { corner: 1.045, room: 1.0, late: 1.09, slip: 1.7, push: 0.15 }, // fast until it goes wrong
};
const NAMES = [
  'Tó',
  'Nando',
  'Rita',
  'Bruno',
  'Xico',
  'Mafalda',
  'Telmo',
  'Joca',
  'Sandra',
  'Paulinho',
  'Vítor',
  'Inês',
  'Nelo',
  'Guida',
  'Fábio',
];
export const racerNames = (n, seed) => {
  const r = rng(seed),
    p = [...NAMES],
    o = [];
  while (o.length < n) o.push(p.splice(Math.floor(r() * p.length), 1)[0]);
  return o;
};

export class Driver {
  constructor(car, { diff = 1, style = 'clean', seed = 1, boss = false } = {}) {
    this.car = car;
    this.d = { ...DIFF[diff] };
    this.style = STYLES[style];
    this.styleName = style;
    this.r = rng(seed);
    this.off = 0;
    this.side = 0;
    this.err = 0;
    this.mist = 0;
    this.nextMist = 8 + this.r() * 20;
    this.stuck = 0;
    this.think = this.r() * 0.2;
    this.q = {};
    this.wander = this.r() * 9;
    this.wantN = false;
    if (boss) {
      this.d.corner += 0.01;
      this.d.power += 0.005;
    }
    car.power = this.d.power * (1 + (this.r() - 0.5) * 0.018);
    this.v = car.track.speeds({ ...car.p, top: car.p.top * 1.1 });
    this.t = 0;
  }
  update(dt, cars) {
    const c = this.car,
      T = c.track,
      m = T.main,
      L = c.loc,
      sp = c.speed,
      st = this.style,
      inp = c.in;
    this.t += dt;
    this.think -= dt;
    this.nextMist -= dt;
    this.mist = Math.max(0, this.mist - dt);
    if (this.nextMist < 0) {
      this.nextMist = (14 + this.r() * 30) / st.slip;
      this.mist = 0.7 + this.r() * 0.9;
      this.err = (this.r() < 0.5 ? -1 : 1) * (0.12 + this.r() * 0.16);
    }
    const i = L.i;
    let vCap = 999;
    const look = Math.max(2, Math.round((sp * 0.42) / m.ds));
    // traffic around me: pick a lane every fifth of a second
    if (this.think <= 0) {
      this.think = 0.18;
      let ahead = null,
        gap = 60,
        block = 0;
      for (const o of cars) {
        if (o === c || o.out) continue;
        const ds = ((o.s - c.s + m.len * 1.5) % m.len) - m.len / 2,
          dl = o.loc.lat - L.lat;
        if (ds > 0 && ds < gap && Math.abs(dl) < (o.dims.wid + c.dims.wid) / 2 + 1.1 && o.vf < c.vf + 3) {
          ahead = o;
          gap = ds;
        }
        if (Math.abs(ds) < (o.dims.len + c.dims.len) / 2 + 1.5) block |= dl > 0 ? 1 : 2;
      }
      if (ahead && gap < 10 + sp * 0.7) {
        const need = (ahead.dims.wid + c.dims.wid) / 2 + 0.9 * st.room,
          room = L.hw + T.sh * 0.35 - c.dims.wid / 2,
          lf = ahead.loc.lat + need,
          rt = ahead.loc.lat - need,
          okL = lf < room && !(block & 1),
          okR = rt > -room && !(block & 2);
        this.side = okL && (!okR || Math.abs(lf - L.lat) < Math.abs(rt - L.lat)) ? 1 : okR ? -1 : 0;
        this.tgt = this.side > 0 ? lf : rt;
        this.follow = this.side ? null : ahead;
        if (st.push && gap < 8 && !this.side) this.tgt = ahead.loc.lat + (ahead.loc.lat > 0 ? -1 : 1) * 0.8;
      } else {
        this.side = 0;
        this.tgt = null;
        this.follow = null;
      }
      const straight =
        Math.abs(T.lineK[m.at(i + look * 2)]) < 0.004 && Math.abs(T.lineK[m.at(i + look * 4)]) < 0.006;
      this.wantN =
        straight &&
        c.nitro > (this.wantN ? 0.02 : 0.45) &&
        this.r() < this.d.nitro + (this.wantN ? 1 : 0) &&
        this.v[m.at(i + look * 3)] > sp + 2;
    }
    if (this.follow && !st.push) vCap = Math.max(8, this.follow.vf + 1);
    const line = m.line[m.at(i + look + 2)] + Math.sin(this.t * 0.35 + this.wander) * 0.5;
    this.off = lerp(this.off, this.tgt == null ? line : this.tgt, 1 - Math.exp(-dt * 2.6));
    const p = m.point(
      L.s + 7 + sp * 0.42,
      clamp(this.off, -L.hw - T.sh * 0.3 + 1, L.hw + T.sh * 0.3 - 1),
      this.q,
    );
    let e = angDiff(Math.atan2(p.x - c.x, p.z - c.z), c.drift ? Math.atan2(c.vx, c.vz) : c.h);
    if (this.mist > 0) e += this.err;
    const cs = this.d.corner * st.corner * (this.mist > 0 ? 1.1 : 1),
      a = m.at(i + 2),
      vT = Math.min(vCap, Math.min(this.v[a], this.v[m.at(a + Math.round((sp * 0.1) / st.late))]) * cs);
    inp.steer = clamp(e * 3.4, -1, 1);
    inp.gas = sp < vT ? 1 : sp < vT + 1.5 ? 0.35 : 0;
    inp.brake = sp > vT + 2.5 ? clamp((sp - vT) / 9, 0.25, 1) : 0;
    inp.nitro = this.wantN && !c.drift;
    // drift the long tight ones
    const kk = T.lineK[m.at(i + Math.round(look * 0.8))],
      long = Math.sign(T.lineK[m.at(i + look + 9)]) === Math.sign(kk) && Math.abs(kk) > 0.012;
    if (!c.drift) inp.drift = long && sp > 21 && e * Math.sign(kk) > 0.1 && c.p.drift > 0.7 && !this.side;
    else {
      const x = e * c.drift;
      inp.drift = x > -0.03 && c.driftT < 4 && Math.abs(kk) > 0.006;
      inp.steer = clamp(c.drift * (x * 5 - 0.35), -1, 1);
    }
    // wedged or facing the wrong way: put it back on the road
    const wrong = Math.abs(angDiff(c.h, Math.atan2(L.tx, L.tz))) > 2;
    this.stuck = sp < 3 || wrong ? this.stuck + dt : 0;
    if (this.stuck > 2.2 && this.t > 3) {
      this.stuck = 0;
      c.place(c.s, clamp(L.lat, -2, 2), 8);
      c.ghost = 1.5;
    }
  }
}

// Gentle steering help for phones: straightens you on the road when you let go, and leans you off the edge. Never drives for you.
export function assist(car, steer, amount = 1) {
  const L = car.loc,
    m = car.track.main;
  if (car.path || car.air || car.speed < 8 || car.drift) return steer;
  const q = m.point(L.s + 6 + car.speed * 0.45, clamp(L.lat, -L.hw + 1.6, L.hw - 1.6)),
    dir = angDiff(car.h, q.heading);
  if (Math.abs(dir) > 1.2) return steer;
  const e = angDiff(Math.atan2(q.x - car.x, q.z - car.z), car.h),
    edge = clamp((Math.abs(L.lat) - L.hw + 2.2) / 2, 0, 1) * -Math.sign(L.lat) * 0.25;
  const w = Math.abs(steer) < 0.05 ? 0.72 : 0.22 * (Math.sign(e) === Math.sign(steer) ? 1 : 0.5);
  return clamp(steer + (clamp(e * 2.6, -1, 1) * w + edge) * amount, -1, 1);
}
