import { h, ICON, wordmark } from './dom.js';

export default ui => {
  const { app } = ui;
  const card = (id, name, lines) => h('button.pick', { 'data-k': 'mode:' + id, 'data-first': id === app.detected, class: id === app.detected ? 'detected' : '', onclick: () => ui.chooseMode(id) },
    h('i', { html: ICON[id] }), h('strong', null, name), h('span', null, lines), id === app.detected && h('em', null, 'This looks like your device'));
  return h('section.screen.solid.first', null, wordmark(),
    h('h2', null, 'How are you playing?'),
    h('div.picks', null,
      card('computer', 'Computer', 'Keyboard or gamepad'),
      card('mobile', 'Mobile', 'Touch or tilt, phone held sideways')),
    h('p', null, 'You can change this any time in Settings.'));
};
