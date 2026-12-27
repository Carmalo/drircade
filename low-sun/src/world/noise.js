// Seeded random + value noise shared by the world builder and the texture generator.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const h2 = (x, y) => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
export function vnoise(x, y, per = 0) {
  // 0..1, tiles every `per` cells when per > 0
  const xi = Math.floor(x),
    yi = Math.floor(y),
    fx = x - xi,
    fy = y - yi,
    u = fx * fx * (3 - 2 * fx),
    v = fy * fy * (3 - 2 * fy);
  const w = per ? n => ((n % per) + per) % per : n => n;
  const a = h2(w(xi), w(yi)),
    b = h2(w(xi + 1), w(yi)),
    c = h2(w(xi), w(yi + 1)),
    d = h2(w(xi + 1), w(yi + 1));
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, oct = 4, per = 0) {
  let s = 0,
    a = 0.5,
    n = 0;
  for (let i = 0; i < oct; i++) {
    s += a * vnoise(x, y, per);
    n += a;
    a *= 0.5;
    x = x * 2 + (per ? 0 : 17.3);
    y = y * 2 + (per ? 0 : 9.1);
    per *= 2;
  }
  return s / n;
}
export const ridge = (x, y, oct = 4) => {
  let s = 0,
    a = 0.5,
    n = 0;
  for (let i = 0; i < oct; i++) {
    const v = 1 - Math.abs(vnoise(x, y) * 2 - 1);
    s += a * v * v;
    n += a;
    a *= 0.5;
    x = x * 2.03 + 11;
    y = y * 2.03 + 5;
  }
  return s / n;
};
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => {
  v = clamp((v - a) / (b - a), 0, 1);
  return v * v * (3 - 2 * v);
};
export const angDiff = (a, b) => {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};
