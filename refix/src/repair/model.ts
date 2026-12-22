// State and rules of a phone on the bench. No rendering in here, so it can be tested alone.
import { DEVICES, slotOf, type ConnId, type ModelId, type PartKind, type Slot } from './layout.ts';
import { isProud, SNUG, type Screw } from './fastener.ts';

export interface PortHealth { worn: boolean; torn: boolean; burnt: boolean }
export type Grade = 'original' | 'third-party';
export type SpareKind = 'port' | 'battery' | 'cover' | 'speaker';
export const SPARE_KINDS: SpareKind[] = ['port', 'battery', 'cover', 'speaker'];
export interface Part {
  id: string;
  kind: PartKind;
  at: 'slot' | 'bench' | 'held';
  x: number; z: number; yaw: number;
  port?: PortHealth;
  /** Battery capacity left, percent. */
  health?: number;
  cracked?: boolean;
  /** Speaker that makes no sound. */
  mute?: boolean;
  /** Straight out of the bag. */
  fresh?: boolean;
  grade?: Grade;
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
  cell: 'Bent a battery cell',
  cook: 'Overheated the phone',
  live: 'Worked on the port flex with the battery live',
  torn: 'Tore a flex cable',
  board: 'Drove a long screw into the main board',
} as const;
export type Mistake = keyof typeof MISTAKES;

export type Fault = 'port' | 'battery' | 'cover' | 'speaker' | 'loose-battery' | 'loose-flex';

export interface PhoneState {
  model: ModelId;
  parts: Part[];
  screws: Screw[];
  clips: Clip[];
  /** Seam temperature at each clip, 0 cold to about 1 ready. Only matters on sealed phones. */
  warm: number[];
  conns: Record<ConnId, Conn>;
  glued: boolean;
  boardCut: boolean;
  nextScrew: number;
  sparesUsed: number;
  mistakes: Mistake[];
}

export const dev = (s: PhoneState) => DEVICES[s.model];

export function newPhone(faults: Fault[] = ['port'], model: ModelId = 'x1'): PhoneState {
  const has = (f: Fault) => faults.includes(f), d = DEVICES[model];
  const parts: Part[] = d.kinds.map(kind => {
    const p: Part = { id: kind, kind, at: 'slot', x: d.parts[kind].x, z: d.parts[kind].z, yaw: 0 };
    if (kind === 'cover') p.cracked = has('cover');
    if (kind === 'port') p.port = { worn: has('port'), torn: false, burnt: false };
    if (kind === 'battery') p.health = has('battery') ? 58 : 93;
    if (kind === 'speaker') p.mute = has('speaker');
    return p;
  });
  return {
    model, parts,
    screws: d.slots.map((s, i) => ({ id: i, len: s.len, wear: 0, torque: 0.75, depth: 0, at: { k: 'slot', id: s.id } })),
    clips: d.clips.map(() => 'shut'), warm: d.clips.map(() => 0),
    conns: { battery: { on: !has('loose-battery'), bent: false }, flex: { on: !has('loose-flex'), bent: false } },
    glued: !!d.glue, boardCut: false, nextScrew: d.slots.length, sparesUsed: 0, mistakes: [],
  };
}

export const fitted = (s: PhoneState, kind: PartKind) => s.parts.find(p => p.kind === kind && p.at === 'slot');
export const screwIn = (s: PhoneState, slotId: string) => s.screws.find(c => c.at.k === 'slot' && c.at.id === slotId);
export const screwOnBit = (s: PhoneState) => s.screws.find(c => c.at.k === 'bit');
const slotsOf = (s: PhoneState, kind: PartKind) => dev(s).slots.filter(o => o.part === kind);
const screwsOf = (s: PhoneState, kind: PartKind) => slotsOf(s, kind).map(o => screwIn(s, o.id)).filter(c => !!c);
export const isOpen = (s: PhoneState) => !fitted(s, 'cover');
export const canCarry = (s: PhoneState) => !!fitted(s, 'cover') && !s.parts.some(p => p.at === 'held');

/** Can the driver physically reach this hole? */
export function slotReachable(s: PhoneState, slot: Slot) {
  if (slot.part === 'cover') return true;
  if (fitted(s, 'cover')) return false;
  return slot.part !== 'port' || !fitted(s, 'speaker');
}

