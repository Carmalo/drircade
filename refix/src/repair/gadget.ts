// State and rules for everything on the bench that isn't a phone. No rendering in here.
import { GADGETS, SIZE, type GadgetId, type GFault, type GPartDef, type GSlot, type Joint, type Spot } from './gadgets.ts';
import { isProud, SNUG, type Screw } from './fastener.ts';
import { newSoft, SOFT_FAULTS, todo, type Soft } from './soft.ts';
import type { Clip, Conn, Grade, Mistake } from './model.ts';

export interface GPart { id: string; kind: string; at: 'slot' | 'bench' | 'held'; x: number; z: number; yaw: number; dead?: boolean; fresh?: boolean; grade?: Grade; /** What the multimeter said. */ read?: boolean }
export interface GadgetState {
  gadget: true; model: GadgetId; parts: GPart[]; screws: Screw[]; clips: Clip[];
  /** By part. */
  plugs: Record<string, Conn>;
  joints: Record<string, { ok: boolean; heat: number }>;
  /** 1 filthy, 0 clean. */
  dirt: Record<string, number>;
  /** The big capacitor still holds its charge. */
  charged: boolean;
  nextScrew: number; sparesUsed: number; mistakes: Mistake[]; soft: Soft;
}

export const def = (s: GadgetState) => GADGETS[s.model];
export const sizeName = (len: number) => SIZE[len.toFixed(1)] ?? `${len} mm`;
const lower = (t: string) => /^[A-Z][a-z]/.test(t) && !/^Wi/.test(t) ? t[0].toLowerCase() + t.slice(1) : t;
export const nameOf = (s: GadgetState, kind: string) => lower(def(s).parts[kind].name);

export function newGadget(faults: string[], model: GadgetId): GadgetState {
  const g = GADGETS[model], has = (f: string) => faults.includes(f);
  return {
    gadget: true, model,
    parts: g.kinds.map(kind => ({ id: kind, kind, at: 'slot', x: g.parts[kind].x, z: g.parts[kind].z, yaw: 0, dead: has(`dead:${kind}`) })),
    screws: g.slots.map((o, i) => ({ id: i, len: o.len, wear: 0, torque: 0.75, depth: 0, at: { k: 'slot', id: o.id } })),
    clips: g.clips.map(() => 'shut'), plugs: Object.fromEntries(g.kinds.filter(k => g.parts[k].plug).map(k => [k, { on: !has(`loose:${k}`), bent: false }])),
    joints: Object.fromEntries(g.joints.map(j => [j.id, { ok: !has(`joint:${j.id}`), heat: 0 }])), dirt: Object.fromEntries(g.spots.map(d => [d.id, has(`dirt:${d.id}`) ? 1 : 0])),
    charged: !!g.hazard, nextScrew: g.slots.length, sparesUsed: 0, mistakes: [], soft: newSoft(g.soft.length ? faults.filter(f => (SOFT_FAULTS as string[]).includes(f)) : []),
  };
}

export const fitted = (s: GadgetState, kind: string) => s.parts.find(p => p.kind === kind && p.at === 'slot');
export const screwIn = (s: GadgetState, id: string) => s.screws.find(c => c.at.k === 'slot' && c.at.id === id);
export const screwOnBit = (s: GadgetState) => s.screws.find(c => c.at.k === 'bit');
const slotsOf = (s: GadgetState, kind: string) => def(s).slots.filter(o => o.part === kind);
const screwsOf = (s: GadgetState, kind: string) => slotsOf(s, kind).map(o => screwIn(s, o.id)).filter(c => !!c);
export const canCarry = (s: GadgetState) => !!fitted(s, 'lid') && !s.parts.some(p => p.at === 'held');

/** Whatever is fitted on top, so this can't be reached. */
export function covering(s: GadgetState, d: { over: string[]; out: boolean }, kind = ''): string[] {
  return [...(!d.out && kind !== 'lid' && fitted(s, 'lid') ? ['lid'] : []), ...d.over.filter(k => fitted(s, k))];
}
const partDef = (s: GadgetState, kind: string) => def(s).parts[kind];
export const reachable = (s: GadgetState, kind: string) => !covering(s, partDef(s, kind), kind).length;
export const slotReachable = (s: GadgetState, o: GSlot) => reachable(s, o.part);
export const jointReachable = (s: GadgetState, j: Joint) => !!fitted(s, j.on) && !fitted(s, 'lid');
export const spotReachable = (s: GadgetState, d: Spot) => !covering(s, d).length;
export const plugReachable = (s: GadgetState, kind: string) => !fitted(s, 'lid') && !!fitted(s, kind) && reachable(s, kind);

