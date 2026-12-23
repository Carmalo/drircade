// Device link: the workshop computer talking to whatever is on the cable.
import { full, isGadgetState, noun, type AnyState } from '../repair/catalog.ts';
import { def, test } from '../repair/gadget.ts';
import { testPhone } from '../repair/model.ts';
import { free, jailbreak, opBlock, OPS, run, todo, used, type Op } from '../repair/soft.ts';
import { REWARD, euro, type Job } from '../sim/life.ts';
import { h, type UI } from './ui.ts';

export interface LinkHooks {
  /** What is on hand, or null if there is nothing. */
  device(): AnyState | null;
  /** Something on it changed, and it took this long. */
  changed(minutes: number): void;
  handIn(): void;
  tick(): void; good(): void; bad(): void;
}
const ORDER: Op[] = ['backup', 'scan', 'clean', 'update', 'reinstall', 'restore', 'receipt', 'unlock'];
const ROUNDS = 3;

export class PhoneLink {
  private ui: UI; private on: LinkHooks; private redraw: () => void;
  note = ''; private bad = false;
  private op: Op | null = null;
  private jail: { round: number; at: number; dir: number; zone: number; width: number } | null = null;
  constructor(ui: UI, on: LinkHooks, redraw: () => void) { this.ui = ui; this.on = on; this.redraw = redraw; }
  reset() { this.note = ''; this.op = this.jail = null; }
  get busy() { return !!this.op || !!this.jail; }

  private start(op: Op) {
    if (this.busy) return;
    this.op = op; this.note = ''; this.redraw();
    const t0 = performance.now(), len = OPS[op].secs * 1000;
    const tick = () => {
      const bar = document.querySelector<HTMLElement>('.linkbar i');
      if (this.op !== op || !bar) { if (this.op === op) this.op = null; return; }
      const k = Math.min(1, (performance.now() - t0) / len); bar.style.width = `${(k * k * (3 - 2 * k)) * 100}%`;
      if (k < 1) { requestAnimationFrame(tick); return; }
      const s = this.on.device(); this.op = null; if (!s) { this.redraw(); return; }
      this.note = run(s.soft, op); this.bad = /stolen|gone\.$/.test(this.note) && op !== 'unlock' && op !== 'update'; this.bad ? this.on.bad() : this.on.good(); this.on.changed(OPS[op].takes); this.redraw();
    };
    requestAnimationFrame(tick);
  }

  // Three buttons to let go of at the right moment, each time a little tighter.
  private startJail() { this.note = ''; this.next(0); this.redraw(); requestAnimationFrame(t => this.sweep(t)); }
  private next(round: number) { const width = [0.26, 0.2, 0.15][round]; this.jail = { round, at: 0, dir: 1, width, zone: 0.12 + Math.random() * (0.76 - width) }; }
  private sweep(last: number) {
    const go = (t: number) => {
      const j = this.jail, el = document.querySelector<HTMLElement>('.sweep b');
      if (!j || !el) { this.jail = null; return; }
      const dt = Math.min(0.05, (t - last) / 1000); last = t;
      j.at += j.dir * dt * (0.55 + j.round * 0.16); if (j.at > 1) { j.at = 1; j.dir = -1; } if (j.at < 0) { j.at = 0; j.dir = 1; }
      el.style.left = `${j.at * 100}%`; requestAnimationFrame(go);
    };
    requestAnimationFrame(go);
  }
  private letGo() {
    const j = this.jail, s = this.on.device(); if (!j || !s) return;
    if (j.at >= j.zone - 0.012 && j.at <= j.zone + j.width + 0.012) { this.on.tick(); if (j.round + 1 < ROUNDS) { this.next(j.round + 1); this.redraw(); return; } this.end(s, true); } else this.end(s, false);
  }
  private end(s: AnyState, ok: boolean) { this.jail = null; this.note = jailbreak(s.soft, ok); this.bad = !ok; ok ? this.on.good() : this.on.bad(); this.on.changed(15); this.redraw(); }

