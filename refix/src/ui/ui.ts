import { full, partName, sparesFor, type GadgetId } from '../repair/catalog.ts';
import { sizeName } from '../repair/gadget.ts';
import { GADGETS } from '../repair/gadgets.ts';
import { type Device } from '../repair/layout.ts';
import { TOOLS, type ToolId } from '../repair/tools.ts';
import type { Gauge } from '../repair/bench.ts';
import type { Settings } from '../engine/settings.ts';
import { defaults } from '../engine/settings.ts';
import { forFingers } from '../engine/touch.ts';
import type { SaveMeta } from '../engine/save.ts';
import type { Pace } from '../engine/clock.ts';
import { canBorrow, LOAN_TO, answer, count, euro, FOODS, FOOD_IDS, haggle, inStock, level, levelProgress, QUESTIONS, quotes, room, unlocks, type Bill, type FoodId, type Job, type Life, type Line, type Paid, type Question, type Quote, type Stock } from '../sim/life.ts';
import { TRAITS } from '../sim/people.ts';

type Child = Node | string | null | false;
type Props = Record<string, any>;
export function h(tag: string, props: Props = {}, ...kids: Child[]): HTMLElement {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k in e && k !== 'list') (e as any)[k] = v;
    else e.setAttribute(k, v);
  }
  for (const c of kids) if (c) e.append(c);
  return e;
}

export interface UIHooks {
  tool(id: ToolId): void; pace(p: Pace): void; test(): void; stand(): void; close(): void; flip(): void; phone(): void;
  use(): void; take(): void; drop(): void; bag(): void; pause(): void; spin(dir: number): void; chat(): void; together(): void;
  resume(): void; newGame(): void; load(slot: string): void; save(slot: string): Promise<void>; quit(): void;
  eat(id: FoodId): void; settings(s: Settings): void; info(slot: string): Promise<SaveMeta | null>; click(): void; overlayClosed(): void;
}
export const SLOT_NAMES: [string, string][] = [['auto', 'Autosave'], ['1', 'Slot 1'], ['2', 'Slot 2'], ['3', 'Slot 3']];

const CONTROLS: [string, string[][]][] = [
  ['On your feet', [['W A S D', 'Walk'], ['Shift', 'Walk faster'], ['Mouse', 'Look'], ['E', 'Use, pick up, put down'], ['Scroll or R', 'Rotate what you hold'], ['G', 'Drop it'], ['U', 'Use the phone you are holding'], ['Tab', 'Your bag: eat and drink'], ['V', 'Say something, with friends in the shop']]],
  ['At the bench', [['1 to 9', 'Choose a tool'], ['F', 'Flip a phone'], ['U', 'Switch the phone on and use it'], ['Left button', 'Use the tool, hold to press'], ['Drag or scroll', 'Turn a screw, right is tighter'], ['Q E or scroll', 'Rotate a held part'], ['Space', 'Close-up on the cursor'], ['Right drag', 'Orbit the camera'], ['W A S D', 'Slide the camera'], ['T', 'Bench test'], ['E', 'Stand up']]],
  ['Anywhere', [['P', 'Clock: pause, normal, fast'], ['H', 'Show or hide the hint'], ['Esc', 'Step back, then pause']]],
];

const TOUCH_CONTROLS: [string, string[][]][] = [
  ['On your feet', [['Left thumb', 'Walk. Push all the way to go faster'], ['Right thumb', 'Look around'], ['Tap', 'Use, pick up or talk to what you tap'], ['Big button', 'Use what is in the middle of the screen'], ['Bag', 'Eat and drink']]],
  ['At the bench', [['Tool, then touch', 'Work on what you touch'], ['Hold a screw', 'Slide right to tighten, left to loosen. Keep holding and it keeps turning'], ['Hold a clip or plug', 'Slide up slowly to pry it'], ['Drag a part', 'Move it, let go over its place'], ['Heat gun', 'Hold on the seam, slide up or down for distance'], ['One finger on the mat', 'Slide the view'], ['Pinch', 'Zoom'], ['Two fingers together', 'Tilt the view'], ['Double tap', 'Close-up, and back']]],
];

export class UI {
  /** Fingers instead of a mouse. */
  touch = false;
  private pad: HTMLElement;
  private padUse: HTMLButtonElement; private padTake: HTMLButtonElement; private padDrop: HTMLButtonElement; private padPhone: HTMLButtonElement; private padSpin: HTMLElement;
  private hud = h('div', { id: 'hud' });
  private clock = h('span', { className: 'num' });
  private paces: HTMLButtonElement[] = [];
  private cash = h('span', { className: 'num cash' });
  private meters = [meter('Food', FORK), meter('Water', DROP)];
  private lv = h('span', { className: 'lv' }, h('b', { className: 'num' }), h('span', { className: 'track' }, h('i')));
  private curtain = h('div', { id: 'curtain' });
  private prompt = h('div', { id: 'prompt' });
  private cap = h('div', { id: 'caption' });
  private log = h('div', { id: 'log' });
  private hint = h('div', { id: 'hint' });
  private saved = h('div', { id: 'saved' });
  private tools = new Map<ToolId, HTMLButtonElement>();
  private use = h('span', { className: 'use' });
  private phoneOnly: HTMLElement[] = [];
  private crewBox = h('div', { id: 'crew' });
  private padSay: HTMLButtonElement;
  private bar: HTMLElement;
  private dial: HTMLElement;
  private overlay = h('div', { id: 'overlay' });
  private on: UIHooks;
  private cfg: Settings;
  private last: Record<string, string> = {};
  open: string | null = null;

