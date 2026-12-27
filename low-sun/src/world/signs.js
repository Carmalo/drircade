// Painted signs. One canvas holds every billboard, shop sign and banner; props pick their piece by name.
import * as THREE from 'three';

const W = 1024;
const H = 1280;
const BLUE = '#1b4c9c';
const INK = '#14213a';
const YELLOW = '#f4b41a';
const WHITE = '#f3f3ec';
const RED = '#c2402a';

// name: [x, y, w, h]
const CELLS = {
  bifanas: [0, 0, 512, 204],
  gelados: [512, 0, 512, 204],
  pneus: [0, 204, 512, 204],
  vende: [512, 204, 512, 204],
  cafe: [0, 408, 512, 204],
  oficina: [512, 408, 512, 204],
  peixe: [0, 612, 512, 204],
  drircade: [512, 612, 512, 204],
  start: [0, 816, 1024, 130],
  fuel: [0, 946, 256, 334],
  km: [256, 946, 160, 220],
  cafeDoor: [416, 946, 400, 110],
  open: [416, 1056, 200, 110],
};
export const BILLS = ['bifanas', 'gelados', 'pneus', 'vende', 'cafe', 'oficina', 'peixe', 'drircade'];

const PAINT = {
  bifanas(g, w, h) {
    fill(g, YELLOW, w, h);
    text(g, 'BIFANAS', 24, 96, 88, INK, 128);
    text(g, 'com mostarda a sério', 28, 140, 27, INK, 100, 600);
    g.fillStyle = RED;
    g.beginPath();
    g.arc(430, 140, 48, 0, 7);
    g.fill();
    text(g, '2€', 393, 160, 52, WHITE, 90);
  },
  gelados(g, w, h) {
    fill(g, WHITE, w, h);
    g.fillStyle = BLUE;
    g.fillRect(0, h - 46, w, 46);
    text(g, 'Gelados', 24, 112, 92, BLUE, 118);
    text(g, 'na bomba, a 200 m', 26, h - 14, 27, WHITE, 100, 600);
    // a lolly with a bite out of it
    g.save();
    g.translate(446, 78);
    g.rotate(0.22);
    g.fillStyle = '#d9a066';
    g.fillRect(-6, 40, 12, 40);
    g.fillStyle = RED;
    g.beginPath();
    g.roundRect(-25, -52, 50, 96, 24);
    g.fill();
    g.fillStyle = WHITE;
    g.beginPath();
    g.arc(26, -46, 17, 0, 7);
    g.fill();
    g.restore();
  },
  pneus(g, w, h) {
    fill(g, INK, w, h);
    g.lineWidth = 34;
    g.strokeStyle = '#2b3a58';
    g.beginPath();
    g.arc(436, 104, 72, 0, 7);
    g.stroke();
    g.lineWidth = 5;
    g.strokeStyle = WHITE;
    g.beginPath();
    g.arc(436, 104, 50, 0, 7);
    g.stroke();
    text(g, 'PNEUS', 24, 92, 82, WHITE, 125);
    text(g, 'DO TÓ', 24, 168, 70, YELLOW, 125);
  },
  vende(g, w, h) {
    fill(g, WHITE, w, h);
    g.strokeStyle = RED;
    g.lineWidth = 12;
    g.strokeRect(14, 14, w - 28, h - 28);
    text(g, 'VENDE-SE', 40, 104, 84, RED, 92);
    text(g, 'falar com o Zé no café', 42, 158, 32, INK, 95, 600);
  },
  cafe(g, w, h) {
    fill(g, BLUE, w, h);
    text(g, 'Café Central', 26, 100, 66, WHITE, 100);
    text(g, 'bica, tosta mista, WC', 28, 150, 29, YELLOW, 100, 600);
    g.fillStyle = YELLOW;
    g.beginPath();
    g.moveTo(420, 122);
    g.lineTo(466, 122);
    g.lineTo(466, 106);
    g.lineTo(496, 138);
    g.lineTo(466, 170);
    g.lineTo(466, 154);
    g.lineTo(420, 154);
    g.fill();
  },
  oficina(g, w, h) {
    fill(g, '#d8dcd6', w, h);
    g.fillStyle = RED;
    g.fillRect(0, 0, w, 58);
    text(g, 'OFICINA', 24, 45, 44, WHITE, 140);
    text(g, 'Nando & Filho', 24, 124, 56, INK, 90);
    text(g, 'chapa, pintura, conversa', 26, 172, 29, INK, 95, 600);
  },
  peixe(g, w, h) {
    fill(g, '#2f7f86', w, h);
    text(g, 'PEIXE', 24, 96, 84, WHITE, 130);
    text(g, 'FRESCO', 24, 172, 72, WHITE, 112);
    g.fillStyle = WHITE;
    g.beginPath();
    g.ellipse(428, 126, 50, 21, 0, 0, 7);
    g.moveTo(472, 126);
    g.lineTo(500, 104);
    g.lineTo(500, 148);
    g.fill();
    g.fillStyle = '#2f7f86';
    g.beginPath();
    g.arc(398, 121, 4, 0, 7);
    g.fill();
  },
  drircade(g, w, h) {
    fill(g, YELLOW, w, h);
    text(g, 'drircade', 24, 112, 92, BLUE, 118);
    text(g, 'jogos grátis, todos os dias', 28, 162, 31, INK, 95, 600);
  },
  start(g, w, h) {
    fill(g, BLUE, w, h);
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 4; j++) {
        g.fillStyle = (i + j) % 2 ? WHITE : INK;
        g.fillRect(i * 16, j * 32.5, 16, 32.5);
        g.fillRect(w - 128 + i * 16, j * 32.5, 16, 32.5);
      }
    text(g, 'PARTIDA', 262, 96, 92, WHITE, 140);
  },
  fuel(g, w, h) {
    fill(g, BLUE, w, h);
    text(g, 'Bomba', 20, 56, 44, WHITE, 120);
    for (const [i, [n, p]] of [
      ['Gasóleo', '1,579'],
      ['Sem chumbo', '1,689'],
      ['Nitro', '9,990'],
    ].entries()) {
      const y = 78 + i * 84;
      g.fillStyle = WHITE;
      g.fillRect(16, y, w - 32, 74);
      text(g, n, 26, y + 25, 20, INK, 100, 600);
      text(g, p, 26, y + 65, 42, i === 2 ? RED : INK, 100);
    }
  },
  km(g, w, h) {
    fill(g, WHITE, w, h);
    g.fillStyle = YELLOW;
    g.fillRect(0, 0, w, 74);
    text(g, 'N 2', 38, 54, 44, INK, 90);
    text(g, 'km', 52, 116, 32, INK, 90, 600);
    text(g, '738', 26, 190, 70, INK, 85);
  },
  cafeDoor(g, w, h) {
    fill(g, YELLOW, w, h);
    text(g, 'Café', 24, 80, 76, INK, 125);
    text(g, 'snack bar', 236, 74, 28, INK, 90, 600);
  },
  open(g, w, h) {
    fill(g, WHITE, w, h);
    text(g, 'volto já', 18, 68, 42, RED, 90);
  },
};
function fill(g, c, w, h) {
  g.fillStyle = c;
  g.fillRect(0, 0, w, h);
}
function text(g, s, x, y, size, color, width = 100, weight = 800) {
  g.fillStyle = color;
  g.font = `${weight} ${size}px "LS Wide", sans-serif`;
  if ('fontStretch' in g) g.fontStretch = width > 112 ? 'expanded' : width < 88 ? 'condensed' : 'normal';
  g.fillText(s, x, y);
}

