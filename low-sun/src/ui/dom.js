// Tiny DOM helpers and the hand-drawn icons.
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

const svg = (body, box = '0 0 24 24') => `<svg viewBox="${box}" aria-hidden="true" focusable="false">${body}</svg>`;
const line = d => svg(`<path d="${d}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="miter"/>`);
const solid = d => svg(`<path d="${d}" fill="currentColor" fill-rule="evenodd"/>`);
export const ICON = {
  back: line('M14 5 7 12l7 7'), next: line('M10 5l7 7-7 7'), close: line('M6 6l12 12M18 6 6 18'),
  pause: solid('M6 4h4v16H6zM14 4h4v16h-4z'),
  camera: solid('M3 7h4l2-3h6l2 3h4v13H3zM12 9a4.5 4.5 0 1 0 .01 0z'),
  lock: solid('M5 11h14v10H5zM7 11V8a5 5 0 0 1 10 0v3h-2.400V8a2.600 2.600 0 0 0-5.200 0v3z'),
  coin: svg('<circle cx="12" cy="12" r="10" fill="#f2b632"/><path d="M12 6v12" stroke="#171a19" stroke-width="3"/>'),
  check: line('M4 13l5 5L20 6'),
  flag: solid('M5 3h2v18H5zM7 4h13l-3 4.500 3 4.500H7z'),
  computer: svg('<path d="M3 4h18v12H3zM9 17h6l1 3H8z" fill="currentColor"/><path d="M5 6h14v8H5z" fill="#171a19"/>'),
  mobile: svg('<path d="M2 6h20v12H2z" fill="currentColor"/><path d="M5 8h14v8H5z" fill="#171a19"/>'),
};

// Side silhouettes of the eight vehicles (nose to the right), 64 x 28.
const car = (body, wheels, r = 5) => svg(`<path d="${body}" fill="currentColor"/>${wheels.map(x => `<circle cx="${x}" cy="22" r="${r}" fill="currentColor" stroke="var(--ring,#171a19)" stroke-width="2"/>`).join('')}`, '0 0 64 28');
export const SIL = {
  hatch: car('M9 21V13l7-8h22l9 8 9 2v6z', [18, 47]),
  rally: car('M5 7h9l2 3 6-5h16l9 8 12 2v7H7v-9L5 10zM28 3h8v2h-8z', [17, 48], 5.500),
  muscle: car('M3 21v-8l14-2 8-6h12l8 6 16 2v8z', [15, 49], 5.500),
  pickup: car('M4 20V11h24V5h14l7 7 11 2v6z', [15, 49], 6),
  bike: svg('<path d="M20 20l8-9h10l7-6 4 2-5 5 6 8h-5l-5-6-6 7H26z" fill="currentColor"/><circle cx="17" cy="20" r="6" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="48" cy="20" r="6" fill="none" stroke="currentColor" stroke-width="3"/>', '0 0 64 28'),
  van: car('M5 21V3h35l11 9 8 3v6z', [16, 48]),
  super: car('M3 21v-7l4-5h6l1 2 12-4h10l13 8 12 2v4z', [15, 48], 5.500),
  semi: car('M2 18V2h34v16zM39 21V6h13l4 7 6 1v7z', [9, 19, 47, 57], 4.500),
};

// LOW [half-set sun] SUN, standing on the horizon. Letters are drawn, so no font is needed.
const L = 'M9 0V91H52', O = 'M20 9H40L51 20V80L40 91H20L9 80V20Z', W = 'M9 0L21 91L38 28L55 91L67 0', S = 'M52 24L40 9H20L9 20V39L20 50H40L51 61V80L40 91H20L8 76', U = 'M9 0V80L20 91H40L51 80V0', N = 'M9 100V0M9 3L51 97M51 100V0';
export function wordmark(cls = 'wordmark') {
  const at = (d, x) => `<path d="${d}" transform="translate(${x} 0)"/>`;
  return h('h1.' + cls, { 'aria-label': 'Low Sun', html: `<svg viewBox="0 0 548 112" aria-hidden="true"><g fill="none" stroke="#efe6d2" stroke-width="17">${at(L, 0)}${at(O, 62)}${at(W, 132)}${at(S, 320)}${at(U, 390)}${at(N, 460)}</g><path d="M218 100a48 48 0 0 1 96 0z" fill="#f2b632"/><path d="M218 70h96v5h-96zM218 84h96v7h-96z" fill="var(--wm-cut,#171a19)"/><path d="M0 100h528v8H0z" fill="#c8402a"/></svg>` });
}

export const num = n => Math.round(n).toLocaleString('en');
export function time(s, dp = 2) {
  if (s == null || !isFinite(s)) return '--:--';
  const k = 10 ** dp, t = Math.round(Math.abs(s) * k);
  return `${Math.floor(t / (60 * k))}:${(t % (60 * k) / k).toFixed(dp).padStart(dp ? dp + 3 : 2, '0')}`;
}
export const ord = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 >> 3 ^ 1) && n % 10] || 'th');
export const MODES = { race: 'Race', timetrial: 'Time trial', elimination: 'Elimination', traffic: 'Traffic run', free: 'Free drive', solo: 'Solo run' };
export const coins = n => h('span.coins', { html: ICON.coin }, num(n));

// Common top bar: back button, title, optional extras on the right.
export const bar = (ui, title, ...right) => h('header.bar', null,
  h('button.icon', { 'aria-label': 'Back', 'data-k': 'back', html: ICON.back, onclick: () => ui.back() }),
  h('h2', null, title), h('div.bar-right', null, right));
// Segmented choice. options: [value, label, locked?]
export const seg = (ui, key, label, options, value, pick) => h('div.seg', { role: 'group', 'aria-label': label },
  options.map(([v, text, off]) => h('button', { 'data-k': `${key}:${v}`, 'aria-pressed': String(v === value), disabled: !!off, onclick: () => { ui.app.sfx('move'); pick(v); } }, off || text)));
export function range(key, label, min, max, step, value, fmt, input) {
  const out = h('output', null, fmt(value));
  const el = h('input', { type: 'range', min, max, step, 'aria-label': label, 'data-k': key });
  el.value = value;
  el.addEventListener('input', () => { out.textContent = fmt(+el.value); input(+el.value); });
  return h('label.slider', null, h('span', null, label), el, out);
}
