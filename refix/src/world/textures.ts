import * as THREE from 'three';

const rand = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

/** Tileable value noise, 0..1. fx/fy are the base lattice sizes, so unequal values give streaks. */
function noise(n: number, fx: number, fy: number, oct: number, seed: number) {
  const out = new Float32Array(n * n), r = rand(seed);
  let amp = 1, sum = 0;
  for (let o = 0; o < oct; o++, fx *= 2, fy *= 2, amp *= 0.55) {
    const g = new Float32Array(fx * fy).map(r);
    sum += amp;
    for (let y = 0; y < n; y++) {
      const v = (y / n) * fy, y0 = Math.floor(v), ty = v - y0, sy = ty * ty * (3 - 2 * ty);
      const a = (y0 % fy) * fx, b = ((y0 + 1) % fy) * fx;
      for (let x = 0; x < n; x++) {
        const u = (x / n) * fx, x0 = Math.floor(u), tx = u - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % fx;
        const p = g[a + x0] + (g[a + x1] - g[a + x0]) * sx, q = g[b + x0] + (g[b + x1] - g[b + x0]) * sx;
        out[y * n + x] += (p + (q - p) * sy) * amp;
      }
    }
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return out;
}

function fromPixels(n: number, f: (i: number) => [number, number, number], srgb: boolean) {
  const data = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) { const c = f(i); data[i * 4] = c[0]; data[i * 4 + 1] = c[1]; data[i * 4 + 2] = c[2]; data[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(data, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function normalFrom(h: Float32Array, n: number, k: number) {
  return fromPixels(n, i => {
    const x = i % n, y = (i / n) | 0;
    const dx = (h[y * n + ((x + 1) % n)] - h[y * n + ((x + n - 1) % n)]) * k, dy = (h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x]) * k;
    const l = 1 / Math.hypot(dx, dy, 1);
    return [(-dx * l * 0.5 + 0.5) * 255, (-dy * l * 0.5 + 0.5) * 255, (l * 0.5 + 0.5) * 255];
  }, false);
}

const clamp = (v: number) => Math.max(0, Math.min(255, v));

export function concrete(base: [number, number, number], contrast: number, seed: number, polished = false) {
  const n = 512, big = noise(n, 3, 3, 6, seed), fine = noise(n, 90, 90, 2, seed + 7), r = rand(seed + 3);
  const h = new Float32Array(n * n);
  for (let i = 0; i < h.length; i++) h[i] = big[i] * 0.7 + fine[i] * 0.3;
  if (!polished) for (let k = 0; k < 70; k++) { // air holes left by the formwork
    const cx = r() * n, cy = r() * n, rad = 0.8 + r() * r() * 3.4;
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) {
      const d = Math.hypot(x, y); if (d > rad) continue;
      h[((Math.floor(cy) + y + n) % n) * n + ((Math.floor(cx) + x + n) % n)] -= 0.32 * (1 - d / rad) + 0.08;
    }
  }
  return {
    map: fromPixels(n, i => { const v = (h[i] - 0.5) * contrast; return [clamp(base[0] + v), clamp(base[1] + v), clamp(base[2] + v * 0.96)]; }, true),
    normalMap: normalFrom(h, n, polished ? 1.2 : 4),
    roughnessMap: fromPixels(n, i => { const v = clamp((polished ? 95 : 205) + (big[i] - 0.5) * (polished ? 260 : 90)); return [v, v, v]; }, false),
  };
}

export function brushed(seed: number) {
  const n = 256, h = noise(n, 3, 128, 2, seed);
  return {
    normalMap: normalFrom(h, n, 0.7),
    roughnessMap: fromPixels(n, i => { const v = clamp(88 + (h[i] - 0.5) * 130); return [v, v, v]; }, false),
  };
}

export function grain(seed: number, k: number) {
  return normalFrom(noise(256, 100, 100, 2, seed), 256, k);
}

export function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  draw(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return Object.assign(t, { redraw: (f: (g: CanvasRenderingContext2D) => void) => { f(g); t.needsUpdate = true; } });
}
export type LiveTexture = ReturnType<typeof canvasTexture>;

/** Main board artwork. */
export function pcb(w: number, l: number, seed: number) {
  const k = 12, r = rand(seed);
  return canvasTexture(w * k, l * k, g => {
    g.fillStyle = '#10201f'; g.fillRect(0, 0, w * k, l * k);
    g.lineWidth = 1.6;
    for (let i = 0; i < 90; i++) { // traces, 45 degree corners only
      g.strokeStyle = r() > 0.5 ? '#1b3734' : '#17302e';
      let x = r() * w * k, y = r() * l * k;
      g.beginPath(); g.moveTo(x, y);
      for (let s = 0; s < 4; s++) {
        const a = Math.floor(r() * 8) * Math.PI / 4, d = 12 + r() * 70;
        x += Math.cos(a) * d; y += Math.sin(a) * d; g.lineTo(x, y);
      }
      g.stroke();
    }
    for (let i = 0; i < 160; i++) { g.fillStyle = '#7d6b3c'; g.beginPath(); g.arc(r() * w * k, r() * l * k, 1.6, 0, 7); g.fill(); }
    for (let i = 0; i < 70; i++) { // passives
      const x = r() * w * k, y = r() * l * k, v = r() > 0.5, a = v ? 7 : 13, b = v ? 13 : 7;
      g.fillStyle = '#a5a49c'; g.fillRect(x, y, a, b);
      g.fillStyle = r() > 0.4 ? '#4d3b2b' : '#161616'; v ? g.fillRect(x, y + 3.5, a, b - 7) : g.fillRect(x + 3.5, y, a - 7, b);
    }
    g.strokeStyle = '#7d6b3c'; g.lineWidth = 7; g.strokeRect(3, 3, w * k - 6, l * k - 6);
  });
}