  constructor(root: HTMLElement, cfg: Settings, on: UIHooks) {
    this.on = on; this.cfg = cfg;
    const pace = h('div', { className: 'paces' });
    for (const [v, t, name] of [[0, 'II', 'Pause clock'], [1, '1x', 'Normal speed'], [4, '4x', 'Fast']] as const) {
      const b = h('button', { textContent: t, title: name, ariaLabel: name, onclick: () => on.pace(v) }) as HTMLButtonElement;
      this.paces.push(b); pace.append(b);
    }
    const row = h('div', { className: 'tools' });
    TOOLS.forEach((t, i) => {
      const b = h('button', { onclick: () => on.tool(t.id) }, h('kbd', {}, String(i + 1)), t.name) as HTMLButtonElement;
      this.tools.set(t.id, b); row.append(b);
    });
    this.bar = h('div', { id: 'bar' }, row, h('div', { className: 'acts' },
      h('button', { className: 'zoomer', onclick: on.close }, h('kbd', {}, 'Space'), 'Close-up'), ...(this.phoneOnly = [h('button', { onclick: on.flip }, h('kbd', {}, 'F'), 'Flip'), h('button', { onclick: on.phone }, h('kbd', {}, 'U'), 'Use phone')]), h('button', { onclick: on.test }, h('kbd', {}, 'T'), 'Bench test'), h('button', { onclick: on.stand }, h('kbd', {}, 'E'), 'Stand up')), this.use);
    this.dial = h('div', { id: 'dial' });
    this.dial.innerHTML = '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="20"/><circle class="v" cx="24" cy="24" r="20" pathLength="100"/><line class="m" x1="24" y1="0.5" x2="24" y2="8"/></svg><span></span>';
    this.hud.append(h('div', { id: 'time' }, this.lv, this.cash, ...this.meters.map(m => m.el), this.clock, pace), this.crewBox, h('div', { id: 'dot' }), this.prompt, h('div', { id: 'left' }, this.hint, this.log), this.saved, this.bar, this.cap, this.dial);
    const pad = (cls: string, t: string, f: () => void, html = '') => { const b = h('button', { className: cls, ariaLabel: t, onclick: f }) as HTMLButtonElement; if (html) b.innerHTML = html; else b.textContent = t; return b; };
    this.padUse = pad('use', '', on.use); this.padTake = pad('take', 'Take phone', on.take); this.padDrop = pad('drop', 'Let go', on.drop); this.padPhone = pad('look', 'Use phone', on.phone);
    this.padSpin = h('div', { className: 'spin' }, pad('', 'Turn left', () => on.spin(1), icon('<path d="M3 8a5.5 5.5 0 1 0 2-4.2M5 1v3.2h3.2"/>')), pad('', 'Turn right', () => on.spin(-1), icon('<path d="M13 8a5.5 5.5 0 1 1-2-4.2M11 1v3.2H7.8"/>')));
    this.padSay = pad('say', 'Say something', on.chat, icon('<path d="M2.500 3.500h11v7h-6L4.500 13v-2.500h-2z"/>')); this.padSay.hidden = true;
    this.pad = h('div', { id: 'pad' }, h('div', { className: 'corner' }, pad('', 'Pause', on.pause, icon('<path d="M5.5 3v10M10.5 3v10"/>')), pad('bag', 'Bag', on.bag, icon('<path d="M3 5.500h10l.8 8.500H2.200zM5.5 7V4.500a2.5 2.5 0 0 1 5 0V7"/>')), this.padSay), this.padSpin, h('div', { className: 'thumb' }, this.padPhone, this.padDrop, this.padTake, this.padUse));
    this.hud.append(this.pad);
    root.append(this.hud, this.overlay, this.curtain);
  }

  private text(el: HTMLElement, key: string, v: string) { if (this.last[key] !== v) { this.last[key] = v; el.textContent = v; el.classList.toggle('on', !!v); } }

