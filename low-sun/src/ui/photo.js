import { h, range, ICON } from './dom.js';

export default ui => {
  const { app } = ui,
    p = app.photo.get();
  const slide = (k, label, min, max, step, fmt) =>
    range('ph:' + k, label, min, max, step, p[k], fmt, v => app.photo.set({ [k]: v }));
  const deg = v => Math.round(v) + '°';
  const toggle = hidden => () => {
    ui.pick.hidden = hidden;
    ui.render();
    if (hidden) ui.focus('show');
  };
  if (ui.pick.hidden)
    return h(
      'section.screen.photo',
      null,
      h('button.icon.show', {
        'data-k': 'show',
        'aria-label': 'Show controls',
        html: ICON.camera,
        onclick: toggle(false),
      }),
    );
  return h(
    'section.screen.photo',
    null,
    h(
      'aside.sheet',
      { 'data-scroll': 'photo' },
      h('h2', null, 'Photo'),
      slide('sunHeight', 'Sun height', 2, 60, 1, deg),
      slide('sunDir', 'Sun direction', 0, 360, 5, deg),
      slide('focus', 'Focus', 2, 120, 1, v => Math.round(v) + ' m'),
      slide('blur', 'Blur', 0, 1, 0.05, v => Math.round(v * 100) + '%'),
      range(
        'ph:zoom',
        'Zoom',
        15,
        90,
        1,
        105 - p.fov,
        v => (50 / (105 - v)).toFixed(1) + '×',
        v => app.photo.set({ fov: 105 - v }),
      ),
      slide('roll', 'Tilt', -30, 30, 1, deg),
      slide('exposure', 'Brightness', 0.5, 2, 0.05, v => v.toFixed(2)),
      h(
        'button.go',
        {
          'data-k': 'shot',
          onclick: () => {
            app.photo.save();
            ui.toast('Saved', 'good');
          },
        },
        'Save image',
      ),
      h(
        'div.pair',
        null,
        h('button.btn', { 'data-k': 'hide', onclick: toggle(true) }, 'Hide this'),
        h('button.btn', { 'data-k': 'exit', onclick: () => ui.back() }, 'Done'),
      ),
      h(
        'p.aside',
        null,
        ui.mobile
          ? 'Drag to look round, pinch to get closer'
          : 'Drag to look round, right-drag to move, scroll to get closer',
      ),
    ),
  );
};
