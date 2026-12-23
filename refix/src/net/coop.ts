// Who is in the shop with you and keeping everybody's copy in step. No rendering, no sockets, so it runs in a test.
import type { Life } from '../sim/life.ts';
import { adopt, apply, diff, shared, type Patch, type Shared } from './share.ts';

export const VERSION = 1, MOST = 4;
/** Letters that can't be mistaken for one another when read out loud. */
const LETTERS = 'ABCDEFGHJKLMNPRSTUVWXYZ';
export const newCode = (r: () => number = Math.random) => Array.from({ length: 5 }, () => LETTERS[Math.floor(r() * LETTERS.length)]).join('');
export const cleanCode = (t: string) => t.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
export const cleanName = (t: string) => t.replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 14).trim();

export interface Wire { send(m: Msg): void; close(): void }
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Msg = { t: string; f: string; to?: string } & Record<string, any>;
export interface Pose { x: number; z: number; yaw: number; zone: string; doing: string; seated: boolean; speed: number }
export interface Mate { id: string; name: string; look: number; seat: number; pose: Pose | null; seen: number; /** What they are working on, for when they drop out. */ job: unknown; asleep: boolean }

export interface CoopEvents {
  life(): Life;
  /** What a newcomer needs besides the books: clock, customer, parcels, lamps. */
  scene(): Record<string, unknown>;
  joined(m: Mate): void; left(m: Mate): void;
  /** You're in. */
  welcome(scene: Record<string, unknown>): void;
  /** Someone else changed the business. */
  changed(was: Shared): void;
  /** Anything this file doesn't deal with itself. */
  heard(m: Msg, from: Mate | null): void;
  ended(why: 'closed' | 'lost' | 'full' | 'version' | 'nobody'): void;
}

const now = () => performance.now() / 1000;
export class Coop {
  role: 'solo' | 'host' | 'guest' = 'solo';
  code = ''; me = ''; seat = 0; host = ''; name = ''; look = 0;
  readonly mates = new Map<string, Mate>();
  private wire: Wire | null = null;
  private on: CoopEvents;
  private base: Shared | null = null; private rev = 0;
  // host
  private heardUpTo = new Map<string, number>(); private ackDue = false; private taken = new Map<string, string>();
  // guest
  private mine: Shared | null = null; private pending: { n: number; p: Patch; at: number }[] = []; private n = 0; private asked = 0;
  private waiting = new Map<number, (ok: boolean) => void>(); private q = 0;
  private hello = 0; private began = 0; private tickIn = 0;
  /** Seconds the host has been silent. */
  silent = 0;
  constructor(on: CoopEvents) { this.on = on; }
  get live() { return this.role !== 'solo'; }
  get joining() { return this.role === 'guest' && !this.base; }
  get crew() { return this.mates.size + 1; }

  open(id: string, name: string, look: number, code: string, wire: Wire, role: 'host' | 'guest') {
    this.close(false); Object.assign(this, { role, me: id, name, look, code, wire, seat: 0, host: role === 'host' ? id : '', rev: 0, n: 0, silent: 0, began: now(), hello: 0, asked: 0 });
    if (role === 'host') this.base = shared(this.on.life());
  }
  close(tell = true) {
    if (tell && this.wire) this.send({ t: 'bye' });
    this.wire?.close(); this.wire = null; this.role = 'solo'; this.base = this.mine = null; this.pending = []; this.mates.clear(); this.taken.clear(); this.heardUpTo.clear(); this.waiting.clear(); this.seat = 0; this.code = '';
  }
  private spoke = 0;
  send(m: { t: string; to?: string } & Record<string, unknown>) { this.spoke = now(); this.wire?.send({ ...m, f: this.me } as Msg); }

  // --- one at a time ---

  /** Only one person gets a yes for each token. On your own, or as the host, the answer is immediate. */
  claim(token: string, then: (ok: boolean) => void) {
    if (this.role === 'solo') { then(true); return; }
    if (this.role === 'host') { then(this.grant(token, this.me)); return; }
    const q = ++this.q; this.waiting.set(q, then); this.send({ t: 'claim', q, token });
    setTimeout(() => { if (this.waiting.delete(q)) then(false); }, 4000);
  }
  private grant(token: string, id: string) { const by = this.taken.get(token); if (by && by !== id) return false; this.taken.set(token, id); return true; }
  release(token: string) { if (this.role === 'guest') this.send({ t: 'free', token }); else this.taken.delete(token); }

  // --- every tick ---

  step(dt: number) {
    if (!this.live) return;
    const t = now();
    if (this.joining) {
      if ((this.hello -= dt) <= 0) { this.hello = 0.8; this.send({ t: 'hello', name: this.name, look: this.look, v: VERSION }); }
      if (t - this.began > 9) this.end('nobody');
      return;
    }
    for (const m of [...this.mates.values()]) {
      const quiet = t - m.seen; if (m.id === this.host) { this.silent = quiet; if (quiet > 90) { this.end('lost'); return; } } else if (quiet > 16) this.drop(m);
    }
    if (t - this.spoke > 2) this.send({ t: 'hb' });
    if ((this.tickIn -= dt) > 0) return; this.tickIn = 0.25;
    if (this.role === 'host') this.publish(); else { this.commit(); for (const p of this.pending) if (t - p.at > 1.5) { p.at = t; this.send({ t: 'p', n: p.n, p: p.p }); } }
  }
  private publish() {
    const s = shared(this.on.life()), p = diff(this.base!, s);
    if (!p && !this.ackDue) return;
    this.ackDue = false; this.base = s; this.send({ t: 's', rev: ++this.rev, p: p ?? {}, acks: Object.fromEntries(this.heardUpTo) });
  }
  /** Send off whatever changed here since last time. */
  private commit() {
    const s = shared(this.on.life()), p = diff(this.mine!, s); if (!p) return;
    this.mine = s; this.pending.push({ n: ++this.n, p, at: now() }); this.send({ t: 'p', n: this.n, p });
  }
  private rebuild() {
    const s = structuredClone(this.base!), was = shared(this.on.life()); for (const p of this.pending) apply(s, structuredClone(p.p));
    adopt(this.on.life(), s); this.mine = s; this.on.changed(was);
  }
  private end(why: Parameters<CoopEvents['ended']>[0]) { this.close(why === 'lost'); this.on.ended(why); }
  private drop(m: Mate) {
    this.mates.delete(m.id); if (this.role === 'host') { for (const [k, id] of this.taken) if (id === m.id) this.taken.delete(k); this.heardUpTo.delete(m.id); }
    this.on.left(m);
  }

