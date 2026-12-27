// A race from grid to flag. Everything here runs on the fixed 60 Hz step; drawing happens elsewhere and never changes the outcome.
// No three.js in here, so test/ can play whole races in Node.
import { Car, collide, STEP } from './physics.js';
import { Driver, racerNames, assist } from './ai.js';
import { Traffic } from './traffic.js';
import { vehicle, VEHICLES } from '../vehicles/stats.js';
import { tuned } from '../progress/upgrades.js';
import { mission, CHAPTERS } from '../progress/missions.js';
import { clamp, rng, angDiff } from '../world/noise.js';
import { lapEstimate } from '../world/track.js';
export const TRAFFIC_TIME = 90,
  ELIM = 20;
export const DIMS = {
  hatch: [3.9, 1.76, 1.48],
  rally: [4.1, 1.88, 1.5],
  muscle: [4.8, 1.94, 1.34],
  pickup: [5.4, 2.02, 1.85],
  bike: [2.15, 0.82, 1.5],
  van: [5.6, 2.05, 2.45],
  super: [4.5, 2.02, 1.14],
  semi: [10.6, 2.55, 3.8],
  roadster: [3.95, 1.67, 1.24],
  tuner: [4.5, 1.89, 1.34],
  brake: [4.7, 1.93, 1.38],
  coupe: [4.55, 1.9, 1.33],
  gt: [4.45, 1.97, 1.39],
  concept: [4.14, 2.13, 1.09],
};
const CAREER = ['hatch', 'rally', 'muscle', 'pickup', 'bike', 'van', 'super', 'semi'];
export const dimsOf = id => {
  const [len, wid, hei] = DIMS[id];
  return { len, wid, hei };
};

// Missions with a set vehicle come with race parts for that chapter, unless yours are better
export const lentParts = (m, ups = {}) => {
  if (!m?.vehicle) return ups || {};
  const o = {};
  for (const k of ['engine', 'tyres', 'brakes', 'nitro', 'weight'])
    o[k] = Math.max(ups?.[k] || 0, Math.min(4, m.chapter - 1));
  return o;
};

