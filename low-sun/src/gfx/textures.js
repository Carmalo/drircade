// Effect 1-2: noise, asphalt and rock textures, all generated here. Everything tiles seamlessly.
import * as THREE from 'three';
import { fbm, vnoise, ridge, rng } from '../world/noise.js';
const tex = (data, n, aniso = 8) => { const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t; };
function normalMap(h, n, k) { // rgb normal, a height
  const d = new Uint8Array(n * n * 4), g = (x, y) => h[((y + n) % n) * n + (x + n) % n];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const dx = (g(x - 1, y) - g(x + 1, y)) * k, dy = (g(x, y - 1) - g(x, y + 1)) * k, l = 1 / Math.hypot(dx, dy, 1), o = (y * n + x) * 4; d[o] = 127.5 + 127.5 * dx * l; d[o + 1] = 127.5 + 127.5 * dy * l; d[o + 2] = 127.5 + 127.5 * l; d[o + 3] = 255 * Math.min(1, Math.max(0, g(x, y))); }
  return d;
}
function cells(n, count, seed) { // tiling jittered grid -> distance to nearest and second nearest point
  const r = rng(seed), px = [], py = []; for (let i = 0; i < count * count; i++) { px.push(r()); py.push(r()); } const s = count / n;
  return (x, y) => { const fx = x * s, fy = y * s, cx = Math.floor(fx), cy = Math.floor(fy); let a = 9, b = 9; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const gx = cx + i, gy = cy + j, k = ((gy % count + count) % count) * count + (gx % count + count) % count, d = (gx + px[k] - fx) ** 2 + (gy + py[k] - fy) ** 2; if (d < a) { b = a; a = d; } else if (d < b) b = d; } return [Math.sqrt(a), Math.sqrt(b)]; };
}
export function makeTextures(aniso) {
  const N = 256, noise = new Uint8Array(N * N * 4), r = rng(5);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (y * N + x) * 4, u = x / N, v = y / N; const st = c => Math.min(255, Math.max(0, ((c - .5) * 1.7 + .5) * 255)); noise[o] = st(fbm(u * 5, v * 5, 5, 5)); noise[o + 1] = st(fbm(u * 32, v * 32, 3, 32) * .7 + r() * .3); noise[o + 2] = st(fbm(u * 9 + 40, v * 9, 4, 9)); noise[o + 3] = st(ridge(u * 6, v * 6, 1)); }
  const n = 512, a = new Float32Array(n * n), big = cells(n, 5, 11), mid = cells(n, 11, 21), st1 = cells(n, 64, 31), st2 = cells(n, 110, 41);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n, wx = x + (vnoise(u * 24, v * 24, 24) - .5) * 26 + (vnoise(u * 80, v * 80, 80) - .5) * 9, wy = y + (vnoise(u * 24 + 7, v * 24, 24) - .5) * 26 + (vnoise(u * 80, v * 80 + 9, 80) - .5) * 9;
    const c1 = big(wx, wy), c2 = mid(wx, wy), mask = vnoise(u * 6 + 3, v * 6, 6), mask2 = vnoise(u * 5, v * 5 + 8, 5);
    const crack = Math.max((1 - Math.min(1, (c1[1] - c1[0]) * 26)) * Math.min(1, Math.max(0, (mask - .38) * 5)), (1 - Math.min(1, (c2[1] - c2[0]) * 15)) * Math.min(1, Math.max(0, (mask2 - .58) * 6)) * .8);
    const s = st1(x, y), t = st2(x, y); a[y * n + x] = .55 + .22 * (1 - Math.min(1, s[0] * 1.5)) + .13 * (1 - Math.min(1, t[0] * 1.5)) - .26 * crack + .06 * (vnoise(u * 40, v * 40, 40) - .5);
  }
  const b = new Float32Array(n * n); const pl = cells(n, 7, 71);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n, w = (vnoise(u * 8, v * 8, 8) - .5) * 60, c = pl(x + w, y + w * .6); b[y * n + x] = .25 + .4 * Math.min(1, (c[1] - c[0]) * 2.2) + .35 * fbm(u * 10, v * 10, 5, 10) - .12 * (1 - Math.min(1, (c[1] - c[0]) * 14)); }
  const s2 = new Float32Array(n * n), peb = cells(n, 46, 81), peb2 = cells(n, 90, 91);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n, p = peb(x, y), q = peb2(x, y), m = vnoise(u * 9, v * 9, 9); s2[y * n + x] = .2 + .45 * fbm(u * 14, v * 14, 5, 14) + .3 * Math.max(0, .75 - p[0] * 1.6) * (m > .45 ? 1 : .25) + .16 * Math.max(0, .8 - q[0] * 1.6); }
  return { soil: tex(normalMap(s2, n, 5), n, aniso), noise: tex(noise, N, 2), asphalt: tex(normalMap(a, n, 3.4), n, aniso), rock: tex(normalMap(b, n, 7), n, aniso) };
}