  setClock(day: number, t: string, p: Pace) { if (this.last.clock !== day + t) { this.last.clock = day + t; this.clock.replaceChildren(h('span', { className: 'day' }, `Day ${day}  `), t); } const k = String(p); if (this.last.pace !== k) { this.last.pace = k; [0, 1, 4].forEach((v, i) => this.paces[i].classList.toggle('sel', v === p)); } }
  setLife(l: Life) {
    const n = level(l), g = `${n}/${Math.round(levelProgress(l) * 100)}`;
    if (this.last.lv !== g) { this.last.lv = g; this.lv.querySelector('b')!.textContent = `Lv ${n}`; this.lv.querySelector('i')!.style.width = `${levelProgress(l) * 100}%`; this.lv.title = `Level ${n}`; }
    this.text(this.cash, 'cash', euro(l.money)); this.cash.classList.toggle('low', l.money < 0);
    [l.food, l.water].forEach((v, i) => { const m = this.meters[i], w = String(Math.round(v)); if (this.last['m' + i] === w) return; this.last['m' + i] = w; m.bar.style.width = `${w}%`; m.el.classList.toggle('low', v < 25); m.el.title = `${m.name} ${w}%`; });
  }
  /** Black out, run f, come back. */
  fade(f: () => void) { this.curtain.classList.add('on'); setTimeout(() => { f(); requestAnimationFrame(() => this.curtain.classList.remove('on')); }, 320); }
  setView(v: 'walk' | 'bench' | 'close' | 'title') { document.body.dataset.view = v; }
  /** Only what makes sense for the job. The rest of the bar goes too: a toaster has no screen side. */
  setTools(ids: ToolId[], phone: boolean) { for (const [k, b] of this.tools) b.style.display = ids.includes(k) ? '' : 'none'; for (const b of this.phoneOnly) b.style.display = phone ? '' : 'none'; }
  /** Who is in the shop with you. */
  setCrew(code: string, list: { name: string; colour: string; doing: string }[]) {
    const k = code + JSON.stringify(list); if (this.last.crew === k) return; this.last.crew = k; this.padSay.hidden = !code;
    this.crewBox.replaceChildren(...(code ? [h('b', { className: 'num' }, code), ...list.map(p => h('span', {}, h('i', { style: `background:${p.colour}` }), p.name, h('small', {}, p.doing)))] : [])); this.crewBox.classList.toggle('on', !!code); document.body.classList.toggle('coop', !!code);
  }
  setTool(id: ToolId) { for (const [k, b] of this.tools) b.classList.toggle('sel', k === id); this.text(this.use, 'use', TOOLS.find(t => t.id === id)!.use); }
  setHint(t: string) {
    this.text(this.hint, 'hint', this.touch ? forFingers(t) : t);
    // The advice names the tool it wants; mark it on a phone, where the bar is easy to lose
    const want = this.touch ? TOOLS.find(q => t.startsWith(`${q.name}:`))?.id ?? '' : '';
    if (this.last.want !== want) { this.last.want = want; for (const [k, b] of this.tools) { b.classList.toggle('want', k === want); if (k === want) b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } }
  }
  setTouch(on: boolean) { this.touch = on; document.body.classList.toggle('touch', on); }
  /** Which thumb buttons make sense right now. */
  setPad(s: { held: boolean; phone: boolean; take: boolean; spin: boolean }) {
    const k = `${+s.phone}${+s.held}${+s.take}${+s.spin}`; if (this.last.pad === k) return; this.last.pad = k;
    this.padDrop.hidden = !s.held; this.padPhone.hidden = !s.phone; this.padTake.hidden = !s.take; this.padSpin.hidden = !s.spin;
  }
  setPrompt(key: string, t: string) {
    if (this.touch) t = forFingers(t);
    if (this.last.prompt === key + t) return;
    this.padUse.textContent = t; this.padUse.hidden = !key || !t;
    this.last.prompt = key + t; this.prompt.replaceChildren(...(t ? [...(key ? [h('kbd', {}, key)] : []), t] : [])); this.prompt.classList.toggle('on', !!t);
  }
  cursor(x: number, y: number, caption: string, g: Gauge | null) {
    this.text(this.cap, 'cap', g ? '' : this.touch ? forFingers(caption) : caption);
    const flip = x > innerWidth - 300 ? -1 : 1;
    this.cap.style.transform = `translate(${x + 18 * flip}px, ${y + 22}px)${flip < 0 ? ' translateX(-100%)' : ''}`;
    this.dial.classList.toggle('on', !!g);
    if (!g) return;
    this.dial.dataset.tone = g.tone;
    // Above the finger on a touch screen, or it would be hidden under it
    this.dial.style.transform = this.touch ? `translate(${Math.max(4, Math.min(innerWidth - 60, x - 28))}px, ${y > 170 ? y - 150 : y + 56}px)` : `translate(${x - 74}px, ${y - 74}px)`;
    this.dial.querySelector('.v')!.setAttribute('stroke-dasharray', `${Math.max(0, Math.min(1, g.value)) * 100} 100`);
    const m = this.dial.querySelector('.m') as SVGElement;
    m.style.display = g.mark == null ? 'none' : ''; if (g.mark != null) m.setAttribute('transform', `rotate(${g.mark * 360} 24 24)`);
    this.dial.lastElementChild!.textContent = g.text;
  }
  say(t: string, bad = false) {
    if (this.touch) t = forFingers(t);
    const first = this.log.lastElementChild;
    if (first?.textContent === t) first.remove();
    const e = h('p', { className: bad ? 'bad' : '' }, t);
    this.log.append(e);
    while (this.log.children.length > (this.touch ? 2 : 3)) this.log.firstElementChild!.remove();
    setTimeout(() => e.classList.add('gone'), 5200); setTimeout(() => e.remove(), 5600);
  }
  flashSaved(t: string) { this.saved.textContent = t; this.saved.classList.add('on'); setTimeout(() => this.saved.classList.remove('on'), 1600); }

