// Colour picker. The square is strength and brightness, the slider is hue.
import { h } from './dom.js';

const hex2 = n =>
  Math.round(n * 255)
    .toString(16)
    .padStart(2, '0');
const toHex = (hu, s, v) => {
  const f = n => {
    const k = (n + hu / 60) % 6;
    return v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
  };
  return '#' + hex2(f(5)) + hex2(f(3)) + hex2(f(1));
};
function toHsv(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255),
    v = Math.max(r, g, b),
    c = v - Math.min(r, g, b);
  const hu = !c ? 0 : v === r ? ((g - b) / c + 6) % 6 : v === g ? (b - r) / c + 2 : (r - g) / c + 4;
  return [hu * 60, v ? c / v : 0, v];
}
const SWATCHES = [
  '#c2402a',
  '#e0a11b',
  '#d9708c',
  '#2f6f73',
  '#1b4c9c',
  '#5c7244',
  '#f0efe8',
  '#9aa0a3',
  '#3b4048',
  '#17191b',
];

export function picker(key, label, value, change) {
  let [hu, s, v] = toHsv(value);
  const dot = h('i'),
    sv = h(
      'div.sv',
      {
        tabIndex: 0,
        role: 'slider',
        'data-k': key + ':sv',
        'aria-label': `${label}: strength and brightness. Press Enter, then use the arrow keys.`,
      },
      dot,
    );
  const hue = h('input.hue', {
    type: 'range',
    min: 0,
    max: 359,
    step: 3,
    'aria-label': `${label}: hue`,
    'data-k': key + ':hue',
  });
  const hex = h('input.hex', {
    type: 'text',
    maxLength: 7,
    spellcheck: false,
    'aria-label': `${label}: hex code`,
    'data-k': key + ':hex',
  });
  const paint = from => {
    const c = toHex(hu, s, v);
    sv.style.background = `linear-gradient(to top,#000,transparent),linear-gradient(to right,#fff,transparent),${toHex(hu, 1, 1)}`;
    dot.style.cssText = `left:${s * 100}%;top:${(1 - v) * 100}%;background:${c}`;
    sv.setAttribute('aria-valuetext', c);
    if (from !== hue) hue.value = Math.round(hu);
    if (from !== hex) hex.value = c;
    return c;
  };
  const emit = from => change(paint(from));
  const at = e => {
    const r = sv.getBoundingClientRect();
    s = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    v = 1 - Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    emit();
  };
  sv.addEventListener('pointerdown', e => {
    sv.setPointerCapture(e.pointerId);
    at(e);
  });
  sv.addEventListener('pointermove', e => {
    if (sv.hasPointerCapture(e.pointerId)) at(e);
  });
  sv.nudge = dir => {
    const c = x => Math.min(1, Math.max(0, x));
    if (dir === 'left') s = c(s - 0.05);
    if (dir === 'right') s = c(s + 0.05);
    if (dir === 'up') v = c(v + 0.05);
    if (dir === 'down') v = c(v - 0.05);
    emit();
  };
  hue.addEventListener('input', () => {
    hu = +hue.value;
    emit(hue);
  });
  hex.addEventListener('input', () => {
    const m = hex.value.trim().match(/^#?([0-9a-f]{6})$/i);
    if (m) {
      [hu, s, v] = toHsv('#' + m[1]);
      emit(hex);
    }
  });
  paint();
  return h(
    'div.picker',
    null,
    sv,
    h(
      'div',
      null,
      hue,

      h(
        'div.swatches',
        null,
        hex,
        SWATCHES.map(c =>
          h('button', {
            'data-k': `${key}:${c}`,
            'aria-label': `${label} ${c}`,
            style: `background:${c}`,
            onclick: () => {
              [hu, s, v] = toHsv(c);
              emit();
            },
          }),
        ),
      ),
    ),
  );
}
