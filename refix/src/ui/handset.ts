// The customer's phone, switched on and in your hand.
import { full } from '../repair/catalog.ts';
import { DEVICES } from '../repair/layout.ts';
import { testPhone, type PhoneState } from '../repair/model.ts';
import { free, purge, run, uninstall, used, type App, type Pile } from '../repair/soft.ts';
import { h, type UI } from './ui.ts';

export interface HandsetHooks {
  state(): PhoneState; who(): string; time(): string;
  /** Something on the phone changed, and it took this many minutes. */
  changed(minutes: number): void;
  tone(): void; buzz(): void; shutter(): void;
}
type Page = 'home' | 'settings' | 'storage' | 'apps' | 'shield' | 'camera' | 'test' | 'photos' | 'messages' | 'tweaks';
const PILES: [Pile, string][] = [['photos', 'Photos'], ['videos', 'Videos'], ['apps', 'Apps'], ['downloads', 'Downloads'], ['cache', 'Cache'], ['system', 'System']];
const ADS: [string, string][] = [['You won a toaster!', 'Tap to claim before it goes cold.'], ['Your phone has 911 problems', 'Install Battery Doctor X right now.'], ['Hot offer', 'Carpets, 90% off. Only in your area.'], ['Congratulations, visitor', 'You are our one millionth click.'], ['Free coins', '4000 coins are waiting. For what, we can\'t say.']];
export const THEMES = ['Factory', 'Ember', 'Moss', 'Midnight', 'Peach'];
const ICON: Record<string, string> = {
  settings: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.100 2.100M16.300 16.300l2.100 2.100M5.600 18.400l2.100-2.100M16.300 7.700l2.100-2.100"/>',
  storage: '<rect x="4" y="5" width="16" height="6" rx="1.500"/><rect x="4" y="13" width="16" height="6" rx="1.500"/><path d="M7.500 8h.1M7.500 16h.1"/>',
  apps: '<rect x="4.500" y="4.500" width="6" height="6" rx="1.500"/><rect x="13.500" y="4.500" width="6" height="6" rx="1.500"/><rect x="4.500" y="13.500" width="6" height="6" rx="1.500"/><rect x="13.500" y="13.500" width="6" height="6" rx="1.500"/>',
  shield: '<path d="M12 3.500 5 6v5.500c0 4.300 2.900 7.300 7 9 4.100-1.700 7-4.700 7-9V6Z"/><path d="m9 12 2.200 2.200L15.200 10"/>',
  camera: '<path d="M4 8h3.500L9 5.500h6L16.500 8H20v11H4Z"/><circle cx="12" cy="13" r="3.400"/>',
  test: '<path d="M4 10v4h3.500l4.500 4V6l-4.500 4Z"/><path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>',
  photos: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="m5 17 4.500-5 3.500 3.500 2.500-2.500 3.500 4"/><circle cx="15.500" cy="9" r="1.300"/>',
  messages: '<path d="M4.500 5.500h15v10.500h-8.500L7 19.500V16H4.500Z"/>', tweaks: '<path d="M5 7h8M17 7h2M5 12h2M11 12h8M5 17h9M18 17h1"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="16" cy="17" r="2"/>',
};
const icon = (id: string) => { const s = h('span', { className: 'ic', ariaHidden: 'true' }); s.innerHTML = `<svg viewBox="0 0 24 24">${ICON[id]}</svg>`; return s; };

export class Handset {
  private ui: UI; private on: HandsetHooks;
  private page: Page = 'home';
  private note = ''; private pin = ''; private ad = -1; private busy = false;
  private timer = 0; private loop = 0;
  constructor(ui: UI, on: HandsetHooks) { this.ui = ui; this.on = on; }

  open() { this.page = 'home'; this.note = this.pin = ''; this.ad = -1; this.busy = false; this.draw(); }
  close() { clearTimeout(this.timer); clearTimeout(this.loop); this.timer = this.loop = 0; this.busy = false; }
  private get live() { return this.ui.open === 'handset'; }
  private go(p: Page) { this.page = p; this.note = ''; this.draw(); }

  /** Runs for a moment, then does its thing. */
  private work(text: string, secs: number, minutes: number, done: () => string) {
    if (this.busy) return;
    this.busy = true; this.note = text; this.draw();
    this.loop = window.setTimeout(() => { this.loop = 0; if (!this.live) return; this.busy = false; this.note = done(); this.on.changed(minutes); this.draw(); }, secs * 1000);
  }

