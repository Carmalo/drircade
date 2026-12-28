import { h, strip, purse, wordmark } from './dom.js';

// The menu is painted on the station wall. --wall-right and --band-* come from game/studio.js.
export default ui => {
  const { app, store } = ui,
    d = store.data,
    info = store.levelInfo(),
    left = store.daily().filter(x => !x.done).length,
    done = Object.keys(d.missions).length;
  ui.backdrop('showroom', { vehicle: d.vehicle, look: store.look(d.vehicle), view: 'home' });
  const item = (screen, name, note) =>
    h(
      'button',
      {
        'data-k': screen,
        'data-first': screen === 'maps',
        onclick: () => {
          app.sfx('ok');
          ui.show(screen);
        },
      },
      h('span', null, name),
      note && h('small', null, note),
    );
  return h(
    'section.screen.home',
    null,
    strip(null, wordmark()),
    h(
      'nav.wall',
      { 'aria-label': 'Menu' },
      item('maps', 'Race'),
      item('career', 'Career', done ? `${done} of 30` : ''),
      item('garage', 'Garage'),
      item('goals', 'Today', left ? `${left} to do` : 'all done'),
      item('settings', 'Settings'),
    ),
    h(
      'button.band',
      {
        'data-k': 'levels',
        'aria-label': `Level ${info.level}, ${purse(d.coins)} coins. See and buy levels`,
        onclick: () => {
          app.sfx('ok');
          ui.show('levels');
        },
      },
      h('b', null, `Level ${info.level}`),
      h(
        'i.meter',
        { title: `${info.xp} of ${info.need} XP` },
        h('i', { style: `width:${(info.xp / info.need) * 100}%` }),
      ),
      h('span', null, `${purse(d.coins)} coins`),
      store.levelPrice(info.level + 1) != null && h('u', null, 'Buy levels'),
    ),
  );
};
