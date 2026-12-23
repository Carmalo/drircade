// Hands-on work for everything that isn't a phone. Same tools and the same feel, its own insides.
import * as THREE from 'three';
import type { Audio } from '../engine/audio.ts';
import type { Settings } from '../engine/settings.ts';
import { BenchCore, type BenchEvents, type Frame, type Gauge, type Hole, type Turn } from './bench.ts';
import { SNUG, type Screw } from './fastener.ts';
import * as G from './gadget.ts';
import type { Joint, Spot } from './gadgets.ts';
import { trayX, type GadgetView } from './gadgetView.ts';
import { SCREW_LENGTHS } from './layout.ts';
import type { Mistake } from './model.ts';
import type { ToolId, ToolRack } from './tools.ts';

type Base = { x: number; y: number; z: number; r: number };
type Target = Base & (
  | { k: 'screw'; sc: Screw; slot?: Hole } | { k: 'slot'; slot: Hole } | { k: 'mat' } | { k: 'tin'; len: number }
  | { k: 'clip'; i: number } | { k: 'plug'; id: string } | { k: 'part'; p: G.GPart } | { k: 'dirt'; d: Spot } | { k: 'joint'; j: Joint } | { k: 'term' });
type Action =
  | Turn
  | { k: 'lever'; t: Extract<Target, { k: 'clip' | 'plug' }>; at: number; pull: number; speed: number }
  | { k: 'press'; t: Extract<Target, { k: 'clip' | 'plug' }>; at: number }
  | { k: 'hold'; what: 'straighten' | 'extract' | 'drain' | 'probe'; t: Target; at: number; secs: number; text: string }
  | { k: 'melt'; t: Extract<Target, { k: 'joint' }> }
  | { k: 'scrub'; t: Extract<Target, { k: 'dirt' }>; sound: number }
  | { k: 'drag'; p: G.GPart; dx: number; dz: number };

const SNAP = 10, SNAP_YAW = 0.22, YAW_STEP = Math.PI / 36;
const TIN = { w: 74, l: 26, z: -40 }, MAT = { w: 74, l: 78, z: 22 };
/** The tools that make sense here. */
export const GADGET_TOOLS: ToolId[] = ['hand', 'driver', 'spudger', 'extractor', 'brush', 'meter', 'iron'];

export class GadgetBench extends BenchCore {
  state: G.GadgetState = G.newGadget([], 'grip');
  hover: Target | null = null;
  readonly view: GadgetView;
  private act: Action | null = null;

  constructor(view: GadgetView, rack: ToolRack, cam: THREE.PerspectiveCamera, audio: Audio, set: Settings, ev: BenchEvents) {
    super(rack, cam, audio, set, ev); this.view = view; this.space.add(view.bench); this.marks.visible = this.ring.visible = false;
  }
  private get g() { return G.def(this.state); }
  private get top() { return this.g.body.h; }
  load(s: G.GadgetState) { this.act = null; this.state = s; this.k = this.g.k; this.space.scale.setScalar(this.k * 0.001); this.view.reset(); this.refresh(); }
  refresh() { this.view.sync(this.state, this.rack.bit, this.top + 4); this.stale = false; }
  get busy() { return this.act !== null; }
  get holding() { return this.act?.k === 'drag'; }
  get still() { const a = this.act; return a?.k === 'lever' || (a?.k === 'turn' && a.sc.torque > 0); }
  get anchor() {
    const a = this.act;
    if (a?.k === 'turn') return this.screen(a.slot.x, a.slot.y, a.slot.z);
    return a && a.k !== 'drag' ? this.screen(a.t.x, a.t.y, a.t.z) : this.cursor;
  }
  leave() { if (this.act?.k === 'drag') this.release(); this.act = null; this.hover = null; this.marks.visible = this.ring.visible = false; this.rack.show(null); }
  flip() { this.ev.say('This one is opened from this side. No need to turn it over.'); }
  pick(id: ToolId) {
    if (this.act || id === this.tool || !GADGET_TOOLS.includes(id)) return;
    if (G.screwOnBit(this.state)) { this.ev.say('Put the screw on the magnetic mat first.'); return; }
    this.tool = id; this.audio.lay();
  }

  // --- finding things under the cursor ---

