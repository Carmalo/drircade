import test from 'node:test';
import assert from 'node:assert';
import { Track } from '../src/world/track.js';
import { MAPS } from '../src/maps/index.js';
import { Car, collide, STEP } from '../src/game/physics.js';
import { Session } from '../src/game/session.js';
import { VEHICLES, vehicle } from '../src/vehicles/stats.js';
import { tuned } from '../src/progress/upgrades.js';
import { UNLOCKS, xpFor } from '../src/progress/unlocks.js';
import { play } from './pilot.js';
const mem = {};
globalThis.localStorage = {
  getItem: k => mem[k] ?? null,
  setItem: (k, v) => {
    mem[k] = String(v);
  },
  removeItem: k => delete mem[k],
};
const { Store } = await import('../src/progress/store.js');
const T = new Track(MAPS.coast);
const drive = fps => {
  const input = { steer: 0, gas: 1, brake: 0, drift: false, nitro: false },
    s = new Session(
      { mode: 'solo', map: 'coast', vehicle: 'hatch', laps: 1 },
      { track: T, hazards: null, ups: {}, input, seed: 1 },
    );
  let t = 0;
  while (t < 12 - 1e-9) {
    const f = Math.round(t * 30);
    input.steer = f > 120 && f < 150 ? 0.6 : 0;
    input.nitro = f > 200;
    s.advance(1 / fps);
    t += 1 / fps;
  }
  return s.you;
};
test('30 and 60 FPS give the same drive', () => {
  const a = drive(30),
    b = drive(60);
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 1.2, `${Math.hypot(a.x - b.x, a.z - b.z)} m apart`);
});
test('full tyre upgrade shortens the lap, full engine raises top speed', () => {
  const lap = ups => play({ mode: 'solo', map: 'coast', vehicle: 'hatch', laps: 1 }, { ups, seed: 2 }).time;
  const base = lap({});
  assert.ok(lap({ tyres: 5 }) < base - 1.2);
  assert.ok(lap({ engine: 5 }) < base - 1.2);
});
test('a truck shoves a hatchback, not the other way round', () => {
  const mk = id => {
    const c = new Car(T, vehicle(id), tuned(vehicle(id)), { len: 4, wid: 2, hei: 1.5 });
    c.place(100, 0);
    return c;
  };
  const a = mk('semi'),
    b = mk('hatch');
  b.x = a.x + Math.sin(a.h) * 3.5;
  b.z = a.z + Math.cos(a.h) * 3.5;
  a.vx = Math.sin(a.h) * 20;
  a.vz = Math.cos(a.h) * 20;
  collide(a, b);
  assert.ok(Math.hypot(b.vx, b.vz) > 18);
  assert.ok(Math.hypot(a.vx, a.vz) > 14);
});
test('shortcut on every map is drivable and shorter', () => {
  for (const id in MAPS) {
    const t = new Track(MAPS[id]),
      c = new Car(t, VEHICLES[0], tuned(VEHICLES[0]), { len: 3.9, wid: 1.76, hei: 1.5 });
    assert.ok(t.cut.len < t.cut.span - 40, id);
    c.place(t.cut.from - 45, 0, 18);
    let used = false,
      n = 0;
    const at = { i: -1 };
    for (; n < 60 * 60; n++) {
      t.cut.locate(c.x, c.z, -1, at);
      const nearCut = at.dist < 26 && at.over < 6,
        past = ((c.s - t.cut.to + t.main.len * 1.5) % t.main.len) - t.main.len / 2;
      if (used && past > 15 && past < 200) break;
      const q = nearCut ? t.cut.point(Math.min(t.cut.len, at.s + 11), 0) : t.main.point(c.s + 14, 0);
      const d = Math.atan2(q.x - c.x, q.z - c.z) - c.h;
      c.in.steer = Math.max(-1, Math.min(1, Math.atan2(Math.sin(d), Math.cos(d)) * 3));
      c.in.gas = c.speed < 17 ? 1 : 0;
      c.step(STEP);
      if (c.path) used = true;
    }
    assert.ok(used && n < 60 * 60, `${id} used:${used} n:${n}`);
  }
});
test('save survives a reload and an export/import round trip', () => {
  const s = new Store();
  s.data.coins = 5000;
  assert.ok(s.buyUpgrade('hatch', 'engine'));
  s.award({ coins: 10, xp: 5000, stats: { races: 1 }, missionId: '1-1' });
  const r = new Store();
  assert.equal(r.upgrades('hatch').engine, 1);
  assert.equal(r.missionState('1-1'), 'done');
  assert.equal(r.missionState('1-2'), 'open');
  const code = r.exportCode();
  r.reset();
  assert.equal(r.data.level, 1);
  assert.equal(r.importCode(code), null);
  assert.equal(r.upgrades('hatch').engine, 1);
  assert.ok(r.data.owned.length > 1);
  assert.match(r.importCode(code.slice(0, -4)), /code/);
});
test('something unlocks at every level up to 20', () => {
  for (let l = 2; l <= 20; l++)
    assert.ok(
      UNLOCKS.some(u => u.level === l),
      `level ${l}`,
    );
  assert.ok(xpFor(1) <= 900);
});

test('DRISAVE keeps progress, owns every vehicle and never runs out of coins', () => {
  const s = new Store();
  s.reset();
  s.data.missions['1-1'] = 1;
  assert.equal(s.importCode(' drisave '), null);
  assert.ok(s.data.missions['1-1'] && s.owns('concept') && s.owns('semi'));
  s.selectVehicle('concept');
  assert.equal(s.data.vehicle, 'concept');
  const before = s.data.coins;
  assert.ok(s.buyUpgrade('concept', 'engine'));
  assert.equal(s.data.coins, before);
  const other = new Store();
  assert.equal(other.importCode(s.exportCode()), null);
  assert.ok(other.owns('gt'));
  s.reset();
  assert.ok(!s.owns('concept') && s.data.coins === 500);
});

test('coins buy the next level and what comes with it', () => {
  const s = new Store();
  s.reset();
  assert.equal(s.buyLevel(), null); // 500 coins is not enough
  assert.equal(s.data.level, 1);
  s.data.coins = 10000;
  s.data.xp = 300;
  const c = s.levelPrice(2);
  assert.ok(s.buyLevel().some(u => u.id === 'desert'));
  assert.ok(s.unlocked('map', 'desert') && s.data.xp === 300 && s.data.coins === 10000 - c);
  const withCar = s.levelPrice(3);
  s.data.owned.push('rally');
  assert.ok(s.levelPrice(3) < withCar);
  s.data.coins = 1e7;
  while (s.buyLevel());
  assert.equal(s.data.level, 22);
  assert.ok(s.owns('concept') && s.levelPrice(23) === null);
  assert.equal(new Store().data.level, 22);
  s.reset();
});
