import { h, strip, seg, range } from './dom.js';
import { DEFAULT_KEYS, DEFAULT_PAD } from '../progress/store.js';

const EFFECTS = [
  ['ao', 'Contact shadows'],
  ['reflection', 'Reflections'],
  ['fog', 'Fog'],
  ['rays', 'Sun rays'],
  ['motionBlur', 'Motion blur'],
  ['bloom', 'Bloom'],
  ['clearcoat', 'Shiny paint'],
  ['normalMaps', 'Rough surfaces'],
  ['softShadows', 'Soft shadows'],
  ['antialias', 'Smooth edges'],
];
const ACTIONS = [
  ['gas', 'Accelerate'],
  ['brake', 'Brake and reverse'],
  ['left', 'Steer left'],
  ['right', 'Steer right'],
  ['drift', 'Drift'],
  ['nitro', 'Nitro'],
  ['camera', 'Camera'],
  ['reset', 'Put back on road'],
  ['pause', 'Pause'],
];
const PAD_NAMES = [
  'A',
  'B',
  'X',
  'Y',
  'LB',
  'RB',
  'LT',
  'RT',
  'Back',
  'Start',
  'L3',
  'R3',
  'D-pad up',
  'D-pad down',
  'D-pad left',
  'D-pad right',
  'Home',
];
const keyName = c =>
  ({
    Space: 'Space',
    ShiftLeft: 'Left shift',
    ShiftRight: 'Right shift',
    ControlLeft: 'Left ctrl',
    ControlRight: 'Right ctrl',
    Escape: 'Esc',
    ArrowUp: 'Up',
    ArrowDown: 'Down',
    ArrowLeft: 'Left',
    ArrowRight: 'Right',
  })[c] || c.replace(/^(Key|Digit)/, '').replace('Numpad', 'Num ');

