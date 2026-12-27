import { h, coins, wordmark, MODES } from './dom.js';
import { vehicle } from '../vehicles/stats.js';
import { mapInfo } from '../maps/meta.js';
import { MISSIONS } from '../progress/missions.js';

export default ui => {
  const { app, store } = ui, d = store.data, info = store.levelInfo(), v = vehicle(d.vehicle), next = store.nextMission();
  const item = (screen, name, sub, first) => h('button.nav-item', { 'data-k': screen, 'data-first': first, onclick: () => { app.sfx('ok'); ui.show(screen); } }, h('strong', null, name), h('span', null, sub));
  const dailies = store.daily(), done = dailies.filter(x => x.done).length;
  ui.backdrop('showroom', { vehicle: d.vehicle, look: store.look(d.vehicle), offsetX: ui.mobile ? 0.45 : 0.3 });
  return h('section.screen.home', null,
    h('div.rail', null, wordmark(),
      h('nav', null,
        item('maps', 'Race', 'Six roads, five ways to drive them', true),
        item('career', 'Career', next ? `Next: ${next.name}, ${mapInfo(next.map).name}` : 'All 30 missions done'),
        item('garage', 'Garage', `${v.name}, ${v.cls.toLowerCase()}`),
        item('goals', 'Goals', `${done} of 3 done today`),
        item('settings', 'Settings', ui.mobile ? 'Controls, graphics, sound' : 'Keys, graphics, sound'))),
    h('div.driver', null,
      h('b', null, info.level),
      h('div', null, h('span', null, 'Driver level'), h('i.meter', null, h('i', { style: `width:${info.xp / info.need * 100}%` })), h('small', null, `${info.xp} / ${info.need} XP`)),
      coins(d.coins)),
    !ui.mobile && h('p.keys', null, app.input.pad ? 'Stick to move, A to choose, B to go back' : 'Arrows to move, Enter to choose, Esc to go back'));
};
