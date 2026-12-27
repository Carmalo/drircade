import { h, bar, coins, seg, time, ICON } from './dom.js';
import { scene, routeSvg } from './art.js';
import { MAP_INFO } from '../maps/meta.js';
import { vehicle } from '../vehicles/stats.js';

const RACE_MODES = [['race', 'Race', 'Seven rivals, first to the line'], ['timetrial', 'Time trial', 'You, the clock and your ghost'], ['elimination', 'Elimination', 'Last place drops out on a timer'], ['traffic', 'Traffic run', 'Score near misses before time runs out'], ['free', 'Free drive', 'No clock, no rivals']];

export default ui => {
  const { app, store } = ui, st = ui.pick, d = store.data;
  if (!store.unlocked('map', st.map)) st.map = 'coast';
  const m = MAP_INFO.find(x => x.id === st.map), v = vehicle(d.vehicle);
  const laps = st.mode === 'race' || st.mode === 'timetrial', diff = st.mode === 'race' || st.mode === 'elimination';
  const best = store.best(st.map, 'lap');
  ui.backdrop('none');
  const card = x => {
    const open = store.unlocked('map', x.id);
    return h('button.map-card', { 'data-k': 'map:' + x.id, 'data-first': x.id === st.map, 'aria-pressed': String(x.id === st.map), 'aria-disabled': String(!open), style: `--accent:${x.accent}`,
      onclick: () => { if (!open) { app.sfx('deny'); return ui.toast(`${x.name} opens at level ${store.unlockLevel('map', x.id)}`, 'info'); } app.sfx('move'); st.map = x.id; ui.render(); } },
      h('div.art', { html: scene(x.id) + routeSvg(app.route(x.id)) }),
      h('div.label', null, h('strong', null, x.name), h('span', null, open ? `${x.kind}, ${app.route(x.id).km.toFixed(1)} km` : h('span.locked', { html: ICON.lock }, `Level ${store.unlockLevel('map', x.id)}`))));
  };
  const stepper = (key, label, value, set) => h('div.row', null, h('span', null, label), seg(ui, key, label, value, st[key], set));
  const start = h('button.primary.go', { 'data-k': 'start', onclick: () => { app.sfx('ok'); app.startRace({ mode: st.mode, map: st.map, vehicle: d.vehicle, laps: laps ? st.laps : 1, diff: diff ? st.diff : 0 }); } }, 'Start');
  const set = k => v => { st[k] = v; ui.render(); };
  // phones get one button per option that steps through its values
  const cycle = (key, list, label) => h('button', { 'data-k': key, onclick: () => { app.sfx('move'); set(key)(list[(list.indexOf(st[key]) + 1) % list.length]); } }, label);
  const lapsCtl = laps && stepper('laps', 'Laps', [1, 2, 3, 4, 5].map(n => [n, n]), set('laps'));
  const diffCtl = diff && stepper('diff', 'Rivals', [[0, 'Easy'], [1, 'Medium'], [2, 'Hard']], set('diff'));
  const car = h('button.car-btn', { 'data-k': 'car', onclick: () => { app.sfx('ok'); ui.show('garage'); } }, h('span', null, 'Driving'), h('strong', null, v.name), h('em', null, 'Change'));
  const facts = h('dl.facts', null, [['Light', m.time], ['Weather', m.weather], ['Road', m.surface], ['Watch for', m.hazard], ['Shortcut', m.shortcut]].map(([a, b]) => h('div', null, h('dt', null, a), h('dd', null, b))),
    best != null && h('div', null, h('dt', null, 'Your best lap'), h('dd', null, time(best))));
  const modes = h('div.modes.scroller', { role: 'group', 'aria-label': 'Race type', 'data-scroll': 'modes' }, RACE_MODES.map(([id, name, sub]) => h('button.mode', { 'data-k': 'race:' + id, 'aria-pressed': String(id === st.mode), onclick: () => { app.sfx('move'); set('mode')(id); } }, h('strong', null, name), !ui.mobile && h('span', null, sub))));
  const cards = h('div.map-grid', { class: ui.mobile ? 'scroller' : '', 'data-scroll': 'maps' }, MAP_INFO.map(card));
  return h('section.screen.solid.maps', null, bar(ui, 'Choose a road', coins(d.coins)),
    ui.mobile
      ? [cards, h('p.blurb', null, `${m.weather}. ${m.hazard}.${best != null ? ` Best lap ${time(best)}.` : ''}`), modes, h('div.launch', null, car, h('div.opts', null, laps && cycle('laps', [1, 2, 3, 4, 5], `${st.laps} ${st.laps > 1 ? 'laps' : 'lap'}`), diff && cycle('diff', [0, 1, 2], ['Easy rivals', 'Medium rivals', 'Hard rivals'][st.diff])), start)]
      : h('div.split', null, cards, h('aside', null, h('h3', null, m.name), facts, modes, lapsCtl, diffCtl, h('div.launch', null, car, start))));
};
