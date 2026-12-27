// Arcade vehicle model, stepped at a fixed 60 Hz (see session.js), so it plays the same at any frame rate.
// Grip driving: heading leads, tyres pull the velocity round until they run out of grip.
// Drift: the velocity turns at a rate you control with the wheel, and the nose hangs inside it by a slip angle.
import { clamp, lerp, angDiff } from '../world/noise.js';
import { muFor } from '../world/track.js';
export const STEP = 1 / 60;
const G = 24; // heavier than real gravity so jumps stay short and punchy

export class Car {
  constructor(track, def, phys, dims) {
    this.track = track;
    this.def = def;
    this.p = phys;
    this.dims = dims || { len: 4.3, wid: 1.85, hei: 1.4 };
    this.x = this.y = this.z = this.vx = this.vz = this.vy = 0;
    this.h = 0;
    this.steer = 0;
    this.air = false;
    this.airT = 0;
    this.nitro = 0.35;
    this.nitroOn = false;
    this.boost = 0;
    this.drift = 0;
    this.slip = 0;
    this.driftT = 0;
    this.draft = 0;
    this.spin = 0;
    this.path = 0;
    this.loc = { i: 0 };
    this.cutLoc = { i: 0 };
    this.gnd = {};
    this.pitch = this.roll = 0;
    this.gp = this.gr = 0;
    this.lean = 0;
    this.dive = 0;
    this.wheelRot = 0;
    this.accF = 0;
    this.accL = 0;
    this.speed = 0;
    this.vf = 0;
    this.vl = 0;
    this.gear = 1;
    this.rpm = 0.2;
    this.ghost = 0;
    this.hitCd = 0;
    this.events = [];
    this.in = { steer: 0, gas: 0, brake: 0, drift: false, nitro: false };
    this.scan = 0;
    this.prev = {};
    this.power = 1;
    this.wedge = 0;
    this.shoveT = 0;
  }
  place(s, lat, speed = 0) {
    const q = this.track.main.point(s, lat);
    this.x = q.x;
    this.y = q.y;
    this.z = q.z;
    this.h = q.heading;
    this.vx = q.tx * speed;
    this.vz = q.tz * speed;
    this.vy = 0;
    this.steer = 0;
    this.slip = this.drift = this.spin = 0;
    this.path = 0;
    this.track.main.locate(this.x, this.z, -1, this.loc);
    this.cutLoc.i = -1;
    this.air = false;
    this.ground(1 / 60);
    this.vy = 0;
    this.snap();
  }
  snap() {
    const p = this.prev;
    p.x = this.x;
    p.y = this.y;
    p.z = this.z;
    p.h = this.h;
    p.pitch = this.pitch;
    p.roll = this.roll;
    p.lean = this.lean;
    p.dive = this.dive;
    p.steer = this.steer;
    p.wheelRot = this.wheelRot;
  }
  emit(type, v, x, z) {
    this.events.push({ type, v, x, z });
  }