  private find(): Target | null {
    const s = this.state, g = this.g, lid = G.fitted(s, 'lid'), holes = g.slots.filter(o => G.slotReachable(s, o));
    const clips = (w: 'shut' | 'open'): Target[] => lid ? g.clips.flatMap((c, i) => s.clips[i] === w ? [{ k: 'clip' as const, i, x: c.x, y: this.top, z: c.z, r: 9 }] : []) : [];
    const plugs = (f: (id: string) => boolean): Target[] => g.kinds.flatMap(id => { const q = g.parts[id].plug; return q && G.plugReachable(s, id) && f(id) ? [{ k: 'plug' as const, id, x: q.x, y: g.body.lift + 7, z: q.z, r: 5 }] : []; });
    const seated = (): Target[] => holes.flatMap(o => { const sc = G.screwIn(s, o.id); return sc && G.fitted(s, o.part) ? [{ k: 'screw' as const, sc, slot: o, x: o.x, y: o.y + 0.6 + sc.depth * sc.len, z: o.z, r: 2.6 }] : []; });
    switch (this.tool) {
      case 'driver': {
        const on = G.screwOnBit(s), tin = this.overTin();
        if (on) return this.nearest(holes.filter(o => !G.screwIn(s, o.id) && G.fitted(s, o.part)).map((o): Target => ({ k: 'slot', slot: o, x: o.x, y: o.y, z: o.z, r: 3 }))) ?? tin ?? this.overMat();
        const h = g.hazard, loose = s.screws.flatMap((sc): Target[] => sc.at.k === 'mat' ? [{ k: 'screw', sc, x: sc.at.x, y: 2, z: sc.at.z, r: 3 }] : []);
        const term: Target[] = h && s.charged && G.fitted(s, h) && G.reachable(s, h) ? [{ k: 'term', x: g.parts[h].x, y: g.parts[h].y + g.parts[h].h + 2, z: g.parts[h].z, r: 9 }] : [];
        return this.nearest([...seated(), ...loose, ...term]) ?? tin;
      }
      case 'extractor': return this.nearest(seated());
      case 'spudger': return this.nearest([...clips('shut'), ...plugs(id => s.plugs[id].on || s.plugs[id].bent)]);
      case 'brush': return this.nearest(g.spots.filter(d => s.dirt[d.id] > 0 && G.spotReachable(s, d)).map((d): Target => ({ k: 'dirt', d, x: d.x, y: d.y, z: d.z, r: Math.min(d.w, d.l) / 2 + 2 })));
      case 'iron': return this.nearest(g.joints.filter(j => G.jointReachable(s, j)).map((j): Target => ({ k: 'joint', j, x: j.x, y: j.y, z: j.z, r: 4 })));
      case 'meter': return this.overPart(true);
      default: {
        // Right on top of a part you mean the part, not the connector dangling beside it
        const t = this.nearest([...clips('open'), ...plugs(id => !s.plugs[id].on)]), p = t?.k === 'plug' ? this.overPart(false, 0) : null, at = t && this.screen(t.x, t.y, t.z);
        return p && at && Math.hypot(at.x - this.cursor.x, at.y - this.cursor.y) > 11 ? p : t ?? this.overPart(false);
      }
    }
  }
  private overMat(): Target | null {
    const p = this.onPlane(1.5), x = trayX(this.state.model);
    return Math.abs(p.x - x) < MAT.w / 2 - 3 && Math.abs(p.z - MAT.z) < MAT.l / 2 - 3 ? { k: 'mat', ...p, r: 2 } : null;
  }
  private overTin(): Target | null {
    const p = this.onPlane(3), x = trayX(this.state.model), i = Math.floor((p.x - x + TIN.w / 2) / (TIN.w / 4));
    return i >= 0 && i < 4 && Math.abs(p.z - TIN.z) < TIN.l / 2 ? { k: 'tin', len: SCREW_LENGTHS[i], ...p, r: 2 } : null;
  }
  private overPart(probing: boolean, spare = 5): Target | null {
    const hits: { t: Target; size: number }[] = [];
    for (const p of this.state.parts) {
      const d = this.g.parts[p.kind]; if (p.at === 'slot' && !G.reachable(this.state, p.kind) || probing && p.kind === 'lid') continue;
      const y = (p.at === 'slot' ? d.y : 0) + d.h, c = this.onPlane(y), cs = Math.cos(p.yaw), sn = Math.sin(p.yaw), dx = c.x - p.x, dz = c.z - p.z, u = dx * cs - dz * sn, v = dx * sn + dz * cs, slack = Math.max(Math.min(1, spare), spare - Math.min(d.w, d.l) / 4);
      if (Math.abs(u) <= d.w / 2 + slack && Math.abs(v) <= d.l / 2 + slack) hits.push({ t: { k: 'part', p, x: p.x, y, z: p.z, r: 5 }, size: d.w * d.l });
    }
    return hits.sort((a, b) => a.size - b.size)[0]?.t ?? null; // small loose parts can lie on the cover
  }

