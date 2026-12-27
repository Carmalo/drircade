import { h, strip, MODES } from './dom.js';
import { mapInfo } from '../maps/meta.js';

export default ui => {
  const { app } = ui,
    c = ui.cfg;
  const item = (key, text, fn) =>
    h(
      'button',
      {
        'data-k': key,
        'data-first': key === 'resume',
        onclick: () => {
          app.sfx('ok');
          fn();
        },
      },
      text,
    );
  return h(
    'section.screen.pause',
    null,
    strip(null, 'Paused', c && h('span', null, `${MODES[c.mode]}, ${mapInfo(c.map).name}`)),
    h(
      'div.sheet.list',
      null,
      item('resume', 'Keep driving', () => ui.back()),
      item('restart', 'Restart', () => ui.leave(() => app.restart(), 'hud')),
      item('photo', 'Take a photo', () => {
        app.photo.enter();
        ui.show('photo');
      }),
      item('settings', 'Settings', () => ui.show('settings')),
      item('quit', 'Leave the race', () => ui.quit()),
    ),
  );
};
