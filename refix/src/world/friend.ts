// Another player, as you see them: a person with a name over their head, their bench and what is lying on it.
import * as THREE from 'three';
import type { Mate, Pose } from '../net/coop.ts';
import { isGadgetState, type AnyState } from '../repair/catalog.ts';
import { GADGETS } from '../repair/gadgets.ts';
import { GadgetView } from '../repair/gadgetView.ts';
import { PhoneView } from '../repair/phoneView.ts';
import { PEOPLE } from '../sim/people.ts';
import type { Materials } from './materials.ts';
import { SHIRTS } from './human.ts';
import { Person } from './person.ts';
import { canvasTexture } from './textures.ts';
import type { Seat } from './workshop.ts';

export const shirtCss = (seat: number) => `#${SHIRTS[seat % 4].toString(16).padStart(6, '0')}`;
export interface Load { state: AnyState | null; tint: number; where: string; x: number; y: number; z: number; yaw: number }

export class Friend {
  readonly group = new THREE.Group();
  readonly mate: Mate;
  private person: Person;
  private sign: THREE.Sprite; private bubble: THREE.Sprite | null = null; private hush = 0;
  x = 1.15; z = 1.3; private yaw = 0;
  zone = 'shop';
  /** Their work, wherever it lies. */
  readonly work = new THREE.Group();
  private phone: PhoneView | null = null; private other: GadgetView | null = null; private hidden = new THREE.Group();
  private load: Load | null = null; private at: Seat; private mats: Materials;

  constructor(mate: Mate, at: Seat, mats: Materials) {
    this.mate = mate; this.at = at; this.mats = mats;
    this.person = new Person({ ...PEOPLE[mate.look % PEOPLE.length].look, top: SHIRTS[mate.seat % 4] }); this.person.mood = 0.5; this.group.add(this.person.group);
    this.sign = label(mate.name, '#ffffff', shirtCss(mate.seat)); this.sign.position.y = 2.02; this.group.add(this.sign);
    this.work.visible = false;
  }
  /** Something too big to share the mat with the phone gear. */
  get big() { return !!this.load?.state && isGadgetState(this.load.state) && this.load.where === 'bench'; }
  say(text: string) { this.bubble?.removeFromParent(); this.bubble?.material.map?.dispose(); this.bubble = label(text, '#14191a', '#eef2ef'); this.bubble.position.y = 2.2; this.group.add(this.bubble); this.hush = 4.5; this.person.say(Math.min(3, 0.6 + text.length / 14)); }

  /** What they are repairing changed, or moved. */
  carry(l: Load) {
    this.load = l; const s = l.state;
    if (!s) { this.work.visible = false; return; }
    if (isGadgetState(s)) { const v = this.other ??= this.add(new GadgetView()); v.tint = l.tint; v.sync(s, null); v.body.scale.setScalar(1); v.body.parent!.scale.setScalar(GADGETS[s.model].k); v.hideTray(l.where !== 'bench'); }
    else { const v = this.phone ??= this.add(new PhoneView(this.mats)); v.tint = l.tint; v.sync(s, this.hidden); v.flip(s.flipped ? 1 : 0); }
    if (this.phone) this.phone.phone.parent!.visible = !isGadgetState(s); if (this.other) this.other.body.parent!.visible = isGadgetState(s);
  }
  private add<T extends PhoneView | GadgetView>(v: T): T { const g = new THREE.Group(); g.add('phone' in v ? v.phone : v.body, v.bench); this.work.scale.setScalar(0.001); this.work.add(g); return v; }

  /** `shown` is the place you are in yourself. */
  step(dt: number, shown: string, eye: THREE.Vector3) {
    const p: Pose | null = this.mate.pose, was = { x: this.x, z: this.z };
    if (p) {
      if (p.zone !== this.zone || Math.hypot(p.x - this.x, p.z - this.z) > 3.5) { this.zone = p.zone; this.x = was.x = p.x; this.z = was.z = p.z; }
      const d = Math.hypot(p.x - this.x, p.z - this.z), k = Math.min(1, dt * (d > 0.6 ? 7 : 5)); this.x += (p.x - this.x) * k; this.z += (p.z - this.z) * k;
      const to = p.yaw + Math.PI, turn = Math.atan2(Math.sin(to - this.yaw), Math.cos(to - this.yaw)); this.yaw += turn * Math.min(1, dt * 9);
      this.person.pose = p.doing === 'bench' ? 'work' : p.seated ? 'sit' : p.doing === 'talk' ? 'talk' : 'stand';
    }
    this.group.visible = !!p && this.zone === shown; this.group.position.set(this.x, 0, this.z); this.person.group.rotation.y = this.yaw;
    const near = Math.hypot(eye.x - this.x, eye.z - this.z); this.person.close = near < 7; this.person.look = near < 2.2 && p?.doing !== 'bench' ? eye : null;
    if (this.group.visible) this.person.update(dt, Math.min(Math.hypot(this.x - was.x, this.z - was.z), dt * 3));
    if (this.bubble && (this.hush -= dt) <= 0) { this.bubble.removeFromParent(); this.bubble = null; }
    const l = this.load; this.work.visible = !!l?.state && shown === 'shop' && l.where !== 'away' && (l.where !== 'hand' || this.zone === 'shop');
    if (!this.work.visible || !l) return;
    if (l.where === 'bench') { this.work.position.set(this.at.x, this.at.y, this.at.z); this.work.rotation.y = this.at.yaw; }
    else if (l.where === 'hand') { this.work.position.set(this.x + Math.sin(this.yaw) * 0.42, 1.02, this.z + Math.cos(this.yaw) * 0.42); this.work.rotation.y = this.yaw; }
    else { this.work.position.set(l.x, l.y, l.z); this.work.rotation.y = l.yaw; }
  }
  dispose() { this.person.dispose(); this.group.removeFromParent(); this.work.removeFromParent(); this.work.traverse(o => { (o as THREE.Mesh).geometry?.dispose(); }); }
}

/** Words that float over a head, always facing you. */
function label(text: string, ink: string, paper: string) {
  const pad = 26, c = document.createElement('canvas').getContext('2d')!; c.font = '600 44px Geist, sans-serif'; const w = Math.ceil(c.measureText(text).width) + pad * 2;
  const t = canvasTexture(w, 76, g => { g.fillStyle = paper; g.beginPath(); g.roundRect(0, 0, w, 76, 14); g.fill(); g.fillStyle = ink; g.font = '600 44px Geist, sans-serif'; g.textBaseline = 'middle'; g.fillText(text, pad, 40); });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); s.scale.set(w / 76 * 0.1, 0.1, 1); s.renderOrder = 8;
  return s;
}