  closeOverlay() { this.on.overlayClosed(); }

  // --- overlays ---

  show(name: string, ...kids: Child[]) {
    this.open = name; document.body.classList.add('menu');
    this.overlay.className = `on ${name}`;
    this.overlay.replaceChildren(...(kids.filter(Boolean) as Node[]));
    (this.overlay.querySelector('[data-first]') as HTMLElement | null)?.focus();
  }
  hide() { this.open = null; document.body.classList.remove('menu'); this.overlay.className = ''; this.overlay.replaceChildren(); }
  btn(t: string, f: () => void, p: Props = {}) { return h('button', { ...p, onclick: () => { this.on.click(); f(); } }, t); }

  async title(canContinue: boolean) {
    this.setView('title');
    this.show('title', h('div', { className: 'side' },
      h('div', { className: 'mark' }, svgMark(), h('h1', {}, 'REFIX')),
      h('p', { className: 'lead' }, 'A small repair shop on a narrow street. Fix phones, consoles, computers and microwaves, pay the rent, eat something, get home before you drop.'),
      h('nav', {},
        canContinue && this.btn('Continue', () => this.on.load('auto'), { 'data-first': '', className: 'main' }),
        this.btn('New workshop', () => canContinue ? this.confirm('Start over?', 'You go back to day 1. This replaces the autosave. Slots 1 to 3 stay as they are.', 'Start new workshop', () => this.on.newGame(), () => this.title(canContinue)) : this.on.newGame(), canContinue ? {} : { 'data-first': '', className: 'main' }),
        this.btn('Play together', () => this.on.together()),
        this.btn('Load', () => void this.slots('load', () => this.title(canContinue))),
        this.btn('Settings', () => this.settings(() => this.title(canContinue))),
        this.btn('Controls', () => this.controls(() => this.title(canContinue)))),
      h('p', { className: 'foot' }, this.touch ? 'Early build. Best with the phone sideways and the sound on.' : 'Early build. Mouse and keyboard, best with sound on.')));
  }

  /** True while you are in a friend's shop: their game, their saves. */
  visiting = false;
  pause() {
    const back = () => this.pause();
    this.show('pause', this.panel('Paused', null, h('nav', {},
      this.btn('Resume', () => this.on.resume(), { 'data-first': '', className: 'main' }),
      this.btn('Play together', () => this.on.together()), ...(this.visiting ? [] : [this.btn('Save', () => void this.slots('save', back)), this.btn('Load', () => void this.slots('load', back))]),
      this.btn('Settings', () => this.settings(back)), this.btn('Controls', () => this.controls(back)), this.btn(this.visiting ? 'Leave this shop' : 'Quit to title', () => this.on.quit()))));
  }

  panel(title: string, back: (() => void) | null, ...kids: Child[]) {
    return h('section', { className: 'panel' }, h('header', {}, h('h2', {}, title), back && this.btn('Back', back, { className: 'quiet' })), ...kids);
  }
  confirm(title: string, text: string, yes: string, ok: () => void, no: () => void) {
    this.show('sub', this.panel(title, null, h('p', {}, text), h('div', { className: 'row' }, this.btn(yes, ok, { className: 'main' }), this.btn('Cancel', no, { 'data-first': '' }))));
  }

