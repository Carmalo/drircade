import test from 'node:test';
import assert from 'node:assert/strict';
import { turnScrew, isProud, type Screw } from '../src/repair/fastener.ts';
import { DEVICES, MODELS, slotOf, type PartKind } from '../src/repair/layout.ts';
const SLOTS = DEVICES.x1.slots, slotById = (id: string) => slotOf(DEVICES.x1, id);
import * as M from '../src/repair/model.ts';
import { memoryKV, SaveStore, crc32 } from '../src/engine/save.ts';
import { Pacer } from '../src/engine/pacer.ts';
import * as L from '../src/sim/life.ts';
import { ALL, full, isGadget, newState, partCost, partName, sparesFor } from '../src/repair/catalog.ts';
import { faultsOf } from '../src/repair/gadget.ts';
import { GADGETS, GADGET_IDS } from '../src/repair/gadgets.ts';
import * as S from '../src/repair/soft.ts';
import * as N from '../src/sim/neighbours.ts';
import { from1 } from '../src/sim/migrate.ts';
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
  assert.partialDeepStrictEqual(M.testPhone(s), { boots: true, charge: 'unstable', health: 93, sound: true });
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
  fit(s, M.addSpare(s, 'port', 0, 0)); fit(s, speaker);
  assert.equal(M.setConn(s, 'flex', true), 'ok');
  assert.equal(M.setConn(s, 'battery', true), 'ok');
  fit(s, plate); fit(s, cover);
  assert.match(M.nextHint(s, true), /clips/);
  s.clips.fill('shut');
  assert.partialDeepStrictEqual(M.testPhone(s), { boots: true, charge: 'steady', health: 93, sound: true });
  assert.deepEqual(M.assemblyIssues(s), []);
  assert.deepEqual(s.mistakes, []);
  assert.match(M.nextHint(s, true), /bench test/);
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

test('battery swap needs the plug out and the glue broken', () => {
  const s = M.newPhone(['battery']); s.screws = []; s.clips.fill('open');
  for (const k of ['cover', 'plate'] as PartKind[]) { const p = M.fitted(s, k)!; M.removePart(s, p); p.at = 'bench'; }
  const old = M.fitted(s, 'battery')!;
  assert.match(M.removeBlock(s, old)!, /plugged/); M.setConn(s, 'battery', false);
  assert.match(M.removeBlock(s, old)!, /Glued/); s.glued = false;
  assert.equal(M.removeBlock(s, old), null); M.removePart(s, old); old.at = 'bench';
  assert.equal(M.setConn(s, 'battery', true), 'nothing');
  M.installPart(s, M.addSpare(s, 'battery', 0, 0)); assert.equal(s.glued, true);
  M.setConn(s, 'battery', true); assert.equal(M.testPhone(s).health, 100);
});

const FAULTS: M.Fault[] = ['port', 'battery', 'cover', 'speaker', 'loose-battery', 'loose-flex', 'screen', 'camera', 'buzzer', 'lint', 'water', ...S.SOFT_FAULTS];
test('every fault fails the check on every model, and a sound phone passes it', () => {
  for (const m of MODELS) {
    assert.equal(M.repaired(M.newPhone([], m)), true, m); assert.deepEqual(M.assemblyIssues(M.newPhone([], m)), []);
    for (const f of FAULTS) assert.equal(M.repaired(M.newPhone([f], m)), false, m + f);
  }
});