const list = (a: string[]) => a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : a[0];
export function removeBlock(s: GadgetState, p: GPart): string | null {
  const over = covering(s, partDef(s, p.kind), p.kind).map(k => nameOf(s, k)), g = def(s);
  if (over.length) return `The ${list(over)} ${over.length > 1 || /s$/.test(over[0]) ? 'are' : 'is'} in the way.`;
  if (p.kind !== 'lid' && s.charged && !fitted(s, 'lid')) return null; // you can, and it will hurt
  if (s.plugs[p.kind]?.on) return `Still plugged in. Lift its connector with the spudger.`;
  const n = screwsOf(s, p.kind).length;
  if (n) return `Still held by ${n} screw${n > 1 ? 's' : ''}.`;
  const c = p.kind === 'lid' ? s.clips.filter(k => k === 'shut').length : 0;
  if (c) return `${c} clip${c > 1 ? 's' : ''} still holding the ${nameOf(s, 'lid')}. Work round the edge with the spudger.`;
  if (p.kind === 'board' && Object.keys(s.joints).length && g.main && s.plugs[g.main]?.on) return 'Unplug the battery first.';
  return null;
}
/** Parts underneath that have to be in before this one. */
const under = (s: GadgetState, kind: string) => def(s).kinds.filter(k => def(s).parts[k].over.includes(kind));
export function installBlock(s: GadgetState, p: GPart): string | null {
  if (fitted(s, p.kind)) return `There's already a ${nameOf(s, p.kind)} in there.`;
  const over = covering(s, partDef(s, p.kind), p.kind).map(k => nameOf(s, k));
  if (over.length) return `Take the ${list(over)} out first.`;
  const miss = p.kind === 'lid' ? [] : under(s, p.kind).filter(k => !fitted(s, k)).map(k => nameOf(s, k));
  if (miss.length) return `The ${list(miss)} goes in first.`;
  if (p.kind === 'lid' && s.screws.some(c => c.at.k === 'slot' && !slotsOf(s, 'lid').some(o => c.at.k === 'slot' && o.id === c.at.id) && isProud(c))) return 'A screw inside is standing proud. The cover won\'t sit flat.';
  return null;
}
export function installPart(s: GadgetState, p: GPart) {
  const g = partDef(s, p.kind);
  Object.assign(p, { at: 'slot', x: g.x, z: g.z, yaw: 0 });
  if (p.kind === 'lid') s.clips = s.clips.map(c => c === 'broken' && !p.fresh ? 'broken' : 'open');
  if (s.plugs[p.kind]) s.plugs[p.kind] = { on: false, bent: false };
  if (p.fresh && p.kind === 'board') for (const j of def(s).joints) if (j.on === 'board') s.joints[j.id] = { ok: true, heat: 0 };
  p.fresh = false;
}

export type PlugResult = 'ok' | 'live' | 'bent';
/** Pulling a plug with the battery still in is how parts die. */
export function setPlug(s: GadgetState, kind: string, on: boolean): PlugResult {
  const c = s.plugs[kind], main = def(s).main;
  if (on && c.bent) return 'bent';
  c.on = on;
  if (!main || kind === main || !s.plugs[main].on || !fitted(s, main)) return 'ok';
  const p = fitted(s, kind); if (p) p.dead = true;
  s.mistakes.push('live');
  return 'live';
}