  private draw() {
    const s = this.on.state(), f = s.soft, r = testPhone(s), d = DEVICES[s.model], scr = s.parts.find(p => p.kind === 'screen' && p.at === 'slot');
    const alive = r.boots && !!scr, keep = document.querySelector('.handset .view')?.scrollTop ?? 0;
    let view: Node[], cls = '';
    if (!alive) { view = [h('p', { className: 'dead' }, !scr ? 'There is no screen on it.' : 'Black. Nothing happens when you hold the button.')]; cls = 'off'; }
    else if (r.stuck) { view = [h('div', { className: 'logo' }, h('b', {}, d.brand)), h('p', { className: 'dead' }, 'It gets to the logo, goes dark and starts again.')]; cls = 'off loop'; }
    else if (f.locked) view = this.lock();
    else view = [this.busy ? h('p', { className: 'tip wait' }, this.note) : this.note ? h('p', { className: 'tip' }, this.note) : null, ...this[this.page]()].filter(Boolean) as Node[];
    const usable = alive && !r.stuck && !f.locked;
    const glass = h('div', { className: `glass t${f.jail ? f.theme : 0} ${cls}${f.dim && alive ? ' dimmed' : ''}` },
      alive && !r.stuck ? h('div', { className: 'status' }, h('span', {}, this.on.time()), h('span', {}, `${f.air ? 'Airplane' : 'NorteCel'}${f.silent ? ', silent' : ''}`), h('span', {}, `${Math.max(3, Math.round((r.health ?? 0) * (f.apps.some(a => a.hog) ? 0.3 : 0.8)))}%`)) : null,
      h('div', { className: 'view' }, ...view),
      usable && this.page !== 'home' ? this.ui.btn('Home', () => this.go('home'), { className: 'homekey' }) : null,
      usable && this.ad >= 0 ? this.advert() : null);
    if (scr?.cracked) { const c = h('div', { className: 'cracks', ariaHidden: 'true' }); c.innerHTML = CRACKS; glass.append(c); if (usable) glass.append(h('div', { className: 'numb', onclick: () => { this.note = 'That part of the glass doesn\'t feel your finger.'; this.draw(); } })); }
    this.ui.show('handset', h('div', { className: 'who' }, h('b', {}, `${this.on.who()}'s phone`), h('span', {}, full(s.model))), h('div', { className: 'device', style: `--r:${d.body.r * 3}px` }, glass), this.ui.btn('Put it down', () => this.ui.closeOverlay(), { className: 'done' }));
    const v = document.querySelector('.handset .view'); if (v) v.scrollTop = keep;
    if (usable && f.bugs && this.ad < 0 && !this.timer) this.timer = window.setTimeout(() => { this.timer = 0; if (!this.live || this.busy || !this.on.state().soft.bugs) return; this.ad = Math.floor(Math.random() * ADS.length); this.on.tone(); this.draw(); }, 1800 + Math.random() * 2600);
  }

  private advert() {
    const [t, p] = ADS[this.ad], shut = () => { this.ad = -1; this.draw(); };
    return h('div', { className: 'ad', style: `top:${12 + Math.random() * 34}%` }, h('b', {}, t), h('p', {}, p), h('div', {}, this.ui.btn('Claim', () => { const f = this.on.state().soft; f.bugs++; this.note = 'That was a mistake. Something else just got installed.'; this.on.changed(0); shut(); }, { className: 'claim' }), this.ui.btn('x', shut, { className: 'shut', ariaLabel: 'Close the advert' })));
  }

  private lock(): Node[] {
    const press = (n: string) => { this.pin += n; if (this.pin.length === 4) { this.pin = ''; this.note = 'Wrong passcode. The owner doesn\'t know it either.'; } this.draw(); };
    return [h('div', { className: 'pin' }, h('p', {}, this.note || 'Enter the passcode'), h('div', { className: 'dots' }, ...[0, 1, 2, 3].map(i => h('i', { className: i < this.pin.length ? 'on' : '' }))), h('div', { className: 'keys9' }, ...'123456789'.split('').map(n => this.ui.btn(n, () => press(n))), h('span'), this.ui.btn('0', () => press('0'))))];
  }

