import { h, strip, coins, num, seg, range, carPic, ICON } from './dom.js';
import { picker } from './picker.js';
import { VEHICLES, vehicle } from '../vehicles/stats.js';
import { PARTS, MAX, tuned } from '../progress/upgrades.js';
import { FINISHES, STRIPES, RIMS } from '../progress/unlocks.js';

// How far one upgrade moves each bar (they go 0-10)
const GAIN = {
  top: { engine: 0.3 },
  accel: { engine: 0.35, weight: 0.15 },
  handling: { tyres: 0.3, weight: 0.2 },
  braking: { brakes: 0.7 },
  nitro: { nitro: 0.45 },
};
const BARS = [
  ['top', 'Top speed'],
  ['accel', 'Pull'],
  ['handling', 'Corners'],
  ['braking', 'Brakes'],
  ['nitro', 'Nitro'],
];

export default ui => {
  const { app, store } = ui,
    d = store.data,
    st = ui.pick;
  st.view ??= d.vehicle;
  st.tab ??= 'ups';
  st.paint ??= 'body';
  const id = st.view,
    v = vehicle(id),
    owned = store.owns(id),
    ups = store.upgrades(id),
    p = tuned(v, ups);
  const show = () =>
    ui.backdrop('showroom', {
      vehicle: id,
      look: store.look(id),
      view: 'garage',
      offsetX: ui.mobile ? -0.44 : -0.32,
      offsetY: ui.mobile ? 0.12 : 0.08,
    });
  show();
  const view = nid => {
    app.sfx('move');
    st.view = nid;
    if (store.owns(nid)) store.selectVehicle(nid);
    ui.render();
  };
  const step = n =>
    view(VEHICLES[(VEHICLES.findIndex(x => x.id === id) + n + VEHICLES.length) % VEHICLES.length].id);
  const buy = fn => {
    if (fn()) {
      app.sfx('buy');
      ui.render();
    } else app.sfx('deny');
  };

  const stats = h(
    'div.stats',
    null,
    BARS.map(([k, label]) => {
      const base = k === 'braking' ? 5 : v.stats[k],
        up = Math.min(10, base + PARTS.reduce((t, x) => t + (GAIN[k][x.id] || 0) * (ups[x.id] || 0), 0));
      return h(
        'div.stat',
        { 'aria-label': `${label}, ${up.toFixed(1)} out of 10` },
        h('span', null, label),
        h(
          'i',
          null,
          h('i.up', { style: `width:${up * 10}%` }),
          h('i.base', { style: `width:${base * 10}%` }),
        ),
      );
    }),
    h('p', null, `${ui.speed(p.top)} flat out, ${num(p.mass)} kg`),
  );

  const upgrades = () =>
    h(
      'div.parts',
      null,
      PARTS.map(part => {
        const n = ups[part.id] || 0,
          c = store.upgradeCost(id, part.id);
        return h(
          'div.part',
          null,
          h('strong', null, part.name),
          h(
            'span.pips',
            { 'aria-label': `Level ${n} of ${MAX}` },
            Array.from({ length: MAX }, (_, i) => h('i', { class: i < n ? 'on' : '' })),
          ),
          h('small', null, part.does),
          h(
            'button.price',
            {
              'data-k': 'up:' + part.id,
              disabled: !owned || c == null,
              'aria-disabled': String(c != null && d.coins < c),
              'aria-label':
                c == null ? `${part.name}, fully upgraded` : `Upgrade ${part.name} for ${c} coins`,
              onclick: () => buy(() => store.buyUpgrade(id, part.id)),
            },
            c == null ? 'Full' : num(c),
          ),
        );
      }),
    );

  const look = store.look(id);
  const setLook = patch => {
    store.setLook(id, patch);
    show();
  };
  const choose = patch => {
    setLook(patch);
    app.sfx('ok');
    ui.render();
  };
  const lockText = (type, x) => !store.unlocked(type, x) && `Level ${store.unlockLevel(type, x)}`;
  const chips = (key, label, type, list) =>
    seg(
      ui,
      key,
      label,
      list.map(o => [
        o.id,
        o.name,
        o.id !== 'none' && lockText(type, o.id) && `${o.name}, level ${store.unlockLevel(type, o.id)}`,
      ]),
      look[key],
      x => choose({ [key]: x }),
    );
  const paint = () => {
    const col = (key, label) => picker(key, label, look[key], c => setLook({ [key]: c }));
    const number = () => {
      const on = look.number >= 0;
      return [
        seg(
          ui,
          'num',
          'Race number',
          [
            [false, 'No number'],
            [true, 'Number'],
          ],
          on,
          x => choose({ number: x ? 7 : -1 }),
        ),
        on && range('number', 'Number', 0, 99, 1, look.number, String, x => setLook({ number: x })),
      ];
    };
    const body = {
      body: () => [chips('finish', 'Finish', 'finish', FINISHES), col('color', 'Paint')],
      stripe: () => [
        chips('stripe', 'Stripe', 'stripe', STRIPES),
        look.stripe !== 'none' && col('stripeColor', 'Stripe colour'),
      ],
      rim: () => [chips('rim', 'Wheels', 'rim', RIMS), col('rimColor', 'Wheel colour')],
      number: id === 'bike' ? () => h('p.aside', null, 'No room for one on the bike.') : number,
      neon: () =>
        store.unlocked('neon', 'neon')
          ? [
              seg(
                ui,
                'neon',
                'Neon underneath',
                [
                  [false, 'Off'],
                  [true, 'On'],
                ],
                look.neon,
                x => choose({ neon: x }),
              ),
              look.neon && col('neonColor', 'Neon colour'),
            ]
          : h('p.aside', null, `You get these at level ${store.unlockLevel('neon', 'neon')}.`),
    }[st.paint]();
    return [
      seg(
        ui,
        'paint',
        'What to paint',
        [
          ['body', 'Body'],
          ['stripe', 'Stripes'],
          ['number', 'Number'],
          ['rim', 'Wheels'],
          ['neon', 'Neon'],
        ],
        st.paint,
        x => {
          st.paint = x;
          ui.render();
        },
      ),
      body,
    ];
  };

  const buyBox =
    !owned &&
    h(
      'div.buybox',
      null,
      h(
        'button.go',
        {
          'data-k': 'buy',
          'aria-disabled': String(d.coins < v.price),
          onclick: () => buy(() => store.buyVehicle(id) && (store.selectVehicle(id), true)),
        },
        `Buy it for ${num(v.price)}`,
      ),
      h(
        'p',
        null,
        d.coins < v.price && `You're ${num(v.price - d.coins)} short. `,
        `It's free once you reach level ${v.level}.`,
      ),
    );

  const row = h(
    'div.fleet',
    { 'data-scroll': 'fleet' },
    VEHICLES.map(x =>
      h(
        'button',
        {
          'data-k': 'car:' + x.id,
          'data-first': x.id === id,
          'aria-pressed': String(x.id === id),
          'aria-label': x.name + (store.owns(x.id) ? '' : ', not yours yet'),
          class: store.owns(x.id) ? '' : 'shop',
          onclick: () => view(x.id),
        },
        carPic(x.id),
        h('span', null, store.owns(x.id) ? x.name : num(x.price)),
      ),
    ),
  );

  return h(
    'section.screen.garage',
    null,
    strip(ui, 'Garage', coins(d.coins)),
    h('div.plate', null, h('h2', null, v.name), h('p', null, v.blurb)),
    h('button.icon.turn.prev', {
      'data-k': 'prev',
      'aria-label': 'Previous vehicle',
      html: ICON.back,
      onclick: () => step(-1),
    }),
    h('button.icon.turn.next', {
      'data-k': 'next',
      'aria-label': 'Next vehicle',
      html: ICON.next,
      onclick: () => step(1),
    }),
    h(
      'aside.sheet',
      null,
      seg(
        ui,
        'tab',
        'Garage section',
        [
          ['ups', 'Parts'],
          ['paint', 'Paint'],
        ],
        st.tab,
        x => {
          st.tab = x;
          ui.render();
        },
      ),
      h(
        'div.inner',
        { 'data-scroll': 'sheet' },
        buyBox,
        st.tab === 'ups'
          ? [stats, upgrades()]
          : owned
            ? paint()
            : h('p.aside', null, 'Buy it first, then paint it.'),
      ),
    ),
    row,
  );
};
