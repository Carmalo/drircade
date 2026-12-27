import { h, strip, wordmark } from './dom.js';

export default ui => {
  const { app, store } = ui,
    d = store.data;
  ui.backdrop('showroom', { vehicle: d.vehicle, look: store.look(d.vehicle), view: 'home' });
  const pick = (id, name, note) =>
    h(
      'button',
      {
        'data-k': 'mode:' + id,
        'data-first': id === app.detected,
        class: id === app.detected ? 'here' : '',
        onclick: () => ui.chooseMode(id),
      },
      h('span', null, name),
      h('small', null, note),
    );
  return h(
    'section.screen.home.first',
    null,
    strip(null, wordmark()),
    h(
      'nav.wall',
      { 'aria-label': 'What are you playing on?' },
      h('p', null, 'What are you playing on?'),
      pick('computer', 'Computer', 'keys or gamepad'),
      pick('mobile', 'Phone', 'touch or tilt, held sideways'),
    ),
    h('p.band', null, h('span', null, 'You can switch later in Settings')),
  );
};
