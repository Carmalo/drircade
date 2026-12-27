// A stand-in player: reads the road like the AI does, but can only press what a keyboard or a phone can press, 0.12 s late.
import { Track } from '../src/world/track.js';
import { World } from '../src/world/build.js';
import { Hazards } from '../src/game/hazards.js';
import { MAPS } from '../src/maps/index.js';
import { Session } from '../src/game/session.js';
import { Driver } from '../src/game/ai.js';
import { STEP } from '../src/game/physics.js';
import { MISSIONS, goalMet } from '../src/progress/missions.js';
import { resolve } from '../src/gfx/quality.js';
const worlds = {};
const world = id =>
  (worlds[id] ||= (() => {
    const t = new Track(MAPS[id]);
    return { t, w: new World(t, { ...resolve('low'), density: 0 }) };
  })());
export function play(
  cfg,
  { style = 'computer', ups = {}, skill = 0.93, seed = 1, level = 1, max = 400 } = {},
) {
  const { t, w } = world(cfg.map),
    hz = new Hazards(t, w, {}),
    input = { steer: 0, gas: 0, brake: 0, drift: false, nitro: false },
    s = new Session(cfg, {
      track: t,
      hazards: hz,
      ups,
      input,
      seed,
      level,
      assist: () => style === 'mobile',
    });
  const d = new Driver(s.you, { diff: 2, style: 'clean', seed });
  s.you.power = 1;
  d.d.corner = skill;
  d.nextMist = 1e9;
  const drifter = s.m?.goal.type === 'drift',
    T = t;
  if (s.m?.goal.type === 'clean' || cfg.mode === 'traffic')
    d.d.corner = skill - (s.m?.goal.place ? 0.04 : 0.1);
  const q = [];
  let hits = {},
    k = 0;
  while (!s.over && s.time < max) {
    if (s.phase === 'go' && k++ % 2 === 0) {
      const save = { ...s.you.in };
      d.update(STEP * 2, s.bodies);
      const v = hz.caution(s.you);
      const o = { ...s.you.in };
      if (s.you.speed > v) {
        o.gas = 0;
        o.brake = 1;
      }
      if (drifter) {
        const c = s.you,
          m = T.main,
          kk = T.lineK[m.at(c.loc.i + 5 + Math.round(c.speed * 0.12))],
          sg = Math.sign(kk),
          p = m.point(c.loc.s + 9 + c.speed * 0.4, m.line[m.at(c.loc.i + 8)] * 0.6),
          a = Math.atan2(p.x - c.x, p.z - c.z),
          dir = Math.atan2(c.vx, c.vz);
        let e = a - (c.drift ? dir : c.h);
        e = Math.atan2(Math.sin(e), Math.cos(e));
        if (!c.drift) {
          if (Math.abs(kk) > 0.005 && c.speed > 17 && e * sg > 0.02) {
            o.drift = true;
            o.steer = sg;
          } else o.drift = false;
        } else {
          o.drift = Math.abs(kk) > 0.0035 && e * c.drift > -0.09;
          o.steer = e * c.drift > 0.07 ? c.drift : e * c.drift < 0.02 ? -c.drift : 0;
        }
      }
      Object.assign(s.you.in, save);
      q.push({
        steer: Math.abs(o.steer) > 0.3 ? Math.sign(o.steer) : 0,
        gas: style === 'mobile' ? (o.brake > 0.3 ? 0 : 1) : o.gas > 0.5 ? 1 : 0,
        brake: o.brake > 0.3 ? 1 : 0,
        drift: o.drift,
        nitro: o.nitro,
      });
      if (q.length > 4) Object.assign(input, q.shift());
    }
    s.step(STEP);
    for (const e of s.toasts.splice(0)) hits[e[0]] = (hits[e[0]] || 0) + 1;
  }
  return { ...s.result(), ok: s.m ? goalMet(s.m.goal, s.result()) : null };
}
export { MISSIONS };
