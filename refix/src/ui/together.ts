// The screens for playing with friends: invite, join, and a few things to say.
import { cleanCode, cleanName, MOST } from '../net/coop.ts';
import { PEOPLE } from '../sim/people.ts';
import { h, type UI } from './ui.ts';

export const PHRASES = ['There\'s a customer waiting', 'I\'ll take this one', 'We need parts, check the computer', 'Come and look at this', 'Nice work', 'Going to buy food', 'Time to go home', 'Wait for me'];
export interface TogetherHooks {
  role(): 'solo' | 'host' | 'guest'; code(): string; people(): { name: string; colour: string }[]; playing(): boolean; saved(): Promise<boolean>;
  /** Open the shop to friends. From the title screen it says which shop first. */
  host(shop: 'now' | 'saved' | 'new'): Promise<string | null>; join(code: string): Promise<string | null>; stop(): void;
  back(): void; resume(): void; say(i: number): void;
}
const read = (k: string) => { try { return localStorage.getItem(`refix:${k}`); } catch { return null; } };
const keep = (k: string, v: string) => { try { localStorage.setItem(`refix:${k}`, v); } catch { /* private window */ } };

export class Together {
  name = cleanName(read('name') ?? ''); look = Math.max(0, Math.min(PEOPLE.length - 1, Number(read('look') ?? Math.floor(Math.random() * PEOPLE.length)) || 0));
  private ui: UI; private on: TogetherHooks; private busy = ''; private err = ''; private typed = '';
  constructor(ui: UI, on: TogetherHooks) { this.ui = ui; this.on = on; }
  get open() { return this.ui.open === 'mates'; }

  /** `code` fills in the box, for people who came by a link. */
  show(code = '', err = '') { if (code) this.typed = cleanCode(code); this.busy = ''; this.err = err; void this.draw(); }
  private async run(what: string, f: () => Promise<string | null>) {
    if (this.busy) return;
    if (!this.name) { this.err = 'Type your name first, so your friends know who you are.'; void this.draw(); return; }
    this.busy = what; this.err = ''; void this.draw(); const e = await f(); this.busy = ''; if (e !== null) { this.err = e; void this.draw(); }
  }
  async draw() {
    const on = this.on, role = on.role(), saved = !on.playing() && await on.saved(), ui = this.ui;
    const err = this.err ? h('p', { className: 'no', role: 'alert' }, this.err) : null;
    if (role !== 'solo' && on.code()) {
      const link = `${location.origin}${location.pathname}?join=${on.code()}`, list = h('ul', { className: 'mates' }, ...on.people().map(p => h('li', {}, h('i', { style: `background:${p.colour}` }), p.name)));
      const copy = ui.btn('Copy the link', () => { const done = () => { copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy the link'; }, 1600); }; navigator.clipboard?.writeText(link).then(done, () => { copy.textContent = link; }); }, { className: 'main' });
      ui.show('mates', ui.panel(role === 'host' ? 'Your shop is open to friends' : 'You\'re helping out', () => on.resume(),
        h('p', {}, role === 'host' ? 'They press Play together and type this code, or open the link.' : 'The code for this shop, if someone else wants to come.'), h('div', { className: 'code num', ariaLabel: `Code ${on.code().split('').join(' ')}` }, on.code()), h('div', { className: 'row' }, copy),
        h('h3', {}, `In the shop, ${on.people().length} of ${MOST}`), list, err,
        h('p', { className: 'dim' }, role === 'host' ? 'Money, parts, level and customers are shared. The game is saved on your device.' : 'Money, parts, level and customers are shared. This shop is saved on your friend\'s device, and your own shop is not touched.'),
        h('div', { className: 'row' }, ui.btn(role === 'host' ? 'Close it to friends' : 'Leave this shop', () => on.stop(), { className: 'quiet' }))));
      return;
    }
    const name = h('input', { type: 'text', value: this.name, maxLength: 14, autocomplete: 'off', placeholder: 'Your name', ariaLabel: 'Your name', oninput: (e: Event) => { this.name = cleanName((e.target as HTMLInputElement).value); keep('name', this.name); } });
    const code = h('input', { type: 'text', className: 'num', value: this.typed, maxLength: 7, autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, placeholder: 'ABCDE', ariaLabel: 'Code', oninput: (e: Event) => { const el = e.target as HTMLInputElement; this.typed = el.value = cleanCode(el.value); }, onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter') enter(); } });
    const enter = () => { if (this.typed.length < 5) { this.err = 'The code has five letters.'; void this.draw(); return; } void this.run('join', () => on.join(this.typed)); };
    const faces = h('div', { className: 'faces', role: 'group', ariaLabel: 'What you look like' }, ...PEOPLE.map((p, i) => h('button', { className: i === this.look ? 'sel' : '', title: `Look ${i + 1}`, ariaLabel: `Look ${i + 1}`, style: `--skin:#${p.look.skin.toString(16).padStart(6, '0')};--hair:#${p.look.hair.toString(16).padStart(6, '0')}`, onclick: () => { this.look = i; keep('look', String(i)); [...faces.children].forEach((b, n) => b.classList.toggle('sel', n === i)); } })));
    ui.show('mates', ui.panel('Play together', () => on.back(), h('p', {}, `Up to ${MOST} people run one shop. Everyone gets a bench, and you share the money, the parts and the customers.`),
      h('label', { className: 'field' }, h('span', {}, 'Your name'), name), faces, err,
      h('div', { className: 'ways' },
        h('section', {}, h('h3', {}, 'Open your shop'), h('p', { className: 'dim' }, 'You get a code to send to your friends.'),
          ...(this.busy === 'host' ? [h('p', {}, 'Opening the door')] : on.playing() ? [ui.btn('Get a code', () => void this.run('host', () => on.host('now')), { className: 'main' })]
            : [...(saved ? [ui.btn('With my saved shop', () => void this.run('host', () => on.host('saved')), { className: 'main' })] : [ui.btn('With a new shop', () => void this.run('host', () => on.host('new')), { className: 'main' })])])),
        h('section', {}, h('h3', {}, 'Join a friend'), h('p', { className: 'dim' }, on.playing() ? 'Your own shop gets saved first.' : 'Type the code they sent you.'), h('div', { className: 'inline' }, code, ui.btn(this.busy === 'join' ? 'Looking' : 'Join', enter, { className: 'main', disabled: !!this.busy }))))));
  }
  /** Quick things to say. No typing, so it works from a phone in the middle of a repair. */
  talk() {
    this.ui.show('sheet', this.ui.panel('Say something', () => this.on.resume(), h('div', { className: 'phrases' }, ...PHRASES.map((t, i) => this.ui.btn(t, () => { this.on.say(i); this.on.resume(); })))));
  }
}