  step(dt) {
    this.snap();
    const p = this.p,
      inp = this.in,
      trk = this.track,
      g = this.gnd;
    this.hitCd = Math.max(0, this.hitCd - dt);
    this.ghost = Math.max(0, this.ghost - dt);
    this.shoveT = Math.max(0, this.shoveT - dt);
    // wheel: quick to turn, quicker to straighten
    const rate = Math.abs(inp.steer) < Math.abs(this.steer) || inp.steer * this.steer < 0 ? 9 : 5.5;
    this.steer += clamp(inp.steer - this.steer, -rate * dt, rate * dt);
    let fx = Math.sin(this.h),
      fz = Math.cos(this.h),
      vf = this.vx * fx + this.vz * fz,
      vl = this.vx * fz - this.vz * fx;
    const v0f = vf,
      v0l = vl,
      spd = Math.hypot(this.vx, this.vz);
    const mu = this.air ? 0 : muFor(p, g),
      grip = p.grip * mu;

    // nitro
    const want = inp.nitro && this.nitro > (this.nitroOn ? 0 : 0.08) && vf > 4 && !this.air;
    if (want && !this.nitroOn) this.emit('nitro', 1);
    this.nitroOn = want;
    if (want) this.nitro = Math.max(0, this.nitro - dt / (2.7 * p.tank));
    this.boost = lerp(this.boost, want ? 1 : 0, 1 - Math.exp(-dt * (want ? 8 : 2.2)));
    const top =
      (p.top / 3.6) *
      this.power *
      (1 + 0.17 * this.boost + 0.055 * this.draft) *
      (1 - 0.1 * (1 - mu) * (this.air ? 0 : 1));

    // engine and brakes
    let a = 0;
    const thr = inp.gas;
    if (!this.air) {
      if (vf < 0 && thr > 0) a = 26 * thr;
      else
        a +=
          thr *
            p.accel *
            this.power *
            Math.max(-0.6, 1 - Math.pow(Math.max(0, vf) / top, 2.4)) *
            (0.55 + 0.45 * mu) +
          (want ? p.nitro * Math.max(0, 1 - vf / (top * 1.02)) + p.nitro * 0.25 * (vf < top ? 1 : 0) : 0) +
          this.draft * 1.6 * (vf < top ? 1 : 0);
      if (inp.brake > 0)
        a +=
          vf > 1
            ? -p.brake * (0.35 + 0.65 * mu) * inp.brake
            : thr > 0.1
              ? 0
              : -9 * inp.brake * (vf > -11 ? 1 : 0);
      a -= vf * (thr > 0 ? 0.004 : 0.055) + (thr > 0 ? 0 : Math.sign(vf) * Math.min(Math.abs(vf) * 2, 1.4));
      if (vf > top) a -= (vf - top) * 1.3;
      const rough = g.off ? 0.055 * (1 - 0.8 * clamp((p.loose || 0) + 0.15, 0, 1)) : 0;
      a -= vf * (rough + g.puddle * 0.022);
      a -= 6.5 * (this.gp || 0) * (vf > 0 ? 1 : 0.4); // hills
    }
    vf += a * dt;

    // steering
    const sp = Math.abs(vf),
      wantsDrift = inp.drift && !this.air && vf > 13;
    if (wantsDrift && !this.drift && Math.abs(inp.steer) > 0.25) {
      this.drift = Math.sign(inp.steer);
      this.driftT = 0;
      this.slip = angDiff(this.h, Math.atan2(this.vx, this.vz));
      this.emit('driftStart', 1);
    }
    if (this.drift && (!inp.drift || vf < 9 || this.air || Math.abs(this.spin) > 1.2)) {
      this.emit('driftEnd', this.driftT);
      this.drift = 0;
    }
    if (this.drift) {
      this.driftT += dt;
      const d = this.drift,
        into = clamp(this.steer * d, -1, 1); // 1 = pulling into the bend, -1 = counter-steer
      const maxSlip = (0.3 + 0.16 * p.drift) * (1.12 - 0.12 * mu),
        slipT = d * maxSlip * (0.78 + 0.42 * into) * (1 + 0.12 * inp.brake);
      this.slip = lerp(this.slip, slipT, 1 - Math.exp(-dt * 5.2));
      const w = d * (0.52 + 0.56 * into) * Math.min((grip * 1.12) / Math.max(10, spd), p.turn * 0.95);
      let dir = Math.atan2(this.vx, this.vz) + w * dt,
        v = Math.max(0, Math.hypot(vf, vl) - (1.1 + Math.abs(this.slip) * 4.2) * dt * (thr > 0 ? 1 : 2.2));
      if (Math.hypot(vf, vl) < 0.1) dir = this.h;
      this.vx = Math.sin(dir) * v;
      this.vz = Math.cos(dir) * v;
      this.h = dir + this.slip;
      this.nitro = Math.min(
        1,
        this.nitro +
          ((dt * 0.17 * p.charge) / p.tank) *
            Math.min(1.4, Math.abs(this.slip) / 0.38) *
            Math.min(1, spd / 30),
      );
    } else {
      const lim = (grip * 1.04) / Math.max(6, sp),
        base = (p.turn * Math.min(1, sp / 8)) / (1 + (sp / 62) ** 2 * 0.55);
      let yaw =
        this.steer *
        (this.air ? 0.25 : 1) *
        (this.air ? p.turn * 0.5 : Math.min(base, lim * 1.12)) *
        (vf < -0.5 ? -1 : 1);
      if (inp.brake > 0.5 && sp > 20) yaw *= 1.08; // trail-braking helps the nose in
      this.h += (yaw + this.spin) * dt;
      fx = Math.sin(this.h);
      fz = Math.cos(this.h);
      const wx = this.vx + (vf - v0f) * Math.sin(this.h),
        wz = this.vz + (vf - v0f) * Math.cos(this.h);
      vf = wx * fx + wz * fz;
      vl = wx * fz - wz * fx;
      const loose = p.slide * Math.abs(this.steer) * thr * clamp(sp / 30, 0, 1),
        hold = grip * (1.55 - 0.75 * loose) * (this.shoveT > 0 ? 0.5 : 1);
      const kill = clamp(vl * (1 - Math.exp(-dt * 11)), -hold * dt, hold * dt);
      vl -= kill;
      if (Math.abs(vl) > 2) vf += Math.sign(vf) * Math.abs(kill) * 0.35;
      this.vx = fx * vf + fz * vl;
      this.vz = fz * vf - fx * vl;
      this.slip = lerp(this.slip, Math.atan2(vl, Math.max(4, Math.abs(vf))) * -1, 0.3);
    }
    this.spin *= Math.exp(-dt * 4);

    // move
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    this.ground(dt);
    fx = Math.sin(this.h);
    fz = Math.cos(this.h);
    this.vf = this.vx * fx + this.vz * fz;
    this.vl = this.vx * fz - this.vz * fx;
    this.speed = Math.hypot(this.vx, this.vz);
    this.accF = lerp(this.accF, (this.vf - v0f) / dt, 0.15);
    const latA = this.drift ? this.drift * grip * 0.8 : this.steer * Math.min(grip, p.turn * sp);
    this.accL = lerp(this.accL, latA, 0.12);
    const roll = clamp(this.accL * 0.0042 * p.com, -0.16, 0.16);
    this.lean = lerp(this.lean, this.def.id === 'bike' ? -clamp(this.accL / 26, -1, 1) * 0.72 : roll, 0.16);
    this.dive = lerp(this.dive, clamp(-this.accF * 0.0022 * (0.6 + p.com), -0.07, 0.07), 0.14);
    this.wheelRot += this.vf * dt;
    this.gearbox(thr, dt);
  }
  ground(dt) {
    const trk = this.track,
      m = trk.main,
      L = this.loc,
      C = this.cutLoc;
    m.locate(this.x, this.z, L.i, L);
    const lim = L.hw + trk.sh - this.dims.wid * 0.5;
    let use = L,
      pi = 0;
    if (trk.cut) {
      if (this.path === 1 || Math.abs(L.lat) > L.hw * 0.5) {
        trk.cut.locate(this.x, this.z, this.path === 1 ? C.i : -1, C);
      } else C.i = -1;
      const inCut = C.i >= 0 && C.over < 2 && Math.abs(C.lat) < C.hw + 2 - this.dims.wid * 0.4,
        inMain = Math.abs(L.lat) <= lim;
      if (inMain) {
        this.path = 0;
      } else if (inCut || this.path === 1) {
        if (this.path === 0) this.emit('cutIn', 1);
        this.path = 1;
        use = C;
        pi = 1;
        const s = (trk.cut.from + (C.s / trk.cut.len) * trk.cut.span) % m.len;
        L.i = m.at(Math.round(s / m.ds));
        L.s = s;
        m.locate(this.x, this.z, L.i, L);
        L.s = s;
      }
    }
    const e = pi ? C.hw + 2 - this.dims.wid * 0.4 : lim;
    if (Math.abs(use.lat) > e) {
      // wall
      const sd = Math.sign(use.lat),
        nx = use.tz * sd,
        nz = -use.tx * sd,
        over = Math.abs(use.lat) - e;
      this.x -= nx * over;
      this.z -= nz * over;
      use.lat = sd * e;
      const vn = this.vx * nx + this.vz * nz;
      if (vn > 0) {
        const vt = this.vx * use.tx + this.vz * use.tz,
          keep = 1 - clamp(vn / 60, 0, 0.45) - 0.006,
          back = vn > 5 ? 0.28 : 0.05;
        this.vx = use.tx * vt * keep - nx * vn * back;
        this.vz = use.tz * vt * keep - nz * vn * back;
        const along = Math.atan2(use.tx * Math.sign(vt || 1), use.tz * Math.sign(vt || 1));
        if (Math.abs(vt) > 3)
          this.h += clamp(angDiff(along, this.h), -0.5, 0.5) * clamp(0.12 + vn * 0.03, 0, 0.6);
        this.emit(
          'scrape',
          Math.abs(vt),
          this.x + nx * this.dims.wid * 0.5,
          this.z + nz * this.dims.wid * 0.5,
        );
        if (vn > 6 && this.hitCd <= 0) {
          this.hitCd = 0.7;
          this.emit('hit', vn, this.x + nx * this.dims.wid * 0.5, this.z + nz * this.dims.wid * 0.5);
          this.drift = 0;
        }
      }
    }
    trk.ground(pi, use.s, use.lat, use.hw, this.gnd);
    const gy = use.y;
    // vertical: follow the road, leave it over crests
    if (this.air) {
      this.vy -= G * dt;
      this.y += this.vy * dt;
      this.airT += dt;
      if (this.y <= gy) {
        if (this.airT > 0.25) this.emit('land', -this.vy);
        this.y = gy;
        this.air = false;
        this.airT = 0;
        this.vy = 0;
      }
    } else {
      const vy = (gy - this.y) / dt;
      if (vy < this.vy - G * dt * 2.2 && this.vy > 1.5) {
        this.air = true;
        this.airT = 0;
        this.vy -= G * dt;
        this.y += this.vy * dt;
      } else {
        this.vy = clamp(vy, -30, 14);
        this.y = gy;
      }
    }
    const P = pi ? trk.cut : m,
      i = use.i,
      along = Math.sin(this.h) * use.tx + Math.cos(this.h) * use.tz,
      side = Math.cos(this.h) * use.tx - Math.sin(this.h) * use.tz,
      sl = P.slope[i],
      bk = P.bank[i];
    const tp = this.air
        ? clamp(this.vy * 0.02, -0.25, 0.2)
        : sl * along + bk * (Math.sin(this.h) * use.tz - Math.cos(this.h) * use.tx),
      tr = this.air ? 0 : bk * (Math.cos(this.h) * use.tz + Math.sin(this.h) * use.tx) + sl * side;
    this.gp = lerp(this.gp, sl * along, 0.3);
    this.pitch = lerp(this.pitch, Math.atan(tp), this.air ? 0.05 : 0.25);
    this.roll = lerp(this.roll, Math.atan(tr), 0.25);
    this.use = use;
  }
  gearbox(thr, dt) {
    const top = this.p.top / 3.6,
      n = this.def.id === 'semi' ? 8 : 6,
      f = Math.abs(this.vf) / top,
      bands = g => Math.pow(g / n, 0.85);
    let g = this.gear;
    if (f > bands(g) * 0.985 && g < n) {
      g++;
      this.emit('shift', g);
    } else if (g > 1 && f < bands(g - 1) * 0.86) g--;
    this.gear = g;
    const lo = g === 1 ? 0 : bands(g - 1) * 0.72,
      r = clamp((f - lo) / (bands(g) - lo), 0, 1),
      t = 0.18 + 0.8 * r;
    this.rpm = lerp(
      this.rpm,
      this.air ? 0.98 : Math.max(t, thr * (g === 1 ? 0.42 : 0.2)),
      1 - Math.exp(-dt * 14),
    );
  }
  // progress along the main road in metres (used for positions and laps)
  get s() {
    return this.loc.s;
  }
}

