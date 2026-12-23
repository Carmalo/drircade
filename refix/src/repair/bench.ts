// What every repair on the bench shares: finding things under the cursor, turning screws, posing the tool.
import * as THREE from 'three';
import type { Audio } from '../engine/audio.ts';
import type { Settings } from '../engine/settings.ts';
import { neededPressure, SNUG, TURNS, turnScrew, type Screw } from './fastener.ts';
import type { Slot } from './layout.ts';
import type { Mistake } from './model.ts';
import type { ToolId, ToolRack } from './tools.ts';

export interface Gauge { value: number; mark?: number; text: string; tone: 'idle' | 'good' | 'bad' }
export interface BenchEvents {
  say(text: string, bad?: boolean): void;
  mistake(m: Mistake): void;
  changed(): void;
}
export interface Hole { id: string; part: string; x: number; y: number; z: number; len: number }
export interface Turn { k: 'turn'; sc: Screw; slot: Hole; off: number; press: number; drag: number; turned: number; cool: number; done: boolean }
export interface Frame { x: number; y: number; z: number; w: number; l: number; yaw: number }
interface At { x: number; y: number; z: number; r: number }

export abstract class BenchCore {
  tool: ToolId = 'hand';
  readonly rack: ToolRack;
  /** The bench in the units of whatever lies on it, origin at its middle. */
  readonly space = new THREE.Group();
  readonly cursor = new THREE.Vector2();
  protected tip = new THREE.Vector3(60, 20, 90);
  protected spin = 0;
  private ray = new THREE.Raycaster();
  protected marks: THREE.LineSegments;
  protected ring: THREE.Mesh;
  protected audio: Audio;
  protected set: Settings;
  protected ev: BenchEvents;
  protected cam: THREE.PerspectiveCamera;
  protected stale = true;
  /** 0 steady to 1 badly shaking, from hunger and thirst. */
  shake = 0;
  /** Less pressure needed, from a better driver and practice. */
  grip = 0;
  /** How much faster you can pry before something snaps. */
  touchy = 1;
  showHands = true;
  /** Working with a finger: bigger targets, and the bit centres itself. */
  finger = false;
  /** Millimetres in one unit of `space`. */
  k = 1;
  /** How far the finger has slid off the screw, px. Holding it there keeps the driver turning. */
  protected lean = 0;

