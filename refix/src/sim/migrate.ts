import { newPhone, repaired } from '../repair/model.ts';
import { abs, addStock, alex, newLife } from './life.ts';

/** Saves from the first build had one phone, a port count and no life outside the bench. */
export function from1(old: any): any {
  const life = newLife(), p = old.phone, fresh = newPhone([]);
  p.model = 'x1'; p.warm = p.clips.map(() => 0); p.glued = true;
  p.parts.find((q: any) => q.kind === 'cover').cracked = !!p.cracked;
  delete p.cracked;
  if (!p.parts.some((q: any) => q.kind === 'battery')) p.parts.push(fresh.parts.find(q => q.kind === 'battery'));
  const day = Math.max(1, old.clock?.day ?? 1), minutes = Math.min(old.clock?.minutes ?? 480, 18 * 60);
  const extra = (old.stock ?? 1) - 1;
  if (extra) addStock(life, 'x1', 'port', 'original', extra);
  if (old.passed ?? repaired(p)) old.passed = true;
  life.job = { ...alex(1, day), by: 'you' };
  life.visits = life.visits.filter(v => v.job.id !== 1).map(v => ({ ...v, at: v.at + abs(day - 1, 0) }));
  delete old.stock;
  return {
    ...old, life, zone: 'shop', chair: null, clock: { day, minutes },
    items: old.items.map((i: any) => i.kind === 'bag' ? { ...i, part: 'port', model: 'x1', grade: 'original' } : i),
  };
}
