// Fieldnote, the workshop computer. A light screen in a dark room, so it reads as a monitor.
import { ALL, full, info, isGadget, noun, partName, sparesFor, type AnyModel } from '../repair/catalog.ts';
import { sizeName } from '../repair/gadget.ts';
import { GADGETS } from '../repair/gadgets.ts';
import { DEVICES } from '../repair/layout.ts';
import { debts, homeOf } from '../sim/neighbours.ts';
import * as L from '../sim/life.ts';
import { TRAITS } from '../sim/people.ts';
import { learnBlock, SKILLS, TREES, type SkillId } from '../sim/skills.ts';
import { PhoneLink, type LinkHooks } from './link.ts';
import { gadgetMap, h, screwMap, type UI } from './ui.ts';

export interface OSHooks {
  link: LinkHooks;
  now(): { day: number; minutes: number; text: string };
  /** Whether the phone on hand has been touched yet, so it can still be swapped for another. */
  untouched(): boolean;
  start(id: number): void; writeOff(): void;
  order(w: L.Want[], s: L.SupplierId): string | null; buy(id: L.GearId): string | null;
  borrow(): void; upgrade(): void; hire(id: number): string | null; dismiss(id: number): void; learn(id: SkillId): void;
}
type App = 'jobs' | 'link' | 'parts' | 'gear' | 'shop' | 'team' | 'skills' | 'money' | 'sheet';
const APPS: [App, string][] = [['jobs', 'Jobs'], ['link', 'Device link'], ['parts', 'Parts'], ['gear', 'Equipment'], ['shop', 'Workshop'], ['team', 'Team'], ['skills', 'Skills'], ['money', 'Accounts'], ['sheet', 'Service sheets']];
const clock = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.floor(m) % 60).padStart(2, '0')}`;

export class Desktop {
  private app: App = 'jobs';
  private cart = new Map<string, number>();
  private model: AnyModel = 'x1';
  private supplier: L.SupplierId = 'halden';
  private note = '';
  private ui: UI; private on: OSHooks; private life: () => L.Life;
  private link: PhoneLink;
  constructor(ui: UI, life: () => L.Life, on: OSHooks) { this.ui = ui; this.life = life; this.on = on; this.link = new PhoneLink(ui, on.link, () => this.draw()); }

  open() { this.link.reset(); this.note = ''; const j = this.life().job; if (j) this.model = j.model; this.draw(); }
  /** A friend changed something while you were looking. */
  refresh() { if (this.ui.open === 'os' && !this.link.busy) this.draw(); }
  private go(a: App) { this.link.reset(); this.app = a; this.note = ''; this.draw(); }
  private do(f: () => string | null | void, ok = '') { this.note = f() ?? ok; this.draw(); }

  private draw() {
    const keep = document.querySelector('.screen .app')?.scrollTop ?? 0, same = document.querySelector<HTMLElement>('.screen')?.dataset.app === this.app;
    const l = this.life(), t = this.on.now(), body = { jobs: () => this.jobs(l, t.day), link: () => this.link.body(l.job), parts: () => this.parts(l), gear: () => this.gear(l), shop: () => this.shop(l), team: () => this.team(l), skills: () => this.skills(l), money: () => this.money(l), sheet: () => this.sheet() }[this.app]();
    const app = h('div', { className: 'app' }, this.note ? h('p', { className: 'note' }, this.note) : null, ...body);
    this.ui.show('os', h('div', { className: 'screen', 'data-app': this.app },
      h('div', { className: 'top' }, h('b', {}, 'Fieldnote'), h('span', {}, `Day ${t.day}, ${t.text}`), h('span', { className: 'num' }, `Level ${L.level(l)}`), h('span', { className: 'num cashline' }, L.euro(l.money)), this.ui.btn('Close', () => this.ui.closeOverlay(), { className: 'off' })),
      h('div', { className: 'rail' }, ...APPS.map(([id, name]) => this.ui.btn(id === 'skills' && l.points ? `${name} (${l.points})` : name, () => this.go(id), { className: id === this.app ? 'sel' : '' }))), app));
    if (same) app.scrollTop = keep;
    const sel = document.querySelector<HTMLElement>('.rail .sel'), rail = sel?.parentElement;
    if (sel && rail) rail.scrollLeft = sel.offsetLeft - rail.offsetLeft - (rail.clientWidth - sel.offsetWidth) / 2;
  }

  private jobs(l: L.Life, day: number) {
    const when = (d: number) => d < day ? 'overdue' : d === day ? 'due today' : `due day ${d}`, cap = L.TIERS[l.tier].queue;
    const card = (j: L.Job, foot: Node, cls = '') => h('article', { className: cls }, h('header', {}, h('b', {}, `${full(j.model)}, ${j.who}`), h('span', {}, j.warranty ? `Warranty, ${when(j.due)}` : `${L.euro(j.pay)}, ${when(j.due)}`)), h('p', {}, j.text), foot);
    const used = l.queue.length + (l.job ? 1 : 0);
    return [h('h2', {}, 'Jobs'), h('p', { className: 'dim' }, `${used} of ${cap} places taken. ${l.ratings.length ? `Rated ${L.rating(l).toFixed(1)} from the last ${l.ratings.length}.` : 'No ratings yet.'}`),
      l.job ? card(l.job, this.ui.btn('Write the job off', () => this.ui.confirm(`Write off ${l.job!.who}'s ${noun(l.job!.model)}?`, `You pay ${L.euro(L.WRITE_OFF * info(l.job!.model).worth)} compensation and get a one-star rating.`, 'Write it off', () => { this.on.writeOff(); this.draw(); }, () => this.draw()), { className: 'plain' }), 'now')
        : h('p', {}, l.queue.length ? 'Nothing on your bench. Start one of these.' : 'Nothing on the bench. Customers come in between 8 and 18, so keep an ear out for the door.'),
      l.queue.length ? h('h3', {}, 'Waiting') : null,
      ...l.queue.map(j => card(j, this.ui.btn(l.job ? 'Start this one instead' : 'Start this one', () => this.do(() => this.on.start(j.id)), { className: 'go', disabled: !!l.job && !this.on.untouched() }))),
      ...l.staff.filter(t => t.job).map(t => card(t.job!, h('p', { className: 'dim' }, `${t.name} is on it.`)))].filter(Boolean) as Node[];
  }

  private pending(l: L.Life) {
    const t = this.on.now();
    return l.orders.map(o => h('p', { className: 'dim' }, `On its way: ${[...o.parts.map(p => `${p.n} x ${full(p.model)} ${partName(p.model, p.kind).toLowerCase()}`), ...o.gear.map(g => L.GEAR[g].name.toLowerCase())].join(', ')}. ${o.at >= L.abs(t.day + 1, 0) ? 'Tomorrow at' : 'Today around'} ${clock(o.at % 1440)}.`));
  }

  private parts(l: L.Life) {
    const s = L.SUPPLIERS[this.supplier], key = (m: AnyModel, k: string) => `${m}/${k}`;
    const wants: L.Want[] = [...this.cart].filter(([, n]) => n > 0).map(([k, n]) => { const [model, kind] = k.split('/') as [AnyModel, string]; return { model, kind, n }; }), total = L.orderCost(l, wants, this.supplier);
    const step = (k: string, n: number) => { this.cart.set(k, Math.max(0, Math.min(9, (this.cart.get(k) ?? 0) + n))); this.draw(); };
    const lv = L.level(l);
    return [h('h2', {}, 'Parts'),
      h('div', { className: 'tabs' }, ...(Object.keys(L.SUPPLIERS) as L.SupplierId[]).map(id => this.ui.btn(L.SUPPLIERS[id].name, () => { this.supplier = id; this.draw(); }, { className: id === this.supplier ? 'sel' : '' }))),
      h('p', { className: 'dim' }, s.about),
      this.choose(ALL.filter(m => info(m).level <= lv)),
      h('table', {}, ...sparesFor(this.model).map(k => h('tr', {}, h('td', {}, partName(this.model, k), h('small', {}, `${L.inStock(l, this.model, k)} in the cabinet`)), h('td', { className: 'num' }, L.euro(L.partPrice(l, { model: this.model, kind: k }, this.supplier))),
        h('td', {}, this.ui.btn('-', () => step(key(this.model, k), -1), { className: 'step', ariaLabel: 'One less' }), h('span', { className: 'num qty' }, String(this.cart.get(key(this.model, k)) ?? 0)), this.ui.btn('+', () => step(key(this.model, k), 1), { className: 'step', ariaLabel: 'One more' }))))),
      wants.length ? h('p', { className: 'dim' }, wants.map(w => `${w.n} x ${full(w.model)} ${partName(w.model, w.kind).toLowerCase()}`).join(', ')) : null,
      this.loan(l), h('div', { className: 'buy' }, h('b', {}, `Total ${L.euro(total)}`), this.ui.btn('Place order', () => this.do(() => { const e = this.on.order(wants, this.supplier); if (!e) this.cart.clear(); return e; }, 'Ordered. It will be left inside the workshop door.'), { className: 'go', disabled: !wants.length })), ...this.pending(l)].filter(Boolean) as Node[];
  }

  /** Pick a device: phones first, then the rest. */
  private choose(ids: AnyModel[]) {
    if (!ids.includes(this.model)) ids = [...ids, this.model];
    const row = (list: AnyModel[]) => h('div', { className: 'pick' }, ...list.map(m => this.ui.btn(full(m), () => { this.model = m; this.draw(); }, { className: m === this.model ? 'sel' : '', title: noun(m) })));
    return h('div', { className: 'chooser' }, h('h3', {}, 'Phones'), row(ids.filter(m => !isGadget(m))), h('h3', {}, 'Everything else'), row(ids.filter(isGadget)));
  }

  private gear(l: L.Life) {
    const lv = L.level(l);
    return [h('h2', {}, 'Equipment'), h('p', { className: 'dim' }, 'Delivered to the workshop in an hour and a half.'),
      ...(Object.keys(L.GEAR) as L.GearId[]).sort((a, b) => L.GEAR[a].level - L.GEAR[b].level).map(id => {
        const g = L.GEAR[id], own = l.gear.includes(id), way = l.orders.some(o => o.gear.includes(id)), low = lv < g.level;
        return h('article', { className: 'thing' }, h('div', {}, h('b', {}, g.name), h('p', {}, g.about)), h('span', { className: 'num' }, L.euro(g.price)),
          this.ui.btn(own ? 'Owned' : way ? 'On its way' : low ? `Level ${g.level}` : 'Buy', () => this.do(() => this.on.buy(id), `${g.name} ordered.`), { className: 'go', disabled: own || way || low }));
      }), ...this.pending(l)];
  }

  private shop(l: L.Life) {
    const bar = (name: string, v: number, about: string) => h('div', { className: 'rep' }, h('b', {}, name), h('div', { className: 'gauge' }, h('i', { style: `width:${Math.round(v)}%` })), h('span', { className: 'num' }, String(Math.round(v))), h('small', {}, about));
    const block = L.upgradeBlock(l);
    return [h('h2', {}, 'Workshop'), h('h3', {}, 'Reputation'),
      bar('Customers', l.rep.customer, 'More of them come in.'), bar('Repair quality', l.rep.quality, 'Repairs are worth more.'), bar('Business', l.rep.business, 'The landlord lets you expand.'),
      h('h3', {}, 'Premises'),
      ...L.TIERS.map((t, i) => h('article', { className: i === l.tier ? 'now' : '' }, h('header', {}, h('b', {}, t.name), h('span', {}, i <= l.tier ? i === l.tier ? 'You are here' : 'Outgrown' : `${L.euro(t.price)}, level ${t.level}`)), h('p', {}, t.about), h('p', { className: 'dim' }, `${t.queue} jobs at once, ${t.staff ? `${t.staff} technician${t.staff > 1 ? 's' : ''}` : 'no technicians'}, rent ${L.euro(t.rent)} a day.`),
        i === l.tier + 1 ? h('div', { className: 'inline' }, this.ui.btn('Upgrade the shop', () => { this.on.upgrade(); this.draw(); }, { className: 'go', disabled: !!block }), block ? h('span', { className: 'dim' }, block) : null) : null))];
  }

  private team(l: L.Life) {
    const max = L.TIERS[l.tier].staff, card = (t: L.Tech, act: Node) => h('article', { className: 'thing' }, h('div', {}, h('b', {}, t.name), h('p', {}, `${TRAITS[t.trait].name}. Skill ${Math.round(t.skill * 100)}${t.done ? `, ${t.done} repair${t.done > 1 ? 's' : ''} done` : ''}.${t.job ? ` Working on ${t.job.who}'s ${info(t.job.model).name}.` : ''}`)), h('span', { className: 'num' }, `${L.euro(t.wage)} a day`), act);
    if (!max) return [h('h2', {}, 'Team'), h('p', {}, 'There is no second bench in here. Upgrade to the two-room shop to hire a technician.')];
    return [h('h2', {}, 'Team'), h('p', { className: 'dim' }, `${l.staff.length} of ${max} benches filled. Technicians take work from the waiting list between 8:30 and 18:00, use parts from your cabinet, and buy in what is missing at a markup.`),
      ...l.staff.map(t => card(t, this.ui.btn('Let go', () => this.ui.confirm(`Let ${t.name} go?`, 'Whatever they are working on goes back on the waiting list.', `Let ${t.name} go`, () => { this.on.dismiss(t.id); this.draw(); }, () => this.draw()), { className: 'plain' }))),
      h('h3', {}, 'Looking for work today'), ...(l.applicants.length ? l.applicants.map(t => card(t, this.ui.btn('Hire', () => this.do(() => this.on.hire(t.id), `${t.name} starts right away.`), { className: 'go', disabled: l.staff.length >= max }))) : [h('p', {}, 'Nobody else today.')])];
  }

  private skills(l: L.Life) {
    const lv = L.level(l), next = lv < L.MAX_LEVEL ? L.xpFor(lv + 1) : 0;
    return [h('h2', {}, `Level ${lv}`), h('div', { className: 'gauge wide' }, h('i', { style: `width:${Math.round(L.levelProgress(l) * 100)}%` })), h('p', { className: 'dim' }, `${next ? `${l.xp} of ${next} XP. ` : ''}${l.points ? `${l.points} skill point${l.points > 1 ? 's' : ''} to spend.` : 'You get a skill point every level.'}`),
      next && L.unlocks(lv + 1).length ? h('p', { className: 'dim' }, `Level ${lv + 1} brings: ${L.unlocks(lv + 1).join(', ')}.`) : null,
      h('div', { className: 'trees' }, ...TREES.map(t => h('section', {}, h('h3', {}, t.name), ...t.skills.map(id => { const s = SKILLS[id], own = l.skills[id], b = learnBlock(l.skills, l.points, lv, id);
        return h('div', { className: `skill${own ? ' own' : ''}` }, h('b', {}, s.name, h('span', { className: 'num' }, ` ${own}/${s.max}`)), h('p', {}, s.about), this.ui.btn(b ?? 'Learn', () => this.do(() => this.on.learn(id)), { className: 'go', disabled: !!b })); }))))].filter(Boolean) as Node[];
  }

  private loan(l: L.Life) { return this.ui.loan(l, () => this.do(() => this.on.borrow(), 'The money is in your account.'), 'go'); }

  private money(l: L.Life) {
    return [h('h2', {}, 'Accounts'), h('p', { className: 'dim' }, `Every night: rent and power ${L.euro(L.rent(l))}${l.staff.length ? `, wages ${L.euro(L.wages(l))}` : ''}. ${l.repairs} repairs so far.`),
      l.loan ? h('p', {}, `You owe the bank ${L.euro(l.loan)}. 30% of each repair goes to it.`) : null, this.loan(l),
      ...debts(l).map(([who, k]) => h('p', { className: k.due < this.on.now().day ? 'no' : '' }, `You owe ${who} at number ${homeOf(who)} ${L.euro(k.owe)}. ${k.due < this.on.now().day ? `That was due on day ${k.due}.` : `Pay it back by day ${k.due}.`}`)),
      l.ledger.length ? h('table', {}, ...[...l.ledger].reverse().slice(0, 40).map(x => h('tr', {}, h('td', {}, x.text, h('small', {}, `Day ${x.day}`)), h('td', { className: 'num ' + (x.amount < 0 ? 'no' : 'ok') }, L.euro(x.amount))))) : h('p', {}, 'No money in or out yet.')].filter(Boolean) as Node[];
  }

  private sheet() {
    if (isGadget(this.model)) return this.gadgetSheet(this.model);
    const d = DEVICES[this.model], lens = (k: string) => d.slots.filter(o => o.part === k);
    return [h('h2', {}, 'Service sheets'), this.choose(ALL),
      h('div', { className: 'service' }, screwMap(d), h('div', {}, h('p', {}, d.about),
        h('table', {}, ...d.kinds.filter(k => k !== 'battery').map(k => h('tr', {}, h('td', {}, d.parts[k].name), h('td', { className: 'num' }, k === 'screen' ? 'Adhesive, from the front' : k === 'camera' || k === 'buzzer' ? 'Press fit' : lens(k).length ? `${lens(k).length} x ${lens(k)[0].len.toFixed(1)} mm` : d.sealed ? 'Adhesive' : `${d.clips.length} clips`)))),
        h('ul', {}, h('li', {}, 'Unplug the battery before any other connector. Plug it back in last.'),
          d.kinds.includes('plate') ? h('li', {}, 'A screw longer than the plate ones goes through the main board.') : h('li', {}, 'Connectors sit in the open, so go easy with metal tools.'),
          h('li', {}, d.sealed ? 'Warm the seam at each point to around 60 degrees and pry before it cools. Past 100 you cook the battery.' : `${d.clips.length} cover clips. Pry slowly.`),
          h('li', {}, d.glue ? 'The battery is glued. Unplug it, then work the spudger slowly under its lower edge. A bent cell is scrap.' : 'The battery is not glued. Unplug it and lift it out.'), h('li', {}, 'Below 80 percent battery health, replace the battery.'))))];
  }

  private gadgetSheet(id: Parameters<typeof gadgetMap>[0]) {
    const g = GADGETS[id], row = (k: string) => { const p = g.parts[k], hold = p.screws.length ? `${p.screws.length} x ${sizeName(p.len)}` : k === 'lid' ? `${g.clips.length} clips` : 'Lifts out'; return h('tr', {}, h('td', {}, p.name, h('small', {}, [p.over.length ? `Under the ${p.over.map(o => g.parts[o].name.toLowerCase()).join(', ')}` : '', p.plug ? 'Has a connector' : ''].filter(Boolean).join('. '))), h('td', { className: 'num' }, hold)); };
    return [h('h2', {}, 'Service sheets'), this.choose(ALL), h('div', { className: 'service' }, gadgetMap(id), h('div', {}, h('p', {}, g.about), h('table', {}, ...g.kinds.map(row)),
      h('ul', {}, ...g.tips.map(t => h('li', {}, t)), ...(g.joints.length ? [h('li', {}, 'Cracked joint: hold the iron on it until the solder flows, then let go. Too long and the pad lifts off.')] : []), h('li', {}, 'Not sure which part it is? Hold the multimeter on it.'))))];
  }
}