/** Battery and its adhesive. */
export const glueReachable = (s: PhoneState) => s.glued && isOpen(s) && !!fitted(s, 'battery');

export function connReachable(s: PhoneState) {
  return !fitted(s, 'cover') && !fitted(s, 'plate');
}

/** Why a fitted part can't come out, or null if it can. */
export function removeBlock(s: PhoneState, p: Part): string | null {
  if (p.kind !== 'cover' && fitted(s, 'cover')) return 'The back cover is in the way.';
  if (p.kind === 'port' && fitted(s, 'speaker')) return 'The speaker housing sits on top of it.';
  if (p.kind === 'battery') {
    if (s.conns.battery.on) return 'The battery is still plugged in.';
    if (s.glued) return 'Glued down. Work the spudger under its lower edge first.';
  }
  const n = screwsOf(s, p.kind).length;
  if (n) return `Still held by ${n} screw${n > 1 ? 's' : ''}.`;
  if (p.kind === 'cover' && s.clips.includes('shut')) {
    const c = s.clips.filter(k => k === 'shut').length;
    if (dev(s).sealed) return `The seal is still holding at ${c} point${c > 1 ? 's' : ''}. Warm the seam, then pry.`;
    return `${c} clip${c > 1 ? 's' : ''} still holding the cover. Work around the seam with the spudger.`;
  }
  return null;
}

export function installBlock(s: PhoneState, p: Part): string | null {
  if (fitted(s, p.kind)) return `There's already a ${dev(s).parts[p.kind].name.toLowerCase()} in there.`;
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
  const g = dev(s).parts[p.kind];
  Object.assign(p, { at: 'slot', x: g.x, z: g.z, yaw: 0 });
  if (p.kind === 'battery' && p.fresh && dev(s).glue) s.glued = true; // new cells come with new adhesive
  if (p.kind === 'cover' && p.fresh) s.clips = s.clips.map(() => 'open');
  p.fresh = false;
}

export function note(s: PhoneState, m: Mistake) { s.mistakes.push(m); }

export type ConnResult = 'ok' | 'live' | 'bent' | 'nothing';

export function setConn(s: PhoneState, id: ConnId, on: boolean): ConnResult {
  const c = s.conns[id], port = fitted(s, 'port');
  if (on && c.bent) return 'bent';
  if (on && id === 'flex' && (!port || port.port!.torn)) return 'nothing';
  if (on && id === 'battery' && !fitted(s, 'battery')) return 'nothing';
  c.on = on;
  if (id === 'flex' && s.conns.battery.on && port) {
    port.port!.burnt = true;
    note(s, 'live');
    return 'live';
  }
  return 'ok';
}

/** `dud` parts look fine and fail the bench test. */
export function addSpare(s: PhoneState, kind: SpareKind, x: number, z: number, grade: Grade = 'original', dud = false): Part {
  const p: Part = { id: `${kind}-${s.parts.length}`, kind, at: 'bench', x, z, yaw: kind === 'cover' ? 0 : 0.35, fresh: true, grade };
  if (kind === 'port') p.port = { worn: dud, torn: false, burnt: false };
  if (kind === 'battery') p.health = dud ? 71 : grade === 'original' ? 100 : 92;
  if (kind === 'speaker') p.mute = dud;
  const spot = freeSpot(s, kind, x, z), old = s.parts.filter(q => q.at === 'bench' && q.kind === kind);
  // Too far to the side to notice? Then the old one gets shoved over there instead.
  if (Math.hypot(spot.x - x, spot.z - z) > 45 && old.length) { const o = old[old.length - 1], was = { x: o.x, z: o.z }; Object.assign(o, spot); Object.assign(p, was); }
  else Object.assign(p, spot);
  s.parts.push(p);
  return p;
}