  // --- pointer ---

  press(x: number, y: number) {
    if (this.act) return false;
    this.cursor.set(x, y); this.hover = this.find();
    if (!this.hover) return false;
    this.down(); return true;
  }
  /** Something inside the microwave still bites. True if the hand should stay away. */
  private zap(inside: boolean) {
    const s = this.state;
    if (!s.charged || !inside || G.fitted(s, 'lid')) return false;
    if (this.guided) { this.ev.say('The big capacitor is still charged. Bridge it with the driver before you touch anything.', true); this.audio.lay(); return true; }
    s.charged = false; this.audio.spark(); this.err('shock', 'ZAP. The capacitor was still charged. In real life that can kill you, so discharge it first.');
    return true;
  }
  down() {
    const t = this.hover, s = this.state;
    if (this.act || !t) return;
    const bit = G.screwOnBit(s);
    switch (t.k) {
      case 'mat': if (bit) { bit.at = { k: 'mat', x: t.x, z: t.z }; bit.torque = 0; this.audio.tick(); this.touch(); } return;
      case 'tin':
        if (!bit) { G.spareScrew(s, t.len); this.audio.tick(); this.touch(); return; }
        if (Math.abs(bit.len - t.len) > 0.1 || bit.wear >= 1) this.ev.say(bit.wear >= 1 ? 'Don\'t mix a worn screw in with the good ones.' : `That's the ${G.sizeName(t.len)} tray. This one is ${G.sizeName(bit.len)}.`);
        else { s.screws.splice(s.screws.indexOf(bit), 1); this.audio.tick(); this.touch(); }
        return;
      case 'slot': if (!bit || this.zap(t.slot.part !== 'lid')) return; bit.at = { k: 'slot', id: t.slot.id }; bit.depth = 1; bit.torque = 0; this.audio.tick(); this.touch(); this.act = this.newTurn(bit, t.slot, t); return;
      case 'screw':
        if (this.zap(!!t.slot && t.slot.part !== 'lid')) return;
        if (this.tool === 'extractor') { if (t.sc.wear < 1) this.ev.say('That head is still good. Use the driver.'); else this.hold('extract', t, 1.8, 'Extract'); return; }
        if (!t.slot) { t.sc.at = { k: 'bit' }; t.sc.depth = 1; this.audio.tick(); this.touch(); return; }
        this.act = this.newTurn(t.sc, t.slot, t); return;
      case 'term': this.hold('drain', t, 0.7, 'Bridge it'); return;
      case 'clip': this.act = this.tool === 'spudger' ? { k: 'lever', t, at: 0, pull: 0, speed: 0 } : { k: 'press', t, at: 0 }; return;
      case 'plug': {
        if (this.zap(true)) return;
        const c = s.plugs[t.id], live = this.live(t.id);
        if (live && this.guided) { this.ev.say(`Unplug the ${G.nameOf(s, live)} first.`); return; }
        if (this.tool !== 'spudger') { this.act = { k: 'press', t, at: 0 }; return; }
        if (c.bent && !c.on) this.hold('straighten', t, 1.4, 'Straighten'); else this.act = { k: 'lever', t, at: 0, pull: 0, speed: 0 };
        return;
      }
      case 'dirt': if (this.zap(!t.d.out)) return; this.act = { k: 'scrub', t, sound: 0 }; return;
      case 'joint': {
        const live = this.live('');
        if (live && this.guided) { this.ev.say(`Unplug the ${G.nameOf(s, live)} before you put heat on the board.`); return; }
        if (live) { G.fitted(s, t.j.on)!.dead = true; this.audio.spark(); this.err('live', 'Soldering on a live board. It shorted, and the board is dead.'); return; }
        this.act = { k: 'melt', t }; this.audio.blower(true); return;
      }
      case 'part':
        if (this.zap(t.p.at === 'slot' && t.p.kind !== 'lid')) return;
        if (this.tool === 'meter') this.hold('probe', t, 0.9, 'Measuring'); else this.grab(t.p);
    }
  }
  /** The battery that is still in, if there is one and this isn't its plug. */
  private live(id: string) { const m = this.g.main; return m && m !== id && this.state.plugs[m].on && G.fitted(this.state, m) ? m : null; }
  private hold(what: Extract<Action, { k: 'hold' }>['what'], t: Target, secs: number, text: string) { this.act = { k: 'hold', what, t, at: 0, secs, text }; }