export default ui => {
  const { app, store } = ui,
    s = store.settings,
    d = store.data,
    st = ui.pick,
    mode = ui.mobile ? 'mobile' : 'computer';
  if (!ui.inRace) ui.backdrop('none');
  const apply = (path, v) => {
    store.set(path, v);
    app.applySettings();
  };
  const set = (path, v) => {
    apply(path, v);
    ui.render();
  };
  const row = (label, control, note) =>
    h('div.row', null, h('span', null, label, note && h('small', null, note)), control);
  const onOff = (key, label, value, fn, note) =>
    row(
      label,
      seg(
        ui,
        key,
        label,
        [
          [false, 'Off'],
          [true, 'On'],
        ],
        !!value,
        fn,
      ),
      note,
    );
  const slider = (
    path,
    label,
    value,
    min = 0,
    max = 1,
    stepBy = 0.05,
    fmt = v => Math.round(v * 100) + '%',
  ) => range(path, label, min, max, stepBy, value, fmt, v => apply(path, v));
  const action = (key, text, fn, cls = '') => h('button.btn' + cls, { 'data-k': key, onclick: fn }, text);

  const tabs = {
    general: [
      'General',
      () => [
        row(
          'Playing on',
          seg(
            ui,
            'mode',
            'Playing on',
            [
              ['computer', 'Computer'],
              ['mobile', 'Phone'],
            ],
            mode,
            m => {
              app.sfx('ok');
              ui.chooseMode(m, true);
            },
          ),
        ),
        row(
          'Speed in',
          seg(
            ui,
            'units',
            'Units',
            [
              ['km/h', 'km/h'],
              ['mph', 'mph'],
            ],
            s.units,
            v => set('units', v),
          ),
        ),
        !ui.mobile &&
          row(
            'Screen',
            action('full', 'Full screen', () => app.fullscreen()),
          ),
        h(
          'p.note',
          null,
          'Car models: the Zénite is based on ',
          h(
            'a',
            {
              href: 'https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept',
              target: '_blank',
              rel: 'noopener',
            },
            'Car Concept',
          ),
          ' by Eric Chadwick, DGG (',
          h(
            'a',
            { href: 'https://creativecommons.org/licenses/by/4.0/', target: '_blank', rel: 'noopener' },
            'CC BY 4.0',
          ),
          ', changed). Five more started as free models from mint.gg.',
        ),
      ],
    ],
    graphics: [
      'Graphics',
      () => {
        const g = s.gfx[mode];
        return [
          row(
            'Level',
            seg(
              ui,
              'level',
              'Graphics level',
              [
                ['auto', 'Auto'],
                ['low', 'Low'],
                ['medium', 'Medium'],
                ['high', 'High'],
                ['ultra', 'Ultra'],
              ],
              g.auto ? 'auto' : g.level,
              v => {
                if (v !== 'auto') store.set(`gfx.${mode}.level`, v);
                set(`gfx.${mode}.auto`, v === 'auto');
              },
            ),
            `Now on ${app.gfxLevel()}, ${Math.round(app.fps())} fps`,
          ),
          ui.mobile &&
            onOff(
              'battery',
              'Battery saver',
              s.battery,
              v => set('battery', v),
              '30 fps, easier on the phone',
            ),
          slider('motionBlur', 'Motion blur strength', s.motionBlur),
          slider('shake', 'Camera shake', s.shake),
          h('h3', null, 'One by one', h('span', null, 'Auto goes with the level above')),
          h(
            'div.effects',
            null,
            EFFECTS.map(([id, name]) =>
              row(
                name,
                seg(
                  ui,
                  'fx-' + id,
                  name,
                  [
                    ['level', 'Auto'],
                    [true, 'On'],
                    [false, 'Off'],
                  ],
                  g.effects[id] ?? 'level',
                  v => set(`gfx.${mode}.effects.${id}`, v === 'level' ? undefined : v),
                ),
              ),
            ),
          ),
        ];
      },
    ],
    sound: [
      'Sound',
      () =>
        [
          ['master', 'Everything'],
          ['engine', 'Engine'],
          ['sfx', 'Effects'],
          ['music', 'Music'],
        ].map(([k, n]) => slider('vol.' + k, n, s.vol[k])),
    ],
    controls: ['Controls', () => (ui.mobile ? touch() : keys())],
    save: ['Save', save],
  };

  function touch() {
    const t = s.touch;
    return [
      row(
        'Steering',
        seg(
          ui,
          'steer',
          'Steering',
          [
            ['buttons', 'Buttons'],
            ['wheel', 'Wheel'],
            ['tilt', 'Tilt'],
          ],
          t.steer,
          v => {
            st.note = null;
            if (v !== 'tilt') return set('touch.steer', v);
            app.requestTilt().then(ok => {
              st.note = ok ? null : 'The phone said no to tilt, so you still have the buttons.';
              if (!ok) app.sfx('deny');
              set('touch.steer', ok ? 'tilt' : 'buttons');
            });
          },
        ),
      ),
      st.note && h('p.note', { role: 'status' }, st.note),
      t.steer === 'tilt' &&
        row(
          'Straight ahead',
          action('cal', st.cal ? 'Got it' : 'This is straight', () => {
            app.calibrateTilt();
            app.sfx('ok');
            st.cal = true;
            ui.render();
          }),
          'Hold it how you like, then tap',
        ),
      t.steer === 'tilt' && slider('touch.tiltSens', 'Tilt sensitivity', t.tiltSens, 0.4, 2, 0.1),
      onOff('autogas', 'Gas by itself', t.autoGas, v => set('touch.autoGas', v)),
      onOff('assist', 'Help with steering', t.assist, v => set('touch.assist', v)),
      slider('touch.size', 'Button size', t.size, 0.7, 1.4, 0.05),
      slider('touch.opacity', 'How solid the buttons are', t.opacity, 0.2, 1, 0.05),
      row(
        'Where the buttons are',
        action('move', 'Move them', () => {
          app.sfx('ok');
          app.editTouch();
        }),
      ),
      onOff('haptics', 'Vibration', t.haptics, v => set('touch.haptics', v)),
    ];
  }

  function keys() {
    const stop = () => {
      st.wait = null;
      app.input.cancelCapture();
      ui.render();
    };
    const listen = (kind, act, i) => {
      app.sfx('ok');
      st.wait = `${kind}:${act}:${i}`;
      ui.render();
      (kind === 'key' ? app.input.capture : app.input.capturePad).call(app.input, code => {
        st.wait = null;
        if (kind === 'key') {
          if (code === 'Escape' && act !== 'pause') return ui.render();
          const all = structuredClone(s.keys);
          for (const a in all) all[a] = all[a].filter(c => c !== code);
          const list = structuredClone(s.keys)[act];
          list[i] = code;
          all[act] = [...new Set(list.filter(Boolean))];
          set('keys', all);
        } else {
          const all = { ...s.pad };
          for (const a in all) if (all[a] === code) all[a] = all[act]; // swap, so nothing is left unbound
          all[act] = code;
          set('pad', all);
        }
      });
    };
    const bind = (kind, act, i, text, label) => {
      const id = `${kind}:${act}:${i}`,
        waiting = st.wait === id;
      return h(
        'button.bind',
        {
          'data-k': id,
          class: waiting ? 'waiting' : '',
          'aria-label': `${label}, ${text}. Change`,
          onclick: () => (waiting ? stop() : listen(kind, act, i)),
        },
        waiting ? (kind === 'key' ? 'Press a key' : 'Press a button') : text,
      );
    };
    return [
      h(
        'p.note',
        null,
        st.wait
          ? 'Waiting for a press. Click the box again to stop.'
          : 'Click a box, then press the new key or button. Menus are always arrows, Enter and Esc.',
      ),
      h(
        'div.binds',
        null,
        h(
          'div.bind-row.head',
          null,
          h('span', null, ''),
          h('span', null, 'Key'),
          h('span', null, 'Second key'),
          h('span', null, 'Gamepad'),
        ),
        ACTIONS.map(([act, name]) =>
          h(
            'div.bind-row',
            null,
            h('span', null, name),
            [0, 1].map(i =>
              bind(
                'key',
                act,
                i,
                s.keys[act]?.[i] ? keyName(s.keys[act][i]) : 'Not set',
                `${name}, key ${i + 1}`,
              ),
            ),
            act in DEFAULT_PAD
              ? bind('pad', act, 0, PAD_NAMES[s.pad[act]] || `Button ${s.pad[act]}`, `${name}, gamepad`)
              : h('em', null, 'Left stick'),
          ),
        ),
      ),
      row(
        'Made a mess of it?',
        action('defaults', 'Put the keys back', () => {
          app.sfx('ok');
          store.set('keys', structuredClone(DEFAULT_KEYS));
          set('pad', { ...DEFAULT_PAD });
        }),
      ),
    ];
  }

  function save() {
    const code = h('textarea', {
      readOnly: true,
      rows: 3,
      'aria-label': 'Your save code',
      'data-k': 'code',
      value: st.code || '',
    });
    const inBox = h('textarea', {
      rows: 3,
      'aria-label': 'Paste a save code',
      placeholder: 'Paste a code that starts with LS1.',
      'data-k': 'import',
      value: st.in || '',
      oninput: e => (st.in = e.target.value),
    });
    return [
      h('h3', null, 'Move to another device', h('span', null, 'Make a code here, paste it there')),
      !!st.code && code,
      h(
        'div.pair',
        null,
        action('export', st.code ? 'Make it again' : 'Make a code', () => {
          st.code = store.exportCode();
          app.sfx('ok');
          ui.render();
        }),
        !!st.code &&
          action('copy', st.copied ? 'Copied' : 'Copy it', async () => {
            try {
              await navigator.clipboard.writeText(st.code);
            } catch {
              const t = ui.root.querySelector('[data-k=code]');
              t.select();
              document.execCommand('copy');
            }
            st.copied = true;
            app.sfx('ok');
            ui.render();
          }),
      ),
      h('h3', null, 'Got a code?', h('span', null, 'It replaces what is on this device')),
      inBox,
      h(
        'div.pair',
        null,
        action('load', 'Load it', () => {
          const err = store.importCode(st.in || '');
          st.msg = err || 'Loaded. Welcome back.';
          app.sfx(err ? 'deny' : 'unlock');
          if (!err) {
            st.in = '';
            app.applySettings();
          }
          ui.render();
        }),
      ),
      st.msg && h('p.note', { role: 'status' }, st.msg),
      h('h3', null, 'Start from zero', h('span', null, 'Coins, cars, missions, best times, all of it')),
      h(
        'div.pair',
        null,
        st.sure
          ? [
              action(
                'yes',
                'Yes, delete it',
                () => {
                  store.reset();
                  st.sure = false;
                  st.code = null;
                  st.msg = 'Gone. Back to the Pico.';
                  app.sfx('back');
                  app.applySettings();
                  ui.render();
                },
                '.danger',
              ),
              action('no', 'No, keep it', () => {
                st.sure = false;
                ui.render();
              }),
            ]
          : action(
              'reset',
              'Delete my progress',
              () => {
                st.sure = true;
                ui.render();
                ui.focus('no');
              },
              '.danger',
            ),
      ),
    ];
  }

  st.tab2 ??= 'general';
  return h(
    'section.screen.page.settings',
    null,
    strip(ui, 'Settings'),
    h(
      'div.chapters',
      { role: 'group', 'aria-label': 'Settings' },
      Object.entries(tabs).map(([id, [name]]) =>
        h(
          'button',
          {
            'data-k': 'set:' + id,
            'data-first': id === st.tab2,
            'aria-pressed': String(id === st.tab2),
            onclick: () => {
              app.sfx('move');
              st.tab2 = id;
              st.sure = false;
              if (st.wait) app.input.cancelCapture();
              st.wait = null;
              ui.render();
            },
          },
          h('b', null, name),
        ),
      ),
    ),
    h('div.scroll', { 'data-scroll': 'set-' + st.tab2 }, h('div.body', null, tabs[st.tab2][1]())),
  );
};
