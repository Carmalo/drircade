// Hands-on work: what the cursor is over, and what holding or dragging a tool does to it.
import * as THREE from 'three';
import type { Audio } from '../engine/audio.ts';
import type { Settings } from '../engine/settings.ts';
import { BENCH, FLIP_Y, MAT, SCREW_LENGTHS, TIN, type ConnId, type Slot } from './layout.ts';
import { neededPressure, SNUG, TURNS, turnScrew, type Screw } from './fastener.ts';
import * as M from './model.ts';
import { PhoneView } from './phoneView.ts';
import { ToolRack, TOOLS, type ToolId } from './tools.ts';

type Target =
  | { k: 'screw'; sc: Screw; slot?: Slot; x: number; y: number; z: number; r: number }
  | { k: 'slot'; slot: Slot; x: number; y: number; z: number; r: number }
  | { k: 'mat'; x: number; y: number; z: number; r: number }
  | { k: 'tin'; len: number; x: number; y: number; z: number; r: number }
  | { k: 'clip'; i: number; /** An edge of the screen, not of the back. */ front?: boolean; x: number; y: number; z: number; r: number }
  /** Something to scrub: -1 is the charging port, the rest are spots on the board. */
  | { k: 'dirt'; i: number; x: number; y: number; z: number; r: number }
  | { k: 'conn'; id: ConnId; x: number; y: number; z: number; r: number }
  | { k: 'glue'; x: number; y: number; z: number; r: number }
  | { k: 'part'; p: M.Part; x: number; y: number; z: number; r: number };

type Action =
  | { k: 'turn'; sc: Screw; slot: Slot; off: number; press: number; drag: number; turned: number; cool: number; done: boolean }
  | { k: 'lever'; t: Extract<Target, { k: 'clip' | 'conn' | 'glue' }>; at: number; pull: number; speed: number }
  | { k: 'press'; t: Extract<Target, { k: 'clip' | 'conn' }>; at: number; off: number }
  | { k: 'straighten'; id: ConnId; at: number }
  | { k: 'extract'; sc: Screw; slot: Slot; at: number }
  | { k: 'heat'; i: number; hot: number }
  | { k: 'scrub'; t: Extract<Target, { k: 'dirt' }>; sound: number }
  | { k: 'drag'; p: M.Part; dx: number; dz: number };

export interface Gauge { value: number; mark?: number; text: string; tone: 'idle' | 'good' | 'bad' }
export interface BenchEvents {
  say(text: string, bad?: boolean): void;
  mistake(m: M.Mistake): void;
  changed(): void;
}

const SNAP_MM = 9, SNAP_YAW = 0.22, YAW_STEP = Math.PI / 36;

const guided0 = (s: Settings) => s.assist === 'guided';

export class Workbench {
  state: M.PhoneState = M.newPhone();
  tool: ToolId = 'hand';
  hover: Target | null = null;
  readonly view: PhoneView;
  readonly rack: ToolRack;
  /** Bench space in millimetres, origin at the phone spot. */
  readonly space = new THREE.Group();
  readonly cursor = new THREE.Vector2();
  private act: Action | null = null;
  private tip = new THREE.Vector3(60, 20, 90);
  private spin = 0;
  private ray = new THREE.Raycaster();
  private marks: THREE.LineSegments;
  private ring: THREE.Mesh;
  private audio: Audio;
  private set: Settings;
  private ev: BenchEvents;
  private cam: THREE.PerspectiveCamera;
  private stale = true;
  /** 0 steady to 1 badly shaking, from hunger and thirst. */
  shake = 0;
  /** Less pressure needed, from a better driver and practice. */
  grip = 0;
  /** How much faster you can pry before something snaps. */
  touchy = 1;
  showHands = true;
  /** Working with a finger: bigger targets, and the bit centres itself. */
  finger = false;
  /** Heat gun nozzle distance, mm. */
  private reach = 32;