  private async slots(mode: 'save' | 'load', back: () => void) {
    const rows = await Promise.all(SLOT_NAMES.filter(([id]) => mode === 'load' || id !== 'auto').map(async ([id, name]) => {
      const m = await this.on.info(id);
      const when = m ? `Day ${m.day}, saved ${new Date(m.savedAt).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : 'Empty';
      const go = async () => {
        this.on.click();
        if (mode === 'load') this.on.load(id);
        else { try { await this.on.save(id); this.flashSaved(`${name} saved`); } catch (e) { this.say(String((e as Error).message), true); } void this.slots(mode, back); }
      };
      return h('button', { className: 'slot', disabled: mode === 'load' && !m, onclick: go }, h('b', {}, name), h('span', {}, when));
    }));
    this.show('sub', this.panel(mode === 'save' ? 'Save' : 'Load', back, h('div', { className: 'slots' }, ...rows)));
  }

  private controls(back: () => void) {
    this.show('sub', this.panel('Controls', back, h('div', { className: 'keys' }, ...(this.touch ? TOUCH_CONTROLS : CONTROLS).map(([t, rows]) =>
      h('div', {}, h('h3', {}, t), h('dl', {}, ...rows.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])))))));
  }

  private settings(back: () => void) {
    const c = this.cfg, push = () => this.on.settings(c);
    const pick = (label: string, key: keyof Settings, opts: [string, string][], note?: string) => {
      const seg = h('div', { className: 'seg', role: 'group', ariaLabel: label });
      for (const [v, t] of opts) seg.append(h('button', { className: String(c[key]) === v ? 'sel' : '', onclick: (e: Event) => { (c as any)[key] = v === 'true' ? true : v === 'false' ? false : v; push(); this.on.click(); for (const b of seg.children) b.classList.toggle('sel', b === e.currentTarget); } }, t));
      return h('div', { className: 'opt' }, h('span', {}, label, note ? h('small', {}, note) : null), seg);
    };
    const slide = (label: string, key: keyof Settings, min: number, max: number, step: number, fmt: (v: number) => string) => {
      const out = h('output', {}, fmt(c[key] as number));
      return h('label', { className: 'opt' }, h('span', {}, label), h('div', { className: 'slide' }, h('input', { type: 'range', min, max, step, value: c[key], oninput: (e: Event) => { (c as any)[key] = +(e.target as HTMLInputElement).value; out.textContent = fmt(c[key] as number); push(); } }), out));
    };
    const pct = (v: number) => `${Math.round(v * 100)}%`, yn: [string, string][] = [['true', 'On'], ['false', 'Off']];
    this.show('sub', this.panel('Settings', back, h('div', { className: 'opts' },
      h('h3', {}, 'Repairs'),
      pick('Assistance', 'assist', [['guided', 'Guided'], ['standard', 'Standard'], ['manual', 'Manual']], 'Guided limits torque and stops slips. Manual drops the labels and outlines.'),
      pick('Hints', 'hints', yn), pick('Show hands', 'hands', yn),
      h('h3', {}, 'Graphics'),
      pick('Quality', 'quality', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']]), pick('Shadows', 'shadows', yn),
      slide('Resolution scale', 'scale', 0.5, 1, 0.05, pct), slide('Field of view', 'fov', 55, 90, 1, v => `${v}°`),
      h('h3', {}, this.touch ? 'Looking around' : 'Mouse'),
      slide('Sensitivity', 'sensitivity', 0.3, 2.5, 0.1, v => v.toFixed(1)), pick('Invert look', 'invertY', yn), pick('Head movement', 'headBob', yn),
      h('h3', {}, 'Sound'),
      slide('Master', 'master', 0, 1, 0.05, pct), slide('Tools and room', 'effects', 0, 1, 0.05, pct), slide('Ambience', 'ambience', 0, 1, 0.05, pct), slide('Interface', 'ui', 0, 1, 0.05, pct),
      h('div', { className: 'row' }, this.btn('Reset to defaults', () => { Object.assign(c, defaults()); push(); this.settings(back); }, { className: 'quiet' })))));
  }

  /** Offered wherever an empty wallet would stop you. */
  loan(l: Life, take: () => void, cls = 'quiet') {
    return canBorrow(l) ? h('div', { className: 'loan' }, h('p', {}, `Short on money? The bank lends you ${euro(LOAN_TO - l.money)}, no interest. 30% of each repair pays it back.`), this.btn('Take the loan', take, { className: cls })) : null;
  }

  /** What you are carrying to eat and drink. */
  bag(l: Life) {
    const ids = FOOD_IDS.filter(id => l.bag[id]);
    this.show('sheet', this.panel('Your bag', () => this.on.overlayClosed(),
      h('p', { className: 'dim' }, `Food ${Math.round(l.food)}%, water ${Math.round(l.water)}%.`),
      ids.length ? h('div', { className: 'slots' }, ...ids.map(id => { const f = FOODS[id]; const gain = [f.food > 0 && `food +${f.food}`, f.drink && `water ${f.drink > 0 ? '+' : ''}${f.drink}`].filter(Boolean).join(', ');
        return h('div', { className: 'slot' }, h('b', {}, `${f.name}${l.bag[id]! > 1 ? ` x${l.bag[id]}` : ''}`), h('span', {}, gain), this.btn(f.drinkable ? 'Drink' : 'Eat', () => { this.on.eat(id); this.bag(l); }, { className: 'quiet' })); }))
        : h('p', {}, 'Empty. The grocery down the street is open from 8 to 21. There is tap water at home.')));
  }

  /** Self checkout. */
  till(l: Life, total: number, pay: () => string | null, change: (id: FoodId, n: number) => void, borrow: () => void) {
    const draw = (err = '') => {
      const ids = FOOD_IDS.filter(id => l.basket[id]);
      this.show('sheet', this.panel('Self checkout', () => this.on.overlayClosed(),
        ids.length ? h('table', {}, ...ids.map(id => h('tr', {}, h('td', {}, FOODS[id].name), h('td', {}, this.btn('-', () => { change(id, -1); draw(); }, { className: 'step', ariaLabel: 'One less' }), h('span', { className: 'num qty' }, String(l.basket[id])), this.btn('+', () => { change(id, 1); draw(); }, { className: 'step', ariaLabel: 'One more' })), h('td', { className: 'num' }, euro(FOODS[id].price * l.basket[id]!))))) : h('p', {}, 'Your basket is empty.'),
        h('p', { className: 'total' }, `Total ${euro(FOOD_IDS.reduce((a, id) => a + FOODS[id].price * (l.basket[id] ?? 0), 0))}`, h('span', { className: 'dim' }, `  You have ${euro(l.money)}`)),
        err ? h('p', { className: 'no' }, err) : null, this.loan(l, () => { borrow(); draw(); }),
        h('div', { className: 'row' }, this.btn('Pay', () => { const e = pay(); e ? draw(e) : this.on.overlayClosed(); }, { className: 'main', disabled: !count(l.basket) }))));
    };
    void total; draw();
  }

  /** A customer at the counter. `asked` counts new questions for XP. */
  talk(l: Life, j: Job, on: { asked(): void; accept(price: number): void; refuse(): void; leave(): void }) {
    const sharp = l.skills.ask > 0, heard: [string, string][] = [], q = quotes(j), names: Record<Quote, string> = { low: 'Friendly price', fair: 'Fair price', high: 'Premium price' };
    let line = j.text, counter = 0;
    const draw = () => {
      const full_ = !room(l), left = (Object.keys(QUESTIONS) as Question[]).filter(k => !heard.some(([a]) => a === k));
      this.show('talk', h('section', { className: 'talk' },
        h('header', {}, h('b', {}, j.who), h('span', {}, `${TRAITS[j.trait].name}, with a ${full(j.model)}`)),
        h('p', { className: 'line' }, line),
        ...heard.map(([k, a]) => h('p', { className: 'heard' }, h('span', {}, QUESTIONS[k as Question]), ` ${a}`)),
        left.length && !counter ? h('div', { className: 'asks' }, ...left.map(k => this.btn(QUESTIONS[k], () => { heard.push([k, answer(j, k, sharp)]); on.asked(); draw(); }))) : null,
        full_ ? h('p', { className: 'no' }, 'You have no room for another job right now.') : null,
        h('div', { className: 'row' },
          ...(j.warranty ? [this.btn('Take it back, no charge', () => on.accept(0), { className: 'main', disabled: full_ })]
            : counter ? [this.btn(`Agree on ${euro(counter)}`, () => on.accept(counter), { className: 'main', disabled: full_ })]
            : (Object.keys(names) as Quote[]).map(k => this.btn(`${names[k]}, ${euro(q[k])}`, () => { const r = haggle(j, q[k]); if (r === null) on.accept(q[k]); else if (r) { counter = r; line = `That's more than I had in mind. I could do ${euro(r)}.`; draw(); } else on.leave(); }, { className: k === 'fair' ? 'main' : '', disabled: full_ }))),
          this.btn('Turn it down', () => on.refuse()))));
    };
    draw();
  }

  /** Someone at their door or in the street. */
  chat(o: { who: string; about: string; line: string; got?: string; asks?: [string, () => void][]; row: [string, () => void][] }) {
    this.show('talk', h('section', { className: 'talk' }, h('header', {}, h('b', {}, o.who), h('span', {}, o.about)),
      h('p', { className: 'line' }, o.line), o.got ? h('p', { className: 'ok' }, o.got) : null,
      o.asks?.length ? h('div', { className: 'asks' }, ...o.asks.map(([t, f]) => this.btn(t, f))) : null,
      h('div', { className: 'row' }, ...o.row.map(([t, f], i) => this.btn(t, f, { className: i || o.asks ? '' : 'main' })))));
  }

  /** Parts cabinet: take one part out at a time. */
  cabinet(l: Life, take: (s: Stock) => void) {
    const mine = l.job?.model, rows = [...l.stock].sort((a, b) => +(b.model === mine) - +(a.model === mine) || a.model.localeCompare(b.model));
    this.show('sheet', this.panel('Parts cabinet', () => this.on.overlayClosed(),
      l.job ? h('p', { className: 'dim' }, `On the bench: ${full(l.job.model)}. ${sparesFor(l.job.model).filter(k => inStock(l, l.job!.model, k)).length ? 'Matching parts are on top.' : 'You have no parts for it. Order some on the computer.'}`) : null,
      rows.length ? h('div', { className: 'slots' }, ...rows.map(s => h('div', { className: `slot${s.model === mine ? ' match' : ''}` }, h('b', {}, `${full(s.model)} ${partName(s.model, s.kind).toLowerCase()}`), h('span', {}, `${s.grade}, ${s.n} left`), this.btn('Take one', () => take(s), { className: 'quiet' })))) : h('p', {}, 'Empty.')));
  }

  levelUp(ns: number[], next: () => void) {
    const n = ns[ns.length - 1], got = ns.flatMap(unlocks);
    this.show('sheet', this.panel(`Level ${n}`, null, h('p', {}, `You have ${ns.length} new skill point${ns.length > 1 ? 's' : ''}. Spend ${ns.length > 1 ? 'them' : 'it'} on the workshop computer, under Skills.`),
      got.length ? h('h3', {}, 'New for you') : null, got.length ? h('ul', {}, ...got.map(t => h('li', {}, t))) : null, h('div', { className: 'row' }, this.btn('Carry on', next, { className: 'main', 'data-first': '' }))));
  }

  receipt(what: string, who: string, b: Bill, p: Paid, next: () => void) {
    this.show('sheet', this.panel(`${who} picked up the ${what}`, null,
      h('table', {}, h('tr', {}, h('td', {}, 'Repair'), h('td', { className: 'num' }, euro(b.base))), ...b.lines.map(([t, n]) => h('tr', {}, h('td', {}, t), h('td', { className: 'num ' + (n < 0 ? 'no' : 'ok') }, euro(n))))),
      h('p', { className: 'total' }, `Paid ${euro(b.total)}`, h('span', { className: 'dim' }, `  Rated ${b.stars.toFixed(1)} out of 5`)),
      h('p', { className: 'xp' }, h('b', {}, `+${p.xp} XP`), ` ${p.parts.map(([t, n]) => `${t} ${n}`).join(', ')}`), h('div', { className: 'row' }, this.btn('Carry on', next, { className: 'main', 'data-first': '' }))));
  }

  dayEnd(day: number, lines: Line[], l: Life, fainted: string | null, next: () => void, borrow: () => void) {
    const sum = lines.reduce((a, x) => a + x.amount, 0);
    this.show('night', this.panel(fainted ? 'You passed out' : `End of day ${day}`, null, fainted ? h('p', {}, fainted) : null,
      h('table', {}, ...lines.map(x => h('tr', {}, h('td', {}, x.text), h('td', { className: 'num ' + (x.amount < 0 ? 'no' : 'ok') }, euro(x.amount))))),
      h('p', { className: 'total' }, `${sum < 0 ? 'Down' : 'Up'} ${euro(Math.abs(sum))}`, h('span', { className: 'dim' }, `  You have ${euro(l.money)}`)),
      this.loan(l, () => { borrow(); this.dayEnd(day, lines, l, fainted, next, borrow); }),
      h('div', { className: 'row' }, this.btn(`Start day ${day + 1}`, next, { className: 'main', 'data-first': '' }))));
  }

  report(r: { rows: [string, string, boolean][]; suspects: string[] | null; issues: string[]; slips: [string, number][]; spares: number; minutes: number }) {
    const list = (items: string[], none: string) => items.length ? h('ul', {}, ...items.map(t => h('li', {}, t))) : h('p', { className: 'ok' }, none);
    this.show('sheet', this.panel('Bench test', () => this.on.overlayClosed(), h('dl', { className: 'read' },
      ...r.rows.flatMap(([k, v, ok]) => [h('dt', {}, k), h('dd', { className: ok ? 'ok' : 'no' }, v)]),
      h('dt', {}, 'Workshop time on it'), h('dd', {}, `${Math.floor(r.minutes / 60)} h ${r.minutes % 60} min`), h('dt', {}, 'Spare screws used'), h('dd', {}, String(r.spares))),
      r.suspects?.length ? h('h3', {}, 'Could be') : null, r.suspects?.length ? h('ul', {}, ...r.suspects.map(t => h('li', {}, t))) : null,
      h('h3', {}, 'Assembly check'), list(r.issues, 'Everything fitted, right screws, all snug.'),
      h('h3', {}, 'Slip-ups'), list(r.slips.map(([t, n]) => n > 1 ? `${t} (${n} times)` : t), 'None.')));
  }
}