  private grab(p: G.GPart) {
    if (p.at === 'slot') { const why = G.removeBlock(this.state, p); if (why) { this.ev.say(why); this.audio.lay(); return; } if (this.state.plugs[p.kind]) this.state.plugs[p.kind].on = false; }
    const d = this.g.parts[p.kind], c = this.onPlane(p.at === 'slot' ? d.y : 1);
    this.act = { k: 'drag', p, dx: p.x - c.x, dz: p.z - c.z }; p.at = 'held'; this.audio.lay(); this.touch();
  }
  move(dx: number, dy: number) {
    const a = this.act; if (!a) return;
    if (a.k === 'turn') { if (this.finger) this.lean += dx; else a.drag += dx / 95; }
    else if (a.k === 'lever') a.pull += (Math.abs(dx) + Math.abs(dy)) * 0.5 + Math.max(0, -dy) * 0.5;
    else if (a.k === 'scrub') {
      const s = this.state, d = a.t.d, px = Math.hypot(dx, dy), now = s.dirt[d.id] = Math.max(0, s.dirt[d.id] - Math.min(px, 60) / 720);
      if ((a.sound += px) > 50) { a.sound = 0; this.audio.scrub(); }
      this.touch(); if (now > 0) return;
      this.act = null; this.audio.tick(); this.ev.say(d.what === 'scale' ? 'Down to shiny metal.' : d.what === 'syrup' ? 'Not sticky any more.' : 'Clean.'); this.ev.changed();
    }
  }
  wheel(dir: number) { const a = this.act; if (a?.k === 'turn') { a.drag += dir * 0.1; return true; } if (a?.k === 'drag') { this.rotate(dir); return true; } return false; }
  rotate(dir: number) { if (this.act?.k === 'drag') { this.act.p.yaw += dir * YAW_STEP; this.touch(); } }
  up() {
    const a = this.act; if (!a) return;
    if (a.k === 'drag') { this.release(); return; }
    this.act = null;
    if (a.k === 'turn') { if (a.sc.depth <= 0.4 && a.sc.torque > 0 && a.sc.torque < SNUG && a.turned > 0) this.ev.say('Seated but not snug yet.'); this.ev.changed(); }
    if (a.k === 'melt') this.lift(a);
  }
  /** Taking the iron away. */
  private lift(a: Extract<Action, { k: 'melt' }>) {
    const j = this.state.joints[a.t.j.id]; this.act = null; this.audio.blower(false);
    if (j.heat < 0.6) { if (!j.ok) this.ev.say('The solder didn\'t flow yet. Hold it a little longer.'); return; }
    if (!j.ok) { j.ok = true; this.audio.chime(true); this.ev.say('Shiny and round. That joint is good again.'); }
    this.touch(); this.ev.changed();
  }
  private release() {
    const a = this.act; if (a?.k !== 'drag') return;
    this.act = null;
    const s = this.state, p = a.p, d = this.g.parts[p.kind], yaw = Math.atan2(Math.sin(p.yaw), Math.cos(p.yaw));
    if (Math.hypot(p.x - d.x, p.z - d.z) < SNAP) {
      const why = G.installBlock(s, p);
      if (why) this.ev.say(why);
      else if (!this.guided && Math.abs(yaw) > SNAP_YAW) this.ev.say('It has to line up. Scroll, or press Q and E, to rotate it.');
      else { G.installPart(s, p); this.audio.clip(); this.touch(); this.ev.changed(); return; }
    }
    p.at = 'bench'; this.keepClear(p); this.audio.lay(); this.touch(); this.ev.changed();
  }
  /** Loose parts never rest on the open machine, or off the table. */
  private keepClear(p: G.GPart) {
    const d = this.g.parts[p.kind], b = this.g.body, c = Math.abs(Math.cos(p.yaw)), n = Math.abs(Math.sin(p.yaw)), hw = (d.w * c + d.l * n) / 2, hl = (d.w * n + d.l * c) / 2, X = 660 / this.k;
    p.x = Math.max(-X, Math.min(X, p.x)); p.z = Math.max(-240 / this.k + hl, Math.min(300 / this.k - hl, p.z));
    if (-240 / this.k + hl > 300 / this.k - hl) p.z = 0;
    const ox = b.w / 2 + hw + 3 - Math.abs(p.x), oz = b.l / 2 + hl + 3 - Math.abs(p.z);
    if (ox > 0 && oz > 0) p.x = (p.x > 12 && p.kind !== 'lid' ? 1 : -1) * (b.w / 2 + hw + 3);
  }
  protected stripped(text: string) { this.err('strip', text); }
  private err(m: Mistake, text: string) { this.state.mistakes.push(m); this.ev.mistake(m); this.ev.say(text, true); this.touch(); this.ev.changed(); }

