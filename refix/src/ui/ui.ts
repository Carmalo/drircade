import { SLOTS, BODY, PARTS } from '../repair/layout.ts';
import { TOOLS, type ToolId } from '../repair/tools.ts';
import type { Gauge } from '../repair/workbench.ts';
import type { Settings } from '../engine/settings.ts';
import { DEFAULTS } from '../engine/settings.ts';
import type { SaveMeta } from '../engine/save.ts';
import type { Pace } from '../engine/clock.ts';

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
  tool(id: ToolId): void; pace(p: Pace): void; test(): void; stand(): void; close(): void;
  resume(): void; newGame(): void; load(slot: string): void; save(slot: string): Promise<void>; quit(): void;
  freshUnit(): void; settings(s: Settings): void; info(slot: string): Promise<SaveMeta | null>; click(): void; overlayClosed(): void;
}
export const SLOT_NAMES: [string, string][] = [['auto', 'Autosave'], ['1', 'Slot 1'], ['2', 'Slot 2'], ['3', 'Slot 3']];

const CONTROLS: [string, string[][]][] = [
  ['On your feet', [['W A S D', 'Walk'], ['Shift', 'Walk faster'], ['Mouse', 'Look'], ['E', 'Use, pick up, put down'], ['Scroll or R', 'Rotate what you hold'], ['G', 'Drop it']]],
  ['At the bench', [['1 to 5', 'Choose a tool'], ['Left button', 'Use the tool, hold to press'], ['Drag or scroll', 'Turn a screw, right is tighter'], ['Q E or scroll', 'Rotate a held part'], ['Space', 'Close-up on the cursor'], ['Right drag', 'Orbit the camera'], ['W A S D', 'Slide the camera'], ['T', 'Bench test'], ['E', 'Stand up']]],
  ['Anywhere', [['P', 'Clock: pause, normal, fast'], ['H', 'Show or hide the hint'], ['Esc', 'Step back, then pause']]],
];