export const SPARE_ROOM = { x0: -200, z0: -70, z1: 74 };
export function addSpare(s: GadgetState, kind: string, grade: Grade = 'original', dud = false): GPart {
  const d = partDef(s, kind), lying = s.parts.filter(q => q.at === 'bench'), body = def(s).body, size = (k: string) => { const q = partDef(s, k); return [q.w, q.l]; };
  let at = { x: -body.w / 2 - d.w / 2 - 12, z: 0 }, best = Infinity;
  const clear = (x: number, z: number) => lying.every(q => { const [w, l] = size(q.kind); return Math.abs(q.x - x) >= (w + d.w) / 2 + 3 || Math.abs(q.z - z) >= (l + d.l) / 2 + 3; });
  for (let x = at.x; x > SPARE_ROOM.x0 + d.w / 2; x -= 6) for (let z = SPARE_ROOM.z0 + d.l / 2; z <= SPARE_ROOM.z1 - d.l / 2 || z === SPARE_ROOM.z0 + d.l / 2; z += 6) { const n = Math.abs(x - at.x) + Math.abs(z) * 0.4; if (n < best && clear(x, z)) { best = n; at = { x, z }; best = n; } }
  const p: GPart = { id: `${kind}-${s.nextScrew++}`, kind, at: 'bench', ...at, yaw: 0, fresh: true, grade, dead: dud };
  s.parts.push(p);
  return p;
}
export function spareScrew(s: GadgetState, len: number): Screw {
  const sc: Screw = { id: s.nextScrew++, len, wear: 0, torque: 0, depth: 1, at: { k: 'bit' } };
  s.screws.push(sc); s.sparesUsed++;
  return sc;
}

// --- testing ---

/** Is this one thing fine? Takes the ids used in `needs`. */
export function fine(s: GadgetState, need: string): boolean {
  const [k, id] = need.split(':');
  if (k === 'joint') return s.joints[id].ok;
  if (k === 'dirt') return s.dirt[id] <= 0;
  const p = fitted(s, need);
  return !!p && !p.dead && (s.plugs[need]?.on ?? true);
}
export interface GReading { on: boolean; rows: [name: string, text: string, ok: boolean][] }
export function test(s: GadgetState): GReading {
  const g = def(s), on = g.checks[0].needs.every(n => fine(s, n)), soft = todo(s.soft).map(t => t.sign).join('. ');
  const rows = g.checks.map((c, i): GReading['rows'][0] => { const ok = c.needs.every(n => fine(s, n)); return i && !on ? [c.name, 'Can\'t test it', false] : [c.name, ok ? c.good : c.bad, ok]; });
  if (g.soft.length) rows.push(['Software', !on ? 'Can\'t test it' : soft || 'Fine', on && !soft]);
  return { on, rows };
}
export const repaired = (s: GadgetState) => test(s).rows.every(r => r[2]) && !!fitted(s, 'lid') && def(s).kinds.every(k => !!fitted(s, k));

export function suspects(s: GadgetState): string[] {
  const out: string[] = [];
  for (const [i, c] of def(s).checks.entries()) {
    if (c.needs.every(n => fine(s, n))) continue;
    for (const n of c.needs) out.push(n.startsWith('joint:') ? def(s).joints.find(j => `joint:${j.id}` === n)!.name + ' cracked' : n.startsWith('dirt:') ? def(s).spots.find(d => `dirt:${d.id}` === n)!.name : `${partDef(s, n).name} dead${s.plugs[n] ? ' or unplugged' : ''}`);
    if (!i) break;
  }
  return [...new Set(out)];
}
export function assemblyIssues(s: GadgetState): string[] {
  const g = def(s), out: string[] = [], count = (n: number, one: string, many: string) => { if (n) out.push(`${n} ${n > 1 ? many : one}`); };
  for (const k of g.kinds) if (!fitted(s, k)) out.push(`${g.parts[k].name} not fitted`);
  let missing = 0, loose = 0, wrong = 0, worn = 0;
  for (const o of g.slots) { const c = screwIn(s, o.id); if (!c) { missing++; continue; } if (c.torque < SNUG) loose++; if (Math.abs(c.len - o.len) > 0.1) wrong++; if (c.wear >= 1) worn++; }
  count(missing, 'screw missing', 'screws missing'); count(loose, 'screw loose', 'screws loose'); count(wrong, 'screw of the wrong length', 'screws of the wrong length'); count(worn, 'stripped screw head', 'stripped screw heads');
  if (fitted(s, 'lid')) count(s.clips.filter(c => c === 'open').length, 'cover clip not pressed in', 'cover clips not pressed in');
  count(s.clips.filter(c => c === 'broken').length, 'broken cover clip', 'broken cover clips');
  return out;
}
export const thirdParty = (s: GadgetState) => s.parts.filter(p => p.at === 'slot' && p.grade === 'third-party').length;