  body(job: Job | null): Node[] {
    const head = h('h2', {}, 'Device link'), s = this.on.device(), say = this.note ? h('p', { className: `note${this.bad ? ' warn' : ''}` }, job && noun(job.model) !== 'phone' ? this.note.replace(/The phone/g, `The ${noun(job.model)}`) : this.note) : null;
    if (!job || !s) return [head, say, h('p', {}, 'Nothing on the cable. Start a job first.')].filter(Boolean) as Node[];
    const n = noun(job.model), my = (t: string) => n === 'phone' ? t : t.replace(/their phone/g, `their ${n}`).replace(/the phone/g, `the ${n}`).replace(/The phone/g, `The ${n}`).replace(/another phone/g, `another ${n}`);
    if (isGadgetState(s) && !def(s).soft.length) return [head, h('p', { className: 'dim' }, `${full(job.model)}, ${job.who}`), h('p', {}, `A ${n} has no software to talk to. This one gets fixed on the bench.`)];
    const f = s.soft, r = isGadgetState(s) ? { boots: test(s).on, charge: 'steady' } : testPhone(s), title = h('p', { className: 'dim' }, `${full(job.model)}, ${job.who}`);
    if (!r.boots) return [head, title, h('p', {}, my('No answer from the phone. It has no power, so that has to be fixed on the bench first.'))];
    if (r.charge === 'none') return [head, title, h('p', {}, 'The cable makes no contact. Fix the charging port on the bench first.')];
    if (this.jail) {
      const j = this.jail;
      return [head, title, h('h3', {}, `Jailbreak, step ${j.round + 1} of ${ROUNDS}`), h('p', {}, ['Hold both side buttons. Let go when the marker is in the green.', 'It\'s in recovery mode. Again, a bit faster.', 'Last one. This is where it goes wrong for most people.'][j.round]),
        h('div', { className: 'sweep' }, h('i', { style: `left:${j.zone * 100}%;width:${j.width * 100}%` }), h('b')), this.ui.btn('Let go', () => this.letGo(), { className: 'go big' })];
    }
    const open = todo(f), btn = (op: Op) => { const why = opBlock(f, op); return h('article', { className: 'thing' }, h('div', {}, h('b', {}, OPS[op].name), h('p', {}, why && !/^(Already|You already|It isn't|Nothing is|There is no)/.test(why) ? why : my(OPS[op].about))), h('span', { className: 'num' }, `${OPS[op].takes} min`),
      this.ui.btn(op === 'reinstall' ? 'Reinstall' : 'Start', () => op === 'reinstall' && !f.backup && !f.wiped ? this.ui.confirm('Reinstall without a backup?', my('Everything on the phone will be gone for good, and the customer will notice.'), 'Delete everything', () => { this.redraw(); this.start(op); }, () => this.redraw()) : this.start(op), { className: 'go', disabled: !!why || !!this.op })); };
    const show = ORDER.filter(op => op === 'receipt' || op === 'unlock' ? f.locked : op === 'restore' ? f.backup || f.wiped : true).sort((a, b) => +!!opBlock(f, a) - +!!opBlock(f, b)), jailWhy = f.locked ? 'It\'s locked. Deal with the passcode first.' : f.loop ? 'It never gets past the logo.' : f.jail ? 'Already done.' : null;
    return [head, say, h('p', { className: 'dim' }, `${full(job.model)}, ${job.who}. ${f.loop ? 'Stuck on the logo.' : f.locked ? 'Locked.' : `System ${f.ver}, ${used(f)} of ${f.cap} GB used, ${free(f)} GB free.`} ${f.backup ? 'You have a backup.' : 'No backup yet.'}`),
      this.op ? h('div', { className: 'linkrun' }, h('p', {}, OPS[this.op].busy), h('div', { className: 'linkbar gauge' }, h('i'))) : null,
      f.stolen && f.checked ? h('article', { className: 'now' }, h('header', {}, h('b', {}, 'This phone is stolen')), h('p', {}, `Hand it in and it goes back to its owner. There's a ${euro(REWARD)} reward, and people like an honest shop.`), this.ui.btn('Hand it in', () => this.on.handIn(), { className: 'go' })) : null,
      open.length ? h('h3', {}, 'To sort out') : h('p', { className: 'ok' }, 'The software is fine.'), open.length ? h('ul', { className: 'signs' }, ...open.map(t => h('li', {}, t.sign))) : null,
      h('h3', {}, 'Tools'), ...show.map(btn),
      h('article', { className: 'thing' }, h('div', {}, h('b', {}, 'Jailbreak'), h('p', {}, jailWhy ?? `Lets them change anything on it. ${f.wantJail ? 'They asked for this.' : 'Nobody asked for this, so expect complaints.'} Get the timing wrong and it's stuck on the logo.`)), h('span', { className: 'num' }, '15 min'), this.ui.btn('Start', () => this.startJail(), { className: 'go', disabled: !!jailWhy || !!this.op }))].filter(Boolean) as Node[];
  }
}
