// drircade stickers: the site's own hand-drawn icon set. Every emoji the site or a game
// shows is drawn as one of these instead (see stickers.js). 48x48, one outline, one highlight.
(() => {
  const K = '#1A1030';
  const C = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
  const E = (x, y, a, b, f, rot) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}"${rot ? ` transform="rotate(${rot} ${x} ${y})"` : ''}/>`;
  const R = (x, y, w, h, r, f, rot) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"${rot ? ` transform="rotate(${rot} ${x + w / 2} ${y + h / 2})"` : ''}/>`;
  const P = (d, f) => `<path d="${d}" fill="${f || 'none'}"/>`;
  const N = (d, f) => `<path d="${d}" fill="${f}" stroke="none"/>`;          // no outline
  const L = (d, w) => `<path d="${d}" fill="none"${w ? ` stroke-width="${w}"` : ''}/>`; // line only
  const H = (x, y, a, b) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="#fff" opacity=".55" stroke="none"/>`;
  const G = (t, s) => `<g transform="${t}">${s}</g>`;
  const T = (s, x, y, size, f) => `<text x="${x}" y="${y}" font-family="Fredoka,system-ui,sans-serif" font-weight="700" font-size="${size}" text-anchor="middle" fill="${f}" stroke="none">${s}</text>`;

  const red = '#FF5A5F', orange = '#FF9F43', yellow = '#FFD34D', gold = '#FFC83D', green = '#5EDC7A', dgreen = '#2FA35A',
    blue = '#4DA3FF', cyan = '#5CF2FF', purple = '#A98BFF', pink = '#FF6FA3', brown = '#B8743F', dbrown = '#7A4A26',
    grey = '#C9C4DC', dgrey = '#7D7896', white = '#FFFFFF', black = '#2A2340', cream = '#FFF2D6', skin = '#FFC99A';

  // reusable parts
  const star5 = (cx, cy, R1, R2, f) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? R2 : R1; d += (i ? 'L' : 'M') + (cx + r * Math.cos(a)).toFixed(1) + ' ' + (cy + r * Math.sin(a)).toFixed(1); } return P(d + 'Z', f); };
  const spark = (cx, cy, s, f) => P(`M${cx} ${cy - s}Q${cx + s * .18} ${cy - s * .18} ${cx + s} ${cy}Q${cx + s * .18} ${cy + s * .18} ${cx} ${cy + s}Q${cx - s * .18} ${cy + s * .18} ${cx - s} ${cy}Q${cx - s * .18} ${cy - s * .18} ${cx} ${cy - s}Z`, f);
  const heart = f => P('M24 40C12 31 6 25 6 17.5 6 12 10 8 15 8c4 0 7 2.5 9 6 2-3.5 5-6 9-6 5 0 9 4 9 9.5C42 25 36 31 24 40Z', f) + H(15, 15, 4, 2.6);
  const face = (f, inner) => C(24, 24, 18, f || yellow) + H(17, 15, 5, 3) + inner;
  const eyes = (y = 21) => `<g stroke="none">${E(18, y, 2.4, 3, K)}${E(30, y, 2.4, 3, K)}${C(18.8, y - 1.2, .9, white)}${C(30.8, y - 1.2, .9, white)}</g>`;
  const smile = L('M16 29q8 7 16 0');
  const dot = f => C(24, 24, 15, f) + H(18, 17, 5, 3);
  const sq = f => R(9, 9, 30, 30, 7, f) + H(17, 16, 5, 3);
  const fruitLeaf = (x, y) => P(`M${x} ${y}q6-7 12-3q-6 7-12 3Z`, green);
  const arrow = rot => G(`rotate(${rot} 24 24)`, P('M24 7L40 24H30V41H18V24H8Z', yellow) + H(21, 18, 2, 4));
  const coin = (f = gold) => C(24, 24, 16, f) + C(24, 24, 11, 'none') + T('d', 24, 30, 16, K) + H(17, 15, 4, 2.5);
  const flagPole = inner => L('M12 42V6', 3) + inner;
  const ball = (f, inner) => C(24, 24, 17, f) + inner + H(17, 15, 5, 3);
  const suit = { s: 'M24 7C16 17 8 22 8 29c0 5 4 8 8 8 3 0 5-1.5 6-3l-2 7h8l-2-7c1 1.5 3 3 6 3 4 0 8-3 8-8 0-7-8-12-16-22Z', h: 'M24 41C12 32 7 26 7 18.5 7 13 11 9 16 9c4 0 6.5 2.5 8 5.5 1.5-3 4-5.5 8-5.5 5 0 9 4 9 9.5C41 26 36 32 24 41Z', d: 'M24 5L39 24 24 43 9 24Z', c: 'M24 6a8 8 0 0 1 7.6 10.5A8 8 0 1 1 27 30l2 11h-10l2-11a8 8 0 1 1-4.6-13.5A8 8 0 0 1 24 6Z' };

  const I = {
    // awards
    trophy: P('M15 8h18v10c0 6-4 10-9 10s-9-4-9-10Z', gold) + P('M15 11H9c0 6 3 9 7 9M33 11h6c0 6-3 9-7 9') + R(20, 28, 8, 6, 1, gold) + R(14, 34, 20, 7, 2, dbrown) + H(20, 13, 2.5, 4),
    medal: P('M14 4l6 14h8l6-14h-7l-3 8-3-8Z', blue) + C(24, 30, 12, gold) + star5(24, 30, 6.5, 3, '#FFE9A0') + H(19, 25, 3, 2),
    bronze: P('M14 4l6 14h8l6-14h-7l-3 8-3-8Z', red) + C(24, 30, 12, '#D58A4A') + T('3', 24, 35.5, 14, K) + H(19, 25, 3, 2),
    crown: P('M7 36L5 13l10 9 9-14 9 14 10-9-2 23Z', gold) + R(7, 35, 34, 6, 2, gold) + C(24, 24, 3, red) + C(14, 30, 2, blue) + C(34, 30, 2, blue) + H(16, 20, 2, 3),
    star: star5(24, 25, 19, 8.5, yellow) + H(20, 18, 3, 2),
    stars: star5(24, 25, 16, 7, yellow) + spark(40, 9, 5, white) + spark(8, 38, 4, white) + H(20, 19, 3, 2),
    sparkle: spark(20, 26, 15, yellow) + spark(37, 11, 7, white) + spark(38, 37, 5, pink),
    hundred: T('100', 24, 30, 17, red) + L('M8 35q16 5 32 0M10 39q14 4 28 0', 2.2),
    gem: P('M13 9h22l8 11-19 21L5 20Z', cyan) + L('M5 20h38M18 9l-4 11 10 21 10-21-4-11') + H(16, 13, 3, 1.6),
    // weapons & tools
    swords: G('rotate(45 24 24)', R(21.5, 2, 5, 28, 2, grey) + R(15, 29, 18, 4, 2, gold) + R(22, 33, 4, 10, 2, brown)) + G('rotate(-45 24 24)', R(21.5, 2, 5, 28, 2, grey) + R(15, 29, 18, 4, 2, gold) + R(22, 33, 4, 10, 2, brown)),
    sword: G('rotate(40 24 24)', P('M21 32V8l3-5 3 5v24Z', grey) + R(14, 31, 20, 4, 2, gold) + R(22, 35, 4, 9, 2, brown) + N('M23 9h1v21h-1Z', white)),
    knife: G('rotate(35 24 24)', P('M20 28V6c6 3 8 10 8 22Z', grey) + R(19.5, 27, 9, 16, 3, black) + H(23, 14, 1, 5)),
    shield: P('M24 4l16 6v11c0 11-7 18-16 23C15 39 8 32 8 21V10Z', blue) + P('M24 10l10 4v8c0 7-4 12-10 15Z', cyan) + H(15, 14, 2.5, 4),
    hammer: G('rotate(-35 24 24)', R(21, 16, 6, 28, 3, brown) + R(10, 6, 28, 12, 3, grey) + H(16, 10, 4, 1.5)),
    driver: G('rotate(40 24 24)', P('M22 20h4v18l-2 5-2-5Z', grey) + R(18, 3, 12, 18, 4, cyan) + N('M23 6h2v11h-2Z', black) + H(20.5, 8, 1, 3)),
    pick: G('rotate(-30 24 24)', R(21.5, 12, 5, 32, 2.5, brown) + P('M6 18q18-14 36 0l-4 2q-14-10-28 0Z', grey)),
    wand: G('rotate(40 24 24)', R(21.5, 14, 5, 30, 2.5, black) + R(21.5, 14, 5, 6, 2.5, white)) + spark(13, 13, 9, yellow),
    magnet: P('M10 8h9v17a5 5 0 0 0 10 0V8h9v17a14 14 0 0 1-28 0Z', red) + R(10, 8, 9, 7, 1, grey) + R(29, 8, 9, 7, 1, grey),
    bomb: C(22, 28, 15, black) + P('M30 15l5-5', '') + L('M34 11q4-6 8-3') + spark(41, 6, 4, orange) + H(16, 22, 4, 3),
    dynamite: G('rotate(-20 24 24)', R(12, 12, 8, 28, 3, red) + R(20, 12, 8, 28, 3, red) + R(28, 12, 8, 28, 3, red) + R(10, 20, 28, 5, 1, cream)) + L('M24 8q2-5 7-4') + spark(33, 4, 4, orange),
    toolbox: R(5, 17, 38, 24, 4, red) + L('M17 17v-5h14v5') + R(20, 25, 8, 6, 2, grey) + L('M5 28h15M28 28h15'),
    key: C(14, 16, 9, gold) + C(14, 16, 3.5, '#5a3f7a') + P('M20 22l18 18-4 4-3-3-3 3-3-3 3-3-9-9Z', gold) + H(11, 12, 3, 2),
    lock: L('M15 22v-6a9 9 0 0 1 18 0v6', 4) + R(9, 21, 30, 22, 5, gold) + C(24, 30, 3, K) + R(23, 31, 2, 6, 1, K) + H(15, 26, 3, 2),
    // energy & weather
    fire: P('M24 44c-9 0-15-6-15-14 0-8 6-12 7-20 4 3 6 7 6 11 3-4 3-10 1-17 10 5 16 15 16 26 0 8-6 14-15 14Z', orange) + P('M24 44c-5 0-8-3-8-7 0-5 5-7 6-12 5 4 10 8 10 12 0 4-3 7-8 7Z', yellow),
    bolt: P('M27 3L9 27h13l-4 18 21-26H26Z', yellow) + H(20, 20, 2, 4),
    sun: L('M24 3v6M24 39v6M3 24h6M39 24h6M9 9l4 4M35 35l4 4M9 39l4-4M35 13l4-4', 3) + C(24, 24, 11, yellow) + H(20, 20, 3, 2),
    sunrise: R(4, 28, 40, 14, 3, blue) + P('M10 28a14 14 0 0 1 28 0Z', orange) + L('M24 6v6M10 13l3 3M38 13l-3 3', 3) + L('M8 35h32'),
    moon: P('M30 6a17 17 0 1 0 12 26A14 14 0 0 1 30 6Z', yellow) + H(14, 18, 3, 4),
    fullmoon: C(24, 24, 17, '#F2E9C9') + C(18, 20, 3.5, '#D8CDA8') + C(29, 30, 4.5, '#D8CDA8') + C(30, 16, 2, '#D8CDA8'),
    newmoon: C(24, 24, 17, '#3A3156') + C(18, 20, 3.5, '#2A2340') + C(29, 30, 4.5, '#2A2340'),
    cloud: P('M13 36a8 8 0 0 1-1-16 11 11 0 0 1 21-4 9 9 0 0 1 3 20Z', white) + H(18, 22, 4, 2),
    rain: P('M13 28a8 8 0 0 1-1-16 11 11 0 0 1 21-4 9 9 0 0 1 3 20Z', grey) + L('M16 34l-3 7M25 34l-3 7M34 34l-3 7', 3),
    snow: G('', L('M24 4v40M7 14l34 20M7 34l34-20', 3.5) + L('M24 4l-4 4M24 4l4 4M24 44l-4-4M24 44l4-4', 2.5)).replace('<g transform="">', '<g stroke="#5CF2FF">'),
    wind: L('M5 18h24a6 6 0 1 0-6-6M5 26h32a6 6 0 1 1-6 6M5 34h14', 3.5),
    tornado: L('M6 8h36M10 16h28M15 24h20M19 32h12M22 40h6', 4),
    drop: P('M24 4C17 15 11 22 11 30a13 13 0 0 0 26 0c0-8-6-15-13-26Z', blue) + H(18, 28, 2.5, 4),
    blood: P('M24 4C17 15 11 22 11 30a13 13 0 0 0 26 0c0-8-6-15-13-26Z', '#D7263D') + H(18, 28, 2.5, 4),
    // space
    galaxy: E(24, 24, 20, 10, '#3A2A7A', -20) + E(24, 24, 11, 5, purple, -20) + C(24, 24, 4, white) + spark(10, 10, 3, white) + spark(38, 38, 3, white),
    planet: C(24, 24, 12, '#E8C27A') + P('M5 30c-3 4 1 6 9 4 8-2 18-7 24-12 5-4 6-8 2-8', 'none') + H(19, 19, 3, 2),
    comet: P('M6 6l20 14', '') + L('M6 6l18 14M4 16l16 9M16 4l9 16', 2.5) + C(31, 31, 10, orange) + H(28, 27, 3, 2),
    rocket: G('rotate(45 24 24)', P('M24 3c7 6 9 14 9 26H15c0-12 2-20 9-26Z', white) + C(24, 18, 4, blue) + P('M15 22l-6 9v5l6-3ZM33 22l6 9v5l-6-3Z', red) + P('M18 29h12l-2 6h-8Z', grey) + P('M20 35l4 9 4-9Z', orange)),
    ufo: P('M14 22a10 10 0 0 1 20 0Z', cyan) + E(24, 26, 20, 7, grey) + C(12, 26, 1.8, yellow) + C(24, 28, 1.8, yellow) + C(36, 26, 1.8, yellow) + L('M17 35l-3 6M31 35l3 6'),
    alien: P('M24 5c10 0 16 7 16 15 0 10-8 23-16 23S8 30 8 20C8 12 14 5 24 5Z', '#7BE08A') + E(17, 23, 5, 3, K, 30) + E(31, 23, 5, 3, K, -30) + L('M21 34h6'),
    invader: N('M12 14h4v4h-4ZM32 14h4v4h-4ZM16 18h16v4H16ZM12 22h24v4H12ZM8 26h32v8H8ZM8 34h4v6H8ZM36 34h4v6h-4ZM16 34h16v4H16ZM16 38h4v4h-4ZM28 38h4v4h-4Z', purple) + N('M16 26h4v4h-4ZM28 26h4v4h-4Z', K),
    satellite: R(18, 18, 12, 12, 3, grey, 45) + R(2, 19, 14, 10, 2, blue, 45) + R(32, 19, 14, 10, 2, blue, 45) + L('M24 30v8M18 42q6-6 12 0'),
    telescope: G('rotate(-30 24 24)', R(6, 18, 34, 11, 4, blue) + R(36, 16, 6, 15, 2, grey)) + L('M22 30l-8 14M26 30l8 14', 3),
    astronaut: C(24, 20, 14, white) + R(14, 14, 20, 12, 6, '#2A2A5A') + H(18, 17, 3, 1.5) + P('M10 44c0-8 6-12 14-12s14 4 14 12Z', white),
    earth: C(24, 24, 18, blue) + P('M12 14c5-2 9 1 8 5-1 3-6 2-6 7 0 3 3 4 1 7-5-3-7-12-3-19ZM28 8c4 2 2 6 6 6s5 6 4 10c-4 0-6 3-9 1-2-3 3-5 0-8-3-2-4-6-1-9Z', green) + H(17, 13, 4, 2.5),
    globe: C(24, 24, 18, cyan) + E(24, 24, 8, 18, 'none') + L('M6 24h36M9 15h30M9 33h30') + H(16, 13, 4, 2.5),
    hole: E(24, 28, 19, 10, black) + E(24, 26, 13, 6, '#0A0614'),
    // people & faces
    people: C(17, 16, 7, skin) + P('M4 40c0-9 6-14 13-14s13 5 13 14Z', blue) + C(32, 17, 6, skin) + P('M23 40c1-8 4-12 9-12s11 4 12 12Z', purple),
    cool: face(yellow, P('M10 19h28l-2 7c-1 2-3 3-6 3s-4-1-5-4h-2c-1 3-2 4-5 4s-5-1-6-3Z', K) + smile),
    smile: face(yellow, eyes() + smile),
    huff: face(orange, L('M15 18l6 3M33 18l-6 3', 2.5) + C(18, 23, 2, K) + C(30, 23, 2, K) + L('M18 33h12') + P('M8 33q-3 2-2 5M40 33q3 2 2 5', white)),
    think: face(yellow, C(18, 20, 2.2, K) + C(31, 20, 2.2, K) + L('M14 15l6-1M28 14l6 1M20 31q5-3 9 0') + P('M12 40l6-7 6 3-5 7Z', skin)),
    cry: face(yellow, L('M14 21q4-3 8 0M26 21q4-3 8 0') + P('M18 32q6-6 12 0Z', K) + P('M14 24v16', '') + N('M13 23h4v20h-4ZM31 23h4v20h-4Z', blue)),
    party: face(yellow, eyes() + smile) + P('M30 10L44 2l-4 16Z', pink) + spark(8, 8, 4, yellow),
    angel: face(yellow, L('M15 22q3-3 6 0M27 22q3-3 6 0') + smile) + E(24, 5, 12, 3.5, 'none').replace('fill="none"', 'fill="none" stroke="#FFD34D" stroke-width="3"'),
    devil: face(purple, L('M15 19l6 3M33 19l-6 3', 2.5) + C(18, 24, 2, K) + C(30, 24, 2, K) + L('M16 30q8 6 16 0')) + P('M9 12l-2-9 8 5ZM39 12l2-9-8 5Z', purple),
    cowboy: face(yellow, eyes(25) + L('M17 32q7 5 14 0')) + P('M3 15q21 7 42 0l-6 4q-15 4-30 0Z', brown) + P('M14 15q1-12 10-12t10 12Z', brown),
    kid: face(skin, eyes() + smile) + P('M8 18c0-10 7-14 16-14s16 4 16 14q-8-6-16-4t-16 4Z', dbrown),
    chef: face(skin, eyes() + smile) + P('M12 14a6 6 0 0 1 4-10 8 8 0 0 1 16 0 6 6 0 0 1 4 10Z', white) + R(13, 12, 22, 5, 2, white),
    wizard: face(skin, eyes(27) + L('M18 33q6 4 12 0')) + P('M8 18L26 1l14 17Z', purple) + star5(25, 11, 3, 1.4, yellow) + P('M14 34q10 14 20 0q-10 4-20 0Z', white),
    vampire: face('#D9D2EE', L('M15 20l6 2M33 20l-6 2') + C(18, 24, 2, red) + C(30, 24, 2, red) + L('M17 31h14') + P('M19 31l2 4 2-4M25 31l2 4 2-4', white)) + P('M6 18l8-14 10 8 10-8 8 14q-8-6-18-6t-18 6Z', black),
    runner: C(30, 8, 5, skin) + L('M28 14l-6 13 8 6-3 11M22 27l-9 13M26 18l8 6 6-3M26 18l-9 3-4 7', 4),
    eyes: E(15, 24, 9, 12, white) + E(33, 24, 9, 12, white) + C(18, 27, 4.5, K) + C(36, 27, 4.5, K),
    point: P('M6 20h20q4 0 4 4H38q4 0 4 4t-4 4h-2q2 4-2 6h-2q1 4-3 4H14q-8 0-8-8Z', skin) + L('M30 24h-6'),
    peace: P('M14 22l-4-16q3-3 6 0l4 13 2-13q3-3 6 0l-2 16q8 0 8 9 0 10-10 13h-4q-10-2-10-12Z', skin),
    glove: P('M12 44V20q0-4 4-4t4 4V8q0-4 4-4t4 4v8q0-4 4-4t4 4v12l3-4q3-3 6 0L36 40q-2 4-7 4Z', '#FF9F43'),
    arm: P('M8 40q-2-14 8-20l6-12q4-4 10 0l-2 10q10 2 12 12t-8 10Z', grey) + C(32, 30, 4, cyan) + L('M16 24l6 6'),
    tooth: P('M10 10q14-8 28 0 4 8-2 18l-2 14q-3 2-5-2l-3-10-3 10q-2 4-5 2l-2-14q-6-10-2-18Z', white) + H(17, 12, 4, 2),
    // animals
    owl: E(24, 26, 16, 18, brown) + C(17, 21, 6, white) + C(31, 21, 6, white) + C(17, 21, 3, K) + C(31, 21, 3, K) + P('M22 27h4l-2 4Z', orange) + P('M9 10l5 6M39 10l-5 6'),
    frog: P('M6 30c0-10 8-16 18-16s18 6 18 16-8 12-18 12S6 40 6 30Z', green) + C(14, 14, 7, green) + C(34, 14, 7, green) + C(14, 14, 3, K) + C(34, 14, 3, K) + L('M14 32q10 7 20 0'),
    fox: P('M6 6l12 8h12l12-8-4 20-14 16L10 26Z', orange) + P('M10 26l14 16 14-16-14 5Z', white) + C(17, 22, 2, K) + C(31, 22, 2, K) + C(24, 38, 2.5, K),
    panda: C(11, 11, 6, black) + C(37, 11, 6, black) + C(24, 26, 17, white) + E(17, 24, 4, 6, black, 20) + E(31, 24, 4, 6, black, -20) + C(24, 33, 2.5, K),
    octopus: P('M8 28C8 14 15 6 24 6s16 8 16 22c0 4 3 10 0 14-3-1-4-6-6-6s-2 6-5 6-3-6-5-6-2 6-5 6-3-6-5-6-3 5-6 6c-3-4 0-10 0-14Z', pink) + C(18, 22, 2.5, K) + C(30, 22, 2.5, K) + H(18, 13, 4, 2.5),
    unicorn: P('M14 44V30L8 24l4-10 10-4 10 4 6 14-6 2-6-4v16Z', white) + P('M26 10l8-9-2 11Z', gold) + P('M14 14q8-10 18-4l-4 6q-6-4-14 6Z', pink) + C(26, 20, 2, K),
    dragon: P('M8 38q2-18 16-22l8-12 4 10 8 4-4 6-8-2q-6 4-6 16Z', green) + C(32, 15, 2, K) + P('M14 26L4 16l14 4ZM20 20L14 6l10 10Z', dgreen) + P('M36 22l6 2-6 2', red),
    goat: P('M12 18q0-10 12-10t12 10v8q0 12-12 16Q12 38 12 26Z', white) + P('M14 12Q6 6 6 16M34 12q8-6 8 4', '') + L('M14 12Q6 6 6 16M34 12q8-6 8 4', 4) + C(19, 22, 2, K) + C(29, 22, 2, K) + P('M20 40l4 7 4-7Z', grey),
    lion: C(24, 24, 20, orange) + C(24, 26, 13, yellow) + C(19, 24, 2, K) + C(29, 24, 2, K) + P('M22 30h4l-2 3Z', K) + L('M19 35q5 3 10 0'),
    eagle: P('M4 22q10-6 20 2 10-8 20-2-6 0-10 6l-4 14-6 4-6-4-4-14q-4-6-10-6Z', brown) + C(24, 16, 7, white) + C(26, 15, 1.6, K) + P('M28 17l6 2-6 2Z', gold),
    bat: P('M24 18c-3 0-5 3-5 6-4-4-11-8-17-6 4 3 5 7 4 12 3-3 8-2 10 2 1-3 4-5 8-5s7 2 8 5c2-4 7-5 10-2-1-5 0-9 4-12-6-2-13 2-17 6 0-3-2-6-5-6Z', '#5A4A7A') + P('M21 18l-1-5 3 3h2l3-3-1 5', '#5A4A7A') + C(22, 23, 1, yellow) + C(26, 23, 1, yellow),
    snake: P('M8 40q0-10 12-10t12-8q0-6-8-6t-8-6 8-6h14', '').replace('fill="none"', 'fill="none" stroke="#2FA35A" stroke-width="8"') + C(38, 8, 6, green) + C(40, 6, 1.4, K),
    chick: C(24, 26, 15, yellow) + C(19, 22, 2, K) + C(29, 22, 2, K) + P('M21 27h6l-3 4Z', orange) + P('M20 11q4-6 8 0', '') + H(17, 19, 3, 2),
    jelly: P('M8 24a16 16 0 0 1 32 0Z', pink) + L('M12 24q-2 8 2 16M20 24q-2 9 1 18M28 24q2 9-1 18M36 24q2 8-2 16', 3) + H(17, 16, 4, 2),
    dino: P('M10 44l2-14q-6-4-4-14 2-8 12-10l14-2q8 0 10 6t-4 8h-8l-2 4 4 4v4l-6-2-2 6 2 10h-5l-3-8-2 8Z', green) + C(32, 10, 1.8, K),
    // fruit & food
    cherry: L('M16 32q2-16 14-26M32 32q-2-14-2-26', 2.5) + C(15, 34, 9, red) + C(33, 34, 9, red) + fruitLeaf(28, 8) + H(12, 31, 2.5, 1.6),
    strawberry: P('M24 44C12 36 8 26 10 18q4-6 14-5 10-1 14 5 2 8-2 18-14 26Z', red) + P('M14 15l4-5 6 3 6-3 4 5-10 2Z', green) + N('M17 24h1v1h-1ZM24 28h1v1h-1ZM30 23h1v1h-1ZM20 34h1v1h-1ZM28 34h1v1h-1Z', yellow) + H(16, 22, 2, 3),
    orange: C(24, 26, 17, orange) + fruitLeaf(24, 9) + H(17, 19, 4, 2.5),
    grapes: [[16, 16], [24, 16], [32, 16], [20, 24], [28, 24], [24, 32], [16, 32 - 8 + 8]].slice(0, 6).map(([x, y]) => C(x, y + 4, 6, purple)).join('') + fruitLeaf(22, 6) + H(14, 18, 1.6, 1),
    melon: P('M4 18a20 20 0 0 0 40 0Z', dgreen) + P('M8 18a16 16 0 0 0 32 0Z', red) + N('M16 23h2v3h-2ZM24 26h2v3h-2ZM32 23h2v3h-2Z', K),
    peach: P('M24 44c-10 0-17-7-17-16 0-10 7-15 17-13 10-2 17 3 17 13 0 9-7 16-17 16Z', '#FFA98A') + L('M24 15q-3 12 0 28') + fruitLeaf(24, 13) + H(15, 24, 3, 4),
    lemon: E(24, 26, 18, 13, yellow, -20) + fruitLeaf(30, 10) + H(17, 21, 4, 2),
    apple: P('M24 15c-6-4-17-2-17 12 0 10 7 17 13 17 2 0 3-1 4-1s2 1 4 1c6 0 13-7 13-17 0-14-11-16-17-12Z', red) + L('M24 15q0-6 3-10') + fruitLeaf(26, 10) + H(14, 22, 3, 4),
    gapple: P('M24 15c-6-4-17-2-17 12 0 10 7 17 13 17 2 0 3-1 4-1s2 1 4 1c6 0 13-7 13-17 0-14-11-16-17-12Z', '#9BE36A') + L('M24 15q0-6 3-10') + fruitLeaf(26, 10) + H(14, 22, 3, 4),
    pineapple: E(24, 31, 12, 14, gold) + L('M14 26l16 16M14 36l12 8M22 20l14 14M34 26L18 42M34 36l-10 7M26 20L12 34', 1.6) + P('M24 18L16 4l6 6 2-8 2 8 6-6Z', green),
    cantaloupe: C(24, 24, 18, '#C9DB86') + L('M12 12l24 24M12 24l12 12M24 12l12 12M36 12L12 36M24 12L12 24M36 24L24 36', 1.6) + H(17, 15, 4, 2.5),
    blueberry: C(17, 28, 10, '#4A5BD6') + C(31, 26, 10, '#5B6BE6') + P('M28 18l3 3 3-3', '') + H(14, 25, 2.5, 1.6),
    kebab: P('M12 6h24l-4 34h-16Z', '#E9C08A') + P('M15 14q9 4 18 0l-1 12q-8 3-16 0Z', brown) + N('M17 16h4v3h-4ZM26 18h4v3h-4Z', green) + N('M20 22h4v2h-4Z', red),
    fries: P('M14 18l3-14 3 14M20 18l4-16 4 16M28 18l3-13 3 13', yellow) + P('M10 18h28l-4 26H14Z', red) + T('d', 24, 36, 12, yellow),
    cup: P('M12 12h24l-3 32H15Z', red) + L('M26 12l4-10h6', 3) + R(10, 9, 28, 5, 2, white),
    juice: R(12, 10, 24, 34, 4, '#7BE08A') + R(16, 18, 16, 16, 3, white) + C(24, 26, 4, orange) + L('M28 10l2-8h6', 2.5),
    meat: P('M18 10c10-6 22 2 20 14-2 10-12 14-20 10l-8 8-4-4 8-8c-4-8-4-16 4-20Z', '#D2694A') + C(9, 40, 4, cream) + C(6, 36, 3, cream) + H(24, 14, 4, 2),
    garlic: P('M24 4q-2 6-8 12c-8 6-8 26 8 26s16-20 8-26q-6-6-8-12Z', cream) + L('M24 18v22M17 22q-2 10 3 18M31 22q2 10-3 18'),
    chilli: P('M10 14q-2 22 18 28 14 2 12-6-8 2-14-6t-6-16Z', red) + P('M10 14l-2-6 6 2 4-4-1 7Z', green),
    donut: C(24, 26, 17, '#E8A85E') + P('M8 24c2-9 9-14 16-14s14 5 16 14c-4 4-8 0-12 3-6 3-10-3-14 0-3 2-4-3-6-3Z', pink) + C(24, 26, 5, '#140E28') + N('M14 18h4v1h-4ZM30 16h4v1h-4ZM34 24h3v1h-3Z', white),
    egg: E(24, 26, 14, 17, cream) + H(18, 18, 4, 3),
    potato: E(24, 24, 18, 13, '#C99A5B', -15) + C(16, 20, 1.5, dbrown) + C(28, 28, 1.5, dbrown) + C(32, 18, 1.5, dbrown),
    butter: P('M6 28l10-10h26v12l-10 10H6Z', '#FFE58A') + L('M6 28h26l10-10M32 28v12'),
    mushroom: P('M4 24a20 18 0 0 1 40 0Z', red) + R(17, 23, 14, 18, 6, cream) + C(14, 15, 3, white) + C(28, 11, 4, white) + C(36, 20, 2.5, white),
    // plants & places
    sprout: L('M24 44V22', 3) + P('M24 26C14 26 8 20 8 12c10 0 16 6 16 14Z', green) + P('M24 22c0-8 6-14 16-14 0 8-6 14-16 14Z', green),
    herb: L('M10 42Q24 26 40 6', 3) + E(20, 26, 8, 4, green, -40) + E(30, 16, 8, 4, green, -40) + E(16, 36, 7, 3.5, green, 30) + E(26, 26, 7, 3.5, green, 30),
    flower: L('M24 30v14', 3) + [0, 45, 90, 135, 180, 225, 270, 315].map(a => G(`rotate(${a} 24 18)`, E(24, 9, 4, 7, yellow))).join('') + C(24, 18, 6, dbrown),
    cactus: R(18, 8, 12, 36, 6, green) + P('M18 26h-6a4 4 0 0 1-4-4v-8a3 3 0 0 1 6 0v6h4M30 22h6v-8a3 3 0 0 1 6 0v8a6 6 0 0 1-6 6h-6', green) + L('M24 14v26', 1.5),
    palm: L('M26 44q-6-16 0-30', 4) + P('M26 14q-14-8-22 2 10-4 22-2ZM26 14q14-8 20 4-10-6-20-4ZM26 14q-4-12 8-12-8 4-8 12ZM26 14q-10 2-12 14 4-10 12-14Z', green),
    rock: P('M6 38l4-16 10-10 14 2 8 14-4 10Z', grey) + L('M20 12l2 12 12 4M22 24l-8 8') + H(18, 18, 3, 2),
    log: R(4, 16, 36, 18, 9, brown) + E(40, 25, 6, 9, '#E0B27A') + E(40, 25, 2.5, 4, 'none'),
    mountain: P('M2 42L18 12l8 12 6-8 14 26Z', grey) + P('M18 12l-5 10 5-3 4 4 3-6Z', white),
    volcano: P('M4 44l12-24h16l12 24Z', dbrown) + P('M16 20q8 6 16 0', red) + P('M20 16q-4-8 0-12M28 16q4-8 0-12', '') + C(18, 6, 3, grey) + C(28, 4, 4, grey),
    city: R(4, 20, 12, 24, 1, purple) + R(16, 10, 14, 34, 1, blue) + R(30, 24, 14, 20, 1, pink) + N('M20 16h2v3h-2ZM24 16h2v3h-2ZM20 24h2v3h-2ZM24 24h2v3h-2ZM8 26h2v3H8ZM34 30h2v3h-2Z', yellow),
    temple: P('M4 16L24 4l20 12Z', cream) + R(6, 16, 36, 4, 1, cream) + R(9, 20, 5, 18, 1, cream) + R(21.5, 20, 5, 18, 1, cream) + R(34, 20, 5, 18, 1, cream) + R(4, 38, 40, 6, 1, cream),
    house: P('M6 22L24 6l18 16v22H6Z', '#8A6A9A') + P('M3 24L24 5l21 19', '') + R(19, 30, 10, 14, 2, dbrown) + R(10, 26, 6, 6, 1, '#3A2A4A') + L('M30 14l4 4M10 38l4-4'),
    factory: P('M4 44V22l10 6v-6l10 6v-6l10 6V8h8v36Z', grey) + N('M10 34h4v4h-4ZM20 34h4v4h-4ZM30 34h4v4h-4Z', yellow) + C(38, 4, 3, white),
    grave: P('M10 44V18a14 14 0 0 1 28 0v26Z', grey) + L('M24 16v14M18 22h12', 3) + R(4, 40, 40, 5, 2, green),
    door: R(10, 4, 28, 40, 3, brown) + C(32, 26, 2.2, gold) + R(15, 9, 18, 12, 2, dbrown),
    // tech & objects
    calendar: R(6, 9, 36, 33, 5, white) + R(6, 9, 36, 10, 4, red) + L('M15 5v8M33 5v8', 3) + T('7', 24, 37, 15, K),
    phone: R(12, 3, 24, 42, 6, black) + R(15, 8, 18, 28, 2, cyan) + C(24, 40, 1.6, white),
    speaker: P('M6 18h8l11-9v30l-11-9H6Z', grey) + L('M31 17q5 7 0 14M36 12q9 12 0 24', 3),
    mute: P('M6 18h8l11-9v30l-11-9H6Z', grey) + L('M32 18l10 12M42 18L32 30', 3.5),
    megaphone: P('M6 20v8h6l22 10V10L12 20Z', red) + R(4, 19, 8, 10, 2, white) + L('M14 28l2 10h5l-2-9'),
    clipboard: R(9, 8, 30, 36, 4, brown) + R(13, 12, 22, 29, 2, white) + R(17, 4, 14, 8, 3, grey) + L('M17 21h14M17 28h14M17 35h9'),
    pencil: G('rotate(45 24 24)', R(19, 4, 10, 30, 1, yellow) + R(19, 4, 10, 6, 2, pink) + P('M19 34h10l-5 10Z', cream) + N('M23 41h2l-1 3Z', K)),
    shoe: P('M4 36V24q0-6 6-8l6 6q8 2 12 4l14 4q4 2 4 6v4H4Z', blue) + R(4, 36, 40, 6, 3, white) + L('M18 22l4-4M22 25l4-4'),
    flag: flagPole(P('M12 8q8-4 16 0t16 0v18q-8 4-16 0t-16 0Z', red)),
    checkered: flagPole(P('M12 8h30v20H12Z', white) + N('M12 8h7.5v5H12ZM27 8h7.5v5H27ZM19.5 13H27v5h-7.5ZM34.5 13H42v5h-7.5ZM12 18h7.5v5H12ZM27 18h7.5v5H27ZM19.5 23H27v5h-7.5ZM34.5 23H42v5h-7.5Z', K)),
    whiteflag: flagPole(P('M12 8q8-4 16 0t16 0v18q-8 4-16 0t-16 0Z', white)),
    flagGB: R(3, 10, 42, 28, 4, '#1F3F95') + L('M3 10l42 28M45 10L3 38', 7).replace('fill="none"', 'fill="none" stroke="#fff"') + L('M3 10l42 28M45 10L3 38', 2.5).replace('fill="none"', 'fill="none" stroke="#D7263D"') + N('M20 10h8v28h-8ZM3 20h42v8H3Z', white) + N('M22 10h4v28h-4ZM3 22h42v4H3Z', '#D7263D') + R(3, 10, 42, 28, 4, 'none'),
    flagPT: R(3, 10, 42, 28, 4, '#D7263D') + N('M7 10h12v28H7a4 4 0 0 1-4-4V14a4 4 0 0 1 4-4Z', '#1E8C45') + C(19, 24, 6, gold) + C(19, 24, 3, red) + R(3, 10, 42, 28, 4, 'none'),
    dice: R(6, 6, 36, 36, 8, white) + C(15, 15, 3.2, K) + C(24, 24, 3.2, K) + C(33, 33, 3.2, K) + C(33, 15, 3.2, red) + C(15, 33, 3.2, red) + H(13, 11, 4, 1.6),
    ticket: P('M4 14h40v6a4 4 0 0 0 0 8v6H4v-6a4 4 0 0 0 0-8Z', pink) + L('M32 14v20', 2).replace('fill="none"', 'fill="none" stroke-dasharray="3 3"') + star5(18, 24, 6, 2.6, yellow),
    hourglass: R(10, 4, 28, 5, 2, brown) + R(10, 39, 28, 5, 2, brown) + P('M13 9h22q0 10-9 15 9 5 9 15H13q0-10 9-15-9-5-9-15Z', '#E6DEFF') + N('M17 36h14q-2-6-7-8-5 2-7 8ZM19 14h10l-5 6Z', gold),
    stopwatch: C(24, 27, 17, white) + R(20, 3, 8, 6, 2, red) + L('M24 27V16M24 27l7 5', 3) + L('M36 12l3-3', 3),
    wheel: L('M14 44l10-20 10 20', 3.5) + C(24, 22, 18, white) + [0, 60, 120].map(a => L(`M24 4v36`, 2).replace('<path', `<path transform="rotate(${a} 24 22)"`)).join('') + [pink, blue, yellow, green, purple, orange].map((f, i) => C(24 + 18 * Math.cos(i * Math.PI / 3), 22 + 18 * Math.sin(i * Math.PI / 3), 4, f)).join('') + C(24, 22, 4, red),
    slot: R(5, 8, 38, 34, 6, red) + R(9, 14, 30, 16, 3, white) + T('7', 14.5, 27, 12, red) + T('7', 24, 27, 12, red) + T('7', 33.5, 27, 12, red) + L('M43 18h3v-8', 3) + C(46, 8, 3, yellow) + R(14, 34, 20, 4, 2, gold),
    chart: R(5, 5, 38, 38, 6, white) + L('M10 36l9-10 8 6 12-16', 4).replace('fill="none"', 'fill="none" stroke="#2FA35A"') + P('M33 14h7v7', '').replace('fill="none"', 'fill="none" stroke="#2FA35A" stroke-width="4"'),
    goggles: L('M4 22h4M40 22h4', 3) + R(6, 14, 36, 18, 9, cyan) + L('M24 18v10') + H(14, 19, 4, 2) + H(32, 19, 4, 2),
    gamepad: P('M10 14h28c6 0 9 8 9 16s-4 10-7 8l-6-6H14l-6 6c-3 2-7 0-7-8s3-16 9-16Z', purple) + L('M14 19v8M10 23h8', 3) + C(32, 21, 2.5, yellow) + C(37, 26, 2.5, pink),
    joystick: R(8, 32, 32, 12, 4, purple) + L('M24 32V14', 5) + C(24, 12, 8, red) + C(13, 38, 2.4, yellow) + H(21, 9, 3, 2),
    headphones: P('M8 30v-6a16 16 0 0 1 32 0v6', '').replace('fill="none"', 'fill="none" stroke-width="4"') + R(5, 26, 10, 16, 4, pink) + R(33, 26, 10, 16, 4, pink),
    battery: R(4, 14, 36, 20, 5, white) + R(40, 20, 4, 8, 2, white) + R(8, 18, 22, 12, 3, green) + P('M20 16l-4 9h6l-3 7', '').replace('fill="none"', 'fill="none" stroke="#FFD34D" stroke-width="2.5"'),
    tape: R(4, 10, 40, 28, 4, black) + R(10, 15, 28, 12, 3, white) + C(17, 21, 3.5, black) + C(31, 21, 3.5, black) + P('M12 38l4-6h16l4 6', grey),
    disc: C(24, 24, 19, '#E6DEFF') + C(24, 24, 5, '#140E28') + P('M24 8a16 16 0 0 1 14 8', '').replace('fill="none"', 'fill="none" stroke="#fff" stroke-width="3"') + H(14, 30, 3, 2),
    floppy: R(6, 6, 36, 36, 4, blue) + R(14, 6, 18, 12, 1, white) + R(26, 8, 4, 8, 1, K) + R(12, 26, 24, 16, 2, white),
    pager: R(5, 12, 38, 24, 5, black) + R(9, 16, 22, 10, 2, green) + C(36, 21, 2, red) + R(9, 29, 8, 3, 1, grey),
    keyboard: R(3, 12, 42, 24, 5, white) + N('M8 17h4v4H8ZM14 17h4v4h-4ZM20 17h4v4h-4ZM26 17h4v4h-4ZM32 17h4v4h-4ZM38 17h3v4h-3ZM10 23h4v4h-4ZM16 23h4v4h-4ZM22 23h4v4h-4ZM28 23h4v4h-4ZM34 23h4v4h-4ZM14 29h20v3H14Z', dgrey),
    piano: R(4, 8, 40, 32, 4, white) + L('M12 8v32M20 8v32M28 8v32M36 8v32', 2) + N('M10 8h4v18h-4ZM18 8h4v18h-4ZM26 8h4v18h-4ZM34 8h4v18h-4Z', K),
    knobs: R(4, 8, 40, 32, 5, black) + C(14, 20, 5, grey) + C(34, 20, 5, grey) + L('M14 20l2-4M34 20l-3-3', 2) + R(10, 30, 28, 4, 2, pink),
    camera: R(4, 14, 30, 22, 5, dgrey) + P('M34 20l10-6v20l-10-6Z', dgrey) + C(15, 25, 5, '#140E28') + C(29, 18, 2, red),
    bulb: P('M24 4a14 14 0 0 0-8 25v5h16v-5A14 14 0 0 0 24 4Z', yellow) + R(17, 34, 14, 4, 1.5, grey) + R(19, 38, 10, 5, 2, grey) + H(18, 12, 3, 4),
    link: R(4, 16, 22, 16, 8, 'none').replace('fill="none"', 'fill="none" stroke="#FFD34D" stroke-width="7"') + R(22, 16, 22, 16, 8, 'none').replace('fill="none"', 'fill="none" stroke="#FFD34D" stroke-width="7"'),
    search: C(20, 20, 13, cyan) + L('M30 30l12 12', 6) + H(15, 15, 4, 2.5),
    gear: P('M21 3h6l1 6 4 2 5-4 4 4-4 5 2 4 6 1v6l-6 1-2 4 4 5-4 4-5-4-4 2-1 6h-6l-1-6-4-2-5 4-4-4 4-5-2-4-6-1v-6l6-1 2-4-4-5 4-4 5 4 4-2Z', grey) + C(24, 24, 6, '#140E28'),
    puzzle: P('M8 12h10a4 4 0 1 1 8 0h10v10a4 4 0 1 0 0 8v10H26a4 4 0 1 0-8 0H8V30a4 4 0 1 1 0-8Z', green),
    disco: C(24, 26, 17, grey) + L('M7 26h34M24 9v34M11 16h26M11 36h26M16 11q-4 15 0 30M32 11q4 15 0 30', 1.4) + L('M24 2v7') + H(17, 19, 4, 3),
    frame: R(5, 7, 38, 34, 3, gold) + R(10, 12, 28, 24, 1, blue) + P('M10 36l9-12 7 8 4-4 8 8Z', green) + C(31, 18, 3, yellow),
    numbers: R(4, 4, 40, 40, 7, blue) + T('12', 24, 22, 14, white) + T('34', 24, 39, 14, white),
    puck: E(24, 32, 16, 7, black) + R(8, 22, 32, 10, 0, black).replace('rx="0"', '') + E(24, 22, 16, 7, '#3A3156'),
    hockey: L('M34 4L20 36h-12', 5).replace('fill="none"', 'fill="none" stroke="#B8743F" stroke-width="6"') + E(36, 38, 8, 4, black),
    pingpong: C(18, 18, 13, red) + R(24, 26, 6, 18, 3, brown, -45) + C(38, 10, 5, white),
    golf: L('M14 44V6', 3) + P('M14 6l20 7-20 7Z', red) + E(28, 42, 14, 3, green) + C(30, 38, 3.5, white),
    football: ball(white, P('M24 16l7 5-3 8h-8l-3-8Z', K) + L('M24 7v9M31 21l9-3M28 29l5 8M20 29l-5 8M17 21l-9-3')),
    basketball: ball(orange, L('M7 24h34M24 7v34M12 12q8 12 0 24M36 12q-8 12 0 24')),
    pawn: C(24, 13, 6, white) + P('M18 22h12l-3 4 4 12H17l4-12Z', white) + R(12, 38, 24, 6, 2, white),
    pawnB: C(24, 13, 6, black) + P('M18 22h12l-3 4 4 12H17l4-12Z', black) + R(12, 38, 24, 6, 2, black),
    joker: R(9, 4, 30, 40, 5, white) + P('M14 22l4-10 6 6 6-6 4 10Z', purple) + C(18, 12, 2, yellow) + C(30, 12, 2, yellow) + C(24, 30, 6, skin) + T('J', 13.5, 42, 7, red),
    spade: P(suit.s, black), heartS: P(suit.h, red), diamond: P(suit.d, red), club: P(suit.c, black),
    gift: R(6, 18, 36, 24, 3, red) + R(4, 12, 40, 8, 2, red) + R(21, 12, 6, 30, 1, yellow) + P('M24 12q-12-10-12-2t12 2q12 0 12-2t-12 2Z', yellow),
    bell: P('M24 5q12 2 12 18l4 12H8l4-12Q12 7 24 5Z', gold) + C(24, 40, 4, gold) + H(19, 14, 2.5, 4),
    money: P('M10 20q-4 20 14 22 18-2 14-22l-6-6h-16Z', '#C8A060') + P('M16 14l-4-8h24l-4 8Z', '#C8A060') + T('d', 24, 36, 16, dgreen),
    cash: R(4, 12, 40, 24, 4, '#7BE08A') + C(24, 24, 6, dgreen) + L('M10 18v12M38 18v12'),
    teddy: C(13, 12, 6, brown) + C(35, 12, 6, brown) + C(24, 22, 13, brown) + E(24, 26, 6, 4.5, cream) + C(19, 19, 1.8, K) + C(29, 19, 1.8, K) + E(24, 40, 12, 7, brown),
    bow: P('M24 22L6 10v24ZM24 22l18-12v24Z', pink) + C(24, 22, 5, pink) + L('M20 26l-4 14M28 26l4 14', 3),
    cap: P('M6 28a18 16 0 0 1 36 0Z', red) + P('M6 28h40q0 6-6 6H6Z', red) + C(24, 12, 2, white),
    balloon: E(24, 18, 13, 15, red) + P('M22 33h4l-2 3Z', red) + L('M24 36q-4 4 0 8') + H(19, 12, 3, 5),
    palette: P('M24 4C11 4 4 13 4 24s8 20 18 20c4 0 5-3 3-6s0-6 4-6h6c6 0 9-4 9-9C44 12 35 4 24 4Z', cream) + C(14, 22, 3.5, red) + C(18, 13, 3.5, yellow) + C(29, 12, 3.5, green) + C(36, 20, 3.5, blue),
    flask: P('M18 4h12M20 4v14L8 40q-1 4 3 4h26q4 0 3-4L28 18V4', '') + P('M20 4h8v14l12 22q1 4-3 4H11q-4 0-3-4l12-22Z', '#E6DEFF') + P('M13 32h22l4 8q1 4-3 4H12q-4 0-3-4Z', green),
    soap: R(6, 18, 36, 22, 9, pink) + C(14, 12, 4, '#E6F7FF') + C(24, 8, 3, '#E6F7FF') + C(32, 12, 5, '#E6F7FF') + H(16, 24, 6, 2),
    sponge: R(6, 12, 36, 26, 5, yellow) + R(6, 12, 36, 8, 4, green) + C(16, 28, 2, '#D9A93A') + C(28, 31, 2.5, '#D9A93A') + C(34, 25, 1.5, '#D9A93A'),
    atom: E(24, 24, 20, 8, 'none') + E(24, 24, 20, 8, 'none', 60) + E(24, 24, 20, 8, 'none', -60) + C(24, 24, 4, cyan),
    cart: L('M3 8h7l5 22h24l4-16H12', 3) + C(18, 38, 4, grey) + C(34, 38, 4, grey),
    target: C(24, 24, 19, red) + C(24, 24, 13, white) + C(24, 24, 7, red) + L('M24 24l16-16M34 8h6v6', 3),
    clock: C(24, 24, 19, white) + L('M24 12v12l8 5', 3),
    compass: C(24, 24, 19, white) + P('M30 14l-4 12-8 8 4-12Z', red) + C(24, 24, 2, K),
    map: P('M4 10l12-4 16 6 12-4v30l-12 4-16-6-12 4Z', cream) + L('M16 6v30M32 12v30') + L('M8 28q8-8 14 0t16-8', 2).replace('fill="none"', 'fill="none" stroke-dasharray="3 3" stroke="#FF5A5F"'),
    warning: P('M24 5l20 36H4Z', yellow) + L('M24 17v12', 4) + C(24, 35, 2.2, K),
    outbox: P('M4 26h12l3 6h10l3-6h12v14H4Z', blue) + L('M24 24V6M17 13l7-7 7 7', 3.5),
    cross: L('M10 10l28 28M38 10L10 38', 8).replace('fill="none"', 'fill="none" stroke="#FF5A5F"'),
    no: C(24, 24, 18, 'none').replace('fill="none"', 'fill="none" stroke="#FF5A5F" stroke-width="6"') + L('M11 11l26 26', 6).replace('fill="none"', 'fill="none" stroke="#FF5A5F"'),
    train: R(9, 6, 30, 32, 8, red) + R(13, 11, 22, 12, 3, cyan) + C(16, 30, 2.5, yellow) + C(32, 30, 2.5, yellow) + L('M14 38l-4 6M34 38l4 6'),
    car: P('M4 32v-6l6-2 6-8h14l8 8h6v8Z', red) + C(13, 33, 5, black) + C(35, 33, 5, black) + R(18, 18, 10, 6, 2, cyan),
    helmet: P('M6 30a18 18 0 0 1 36 0Z', '#5E7A3A') + R(3, 29, 42, 6, 3, '#5E7A3A') + L('M14 35q10 10 20 0'),
    bowarrow: P('M10 6q30 4 30 34', '').replace('fill="none"', 'fill="none" stroke="#B8743F" stroke-width="5"') + L('M10 6l30 34', 1.5) + L('M6 42L36 10', 3) + P('M36 10l-2 7 5-2Z', grey) + P('M6 42l2-6 4 4Z', red),
    trident: L('M24 44V10', 4) + P('M12 6v10q0 6 12 6t12-6V6l-4 4v6q0 2-8 2t-8-2v-6Z', gold) + P('M24 2l-3 8h6Z', gold),
    fleur: P('M24 4q-8 8 0 22 8-14 0-22ZM24 26q-14-12-18 0 2 6 10 4-4-6 8-4ZM24 26q14-12 18 0-2 6-10 4 4-6-8-4Z', gold) + R(14, 26, 20, 5, 2, gold) + L('M24 31v12', 4),
    nazar: C(24, 24, 18, '#2752C9') + C(24, 24, 12, white) + C(24, 24, 7, '#5CC8FF') + C(24, 24, 3.5, K),
    swirl: L('M24 24a3 3 0 1 1 3-3 7 7 0 1 1-10 6 11 11 0 1 1 16 8 15 15 0 1 1-6-30', 3.5).replace('fill="none"', 'fill="none" stroke="#5CF2FF"'),
    boom: P('M24 2l5 11 12-5-5 12 10 6-12 3 3 13-11-7-8 11-2-13-13 1 8-10-9-9 13-1Z', orange) + P('M24 12l3 7 7-2-3 7 5 3-7 2 1 7-6-4-5 6-1-7-7 1 5-6-5-5 7 0Z', yellow),
    infinity: L('M24 24c-4-6-8-9-12-9a9 9 0 0 0 0 18c4 0 8-3 12-9s8-9 12-9a9 9 0 0 1 0 18c-4 0-8-3-12-9Z', 5).replace('fill="none"', 'fill="none" stroke="#A98BFF"'),
    robot: L('M24 4v6', 3) + C(24, 4, 3, red) + R(8, 10, 32, 26, 8, grey) + R(13, 16, 22, 12, 5, '#2A2A5A') + C(19, 22, 2.6, cyan) + C(29, 22, 2.6, cyan) + R(4, 18, 4, 10, 2, grey) + R(40, 18, 4, 10, 2, grey) + R(16, 36, 16, 8, 3, grey),
    ghost: P('M8 44V22a16 16 0 0 1 32 0v22l-5-4-6 4-5-4-5 4-6-4Z', white) + E(18, 22, 2.6, 4, K) + E(30, 22, 2.6, 4, K) + E(24, 31, 3, 2.5, K),
    skull: P('M24 4C13 4 6 11 6 21c0 6 3 10 7 12v7h22v-7c4-2 7-6 7-12C42 11 35 4 24 4Z', white) + C(16, 21, 5, K) + C(32, 21, 5, K) + P('M24 27l-3 5h6Z', K) + L('M19 40v-6M24 40v-6M29 40v-6'),
    brain: P('M24 8c-3-4-12-4-13 3-6 1-8 8-4 12-3 5 1 11 6 11 1 5 9 7 11 2 2 5 10 3 11-2 5 0 9-6 6-11 4-4 2-11-4-12-1-7-10-7-13-3Z', '#FF9EBB') + L('M24 8v32M15 16q4 2 4 7M33 16q-4 2-4 7M12 28q5-1 7 3M36 28q-5-1-7 3', 2),
    bubble: C(24, 24, 17, 'rgba(160,220,255,.35)') + P('M14 16a12 12 0 0 1 10-6', '').replace('fill="none"', 'fill="none" stroke="#fff" stroke-width="3.5"') + C(31, 32, 2.5, white),
    brick: R(4, 8, 40, 32, 3, '#D2694A') + L('M4 18.5h40M4 29.5h40M18 8v10.5M32 18.5v11M14 29.5V40M30 8v10.5', 2),
    // shapes, signs & arrows
    playR: P('M14 7l26 17-26 17Z', white),
    playL: P('M34 7L8 24l26 17Z', white),
    up: arrow(0), right: arrow(90), down: arrow(180), left: arrow(270),
    rewind: P('M24 8v32L4 24ZM44 8v32L24 24Z', cyan),
    ffwd: P('M24 8v32l20-16ZM4 8v32l20-16Z', cyan),
    pause: R(10, 8, 10, 32, 3, white) + R(28, 8, 10, 32, 3, white),
    undo: L('M18 10L8 20l10 10M8 20h20a12 12 0 0 1 0 24h-6', 4.5).replace('fill="none"', 'fill="none" stroke="#5CF2FF"'),
    cycle: L('M38 18A15 15 0 0 0 10 16M10 30a15 15 0 0 0 28 2', 4.5).replace('fill="none"', 'fill="none" stroke="#5CF2FF"') + P('M40 8v12H28ZM8 40V28h12Z', cyan),
    tri: P('M8 12h32L24 38Z', red),
    ring: C(24, 24, 15, 'none').replace('fill="none"', 'fill="none" stroke="#FF5A5F" stroke-width="7"'),
    note: L('M18 36V10l20-5v24', 3) + E(13, 37, 6, 4.5, K) + E(33, 30, 6, 4.5, K),
    check: L('M8 25l10 10L40 12', 6).replace('fill="none"', 'fill="none" stroke="#5EDC7A"'),
  };
  I.redSq = sq(red); I.yellowSq = sq(yellow); I.greenSq = sq(green); I.blueSq = sq(blue); I.purpleSq = sq(purple);
  I.redDot = dot(red); I.yellowDot = dot(yellow); I.greenDot = dot(green); I.blueDot = dot(blue); I.whiteDot = dot(white); I.blackDot = dot(black);
  I.heartRed = heart(red); I.heartPink = heart(pink) + spark(38, 10, 4, white); I.heartBlack = heart(black);
  I.coin = coin(); I.party2 = P('M6 42L16 12l20 20Z', yellow) + L('M12 30l6 6M14 22l12 12') + spark(32, 10, 4, pink) + spark(40, 22, 3, blue) + C(26, 6, 2, green) + C(42, 34, 2, red);
  I.dropB = I.drop;

  // emoji -> sticker. Keys are compared with variation selectors removed.
  const M = {
    '🏆': 'trophy', '🔥': 'fire', '⭐': 'star', '🌟': 'stars', '💣': 'bomb', '👑': 'crown', '🎡': 'wheel', '▶': 'playR', '◀': 'playL',
    '⚔': 'swords', '🛡': 'shield', '🔒': 'lock', '⚡': 'bolt', '👥': 'people', '❤': 'heartRed', '♥': 'heartS', '✨': 'sparkle', '💫': 'sparkle',
    '🤖': 'robot', '🧨': 'dynamite', '🪙': 'coin', '🌌': 'galaxy', '💖': 'heartPink', '🖤': 'heartBlack', '📅': 'calendar', '📲': 'phone', '📱': 'phone',
    '📟': 'pager', '🔊': 'speaker', '🔇': 'mute', '📢': 'megaphone', '🌐': 'globe', '🌍': 'earth', '🏅': 'medal', '🥇': 'medal', '🎖': 'medal', '🥉': 'bronze',
    '📋': 'clipboard', '✏': 'pencil', '🧲': 'magnet', '👟': 'shoe', '🚩': 'flag', '🏁': 'checkered', '🏳': 'whiteflag', '🇬🇧': 'flagGB', '🇵🇹': 'flagPT',
    '🎲': 'dice', '💎': 'gem', '💠': 'gem', '🎟': 'ticket', '⏳': 'hourglass', '⌛': 'hourglass', '⏱': 'stopwatch', '⬆': 'up', '⬇': 'down', '⬅': 'left', '➡': 'right',
    '💰': 'money', '💸': 'cash', '💀': 'skull', '🫧': 'bubble', '🍒': 'cherry', '🧠': 'brain', '🕹': 'joystick', '🎮': 'gamepad', '😤': 'huff', '😎': 'cool',
    '🙂': 'smile', '🤔': 'think', '😭': 'cry', '🥳': 'party', '😇': 'angel', '😈': 'devil', '🤠': 'cowboy', '🧒': 'kid', '👨‍🍳': 'chef', '🧙': 'wizard', '🧛': 'vampire',
    '💡': 'bulb', '☀': 'sun', '🌞': 'sun', '🌅': 'sunrise', '☁': 'cloud', '🌧': 'rain', '❄': 'snow', '💨': 'wind', '🌪': 'tornado', '💧': 'drop', '🩸': 'blood',
    '🎰': 'slot', '🗝': 'key', '🔑': 'key', '♦': 'diamond', '♠': 'spade', '♣': 'club', '🃏': 'joker', '📈': 'chart', '🧰': 'toolbox', '🥽': 'goggles',
    '🎉': 'party2', '♾': 'infinity', '👾': 'invader', '🥙': 'kebab', '🌯': 'kebab', '🍟': 'fries', '🥤': 'cup', '🧃': 'juice', '🍖': 'meat', '🧄': 'garlic', '🌶': 'chilli',
    '🍩': 'donut', '🥚': 'egg', '🥔': 'potato', '🧈': 'butter', '🍄': 'mushroom',
    '🟩': 'greenSq', '🟨': 'yellowSq', '🟦': 'blueSq', '🟪': 'purpleSq', '🔴': 'redDot', '🟡': 'yellowDot', '🟢': 'greenDot', '🔵': 'blueDot', '⚪': 'whiteDot', '⚫': 'blackDot', '⭕': 'ring', '🔻': 'tri',
    '🪨': 'rock', '🌱': 'sprout', '🌿': 'herb', '🌻': 'flower', '🌵': 'cactus', '🌴': 'palm', '🪵': 'log', '🏔': 'mountain', '🌋': 'volcano', '🌆': 'city', '🏛': 'temple', '🏚': 'house', '🏭': 'factory', '🪦': 'grave', '🚪': 'door',
    '🍓': 'strawberry', '🍊': 'orange', '🍇': 'grapes', '🍉': 'melon', '🍑': 'peach', '🍋': 'lemon', '🍎': 'apple', '🍏': 'gapple', '🍍': 'pineapple', '🍈': 'cantaloupe', '🫐': 'blueberry',
    '🌀': 'swirl', '🪐': 'planet', '🔨': 'hammer', '🪛': 'driver', '⛏': 'pick', '🎯': 'target', '🧸': 'teddy', '🔎': 'search', '🔍': 'search', '🔭': 'telescope', '👉': 'point', '✌': 'peace', '🧤': 'glove',
    '🔗': 'link', '☄': 'comet', '🌠': 'comet', '👻': 'ghost', '📼': 'tape', '💿': 'disc', '📀': 'disc', '💾': 'floppy', '🔋': 'battery', '🧱': 'brick', '🔢': 'numbers', '💥': 'boom',
    '🌙': 'moon', '🌕': 'fullmoon', '🌑': 'newmoon', '🪄': 'wand', '🧼': 'soap', '🧽': 'sponge', '🧪': 'flask', '⚛': 'atom', '⛳': 'golf', '❌': 'cross', '🚫': 'no', '✕': 'cross',
    '⚽': 'football', '🏀': 'basketball', '🏒': 'hockey', '🏓': 'pingpong', '♟': 'pawn', '🦾': 'arm', '🧭': 'compass', '🗺': 'map', '💯': 'hundred', '🦉': 'owl', '🧢': 'cap', '🎀': 'bow',
    '👽': 'alien', '🛸': 'ufo', '🐸': 'frog', '🦊': 'fox', '🐼': 'panda', '🐙': 'octopus', '🦄': 'unicorn', '🐲': 'dragon', '🐉': 'dragon', '🐐': 'goat', '🦁': 'lion', '🦅': 'eagle', '🦇': 'bat',
    '🐍': 'snake', '🐥': 'chick', '🪼': 'jelly', '🦖': 'dino', '🦷': 'tooth', '🗡': 'sword', '🔪': 'knife', '⏩': 'ffwd', '⏪': 'rewind', '⏸': 'pause', '↩': 'undo', '🔄': 'cycle', '🔁': 'cycle',
    '🎧': 'headphones', '🧩': 'puzzle', '🪩': 'disco', '🖼': 'frame', '🎨': 'palette', '👀': 'eyes', '🎛': 'knobs', '🎈': 'balloon', '⌨': 'keyboard', '🏃': 'runner', '🕳': 'hole',
    '📹': 'camera', '🚀': 'rocket', '❄️': 'snow', '🛒': 'cart', '🎹': 'piano', '🏹': 'bowarrow', '🚇': 'train', '🪖': 'helmet', '🎁': 'gift', '🔔': 'bell', '⚠': 'warning', '📤': 'outbox',
    '🏎': 'car', '🔱': 'trident', '⚜': 'fleur', '🧿': 'nazar', '🧑‍🚀': 'astronaut', '🛰': 'satellite', '⚙': 'gear',
  };
  const norm = s => s.replace(/[︎️]/g, '');
  const MAP = {}; for (const k in M) MAP[norm(k)] = M[k];
  // the white edge round every sticker is a filter, so lines and odd shapes get it too
  const EDGE = '<filter id="dcEdge" x="-20%" y="-20%" width="140%" height="140%"><feMorphology in="SourceAlpha" operator="dilate" radius="1.8" result="d"/><feFlood flood-color="#fff"/><feComposite in2="d" operator="in"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>';
  const svgOf = (name, edge = true) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-3 -3 54 54">${edge ? `<defs>${EDGE}</defs>` : ''}<g${edge ? ' filter="url(#dcEdge)"' : ''} stroke="${K}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">${I[name] || I.blueDot}</g></svg>`;
  // fallback: an unknown emoji gets a plain sticker dot so it never shows as a system emoji
  const nameOf = e => MAP[norm(e)] || MAP[norm(e).replace(/[\u{1F3FB}-\u{1F3FF}]/gu, '')] || MAP[[...norm(e)][0]] || 'blueDot';
  window.DCI = { I, MAP, svgOf, nameOf, norm };
})();