/** The nearest place to (x, z) left of the phone where a new part lies clear of the others. */
function freeSpot(s: PhoneState, kind: PartKind, x: number, z: number): { x: number; z: number } {
  const d = dev(s), size = (k: PartKind) => { const g = d.parts[k]; return k === 'cover' ? [g.w, g.l] : [Math.max(g.w, g.l), Math.max(g.w, g.l)]; };
  const [w, l] = size(kind), lying = s.parts.filter(q => q.at === 'bench');
  const clear = (px: number, pz: number) => lying.every(q => { const [qw, ql] = size(q.kind); return Math.abs(q.x - px) >= (w + qw) / 2 + 3 || Math.abs(q.z - pz) >= (l + ql) / 2 + 3; });
  let best = { x, z }, far = clear(x, z) ? 0 : Infinity;
  for (let px = -290; px <= -45 - w / 2; px += 5) for (let pz = -180 + l / 2; pz <= 145 - l / 2; pz += 5) {
    const dist = Math.hypot(px - x, pz - z);
    if (dist < far && clear(px, pz)) { best = { x: px, z: pz }; far = dist; }
  }
  return best;
}

export function spareScrew(s: PhoneState, len: number): Screw {
  const sc: Screw = { id: s.nextScrew++, len, wear: 0, torque: 0, depth: 1, at: { k: 'bit' } };
  s.screws.push(sc);
  s.sparesUsed++;
  return sc;
}

export interface Reading { boots: boolean; charge: 'none' | 'unstable' | 'steady'; health: number | null; sound: boolean }

export function testPhone(s: PhoneState): Reading {
  const cell = fitted(s, 'battery'), boots = !!cell && s.conns.battery.on && !s.boardCut, health = boots ? cell!.health! : null;
  const spk = fitted(s, 'speaker'), sound = boots && !!spk && !spk.mute, port = fitted(s, 'port')?.port;
  if (!boots || !port || !s.conns.flex.on || port.torn || port.burnt) return { boots, charge: 'none', health, sound };
  return { boots, charge: port.worn ? 'unstable' : 'steady', health, sound };
}

/** Good enough to hand back: everything works and it is closed up. */
export function repaired(s: PhoneState) {
  const r = testPhone(s), cover = fitted(s, 'cover');
  return r.boots && r.charge === 'steady' && r.sound && (r.health ?? 0) >= 80 && !!cover && !cover.cracked;
}

/** What a trained eye would suspect from a reading. Several causes can look the same. */
export function suspects(s: PhoneState): string[] {
  const r = testPhone(s), out: string[] = [];
  if (!r.boots) return ['Battery connector loose', 'Battery dead', 'Main board damage'];
  if (r.charge === 'none') out.push('Port flex unplugged or torn', 'Port assembly burnt out');
  if (r.charge === 'unstable') out.push('Port worn or bent inside');
  if ((r.health ?? 0) < 80) out.push('Battery at the end of its life');
  if (!r.sound) out.push('Speaker housing dead');
  return out;
}

