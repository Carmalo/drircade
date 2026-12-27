import { h, bar, coins, num, seg, ICON, SIL } from './dom.js';
import { picker } from './picker.js';
import { VEHICLES, vehicle } from '../vehicles/stats.js';
import { PARTS, MAX, tuned } from '../progress/upgrades.js';
import { FINISHES, STRIPES, RIMS } from '../progress/unlocks.js';

// How much one upgrade step moves each 0-10 bar.
const GAIN = { top: { engine: 0.3 }, accel: { engine: 0.35, weight: 0.15 }, handling: { tyres: 0.3, weight: 0.2 }, braking: { brakes: 0.7 }, nitro: { nitro: 0.45 } };
const BARS = [['top', 'Top speed'], ['accel', 'Pull'], ['handling', 'Handling'], ['braking', 'Braking'], ['nitro', 'Nitro']];

export default ui => {
  const { app, store } = ui, d = store.data, st = ui.pick;
  st.view ??= d.vehicle; st.tab ??= 'ups'; st.paint ??= 'body';
  const id = st.view, v = vehicle(id), owned = store.owns(id), ups = store.upgrades(id), p = tuned(v, ups);
  const show = () => ui.backdrop('showroom', { vehicle: id, look: store.look(id), offsetX: ui.mobile ? -0.45 : -0.35, offsetY: ui.mobile ? 0.15 : 0.05 });
  show();
  const view = nid => { app.sfx('move'); st.view = nid; if (store.owns(nid)) store.selectVehicle(nid); ui.render(); };
  const step = n => view(VEHICLES[(VEHICLES.findIndex(x => x.id === id) + n + VEHICLES.length) % VEHICLES.length].id);
  const buy = (fn) => { if (fn()) { app.sfx('buy'); ui.render(); } else app.sfx('deny'); };

  const stats = h('div.stats', null, BARS.map(([k, label]) => {
    const base = k === 'braking' ? 5 : v.stats[k], up = Math.min(10, base + PARTS.reduce((t, x) => t + (GAIN[k][x.id] || 0) * (ups[x.id] || 0), 0));
    return h('div.stat', { 'aria-label': `${label} ${up.toFixed(1)} of 10` }, h('span', null, label), h('i', null, h('i.up', { style: `width:${up * 10}%` }), h('i.base', { style: `width:${base * 10}%` })));
  }), h('p', null, `${ui.speed(p.top)} top, ${num(p.mass)} kg`));

  const upgrades = () => h('div.parts', null, PARTS.map(part => {
    const n = ups[part.id] || 0, c = store.upgradeCost(id, part.id);
    return h('div.part', null, h('strong', null, part.name), h('span.pips', { 'aria-label': `Level ${n} of ${MAX}` }, Array.from({ length: MAX }, (_, i) => h('i', { class: i < n ? 'on' : '' }))),
      h('small', null, part.does),
      h('button.price', { 'data-k': 'up:' + part.id, disabled: !owned || c == null, 'aria-disabled': String(c != null && d.coins < c), 'aria-label': c == null ? `${part.name} maxed` : `Upgrade ${part.name} for ${c} coins`, onclick: () => buy(() => store.buyUpgrade(id, part.id)) }, c == null ? 'Max' : coins(c)));
  }));

  const look = store.look(id);
  const setLook = patch => { store.setLook(id, patch); show(); };
  const choose = patch => { setLook(patch); app.sfx('ok'); ui.render(); };
  const lockText = (type, x) => !store.unlocked(type, x) && `Level ${store.unlockLevel(type, x)}`;
  const chips = (key, label, type, list) => seg(ui, key, label, list.map(o => [o.id, o.name, o.id !== 'none' && lockText(type, o.id) && `${o.name}, level ${store.unlockLevel(type, o.id)}`]), look[key], x => choose({ [key]: x }));
  const paint = () => {
    const col = (key, label) => picker(key, label, look[key], c => setLook({ [key]: c }));
    const body = {
      body: () => [chips('finish', 'Finish', 'finish', FINISHES), col('color', 'Paint')],
      stripe: () => [chips('stripe', 'Stripe', 'stripe', STRIPES), look.stripe !== 'none' && col('stripeColor', 'Stripe colour')],
      rim: () => [chips('rim', 'Rims', 'rim', RIMS), col('rimColor', 'Rim colour')],
      neon: () => store.unlocked('neon', 'neon') ? [seg(ui, 'neon', 'Underglow', [[false, 'Off'], [true, 'On']], look.neon, x => choose({ neon: x })), look.neon && col('neonColor', 'Neon colour')] : [h('p.locknote', { html: ICON.lock }, `Underglow neon opens at level ${store.unlockLevel('neon', 'neon')}.`)],
    }[st.paint]();
    return [seg(ui, 'paint', 'Paint part', [['body', 'Body'], ['stripe', 'Stripe'], ['rim', 'Rims'], ['neon', 'Neon']], st.paint, x => { st.paint = x; ui.render(); }), body];
  };

  const buyBox = !owned && h('div.buybox', null,
    h('button.primary', { 'data-k': 'buy', 'aria-disabled': String(d.coins < v.price), onclick: () => buy(() => store.buyVehicle(id) && (store.selectVehicle(id), true)) }, 'Buy for ', coins(v.price)),
    h('p', null, `Or reach driver level ${v.level} and it is yours free.`, d.coins < v.price && ` You need ${num(v.price - d.coins)} more coins.`));

  const carousel = h('div.fleet.scroller', { 'data-scroll': 'fleet' }, VEHICLES.map(x => h('button', { 'data-k': 'car:' + x.id, 'data-first': x.id === id, 'aria-pressed': String(x.id === id), 'aria-label': x.name + (store.owns(x.id) ? '' : ', not owned'), onclick: () => view(x.id) },
    h('i', { html: SIL[x.id] }), h('span', null, x.name), !store.owns(x.id) && h('em', { html: ICON.lock }))));

  return h('section.screen.garage.through', null, bar(ui, 'Garage', coins(d.coins)),
    h('div.nameplate', null,
      h('button.icon', { 'data-k': 'prev', 'aria-label': 'Previous vehicle', html: ICON.back, onclick: () => step(-1) }),
      h('div', null, h('h3', null, v.name), h('span', null, v.cls), !ui.mobile && h('p', null, v.blurb)),
      h('button.icon', { 'data-k': 'next', 'aria-label': 'Next vehicle', html: ICON.next, onclick: () => step(1) })),
    h('aside', null,
      seg(ui, 'tab', 'Garage section', [['ups', 'Upgrades'], ['paint', 'Paint']], st.tab, x => { st.tab = x; ui.render(); }),
      h('div.sheet', { 'data-scroll': 'sheet' }, buyBox, st.tab === 'ups' ? [stats, upgrades()] : owned ? paint() : h('p.locknote', null, 'Buy this one to paint it.'))),
    carousel);
};