  // --- what comes in ---

  receive(m: Msg) {
    if (!this.live || !m || typeof m.t !== 'string' || typeof m.f !== 'string' || m.f === this.me || (m.to && m.to !== this.me)) return;
    const from = this.mates.get(m.f) ?? null; if (from) from.seen = now();
    this.role === 'host' ? this.asHost(m, from) : this.asGuest(m, from);
  }
  private asHost(m: Msg, from: Mate | null) {
    switch (m.t) {
      case 'hello': {
        if (m.v !== VERSION) { this.send({ t: 'no', to: m.f, why: 'version' }); return; }
        let mate = from;
        if (!mate) {
          if (this.crew >= MOST) { this.send({ t: 'no', to: m.f, why: 'full' }); return; }
          const used = new Set([...this.mates.values()].map(q => q.seat)); let seat = 1; while (used.has(seat)) seat++;
          mate = { id: m.f, name: cleanName(String(m.name)) || 'Friend', look: Math.max(0, Math.min(99, Math.floor(Number(m.look) || 0))), seat, pose: null, seen: now(), job: null, asleep: false };
          this.mates.set(m.f, mate); this.on.joined(mate); this.send({ t: 'new', who: card(mate) });
        }
        this.heardUpTo.set(m.f, 0); this.publish();
        this.send({ t: 'welcome', to: m.f, seat: mate.seat, rev: this.rev, life: this.base, crew: [{ id: this.me, name: this.name, look: this.look, seat: 0 }, ...[...this.mates.values()].filter(q => q.id !== m.f).map(card)], scene: this.on.scene() });
        return;
      }
      case 'p': {
        if (!from) return; const last = this.heardUpTo.get(m.f) ?? 0; this.ackDue = true;
        if (m.n === last + 1 && m.p && typeof m.p === 'object') { this.heardUpTo.set(m.f, m.n); const l = this.on.life(), was = shared(l), s = shared(l); try { apply(s, m.p as Patch); } catch { return; } adopt(l, s); this.on.changed(was); }
        return;
      }
      case 'need': if (from) { this.publish(); this.send({ t: 'full', to: m.f, rev: this.rev, life: this.base, ack: this.heardUpTo.get(m.f) ?? 0 }); } return;
      case 'claim': if (from) this.send({ t: 'grant', to: m.f, q: m.q, ok: this.grant(String(m.token), m.f) }); return;
      case 'free': this.taken.delete(String(m.token)); return;
    }
    this.common(m, from);
  }
  private asGuest(m: Msg, from: Mate | null) {
    switch (m.t) {
      case 'no': if (this.joining) this.end(m.why === 'full' ? 'full' : 'version'); return;
      case 'welcome': {
        this.host = m.f; this.seat = m.seat; this.rev = m.rev; this.base = m.life; this.pending = []; this.n = 0; this.silent = 0;
        this.mates.clear(); for (const c of m.crew) this.mates.set(c.id, { ...c, name: cleanName(String(c.name)) || 'Friend', pose: null, seen: now(), job: null, asleep: false });
        adopt(this.on.life(), this.base!); this.mine = shared(this.on.life()); this.on.welcome(m.scene ?? {});
        for (const q of this.mates.values()) this.on.joined(q);
        return;
      }
    }
    if (this.joining) return;
    if (m.t === 's' || m.t === 'full') {
      if (m.f !== this.host) return;
      if (m.t === 's' && m.rev !== this.rev + 1) { if (m.rev > this.rev && now() - this.asked > 1) { this.asked = now(); this.send({ t: 'need' }); } return; }
      this.commit(); this.rev = m.rev;
      if (m.t === 'full') this.base = m.life; else { const b = structuredClone(this.base!); apply(b, m.p); this.base = b; }
      const ack = m.t === 'full' ? m.ack : m.acks?.[this.me] ?? 0; this.pending = this.pending.filter(p => p.n > ack);
      this.rebuild(); return;
    }
    if (m.t === 'new' && m.who.id !== this.me && !this.mates.has(m.who.id)) { const q: Mate = { ...m.who, name: cleanName(String(m.who.name)) || 'Friend', pose: null, seen: now(), job: null, asleep: false }; this.mates.set(q.id, q); this.on.joined(q); return; }
    if (m.t === 'grant') { const f = this.waiting.get(m.q); if (this.waiting.delete(m.q)) f!(!!m.ok); return; }
    this.common(m, from);
  }
  private common(m: Msg, from: Mate | null) {
    if (m.t === 'bye') { if (m.f === this.host) this.end('closed'); else if (from) this.drop(from); return; }
    if (m.t === 'hb') return;
    if (m.t === 'm' && from) from.pose = m.p as Pose;
    this.on.heard(m, from);
  }
}
const card = (m: Mate) => ({ id: m.id, name: m.name, look: m.look, seat: m.seat });