  constructor(rack: ToolRack, cam: THREE.PerspectiveCamera, audio: Audio, set: Settings, ev: BenchEvents) {
    this.rack = rack; this.cam = cam; this.audio = audio; this.set = set; this.ev = ev;
    const teal = new THREE.Color(0x7fc4be);
    this.marks = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: teal, depthTest: false, transparent: true, opacity: 0.85 }));
    this.marks.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(16 * 3), 3));
    this.marks.frustumCulled = false; this.marks.renderOrder = 5;
    this.ring = new THREE.Mesh(new THREE.RingGeometry(1.75, 2, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: teal, depthTest: false, transparent: true, opacity: 0.85 }));
    this.ring.renderOrder = 5;
    this.space.add(this.marks, this.ring);
  }
  applySettings(s: Settings) { this.set = s; }
  protected get guided() { return this.set.assist === 'guided'; }
  protected touch() { this.stale = true; }

  protected screen(x: number, y: number, z: number) {
    const v = new THREE.Vector3(x, y, z).applyMatrix4(this.space.matrixWorld).project(this.cam);
    return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (0.5 - v.y * 0.5) * innerHeight };
  }
  protected pxPerMm(x: number, y: number, z: number) {
    const a = this.screen(x, y, z), b = this.screen(x + 1, y, z);
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
  /** Cursor position on the horizontal plane y. */
  protected onPlane(y: number) {
    this.ray.setFromCamera(new THREE.Vector2((this.cursor.x / innerWidth) * 2 - 1, 1 - (this.cursor.y / innerHeight) * 2), this.cam);
    const inv = this.space.matrixWorld.clone().invert(), o = this.ray.ray.origin.clone().applyMatrix4(inv), d = this.ray.ray.direction.clone().transformDirection(inv);
    const t = d.y < -1e-4 ? (y - o.y) / d.y : 500;
    return { x: o.x + d.x * t, y, z: o.z + d.z * t };
  }
  benchPoint() { return this.onPlane(6); }
  protected nearest<T extends At>(list: T[]): T | null {
    let best: T | null = null, bd = Infinity;
    for (const t of list) {
      const p = this.screen(t.x, t.y, t.z), d = Math.hypot(p.x - this.cursor.x, p.y - this.cursor.y);
      const reach = Math.max(t.r * this.pxPerMm(t.x, t.y, t.z), this.finger ? 24 : 12);
      if (d < reach && d < bd) { bd = d; best = t; }
    }
    return best;
  }

  // --- screws ---

  protected newTurn(sc: Screw, slot: Hole, t: { x: number; y: number; z: number }): Turn {
    const p = this.screen(t.x, t.y, t.z), px = Math.hypot(p.x - this.cursor.x, p.y - this.cursor.y);
    const off = Math.min(1, px / Math.max(12, 2.2 * this.pxPerMm(t.x, t.y, t.z)));
    this.lean = 0;
    return { k: 'turn', sc, slot, off: this.guided || this.finger ? 0 : off, press: 0, drag: 0, turned: 0, cool: 0, done: false };
  }
  protected stripped(_text: string) {}
  /** One tick of holding the driver. Returns what happened, or null if nothing did. */
  protected runTurn(a: Turn, dt: number) {
    a.press = Math.min(1, a.press + dt / 0.45);
    if (this.finger) {
      const way = Math.sign(this.lean), k = Math.max(0, Math.min(1, (Math.abs(this.lean) - 12) / 60));
      if (a.press < Math.min(0.97, neededPressure(a.sc, way > 0, a.off) + 0.02 + (this.guided ? 0 : this.shake * 0.4 - this.grip))) return null;
      // Slows down as the screw seats, so there is time to feel it and stop
      a.drag = way * k * dt * (way > 0 && a.sc.torque > 0 ? 0.34 : 1.9);
    }
    a.cool -= dt;
    const guided = this.guided;
    let n = Math.max(-0.1, Math.min(0.1, a.drag));
    a.drag -= n;
    if (a.done) return null;
    // Guided: the bit waits for enough pressure instead of slipping.
    if (guided && n && a.press < neededPressure(a.sc, n > 0, 0)) { a.drag += n; return null; }
    if (guided) n = Math.max(-0.08, Math.min(0.08, n));
    if (!n || (a.cool > 0 && !guided)) return null;
    const e = turnScrew(a.sc, a.slot as Slot, { turns: n, dt, pressure: a.press, offset: a.off, clutch: guided, extra: guided ? 0 : this.shake * 0.4 - this.grip });
    if (e !== 'slip' && e !== 'stripped') { this.spin += n; const k = Math.floor((a.turned + n) * 9); if (k !== Math.floor(a.turned * 9)) this.audio.ratchet(Math.min(1, a.sc.torque)); a.turned += n; }
    if (e === 'slip') { a.cool = 0.45; a.press = 0.1; a.drag = 0; this.audio.slip(); this.ev.say(a.sc.wear >= 1 ? 'The head is stripped. The extractor will get it out.' : 'The bit slipped. Press down longer before turning.', true); }
    else if (e === 'stripped') { a.done = true; this.audio.snap(); this.stripped(n > 0 ? 'Over-tightened. The head is stripped.' : 'The head is stripped. The extractor will get it out.'); }
    else if (e === 'snug') this.audio.snug();
    this.touch();
    return e;
  }
  protected turnGauge(a: Turn): Gauge {
    const sc = a.sc;
    if (sc.wear >= 1) return { value: 1, text: 'Stripped', tone: 'bad' };
    if (a.turned > 0 && sc.torque > 0) return { value: sc.torque / 1.35, mark: SNUG / 1.35, text: sc.torque >= SNUG ? 'Snug' : 'Tightening', tone: sc.torque > 1.1 ? 'bad' : sc.torque >= SNUG ? 'good' : 'idle' };
    if (a.turned === 0) { const need = neededPressure(sc, sc.depth > 0.9, a.off); return { value: a.press, mark: need, text: a.press >= need ? 'Turn' : 'Press', tone: a.press >= need ? 'good' : 'idle' }; }
    return { value: 1 - sc.depth, text: `${(Math.max(0, sc.depth) * TURNS).toFixed(1)} turns out`, tone: 'idle' };
  }

  // --- the tool in your hand ---

  /** Eases the tool towards a point. The rack keeps its real size, whatever the bench is scaled to. */
  protected moveTool(goal: { x: number; y: number; z: number }, busy: boolean, dt: number) {
    const k = 1 - Math.exp(-dt * (busy ? 40 : 26)), g = this.rack.group;
    this.tip.x += (goal.x - this.tip.x) * k; this.tip.y += (goal.y - this.tip.y) * k; this.tip.z += (goal.z - this.tip.z) * k;
    g.position.copy(this.tip);
    if (this.shake > 0) { const w = performance.now() / 1000, q = this.shake * 0.9 / this.k; g.position.x += Math.sin(w * 31) * q; g.position.z += Math.cos(w * 27) * q; }
    this.rack.hands(this.showHands);
  }
  /** Hand the tools over to this bench. */
  equip() { this.space.add(this.rack.group); this.rack.group.scale.setScalar(1 / this.k); this.rack.bit.scale.setScalar(this.k); }

  protected drawFrame(r: Frame | null) {
    this.marks.visible = this.set.assist !== 'manual' && !!r;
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
}