test('layouts are physically possible', () => {
  for (const m of MODELS) {
    const d = DEVICES[m], hw = d.body.w / 2 - 2.6, hl = d.body.l / 2 - 2.6;
    for (const k of d.kinds) { if (k === 'cover' || k === 'screen') continue; const p = d.parts[k]; assert.ok(Math.abs(p.x) + p.w / 2 <= hw + 0.01 && Math.abs(p.z) + p.l / 2 <= hl + 0.01, `${m} ${k} fits the frame`); }
    for (const s of d.slots) if (s.part !== 'cover') { const p = d.parts[s.part]; assert.ok(Math.abs(s.x - p.x) < p.w / 2 - 1 && Math.abs(s.z - p.z) < p.l / 2 - 1, `${m} ${s.id} is inside its ${s.part}`); }
    const b = d.parts.battery, sp = d.parts.speaker; assert.ok(b.z + b.l / 2 < sp.z - sp.l / 2 && b.z - b.l / 2 > d.conns.battery.z + 4 && b.l > 40, `${m} battery sits between board and speaker`);
    for (const s of d.slots) for (const o of d.slots) if (s !== o && Math.hypot(s.x - o.x, s.z - o.z) < 5) assert.fail(`${m} ${s.id} and ${o.id} overlap`);
    for (const s of d.slots) if (s.part === 'cover') assert.ok(!(Math.abs(s.x - b.x) < b.w / 2 + 2 && Math.abs(s.z - b.z) < b.l / 2 + 2), `${m} ${s.id} clears the battery`);
  }
});

test('hints lead a bot through every fault on every model', () => {
  for (const m of MODELS) for (const f of [...FAULTS.map(x => [x]), ...L.COMBOS]) {
    const s = M.newPhone(f, m), d = DEVICES[m]; let steps = 0;
    const lift = (k: PartKind) => { const p = M.fitted(s, k)!; assert.equal(M.removeBlock(s, p), null, `${m} ${f} ${k}`); M.removePart(s, p); p.at = 'bench'; };
    const bad = (p: M.Part) => p.cracked || p.mute || p.dead || p.port?.worn || (p.health ?? 100) < 80;
    const place = (k: PartKind) => { const p = s.parts.find(q => q.kind === k && q.at === 'bench' && !bad(q)) ?? M.addSpare(s, k as M.SpareKind, 0, 0); assert.equal(M.installBlock(s, p), null, `${m} ${f} ${k}`); M.installPart(s, p); };
    const out = (k: PartKind) => { for (const o of d.slots.filter(o => o.part === k)) { const c = M.screwIn(s, o.id); if (c) c.at = { k: 'mat', x: 0, z: 0 }; } };
    const back = (k: PartKind) => { for (const o of d.slots.filter(o => o.part === k)) { const c = M.screwIn(s, o.id) ?? s.screws.find(c => c.at.k === 'mat' && c.len === o.len)!; c.at = { k: 'slot', id: o.id }; c.depth = 0; c.torque = 0.7; } };
    while (!M.repaired(s) || M.assemblyIssues(s).length) {
      const h = M.nextHint(s, true); assert.ok(++steps < 60, `${m} ${f} stuck on: ${h}`);
      if (/^Flip/.test(h)) { assert.equal(M.flipBlock(s), null); s.flipped = !s.flipped; } else if (/pry up the screen/.test(h)) s.edges = s.edges.map(() => 'open'); else if (/lift the broken screen/.test(h)) lift('screen'); else if (/lay the new screen/.test(h)) place('screen'); else if (/edges of the screen down/.test(h)) s.edges = s.edges.map(() => 'shut');
      else if (/fluff/.test(h)) s.lint = 0; else if (/corrosion/.test(h)) { assert.equal(s.conns.battery.on, false); s.rust = s.rust.map(() => 0); }
      else if (/lift out the camera/.test(h)) lift('camera'); else if (/new camera/.test(h)) place('camera'); else if (/lift out the vibration/.test(h)) lift('buzzer'); else if (/new vibration/.test(h)) place('buzzer');
      else if (/reinstall/.test(h)) { S.run(s.soft, 'backup'); S.run(s.soft, 'reinstall'); } else if (/restore the backup/.test(h)) S.run(s.soft, 'restore'); else if (/check the receipt/.test(h)) { S.run(s.soft, 'receipt'); assert.equal(S.opBlock(s.soft, 'unlock'), null); S.run(s.soft, 'unlock'); }
      else if (/Scan it/.test(h)) S.run(s.soft, 'scan'); else if (/Clean the disk/.test(h)) S.run(s.soft, 'clean'); else if (/uses the battery/.test(h)) S.uninstall(s.soft, s.soft.apps.find(a => a.hog)!); else if (/Update the system/.test(h)) { assert.equal(S.opBlock(s.soft, 'update'), null); S.run(s.soft, 'update'); }
      else if (/silent mode off/.test(h)) s.soft.silent = false; else if (/airplane mode off/.test(h)) s.soft.air = false; else if (/brightness up/.test(h)) s.soft.dim = false; else if (/jailbreak it/.test(h)) S.jailbreak(s.soft, true);
      else if (/take out the cover screws/.test(h)) out('cover'); else if (/clips around|Heat gun/.test(h)) s.clips = s.clips.map(() => 'open'); else if (/lift the back cover/.test(h)) lift('cover');
      else if (/connector plate is held|under the connector plate is unplugged/.test(h)) out('plate'); else if (/lift the connector plate/.test(h)) lift('plate');
      else if (/unplug the battery/.test(h)) M.setConn(s, 'battery', false); else if (/lift the port flex/.test(h)) M.setConn(s, 'flex', false);
      else if (/break the glue/.test(h)) s.glued = false; else if (/lift the battery out/.test(h)) lift('battery'); else if (/new battery in/.test(h)) place('battery');
      else if (/speaker housing is held/.test(h)) out('speaker'); else if (/[Ll]ift the speaker housing out/.test(h)) lift('speaker'); else if (/speaker housing in/.test(h)) place('speaker');
      else if (/port assembly is held/.test(h)) out('port'); else if (/lift the port assembly/.test(h)) lift('port'); else if (/good port assembly/.test(h)) place('port');
      else if (/port screws/.test(h)) back('port'); else if (/speaker housing screws/.test(h)) back('speaker'); else if (/battery connector home/.test(h)) M.setConn(s, 'battery', true); else if (/flex connector home/.test(h)) M.setConn(s, 'flex', true);
      else if (/connector plate back/.test(h)) place('plate'); else if (/screws only here/.test(h)) back('plate'); else if (/lay the back cover on|new one from the parts/.test(h)) place('cover');
      else if (/press the (clips|seal) shut/.test(h)) s.clips = s.clips.map(() => 'shut'); else if (/cover screws/.test(h)) back('cover'); else assert.fail(`${m} ${f} no idea what to do with: ${h}`);
    }
    assert.deepEqual(s.mistakes, []);
  }
});

