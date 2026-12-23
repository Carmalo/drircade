// The part of the business everyone in the shop shares, and how two copies of it are kept the same.
// Changes travel as differences (money +52, this job gone from the queue), so two people can work at once.
import type { Job, Known, Life, Line, Order, Stock, Tech, Visit } from '../sim/life.ts';

const SHARED = ['money', 'loan', 'town', 'asks', 'knocks', 'xp', 'points', 'skills', 'rep', 'tier', 'gear', 'staff', 'applicants', 'queue', 'visits', 'nextId', 'orders', 'stock', 'ledger', 'ratings', 'repairs', 'coffeeAt', 'crew'] as const;
export type Shared = Pick<Life, (typeof SHARED)[number]>;
export const shared = (l: Life): Shared => structuredClone(Object.fromEntries(SHARED.map(k => [k, l[k]])) as unknown as Shared);

const SUMS = ['money', 'loan', 'xp', 'points', 'repairs'] as const, LAST = ['tier', 'nextId', 'coffeeAt', 'asks', 'applicants', 'crew'] as const;
interface ListDiff<T> { add?: T[]; del?: string[] }
export interface Patch {
  sum?: Partial<Record<(typeof SUMS)[number], number>>; last?: Partial<Shared>;
  rep?: Partial<Life['rep']>; skills?: Partial<Life['skills']>; gear?: Life['gear'];
  queue?: ListDiff<Job>; visits?: ListDiff<Visit>; orders?: ListDiff<Order>; staff?: ListDiff<Tech>;
  stock?: Stock[]; ledger?: Line[]; ratings?: number[]; town?: Record<string, Known>; knocks?: Record<number, number>;
}
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b), cents = (n: number) => Math.round(n * 1000) / 1000;
const KEY = { queue: (j: Job) => String(j.id), visits: (v: Visit) => `${v.kind}${v.job.id}`, orders: (o: Order) => JSON.stringify(o), staff: (t: Tech) => String(t.id) };
const pile = (s: Stock) => `${s.model}/${s.kind}/${s.grade}`;
/** What was added to the end of a list that also loses its oldest lines. */
function tail<T>(was: T[], now: T[]): T[] {
  for (let cut = 0; cut <= was.length; cut++) { const left = was.slice(cut); if (left.length <= now.length && left.every((x, i) => same(x, now[i]))) return now.slice(left.length); }
  return now;
}

export function diff(a: Shared, b: Shared): Patch | null {
  const p: Patch = {}, put = <K extends keyof Patch>(k: K, v: Patch[K]) => { if (v && Object.keys(v).length) p[k] = v; };
  put('sum', Object.fromEntries(SUMS.map(k => [k, cents((b[k] ?? 0) - (a[k] ?? 0))]).filter(x => x[1])));
  put('last', Object.fromEntries(LAST.filter(k => !same(a[k], b[k])).map(k => [k, b[k]])) as Partial<Shared>);
  for (const k of ['rep', 'skills'] as const) put(k, Object.fromEntries(Object.entries(b[k]).map(([n, v]) => [n, cents(v - ((a[k] as Record<string, number>)[n] ?? 0))]).filter(x => x[1])) as never);
  put('gear', b.gear.filter(g => !a.gear.includes(g)));
  for (const k of ['queue', 'visits', 'orders', 'staff'] as const) {
    const key = KEY[k] as (x: never) => string, was = new Map((a[k] as never[]).map(x => [key(x), x])), now = new Map((b[k] as never[]).map(x => [key(x), x]));
    const add = [...now].filter(([id, x]) => !was.has(id) || !same(was.get(id), x)).map(x => x[1]), del = [...was.keys()].filter(id => !now.has(id));
    if (add.length || del.length) p[k] = { ...(add.length ? { add } : {}), ...(del.length ? { del } : {}) } as never;
  }
  const had = new Map(a.stock.map(s => [pile(s), s.n])), has = new Map(b.stock.map(s => [pile(s), s]));
  put('stock', [...new Set([...had.keys(), ...has.keys()])].map(k => { const s = has.get(k) ?? a.stock.find(q => pile(q) === k)!; return { ...s, n: (has.get(k)?.n ?? 0) - (had.get(k) ?? 0) }; }).filter(s => s.n));
  put('ledger', tail(a.ledger, b.ledger)); put('ratings', tail(a.ratings, b.ratings));
  for (const k of ['town', 'knocks'] as const) put(k, Object.fromEntries(Object.entries(b[k] ?? {}).filter(([n, v]) => !same((a[k] as Record<string, unknown> | undefined)?.[n], v))) as never);
  return Object.keys(p).length ? p : null;
}

const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e7 ? v : 0;
/** Changes `l` in place. Anything that isn't a sensible number is ignored. */
export function apply(l: Shared, p: Patch) {
  for (const k of SUMS) if (p.sum?.[k]) (l as Record<string, unknown>)[k] = cents((l[k] ?? 0) + num(p.sum[k]));
  if (p.last) for (const k of LAST) if (k in p.last) (l as Record<string, unknown>)[k] = k === 'nextId' ? Math.max(l.nextId, num(p.last.nextId)) : k === 'tier' ? Math.max(0, Math.min(2, num(p.last.tier))) : p.last[k];
  if (p.rep) for (const k of ['customer', 'quality', 'business'] as const) l.rep[k] = Math.max(0, Math.min(100, l.rep[k] + num(p.rep[k])));
  if (p.skills) for (const k in l.skills) { const id = k as keyof Life['skills']; l.skills[id] = Math.max(0, l.skills[id] + num(p.skills[id])); }
  if (p.gear) l.gear = [...new Set([...l.gear, ...p.gear])];
  for (const k of ['queue', 'visits', 'orders', 'staff'] as const) {
    const d = p[k]; if (!d) continue;
    const key = KEY[k] as (x: never) => string, list = (l[k] as never[]).filter(x => !d.del?.includes(key(x)));
    for (const x of (d.add ?? []) as never[]) { const i = list.findIndex(q => key(q) === key(x)); if (i < 0) list.push(x); else list[i] = x; }
    (l as unknown as Record<string, unknown>)[k] = k === 'visits' ? (list as Visit[]).sort((a, b) => a.at - b.at) : list;
  }
  for (const s of p.stock ?? []) { const q = l.stock.find(x => pile(x) === pile(s)); if (q) q.n += num(s.n); else if (s.n > 0) l.stock.push({ ...s, n: num(s.n) }); }
  l.stock = l.stock.filter(s => s.n > 0);
  if (p.ledger) l.ledger = [...l.ledger, ...p.ledger].slice(-90);
  if (p.ratings) l.ratings = [...l.ratings, ...p.ratings.map(num)].slice(-20);
  if (p.town) l.town = { ...l.town, ...p.town };
  if (p.knocks) l.knocks = { ...l.knocks, ...p.knocks };
}
/** Put a shared copy into a running game, leaving what is personal alone. */
export const adopt = (l: Life, s: Shared) => { Object.assign(l, structuredClone(s)); };