export class UI {
  private hud = h('div', { id: 'hud' });
  private clock = h('span', { className: 'num' });
  private paces: HTMLButtonElement[] = [];
  private prompt = h('div', { id: 'prompt' });
  private cap = h('div', { id: 'caption' });
  private log = h('div', { id: 'log' });
  private hint = h('div', { id: 'hint' });
  private saved = h('div', { id: 'saved' });
  private tools = new Map<ToolId, HTMLButtonElement>();
  private use = h('span', { className: 'use' });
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
      h('button', { onclick: on.close }, h('kbd', {}, 'Space'), 'Close-up'), h('button', { onclick: on.test }, h('kbd', {}, 'T'), 'Bench test'), h('button', { onclick: on.stand }, h('kbd', {}, 'E'), 'Stand up')), this.use);
    this.dial = h('div', { id: 'dial' });
    this.dial.innerHTML = '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="20"/><circle class="v" cx="24" cy="24" r="20" pathLength="100"/><line class="m" x1="24" y1="0.5" x2="24" y2="8"/></svg><span></span>';
    this.hud.append(h('div', { id: 'time' }, this.clock, pace), h('div', { id: 'dot' }), this.prompt, h('div', { id: 'left' }, this.hint, this.log), this.saved, this.bar, this.cap, this.dial);
    root.append(this.hud, this.overlay);
  }

  private text(el: HTMLElement, key: string, v: string) { if (this.last[key] !== v) { this.last[key] = v; el.textContent = v; el.classList.toggle('on', !!v); } }

  setClock(day: number, t: string, p: Pace) { this.text(this.clock, 'clock', `Day ${day}  ${t}`); const k = String(p); if (this.last.pace !== k) { this.last.pace = k; [0, 1, 4].forEach((v, i) => this.paces[i].classList.toggle('sel', v === p)); } }
  setView(v: 'walk' | 'bench' | 'close' | 'title') { document.body.dataset.view = v; }
  setTool(id: ToolId) { for (const [k, b] of this.tools) b.classList.toggle('sel', k === id); this.text(this.use, 'use', TOOLS.find(t => t.id === id)!.use); }
  setHint(t: string) { this.text(this.hint, 'hint', t); }
  setPrompt(key: string, t: string) {
    if (this.last.prompt === key + t) return;
    this.last.prompt = key + t; this.prompt.replaceChildren(...(t ? [...(key ? [h('kbd', {}, key)] : []), t] : [])); this.prompt.classList.toggle('on', !!t);
  }
  cursor(x: number, y: number, caption: string, g: Gauge | null) {
    this.text(this.cap, 'cap', g ? '' : caption);
    const flip = x > innerWidth - 300 ? -1 : 1;
    this.cap.style.transform = `translate(${x + 18 * flip}px, ${y + 22}px)${flip < 0 ? ' translateX(-100%)' : ''}`;
    this.dial.classList.toggle('on', !!g);
    if (!g) return;
    this.dial.dataset.tone = g.tone;
    this.dial.style.transform = `translate(${x - 74}px, ${y - 74}px)`;
    this.dial.querySelector('.v')!.setAttribute('stroke-dasharray', `${Math.max(0, Math.min(1, g.value)) * 100} 100`);
    const m = this.dial.querySelector('.m') as SVGElement;
    m.style.display = g.mark == null ? 'none' : ''; if (g.mark != null) m.setAttribute('transform', `rotate(${g.mark * 360} 24 24)`);
    this.dial.lastElementChild!.textContent = g.text;
  }
  say(t: string, bad = false) {
    const first = this.log.lastElementChild;
    if (first?.textContent === t) first.remove();
    const e = h('p', { className: bad ? 'bad' : '' }, t);
    this.log.append(e);
    while (this.log.children.length > 3) this.log.firstElementChild!.remove();
    setTimeout(() => e.classList.add('gone'), 5200); setTimeout(() => e.remove(), 5600);
  }
  flashSaved(t: string) { this.saved.textContent = t; this.saved.classList.add('on'); setTimeout(() => this.saved.classList.remove('on'), 1600); }

  // --- overlays ---

  private show(name: string, ...kids: Child[]) {
    this.open = name; document.body.classList.add('menu');
    this.overlay.className = `on ${name}`;
    this.overlay.replaceChildren(...(kids.filter(Boolean) as Node[]));
    (this.overlay.querySelector('[data-first]') as HTMLElement | null)?.focus();
  }
  hide() { this.open = null; document.body.classList.remove('menu'); this.overlay.className = ''; this.overlay.replaceChildren(); }
  private btn(t: string, f: () => void, p: Props = {}) { return h('button', { ...p, onclick: () => { this.on.click(); f(); } }, t); }

  async title(canContinue: boolean) {
    this.setView('title');
    this.show('title', h('div', { className: 'side' },
      h('div', { className: 'mark' }, svgMark(), h('h1', {}, 'REFIX')),
      h('p', { className: 'lead' }, 'A small repair shop, one bench, and an Orion X1 with a charging problem.'),
      h('nav', {},
        canContinue && this.btn('Continue', () => this.on.load('auto'), { 'data-first': '', className: 'main' }),
        this.btn('New workshop', () => canContinue ? this.confirm('Start over?', 'This replaces the autosave. Slots 1 to 3 stay as they are.', 'Start new workshop', () => this.on.newGame(), () => this.title(canContinue)) : this.on.newGame(), canContinue ? {} : { 'data-first': '', className: 'main' }),
        this.btn('Load', () => void this.slots('load', () => this.title(canContinue))),
        this.btn('Settings', () => this.settings(() => this.title(canContinue))),
        this.btn('Controls', () => this.controls(() => this.title(canContinue)))),
      h('p', { className: 'foot' }, 'Early build. Mouse and keyboard, best with sound on.')));
  }

  pause() {
    const back = () => this.pause();
    this.show('pause', this.panel('Paused', null, h('nav', {},
      this.btn('Resume', () => this.on.resume(), { 'data-first': '', className: 'main' }),
      this.btn('Save', () => void this.slots('save', back)), this.btn('Load', () => void this.slots('load', back)),
      this.btn('Settings', () => this.settings(back)), this.btn('Controls', () => this.controls(back)), this.btn('Quit to title', () => this.on.quit()))));
  }

  private panel(title: string, back: (() => void) | null, ...kids: Child[]) {
    return h('section', { className: 'panel' }, h('header', {}, h('h2', {}, title), back && this.btn('Back', back, { className: 'quiet' })), ...kids);
  }
  private confirm(title: string, text: string, yes: string, ok: () => void, no: () => void) {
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
    this.show('sub', this.panel('Controls', back, h('div', { className: 'keys' }, ...CONTROLS.map(([t, rows]) =>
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
      pick('Hints', 'hints', yn),
      h('h3', {}, 'Graphics'),
      pick('Quality', 'quality', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']]), pick('Shadows', 'shadows', yn),
      slide('Resolution scale', 'scale', 0.5, 1, 0.05, pct), slide('Field of view', 'fov', 55, 90, 1, v => `${v}°`),
      h('h3', {}, 'Mouse'),
      slide('Sensitivity', 'sensitivity', 0.3, 2.5, 0.1, v => v.toFixed(1)), pick('Invert look', 'invertY', yn), pick('Head movement', 'headBob', yn),
      h('h3', {}, 'Sound'),
      slide('Master', 'master', 0, 1, 0.05, pct), slide('Tools and room', 'effects', 0, 1, 0.05, pct), slide('Ambience', 'ambience', 0, 1, 0.05, pct), slide('Interface', 'ui', 0, 1, 0.05, pct),
      h('div', { className: 'row' }, this.btn('Reset to defaults', () => { Object.assign(c, DEFAULTS); push(); this.settings(back); }, { className: 'quiet' })))));
  }

  serviceSheet() {
    const close = () => this.on.overlayClosed();
    this.show('sheet', this.panel('Orion X1 service sheet', close, h('div', { className: 'sheet' }, screwMap(),
      h('div', {}, h('p', {}, 'Four screw lengths. They are not interchangeable: a long screw in a connector plate hole goes through the main board.'),
        h('table', {}, ...(['cover', 'plate', 'speaker', 'port'] as const).map(k => { const s = SLOTS.filter(o => o.part === k); return h('tr', {}, h('td', {}, PARTS[k].name), h('td', { className: 'num' }, `${s.length} x`), h('td', { className: 'num' }, `${s[0].len.toFixed(1)} mm`)); })),
        h('ul', {}, h('li', {}, 'Unplug the battery before any other connector. Plug it back in last.'), h('li', {}, 'The port flex runs up the right side to its connector beside the battery one.'), h('li', {}, 'Cover clips: middle of each side, top, and bottom left.')),
        h('div', { className: 'row' }, this.btn('Get a fresh practice unit', () => this.confirm('Swap for a fresh unit?', 'The phone on hand and its loose parts are cleared. A new X1 goes on the intake shelf and the spare drawer is refilled.', 'Swap it', () => this.on.freshUnit(), () => this.serviceSheet())))))));
  }

  report(r: { boots: boolean; charge: string; issues: string[]; slips: [string, number][]; spares: number; minutes: number }) {
    const list = (items: string[], none: string) => items.length ? h('ul', {}, ...items.map(t => h('li', {}, t))) : h('p', { className: 'ok' }, none);
    this.show('sheet', this.panel('Bench test', () => this.on.overlayClosed(), h('dl', { className: 'read' },
      h('dt', {}, 'Power'), h('dd', { className: r.boots ? 'ok' : 'no' }, r.boots ? 'Boots' : 'No response'), h('dt', {}, 'Charging'), h('dd', { className: r.charge.startsWith('Steady') ? 'ok' : 'no' }, r.charge),
      h('dt', {}, 'Workshop time on it'), h('dd', {}, `${Math.floor(r.minutes / 60)} h ${r.minutes % 60} min`), h('dt', {}, 'Spare screws used'), h('dd', {}, String(r.spares))),
      h('h3', {}, 'Assembly check'), list(r.issues, 'Everything fitted, right screws, all snug.'),
      h('h3', {}, 'Slip-ups'), list(r.slips.map(([t, n]) => n > 1 ? `${t} (${n} times)` : t), 'None.')));
  }
}

function svgMark() {
  const d = h('span', { className: 'glyph', ariaHidden: 'true' });
  d.innerHTML = '<svg viewBox="0 0 40 40"><path fill-rule="evenodd" d="M20 2a18 18 0 1 0 0 36 18 18 0 0 0 0-36Zm-3 7h6v8h8v6h-8v8h-6v-8H9v-6h8Z"/></svg>';
  return d;
}

/** Drawn from the same slot data the game uses, so it can't disagree with the phone. */
function screwMap() {
  const d = h('div', { className: 'map' }), hue: Record<string, string> = { cover: '#c9d2d3', plate: '#7fc4be', speaker: '#d0a968', port: '#c98474' };
  const w = BODY.w, l = BODY.l, r = (k: keyof typeof PARTS) => { const p = PARTS[k]; return `<rect x="${p.x - p.w / 2}" y="${p.z - p.l / 2}" width="${p.w}" height="${p.l}" rx="2" fill="none" stroke="${hue[k]}" stroke-width=".5" stroke-dasharray="2 1.4"/>`; };
  d.innerHTML = `<svg viewBox="${-w / 2 - 3} ${-l / 2 - 3} ${w + 6} ${l + 6}"><rect x="${-w / 2}" y="${-l / 2}" width="${w}" height="${l}" rx="11" fill="#141a1b" stroke="#58686a" stroke-width=".7"/><rect x="-33" y="-23.5" width="52" height="68" rx="2" fill="#1c2425"/><text x="-7" y="12" text-anchor="middle" fill="#7d8c8d" font-size="5">Battery</text><path d="M22 62 L27 55 V-30" fill="none" stroke="#6b4c2a" stroke-width="3.4"/>${r('plate')}${r('speaker')}${r('port')}${SLOTS.map(s => `<circle cx="${s.x}" cy="${s.z}" r="2.1" fill="${hue[s.part]}"/><text x="${s.part === 'cover' ? s.x : s.x + (s.x > 15 ? -3.4 : 3.4)}" y="${s.part === 'cover' ? s.z + (s.z > 0 ? -3.6 : 7) : s.z + 1.6}" text-anchor="${s.part === 'cover' ? 'middle' : s.x > 15 ? 'end' : 'start'}" font-size="4.4" fill="${hue[s.part]}">${s.len.toFixed(1)}</text>`).join('')}</svg>`;
  return d;
}