const half = () => 0.5;
test('money, food and orders', () => {
  const l = L.newLife();
  assert.match(L.orderParts(l, 1, 480, [{ model: 'x1', kind: 'battery', n: 9 }], 'halden')!, /€174.00/);
  assert.equal(L.orderParts(l, 1, 480, [{ model: 'x1', kind: 'battery', n: 1 }], 'halden'), null); assert.equal(l.money, 18);
  assert.equal(L.arrivals(l, 1, 590).length, 0); const [o] = L.arrivals(l, 1, 601); L.unpack(l, o); assert.equal(L.inStock(l, 'x1', 'battery'), 1);
  assert.ok(L.partPrice(l, { model: 'x1', kind: 'port' }, 'quickbin') < L.partPrice(l, { model: 'x1', kind: 'port' }, 'halden'));
  l.basket = { water: 2, soup: 1 }; assert.equal(L.basketTotal(l), 3.6); assert.equal(L.checkout(l, 1), null); assert.equal(l.bag.water, 3);
  l.food = 50; L.eat(l, 'soup'); assert.equal(l.food, 82); assert.equal(L.eat(l, 'soup'), false);
  assert.match(L.buyGear(l, 1, 480, 'heatgun')!, /level 5/);
  let out = false; for (let i = 0; i < 2000 && !out; i++) out = L.live(l, 1); assert.ok(out);
});

test('customers, haggling and getting paid', () => {
  const l = L.newLife(), v = l.visits[0]; assert.equal(v.job.who, 'Alex');
  assert.equal(L.haggle(v.job, 60), null); assert.equal(L.haggle(v.job, 70), 64); assert.equal(L.haggle(v.job, 120), 0);
  L.accept(l, v.job, 52); assert.equal(l.job, v.job); assert.equal(L.room(l), true);
  assert.equal(L.bill(l, v.job, M.newPhone(['port']), 1), null);
  const b = L.bill(l, v.job, M.newPhone([]), 1)!; assert.equal(b.total, 57); assert.equal(b.stars, 5);
  const r = L.settle(l, v.job, b, 1, half); assert.equal(l.money, 97); assert.equal(r.xp, 66);
  assert.deepEqual(L.earn(l, r.xp + 10), [2]); assert.equal(l.points, 1);
});

