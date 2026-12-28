import { h, strip, coins, seg, time, roadPic, carPic } from './dom.js';
import { routeSvg } from './route.js';
import { MAP_INFO } from '../maps/meta.js';
import { vehicle } from '../vehicles/stats.js';

const RACE = [
  ['race', 'Race', 'Seven others, first to the line'],
  ['timetrial', 'Time trial', 'Just you and your ghost'],
  ['elimination', 'Last one out', 'Every 20 seconds the last car goes'],
  ['traffic', 'Traffic', "90 seconds. Pass close, don't hit"],
  ['free', 'Free drive', 'No clock, nobody watching'],
];

export default ui => {
  const { app, store } = ui,
    st = ui.pick,
    d = store.data;
  if (!store.unlocked('map', st.map)) st.map = 'coast';
  ui.backdrop('none');
  const m = MAP_INFO.find(x => x.id === st.map),
    v = vehicle(d.vehicle),
    laps = st.mode === 'race',
    rivals = st.mode === 'race' || st.mode === 'elimination',
    best = store.best(m.id, 'lap');
  const set = k => x => {
    st[k] = x;
    ui.render();
  };
  const choose = x => {
    if (!store.unlocked('map', x.id)) {
      app.sfx('ok');
      ui.show('levels');
      return ui.toast(`${x.name} opens at level ${store.unlockLevel('map', x.id)}`);
    }
    if (x.id === st.map) return;
    app.sfx('move');
    set('map')(x.id);
  };

  const film = h(
    'div.film',
    { 'data-scroll': 'film' },
    MAP_INFO.map(x => {
      const open = store.unlocked('map', x.id);
      return h(
        'button',
        {
          'data-k': 'map:' + x.id,
          'data-first': x.id === st.map,
          'aria-pressed': String(x.id === st.map),
          'aria-disabled': String(!open),
          onclick: () => choose(x),
        },
        roadPic(x.id),
        h('span', null, open ? x.name : `Level ${store.unlockLevel('map', x.id)}`),
      );
    }),
  );

  // On a phone you can also flick the big photo left and right
  const flick = h('div.flick');
  let x0 = null;
  flick.addEventListener('pointerdown', e => (x0 = e.clientX));
  flick.addEventListener('pointerup', e => {
    const dx = e.clientX - (x0 ?? e.clientX);
    if (Math.abs(dx) < 40) return;
    const open = MAP_INFO.filter(x => store.unlocked('map', x.id)),
      i = open.findIndex(x => x.id === st.map);
    choose(open[(i + (dx < 0 ? 1 : -1) + open.length) % open.length]);
  });

  return h(
    'section.screen.maps',
    null,
    roadPic(m.id, '.full'),
    flick,
    strip(ui, 'Pick a road', coins(d.coins)),
    h(
      'div.place',
      null,
      h(
        'div.name',
        null,
        h('h2', null, m.name),
        !ui.mobile && h('p', null, `${m.kind}, ${app.route(m.id).km.toFixed(1)} km. ${m.note}`),
      ),
      film,
    ),
    h(
      'aside.sheet',
      { 'data-scroll': 'race' },
      h(
        'div.about',
        null,
        h('div', { html: routeSvg(app.route(m.id)) }),
        h(
          'p',
          null,
          ui.mobile ? m.note : [h('b', null, 'Shortcut'), m.cut],
          best != null && [h('b', null, 'Your best lap'), time(best)],
        ),
      ),
      h(
        'div.kinds',
        { role: 'group', 'aria-label': 'Race type' },
        RACE.map(([id, name, note]) =>
          h(
            'button',
            {
              'data-k': 'race:' + id,
              'aria-pressed': String(id === st.mode),
              onclick: () => {
                app.sfx('move');
                set('mode')(id);
              },
            },
            h('b', null, name),
            h('span', null, note),
          ),
        ),
      ),
      laps &&
        h(
          'div.row',
          null,
          h('span', null, 'Laps'),
          seg(
            ui,
            'laps',
            'Laps',
            [1, 2, 3, 5].map(n => [n, n]),
            st.laps,
            set('laps'),
          ),
        ),
      rivals &&
        h(
          'div.row',
          null,
          h('span', null, 'The others are'),
          seg(
            ui,
            'diff',
            'Rivals',
            [
              [0, 'Slow'],
              [1, 'Decent'],
              [2, 'Fast'],
            ],
            st.diff,
            set('diff'),
          ),
        ),
      h(
        'button.yourcar',
        {
          'data-k': 'car',
          onclick: () => {
            app.sfx('ok');
            ui.show('garage');
          },
        },
        carPic(v.id),
        h('span', null, v.name),
        h('small', null, 'Change'),
      ),
      h(
        'button.go',
        {
          'data-k': 'start',
          onclick: () => {
            app.sfx('ok');
            app.startRace({
              mode: st.mode,
              map: m.id,
              vehicle: d.vehicle,
              laps: laps ? st.laps : 1,
              diff: rivals ? st.diff : 0,
            });
          },
        },
        'Drive',
      ),
    ),
  );
};