/** What the multimeter shows on a part. */
export function measure(s: GadgetState, p: GPart): string {
  const d = partDef(s, p.kind), n = d.name, bad = !!p.dead; p.read = true;
  const v: Partial<Record<GPartDef['look'], [string, string]>> = {
    fuse: ['0.2 ohms. The fuse is good', 'Open circuit. The fuse is blown'], coil: ['38 ohms. The element is good', 'Open circuit. The element is broken somewhere inside'], boiler: ['24 ohms. The element is good', 'Open circuit. The element has burnt through'],
    cap: ['It charges and holds. Good capacitor', 'It holds nothing. The capacitor is dead'], pack: ['Full voltage. Good battery', 'The voltage collapses under load. The battery is worn out'], coin: ['3.0 volts', '1.1 volts. Flat'],
    switch: ['Clicks from open to closed. Good switch', 'Open either way. The contacts are gone'], motor: ['12 ohms. The windings are good', 'Open circuit. The motor is burnt out'], fan: ['Draws current and turns. Good', 'No current. Dead motor'], speaker: ['4 ohms and a little crackle. Good', 'Open circuit. The coil is torn'],
    psu: ['All voltages where they should be', 'No output at all'], magnetron: ['Less than an ohm on the filament. Good', 'The filament is shorted to the case. Dead tube'], trafo: ['Both windings read fine', 'The windings are shorted'], strip: ['Every light on the strip glows', 'Only the first one glows'], lamp: ['Good filament', 'Broken filament'],
  };
  const t = v[d.look]?.[bad ? 1 : 0];
  return t ? `${n}: ${lower(t)}.` : bad ? `${n}: no response. It's dead.` : `${n}: answers as it should.`;
}

// --- hints ---

