import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../src/repair/gadget.ts';
import { GADGETS, GADGET_IDS } from '../src/repair/gadgets.ts';
import * as S from '../src/repair/soft.ts';

/** Does exactly what the hint says, the way the bench would allow it. */
export function follow(s: G.GadgetState, limit = 400) {
  const g = G.def(s), by = (n: string) => g.kinds.find(k => G.nameOf(s, k) === n)!, log: string[] = [];
  for (let i = 0; i < limit; i++) {
    const h = G.nextHint(s, true); log.push(h); let m: RegExpMatchArray | null;
    const stuck = () => assert.fail(`${s.model}: ${log.slice(-5).join(' | ')}`);
    if (/^Looks done/.test(h)) return log;
    if (/bridge the capacitor/.test(h)) { assert.ok(G.reachable(s, g.hazard!)); s.charged = false; }
    else if ((m = h.match(/^Driver: take out the (.+) screws/))) { const k = by(m[1]); for (const o of g.slots) if (o.part === k) { assert.ok(G.slotReachable(s, o)); const c = G.screwIn(s, o.id); if (c) { c.at = { k: 'mat', x: 0, z: 0 }; c.torque = 0; c.depth = 1; } } }
    else if ((m = h.match(/^Driver: (.+) screws, /))) { const k = by(m[1]); for (const o of g.slots) if (o.part === k) { assert.ok(G.slotReachable(s, o), h); let c = G.screwIn(s, o.id) ?? s.screws.find(q => q.at.k === 'mat' && q.len === o.len) ?? stuck(); c!.at = { k: 'slot', id: o.id }; c!.torque = 0.8; c!.depth = 0; } }
    else if (/ease open the clips/.test(h)) s.clips.fill('open');
    else if (/press the clips shut/.test(h)) s.clips = s.clips.map(c => c === 'broken' ? c : 'shut');
    else if ((m = h.match(/^Hand: lift the (.+) (off|out)\.$/))) { const p = G.fitted(s, by(m[1]))!; assert.equal(G.removeBlock(s, p), null, `${s.model} ${h}`); p.at = 'bench'; }
    else if ((m = h.match(/^Spudger: unplug the (.+)\.$/))) { const k = by(m[1]); assert.ok(G.plugReachable(s, k), h); assert.equal(G.setPlug(s, k, false), 'ok', h); }
    else if ((m = h.match(/^Hand: press the (.+) connector home/))) { const k = by(m[1]); assert.ok(G.plugReachable(s, k), h); assert.equal(G.setPlug(s, k, true), 'ok', h); }
    else if (/^Iron/.test(h)) { const j = g.joints.find(q => !s.joints[q.id].ok)!; assert.ok(G.jointReachable(s, j)); s.joints[j.id].ok = true; }
    else if (/^Brush/.test(h)) { const d = g.spots.find(q => s.dirt[q.id] > 0)!; assert.ok(G.spotReachable(s, d)); s.dirt[d.id] = 0; }
    else if ((m = h.match(/^Fit a new (.+)\. Spares/))) G.addSpare(s, by(m[1]));
    else if ((m = h.match(/^Hand: put the (.+?) (in|back|back on)\.$/))) { const p = s.parts.find(q => q.kind === by(m![1]) && q.at === 'bench' && !q.dead) ?? stuck(); assert.equal(G.installBlock(s, p!), null, h); G.installPart(s, p!); }
    else if (/Device link/.test(h)) { const f = s.soft, id = S.todo(f)[0].id; if (id === 'bootloop') { S.run(f, 'backup'); S.run(f, 'reinstall'); } else if (id === 'restore') S.run(f, 'restore'); else if (id === 'virus') S.run(f, 'scan'); else if (id === 'full') S.run(f, 'clean'); else if (id === 'outdated') { if (S.opBlock(f, 'update')) S.run(f, 'clean'); S.run(f, 'update'); } else if (id === 'jailbreak') S.jailbreak(f, true); else stuck(); }
    else stuck();
  }
  assert.fail(`${s.model} never finished: ${log.slice(-6).join(' | ')}`);
}

test('every fault on every device shows up in a bench test and can be fixed by following the hints', () => {
  let n = 0;
  for (const id of GADGET_IDS) {
    const all = [...G.faultsOf(id), ...GADGETS[id].soft];
    for (const a of all) for (const b of all) { // alone, and every pair
      const faults = a === b ? [a] : [a, b], s = G.newGadget(faults, id);
      assert.equal(G.repaired(s), false, `${id} ${faults} looks fine`); assert.ok(G.test(s).rows.some(r => !r[2]));
      follow(s); n++;
      assert.ok(G.repaired(s), `${id} ${faults} not repaired: ${JSON.stringify(G.test(s).rows.filter(r => !r[2]))}`);
      assert.deepEqual(G.assemblyIssues(s), [], `${id} ${faults}`); assert.deepEqual(s.mistakes, []);
    }
  }
  assert.ok(n > 500, String(n));
});

test('a healthy device passes, and nothing overlaps inside it', () => {
  for (const id of GADGET_IDS) {
    const s = G.newGadget([], id), g = GADGETS[id]; assert.ok(G.repaired(s), id); assert.deepEqual(G.assemblyIssues(s), []);
    const ps = Object.values(g.parts).filter(p => p.id !== 'lid');
    for (const a of ps) {
      assert.ok(a.out || a.y + a.h <= g.body.h + 0.2, `${id} ${a.id} sticks out`);
      for (const b of ps) if (a.id < b.id) assert.ok(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 - 0.5 || Math.abs(a.z - b.z) >= (a.l + b.l) / 2 - 0.5 || a.y >= b.y + b.h - 0.2 || b.y >= a.y + a.h - 0.2, `${id}: ${a.id} runs through ${b.id}`);
    }
  }
});

test('mistakes: live plugs, bent pins, loose screws', () => {
  const s = G.newGadget([], 'laptop'); s.parts.find(p => p.kind === 'lid')!.at = 'bench';
  assert.equal(G.setPlug(s, 'fan', false), 'live'); assert.ok(G.fitted(s, 'fan')!.dead); assert.deepEqual(s.mistakes, ['live']);
  assert.equal(G.setPlug(s, 'pack', false), 'ok'); assert.equal(G.setPlug(s, 'wifi', false), 'ok');
  assert.match(G.removeBlock(s, G.fitted(s, 'board')!)!, /in the way/);
  const m = G.newGadget([], 'wave'); assert.ok(m.charged); m.parts.find(p => p.kind === 'lid')!.at = 'held'; G.addSpare(m, 'fuse');
  const back = G.settle(m); assert.equal(back.parts.find(p => p.kind === 'lid')!.at, 'bench'); assert.ok(!back.parts.some(p => p.at === 'held'));
  assert.match(G.measure(G.newGadget(['dead:fuse'], 'wave'), { id: 'fuse', kind: 'fuse', at: 'slot', x: 0, z: 0, yaw: 0, dead: true }), /blown/);
});