const icon = (d: string) => `<svg viewBox="0 0 16 16" aria-hidden="true">${d}</svg>`;
const FORK = '<path d="M5 1.5v4a2 2 0 0 0 4 0v-4M7 1.5v13M12 14.5v-13c-2 1-2.6 3.4-2.6 6H12"/>', DROP = '<path d="M8 1.5c3 3.6 4.6 5.9 4.6 8a4.6 4.6 0 0 1-9.2 0c0-2.1 1.6-4.4 4.6-8Z"/>';
function meter(name: string, icon: string) {
  const bar = h('i'), el = h('span', { className: 'meter', role: 'img', ariaLabel: name });
  el.innerHTML = `<svg viewBox="0 0 16 16">${icon}</svg>`; el.append(h('span', { className: 'track' }, bar));
  return { name, el, bar };
}

function svgMark() {
  const d = h('span', { className: 'glyph', ariaHidden: 'true' });
  d.innerHTML = '<svg viewBox="0 0 40 40"><path fill-rule="evenodd" d="M20 2a18 18 0 1 0 0 36 18 18 0 0 0 0-36Zm-3 7h6v8h8v6h-8v8h-6v-8H9v-6h8Z"/></svg>';
  return d;
}

/** Drawn from the same slot data the game uses, so it can't disagree with the phone. */
export function screwMap(dv: Device) {
  const d = h('div', { className: 'map' }), hue: Record<string, string> = { cover: '#c9d2d3', plate: '#7fc4be', speaker: '#d0a968', port: '#c98474' };
  const { w, l, r: rad } = dv.body, r = (k: 'plate' | 'speaker' | 'port') => { const p = dv.parts[k]; return dv.kinds.includes(k) ? `<rect x="${p.x - p.w / 2}" y="${p.z - p.l / 2}" width="${p.w}" height="${p.l}" rx="2" fill="none" stroke="${hue[k]}" stroke-width=".5" stroke-dasharray="2 1.4"/>` : ''; };
  const b = dv.parts.battery, m = dv.side, f = dv.conns.flex, p = dv.parts.port;
  const label = (s: Device['slots'][number]) => { const cover = s.part === 'cover', right = s.x > 15 || (s.part === 'plate' && s.x > w / 2 - 16), corner = cover && Math.abs(s.z) > l / 2 - 10; return `<text x="${cover && corner ? s.x : s.x + (right ? -3.4 : 3.4)}" y="${cover && corner ? s.z + (s.z > 0 ? -3.6 : 7) : s.z + 1.6}" text-anchor="${cover && corner ? 'middle' : right ? 'end' : 'start'}" font-size="4.4" fill="${hue[s.part]}">${s.len.toFixed(1)}</text>`; };
  d.innerHTML = `<svg viewBox="${-w / 2 - 3} ${-l / 2 - 3} ${w + 6} ${l + 6}"><rect x="${-w / 2}" y="${-l / 2}" width="${w}" height="${l}" rx="${rad}" fill="#141a1b" stroke="#58686a" stroke-width=".7"/><rect x="${b.x - b.w / 2}" y="${b.z - b.l / 2}" width="${b.w}" height="${b.l}" rx="2" fill="#1c2425"/><text x="${b.x}" y="${b.z + 2}" text-anchor="middle" fill="#8d9c9d" font-size="5">Battery${dv.glue ? ', glued' : ''}</text><path d="M${20.5 * m} ${p.z - 3} L${f.x} ${p.z - 11} V${f.z + 3}" fill="none" stroke="#7b5832" stroke-width="3.4"/>${r('plate')}${r('speaker')}${r('port')}${dv.sealed ? `<rect x="${-w / 2 + 1.6}" y="${-l / 2 + 1.6}" width="${w - 3.2}" height="${l - 3.2}" rx="${rad - 1.5}" fill="none" stroke="#d8cf9c" stroke-width="1.1" stroke-dasharray="3 1.5"/>` : ''}${dv.clips.map(c => `<circle cx="${c.x * 0.985}" cy="${c.z * 0.99}" r="1.4" fill="none" stroke="#8d9c9d" stroke-width=".6"/>`).join('')}${dv.slots.map(s => `<circle cx="${s.x}" cy="${s.z}" r="2.1" fill="${hue[s.part]}"/>${label(s)}`).join('')}</svg>`;
  return d;
}

