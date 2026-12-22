// State and rules of a phone on the bench. No rendering in here, so it can be tested alone.
import { PARTS, SLOTS, slotById, type ConnId, type PartKind, type Slot } from './layout.ts';
import { isProud, SNUG, type Screw } from './fastener.ts';

export interface PortHealth { worn: boolean; torn: boolean; burnt: boolean }
export interface Part {
  id: string;
  kind: PartKind;
  at: 'slot' | 'bench' | 'held';
  x: number; z: number; yaw: number;
  port?: PortHealth;
}
export type Clip = 'shut' | 'open' | 'broken';
export interface Conn { on: boolean; bent: boolean }

export const MISTAKES = {
  strip: 'Stripped a screw head',
  extract: 'Drilled out a screw',
  clip: 'Snapped a cover clip',
  crack: 'Cracked the back cover',
  bent: 'Bent connector pins',
  short: 'Shorted the battery contacts',
  live: 'Worked on the port flex with the battery live',
  torn: 'Tore a flex cable',
  board: 'Drove a long screw into the main board',
} as const;
export type Mistake = keyof typeof MISTAKES;

export interface PhoneState {
  parts: Part[];
  screws: Screw[];
  clips: Clip[];
  conns: Record<ConnId, Conn>;
  cracked: boolean;
  boardCut: boolean;
  nextScrew: number;
  sparesUsed: number;
  mistakes: Mistake[];
}

export function newPhone(): PhoneState {
  const parts: Part[] = (['cover', 'plate', 'speaker', 'port'] as PartKind[]).map(kind => ({
    id: kind, kind, at: 'slot', x: PARTS[kind].x, z: PARTS[kind].z, yaw: 0,
  }));
  parts[3].port = { worn: true, torn: false, burnt: false };
  return {
    parts,
    screws: SLOTS.map((s, i) => ({ id: i, len: s.len, wear: 0, torque: 0.75, depth: 0, at: { k: 'slot', id: s.id } })),
    clips: ['shut', 'shut', 'shut', 'shut'],
    conns: { battery: { on: true, bent: false }, flex: { on: true, bent: false } },
    cracked: false, boardCut: false, nextScrew: SLOTS.length, sparesUsed: 0, mistakes: [],
  };
}

export const fitted = (s: PhoneState, kind: PartKind) => s.parts.find(p => p.kind === kind && p.at === 'slot');
export const screwIn = (s: PhoneState, slotId: string) => s.screws.find(c => c.at.k === 'slot' && c.at.id === slotId);
export const screwOnBit = (s: PhoneState) => s.screws.find(c => c.at.k === 'bit');
const screwsOf = (s: PhoneState, kind: PartKind) => SLOTS.filter(o => o.part === kind).map(o => screwIn(s, o.id)).filter(c => !!c);
export const isOpen = (s: PhoneState) => !fitted(s, 'cover');
export const canCarry = (s: PhoneState) => !!fitted(s, 'cover') && !s.parts.some(p => p.at === 'held');

/** Can the driver physically reach this hole? */
export function slotReachable(s: PhoneState, slot: Slot) {
  if (slot.part === 'cover') return true;
  if (fitted(s, 'cover')) return false;
  return slot.part !== 'port' || !fitted(s, 'speaker');
}

export function connReachable(s: PhoneState) {
  return !fitted(s, 'cover') && !fitted(s, 'plate');
}

/** Why a fitted part can't come out, or null if it can. */
export function removeBlock(s: PhoneState, p: Part): string | null {
  if (p.kind !== 'cover' && fitted(s, 'cover')) return 'The back cover is in the way.';
  if (p.kind === 'port' && fitted(s, 'speaker')) return 'The speaker housing sits on top of it.';
  const n = screwsOf(s, p.kind).length;
  if (n) return `Still held by ${n} screw${n > 1 ? 's' : ''}.`;
  if (p.kind === 'cover' && s.clips.includes('shut')) {
    const c = s.clips.filter(k => k === 'shut').length;
    return `${c} clip${c > 1 ? 's' : ''} still holding the cover. Work around the seam with the spudger.`;
  }
  return null;
}

export function installBlock(s: PhoneState, p: Part): string | null {
  if (fitted(s, p.kind)) return `There's already a ${PARTS[p.kind].name.toLowerCase()} in there.`;
  if (p.kind !== 'cover' && fitted(s, 'cover')) return 'The back cover is in the way.';
  if (p.kind === 'port' && fitted(s, 'speaker')) return 'Take the speaker housing out first.';
  if (p.kind === 'cover' && s.screws.some(c => c.at.k === 'slot' && isProud(c))) return 'A screw inside is standing proud. The cover won\'t sit flat.';
  if (p.kind === 'speaker' && screwsOf(s, 'port').some(isProud)) return 'A port screw is standing proud underneath.';
  return null;
}

export function removePart(s: PhoneState, p: Part) {
  if (p.kind === 'port' && s.conns.flex.on) { s.conns.flex.on = false; p.port!.torn = true; note(s, 'torn'); }
  p.at = 'held';
}

export function installPart(s: PhoneState, p: Part) {
  const g = PARTS[p.kind];
  Object.assign(p, { at: 'slot', x: g.x, z: g.z, yaw: 0 });
}

export function note(s: PhoneState, m: Mistake) { s.mistakes.push(m); }

export type ConnResult = 'ok' | 'live' | 'bent' | 'nothing';

export function setConn(s: PhoneState, id: ConnId, on: boolean): ConnResult {
  const c = s.conns[id], port = fitted(s, 'port');
  if (on && c.bent) return 'bent';
  if (on && id === 'flex' && (!port || port.port!.torn)) return 'nothing';
  c.on = on;
  if (id === 'flex' && s.conns.battery.on) {
    port!.port!.burnt = true;
    note(s, 'live');
    return 'live';
  }
  return 'ok';
}