test('levels, tiers and staff', () => {
  const l = L.newLife(); assert.equal(L.level(l), 1); assert.match(L.upgradeBlock(l)!, /level 4/);
  L.earn(l, L.xpFor(4)); assert.equal(L.level(l), 4); assert.equal(l.points, 3); l.money = 2000; l.rep.business = 40;
  assert.equal(L.upgrade(l, 1, half), true); assert.equal(l.tier, 1); assert.equal(L.hire(l, l.applicants[0].id), null); assert.match(L.hire(l, l.applicants[0].id)!, /bench/);
  const j = L.alex(50, 1); l.job = L.alex(51, 1); L.accept(l, j, 50); assert.equal(l.queue.length, 1);
  let done: any[] = []; for (let t = 520; t < 1080 && !done.length; t += 5) done = L.work(l, 1, t, 5, half);
  assert.equal(done[0].job.id, 50); assert.equal(l.staff[0].done, 1); assert.equal(L.inStock(l, 'x1', 'port'), 0);
  const lines = L.endDay(l, 1, false, half); assert.ok(lines.some(x => x.text === 'Wages') && lines.some(x => x.amount === -24));
  assert.ok(l.visits.filter(v => v.kind === 'new').length >= 4);
});

test('a player who only does the free first job each day survives', () => {
  const l = L.newLife(); let day = 1;
  for (; day <= 10; day++) { const v = l.visits.find(v => v.kind === 'new')!; if (day === 1) v.job.faults = ['loose-flex']; l.visits = l.visits.filter(x => x !== v); L.accept(l, v.job, v.job.pay); const b = L.bill(l, v.job, newState([], v.job.model), day)!; const p = L.settle(l, v.job, b, day, half); L.earn(l, p.xp); l.job = null; L.pay(l, day, 'food', -6); L.endDay(l, day, false); }
  assert.ok(l.money > 40, String(l.money)); assert.ok(L.level(l) >= 4 && L.level(l) <= 8, String(L.level(l)));
});

test('first-build saves carry over', () => {
  const p: any = M.newPhone([]); p.cracked = false; delete p.glued; delete p.model; delete p.warm; p.parts = p.parts.filter((q: any) => q.kind !== 'battery'); delete p.parts[0].cracked;
  const d = from1({ phone: p, items: [{ id: 'phone', kind: 'phone' }, { kind: 'bag' }], clock: { day: 3, minutes: 1300 }, stock: 2, player: {} });
  assert.equal(M.repaired(d.phone), true); assert.equal(L.inStock(d.life, 'x1', 'port'), 2); assert.equal(d.items[1].model, 'x1'); assert.equal(d.passed, true); assert.equal(d.life.job.who, 'Alex');
});

test('a new part never lands on top of one already lying on the bench', () => {
  const spots = { cover: { x: -205, z: 0 }, plate: { x: 70, z: -125 }, speaker: { x: -95, z: 128 }, port: { x: -112, z: 24 }, battery: { x: -45, z: -140 } };
  for (const id of MODELS) for (const k of ['port', 'battery', 'speaker', 'cover'] as const) {
    const s = M.newPhone(['port'], id);
    for (const p of s.parts) { p.at = 'bench'; Object.assign(p, spots[p.kind]); }
    const p = M.addSpare(s, k, k === 'cover' ? -205 : -112, 24), size = DEVICES[id].parts;
    for (const q of s.parts) if (q !== p) assert.ok(Math.abs(p.x - q.x) >= (size[k].w + size[q.kind].w) / 2 || Math.abs(p.z - q.z) >= (size[k].l + size[q.kind].l) / 2, `${id}: new ${k} is on the old ${q.kind}`);
  }
});