export class Session {
  // cfg: { mode, map, vehicle, laps, diff, missionId } · o: { track, ups, hazards, ghost, seed, input, assist, playerDriver }
  constructor(cfg, o) {
    Object.assign(this, { cfg, track: o.track, hz: o.hazards, o });
    this.r = rng(o.seed || Date.now() & 0xffff);
    this.m = cfg.missionId ? mission(cfg.missionId) : null;
    this.mode = cfg.mode;
    this.laps = cfg.mode === 'timetrial' ? 99 : cfg.laps || 3;
    const len = (this.len = this.track.main.len);
    this.phase = 'grid';
    this.count = 3.99;
    this.time = 0;
    this.over = false;
    this.toasts = [];
    this.stats = {
      drift: 0,
      near: 0,
      hits: 0,
      cleanLaps: 0,
      km: 0,
      nitro: 0,
      draft: 0,
      cut: false,
      score: 0,
    };
    this.driftPts = 0;
    this.mult = 1;
    this.idle = 0;
    this.combo = 0;
    this.lapStart = 0;
    this.lapHits = 0;
    this.best = null;
    this.rec = [];
    this.ghost = o.ghost || null;
    this.newBest = false;
    this.timeLeft = this.mode === 'traffic' ? TRAFFIC_TIME : null;
    this.elim = this.mode === 'elimination' ? ELIM + 4 : null;
    this.acc = 0;
    this.fx = null;
    const v = vehicle(cfg.vehicle),
      you = (this.you = new Car(
        this.track,
        v,
        tuned(v, (this.ups = lentParts(this.m, o.ups))),
        dimsOf(v.id),
      ));
    you.you = true;
    you.name = 'You';
    this.cars = [];
    this.drivers = [];
    const rivals = this.mode === 'race' || this.mode === 'elimination' ? 7 : 0,
      names = racerNames(rivals, (o.seed || 7) + 3),
      boss = this.m?.boss,
      st = ['clean', 'aggressive', 'risky'],
      tier = Math.min(7, 1 + Math.ceil((o.level || 1) / 3) + (cfg.diff || 0)),
      // career grids were balanced with the first eight vehicles, so only quick races bring the rest
      known = VEHICLES.filter(x => !this.m || CAREER.includes(x.id)),
      pool = known
        .slice(0, Math.max(3, this.m ? tier + 1 : 2 + tier * 2))
        .filter(x => x.id !== 'semi' || tier > 5);
    for (let i = 0; i < rivals; i++) {
      const isB = boss && i === 0,
        def = isB ? vehicle(boss) : i % 3 === 0 ? v : pool[Math.floor(this.r() * pool.length)],
        n = [0, 1, 1.9][cfg.diff || 0] + (isB ? 0.8 : 0),
        avg = Object.values(this.ups).reduce((a, b) => a + b, 0) / 5,
        lv = Math.min(5, n * 0.7 + (isB ? 0.5 : 0)),
        ups = { engine: lv, tyres: lv, brakes: lv, nitro: lv, weight: 0 },
        c = new Car(this.track, def, tuned(def, ups), dimsOf(def.id));
      c.name = isB ? CHAPTERS.find(q => q.id === this.m.chapter).boss : names[i];
      c.boss = !!isB;
      c.driver = new Driver(c, {
        diff: cfg.diff || 0,
        style: isB ? 'aggressive' : st[i % 3],
        seed: 11 + i * 7 + (o.seed || 0),
        boss: isB,
      });
      this.cars.push(c);
      this.drivers.push(c.driver);
    }
    if (rivals) {
      // your level does not change their speed, but slower classes get a little engine so mixed grids stay a race
      // Class balance, fixed at the grid: a van and a supercar on the same road get most of the gap closed. It never reacts to how you drive.
      const mine = lapEstimate(this.track, tuned(v));
      for (const c of this.cars)
        for (let k = 0; k < 2; k++) {
          const base = {
              ...tuned(c.def),
              top: c.p.top / (c.upTop ||= c.p.top / tuned(c.def).top),
              accel: c.p.accel / (c.upAcc ||= c.p.accel / tuned(c.def).accel),
              grip: c.p.grip / (c.upGrip ||= c.p.grip / tuned(c.def).grip),
            },
            f = clamp(1 + (lapEstimate(this.track, base) / mine - 1) * 0.85, 0.8, 1.25);
          c.p.top *= f;
          c.p.accel *= f * f;
          c.p.grip *= f * f;
          c.driver.v = this.track.speeds({ ...c.p, top: c.p.top * 1.1 });
        }
    }
    this.cars.splice(rivals ? Math.min(rivals, 5 + (cfg.diff || 0)) : 0, 0, you);
    this.field = this.cars.length;
    this.cars.forEach((c, i) => {
      const back = 9 + i * 9 + (i > 0 ? Math.max(0, c.dims.len - 5) : 0);
      c.place(len - back, i % 2 ? -2.6 : 2.6);
      if (
        this.mode === 'timetrial' ||
        this.mode === 'solo' ||
        this.mode === 'free' ||
        this.mode === 'traffic'
      )
        c.place(len - 12, 0);
      c.total = c.s - len;
      c.lastS = c.s;
      c.lap = 0;
    });
    this.traffic =
      this.mode === 'traffic'
        ? new Traffic(this.track, 15, 0.5, dimsOf)
        : this.mode === 'free'
          ? new Traffic(this.track, 8, 0.35, dimsOf)
          : null;
    this.bodies = [...this.cars, ...(this.traffic?.list || [])];
    this.rank();
  }
  toast(t, k = 'info', s) {
    this.toasts.push([t, k, s]);
  }
  advance(dt) {
    this.acc += Math.min(dt, 0.1);
    let n = 0;
    while (this.acc >= STEP && n < 7) {
      this.step(STEP);
      this.acc -= STEP;
      n++;
    }
    if (n === 7) this.acc = 0;
    return this.acc / STEP;
  }
  step(dt) {
    if (this.phase === 'grid') {
      this.count -= dt;
      for (const c of this.bodies) c.snap();
      this.you.rpm += ((this.o.input?.gas || 0) * 0.6 + 0.2 - this.you.rpm) * 0.1;
      this.hz?.step(dt, [], null);
      if (this.count <= 1) this.phase = 'go';
      return;
    }
    const you = this.you,
      inp = this.o.input;
    if (this.phase === 'go' && !this.over) this.time += dt;
    this.hz?.step(dt, this.cars, this.fx);
    if (this.over || !inp) {
      this.auto ||= new Driver(you, { diff: 1, seed: 5 });
      this.auto.car.power = 1;
      this.auto.update(dt, this.cars);
      if (this.over) {
        you.in.nitro = false;
        if (this.outYou) {
          you.in.gas = 0;
          you.in.brake = 1;
        }
      }
    } else {
      const i = you.in;
      i.gas = inp.gas;
      i.brake = inp.brake;
      i.drift = inp.drift;
      i.nitro = inp.nitro;
      i.steer = this.o.assist?.() ? assist(you, inp.steer) : inp.steer;
    }
    for (const d of this.drivers)
      if (!d.car.out) {
        d.update(dt, this.cars);
        const v = this.hz ? this.hz.caution(d.car) : 999;
        if (d.car.speed > v) {
          d.car.in.gas = 0;
          d.car.in.brake = clamp((d.car.speed - v) / 8, 0.3, 1);
        }
      }
    this.drafts(dt);
    for (const c of this.cars)
      if (!c.out || c.fade > 0) {
        if (c.out) {
          c.in.gas = 0;
          c.in.brake = 1;
          c.in.nitro = false;
          c.fade -= dt;
        }
        c.step(dt);
      }
    this.traffic?.step(dt, you, this.hz || { caution: () => 999 });
    const B = this.bodies;
    for (let i = 0; i < B.length; i++)
      for (let j = i + 1; j < B.length; j++) {
        const a = B[i],
          b = B[j];
        if (a.out || b.out || (a.traffic && b.traffic)) continue;
        const v = collide(a, b);
        if (v > 1 && (a === you || b === you)) {
          this.bumped = 1;
          (a === you ? b : a).near = 3;
        }
      }
    if (this.hz)
      for (const s of this.hz.solids)
        if (s.y > -50)
          for (const c of this.cars)
            if (!c.out) {
              if (collide(c, s) > 1 && c === you) this.bumped = 1;
            }
    this.progress(dt);
    this.score(dt);
    if (!this.over) this.rules(dt);
    for (const c of B)
      if (c.events.length) {
        const q = (c.fxq ||= []);
        if (q.length < 40) q.push(...c.events);
        c.events.length = 0;
      } // the drawing side reads fxq
  }
  drafts(dt) {
    for (const c of this.cars) {
      let on = 0;
      if (c.speed > 24) {
        const fx = Math.sin(c.h),
          fz = Math.cos(c.h);
        for (const o of this.bodies) {
          if (o === c || o.out) continue;
          const dx = o.x - c.x,
            dz = o.z - c.z,
            f = dx * fx + dz * fz,
            l = Math.abs(dx * fz - dz * fx);
          if (f > 4 && f < 26 && l < 1.1 + o.dims.wid * 0.4 && o.vx * fx + o.vz * fz > 15) {
            on = 1;
            break;
          }
        }
      }
      c.draft = clamp(c.draft + (on ? dt * 0.9 : -dt * 1.6), 0, 1);
      if (on) c.nitro = Math.min(1, c.nitro + dt * 0.035);
    }
  }
  progress() {
    const len = this.len;
    for (const c of this.cars) {
      let d = c.s - c.lastS;
      if (d > len / 2) d -= len;
      if (d < -len / 2) d += len;
      c.total += d;
      c.lastS = c.s;
      const lap = Math.floor(c.total / len);
      if (lap > c.lap) {
        c.lap = lap;
        if (c === this.you) this.lapDone();
        if (
          lap >= this.laps &&
          c.finish == null &&
          this.mode !== 'free' &&
          this.mode !== 'traffic' &&
          this.mode !== 'elimination'
        )
          c.finish = this.time;
      }
    }
    this.rank();
  }
  rank() {
    this.order = [...this.cars].sort(
      (a, b) =>
        (a.out ? 1 : 0) - (b.out ? 1 : 0) ||
        (a.out && b.out ? b.outAt - a.outAt : (a.finish ?? 1e9) - (b.finish ?? 1e9) || b.total - a.total),
    );
    this.place = this.order.indexOf(this.you) + 1;
  }
  lapDone() {
    const t = this.time - this.lapStart;
    if (this.lapHits === 0 && this.you.lap > 0) {
      this.stats.cleanLaps++;
      this.toast('Clean lap', 'good');
    }
    if (this.best == null || t < this.best) {
      this.best = t;
      if (this.mode === 'timetrial' && this.rec.length > 20) {
        const old = this.ghost?.t;
        this.lapRec = { t, d: this.rec.flat() };
        if (old == null || t < old) {
          this.beatGhost = old != null;
          this.ghost = this.lapRec;
          this.newGhost = true;
          this.toast(
            old ? `Your best, by ${(old - t).toFixed(2)}` : 'That one is your ghost now',
            'good',
            'unlock',
          );
        }
      }
    }
    this.lastLap = t;
    this.lapStart = this.time;
    this.lapHits = 0;
    this.rec = [];
    if (this.you.lap === this.laps - 1 && this.laps > 1 && this.laps < 50)
      this.toast('Last lap', 'info', 'lap');
    else if (!this.over) this.toast(`Lap ${this.fmt(t)}`, 'info', 'lap');
  }
  fmt(t) {
    return Math.floor(t / 60) + ':' + (t % 60).toFixed(2).padStart(5, '0');
  }
  score(dt) {
    const c = this.you,
      S = this.stats;
    S.km += (c.speed * dt) / 1000;
    if (c.nitroOn) S.nitro += dt;
    if (c.draft > 0.5) S.draft += dt;
    if (this.over) return;
    let hit = 0;
    for (const e of c.events) {
      if (e.type === 'hit') hit = Math.max(hit, e.v);
      if (e.type === 'cutIn' && !S.cut) {
        S.cut = true;
        this.toast('Shortcut', 'good');
      }
    }
    if (c.drift && !c.air) {
      this.driftPts += Math.abs(c.slip) * c.speed * dt * 3;
      this.mult = Math.min(5, 1 + Math.floor((this.driftHeld = (this.driftHeld || 0) + dt) / 1.6));
      this.idle = 0;
    } else if (this.driftPts > 0) {
      this.idle += dt;
      if (this.idle > 0.9) {
        const p = Math.round(this.driftPts * this.mult);
        S.drift += p;
        if (p > 250) this.toast(`Drift ${p.toLocaleString('en')}`, 'good');
        this.driftPts = 0;
        this.mult = 1;
        this.driftHeld = 0;
      }
    }
    if (hit) {
      S.hits++;
      this.lapHits++;
      if (this.driftPts > 60) this.toast('Lost it', 'bad');
      this.driftPts = 0;
      this.mult = 1;
      this.driftHeld = 0;
      this.combo = 0;
      if (this.mode === 'traffic') {
        this.timeLeft -= 3;
        this.toast('Crash. 3 seconds off', 'bad');
      }
    }
    // close passes: pass something fast and close without touching it
    const fx = Math.sin(c.h),
      fz = Math.cos(c.h);
    for (const o of this.bodies) {
      if (o === c || o.out) continue;
      o.near = Math.max(0, (o.near || 0) - dt);
      const dx = o.x - c.x,
        dz = o.z - c.z;
      if (dx * dx + dz * dz > 90 || o.near > 0) continue;
      const f = dx * fx + dz * fz,
        l = Math.abs(dx * fz - dz * fx) - (o.dims.wid + c.dims.wid) / 2,
        rv = Math.hypot(o.vx - c.vx, o.vz - c.vz);
      if (
        Math.abs(f) < 1.6 + o.dims.len * 0.25 &&
        l < 1.35 &&
        l > -0.1 &&
        rv > (o.traffic ? 11 : 9) &&
        c.speed > 18 &&
        !this.bumped
      ) {
        o.near = 3;
        S.near++;
        this.combo++;
        c.nitro = Math.min(1, c.nitro + 0.09);
        const p = 100 * Math.min(8, this.combo) + (o.on < 0 ? 100 : 0);
        if (this.mode === 'traffic') S.score += p;
        this.toast(this.mode === 'traffic' ? `Close +${p}` : 'Close', 'good', 'near');
      }
    }
    if (this.mode === 'traffic') S.score += Math.max(0, c.vf) * dt * (c.vf > 38 ? 1.4 : 0.7);
    this.bumped = 0;
    if (this.mode === 'timetrial') {
      this.recT = (this.recT || 0) + dt;
      if (this.recT >= 0.1 && c.lap >= 0) {
        this.recT = 0;
        this.rec.push([
          Math.round(c.x * 10) / 10,
          Math.round(c.y * 10) / 10,
          Math.round(c.z * 10) / 10,
          Math.round(angDiff(c.h, 0) * 100) / 100,
        ]);
      }
    }
    if (c.lap < 0) {
      this.lapStart = this.time;
      this.lapHits = 0;
    }
  }
  rules(dt) {
    const g = this.m?.goal;
    if (this.mode === 'elimination') {
      this.elim -= dt;
      const live = this.cars.filter(c => !c.out);
      if (this.elim <= 0) {
        this.elim = ELIM;
        const last = live.sort((a, b) => a.total - b.total)[0];
        last.out = true;
        last.outAt = this.time;
        last.fade = 2.5;
        this.toast(
          last === this.you ? 'You are out' : `${last.name} is out`,
          last === this.you ? 'bad' : 'info',
          'out',
        );
        if (last === this.you) {
          this.outYou = true;
          return this.end(false);
        }
        if (live.length === 2) return this.end(true);
        if (g?.type === 'survive' && live.length - 1 <= g.value) return this.end(true);
      }
    }
    if (this.mode === 'traffic') {
      this.timeLeft -= dt;
      if (this.timeLeft <= 0) {
        this.timeLeft = 0;
        return this.end(true);
      }
    }
    if (this.you.finish != null) return this.end(true);
    if (g && this.mode === 'solo' && g.type === 'time' && this.time > g.value + 25) return this.end(false);
  }
  goalNow() {
    const g = this.m?.goal,
      S = this.stats;
    if (!g) return null;
    switch (g.type) {
      case 'drift':
        return `${(S.drift + Math.round(this.driftPts * this.mult)).toLocaleString('en')} / ${g.value.toLocaleString('en')}`;
      case 'near':
        return `${S.near} / ${g.value}`;
      case 'score':
        return `${Math.round(S.score).toLocaleString('en')} / ${g.value.toLocaleString('en')}`;
      case 'clean':
        return `${S.hits} hit${S.hits === 1 ? '' : 's'}`;
      case 'time':
        return `${Math.max(0, g.value - this.time).toFixed(1)} s left`;
      case 'survive':
        return `${this.cars.filter(c => !c.out).length} running`;
      default:
        return null;
    }
  }
  end(ok) {
    if (this.over) return;
    this.over = true;
    this.endT = 0;
    if (this.driftPts > 0) {
      this.stats.drift += Math.round(this.driftPts * this.mult);
      this.driftPts = 0;
    }
    this.finished = ok;
    this.rank();
    if (this.mode === 'elimination' && ok)
      this.place = 1 + this.cars.filter(c => c !== this.you && !c.out && c.total > this.you.total).length;
  }
  result() {
    // rivals still on the road get an estimated time from their pace so far
    const S = this.stats,
      len = this.len;
    const rows = (this.mode === 'race' || this.mode === 'elimination' ? this.order : [this.you]).map(c => ({
      name: c.name,
      vehicle: c.def.id,
      number: c.number,
      paint: c.paint,
      you: c === this.you,
      out: !!c.out,
      time:
        this.mode === 'elimination'
          ? c.out
            ? c.outAt
            : null
          : (c.finish ??
            (c.total > 50
              ? this.time + (this.laps * len - c.total) / Math.max(15, c.total / Math.max(1, this.time))
              : null)),
    }));
    if (this.mode === 'race') rows.sort((a, b) => (a.time ?? 1e9) - (b.time ?? 1e9));
    return {
      cfg: this.cfg,
      finished: !!this.finished,
      place: this.place,
      field: this.field,
      time: this.time,
      bestLap: this.best,
      drift: Math.round(S.drift),
      near: S.near,
      hits: S.hits,
      cleanLaps: S.cleanLaps,
      score: Math.round(S.score),
      standings: rows,
      km: S.km,
      nitro: S.nitro,
      draft: S.draft,
      cut: S.cut,
    };
  }
}
// What an event pays
export function payout(r, cfg) {
  const d = 1 + (cfg.diff || 0) * 0.25,
    L = Math.sqrt((cfg.laps || 2) / 2);
  let c = 0,
    x = 0;
  if (cfg.mode === 'race') {
    c = r.finished ? [620, 440, 340, 260, 210, 170, 140, 120][r.place - 1] * d * L : 60;
    x = r.finished ? (420 - (r.place - 1) * 32) * d * L : 80;
  } else if (cfg.mode === 'elimination') {
    c = [650, 470, 340, 250, 190, 140, 100, 80][r.place - 1] * d;
    x = (430 - (r.place - 1) * 38) * d;
  } else if (cfg.mode === 'traffic') {
    c = Math.min(900, r.score * 0.055);
    x = Math.min(480, 120 + r.score * 0.03);
  } else if (cfg.mode === 'timetrial') {
    const n = Math.min(8, Math.floor(r.km / 2.4));
    c = n * 90;
    x = n * 95;
  } else if (cfg.mode === 'solo') {
    c = r.finished ? 120 : 30;
    x = r.finished ? 120 : 50;
  } else {
    c = Math.min(400, r.km * 22);
    x = Math.min(400, r.km * 24);
  }
  c += Math.min(500, r.drift * 0.05) + Math.min(400, r.near * 9) + r.cleanLaps * 60;
  x += Math.min(160, r.drift * 0.013) + Math.min(120, r.near * 3) + r.cleanLaps * 20;
  return { coins: Math.round(c / 5) * 5, xp: Math.round(x) };
}
export const points = r =>
  Math.round(
    r.drift +
      r.near * 150 +
      r.cleanLaps * 500 +
      r.score +
      (r.finished && ['race', 'elimination'].includes(r.cfg.mode)
        ? (r.field - r.place + 1) * 500 * (1 + (r.cfg.diff || 0) * 0.5)
        : 0),
  );
