import { h, bar, coins, num, ICON } from './dom.js';
import { ACH_COINS } from '../progress/goals.js';

export default ui => {
  const { store } = ui, ach = store.achievements();
  ui.backdrop('none');
  const meter = (have, n) => h('i.meter', null, h('i', { style: `width:${Math.min(100, have / n * 100)}%` }));
  const now = new Date(), left = 24 - now.getHours();
  return h('section.screen.solid.goals', null, bar(ui, 'Goals', coins(store.data.coins)),
    h('div.body', { 'data-scroll': 'goals' },
      h('h3', null, 'Today', h('span', null, `New ones in ${left} h`)),
      h('div.dailies', null, store.daily().map((d, i) => h('article', { tabIndex: 0, 'data-first': i === 0, class: d.done ? 'done' : '' },
        h('strong', null, d.text), meter(d.done ? d.target : d.have, d.target),
        h('p', null, h('span', null, d.done ? 'Paid' : `${num(d.have)} / ${num(d.target)}`), h('span.pair', null, coins(d.coins), h('span', null, `${d.xp} XP`)))))),
      h('h3', null, 'Achievements', h('span', null, `${ach.filter(a => a.done).length} of ${ach.length}, ${ACH_COINS} coins each`)),
      h('ul.ach', null, ach.map(a => h('li', { tabIndex: 0, class: a.done ? 'done' : '' },
        h('i.mark', { html: a.done ? ICON.check : ICON.flag }),
        h('div', null, h('strong', null, a.name), h('span', null, a.text), meter(a.done ? a.n : a.have, a.n)),
        h('small', null, a.done ? 'Done' : `${num(a.have)} / ${num(a.n)}`))))));
};