// Vehicles against each other: two or three discs along the body, impulse weighted by mass so trucks shove hatchbacks.
export function collide(a, b) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    reach = (a.dims.len + b.dims.len) / 2;
  if (dx * dx + dz * dz > reach * reach || Math.abs(a.y - b.y) > 2.5 || a.ghost > 0 || b.ghost > 0) return 0;
  const discs = c => {
    const r = c.dims.wid * 0.52,
      n = Math.max(2, Math.ceil(c.dims.len / (r * 2.2))),
      o = [];
    for (let i = 0; i < n; i++) o.push((i / (n - 1) - 0.5) * (c.dims.len - 2 * r));
    return [r, o];
  };
  const [ra, oa] = (a.discs ||= discs(a)),
    [rb, ob] = (b.discs ||= discs(b)),
    afx = Math.sin(a.h),
    afz = Math.cos(a.h),
    bfx = Math.sin(b.h),
    bfz = Math.cos(b.h);
  let deep = 0,
    nx = 0,
    nz = 0,
    ao = 0,
    bo = 0;
  for (const i of oa)
    for (const j of ob) {
      const ex = dx + bfx * j - afx * i,
        ez = dz + bfz * j - afz * i,
        d = Math.hypot(ex, ez),
        pen = ra + rb - d;
      if (pen > deep) {
        deep = pen;
        nx = d > 0.01 ? ex / d : 1;
        nz = d > 0.01 ? ez / d : 0;
        ao = i;
        bo = j;
      }
    }
  if (!deep) return 0;
  const ma = Math.pow(a.p.mass, 0.85),
    mb = b.solid ? 1e9 : Math.pow(b.p.mass, 0.85),
    ia = 1 / ma,
    ib = 1 / mb,
    t = ia + ib;
  a.x -= (nx * deep * ia) / t;
  a.z -= (nz * deep * ia) / t;
  b.x += (nx * deep * ib) / t;
  b.z += (nz * deep * ib) / t;
  const rv = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
  if (rv <= 0) return 0.01;
  const j = (rv * 1.35) / t;
  a.vx -= nx * j * ia;
  a.vz -= nz * j * ia;
  b.vx += nx * j * ib;
  b.vz += nz * j * ib;
  const ca = afz * nx - afx * nz,
    cb = bfz * nx - bfx * nz;
  a.spin = clamp(a.spin - ca * ao * j * ia * 0.09, -1.6, 1.6);
  b.spin = clamp(b.spin + cb * bo * j * ib * 0.09, -1.6, 1.6);
  if (rv > 3) {
    a.shoveT = Math.max(a.shoveT, ((0.35 * ia) / t) * 2);
    b.shoveT = Math.max(b.shoveT, ((0.35 * ib) / t) * 2);
  }
  const px = a.x + afx * ao + nx * ra,
    pz = a.z + afz * ao + nz * ra;
  a.emit('bump', rv, px, pz);
  b.emit('bump', rv, px, pz);
  for (const [c, m] of [
    [a, ia],
    [b, ib],
  ])
    if (((rv * m) / t) * 1.35 > 4.5 && c.hitCd <= 0) {
      c.hitCd = 0.8;
      c.emit('hit', ((rv * m) / t) * 1.35, px, pz);
    }
  return rv;
}