  private home(): Node[] {
    const f = this.on.state().soft, tile = (id: Page, name: string) => h('button', { onclick: () => { this.go(id); } }, icon(id), h('span', {}, name));
    return [h('div', { className: 'big' }, this.on.time()), f.wiped ? h('p', { className: 'tip' }, 'Fresh out of the box. None of their things are on it.') : null,
      h('div', { className: 'grid' }, tile('settings', 'Settings'), tile('storage', 'Storage'), tile('apps', 'Apps'), tile('shield', f.shield ? 'Shield' : 'Get Shield'), tile('camera', 'Camera'), tile('test', 'Self test'), tile('photos', 'Photos'), tile('messages', 'Messages'), f.jail ? tile('tweaks', 'Tweaks') : null)].filter(Boolean) as Node[];
  }

  private settings(): Node[] {
    const f = this.on.state().soft, sw = (name: string, about: string, on: boolean, flip: () => void) => h('button', { className: 'line', role: 'switch', ariaChecked: String(on), onclick: () => { flip(); this.note = ''; this.on.changed(1); this.draw(); } }, h('span', {}, name, h('small', {}, about)), h('i', { className: `sw${on ? ' on' : ''}` }));
    const old = f.ver < f.latest;
    return [h('h3', {}, 'Settings'), sw('Silent mode', f.silent ? 'No ringing, no sound' : 'Off', f.silent, () => { f.silent = !f.silent; }), sw('Airplane mode', f.air ? 'No calls, no internet' : 'Off', f.air, () => { f.air = !f.air; }), sw('Full brightness', f.dim ? 'The screen is at 1%' : 'On', !f.dim, () => { f.dim = !f.dim; }),
      h('div', { className: 'line' }, h('span', {}, `System ${f.ver}`, h('small', {}, old ? `${f.latest} is out. Needs 5 GB, ${free(f)} GB free` : 'Up to date')), old ? this.ui.btn('Update', () => {
        if (f.air) { this.note = 'No internet. Airplane mode is on.'; this.draw(); return; }
        if (free(f) < 5) { this.note = `Not enough space. ${free(f)} GB free, 5 GB needed.`; this.draw(); return; }
        this.work('Installing. Don\'t switch it off.', 2.8, 18, () => run(f, 'update'));
      }, { disabled: this.busy }) : null)];
  }

  private storage(): Node[] {
    const f = this.on.state().soft, wipe = (k: Pile) => { const n = Math.round((f.files[k] - 0.2) * 10) / 10; f.files[k] = 0.2; this.note = `${n} GB freed.`; this.on.changed(2); this.draw(); };
    return [h('h3', {}, 'Storage'), h('p', {}, `${used(f)} of ${f.cap} GB used`), h('div', { className: 'stack' }, ...PILES.map(([k]) => h('i', { className: k, style: `width:${(f.files[k] / f.cap) * 100}%` }))),
      ...PILES.map(([k, name]) => h('div', { className: 'line' }, h('span', {}, h('i', { className: `key ${k}` }), name, h('small', {}, `${f.files[k]} GB`)),
        (k === 'cache' || k === 'downloads') && f.files[k] > 0.3 ? this.ui.btn('Empty', () => wipe(k)) : k === 'photos' || k === 'videos' ? h('small', {}, 'Theirs, not junk') : null))];
  }

  private apps(): Node[] {
    const f = this.on.state().soft, row = (a: App) => h('div', { className: 'line' }, h('span', {}, a.name, h('small', { className: a.use > 15 ? 'hot' : '' }, `${a.use}% battery an hour, ${a.size} GB`)), this.ui.btn('Remove', () => { const was = f.apps.length; this.note = uninstall(f, a); if (f.apps.length !== was) this.on.changed(2); this.draw(); }));
    return [h('h3', {}, 'Apps'), h('p', {}, 'By battery use'), ...[...f.apps].sort((a, b) => b.use - a.use).map(row)];
  }

  private shield(): Node[] {
    const f = this.on.state().soft;
    if (!f.shield) return [h('h3', {}, 'Shield'), h('p', {}, 'Antivirus. Free, 60 MB, and it watches the phone after you hand it back.'), this.ui.btn('Install', () => { if (f.air) { this.note = 'No internet. Airplane mode is on.'; this.draw(); return; } this.work('Downloading Shield', 1.6, 4, () => { f.shield = true; return 'Shield is installed. Run a scan.'; }); }, { className: 'go', disabled: this.busy })];
    return [h('h3', {}, 'Shield'), h('p', {}, 'Watching this phone.'), this.ui.btn('Scan now', () => this.work('Checking every app and file', 2.2, 8, () => { const n = f.bugs; purge(f); return n ? `${n} threats removed. No more adverts.` : 'Nothing found. This phone is clean.'; }), { className: 'go', disabled: this.busy })];
  }