  constructor(view: PhoneView, rack: ToolRack, cam: THREE.PerspectiveCamera, audio: Audio, set: Settings, ev: BenchEvents) {
    this.view = view; this.rack = rack; this.cam = cam; this.audio = audio; this.set = set; this.ev = ev;
    const teal = new THREE.Color(0x7fc4be);
    this.marks = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: teal, depthTest: false, transparent: true, opacity: 0.85 }));
    this.marks.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(16 * 3), 3));
    this.marks.frustumCulled = false; this.marks.renderOrder = 5;
    this.ring = new THREE.Mesh(new THREE.RingGeometry(1.75, 2, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: teal, depthTest: false, transparent: true, opacity: 0.85 }));
    this.ring.renderOrder = 5;
    this.space.add(view.bench, rack.group, this.marks, this.ring);
    this.leave();
  }

  applySettings(s: Settings) { this.set = s; }
  load(s: M.PhoneState) { this.act = null; this.state = s; this.turn = s.flipped ? 1 : 0; this.view.reset(); this.refresh(); }
  /** 0 face down, 1 screen up. Eases between them. */
  private turn = 0;
  flip() {
    if (this.act) return;
    if (M.screwOnBit(this.state)) { this.ev.say('Put the screw on the magnetic mat first.'); return; }
    const why = M.flipBlock(this.state);
    if (why) { this.ev.say(why); return; }
    this.state.flipped = !this.state.flipped; this.audio.lay(); this.touch(); this.ev.changed();
  }
  refresh() { this.view.sync(this.state, this.rack.bit, { y: this.heldY() }); this.view.flip(this.turn); this.stale = false; }
  /** Where the gauge sits: on the work while a tool is engaged, else at the cursor. */
  get anchor() {
    const a = this.act;
    if (a?.k === 'turn') return this.screen(a.slot.x, a.slot.y, a.slot.z);
    if (a?.k === 'lever' || a?.k === 'press' || a?.k === 'scrub') return this.screen(a.t.x, a.t.y, a.t.z);
    if (a?.k === 'heat') { const c = this.dev.clips[a.i]; return this.screen(c.x, 8, c.z); }
    return this.cursor;
  }
  private get dev() { return M.dev(this.state); }
  get busy() { return this.act !== null; }
  get holding() { return this.act?.k === 'drag'; }

  leave() {
    if (this.act?.k === 'drag') this.release();
    this.act = null; this.hover = null;
    if (this.state.flipped && M.fitted(this.state, 'screen')) { this.state.flipped = false; this.turn = 0; this.refresh(); }
    this.marks.visible = this.ring.visible = false;
    this.rack.show(null);
  }

  pick(id: ToolId) {
    if (this.act || id === this.tool) return;
    if (M.screwOnBit(this.state)) { this.ev.say('Put the screw on the magnetic mat first.'); return; }
    this.tool = id; this.audio.lay();
  }

  // --- finding things under the cursor ---

  private screen(x: number, y: number, z: number) {
    const v = new THREE.Vector3(x, y, z).applyMatrix4(this.space.matrixWorld).project(this.cam);
    return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (0.5 - v.y * 0.5) * innerHeight };
  }
  private pxPerMm(x: number, y: number, z: number) {
    const a = this.screen(x, y, z), b = this.screen(x + 1, y, z);
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
  /** Cursor position on the horizontal plane y (mm). */
  private onPlane(y: number) {
    this.ray.setFromCamera(new THREE.Vector2((this.cursor.x / innerWidth) * 2 - 1, 1 - (this.cursor.y / innerHeight) * 2), this.cam);
    const inv = this.space.matrixWorld.clone().invert(), o = this.ray.ray.origin.clone().applyMatrix4(inv), d = this.ray.ray.direction.clone().transformDirection(inv);
    const t = d.y < -1e-4 ? (y - o.y) / d.y : 500;
    return { x: o.x + d.x * t, y, z: o.z + d.z * t };
  }
  benchPoint() { return this.onPlane(6); }

  private nearest(list: Target[]): Target | null {
    let best: Target | null = null, bd = Infinity;
    for (const t of list) {
      const p = this.screen(t.x, t.y, t.z), d = Math.hypot(p.x - this.cursor.x, p.y - this.cursor.y);
      const reach = Math.max(t.r * this.pxPerMm(t.x, t.y, t.z), this.finger ? 24 : 12);
      if (d < reach && d < bd) { bd = d; best = t; }
    }
    return best;
  }

  private find(): Target | null {
    const s = this.state, cover = M.fitted(s, 'cover');
    if (s.flipped) return this.findFront();
    const slots = this.dev.slots.filter(o => M.slotReachable(s, o));
    const pins = (): Target[] => M.connReachable(s) ? (['battery', 'flex'] as ConnId[]).map(id => ({ k: 'conn', id, ...this.dev.conns[id], r: 5 })) : [];
    const clips = (w: M.Clip): Target[] => cover ? this.dev.clips.flatMap((c, i) => s.clips[i] === w ? [{ k: 'clip' as const, i, x: c.x, y: 8, z: c.z, r: 9 }] : []) : [];
    const inSlots = (): Target[] => slots.flatMap(o => { const sc = M.screwIn(s, o.id); return sc ? [{ k: 'screw' as const, sc, slot: o, x: o.x, y: o.y + 0.6 + sc.depth * sc.len, z: o.z, r: 2.2 }] : []; });
    switch (this.tool) {
      case 'driver': {
        const on = M.screwOnBit(s), tin = this.overTin();
        if (on) {
          const holes = slots.filter(o => !M.screwIn(s, o.id) && M.fitted(s, o.part)).map((o): Target => ({ k: 'slot', slot: o, x: o.x, y: o.y, z: o.z, r: 3 }));
          return this.nearest(holes) ?? tin ?? this.overMat();
        }
        const loose = s.screws.flatMap((sc): Target[] => sc.at.k === 'mat' ? [{ k: 'screw', sc, x: sc.at.x, y: 3, z: sc.at.z, r: 3 }] : []);
        return this.nearest([...inSlots(), ...loose]) ?? tin;
      }
      case 'extractor': return this.nearest(inSlots());
      case 'heat': return this.dev.sealed ? this.nearest(clips('shut')) : null;
      case 'spudger': return this.nearest([...clips('shut'), ...pins(), ...(M.glueReachable(s) ? [{ k: 'glue' as const, ...this.dev.glue!, r: 12 }] : [])]);
      case 'tweezers': return this.nearest(pins().filter(t => t.k === 'conn' && (s.conns[t.id].bent || s.conns[t.id].on))) ?? this.overPart();
      case 'brush': return this.nearest([...(s.lint > 0 ? [{ k: 'dirt' as const, i: -1, x: 0, y: 4.4, z: this.dev.body.l / 2 + 1, r: 9 }] : []), ...(cover ? [] : this.dev.damp.flatMap((p, i) => s.rust[i] > 0 ? [{ k: 'dirt' as const, i, x: p.x, y: 5.4, z: p.z, r: 7 }] : []))]);
      case 'hand': return this.nearest([...clips('open'), ...pins().filter(t => t.k === 'conn' && !s.conns[t.id].on)]) ?? this.overPart();
    }
  }
  /** Screen up: only its edges, the screen itself and whatever lies on the bench. */
  private findFront(): Target | null {
    const s = this.state, on = M.fitted(s, 'screen'), edges = (w: M.Clip): Target[] => on ? this.dev.edges.flatMap((c, i) => s.edges[i] === w ? [{ k: 'clip' as const, front: true, i, x: c.x, y: FLIP_Y, z: c.z, r: 10 }] : []) : [];
    if (this.tool === 'spudger') return this.nearest(edges('shut'));
    if (this.tool === 'hand') return this.nearest(edges(on?.cracked ? 'broken' : 'open')) ?? this.overPart();
    return this.tool === 'tweezers' ? this.overPart() : null;
  }
  private overMat(): Target | null {
    const p = this.onPlane(2.5);
    return Math.abs(p.x - MAT.x) < MAT.w / 2 - 4 && Math.abs(p.z - MAT.z) < MAT.l / 2 - 4 ? { k: 'mat', ...p, r: 2 } : null;
  }
  private overTin(): Target | null {
    const p = this.onPlane(4), i = Math.floor((p.x - TIN.x + TIN.w / 2) / (TIN.w / 4));
    return i >= 0 && i < 4 && Math.abs(p.z - TIN.z) < TIN.l / 2 ? { k: 'tin', len: SCREW_LENGTHS[i], ...p, r: 2 } : null;
  }
  private overPart(): Target | null {
    const size = (t: Target) => { const g = this.dev.parts[(t as Extract<Target, { k: 'part' }>).p.kind]; return g.w * g.l; };
    const hits: Target[] = [];
    for (const p of this.state.parts) {
      const d = this.dev.parts[p.kind], y = (p.at === 'slot' ? d.y : 0) + d.h, c = this.onPlane(y);
      const cs = Math.cos(p.yaw), sn = Math.sin(p.yaw), dx = c.x - p.x, dz = c.z - p.z;
      const u = dx * cs - dz * sn, v = dx * sn + dz * cs;
      if (Math.abs(u) > d.w / 2 + 1 || Math.abs(v) > d.l / 2 + 1) continue;
      if (p.at === 'slot' && (p.kind === 'screen') !== this.state.flipped) continue;
      if (p.at === 'slot' && p.kind !== 'cover' && !this.state.flipped && M.fitted(this.state, 'cover')) continue;
      if (p.at === 'slot' && p.kind === 'port' && M.fitted(this.state, 'speaker')) continue;
      hits.push({ k: 'part', p, x: p.x, y, z: p.z, r: 5 });
    }
    // Small loose parts can be lying on the cover, so prefer the smallest hit.
    return hits.sort((a, b) => size(a) - size(b))[0] ?? null;
  }

  // --- pointer ---

  /** Holding something that a quick tap leaves as it was. */
  get still() { const a = this.act; return a?.k === 'lever' || (a?.k === 'turn' && a.sc.torque > 0); }

  /** A finger has no hover, so look again where it landed. True if there is something to do there. */
  press(x: number, y: number) {
    if (this.act) return false;
    this.cursor.set(x, y); this.hover = this.find();
    if (!this.hover) return false;
    this.down(); return true;
  }

  down() {
    const t = this.hover, s = this.state;
    if (this.act || !t) return;
    const bit = M.screwOnBit(s);
    if (this.tool === 'driver') {
      if (bit) {
        if (t.k === 'mat') { bit.at = { k: 'mat', x: t.x, z: t.z }; bit.torque = 0; this.audio.tick(); this.touch(); }
        else if (t.k === 'tin') {
          if (Math.abs(bit.len - t.len) > 0.1 || bit.wear >= 1) this.ev.say(bit.wear >= 1 ? 'Don\'t mix a worn screw in with the good ones.' : `That's the ${t.len.toFixed(1)} mm tray. This one is ${bit.len.toFixed(1)} mm.`);
          else { s.screws.splice(s.screws.indexOf(bit), 1); this.audio.tick(); this.touch(); }
        } else if (t.k === 'slot') {
          bit.at = { k: 'slot', id: t.slot.id }; bit.depth = 1; bit.torque = 0; this.audio.tick(); this.touch();
          this.startTurn(bit, t.slot, t);
        }
        return;
      }
      if (t.k === 'tin') { M.spareScrew(s, t.len); this.audio.tick(); this.touch(); return; }
      if (t.k !== 'screw') return;
      if (!t.slot) { t.sc.at = { k: 'bit' }; t.sc.depth = 1; this.audio.tick(); this.touch(); return; }
      this.startTurn(t.sc, t.slot, t);
    } else if (this.tool === 'extractor') {
      if (t.k !== 'screw' || !t.slot) return;
      if (t.sc.wear < 1) { this.ev.say('That head is still good. Use the driver.'); return; }
      this.act = { k: 'extract', sc: t.sc, slot: t.slot, at: 0 };
    } else if (this.tool === 'heat') {
      if (t.k === 'clip') { this.act = { k: 'heat', i: t.i, hot: 0 }; this.audio.blower(true); }
    } else if (t.k === 'dirt') {
      if (t.i >= 0 && s.conns.battery.on) {
        if (this.set.assist === 'guided') { this.ev.say('Unplug the battery before you put alcohol on the board.'); return; }
        const c = M.fitted(s, 'battery'); if (c) c.health = Math.max(20, c.health! - 14);
        this.audio.spark(); this.err('wet', 'Alcohol on a live board. It sparked, and the battery took some of it. Unplug it first.'); return;
      }
      this.act = { k: 'scrub', t, sound: 0 };
    } else if (t.k === 'glue') {
      if (s.conns.battery.on) { this.ev.say('Unplug the battery first.'); return; }
      this.act = { k: 'lever', t, at: 0, pull: 0, speed: 0 };
    } else if (t.k === 'clip' || t.k === 'conn') {
      if (this.tool === 'tweezers' && t.k === 'conn') {
        const c = s.conns[t.id];
        if (c.bent && !c.on) { this.act = { k: 'straighten', id: t.id, at: 0 }; return; }
        if (t.id === 'battery') {
          this.audio.spark(); c.on = false; c.bent = true;
          this.err('short', 'Steel tweezers bridged the battery contacts. Use the plastic spudger there.');
        } else this.ev.say('Use the spudger. Tweezers scratch the contacts.');
        return;
      }
      if (this.tool === 'spudger') {
        if (t.k === 'conn' && !s.conns[t.id].on) { this.ev.say('Already unplugged. Press it home with a fingertip.'); return; }
        this.act = { k: 'lever', t, at: 0, pull: 0, speed: 0 };
      } else {
        const p = this.onPlane(t.y);
        this.act = { k: 'press', t, at: 0, off: this.finger ? 0 : Math.hypot(p.x - t.x, p.z - t.z) / 5 };
      }
    } else if (t.k === 'part') this.grab(t.p);
  }

  private startTurn(sc: Screw, slot: Slot, t: { x: number; y: number; z: number }) {
    const p = this.screen(t.x, t.y, t.z), px = Math.hypot(p.x - this.cursor.x, p.y - this.cursor.y);
    const off = Math.min(1, px / Math.max(12, 2.2 * this.pxPerMm(t.x, t.y, t.z)));
    this.lean = 0;
    this.act = { k: 'turn', sc, slot, off: this.set.assist === 'guided' || this.finger ? 0 : off, press: 0, drag: 0, turned: 0, cool: 0, done: false };
  }

  private grab(p: M.Part) {
    const small = p.kind === 'plate' || p.kind === 'port' || p.kind === 'camera' || p.kind === 'buzzer';
    if (this.tool === 'hand' && small) { this.ev.say('Too small for fingers. Use the tweezers.'); return; }
    if (this.tool === 'tweezers' && (p.kind === 'cover' || p.kind === 'screen')) { this.ev.say(`Lift the ${p.kind} by hand.`); return; }
    if (p.at === 'slot') {
      const why = M.removeBlock(this.state, p);
      if (why) { this.ev.say(why); this.audio.lay(); return; }
      if (p.kind === 'port' && this.state.conns.flex.on && this.set.assist === 'guided') { this.ev.say('The flex is still plugged in at the top. Unplug it first or it will tear.'); return; }
      this.wasOn = p.kind === 'port' && this.state.conns.flex.on;
    }
    const c = this.onPlane(this.dev.parts[p.kind].y);
    this.act = { k: 'drag', p, dx: p.x - c.x, dz: p.z - c.z };
    p.at = 'held';
    if (this.wasOn) this.state.parts.forEach(q => { if (q === p) q.at = 'slot'; });
    this.audio.lay(); this.touch();
  }
  /** The port being dragged is still attached by its flex. */
  private wasOn = false;

  move(dx: number, dy: number) {
    const a = this.act;
    if (!a) return;
    if (a.k === 'turn') { if (this.finger) this.lean += dx; else a.drag += dx / 95; }
    else if (a.k === 'heat') { if (this.finger) this.reach = Math.max(12, Math.min(60, this.reach - dy * 0.25)); }
    else if (a.k === 'scrub') this.scrub(a, Math.hypot(dx, dy));
    else if (a.k === 'lever') a.pull += (Math.abs(dx) + Math.abs(dy)) * 0.5 + Math.max(0, -dy) * 0.5;
  }

  private scrub(a: Extract<Action, { k: 'scrub' }>, px: number) {
    const s = this.state, i = a.t.i, was = i < 0 ? s.lint : s.rust[i], now = Math.max(0, was - Math.min(px, 60) / 650);
    if (i < 0) s.lint = now; else s.rust[i] = now;
    if ((a.sound += px) > 50) { a.sound = 0; this.audio.scrub(); }
    this.touch();
    if (now > 0) return;
    this.act = null; this.audio.tick();
    if (i < 0) this.ev.say('Clean. That was half a pocket in there.');
    else if (s.rust.every(v => v <= 0)) this.ev.say('The board is clean again.');
    this.ev.changed();
  }

  /** How far the finger has slid off the screw, px. Holding it there keeps the driver turning. */
  private lean = 0;

  /** Returns true if the wheel was used by a tool, so the camera leaves it alone. */
  wheel(dir: number) {
    const a = this.act;
    if (a?.k === 'turn') { a.drag += dir * 0.1; return true; }
    if (a?.k === 'drag') { this.rotate(dir); return true; }
    if (this.tool === 'heat') { this.reach = Math.max(12, Math.min(60, this.reach - dir * 5)); return true; }
    return false;
  }
  rotate(dir: number) { if (this.act?.k === 'drag' && !this.wasOn) { this.act.p.yaw += dir * YAW_STEP; this.touch(); } }

  up() {
    const a = this.act;
    if (!a) return;
    if (a.k === 'turn') {
      this.act = null;
      if (a.sc.depth <= 0.4 && a.sc.torque > 0 && a.sc.torque < SNUG && a.turned > 0) this.ev.say('Seated but not snug yet.');
      this.ev.changed();
    } else if (a.k === 'drag') this.release();
    else { if (a.k === 'heat') this.audio.blower(false); this.act = null; }
  }

  private release() {
    const a = this.act;
    if (a?.k !== 'drag') return;
    this.act = null;
    const s = this.state, p = a.p, g = this.dev.parts[p.kind];
    if (this.wasOn) { // still tethered: it just drops back into place
      this.wasOn = false; M.installPart(s, p); this.audio.lay(); this.touch(); this.ev.changed(); return;
    }
    const yaw = Math.atan2(Math.sin(p.yaw), Math.cos(p.yaw));
    if (Math.hypot(p.x - g.x, p.z - g.z) < SNAP_MM) {
      const why = M.installBlock(s, p);
      if (why) this.ev.say(why);
      else if (this.set.assist !== 'guided' && Math.abs(yaw) > SNAP_YAW) this.ev.say('It has to line up. Scroll, or press Q and E, to rotate it.');
      else {
        M.installPart(s, p); this.audio.clip(); this.touch(); this.ev.changed();
        return;
      }
    }
    p.at = 'bench';
    this.clearOfPhone(p);
    this.audio.lay(); this.touch(); this.ev.changed();
  }

  /** Loose parts never rest on the open phone. */
  private clearOfPhone(p: M.Part) {
    const g = this.dev.parts[p.kind], c = Math.abs(Math.cos(p.yaw)), n = Math.abs(Math.sin(p.yaw)), hw = (g.w * c + g.l * n) / 2, hl = (g.w * n + g.l * c) / 2;
    p.x = Math.max(BENCH.x0 + hw, Math.min(BENCH.x1 - hw, p.x)); p.z = Math.max(BENCH.z0 + hl, Math.min(BENCH.z1 - hl, p.z));
    const ox = this.dev.body.w / 2 + hw + 3 - Math.abs(p.x), oz = this.dev.body.l / 2 + hl + 3 - Math.abs(p.z);
    if (ox > 0 && oz > 0) p.x = (p.x > 8 ? 1 : -1) * (this.dev.body.w / 2 + hw + 3);
  }

  private heldY() { return this.wasOn ? 11 : 15; }
  private touch() { this.stale = true; }
  private err(m: M.Mistake, text: string) { M.note(this.state, m); this.ev.mistake(m); this.ev.say(text, true); this.touch(); this.ev.changed(); }

  // --- per tick ---

  update(dt: number) {
    const s = this.state, a = this.act;
    if (!a) this.hover = this.find();
    if (a) switch (a.k) {
      case 'turn': this.tickTurn(a, dt); break;
      case 'lever': this.tickLever(a, dt); break;
      case 'press': {
        a.at += dt / 0.35;
        if (a.at < 1) break;
        this.act = null;
        if (a.t.k === 'clip') { (a.t.front ? s.edges : s.clips)[a.t.i] = 'shut'; this.audio.clip(); }
        else {
          const id = a.t.id, name = this.dev.conns[id].name.toLowerCase();
          if (this.set.assist !== 'guided' && a.off > 0.75 && !s.conns[id].bent) { s.conns[id].bent = true; this.audio.snap(); this.err('bent', `Pressed it off centre. The ${name} pins are bent, straighten them with the tweezers.`); break; }
          const r = M.setConn(s, id, true);
          if (r === 'bent') this.ev.say('Bent pins, it won\'t seat. Straighten them with the tweezers.');
          else if (r === 'nothing') this.ev.say('No good flex to plug in there.');
          else if (r === 'live') this.liveHit();
          else this.audio.connector();
        }
        this.touch(); this.ev.changed();
        break;
      }
      case 'straighten':
        a.at += dt / 1.4;
        if (a.at >= 1) { this.act = null; s.conns[a.id].bent = false; this.audio.tick(); this.ev.say('Pins are straight again.'); this.touch(); this.ev.changed(); }
        break;
      case 'extract':
        a.at += dt / 1.8; this.spin -= dt * 2.4;
        if (Math.floor(a.at * 14) !== Math.floor((a.at - dt / 1.8) * 14)) this.audio.ratchet(0.8);
        if (a.at >= 1) { this.act = null; a.sc.at = { k: 'gone' }; s.screws.splice(s.screws.indexOf(a.sc), 1); this.err('extract', `Out, but that screw is scrap. Take a ${a.slot.len.toFixed(1)} mm one from the tin when you refit it.`); this.audio.tick(); }
        break;
      case 'heat': {
        // Close is fast and easy to overdo, far is slow and safe.
        const w = s.warm, target = 1.9 * (22 / this.reach) ** 0.8;
        w[a.i] += (target - w[a.i]) * dt * 0.42; a.hot = w[a.i];
        for (let j = 0; j < w.length; j++) if (j !== a.i) w[j] += Math.max(0, w[a.i] - w[j]) * dt * 0.02;
        if (w[a.i] > 1.35) {
          this.act = null; this.audio.blower(false); w[a.i] = 0.9;
          const c = M.fitted(s, 'battery'); if (c) c.health = Math.max(20, c.health! - 9);
          this.err('cook', 'Too hot. You cooked it, and the battery took some of that.');
        }
        break;
      }
      case 'drag': this.tickDrag(a); break;
    }
    for (let j = 0; j < s.warm.length; j++) if (!(a?.k === 'heat' && a.i === j)) s.warm[j] *= Math.exp(-dt * 0.022);
    const goal = s.flipped ? 1 : 0;
    if (this.turn !== goal) { this.turn = Math.abs(goal - this.turn) < 0.01 ? goal : this.turn + Math.sign(goal - this.turn) * Math.min(dt * 2.4, Math.abs(goal - this.turn)); this.view.flip(this.turn); }
    this.poseTool(dt);
    this.drawMarks();
    if (this.stale) this.refresh();
  }

  private liveHit() {
    this.audio.spark(); this.ev.mistake('live');
    this.ev.say('Spark. The battery was still live, and the port assembly took the hit.', true);
  }

  private tickTurn(a: Extract<Action, { k: 'turn' }>, dt: number) {
    a.press = Math.min(1, a.press + dt / 0.45);
    if (this.finger) {
      const way = Math.sign(this.lean), k = Math.max(0, Math.min(1, (Math.abs(this.lean) - 12) / 60));
      if (a.press < Math.min(0.97, neededPressure(a.sc, way > 0, a.off) + 0.02 + (guided0(this.set) ? 0 : this.shake * 0.4 - this.grip))) return;
      // Slows down as the screw seats, so there is time to feel it and stop
      a.drag = way * k * dt * (way > 0 && a.sc.torque > 0 ? 0.34 : 1.9);
    }
    a.cool -= dt;
    const guided = this.set.assist === 'guided';
    let n = Math.max(-0.1, Math.min(0.1, a.drag));
    a.drag -= n;
    if (a.done) return;
    // Guided: the bit waits for enough pressure instead of slipping.
    if (guided && n && a.press < neededPressure(a.sc, n > 0, 0)) { a.drag += n; return; }
    if (guided) n = Math.max(-0.08, Math.min(0.08, n));
    if (!n || (a.cool > 0 && !guided)) { return; }
    const e = turnScrew(a.sc, a.slot, { turns: n, dt, pressure: a.press, offset: a.off, clutch: guided, extra: guided ? 0 : this.shake * 0.4 - this.grip });
    if (e !== 'slip' && e !== 'stripped') { this.spin += n; const k = Math.floor((a.turned + n) * 9); if (k !== Math.floor(a.turned * 9)) this.audio.ratchet(Math.min(1, a.sc.torque)); a.turned += n; }
    if (e === 'slip') { a.cool = 0.45; a.press = 0.1; a.drag = 0; this.audio.slip(); this.ev.say(a.sc.wear >= 1 ? 'The head is stripped. The extractor will get it out.' : 'The bit slipped. Press down longer before turning.', true); }
    else if (e === 'stripped') { a.done = true; this.audio.snap(); this.err('strip', n > 0 ? 'Over-tightened. The head is stripped.' : 'The head is stripped. The extractor will get it out.'); }
    else if (e === 'snug') this.audio.snug();
    else if (e === 'out') { a.sc.at = { k: 'bit' }; this.act = null; this.audio.tick(); this.ev.changed(); }
    else if (e === 'board') { a.done = true; this.state.boardCut = true; this.audio.snap(); this.err('board', 'That screw was too long. It went through the main board.'); }
    this.touch();
  }

  private tickLever(a: Extract<Action, { k: 'lever' }>, dt: number) {
    const front = a.t.k === 'clip' && a.t.front;
    if (a.t.k === 'clip' && !front && this.dev.sealed && this.state.warm[a.t.i] < 0.6) {
      this.act = null; this.audio.lay(); this.ev.say('The adhesive is still cold. Warm this stretch with the heat gun first.'); return;
    }
    const s = this.state, clip = a.t.k === 'clip', guided = this.set.assist === 'guided';
    a.speed += (a.pull / dt - a.speed) * Math.min(1, dt * 14);
    const limit = this.limit(a);
    let gain = a.pull / (clip ? 85 : a.t.k === 'glue' ? 260 : 60);
    a.pull = 0;
    if (guided) gain = Math.min(gain, 0.035);
    a.at += gain;
    if (a.at > 0.3 && a.speed > limit && !guided) {
      this.act = null; this.audio.snap();
      if (a.t.k === 'clip' && front) {
        const p = M.fitted(s, 'screen')!; s.edges[a.t.i] = 'open';
        if (p.cracked) this.ev.say('More cracks. That screen is scrap anyway.'); else { p.cracked = true; this.err('glass', 'Too quick. The screen cracked.'); }
        this.touch(); this.ev.changed(); return;
      }
      if (a.t.k === 'clip' && this.dev.sealed) { M.fitted(s, 'cover')!.cracked = true; this.err('crack', 'Too quick. The glass back cracked.'); return; }
      if (a.t.k === 'glue') { s.glued = false; const c = M.fitted(s, 'battery'); if (c) c.health = 0; }
      if (a.t.k === 'clip') { s.clips[a.t.i] = 'broken'; this.err('clip', `Too quick. The ${this.dev.clips[a.t.i].name} clip snapped.`); }
      else if (a.t.k === 'glue') this.err('cell', 'Too rough. The cell is bent, so that battery is scrap now.');
      else { s.conns[a.t.id].on = false; s.conns[a.t.id].bent = true; this.err('bent', `Yanked it. The ${this.dev.conns[a.t.id].name.toLowerCase()} pins are bent.`); }
      return;
    }
    if (a.t.k === 'clip' && !front) {
      const held = this.dev.slots.some(o => o.part === 'cover' && M.screwIn(s, o.id));
      const cover = M.fitted(s, 'cover')!;
      if (held && a.at > 0.55) {
        if (guided || a.at < 1.6) { if (!a.t.r) return; a.t.r = 0; this.ev.say('It\'s flexing but not lifting. Screws are still holding the cover.'); if (guided) this.act = null; return; }
        this.act = null; cover.cracked = true; this.audio.snap(); this.err('crack', 'The back cover cracked. It was still screwed down.');
        return;
      }
    }
    if (a.at < 1) return;
    this.act = null;
    if (a.t.k === 'clip') { (front ? s.edges : s.clips)[a.t.i] = 'open'; front ? this.audio.tear() : this.audio.clip(); }
    else if (a.t.k === 'glue') { s.glued = false; this.audio.tear(); this.ev.say('The adhesive let go. Lift the battery out by hand.'); }
    else if (M.setConn(s, a.t.id, false) === 'live') this.liveHit();
    else this.audio.connector();
    this.touch(); this.ev.changed();
  }

  private limit(a: Extract<Action, { k: 'lever' }>) { return (a.t.k === 'clip' ? 750 : 520) * this.touchy * (1 - this.shake * 0.35); }

  private tickDrag(a: Extract<Action, { k: 'drag' }>) {
    const p = a.p, c = this.onPlane(this.heldY());
    let x = c.x + a.dx, z = c.z + a.dz;
    if (this.wasOn) {
      const g = this.dev.parts.port, d = Math.hypot(x - g.x, z - g.z);
      if (d > 34) {
        this.wasOn = false; p.at = 'slot'; M.removePart(this.state, p); this.audio.tear();
        this.ev.mistake('torn'); this.ev.say('The flex was still plugged in. It tore.', true); this.ev.changed();
      } else { x = g.x + (x - g.x) * 0.35; z = g.z + (z - g.z) * 0.35; }
    } else if (this.set.assist === 'guided' && Math.hypot(x - this.dev.parts[p.kind].x, z - this.dev.parts[p.kind].z) < SNAP_MM * 1.6 && !M.installBlock(this.state, p)) p.yaw *= 0.8;
    p.x = Math.max(BENCH.x0, Math.min(BENCH.x1, x)); p.z = Math.max(BENCH.z0, Math.min(BENCH.z1, z));
    this.touch();
  }

  // --- feedback ---

  private poseTool(dt: number) {
    const a = this.act, t = this.hover;
    let goal: { x: number; y: number; z: number };
    if (a?.k === 'turn' || a?.k === 'extract') goal = { x: a.slot.x, y: a.slot.y + 0.35 + a.sc.depth * a.sc.len, z: a.slot.z };
    else if (a?.k === 'heat' || (this.tool === 'heat' && t?.k === 'clip')) { const c = this.dev.clips[a?.k === 'heat' ? a.i : (t as Extract<Target, { k: 'clip' }>).i]; goal = { x: c.x, y: 8 + this.reach, z: c.z }; }
    else if (a?.k === 'lever') goal = { x: a.t.x, y: a.t.y + a.at * 1.4, z: a.t.z };
    else if (a?.k === 'scrub') { const w = performance.now() / 1000, left = a.t.i < 0 ? this.state.lint : this.state.rust[a.t.i]; goal = { x: a.t.x + Math.sin(w * 26) * 4 * Math.min(1, left + 0.4), y: a.t.y, z: a.t.z + Math.cos(w * 17) * 1.5 }; }
    else if (a?.k === 'straighten') goal = this.dev.conns[a.id];
    else if (a?.k === 'drag') { const c = this.onPlane(this.heldY() + 1); goal = c; }
    else if (t && t.k !== 'part') goal = { x: t.x, y: t.y + (M.screwOnBit(this.state) && this.tool === 'driver' ? 6 : 2.5), z: t.z };
    else { const over = this.onPlane(10); goal = Math.abs(over.x) < this.dev.body.w / 2 + 5 && Math.abs(over.z) < this.dev.body.l / 2 + 4 ? this.onPlane(12) : this.onPlane(6); }
    const k = 1 - Math.exp(-dt * (a ? 40 : 26));
    this.tip.x += (goal.x - this.tip.x) * k; this.tip.y += (goal.y - this.tip.y) * k; this.tip.z += (goal.z - this.tip.z) * k;
    this.rack.group.position.copy(this.tip);
    if (this.shake > 0) { const w = performance.now() / 1000, q = this.shake * 0.9; this.rack.group.position.x += Math.sin(w * 31) * q; this.rack.group.position.z += Math.cos(w * 27) * q; }
    this.rack.hands(this.showHands);
    // On a phone the glove only shows up while it works. Parked, it covers half the bench.
    this.rack.show(this.finger && !a && !M.screwOnBit(this.state) ? null : this.tool);
    this.rack.pose(this.spin, a?.k === 'drag' || a?.k === 'straighten' ? 1 : 0, a?.k === 'lever' ? Math.min(1.4, a.at) : 0);
  }

  private drawMarks() {
    const t = this.hover, a = this.act, show = this.set.assist !== 'manual';
    this.ring.visible = show && !a && !!t && (t.k === 'screw' || t.k === 'slot');
    if (this.ring.visible) this.ring.position.set(t!.x, t!.y + 0.1, t!.z);
    let r: { x: number; y: number; z: number; w: number; l: number; yaw: number } | null = null;
    if (a?.k === 'drag' && !this.wasOn && !M.installBlock(this.state, a.p)) { const g = this.dev.parts[a.p.kind]; if (Math.hypot(a.p.x - g.x, a.p.z - g.z) < 60) r = { x: g.x, y: g.y + g.h, z: g.z, w: g.w, l: g.l, yaw: 0 }; }
    else if (!a && t?.k === 'part') { const g = this.dev.parts[t.p.kind]; r = { x: t.p.x, y: t.y, z: t.p.z, w: g.w, l: g.l, yaw: t.p.yaw }; }
    else if (!a && t?.k === 'dirt') r = { x: t.x, y: t.y, z: t.z, w: 13, l: 10, yaw: 0 };
    else if (!a && t?.k === 'clip') r = { x: t.x, y: t.y + 0.5, z: t.z, w: 11, l: 11, yaw: 0 };
    else if (!a && t?.k === 'glue') r = { x: t.x, y: 6.6, z: t.z - 2, w: 40, l: 9, yaw: 0 };
    else if (!a && t?.k === 'conn') r = { x: t.x, y: t.y + 1, z: t.z, w: 11, l: 7, yaw: 0 };
    this.marks.visible = show && !!r;
    if (!r) return;
    const pos = this.marks.geometry.attributes.position as THREE.BufferAttribute, leg = Math.min(6, r.w * 0.22, r.l * 0.3);
    let i = 0;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = sx * (r.w / 2 + 1), z = sz * (r.l / 2 + 1);
      pos.setXYZ(i++, x, 0, z); pos.setXYZ(i++, x - sx * leg, 0, z); pos.setXYZ(i++, x, 0, z); pos.setXYZ(i++, x, 0, z - sz * leg);
    }
    pos.needsUpdate = true;
    this.marks.position.set(r.x, r.y, r.z); this.marks.rotation.y = r.yaw;
  }

  gauge(): Gauge | null {
    const a = this.act;
    if (!a) return null;
    if (a.k === 'turn') {
      const sc = a.sc;
      if (sc.wear >= 1) return { value: 1, text: 'Stripped', tone: 'bad' };
      if (a.turned > 0 && sc.torque > 0) return { value: sc.torque / 1.35, mark: SNUG / 1.35, text: sc.torque >= SNUG ? 'Snug' : 'Tightening', tone: sc.torque > 1.1 ? 'bad' : sc.torque >= SNUG ? 'good' : 'idle' };
      if (a.turned === 0) { const need = neededPressure(sc, sc.depth > 0.9, a.off); return { value: a.press, mark: need, text: a.press >= need ? 'Turn' : 'Press', tone: a.press >= need ? 'good' : 'idle' }; }
      return { value: 1 - sc.depth, text: `${(Math.max(0, sc.depth) * TURNS).toFixed(1)} turns out`, tone: 'idle' };
    }
    if (a.k === 'lever') { const limit = this.limit(a); return { value: Math.min(1, a.at), text: a.speed > limit * 0.65 ? 'Slower' : 'Ease it up', tone: a.speed > limit * 0.65 ? 'bad' : 'idle' }; }
    if (a.k === 'heat') { const v = this.state.warm[a.i]; return { value: Math.min(1, v / 1.35), mark: 0.6 / 1.35, text: `${Math.round(22 + v * 62)}°`, tone: v > 1.1 ? 'bad' : v >= 0.6 ? 'good' : 'idle' }; }
    if (a.k === 'scrub') return { value: 1 - (a.t.i < 0 ? this.state.lint : this.state.rust[a.t.i]), text: 'Scrub', tone: 'idle' };
    if (a.k === 'press') return { value: a.at, text: 'Press', tone: 'idle' };
    if (a.k === 'straighten') return { value: a.at, text: 'Straighten', tone: 'idle' };
    if (a.k === 'extract') return { value: a.at, text: 'Extract', tone: 'idle' };
    if (this.wasOn) return { value: 0.6, text: 'Something\'s pulling', tone: 'bad' };
    return null;
  }

  /** Label for whatever is under the cursor. */
  caption(): string {
    if (this.act) return '';
    const t = this.hover, s = this.state, manual = this.set.assist === 'manual', bit = M.screwOnBit(s);
    if (!t) return bit ? 'Screw on the bit. Park it on the magnetic mat.' : '';
    switch (t.k) {
      case 'screw': return manual ? 'Screw' : t.slot ? `${t.sc.len.toFixed(1)} mm screw${t.sc.wear >= 1 ? ', stripped' : t.sc.torque < SNUG ? ', loose' : ''}` : `${t.sc.len.toFixed(1)} mm screw. Click to pick up`;
      case 'slot': return this.set.assist === 'guided' ? `${this.dev.parts[t.slot.part].name} hole, takes ${t.slot.len.toFixed(1)} mm` : `${this.dev.parts[t.slot.part].name} hole`;
      case 'mat': return 'Set the screw down here';
      case 'tin': return bit ? `${t.len.toFixed(1)} mm tray` : `Spare ${t.len.toFixed(1)} mm screw`;
      case 'dirt': return t.i < 0 ? 'Lint in the charging port' : 'Corrosion';
      case 'clip': { if (t.front) return this.tool === 'hand' ? 'Press the screen down' : `Screen, ${this.dev.edges[t.i].name} edge`; const n = this.dev.clips[t.i].name, w = s.warm[t.i]; if (this.dev.sealed) return this.tool === 'hand' ? 'Press the seal shut' : `Seal, ${n}, ${w < 0.25 ? 'cold' : w < 0.6 ? 'warming up' : 'soft enough to pry'}`; return this.tool === 'hand' ? 'Press the clip shut' : `Cover clip, ${n}`; }
      case 'conn': { const c = s.conns[t.id]; return `${this.dev.conns[t.id].name}, ${c.bent ? 'pins bent' : c.on ? 'plugged in' : 'unplugged'}`; }
      case 'glue': return 'Battery adhesive';
      case 'part': return (t.p.fresh ? 'New ' + this.dev.parts[t.p.kind].name.toLowerCase() : this.dev.parts[t.p.kind].name) + (t.p.kind === 'port' && t.p.port!.torn ? ', torn flex' : t.p.cracked ? ', cracked' : t.p.dead && !t.p.fresh ? ', dead' : t.p.fresh && t.p.grade === 'third-party' ? ', third-party' : '');
    }
  }
}

export { TOOLS };