function draw(g) {
  for (const k in CELLS) {
    const [x, y, w, h] = CELLS[k];
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.translate(x, y);
    PAINT[k](g, w, h);
    // pale flakes, then dirt along the bottom
    for (let i = 0; i < w * h * 0.004; i++) {
      const a = (i * 7919) % w,
        b = (i * 104729) % h;
      g.fillStyle = i % 3 ? 'rgba(255,250,235,.10)' : 'rgba(40,34,26,.10)';
      g.fillRect(a, b, 1 + (i % 4), 1 + ((i * 3) % 3));
    }
    const d = g.createLinearGradient(0, h * 0.6, 0, h);
    d.addColorStop(0, 'rgba(70,52,34,0)');
    d.addColorStop(1, 'rgba(70,52,34,.28)');
    g.fillStyle = d;
    g.fillRect(0, 0, w, h);
    g.restore();
  }
}

let atlas = null;
export function signAtlas() {
  if (atlas || typeof document === 'undefined') return atlas;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  draw(g);
  atlas = new THREE.CanvasTexture(c);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 4;
  // the lettering font arrives a moment after the first paint
  document.fonts?.load('800 40px "LS Wide"').then(() => {
    draw(g);
    atlas.needsUpdate = true;
  });
  return atlas;
}
const quads = {};
// A flat sign facing +Z, sw x sh metres
export function signQuad(name, sw, sh) {
  const key = name + sw + sh;
  if (quads[key]) return quads[key];
  const [x, y, w, h] = CELLS[name],
    g = new THREE.PlaneGeometry(sw, sh),
    uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, (x + 1 + uv.getX(i) * (w - 2)) / W, 1 - (y + 1 + (1 - uv.getY(i)) * (h - 2)) / H);
  return (quads[key] = g);
}

// Race numbers for car doors: 0-9 in a row
let digits = null;
export function digitStrip() {
  if (digits || typeof document === 'undefined') return digits;
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 96;
  const g = c.getContext('2d');
  const paint = () => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, 640, 96);
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.font = '800 92px "LS Wide", sans-serif';
    if ('fontStretch' in g) g.fontStretch = 'condensed';
    for (let i = 0; i < 10; i++) g.fillText(i, i * 64 + 32, 82, 60);
  };
  paint();
  digits = new THREE.CanvasTexture(c);
  digits.anisotropy = 4;
  document.fonts?.load('800 40px "LS Wide"').then(() => {
    paint();
    digits.needsUpdate = true;
  });
  return digits;
}