test('the picture eases down only when that helps', () => {
  const run = (cost: number[]) => { const p = new Pacer(); for (let i = 0; i < 3000; i++) p.feed(cost[p.level]); return p.level; };
  assert.equal(run([16.7, 16.7, 16.7, 16.7]), 0);
  assert.equal(run([28, 18, 16.7, 16.7]), 1);
  assert.equal(run([60, 45, 35, 17]), 3);
  assert.equal(run([33.3, 33.3, 33.3, 33.3]), 0, 'a browser held at 30 fps keeps full quality');
  const p = new Pacer(); for (let i = 0; i < 500; i++) p.feed(500); assert.equal(p.level, 0, 'a hidden tab is ignored');
});

test('being broke is never the end', () => {
  const l = L.newLife(); l.money = -63; l.food = 1;
  L.endDay(l, 1, true, half); assert.equal(l.money, -75); // rent, but no clinic bill
  assert.equal(L.borrow(l, 2), 125); assert.equal(l.money, 50); assert.equal(L.borrow(l, 2), 0);
  assert.equal(L.orderParts(l, 2, 480, [{ model: 'x1', kind: 'battery', n: 1 }], 'halden'), null);
  const j = L.alex(9, 2); L.accept(l, j, 50); const before = l.money, b = L.bill(l, j, M.newPhone([]), 2)!;
  L.settle(l, j, b, 2, half); assert.ok(Math.abs(l.money - before - b.total * 0.7) < 0.01); assert.ok(l.loan! < 125);
});

const at = (day: number, minutes: number, place: 'door' | 'street' = 'door') => ({ day, minutes, place });
const never = () => 0.999, always = () => 0.001;
test('knocking: people are out at work, asleep at night and hide when pestered', () => {
  assert.deepEqual(Object.values(N.HOMES).flat().sort(), [...N.everyone].sort());
  const l = L.newLife();
  const inAt = (m: number) => [1, 2, 3, 4, 5, 6].reduce((a, d) => a + N.everyone.filter(w => N.whereabouts(w, d, m) === 'in').length, 0) / 6;
  assert.ok(inAt(13 * 60) < inAt(19 * 60)); assert.equal(inAt(23.5 * 60), 0);
  assert.equal(N.knock(l, 14, 1, 23.5 * 60, new Set(), half).cross, true); assert.ok(l.town!.Rui.warmth < 0);
  const out = new Set(['Sofia']); assert.equal(N.knock(l, 11, 1, 700, out, half).who, null); // she is right there in the street
  let day = 1; while (N.whereabouts('Sofia', day, 700) !== 'in') day++;
  const k = N.knock(l, 11, day, 700, new Set(), half); assert.equal(k.who, 'Sofia');
  l.town!.Sofia.warmth = -6; const a = N.knock(l, 11, day, 800, new Set(), half), b = N.knock(l, 11, day, 805, new Set(), half);
  assert.match(a.text, /curtain/); assert.ok(b.cross);
  l.town!.Sofia.owe = 10; assert.equal(N.knock(l, 11, day, 900, new Set(), half).who, 'Sofia'); // she wants her money
});

test('asking for money follows common sense', () => {
  const l = L.newLife(); l.money = 3; const start = l.money;
  const y = N.ask(l, 'Marta', 'money', at(2, 700), always); assert.ok(y.money! >= 0.5 && l.money === start + y.money!);
  assert.match(N.ask(l, 'Marta', 'money', at(2, 720), always).text, /already helped/); assert.match(N.ask(l, 'Marta', 'money', at(3, 720), always).text, /yesterday/);
  assert.equal(N.ask(l, 'Rui', 'money', at(2, 700), never).then, 'refused'); assert.match(N.ask(l, 'Rui', 'money', at(2, 705), always).text, /I said no/);
  l.food = 90; assert.match(N.ask(l, 'Tiago', 'hungry', at(2, 700), half).text, /crumbs|fed/);
  l.food = 15; const f = N.ask(l, 'Sofia', 'hungry', at(2, 700), always); assert.ok(f.food && l.bag[f.food]);
  l.money = 300; assert.match(N.ask(l, 'Leonor', 'money', at(2, 700), half).text, /busy/);
  assert.equal(N.ask(l, 'Carla', 'story', at(2, 700), always).then, 'over'); assert.ok(l.town!.Carla.warmth <= -3);
  l.town!.Joana = { warmth: 0, owe: 0, due: 0, stars: 1 }; assert.match(N.ask(l, 'Joana', 'money', at(2, 700), always).text, /my phone/);
});

