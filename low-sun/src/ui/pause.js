import { h, MODES } from './dom.js';
import { mapInfo } from '../maps/meta.js';

export default ui => {
  const { app } = ui, c = ui.cfg;
  const b = (key, text, fn, cls = '') => h('button.btn' + cls, { 'data-k': key, onclick: () => { app.sfx('ok'); fn(); } }, text);
  return h('section.screen.pause', null, h('div.sign', null,
    h('h2', null, 'Paused'), c && h('p', null, `${MODES[c.mode] || ''} at ${mapInfo(c.map)?.name || ''}`),
    b('resume', 'Resume', () => ui.back(), '.primary'),
    b('restart', 'Restart', () => ui.leave(() => app.restart(), 'hud')),
    b('photo', 'Photo mode', () => { app.photo.enter(); ui.show('photo'); }),
    b('settings', 'Settings', () => ui.show('settings')),
    b('quit', 'Quit to menu', () => ui.quit())));
};
