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

/** Irregular stones from a jittered grid. `tone` colours each stone. */
export function stones(nx: number, ny: number, joint: number, seed: number, tone: (r: number, u: number, v: number) => [number, number, number], jitter = 0.7) {
  const n = 512, r = rand(seed), px: number[] = [], py: number[] = [], cr: number[] = [];
  for (let i = 0; i < nx * ny; i++) { px.push(0.5 + (r() - 0.5) * jitter); py.push(0.5 + (r() - 0.5) * jitter); cr.push(r()); }
  const h = new Float32Array(n * n), col = new Uint8Array(n * n * 3), grit = noise(n, 60, 60, 2, seed + 1);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = (x / n) * nx, v = (y / n) * ny, cx = Math.floor(u), cy = Math.floor(v);
    let a = 9, b = 9, id = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const k = ((cy + j + ny) % ny) * nx + ((cx + i + nx) % nx);
      const d = Math.max(Math.abs(cx + i + px[k] - u), Math.abs(cy + j + py[k] - v)) * 0.65 + Math.hypot(cx + i + px[k] - u, cy + j + py[k] - v) * 0.35;
      if (d < a) { b = a; a = d; id = k; } else if (d < b) b = d;
    }
    const o = y * n + x, e = Math.min(1, Math.max(0, (b - a - joint) / 0.16)), g = grit[o] - 0.5;
    h[o] = e * 0.6 + g * 0.16 * e;
    const c = tone(cr[id], ((id % nx) + 0.5) / nx, (Math.floor(id / nx) + 0.5) / ny);
    for (let q = 0; q < 3; q++) col[o * 3 + q] = clamp((c[q] + g * 34) * (0.3 + 0.7 * Math.min(1, e * 1.5)));
  }
  return {
    map: fromPixels(n, i => [col[i * 3], col[i * 3 + 1], col[i * 3 + 2]], true), normalMap: normalFrom(h, n, 3.2),
    roughnessMap: fromPixels(n, i => { const v = clamp(225 - h[i] * 90); return [v, v, v]; }, false),
  };
}

export function wood(a: [number, number, number], b: [number, number, number], seed: number, planks = 0) {
  const n = 512, wave = noise(n, 2, 5, 3, seed), fine = noise(n, 4, 128, 2, seed + 4), h = new Float32Array(n * n), r = rand(seed), off = Array.from({ length: 16 }, r);
  const t = new Float32Array(n * n);
  for (let i = 0; i < h.length; i++) {
    const x = i % n, y = (i / n) | 0, p = planks ? Math.floor((y / n) * planks) : 0, f = planks ? ((y / n) * planks) % 1 : 0.5;
    const ring = 0.5 + 0.5 * Math.sin((wave[i] * 9 + (y / n) * (planks ? 0 : 7) + off[p] * 9) * 5.2);
    const edge = planks && (f < 0.02 || Math.abs(x / n - off[p]) < 0.003) ? 1 : 0;
    t[i] = ring * 0.45 + fine[i] * 0.55 + (planks ? (off[p + 5] - 0.5) * 0.35 : 0);
    h[i] = fine[i] * 0.3 - edge;
    if (edge) t[i] = -0.7;
  }
  return {
    map: fromPixels(n, i => [0, 1, 2].map(q => clamp(a[q] + (b[q] - a[q]) * t[i])) as [number, number, number], true),
    normalMap: normalFrom(h, n, 1.6), roughnessMap: fromPixels(n, i => { const v = clamp(120 + fine[i] * 90); return [v, v, v]; }, false),
  };
}

/** Glazed wall tiles, four to a repeat. */
export function azulejo(ground: string, ink: string, second: string) {
  const t = canvasTexture(512, 512, g => {
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      g.save(); g.translate(i * 256 + 128, j * 256 + 128); g.fillStyle = ground; g.fillRect(-128, -128, 256, 256);
      g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 7;
      for (let k = 0; k < 4; k++) {
        g.rotate(Math.PI / 2);
        g.beginPath(); g.arc(-128, -128, 92, 0, Math.PI / 2); g.stroke(); g.beginPath(); g.arc(-128, -128, 66, 0, Math.PI / 2); g.stroke();
        g.fillStyle = second; g.beginPath(); g.ellipse(0, -48, 15, 38, 0, 0, 7); g.fill();
        g.fillStyle = ink; g.beginPath(); g.ellipse(40, -40, 7, 24, Math.PI / 4, 0, 7); g.fill();
        g.beginPath(); g.arc(-128, -128, 30, 0, Math.PI / 2); g.lineTo(-128, -128); g.fill();
      }
      g.fillStyle = ground; g.beginPath(); g.arc(0, 0, 13, 0, 7); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(70,70,64,.55)'; g.lineWidth = 3; g.strokeRect(-128, -128, 256, 256); g.restore();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