// Draw every emoji as its sticker: page text becomes <img> stickers, canvas fillText draws them too.
// Only characters that would show as colour emoji are swapped; text symbols (▶ ♠ ♟ ✓) stay text.
(() => {
  const { svgOf, nameOf } = window.DCI;
  const SRC = '\\p{RI}\\p{RI}|(?:\\p{Emoji_Presentation}|\\p{Extended_Pictographic}\\uFE0F|[\\u23F1\\u2600\\u23F8])\\uFE0F?[\\u{1F3FB}-\\u{1F3FF}]?(?:\\u200D\\p{Extended_Pictographic}\\uFE0F?)*';
  const RE = new RegExp(SRC, 'gu'), HAS = new RegExp(SRC, 'u');
  const urls = {}, imgs = {};
  const url = e => { const n = nameOf(e); return urls[n] || (urls[n] = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgOf(n))); };
  const img = e => { const u = url(e); let i = imgs[u]; if (!i) { i = imgs[u] = new Image(); i.decoding = 'async'; i.src = u; } return i; };
  const ready = list => Promise.all([...list].map(e => { const i = img(e); return i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }); }));
  const split = t => { const out = []; let last = 0; for (const m of t.matchAll(RE)) { if (m.index > last) out.push([0, t.slice(last, m.index)]); out.push([1, m[0]]); last = m.index + m[0].length; } if (last < t.length) out.push([0, t.slice(last)]); return out; };
  const strip = t => t.replace(RE, '').replace(/\s{2,}/g, ' ').trim();
  Object.assign(window.DCI, { RE, HAS, url, img, ready, split, strip });

  // ---- page ----
  const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'OPTION', 'SELECT', 'TITLE', 'NOSCRIPT', 'CANVAS']);
  const sticker = e => { const i = document.createElement('img'); i.className = 'dci'; i.src = url(e); i.alt = e; i.draggable = false; return i; };
  const doText = n => {
    const t = n.nodeValue, p = n.parentNode; if (!t || !p || SKIP.has(p.nodeName) || p.closest?.('svg') || !HAS.test(t)) return;
    const f = document.createDocumentFragment();
    for (const [isE, s] of split(t)) f.appendChild(isE ? sticker(s) : document.createTextNode(s));
    p.replaceChild(f, n);
  };
  const ATTR = ['placeholder', 'title', 'aria-label'];
  const doAttrs = el => { for (const a of ATTR) { const v = el.getAttribute?.(a); if (v && HAS.test(v)) el.setAttribute(a, strip(v)); } };
  const walk = root => {
    if (root.nodeType === 3) return doText(root);
    if (root.nodeType !== 1 || SKIP.has(root.nodeName) && root.nodeName !== 'SELECT') {
      if (root.nodeName === 'OPTION' || root.nodeName === 'SELECT') root.querySelectorAll?.('option').forEach(o => { if (HAS.test(o.text)) o.text = strip(o.text); });
      return;
    }
    doAttrs(root); root.querySelectorAll('[placeholder],[title],[aria-label]').forEach(doAttrs);
    root.querySelectorAll('option').forEach(o => { if (HAS.test(o.text)) o.text = strip(o.text); });
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = [];
    while (w.nextNode()) if (HAS.test(w.currentNode.nodeValue)) list.push(w.currentNode);
    list.forEach(doText);
  };
  let queue = new Set(), busy = false;
  const flush = () => { busy = false; const q = queue; queue = new Set(); q.forEach(n => n.isConnected && walk(n)); if (HAS.test(document.title)) document.title = strip(document.title); };
  const mo = new MutationObserver(ms => {
    for (const m of ms) {
      if (m.type === 'characterData') queue.add(m.target);
      else if (m.type === 'attributes') queue.add(m.target);
      else m.addedNodes.forEach(n => { if (n.nodeType === 3 || n.nodeType === 1 && n.className !== 'dci') queue.add(n); });
    }
    if (!busy && queue.size) { busy = true; queueMicrotask(flush); }
  });
  const start = () => { walk(document.body); mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR }); };
  // after the rest of the page script (the PT translator matches the original text first)
  document.body ? setTimeout(start) : document.addEventListener('DOMContentLoaded', () => setTimeout(start));
  const css = document.createElement('style');
  css.textContent = 'img.dci{display:inline-block;width:1.2em;height:1.2em;vertical-align:-.22em;margin:0 .02em;object-fit:contain;pointer-events:none;-webkit-user-drag:none}';
  document.head.appendChild(css);

  // ---- canvas ----
  const patch = proto => {
    if (!proto || proto.__dci) return; proto.__dci = 1;
    const fill = proto.fillText, stroke = proto.strokeText, measure = proto.measureText;
    const draw = function (orig, isFill, t, x, y, mw) {
      t = String(t);
      if (!HAS.test(t)) return mw === undefined ? orig.call(this, t, x, y) : orig.call(this, t, x, y, mw);
      const size = +(/([\d.]+)px/.exec(this.font) || [0, 10])[1], parts = split(t);
      const ws = parts.map(([, s]) => measure.call(this, s).width), total = ws.reduce((a, b) => a + b, 0);
      const al = this.textAlign, bl = this.textBaseline, rtl = this.direction === 'rtl';
      let cx = al === 'center' ? x - total / 2 : al === 'right' || al === 'end' && !rtl || al === 'start' && rtl ? x - total : x;
      const mid = bl === 'middle' ? y : bl === 'top' || bl === 'hanging' ? y + size / 2 : bl === 'bottom' || bl === 'ideographic' ? y - size / 2 : y - size * .35;
      this.textAlign = 'left';
      parts.forEach(([isE, s], i) => {
        if (!isE) orig.call(this, s, cx, y);
        else if (isFill) { const im = img(s), sz = size * 1.12; if (im.complete && im.naturalWidth) this.drawImage(im, cx + ws[i] / 2 - sz / 2, mid - sz / 2, sz, sz); }
        cx += ws[i];
      });
      this.textAlign = al;
    };
    proto.fillText = function (t, x, y, mw) { draw.call(this, fill, true, t, x, y, mw); };
    proto.strokeText = function (t, x, y, mw) { draw.call(this, stroke, false, t, x, y, mw); };
  };
  patch(window.CanvasRenderingContext2D?.prototype);
  patch(window.OffscreenCanvasRenderingContext2D?.prototype);
})();
