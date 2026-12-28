import { h, strip, num, coins, purse } from './dom.js';
import { unlockText } from './results.js';
import { FINISHES, STRIPES, RIMS, UNLOCKS, TOP_LEVEL } from '../progress/unlocks.js';
import { mapInfo } from '../maps/meta.js';
import { vehicle } from '../vehicles/stats.js';

const nameOf = u => {
  if (u.type === 'map') return `${mapInfo(u.id).name} road`;
  if (u.type === 'vehicle') return vehicle(u.id).name;
  if (u.type === 'neon') return 'Neon underneath';
  const x = [...FINISHES, ...STRIPES, ...RIMS].find(x => x.id === u.id).name;
  return `${x} ${{ rim: 'wheels', stripe: 'stripes', finish: 'paint' }[u.type]}`;
};

// The levels still to come. The next one can be bought.
export default ui => {
  const { app, store } = ui,
    d = store.data,
    info = store.levelInfo(),
    next = info.level + 1;
  ui.backdrop('none');
  const buy = () => {
    const got = store.buyLevel();
    if (!got) {
      app.sfx('deny');
      return ui.toast(`You're ${num(store.levelPrice(next) - d.coins)} coins short`);
    }
    app.sfx('buy');
    app.sfx('unlock');
    ui.render();
    ui.toast([`Level ${store.data.level}`, ...got.map(unlockText)].join('. '));
  };
  const left = Array.from({ length: Math.max(0, TOP_LEVEL - info.level) }, (_, i) => next + i);
  return h(
    'section.screen.page.levels',
    null,
    strip(ui, `Level ${info.level}`, coins(d.coins)),
    h(
      'div.scroll',
      { 'data-scroll': 'levels' },
      h(
        'p.aside',
        null,
        left.length
          ? `${num(info.need - info.xp)} XP to level ${next}. Race for it, or pay and have it now.`
          : `That's everything. You have all ${TOP_LEVEL} levels.`,
      ),
      h(
        'ol',
        null,
        left.map(l => {
          const c = store.levelPrice(l),
            gives = UNLOCKS.filter(u => u.level === l && !(u.type === 'vehicle' && store.owns(u.id)));
          return h(
            'li',
            null,
            h('b', null, `Level ${l}`),
            h('span', null, gives.map(nameOf).join(', ') || 'Nothing new, you have it already'),
            l === next
              ? h(
                  'button.price',
                  {
                    'data-k': 'level',
                    'data-first': true,
                    'aria-disabled': String(d.coins < c),
                    'aria-label': `Buy level ${l} for ${c} coins`,
                    onclick: buy,
                  },
                  `Buy for ${purse(c)}`,
                )
              : h('em', null, num(c)),
          );
        }),
      ),
    ),
  );
};