  // --- per tick ---

  update(dt: number) {
    const s = this.state, a = this.act;
    if (!a) this.hover = this.find();
    if (a) switch (a.k) {
      case 'turn': if (this.runTurn(a, dt) === 'out') { a.sc.at = { k: 'bit' }; this.act = null; this.audio.tick(); this.touch(); this.ev.changed(); } break;
      case 'lever': this.tickLever(a, dt); break;
      case 'press':
        if ((a.at += dt / 0.35) < 1) break;
        this.act = null;
        if (a.t.k === 'clip') { s.clips[a.t.i] = 'shut'; this.audio.clip(); }
        else { const r = G.setPlug(s, a.t.id, true); if (r === 'bent') this.ev.say('Bent pins, it won\'t seat. Hold the spudger on them to straighten them.'); else if (r === 'live') this.liveHit(a.t.id); else this.audio.connector(); }
        this.touch(); this.ev.changed(); break;
      case 'hold': this.tickHold(a, dt); break;
      case 'melt': {
        const j = s.joints[a.t.j.id]; j.heat += dt * 0.62; this.touch();
        if (this.guided && j.heat >= 0.85) { this.lift(a); break; }
        if (j.heat > 1.35) { this.act = null; this.audio.blower(false); G.fitted(s, a.t.j.on)!.dead = true; j.heat = 1; this.err('pad', 'Too long. The pad lifted off the board, so it needs a new board.'); }
        break;
      }
      case 'drag': {
        const c = this.onPlane(this.top + 4), p = a.p, X = 700 / this.k; p.x = Math.max(-X, Math.min(X, c.x + a.dx)); p.z = Math.max(-260 / this.k, Math.min(310 / this.k, c.z + a.dz));
        const d = this.g.parts[p.kind]; if (this.guided && Math.hypot(p.x - d.x, p.z - d.z) < SNAP * 1.6 && !G.installBlock(s, p)) p.yaw *= 0.8;
        this.touch();
      }
    }
    for (const id in s.joints) if (s.joints[id].heat > 0 && !(a?.k === 'melt' && a.t.j.id === id)) { s.joints[id].heat = Math.max(0, s.joints[id].heat - dt * 0.35); this.touch(); }
    this.pose(dt); this.draw();
    if (this.stale) this.refresh();
  }
  private tickHold(a: Extract<Action, { k: 'hold' }>, dt: number) {
    const was = a.at; a.at += dt / a.secs;
    if (a.what === 'extract') { this.spin -= dt * 2.4; if (Math.floor(a.at * 14) !== Math.floor(was * 14)) this.audio.ratchet(0.8); }
    if (a.at < 1) return;
    this.act = null; const t = a.t, s = this.state;
    if (a.what === 'drain') { s.charged = false; this.audio.spark(); this.ev.say('A fat blue spark. The capacitor is empty now, so it\'s safe in there.'); }
    else if (a.what === 'probe' && t.k === 'part') { this.audio.tick(); t.p.dead ? this.audio.chime(false) : this.audio.chime(true); this.ev.say(G.measure(s, t.p), !!t.p.dead); }
    else if (a.what === 'straighten' && t.k === 'plug') { s.plugs[t.id].bent = false; this.audio.tick(); this.ev.say('Pins are straight again.'); }
    else if (a.what === 'extract' && t.k === 'screw') { s.screws.splice(s.screws.indexOf(t.sc), 1); this.audio.tick(); this.err('extract', `Out, but that screw is scrap. Take an ${G.sizeName(t.slot!.len)} from the tin when you refit it.`); }
    this.touch(); this.ev.changed();
  }
  private liveHit(id: string) { this.audio.spark(); this.ev.mistake('live'); this.ev.say(`Spark. The battery was still in, and the ${G.nameOf(this.state, id)} took the hit.`, true); }
  private limit(clip: boolean) { return (clip ? 750 : 520) * this.touchy * (1 - this.shake * 0.35); }
  private tickLever(a: Extract<Action, { k: 'lever' }>, dt: number) {
    const s = this.state, clip = a.t.k === 'clip';
    a.speed += (a.pull / dt - a.speed) * Math.min(1, dt * 14);
    let gain = a.pull / (clip ? 85 : 60); a.pull = 0; if (this.guided) gain = Math.min(gain, 0.035);
    a.at += gain;
    if (a.at > 0.3 && a.speed > this.limit(clip) && !this.guided) {
      this.act = null; this.audio.snap();
      if (a.t.k === 'clip') { s.clips[a.t.i] = 'broken'; this.err('clip', `Too quick. The ${this.g.clips[a.t.i].name} clip snapped.`); }
      else { s.plugs[a.t.id] = { on: false, bent: true }; this.err('bent', `Yanked it. The ${G.nameOf(s, a.t.id)} pins are bent.`); }
      return;
    }
    if (a.t.k === 'clip' && a.at > 0.55 && this.g.slots.some(o => o.part === 'lid' && G.screwIn(s, o.id))) { this.act = null; this.ev.say(`It's flexing but not lifting. Screws are still holding the ${G.nameOf(s, 'lid')}.`); return; }
    if (a.at < 1) return;
    this.act = null;
    if (a.t.k === 'clip') { s.clips[a.t.i] = 'open'; this.audio.clip(); } else if (G.setPlug(s, a.t.id, false) === 'live') this.liveHit(a.t.id); else this.audio.connector();
    this.touch(); this.ev.changed();
  }

