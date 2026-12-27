// Flat vector scene for each map, drawn in code, plus its route outline.
const P = (d, f) => `<path d="${d}" fill="${f}"/>`;
const R = (x, y, w, h, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>`;
const sun = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
const rep = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const SCENES = {
  coast: () => R(0, 0, 320, 180, '#e8a94a') + sun(214, 96, 34, '#f7e3a1') + R(0, 96, 320, 84, '#2f6f73') + rep(5, i => R(186 - i * 6, 101 + i * 9, 56 + i * 12, 3, '#f2b632')) + P('M0 62L58 70 92 96 130 120 118 134 160 180H0Z', '#8a4a2c') + P('M0 62L58 70 92 96H64L40 84 0 82Z', '#b86a3a') + R(46, 46, 9, 26, '#efe6d2') + R(44, 40, 13, 7, '#171a19'),
  desert: () => R(0, 0, 320, 180, '#e3854a') + sun(78, 66, 26, '#f7d27a') + P('M0 112L20 112 34 62 78 60 92 112Z', '#a8432a') + P('M150 112L170 40 232 40 240 66 262 68 276 112Z', '#8f3522') + R(0, 110, 320, 70, '#c9672f') + P('M0 140L120 126 320 150V180H0Z', '#d9813f') + P('M290 130V96h6v14h6v-10h5v16h-11v14Z', '#2e3b2a'),
  forest: () => R(0, 0, 320, 180, '#b9c08a') + sun(160, 60, 30, '#f2e6b0') + rep(17, i => P(`M${i * 20 - 6} 118L${i * 20 + 10} ${52 + (i * 37 % 34)}L${i * 20 + 26} 118Z`, '#6f8f4e')) + rep(12, i => P(`M${i * 30 - 20} 146L${i * 30 + 4} ${66 + (i * 53 % 38)}L${i * 30 + 28} 146Z`, '#3f5a34')) + R(0, 138, 320, 42, '#5a3f2a') + P('M120 180L152 138h16l40 42Z', '#7d5a3a'),
  city: () => R(0, 0, 320, 180, '#16252f') + sun(262, 36, 15, '#efe6d2') + rep(11, i => { const w = 24 + i * 7 % 12, t = 34 + i * 41 % 62, x = i * 30 - 4; return R(x, t, w, 130 - t, i % 2 ? '#24414a' : '#1f3540') + rep(9, k => (k * 5 + i * 3) % 4 ? '' : R(x + 4 + k % 3 * 7, t + 7 + (k / 3 | 0) * 14, 4, 6, (k + i) % 3 ? '#f2b632' : '#38b8b0')); }) + R(0, 128, 320, 52, '#0f1718') + rep(7, i => R(i * 47 + 10, 134 + i % 3 * 8, 6, 30, i % 2 ? '#38b8b0' : '#c8402a')),
  docks: () => R(0, 0, 320, 180, '#8b5a62') + sun(104, 100, 30, '#e8955a') + R(0, 106, 320, 24, '#34535a') + rep(2, i => { const x = 150 + i * 92; return P(`M${x} 122V46h8v76ZM${x + 34} 122V46h8v76ZM${x - 34} 40h100v8h-100ZM${x + 14} 14l6 0 46 28h-6L${x + 20} 22v20h-6Z`, '#171a19') + R(x - 22, 48, 2, 26, '#171a19') + R(x - 32, 74, 22, 11, '#c8402a'); }) + R(0, 128, 320, 52, '#3b3f40') + rep(9, i => R(i * 22 - 4, 118 - (i * 7 % 3) * 12, 20, 12 + (i * 7 % 3) * 12, ['#c8402a', '#2f6f73', '#f2b632', '#efe6d2'][i % 4])),
  snow: () => R(0, 0, 320, 180, '#d98f6e') + sun(232, 70, 22, '#f7dca0') + P('M-10 130L76 38 118 82 172 24 262 130Z', '#5f7f9c') + P('M76 38L98 61 84 58 74 70 66 56 54 62ZM172 24L200 57 184 52 172 68 160 52 146 54Z', '#f4f1ea') + P('M160 130L256 62 330 130Z', '#48657f') + P('M0 122L80 110 190 134 320 112V180H0Z', '#e9eef0') + rep(6, i => P(`M${20 + i * 17} 134l7-22 7 22Z`, '#2c4038')),
};

export function fit(route, w, hgt, pad = 6) {
  const pts = route.pts.concat(route.cut || []);
  let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
  for (const [x, z] of pts) { a = Math.min(a, -x); b = Math.max(b, -x); c = Math.min(c, -z); d = Math.max(d, -z); }
  const s = Math.min((w - 2 * pad) / Math.max(1, b - a), (hgt - 2 * pad) / Math.max(1, d - c));
  const ox = (w - (b - a) * s) / 2 - a * s, oy = (hgt - (d - c) * s) / 2 - c * s;
  return (x, z) => [-x * s + ox, -z * s + oy]; // +X is the left side when +Z points up
}
export function routeSvg(route, w = 120, hgt = 96) {
  if (!route?.pts?.length) return '';
  const f = fit(route, w, hgt, 8), d = a => a.map(([x, z], i) => (i ? 'L' : 'M') + f(x, z).map(n => n.toFixed(1)).join(' ')).join('');
  const [sx, sy] = f(...route.start);
  return `<svg class="route" viewBox="0 0 ${w} ${hgt}" aria-hidden="true"><path d="${d(route.pts)}Z" fill="none" stroke="#171a19" stroke-width="7" stroke-linejoin="round"/><path d="${d(route.pts)}Z" fill="none" stroke="#efe6d2" stroke-width="3" stroke-linejoin="round"/>${route.cut?.length ? `<path d="${d(route.cut)}" fill="none" stroke="#f2b632" stroke-width="2.400" stroke-dasharray="4 3"/>` : ''}<circle cx="${sx}" cy="${sy}" r="4" fill="#c8402a" stroke="#efe6d2" stroke-width="1.500"/></svg>`;
}
export const scene = id => `<svg class="scene" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${(SCENES[id] || SCENES.coast)()}</svg>`;
