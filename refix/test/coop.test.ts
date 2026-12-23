import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../src/sim/life.ts';
import { apply, diff, shared } from '../src/net/share.ts';
import { cleanCode, cleanName, Coop, newCode, type CoopEvents, type Msg } from '../src/net/coop.ts';

const rnd = (s: number) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
/** A room in memory. Messages take a while, and some get lost. */
function room(loss = 0, seed = 1) {
  const r = rnd(seed), all: { c: Coop; life: L.Life; log: string[] }[] = []; let wait: { m: Msg; at: number; to: Coop }[] = [], clock = 0, lost = 0;
  const join = (id: string, role: 'host' | 'guest', life: L.Life) => {
    const me = { life, log: [] as string[] } as (typeof all)[0];
    const ev: CoopEvents = { life: () => me.life, scene: () => ({ day: 3 }), joined: m => me.log.push(`+${m.name}`), left: m => me.log.push(`-${m.name}`), welcome: s => me.log.push(`in ${s.day}`), changed: () => {}, heard: m => me.log.push(m.t), ended: w => me.log.push(`end ${w}`) };
    me.c = new Coop(ev); all.push(me);
    me.c.open(id, id, 0, 'ABCDE', { send: m => { for (const o of all) if (o.c !== me.c) { if (m.t !== 'welcome' && m.t !== 'hello' && r() < loss) { lost++; continue; } wait.push({ m: structuredClone(m), at: clock + 0.02 + r() * 0.05, to: o.c }); } }, close() {} }, role);
    return me;
  };
  const real = performance.now.bind(performance); let base = real();
  performance.now = () => base + clock * 1000;
  const run = (secs: number, each?: () => void) => { for (let i = 0; i < secs * 20; i++) { clock += 0.05; each?.(); for (const o of all) o.c.step(0.05); const due = wait.filter(w => w.at <= clock); wait = wait.filter(w => w.at > clock); for (const w of due.sort((a, b) => a.at - b.at)) w.to.receive(w.m); } };
  return { join, run, done: () => { performance.now = real; }, get lost() { return lost; } };
}

test('differences: applying what changed gives the same business', () => {
  const l = L.newLife(), a = shared(l), r = rnd(5);
  L.pay(l, 1, 'Test', 52.35); L.earn(l, 200); L.addStock(l, 'wave', 'fuse', 'original', 2); L.addStock(l, 'x1', 'port', 'original', -1); l.gear.push('pads'); L.planDay(l, 2, r); l.queue.push(L.alex(77, 1)); l.ratings.push(4.5); l.town = { Rui: { warmth: 2, owe: 5, due: 3 } }; L.orderParts(l, 1, 600, [{ model: 'tv', kind: 'psu', n: 1 }], 'halden');
  const p = diff(a, shared(l))!; apply(a, structuredClone(p)); assert.deepEqual(a, shared(l)); assert.equal(diff(a, shared(l)), null);
  for (let i = 0; i < 120; i++) L.pay(l, 1, `n${i}`, 1); const q = diff(a, shared(l))!; apply(a, q); assert.deepEqual(a.ledger, shared(l).ledger);
  apply(a, { sum: { money: NaN, xp: 'x' as never }, rep: { quality: 1e12 } }); assert.ok(Number.isFinite(a.money) && a.rep.quality <= 100);
});

for (const loss of [0, 0.25]) test(`three people working at once end up with the same shop, ${loss * 100}% of messages lost`, () => {
  const R = room(loss, 7 + loss * 100), host = R.join('Ana', 'host', L.newLife()); host.life.queue.push(...[31, 32, 33, 34].map(id => L.alex(id, 1)));
  const b = R.join('Bea', 'guest', L.newLife()), c = R.join('Caio', 'guest', L.newLife()); R.run(3);
  assert.ok(b.log.includes('in 3') && c.log.includes('in 3')); assert.equal(b.c.crew, 3); assert.notEqual(b.c.seat, c.c.seat);
  const r = rnd(3), start = host.life.money; let sum = 0; const got: string[] = [];
  R.run(20, () => { for (const p of [host, b, c]) if (r() < 0.05) { const n = Math.round(r() * 60 - 20); sum += n; L.pay(p.life, 1, 'x', n); L.earn(p.life, 3); L.addStock(p.life, 'kettle', 'fuse', 'original', 1); } });
  for (const p of [b, c, host]) for (const id of [31, 32]) p.c.claim(`job:${id}`, ok => { if (ok) { got.push(`${id}`); L.nextJob(p.life, id); } });
  R.run(12);
  assert.ok(Math.abs(host.life.money - (start + sum)) < 0.01, `${host.life.money} vs ${start + sum}`);
  for (const p of [b, c]) assert.deepEqual(shared(p.life), shared(host.life));
  if (!loss) assert.deepEqual(got.sort(), ['31', '32']); else { assert.ok(got.length <= 2 && new Set(got).size === got.length); assert.ok(R.lost > 50); }
  c.c.close(); R.run(1); if (loss) R.run(20); assert.ok(host.log.includes('-Caio')); assert.ok(b.log.includes('-Caio')); assert.equal(host.c.crew, 2);
  host.c.close(); R.run(1); if (loss) R.run(95); assert.ok(b.log.some(x => x.startsWith('end')));
  R.done();
});

test('rooms: wrong code, full shop, old version, codes and names', () => {
  const R = room(), g = R.join('Zoe', 'guest', L.newLife()); R.run(10); assert.ok(g.log.includes('end nobody')); R.done();
  const F = room(), h = F.join('H', 'host', L.newLife()), all = [1, 2, 3, 4].map(i => F.join(`G${i}`, 'guest', L.newLife())); F.run(2);
  assert.equal(h.c.crew, 4); assert.equal(all.filter(x => x.log.includes('end full')).length, 1); assert.deepEqual([...h.c.mates.values()].map(m => m.seat).sort(), [1, 2, 3]); F.done();
  assert.match(newCode(), /^[A-Z]{5}$/); assert.equal(cleanCode(' ab-c de9f '), 'ABCDE'); assert.equal(cleanName('<b>Zé</b> da Silva Sauro'), 'bZéb da Silva');
});