  // --- feedback ---

  private pose(dt: number) {
    const a = this.act, t = this.hover, on = !!G.screwOnBit(this.state); let goal: { x: number; y: number; z: number };
    if (a?.k === 'turn') goal = { x: a.slot.x, y: a.slot.y + 0.35 + a.sc.depth * a.sc.len, z: a.slot.z };
    else if (a?.k === 'lever') goal = { x: a.t.x, y: a.t.y + a.at * 1.4, z: a.t.z };
    else if (a?.k === 'scrub') { const w = performance.now() / 1000; goal = { x: a.t.x + Math.sin(w * 26) * a.t.d.w * 0.3, y: a.t.y, z: a.t.z + Math.cos(w * 17) * a.t.d.l * 0.25 }; }
    else if (a?.k === 'drag') goal = this.onPlane(this.top + 5);
    else if (a) goal = { x: a.t.x, y: a.t.y, z: a.t.z };
    else if (t && t.k !== 'part') goal = { x: t.x, y: t.y + (on && this.tool === 'driver' ? 6 : 2.5), z: t.z };
    else { const b = this.g.body, over = this.onPlane(this.top); goal = Math.abs(over.x) < b.w / 2 + 5 && Math.abs(over.z) < b.l / 2 + 4 ? this.onPlane(this.top + 4) : this.onPlane(6); }
    this.moveTool(goal, !!a, dt);
    this.rack.show(this.finger && !a && !on ? null : this.tool);
    this.rack.pose(this.spin, a?.k === 'drag' || a?.k === 'hold' ? 1 : 0, a?.k === 'lever' ? Math.min(1.4, a.at) : 0);
  }
  private draw() {
    const t = this.hover, a = this.act, show = this.set.assist !== 'manual';
    this.ring.visible = show && !a && !!t && (t.k === 'screw' || t.k === 'slot'); if (this.ring.visible) this.ring.position.set(t!.x, t!.y + 0.1, t!.z);
    let r: Frame | null = null;
    if (a?.k === 'drag') { const d = this.g.parts[a.p.kind]; if (!G.installBlock(this.state, a.p) && Math.hypot(a.p.x - d.x, a.p.z - d.z) < 70) r = { x: d.x, y: d.y + d.h, z: d.z, w: d.w, l: d.l, yaw: 0 }; }
    else if (!a && t) switch (t.k) {
      case 'part': { const d = this.g.parts[t.p.kind]; r = { x: t.p.x, y: t.y, z: t.p.z, w: d.w, l: d.l, yaw: t.p.yaw }; break; }
      case 'dirt': r = { x: t.x, y: t.y + 1, z: t.z, w: t.d.w, l: t.d.l, yaw: 0 }; break;
      case 'clip': r = { x: t.x, y: t.y + 1, z: t.z, w: 11, l: 11, yaw: 0 }; break;
      case 'plug': r = { x: t.x, y: t.y, z: t.z, w: 9, l: 7, yaw: 0 }; break;
      case 'joint': r = { x: t.x, y: t.y + 0.5, z: t.z, w: 6, l: 6, yaw: 0 }; break;
      case 'term': r = { x: t.x, y: t.y, z: t.z, w: 16, l: 10, yaw: 0 };
    }
    this.drawFrame(r);
  }
  gauge(): Gauge | null {
    const a = this.act; if (!a) return null;
    if (a.k === 'turn') return this.turnGauge(a);
    if (a.k === 'lever') { const fast = a.speed > this.limit(a.t.k === 'clip') * 0.65; return { value: Math.min(1, a.at), text: fast ? 'Slower' : 'Ease it up', tone: fast ? 'bad' : 'idle' }; }
    if (a.k === 'melt') { const h = this.state.joints[a.t.j.id].heat; return { value: Math.min(1, h / 1.35), mark: 0.6 / 1.35, text: h < 0.6 ? 'Heating' : h < 1.1 ? 'Let go' : 'Too hot', tone: h < 0.6 ? 'idle' : h < 1.1 ? 'good' : 'bad' }; }
    if (a.k === 'scrub') return { value: 1 - this.state.dirt[a.t.d.id], text: 'Scrub', tone: 'idle' };
    if (a.k === 'press') return { value: a.at, text: 'Press', tone: 'idle' };
    return a.k === 'hold' ? { value: a.at, text: a.text, tone: 'idle' } : null;
  }
  caption(): string {
    if (this.act) return '';
    const t = this.hover, s = this.state, g = this.g, manual = this.set.assist === 'manual', bit = G.screwOnBit(s);
    if (!t) return bit ? 'Screw on the bit. Park it on the magnetic mat.' : '';
    switch (t.k) {
      case 'screw': return manual ? 'Screw' : t.slot ? `${G.sizeName(t.sc.len)} screw${t.sc.wear >= 1 ? ', stripped' : t.sc.torque < SNUG ? ', loose' : ''}` : `${G.sizeName(t.sc.len)} screw. Click to pick up`;
      case 'slot': return this.guided ? `${g.parts[t.slot.part].name} hole, takes ${G.sizeName(t.slot.len)}` : `${g.parts[t.slot.part].name} hole`;
      case 'mat': return 'Set the screw down here';
      case 'tin': return bit ? `${G.sizeName(t.len)} tray` : `Spare ${G.sizeName(t.len)} screw`;
      case 'clip': return this.tool === 'hand' ? 'Press the clip shut' : `Cover clip, ${g.clips[t.i].name}`;
      case 'plug': { const c = s.plugs[t.id]; return `${g.parts[t.id].name} connector, ${c.bent ? 'pins bent' : c.on ? 'plugged in' : 'unplugged'}`; }
      case 'dirt': return t.d.name;
      case 'joint': return `${t.j.name}${s.joints[t.j.id].ok ? '' : ', cracked'}`;
      case 'term': return 'Capacitor terminals, still charged';
      case 'part': { const p = t.p, n = g.parts[p.kind].name; return `${p.fresh ? 'New ' + n.toLowerCase() : n}${p.read ? p.dead ? ', dead' : ', tests good' : p.fresh && p.grade === 'third-party' ? ', third-party' : ''}`; }
    }
  }
}