const HUES = ['#7fc4be', '#d0a968', '#c98474', '#9db4d6', '#a9bf83', '#c59ac0', '#d8cf9c', '#8d9c9d'];
/** The same for everything else, from the data the bench uses. */
export function gadgetMap(id: GadgetId) {
  const g = GADGETS[id], d = h('div', { className: 'map' }), { w, l, r, shape } = g.body, inner = g.kinds.filter(k => k !== 'lid').sort((a, b) => g.parts[a].y - g.parts[b].y), hue = (k: string) => k === 'lid' ? '#c9d2d3' : HUES[g.kinds.indexOf(k) % 8];
  const box = (k: string) => { const p = g.parts[k]; return `<rect x="${p.x - p.w / 2}" y="${p.z - p.l / 2}" width="${p.w}" height="${p.l}" rx="2" fill="#1c2425" fill-opacity=".85" stroke="${hue(k)}" stroke-width=".7"/>${p.plug ? `<path d="M${p.x} ${p.z} L${p.plug.x} ${p.plug.z}" stroke="${hue(k)}" stroke-width=".6" stroke-dasharray="1.6 1.4"/><rect x="${p.plug.x - 2.6}" y="${p.plug.z - 1.8}" width="5.2" height="3.6" fill="${hue(k)}"/>` : ''}`; };
  const text = (k: string) => { const p = g.parts[k], t = p.name.split(' ').pop()!; return `<text x="${p.x}" y="${p.z + 1.6}" text-anchor="middle" font-size="${Math.min(5, Math.max(3.2, p.w / t.length * 1.5))}" fill="#dbe3e2">${t}</text>`; };
  d.innerHTML = `<svg viewBox="${-w / 2 - 4} ${-l / 2 - 4} ${w + 8} ${l + 8}"><rect x="${-w / 2}" y="${-l / 2}" width="${w}" height="${l}" rx="${shape === 'round' ? w / 2 : shape === 'box' ? r : 26}" fill="#141a1b" stroke="#58686a" stroke-width=".7"/>${inner.map(box).join('')}${inner.map(text).join('')}${g.clips.map(c => `<circle cx="${c.x * 0.985}" cy="${c.z * 0.98}" r="1.8" fill="none" stroke="#8d9c9d" stroke-width=".6"/>`).join('')}${g.slots.map(s => `<circle cx="${s.x}" cy="${s.z}" r="2.1" fill="${hue(s.part)}"/>`).join('')}${g.joints.map(q => `<path d="M${q.x - 2} ${q.z} h4 M${q.x} ${q.z - 2} v4" stroke="#e08a5a" stroke-width="1"/>`).join('')}</svg>`;
  d.append(h('small', {}, `Cover: ${g.parts.lid.screws.length ? `${g.parts.lid.screws.length} x ${sizeName(g.parts.lid.len)}` : ''}${g.parts.lid.screws.length && g.clips.length ? ' and ' : ''}${g.clips.length ? `${g.clips.length} clips` : ''}`));
  return d;
}