test('borrowed money has to go back', () => {
  const l = L.newLife(); l.money = 5;
  assert.equal(N.ask(l, 'Hugo', 'borrow', at(2, 800), always).money, 10); assert.equal(l.money, 15);
  assert.match(N.ask(l, 'Hugo', 'money', at(3, 800), always).text, /still owe/);
  assert.deepEqual(N.overdue(l, 5), []); assert.deepEqual(N.overdue(l, 6), ['Hugo']);
  assert.match(N.ask(l, 'Marta', 'borrow', at(6, 800), always).text, /paid someone back/);
  const w = l.town!.Hugo.warmth; N.ask(l, 'Hugo', 'repay', at(6, 800), half); assert.equal(l.town!.Hugo.owe, 0); assert.ok(l.town!.Hugo.warmth > w); assert.equal(l.money, 5);
});

test('manners matter, and the street talks', () => {
  const l = L.newLife(); l.money = 0;
  const g = N.ask(l, 'Beatriz', 'money', at(2, 1100, 'street'), always), had = l.money; assert.ok(g.money);
  assert.match(N.grumble(l, 'Beatriz', g, 2).text, /give it back/); assert.equal(l.money, had - g.money!);
  for (const w of N.everyone) N.ask(l, w, 'money', at(4, 1100), never);
  assert.ok(N.brushOff(l, 'Marta', at(4, 1100, 'street'), never)); assert.equal(N.brushOff(l, 'Marta', at(9, 1100, 'street'), never), null);
  let jobs = 0; const m = L.newLife(); for (const w of N.everyone) { const n = m.visits.length; N.ask(m, w, 'work', at(2, 600), half); if (m.visits.length > n) jobs++; }
  assert.equal(jobs, 2);
});

test('begging every day pays less than repairing', () => {
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, l = L.newLife(); l.money = 0; let got = 0;
  for (let day = 1; day <= 30; day++) { for (const [i, w] of N.everyone.entries()) { l.food = 40; const e = N.ask(l, w, 'money', at(day, 1090 + i, i % 2 ? 'door' : 'street'), r); if (e.money) { got += e.money; N.thank(l, w, true); } l.money = 0; } }
  assert.ok(got / 30 > 1 && got / 30 < 20, `per day ${(got / 30).toFixed(2)}`); console.log('begging per day', (got / 30).toFixed(2));
});

test('software has consequences', () => {
  const s = M.newPhone(['bootloop'], 'x1'), f = s.soft, j = L.alex(9, 1); j.faults = ['bootloop'];
  assert.equal(M.testPhone(s).stuck, true); S.run(f, 'reinstall'); assert.equal(M.repaired(s), true);
  const l = L.newLife(), lost = L.bill(l, j, s, 1)!; assert.ok(lost.lines.some(x => /photos are gone/.test(x[0])) && lost.stars <= 3);
  const c = M.newPhone(['bootloop'], 'x1'); S.run(c.soft, 'backup'); S.run(c.soft, 'reinstall'); assert.equal(M.repaired(c), false); S.run(c.soft, 'restore'); assert.equal(L.bill(l, j, c, 1)!.stars, 5);
  const w = M.newPhone(['jailbreak']); S.jailbreak(w.soft, false); assert.equal(M.testPhone(w).stuck, true); S.run(w.soft, 'reinstall'); S.jailbreak(w.soft, true); assert.equal(M.repaired(w), true);
  const u = M.newPhone([]); S.jailbreak(u.soft, true); assert.ok(L.bill(l, j, u, 1)!.lines.some(x => /without asking/.test(x[0]))); S.run(u.soft, 'update'); assert.equal(u.soft.jail, false);
  const full = M.newPhone(['full', 'outdated']).soft; assert.match(S.opBlock(full, 'update')!, /5 GB/); S.run(full, 'clean'); assert.equal(S.opBlock(full, 'update'), null);
  const v = M.newPhone(['virus']).soft; assert.match(S.uninstall(v, v.apps.find(a => a.bad)!), /back/); S.purge(v); assert.equal(S.todo(v).length, 0);
});

