import { h, strip, num, coins } from './dom.js';
import { ACH_COINS } from '../progress/goals.js';

export default ui => {
  const { store } = ui,
    ach = store.achievements(),
    hours = 24 - new Date().getHours();
  ui.backdrop('none');
  const meter = (have, n) =>
    h('i.meter', null, h('i', { style: `width:${Math.min(100, (have / n) * 100)}%` }));
  return h(
    'section.screen.page.goals',
    null,
    strip(ui, 'Today', coins(store.data.coins)),
    h(
      'div.scroll',
      { 'data-scroll': 'goals' },
      h(
        'div.today',
        null,
        store
          .daily()
          .map((d, i) =>
            h(
              'article',
              { tabIndex: 0, 'data-first': i === 0, class: d.done ? 'done' : '' },
              h('h2', null, d.text),
              meter(d.done ? d.target : d.have, d.target),
              h(
                'p',
                null,
                d.done ? 'Done, paid' : `${num(d.have)} so far`,
                h('b', null, `${num(d.coins)} coins`),
              ),
            ),
          ),
      ),
      h('p.aside', null, `Three new ones in ${hours} ${hours === 1 ? 'hour' : 'hours'}.`),
      h(
        'h3',
        null,
        `For good: ${ach.filter(a => a.done).length} of ${ach.length}`,
        h('span', null, `${ACH_COINS} coins each`),
      ),
      h(
        'ul.ach',
        null,
        ach.map(a =>
          h(
            'li',
            { tabIndex: 0, class: a.done ? 'done' : '' },
            h('b', null, a.name),
            h('span', null, a.text),
            h('em', null, a.done ? 'done' : a.n > 1 && a.have ? `${num(a.have)} of ${num(a.n)}` : ''),
          ),
        ),
      ),
    ),
  );
};
