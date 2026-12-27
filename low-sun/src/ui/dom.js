// Tiny DOM helpers and the hand-drawn icons.
import { ENDLESS } from '../progress/store.js';

export function h(tag, props, ...kids) {
  const [name, ...cls] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  if (name === 'button') el.type = 'button';
  for (const k in props || {}) {
    const v = props[k];
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k === 'class') el.className += ' ' + v;
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter(x => x != null && x !== false));
  return el;
}

const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${d}</svg>`;
const line = d => svg(`<path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2"/>`);
const solid = d => svg(`<path d="${d}" fill="currentColor" fill-rule="evenodd"/>`);
export const ICON = {
  back: line('M14 5 7 12l7 7'),
  next: line('M10 5l7 7-7 7'),
  pause: solid('M6 5h4v14H6zM14 5h4v14h-4z'),
  camera: solid('M3 7h4l2-3h6l2 3h4v13H3zM12 9a4.5 4.5 0 1 0 .01 0z'),
  lock: solid('M5 11h14v10H5zM7 11V8a5 5 0 0 1 10 0v3h-2.400V8a2.600 2.600 0 0 0-5.200 0v3z'),
  check: line('M4 13l5 5L20 6'),
};

// Side-on photos of the vehicles, in static/cars
export const carPic = (id, cls = '') =>
  h('img.carpic' + cls, { src: `cars/${id}.webp`, alt: '', width: 360, height: 160, decoding: 'sync' });
export const roadPic = (id, cls = '') =>
  h('img.roadpic' + cls, {
    src: `roads/${id}.webp`,
    alt: '',
    width: 1280,
    height: 720,
    decoding: 'sync',
    onerror: e => e.target.remove(),
  });
// Race number, ringed in the colour of the car
export const roundel = (n, paint) =>
  n == null || n < 0 ? h('i') : h('i.roundel', { style: `border-color:${paint}` }, n);

// LOW SUN. The O has gone down a bit.
export function wordmark() {
  return h('div.mark', {
    role: 'img',
    'aria-label': 'Low Sun',
    html: '<span aria-hidden="true">L<i></i>W<b> </b>SUN</span>',
  });
}

export const num = n => Math.round(n).toLocaleString('en');
export function time(s, dp = 2) {
  if (s == null || !isFinite(s)) return '--:--';
  const k = 10 ** dp,
    t = Math.round(Math.abs(s) * k);
  return `${Math.floor(t / (60 * k))}:${((t % (60 * k)) / k).toFixed(dp).padStart(dp ? dp + 3 : 2, '0')}`;
}
export const ord = n => n + (['th', 'st', 'nd', 'rd'][((n % 100) >> 3) ^ 1 && n % 10] || 'th');
export const MODES = {
  race: 'Race',
  timetrial: 'Time trial',
  elimination: 'Last one out',
  traffic: 'Traffic',
  free: 'Free drive',
  solo: 'On your own',
};
export const purse = n => (n >= ENDLESS ? 'Unlimited' : num(n));
export const coins = n => h('span.coins', null, purse(n), h('small', null, ' coins'));

// The blue strip across the top of the windscreen: back on the left, title in the middle, extras on the right.
export const strip = (ui, title, ...right) =>
  h(
    'header.strip',
    null,
    ui &&
      h('button.icon', { 'aria-label': 'Back', 'data-k': 'back', html: ICON.back, onclick: () => ui.back() }),
    typeof title === 'string' ? h('h1', null, title) : title,
    h('div.right', null, right),
  );
// Segmented choice. options: [value, label, locked?]
export const seg = (ui, key, label, options, value, pick) =>
  h(
    'div.seg',
    { role: 'group', 'aria-label': label },
    options.map(([v, text, off]) =>
      h(
        'button',
        {
          'data-k': `${key}:${v}`,
          'aria-pressed': String(v === value),
          disabled: !!off,
          onclick: () => {
            ui.app.sfx('move');
            pick(v);
          },
        },
        off || text,
      ),
    ),
  );
export function range(key, label, min, max, step, value, fmt, input) {
  const out = h('output', null, fmt(value));
  const el = h('input', { type: 'range', min, max, step, 'aria-label': label, 'data-k': key });
  el.value = value;
  el.addEventListener('input', () => {
    out.textContent = fmt(+el.value);
    input(+el.value);
  });
  return h('label.slider', null, h('span', null, label), el, out);
}