  private camera(): Node[] {
    const ok = testPhone(this.on.state()).camera;
    return [h('div', { className: `finder${ok ? '' : ' black'}` }, ok ? null : h('p', {}, 'Camera failed to start')), h('button', { className: 'snap', ariaLabel: 'Take a photo', onclick: () => { if (!ok) { this.note = 'Nothing. The camera module isn\'t answering.'; } else { this.on.shutter(); this.note = 'Sharp. The camera is fine.'; } this.draw(); } })];
  }

  private test(): Node[] {
    const s = this.on.state(), r = testPhone(s);
    return [h('h3', {}, 'Self test'),
      h('div', { className: 'line' }, h('span', {}, 'Speaker', h('small', {}, 'Plays a tone')), this.ui.btn('Play', () => { if (r.sound) this.on.tone(); this.note = r.sound ? 'Loud and clear.' : s.soft.silent ? 'Silence. The little bell at the top is crossed out.' : 'Silence, at full volume. That\'s the speaker itself.'; this.draw(); })),
      h('div', { className: 'line' }, h('span', {}, 'Vibration', h('small', {}, 'Buzzes twice')), this.ui.btn('Buzz', () => { if (r.buzz) { this.on.buzz(); } this.note = r.buzz ? 'You feel it in your hand.' : 'Nothing moves. The motor is dead.'; this.draw(); if (r.buzz) document.querySelector('.device')?.classList.add('shaking'); })),
      h('div', { className: 'line' }, h('span', {}, 'Signal', h('small', {}, r.signal ? 'NorteCel, four bars' : 'None, airplane mode is on'))),
      h('div', { className: 'line' }, h('span', {}, 'Battery health', h('small', {}, `${r.health}%${(r.health ?? 0) < 80 ? ', worn out' : ''}`)))];
  }

  private photos(): Node[] {
    const f = this.on.state().soft;
    if (f.wiped) return [h('h3', {}, 'Photos'), h('p', {}, 'Empty.')];
    if (f.snooped) return [h('h3', {}, 'Photos'), h('p', {}, 'Four hundred pictures of the same cat. You feel a bit bad about it, and the phone keeps a log.')];
    return [h('h3', {}, 'Photos'), h('p', {}, 'These are private. You\'re here to fix the phone.'), this.ui.btn('Look anyway', () => { f.snooped = true; this.on.changed(3); this.draw(); }, { className: 'quietly' })];
  }
  private messages(): Node[] { return [h('h3', {}, 'Messages'), h('p', {}, this.on.state().soft.wiped ? 'Empty.' : 'Private. You leave them alone.')]; }

  private tweaks(): Node[] {
    const f = this.on.state().soft;
    return [h('h3', {}, 'Tweaks'), h('p', {}, 'Things the factory never let you change.'), ...THEMES.map((t, i) => h('button', { className: `line theme t${i}`, onclick: () => { f.theme = i; this.on.changed(0); this.draw(); } }, h('span', {}, t), h('i', { className: `dot${f.theme === i ? ' on' : ''}` })))];
  }
}

const CRACKS = (() => {
  let out = '', s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 13; i++) { let a = i * 0.483 + r() * 0.3, x = 66, y = 62; const pts = [`${x},${y}`]; for (let k = 0; k < 4; k++) { a += (r() - 0.5) * 0.7; const l = 9 + r() * 24; x += Math.cos(a) * l; y += Math.sin(a) * l; pts.push(`${x.toFixed(1)},${y.toFixed(1)}`); } out += `<polyline points="${pts.join(' ')}"/>`; }
  for (const q of [7, 13]) { const p: string[] = []; for (let i = 0; i <= 13; i++) p.push(`${(66 + Math.cos(i * 0.483) * q * (0.8 + r() * 0.4)).toFixed(1)},${(62 + Math.sin(i * 0.483) * q * (0.8 + r() * 0.4)).toFixed(1)}`); out += `<polyline points="${p.join(' ')}"/>`; }
  return `<svg viewBox="0 0 100 200" preserveAspectRatio="none">${out}</svg>`;
})();
