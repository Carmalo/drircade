// Plays every career mission with keyboard-style and phone-style input. A mission passes when the stand-in player beats it within 6 tries.
import test from 'node:test';
import assert from 'node:assert';
import { play, MISSIONS } from './pilot.js';
for (const m of MISSIONS)
  for (const style of ['computer', 'mobile'])
    test(`${m.id} ${m.name} (${style})`, () => {
      const n = m.id === '5-6' ? 5 : m.chapter - 1,
        ups = { engine: n, tyres: n, brakes: n, nitro: n, weight: n },
        vehicle = m.vehicle || ['hatch', 'hatch', 'rally', 'muscle', 'super'][n]; // what a player usually has by then; the finale expects a finished car
      for (let seed = 1; seed <= 6; seed++)
        if (
          play(
            { mode: m.mode, map: m.map, vehicle, laps: m.laps, diff: m.diff, missionId: m.id },
            { style, ups: m.vehicle ? {} : ups, seed, level: 1 + m.chapter * 3 },
          ).ok
        )
          return;
      assert.fail('not beaten in 6 tries');
    });