/** Things a technician would spot when checking the assembly over. */
export function assemblyIssues(s: PhoneState): string[] {
  const out: string[] = [], d = dev(s);
  for (const k of d.kinds) if (!fitted(s, k)) out.push(`${d.parts[k].name} not fitted`);
  let missing = 0, loose = 0, wrong = 0, worn = 0;
  for (const slot of d.slots) {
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
  if (fitted(s, 'cover')) count(s.clips.filter(c => c === 'open').length, d.sealed ? 'gap in the seal' : 'cover clip not pressed in', d.sealed ? 'gaps in the seal' : 'cover clips not pressed in');
  count(s.clips.filter(c => c === 'broken').length, 'broken cover clip', 'broken cover clips');
  if (fitted(s, 'cover')?.cracked) out.push('Back cover cracked');
  return out;
}
export const thirdParty = (s: PhoneState) => s.parts.filter(p => p.at === 'slot' && p.grade === 'third-party').length;

/** Optional nudge. Before a bench test it only covers the next physical step, never the fault. */
export function nextHint(s: PhoneState, tested: boolean): string {
  const d = dev(s), slots = (k: PartKind) => slotsOf(s, k);
  const has = (k: PartKind) => screwsOf(s, k).length > 0;
  const tight = (k: PartKind) => slots(k).every(o => (screwIn(s, o.id)?.torque ?? 0) >= SNUG);
  const say = (k: PartKind) => `${slots(k).length} x ${slots(k)[0]?.len.toFixed(1)} mm`;
  if (s.boardCut) return 'The main board is gone. Write the job off on the computer.';
  const r = testPhone(s), cover = fitted(s, 'cover'), port = fitted(s, 'port'), cell = fitted(s, 'battery'), spk = fitted(s, 'speaker');
  const badPort = !port || port.port!.worn || port.port!.torn || port.port!.burnt, badCell = !cell || cell.health! < 80, badSpk = spk?.mute;
  const openIt = () => has('cover') ? `Driver: take out the cover screws (${say('cover')}) and park them on the magnetic mat.`
    : s.clips.includes('shut') ? d.sealed ? 'Heat gun: warm a stretch of the seam, then pry it with the spudger before it cools.' : 'Spudger: ease open the clips around the seam, slowly.' : 'Hand: lift the back cover off.';
  if (cover) {
    if (!tested) return 'Run a bench test first (T). It shows if it boots, charges, plays sound, and how worn the battery is.';
    if (badPort || badCell || badSpk || !r.boots || r.charge !== 'steady' || cover.cracked) return openIt();
    if (s.clips.includes('open')) return d.sealed ? 'Hand: press the seal shut all the way round.' : 'Hand: press the clips shut around the seam.';
    return tight('cover') ? 'Looks done. Run a bench test.' : `Driver: cover screws, ${say('cover')}.`;
  }
  if (badSpk && spk) return has('speaker') ? `Driver: the speaker housing is held by ${say('speaker')}.` : 'Hand: lift the speaker housing out and fit a new one.';
  if (badPort || badCell) {
    if (fitted(s, 'plate')) return has('plate') ? `Driver: the connector plate is held by ${say('plate')}.` : 'Tweezers: lift the connector plate.';
    if (cell && s.conns.battery.on) return 'Spudger: unplug the battery before touching anything else.';
    if (badCell) {
      if (!cell) return 'Hand: lay a new battery in. Spares are in the parts cabinet.';
      return s.glued ? 'Spudger: work under the lower edge of the battery to break the glue.' : 'Hand: lift the battery out.';
    }
    if (port) {
      if (s.conns.flex.on) return 'Spudger: lift the port flex connector, next to the battery one.';
      if (spk) return has('speaker') ? `Driver: the speaker housing is held by ${say('speaker')}.` : 'Lift the speaker housing out.';
      return has('port') ? `Driver: the port assembly is held by ${say('port')}.` : 'Tweezers: lift the port assembly and look at it up close.';
    }
    return 'Tweezers: lay a good port assembly in place. Spares are in the parts cabinet.';
  }
  if (!tight('port')) return `Driver: port screws, ${say('port')}, snug and no more.`;
  if (!spk) return 'Put the speaker housing in.';
  if (!tight('speaker')) return `Driver: speaker housing screws, ${say('speaker')}.`;
  if (!s.conns.flex.on || !s.conns.battery.on) {
    if (fitted(s, 'plate')) return has('plate') ? `Something under the connector plate is unplugged. It is held by ${say('plate')}.` : 'Tweezers: lift the connector plate and check the plugs under it.';
    if (!s.conns.flex.on && s.conns.battery.on) return 'Spudger: unplug the battery before touching the flex.';
    return s.conns.flex.on ? 'Hand: press the battery connector home.' : 'Hand: press the port flex connector home, battery last.';
  }
  if (d.kinds.includes('plate')) {
    if (!fitted(s, 'plate')) return 'Tweezers: put the connector plate back.';
    if (!tight('plate')) return `Driver: ${slots('plate')[0].len.toFixed(1)} mm screws only here. A longer one goes into the board.`;
  }
  return s.parts.some(p => p.kind === 'cover' && !p.cracked) ? 'Hand: lay the back cover on.' : 'This cover is cracked. Fit a new one from the parts cabinet.';
}

/** Put anything in mid-air down, so a save never holds a half-finished move. */
export function settle(s: PhoneState): PhoneState {
  const c = structuredClone(s);
  for (const p of c.parts) if (p.at === 'held') { p.at = 'bench'; p.x = -110; p.z = 40; }
    else if (p.at === 'slot') { const g = dev(c).parts[p.kind]; p.x = g.x; p.z = g.z; }
  for (const sc of c.screws) if (sc.at.k === 'bit') sc.at = { k: 'mat', x: 122, z: 60 };
  c.screws = c.screws.filter(sc => sc.at.k !== 'gone');
  return c;
}

export { slotOf };
