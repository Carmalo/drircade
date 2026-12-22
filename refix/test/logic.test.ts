import test from 'node:test';
import assert from 'node:assert/strict';
import { turnScrew, isProud, type Screw } from '../src/repair/fastener.ts';
import { slotById, SLOTS, type PartKind } from '../src/repair/layout.ts';
import * as M from '../src/repair/model.ts';
import { memoryKV, SaveStore, crc32 } from '../src/engine/save.ts';
import { boxAt, rayBox, resolveCapsule, supportBelow } from '../src/engine/collision.ts';

const firm = { dt: 1 / 60, pressure: 1, offset: 0, clutch: false };
const undo = (sc: Screw, id: string) => { for (let i = 0; i < 400; i++) if (turnScrew(sc, slotById(id), { ...firm, turns: -0.05 }) === 'out') return; assert.fail('never came out'); };
const drive = (sc: Screw, id: string, o = {}) => { for (let i = 0; i < 400; i++) { const e = turnScrew(sc, slotById(id), { ...firm, turns: 0.05, ...o }); if (e !== 'turn') return e; } return 'turn'; };
const pull = (s: M.PhoneState, kind: PartKind) => {
  for (const o of SLOTS.filter(o => o.part === kind)) { const c = M.screwIn(s, o.id)!; undo(c, o.id); c.at = { k: 'mat', x: 0, z: 0 }; }
  const p = M.fitted(s, kind)!;
  assert.equal(M.removeBlock(s, p), null); M.removePart(s, p); p.at = 'bench';
  return p;
};
const fit = (s: M.PhoneState, p: M.Part) => {
  assert.equal(M.installBlock(s, p), null); M.installPart(s, p);
  for (const o of SLOTS.filter(o => o.part === p.kind)) {
    const c = s.screws.find(c => c.at.k === 'mat' && c.len === o.len)!; c.at = { k: 'slot', id: o.id };
    assert.equal(drive(c, o.id), 'snug');
  }
};

test('full teardown, port swap and reassembly passes the bench test', () => {
  const s = M.newPhone();
  assert.deepEqual(M.testPhone(s), { boots: true, charge: 'unstable' });
  assert.match(M.removeBlock(s, M.fitted(s, 'cover')!)!, /4 screws/);
  for (const o of SLOTS.filter(o => o.part === 'cover')) { const c = M.screwIn(s, o.id)!; undo(c, o.id); c.at = { k: 'mat', x: 0, z: 0 }; }
  assert.match(M.removeBlock(s, M.fitted(s, 'cover')!)!, /clips/);
  s.clips.fill('open');
  const cover = M.fitted(s, 'cover')!; M.removePart(s, cover); cover.at = 'bench';
  const plate = pull(s, 'plate');
  assert.equal(M.setConn(s, 'battery', false), 'ok');
  assert.equal(M.setConn(s, 'flex', false), 'ok');
  const speaker = pull(s, 'speaker'), old = pull(s, 'port');
  assert.equal(old.port!.torn, false);
  fit(s, M.addPort(s, 0, 0)); fit(s, speaker);
  assert.equal(M.setConn(s, 'flex', true), 'ok');
  assert.equal(M.setConn(s, 'battery', true), 'ok');
  fit(s, plate); fit(s, cover);
  assert.match(M.nextHint(s), /clips/);
  s.clips.fill('shut');
  assert.deepEqual(M.testPhone(s), { boots: true, charge: 'steady' });
  assert.deepEqual(M.assemblyIssues(s), []);
  assert.deepEqual(s.mistakes, []);
  assert.match(M.nextHint(s), /bench test/);
});

test('fastener mistakes', () => {
  const mk = (len: number, depth = 0, torque = 0.75): Screw => ({ id: 0, len, wear: 0, torque, depth, at: { k: 'bit' } });
  const a = mk(4);
  assert.equal(turnScrew(a, slotById('c1'), { ...firm, pressure: 0.2, turns: -0.05 }), 'slip');
  assert.ok(a.wear > 0);
  let e = ''; for (let i = 0; i < 5; i++) e = turnScrew(a, slotById('c1'), { ...firm, pressure: 0.2, turns: -0.05 }) === 'stripped' ? 'stripped' : e;
  assert.equal(e, 'stripped');
  const over = mk(4); for (let i = 0; i < 30; i++) turnScrew(over, slotById('c1'), { ...firm, turns: 0.05 });
  assert.equal(over.wear, 1, 'over-tightening strips it');
  const safe = mk(4); for (let i = 0; i < 90; i++) turnScrew(safe, slotById('c1'), { ...firm, clutch: true, turns: 0.05 });
  assert.equal(safe.wear, 0);
  assert.equal(drive(mk(3, 1, 0), 'p1'), 'board');
  assert.equal(drive(mk(2.2, 1, 0), 'p1'), 'board');
  const proud = mk(4, 1, 0); drive(proud, 's1'); assert.ok(isProud(proud));
});

test('live flex, tears and bent pins', () => {
  const s = M.newPhone();
  assert.equal(M.setConn(s, 'flex', false), 'live');
  M.setConn(s, 'flex', true);
  assert.equal(M.testPhone(s).charge, 'none');
  const t = M.newPhone(); M.removePart(t, M.fitted(t, 'port')!);
  assert.deepEqual(t.mistakes, ['torn']);
  t.conns.battery = { on: false, bent: true };
  assert.equal(M.setConn(t, 'battery', true), 'bent');
  const held = M.settle(t); assert.ok(held.parts.every(p => p.at !== 'held'));
});

test('saves survive corruption and interrupted writes', async () => {
  const kv = memoryKV(), st = new SaveStore(kv, 'mem'), w = { day: 1, minutes: 480 };
  assert.equal(await st.load('a'), null);
  await Promise.all([1, 2, 3].map(n => st.save('a', { n }, w)));
  assert.equal((await st.load('a'))!.data.n, 3);
  assert.equal([...kv.data.keys()].filter(k => k.startsWith('save:a')).length, 2);
  (kv.data.get('save:a:3') as any).body = '{"n":99}';
  assert.deepEqual(await st.load('a'), { data: { n: 2 }, fromBackup: true });
  const set = kv.set; kv.set = async (k, v) => { if (k.startsWith('save:')) (v as any) = { ...(v as any), body: 'half' }; return set(k, v); };
  await assert.rejects(st.save('a', { n: 4 }, w), /did not verify/);
  assert.equal((await st.load('a'))!.data.n, 2);
  assert.equal(crc32('123456789'), 0xcbf43926);
});

test('collision', () => {
  const b = boxAt(0, 0.5, 0, 1, 1, 1);
  const p = { x: 0.6, z: 0 }; resolveCapsule(p, 0, 1.75, 0.25, [b]); assert.ok(Math.abs(p.x - 0.75) < 1e-6);
  const q = { x: 0.1, z: 0 }; resolveCapsule(q, 0, 1.75, 0.25, [b]); assert.ok(Math.abs(q.x) >= 0.75 - 1e-6 || Math.abs(q.z) >= 0.75 - 1e-6);
  const h = rayBox({ x: 0, y: 2, z: 0 }, { x: 0, y: -1, z: 0 }, b); assert.deepEqual(h, { t: 1, up: true });
  assert.equal(supportBelow(0, 0, 2, [b]), 1); assert.equal(supportBelow(3, 0, 2, [b]), 0);
});