test('stolen phones go back to their owner', () => {
  const l = L.newLife(); l.job = { ...L.alex(9, 1), faults: ['locked'], stolen: true };
  const s = M.newPhone(['locked'], 'x1', true); assert.match(S.opBlock(s.soft, 'unlock')!, /receipt/); assert.match(S.run(s.soft, 'receipt'), /stolen/); assert.match(S.opBlock(s.soft, 'unlock')!, /stolen/);
  const m = l.money; assert.equal(L.handIn(l, 1), true); assert.equal(l.money, m + L.REWARD); assert.equal(l.job, null);
});

test('phones from older saves still open', () => {
  const s: any = M.newPhone(['port'], 'mini'); for (const k of ['soft', 'edges', 'lint', 'rust', 'flipped']) delete s[k]; s.parts = s.parts.filter((p: any) => !['screen', 'camera', 'buzzer'].includes(p.kind));
  const m = M.modern(s); assert.equal(m.parts.length, 8); assert.equal(M.fitted(m, 'port')!.port!.worn, true); assert.equal(M.testPhone(m).charge, 'unstable'); assert.equal(M.repaired(m), false);
});

test('every kind of problem comes through the door', () => {
  const seen = new Set<string>(); for (let i = 0; i < 400; i++) { const l = L.newLife(); l.visits = []; l.xp = 900; L.planDay(l, 2); for (const v of l.visits) { v.job.faults.forEach(f => seen.add(f)); assert.ok(v.job.pay > 0 && v.job.text.length > 20); for (const q of ['when', 'drop', 'tried'] as const) assert.ok(L.answer(v.job, q, true).length > 1); } }
  assert.deepEqual(FAULTS.filter(f => !seen.has(f)), []);
});

test('everything else comes through the door too, and pays for its parts', () => {
  const seen = new Set<string>(), models = new Set<string>(), first = new Set<string>();
  for (let i = 0; i < 1500; i++) { const l = L.newLife(); l.visits = []; l.xp = i % 3 ? 1500 : 0; L.planDay(l, 2); for (const [n, v] of l.visits.entries()) { models.add(v.job.model); if (!l.xp && isGadget(v.job.model)) { first.add(v.job.model); assert.equal(GADGETS[v.job.model].level, 1); if (!n && !/toaster|kettle|breeze/.test(v.job.model)) void 0; } if (isGadget(v.job.model)) v.job.faults.forEach(f => seen.add(`${v.job.model} ${f}`)); } }
  assert.deepEqual(ALL.filter(m => !models.has(m) && m !== 'lumen' && m !== 'vanta'), []); assert.ok(first.size >= 6);
  for (const id of GADGET_IDS) for (const f of faultsOf(id)) assert.ok(seen.has(`${id} ${f}`), `${id} ${f} never turned up`);
  const l = L.newLife();
  for (const id of GADGET_IDS) for (const f of faultsOf(id)) {
    const pay = GADGETS[id].faults[f]!.price * 0.91, cost = f.startsWith('dead:') ? L.partPrice(l, { model: id, kind: f.slice(5) }, 'halden') + 3 : 0; assert.ok(pay > cost + 7, `${id} ${f}: ${pay.toFixed(0)} for a ${cost} part`);
    const j = { ...L.alex(9, 1), model: id, faults: [f] }; assert.equal(L.bill(l, j, newState([f], id), 1), null); assert.ok(L.bill(l, j, newState([], id), 1)!.total > 40); for (const q of ['when', 'drop', 'tried'] as const) assert.ok(L.answer(j, q, false).length > 2);
  }
  for (const id of ALL) { assert.ok(sparesFor(id).length > 3 && full(id).length > 5); for (const k of sparesFor(id)) assert.ok(partName(id, k) !== k && partCost(id, k) > 0); }
});