export function nextHint(s: GadgetState, tested: boolean): string {
  const g = def(s), nm = (k: string) => nameOf(s, k), lid = fitted(s, 'lid'), noun = g.noun, seen = new Set<string>();
  const tight = (k: string) => slotsOf(s, k).every(o => (screwIn(s, o.id)?.torque ?? 0) >= SNUG), size = (k: string) => { const o = slotsOf(s, k); return `${o.length} x ${sizeName(o[0].len)}`; };
  /** One step towards getting a part off. */
  const off = (k: string): string => {
    if (seen.has(k)) return ''; seen.add(k);
    const over = covering(s, g.parts[k], k)[0];
    if (over) return off(over);
    if (k !== 'lid' && s.charged) return 'Driver: bridge the capacitor to let its charge out, before you touch anything else in there.';
    if (k !== 'lid' && g.main && k !== g.main && s.plugs[k]?.on && s.plugs[g.main].on && fitted(s, g.main)) return plugOff(g.main);
    if (s.plugs[k]?.on) return plugOff(k);
    if (screwsOf(s, k).length) return `Driver: take out the ${nm(k)} screws (${size(k)}) and park them on the magnetic mat.`;
    if (k === 'lid' && s.clips.includes('shut')) return 'Spudger: ease open the clips around the edge, slowly.';
    return `Hand: lift the ${nm(k)} ${k === 'lid' ? 'off' : 'out'}.`;
  };
  const plugOff = (k: string): string => { const over = covering(s, { over: [], out: false })[0]; return over ? off(over) : `Spudger: unplug the ${nm(k)}.`; };
  const screwLine = (k: string) => `Driver: ${nm(k)} screws, ${size(k)}, snug and no more.`;
  const plugIn = (k: string) => g.main && k !== g.main && s.plugs[g.main].on && fitted(s, g.main) ? plugOff(g.main) : `Hand: press the ${nm(k)} connector home${k === g.main ? ', now that everything else is in' : ''}.`;
  if (lid && !tested && !s.mistakes.length && s.screws.every(c => c.at.k === 'slot') && s.clips.every(c => c === 'shut')) return `Run a bench test first (T). It shows what works on the ${noun} and what doesn't.`;
  // Faults first
  for (const p of s.parts) if (p.at === 'slot' && p.dead) return off(p.kind);
  for (const j of g.joints) if (!s.joints[j.id].ok && fitted(s, j.on)) return lid ? off('lid') : g.main && s.plugs[g.main].on ? plugOff(g.main) : `Iron: hold it on the ${lower(j.name)} until the solder flows, then let go.`;
  for (const d of g.spots) if (s.dirt[d.id] > 0) { const over = covering(s, d)[0]; return over ? off(over) : s.charged && g.hazard ? off(g.hazard) : `Brush: scrub off the ${lower(d.name)}.`; }
  const unplugged = g.kinds.filter(k => s.plugs[k] && !s.plugs[k].on && fitted(s, k));
  if (lid && unplugged.length) return off('lid');
  // Then put it back together, from the bottom up
  const missing = g.kinds.filter(k => k !== 'lid' && !fitted(s, k));
  for (const k of missing) {
    if (under(s, k).some(u => missing.includes(u))) continue;
    if (lid && !g.parts[k].out) return off('lid');
    const over = covering(s, g.parts[k], k)[0]; if (over) return off(over);
    // Whatever this one hides has to be tight and plugged in first
    for (const u of under(s, k)) { if (!tight(u)) return screwLine(u); if (s.plugs[u] && !s.plugs[u].on && u !== g.main) return plugIn(u); }
    return s.parts.some(p => p.kind === k && !p.dead) ? `Hand: put the ${nm(k)} in.` : g.parts[k].price ? `Fit a new ${nm(k)}. Spares are in the parts cabinet.` : `Hand: put the ${nm(k)} back.`;
  }
  for (const k of g.kinds) if (k !== 'lid' && !tight(k)) { const over = covering(s, g.parts[k], k)[0]; return over ? off(over) : screwLine(k); }
  const bent = g.kinds.find(k => s.plugs[k]?.bent); if (bent) return `Spudger: the ${nm(bent)} pins are bent. Hold the spudger on them to straighten them.`;
  const plugs = unplugged.sort((a, b) => +(a === g.main) - +(b === g.main));
  if (plugs.length) { const over = covering(s, g.parts[plugs[0]], plugs[0])[0]; return over ? off(over) : plugIn(plugs[0]); }
  if (!lid) return s.parts.some(p => p.kind === 'lid') ? `Hand: put the ${nm('lid')} back on.` : `Fit a new ${nm('lid')}. Spares are in the parts cabinet.`;
  if (s.clips.includes('open')) return 'Hand: press the clips shut around the edge.';
  if (!tight('lid')) return `Driver: ${nm('lid')} screws, ${size('lid')}.`;
  const left = todo(s.soft)[0];
  if (left) return `${left.sign}. ${left.id === 'jailbreak' ? 'Device link on the computer: back it up, then jailbreak it' : left.id === 'bootloop' ? 'Device link on the computer: back it up, reinstall the system, then restore the backup' : left.id === 'restore' ? 'Device link on the computer: restore the backup' : left.id === 'virus' ? 'Device link on the computer: scan it for viruses' : left.id === 'full' ? 'Device link on the computer: clean the disk' : 'Device link on the computer: update the system. It needs 5 GB free'}.`;
  return 'Looks done. Run a bench test.';
}

/** Put anything in mid-air down, so a save never holds a half-finished move. */
export function settle(s: GadgetState): GadgetState {
  const c = structuredClone(s);
  for (const p of c.parts) if (p.at === 'held') Object.assign(p, { at: 'bench', x: -def(c).body.w / 2 - 40, z: 40 });
    else if (p.at === 'slot') { const g = partDef(c, p.kind); p.x = g.x; p.z = g.z; }
  for (const sc of c.screws) if (sc.at.k === 'bit') sc.at = { k: 'mat', x: 122, z: 60 };
  c.screws = c.screws.filter(sc => sc.at.k !== 'gone');
  return c;
}
/** Every fault a gadget can come in with. */
export const faultsOf = (id: GadgetId) => Object.keys(GADGETS[id].faults) as GFault[];