export function addPort(s: PhoneState, x: number, z: number): Part {
  const p: Part = { id: `port-${s.parts.length}`, kind: 'port', at: 'bench', x, z, yaw: 0.35, port: { worn: false, torn: false, burnt: false } };
  s.parts.push(p);
  return p;
}

export function spareScrew(s: PhoneState, len: number): Screw {
  const sc: Screw = { id: s.nextScrew++, len, wear: 0, torque: 0, depth: 1, at: { k: 'bit' } };
  s.screws.push(sc);
  s.sparesUsed++;
  return sc;
}

export interface Reading { boots: boolean; charge: 'none' | 'unstable' | 'steady' }

export function testPhone(s: PhoneState): Reading {
  const boots = s.conns.battery.on && !s.boardCut;
  const port = fitted(s, 'port')?.port;
  if (!boots || !port || !s.conns.flex.on || port.torn || port.burnt) return { boots, charge: 'none' };
  return { boots, charge: port.worn ? 'unstable' : 'steady' };
}

/** Things a technician would spot when checking the assembly over. */
export function assemblyIssues(s: PhoneState): string[] {
  const out: string[] = [];
  for (const k of ['cover', 'plate', 'speaker', 'port'] as PartKind[]) if (!fitted(s, k)) out.push(`${PARTS[k].name} not fitted`);
  let missing = 0, loose = 0, wrong = 0, worn = 0;
  for (const slot of SLOTS) {
    const c = screwIn(s, slot.id);
    if (!c) { missing++; continue; }
    if (c.torque < SNUG) loose++;
    if (Math.abs(c.len - slot.len) > 0.1) wrong++;
    if (c.wear >= 1) worn++;
  }
  const count = (n: number, one: string, many: string) => { if (n) out.push(`${n} ${n > 1 ? many : one}`); };
  count(missing, 'screw missing', 'screws missing');
  count(loose, 'screw loose', 'screws loose');
  count(wrong, 'screw of the wrong length', 'screws of the wrong length');
  count(worn, 'stripped screw head', 'stripped screw heads');
  if (fitted(s, 'cover')) count(s.clips.filter(c => c === 'open').length, 'cover clip not pressed in', 'cover clips not pressed in');
  count(s.clips.filter(c => c === 'broken').length, 'broken cover clip', 'broken cover clips');
  if (s.cracked) out.push('Back cover cracked');
  return out;
}

/** Optional nudge. Says what to do next, never what the fault is. */
export function nextHint(s: PhoneState): string {
  const has = (k: PartKind) => screwsOf(s, k).length > 0;
  const fitPort = fitted(s, 'port');
  const swapped = fitPort && fitPort.id !== 'port';
  if (s.boardCut) return 'The main board is damaged. Pull a fresh practice unit from the computer.';
  if (!swapped) {
    if (fitted(s, 'cover')) {
      if (has('cover')) return 'Driver: take out the four 4.0 mm cover screws and park them on the magnetic mat.';
      if (s.clips.includes('shut')) return 'Spudger: ease open the clips around the seam, slowly.';
      return 'Hand: lift the back cover off.';
    }
    if (fitted(s, 'plate')) return has('plate') ? 'Driver: two 1.6 mm screws hold the connector plate.' : 'Tweezers: lift the connector plate.';
    if (s.conns.battery.on) return 'Spudger: disconnect the battery before touching anything else.';
    if (s.conns.flex.on) return 'Spudger: lift the port flex connector, next to the battery one.';
    if (fitted(s, 'speaker')) return has('speaker') ? 'Driver: three 3.0 mm screws hold the speaker housing.' : 'Lift the speaker housing out.';
    if (fitPort) return has('port') ? 'Driver: two 2.2 mm screws hold the port assembly.' : 'Tweezers: lift the port assembly and look at it up close.';
    return 'Compare it with a new one. Spares are in the parts cabinet. Lay it in place with the tweezers.';
  }
  const full = (k: PartKind) => SLOTS.filter(o => o.part === k).every(o => (screwIn(s, o.id)?.torque ?? 0) >= SNUG);
  if (!full('port')) return 'Driver: fit the two 2.2 mm port screws, snug and no more.';
  if (!fitted(s, 'speaker')) return 'Put the speaker housing back.';
  if (!full('speaker')) return 'Driver: three 3.0 mm screws for the speaker housing.';
  if (!fitted(s, 'cover')) {
    if (!s.conns.flex.on || !s.conns.battery.on) {
      if (fitted(s, 'plate')) return 'The connector plate has to come off again, something under it is unplugged.';
      return s.conns.flex.on ? 'Hand: press the battery connector home.' : 'Hand: press the port flex connector home, battery last.';
    }
    if (!fitted(s, 'plate')) return 'Tweezers: put the connector plate back.';
    if (!full('plate')) return 'Driver: 1.6 mm screws only here. A longer one goes into the board.';
    return 'Hand: lay the back cover on.';
  }
  if (s.clips.includes('open')) return 'Hand: press the clips shut around the seam.';
  if (!full('cover')) return 'Driver: four 4.0 mm cover screws.';
  return 'Run a bench test.';
}

/** Put anything in mid-air down, so a save never holds a half-finished move. */
export function settle(s: PhoneState): PhoneState {
  const c = structuredClone(s);
  for (const p of c.parts) if (p.at === 'held') { p.at = 'bench'; p.x = -110; p.z = 40; }
    else if (p.at === 'slot') installPart(c, p);
  for (const sc of c.screws) if (sc.at.k === 'bit') sc.at = { k: 'mat', x: 122, z: 60 };
  c.screws = c.screws.filter(sc => sc.at.k !== 'gone');
  return c;
}

export { slotById };
