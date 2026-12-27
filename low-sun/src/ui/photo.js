import { h, range, ICON } from './dom.js';

export default ui => {
  const { app } = ui, p = app.photo.get();
  const set = (k, v) => app.photo.set({ [k]: v });
  const sl = (k, label, min, max, step, fmt) => range('ph:' + k, label, min, max, step, p[k], fmt, v => set(k, v));
  const deg = v => Math.round(v) + '°';
  const el = h('section.screen.photo.through', { class: ui.pick.hidden ? 'bare' : '' },
    h('aside', { 'data-scroll': 'photo' },
      h('h2', null, 'Photo mode'),
      sl('sunHeight', 'Sun height', 2, 60, 1, deg),
      sl('sunDir', 'Sun direction', 0, 360, 5, deg),
      sl('focus', 'Focus', 2, 120, 1, v => Math.round(v) + ' m'),
      sl('blur', 'Blur', 0, 1, 0.05, v => Math.round(v * 100) + '%'),
      range('ph:zoom', 'Zoom', 15, 90, 1, 105 - p.fov, v => (50 / (105 - v)).toFixed(1) + '×', v => set('fov', 105 - v)),
      sl('roll', 'Roll', -30, 30, 1, deg),
      sl('exposure', 'Exposure', 0.5, 2, 0.05, v => v.toFixed(2)),
      h('div.actions', null,
        h('button.btn.primary', { 'data-k': 'shot', onclick: () => { app.sfx('ok'); app.photo.save(); ui.toast('Image saved', 'good'); } }, 'Save image'),
        h('button.btn', { 'data-k': 'hide', onclick: () => { ui.pick.hidden = true; ui.render(); ui.focus('show'); } }, 'Hide controls'),
        h('button.btn', { 'data-k': 'exit', onclick: () => ui.back() }, 'Exit'))),
    ui.pick.hidden && h('button.icon.show', { 'data-k': 'show', 'aria-label': 'Show controls', html: ICON.camera, onclick: () => { ui.pick.hidden = false; ui.render(); } }));
  return el;
};
