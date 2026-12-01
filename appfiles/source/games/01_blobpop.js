
/* ===== 01 Blob Pop ===== */
(() => {
// ===== PHYSICS + LEVELS (shared by the game and the level checker) =====
const T = 32, COLS = 24, ROWS = 14, PW = 22, PH = 22;
const PHYS = { G: 1900, JUMP: 640, RUN: 230, ACC: 2600, AIR: 1700, MAXFALL: 900, BOUNCE: 1010, CUT: 2.2 };

// # wall   ^ floor spikes   v ceiling spikes   = bounce pad   o bubble (pop)   c button (click)   j jelly (squish)   P start   E exit
const LEVELS = [
  { name: 'First pop', map: [
    '########################',
    '#......................#',
    '#......................#',
    '#......................#',
    '#......................#',
    '#......................#',
    '#......................#',
    '#......................#',
    '#......................#',
    '#......................#',
    '#......................#',
    '#........o....c........#',
    '#P...o..........j....E.#',
    '########################'] },
  { name: 'Stairs', map: [
    '########################',
    '#......................#',
    '#......................#',
    '#......................#',
    '#......................#',
    '#......................#',
    '#..................c.oE#',
    '#................#######',
    '#............j.........#',
    '#..........#####.......#',
    '#......o...............#',
    '#....#####.............#',
    '#P.....................#',
    '########################'] },
  { name: 'Mind the spikes', map: [
    '########################',
    '#......................#',
    '#......................#',
    '#......................#',
    '#......................#',
    '#......................#',
    '#......................#',
    '#......................#',
    '#......................#',
    '#......................#',
    '#......................#',
    '#....o.....c......j....#',
    '#P...^^....^^^...^^..E.#',
    '########################'] },
  { name: 'Boing', map: [
    '########################',
    '#......................#',
    '#......................#',
    '#......................#',
    '#..............j...o.E.#',
    '#............###########',
    '#......................#',
    '#......................#',
    '#.......o..............#',
    '#......................#',
    '#......................#',
    '#...c..................#',
    '#P........=............#',
    '########################'] },
  { name: 'Low ceiling', map: [
    '########################',
    '#......................#',
    '#......................#',
    '#......................#',
    '#......................#',
    '#......................#',
    '#......................#',
    '#......................#',
    '#...........j..........#',
    '#.....#############....#',
    '#.........c............#',
    '#....................o.#',
    '#P......^.....^....^.E##',
    '########################'] },
  { name: 'Tower', map: [
    '########################',
    '#......................#',
    '#E.o...................#',
    '#####..................#',
    '#.......####...c.......#',
    '#..............####....#',
    '#....j.................#',
    '#..#####...............#',
    '#........#####.....o...#',
    '#.................####.#',
    '#...........c..........#',
    '#.........####.........#',
    '#P.....................#',
    '########################'] },
  { name: 'Bounce chain', map: [
    '########################',
    '#......................#',
    '#......................#',
    '#......................#',
    '#........o.....j.......#',
    '#......................#',
    '#......................#',
    '#......................#',
    '#....c.................#',
    '#......................#',
    '#......................#',
    '#.....................E#',
    '#P..=^^^^=^^^^^=^^^^.###',
    '########################'] },
  { name: 'Teeth', map: [
    '########################',
    '#......................#',
    '#......................#',
    '#......................#',
    '#......................#',
    '#vvvvvvvvvvvvvvvvvvvvvv#',
    '#......................#',
    '#......................#',
    '#.....o....c.....j.....#',
    '#......................#',
    '#....###....###....###.#',
    '#......................#',
    '#P..^^^^..^^^^..^^^^..E#',
    '########################'] },
  { name: 'Switchback', map: [
    '########################',
    '#......................#',
    '#.o..c..............E..#',
    '#..################.####',
    '#......................#',
    '#.............j....#...#',
    '###################..###',
    '#......................#',
    '#....o.......c.....##..#',
    '#..###################.#',
    '#......................#',
    '#.........j..........o##',
    '#P....^^.......^^......#',
    '########################'] },
  { name: 'Grand finale', map: [
    '########################',
    '#......................#',
    '#...c..........j.....E.#',
    '#..#####.......#########',
    '#..........o...........#',
    '#.........####.........#',
    '#................j...o.#',
    '#...............####...#',
    '#...........c..........#',
    '#.........####.........#',
    '#.....o................#',
    '#...####...............#',
    '#P........^^^^^.....=..#',
    '########################'] },
];

function parseLevel(i) {
  const grid = LEVELS[i].map.map(r => r.padEnd(COLS, '#').slice(0, COLS).split(''));
  const items = [], spikes = [];
  let start = { x: T, y: T }, exit = { x: 0, y: 0 };
  grid.forEach((row, y) => row.forEach((ch, x) => {
    if ('ocj'.includes(ch)) { items.push({ x: x * T + T / 2, y: y * T + T / 2, kind: ch, got: false, t: Math.random() * 6 }); row[x] = '.'; }
    else if (ch === 'P') { start = { x: x * T + (T - PW) / 2, y: y * T + (T - PH) }; row[x] = '.'; }
    else if (ch === 'E') { exit = { x: x * T, y: y * T }; row[x] = '.'; }
  }));
  return { grid, items, start, exit };
}
const tileAt = (lv, cx, cy) => (cy < 0 || cy >= ROWS || cx < 0 || cx >= COLS) ? '#' : lv.grid[cy][cx];
const isSolid = ch => ch === '#' || ch === '=';

function newPlayer(lv) { return { x: lv.start.x, y: lv.start.y, vx: 0, vy: 0, onGround: false, coyote: 0, buffer: 0, dead: false }; }

/** One fixed physics step. input = { dir:-1|0|1, jumpPressed:bool, jumpHeld:bool }. Returns event names. */
function stepPlayer(p, input, lv, dt) {
  const ev = [];
  const target = input.dir * PHYS.RUN, acc = p.onGround ? PHYS.ACC : PHYS.AIR;
  if (p.vx < target) p.vx = Math.min(target, p.vx + acc * dt); else if (p.vx > target) p.vx = Math.max(target, p.vx - acc * dt);
  p.coyote = p.onGround ? 0.1 : p.coyote - dt;
  p.buffer = input.jumpPressed ? 0.13 : p.buffer - dt;
  if (p.buffer > 0 && p.coyote > 0) { p.vy = -PHYS.JUMP; p.buffer = 0; p.coyote = 0; p.onGround = false; ev.push('jump'); }
  let g = PHYS.G; if (p.vy < 0 && !input.jumpHeld) g *= PHYS.CUT;
  p.vy = Math.min(PHYS.MAXFALL, p.vy + g * dt);

  // X
  p.x += p.vx * dt;
  let y0 = Math.floor(p.y / T), y1 = Math.floor((p.y + PH - 0.01) / T);
  if (p.vx > 0) { const cx = Math.floor((p.x + PW) / T); for (let cy = y0; cy <= y1; cy++) if (isSolid(tileAt(lv, cx, cy))) { p.x = cx * T - PW; p.vx = 0; break; } }
  else if (p.vx < 0) { const cx = Math.floor(p.x / T); for (let cy = y0; cy <= y1; cy++) if (isSolid(tileAt(lv, cx, cy))) { p.x = (cx + 1) * T; p.vx = 0; break; } }

  // Y
  const wasGround = p.onGround, fallSpeed = p.vy;
  p.y += p.vy * dt; p.onGround = false;
  const x0 = Math.floor(p.x / T), x1 = Math.floor((p.x + PW - 0.01) / T);
  if (p.vy > 0) {
    const cy = Math.floor((p.y + PH) / T);
    for (let cx = x0; cx <= x1; cx++) {
      const ch = tileAt(lv, cx, cy);
      if (isSolid(ch)) {
        p.y = cy * T - PH;
        if (ch === '=') { p.vy = -PHYS.BOUNCE; ev.push('boing'); }
        else { p.vy = 0; p.onGround = true; if (!wasGround && fallSpeed > 300) ev.push('land'); }
        break;
      }
    }
  } else if (p.vy < 0) {
    const cy = Math.floor(p.y / T);
    for (let cx = x0; cx <= x1; cx++) if (isSolid(tileAt(lv, cx, cy))) { p.y = (cy + 1) * T; p.vy = 0; ev.push('bonk'); break; }
  }

  // hazards: floor spikes hurt in the lower 60% of their tile, ceiling spikes in the upper 60%
  y0 = Math.floor(p.y / T); y1 = Math.floor((p.y + PH - 0.01) / T);
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
    const ch = tileAt(lv, cx, cy);
    if (ch === '^' && p.y + PH > cy * T + T * 0.4 && p.x + PW > cx * T + 5 && p.x < cx * T + T - 5) p.dead = true;
    if (ch === 'v' && p.y < cy * T + T * 0.6 && p.x + PW > cx * T + 5 && p.x < cx * T + T - 5) p.dead = true;
  }
  if (p.dead) ev.push('die');
  return ev;
}
const touchesItem = (p, it) => Math.abs(p.x + PW / 2 - it.x) < 20 && Math.abs(p.y + PH / 2 - it.y) < 20;
const touchesExit = (p, lv) => p.x + PW > lv.exit.x + 6 && p.x < lv.exit.x + T - 6 && p.y + PH > lv.exit.y && p.y < lv.exit.y + T;
// ===== END PHYSICS =====

DC.register({
  id: 'blobpop', wide: true, name: 'Blob Pop', emoji: '🫧', color: '#FF6FA3', tag: '10-level platformer', unit: 's',
  how: 'Grab every bubble, button and jelly to open the door. ← → / A D move, Space jumps. Full runs from level 1 save your best time.',
  create(api) {
    const { cx, cv } = api.canvas(COLS * T, ROWS * T, { bg: '#1E1638' });
    const W = COLS * T, H = ROWS * T, P = api.P, S = DC.sfx;
    const keys = { left: false, right: false, jump: false }; let jq = false;
    let unlocked = DC.store.get('blob_unlocked', 1);
    let L = 0, lv = null, pl = null, doorOpen = false, doorT = 0, deadT = 0, winT = 0, time = 0, total = 0, fullRun = false, mode = 'pick';
    let squash = { x: 1, y: 1 }, face = 1, combo = 0, comboT = 0, deaths = 0, blink = 0;
    const left = () => lv.items.filter(i => !i.got).length;
    const ICON = { o: '🫧', c: '🔴', j: '🟩' };
    function hud() {
      if (!lv) return;
      const kinds = ['o', 'c', 'j'].map(k => { const tot = lv.items.filter(i => i.kind === k).length; if (!tot) return ''; const got = lv.items.filter(i => i.kind === k && i.got).length; return `${ICON[k]} ${got}/${tot}`; }).filter(Boolean).join(' &nbsp; ');
      api.info(`<b>${L + 1}. ${LEVELS[L].name}</b> &nbsp; ${kinds}${deaths ? ` &nbsp; 💀 ${deaths}` : ''}`);
    }
    function load(i) { L = i; lv = parseLevel(i); pl = newPlayer(lv); doorOpen = false; doorT = 0; deadT = 0; winT = 0; combo = 0; deaths = 0; squash = { x: 1, y: 1 }; mode = 'play'; hud(); }
    // level picker drawn on canvas
    const pickBtns = () => LEVELS.map((l, i) => ({ i, x: 132 + (i % 5) * 100, y: 170 + Math.floor(i / 5) * 110, w: 84, h: 84, open: i < unlocked }));
    function pick(pt) {
      for (const b of pickBtns()) if (b.open && pt.x > b.x && pt.x < b.x + b.w && pt.y > b.y && pt.y < b.y + b.h) {
        S.pop(1 + b.i * 0.05); fullRun = b.i === 0; total = 0; time = 0; load(b.i); return;
      }
    }
    api.on(cv, 'pointerdown', e => { if (mode === 'pick') pick(ptOf(e)); });
    const ptOf = e => { const b = cv.getBoundingClientRect(); return { x: (e.clientX - b.left) / b.width * W, y: (e.clientY - b.top) / b.height * H }; };
    function collect(it) {
      it.got = true; it.gotT = 0;
      combo = comboT > 0 ? combo + 1 : 0; comboT = 1.4;
      const p = Math.min(1.9, 1 + combo * 0.12);
      if (it.kind === 'o') { S.pop(p); P.ring(it.x, it.y, '#BDE8FF'); P.burst(it.x, it.y, '#BDE8FF', 16, 260); }
      if (it.kind === 'c') { S.click(p); P.burst(it.x, it.y, '#FF4D5E', 10, 160, { kind: 'sq' }); P.ring(it.x, it.y, '#FF4D5E'); }
      if (it.kind === 'j') { S.squish(p); P.burst(it.x, it.y, '#5EE07A', 18, 200, { kind: 'blob' }); }
      if (combo > 0) P.text(it.x, it.y - 18, `x${combo + 1}`, '#FFD34D', 16);
      api.shake(3);
      if (!left()) { doorOpen = true; api.after(180, () => S.level()); }
      hud();
    }
    const KM = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', KeyZ: 'jump' };
    api.on(window, 'keydown', e => { const k = KM[e.code]; if (k) { e.preventDefault(); if (k === 'jump' && !keys.jump) jq = true; keys[k] = true; } if (e.code === 'KeyR' && mode === 'play') load(L); });
    api.on(window, 'keyup', e => { const k = KM[e.code]; if (k) keys[k] = false; });
    const pad = document.createElement('div'); pad.className = 'gbtns touch-only';
    pad.innerHTML = '<span style="display:flex;gap:10px"><button data-k="left" aria-label="Left">◀</button><button data-k="right" aria-label="Right">▶</button></span><button data-k="jump" aria-label="Jump" style="background:#FF6FA3;width:86px">⤒</button>';
    api.stage.appendChild(pad);
    pad.querySelectorAll('button').forEach(b => {
      const k = b.dataset.k;
      api.on(b, 'pointerdown', e => { e.preventDefault(); if (k === 'jump' && !keys.jump) jq = true; keys[k] = true; b.classList.add('down'); });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => api.on(b, ev, e => { keys[k] = false; b.classList.remove('down'); }));
    });
    api.info('Pick a level. Start at 1 for a full timed run.');
    const DT = 1 / 120; let acc = 0;
    function update(dt) {
      comboT -= dt; blink -= dt; if (blink < -3.2) blink = 0.12;
      lv.items.forEach(i => { i.t += dt; if (i.got) i.gotT += dt; });
      if (doorOpen) doorT = Math.min(1, doorT + dt * 3);
      if (winT > 0) { winT += dt; if (winT > 0.9) nextLevel(); return; }
      if (pl.dead) { deadT += dt; if (deadT > 0.55) { deadT = 0; pl = newPlayer(lv); squash = { x: 1.4, y: 0.6 }; } return; }
      time += dt; api.score(fullRun ? total + time : time);
      const input = { dir: (keys.right ? 1 : 0) - (keys.left ? 1 : 0), jumpPressed: jq, jumpHeld: keys.jump }; jq = false;
      if (input.dir) face = input.dir;
      for (const e of stepPlayer(pl, input, lv, dt)) {
        if (e === 'jump') { S.note(330, 0.1, 0.08, 'sine'); squash = { x: 0.7, y: 1.35 }; }
        if (e === 'land') { S.thud(1.2); squash = { x: 1.35, y: 0.7 }; P.burst(pl.x + PW / 2, pl.y + PH, '#ffffff55', 6, 90, { gravity: 300 }); }
        if (e === 'bonk') { S.tick(0.5); squash = { x: 1.2, y: 0.8 }; }
        if (e === 'boing') { S.boing(); squash = { x: 0.6, y: 1.5 }; api.shake(4); }
        if (e === 'die') { S.buzz(); deaths++; P.burst(pl.x + PW / 2, pl.y + PH / 2, '#FF8FB8', 26, 300, { kind: 'blob' }); api.shake(8); hud(); }
      }
      squash.x += (1 - squash.x) * Math.min(1, dt * 14); squash.y += (1 - squash.y) * Math.min(1, dt * 14);
      for (const it of lv.items) if (!it.got && touchesItem(pl, it)) collect(it);
      if (doorOpen && doorT >= 1 && !pl.dead && touchesExit(pl, lv)) { winT = 0.001; S.win(); P.burst(lv.exit.x + T / 2, lv.exit.y, ['#FFD34D', '#FF6FA3', '#5EE07A'], 40, 340); }
    }
    function nextLevel() {
      total += time; time = 0;
      unlocked = Math.max(unlocked, Math.min(LEVELS.length, L + 2)); DC.store.set('blob_unlocked', unlocked);
      if (L === LEVELS.length - 1) {
        mode = 'done';
        if (fullRun) api.end(total, { lower: true, unit: 's', title: 'All 10 beaten!', msg: 'Full run time' });
        else api.end(0, { title: 'Level 10 beaten!', msg: 'Start from level 1 for a timed full run.' });
        return;
      }
      load(L + 1);
    }
    function drawLevel(now) {
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const ch = lv.grid[y][x], px = x * T, py = y * T;
        if (ch === '#') {
          const open = !isSolid(tileAt(lv, x, y - 1));
          cx.fillStyle = '#271D4D'; DC.rr(cx, px, py, T, T, 6); cx.fill();
          cx.fillStyle = '#3A2D6E'; DC.rr(cx, px + 1, py + 1, T - 2, T - 3, 6); cx.fill();
          if (open) { cx.fillStyle = '#5B48A8'; DC.rr(cx, px + 1, py + 1, T - 2, 8, [6, 6, 2, 2]); cx.fill(); }
        } else if (ch === '=') {
          const s = 1 + Math.sin(now * 8 + x) * 0.04;
          cx.fillStyle = '#7A4B00'; DC.rr(cx, px + 2, py + 12, T - 4, T - 12, 4); cx.fill();
          cx.fillStyle = '#FFB020'; DC.rr(cx, px + 1, py + 6 + (1 - s) * 20, T - 2, 10, 5); cx.fill();
        } else if (ch === '^' || ch === 'v') {
          cx.fillStyle = '#FF5D73';
          for (let k = 0; k < 3; k++) { cx.beginPath();
            if (ch === '^') { cx.moveTo(px + k * 10.6 + 1, py + T); cx.lineTo(px + k * 10.6 + 6.3, py + T * 0.45); cx.lineTo(px + k * 10.6 + 11.6, py + T); }
            else { cx.moveTo(px + k * 10.6 + 1, py); cx.lineTo(px + k * 10.6 + 6.3, py + T * 0.55); cx.lineTo(px + k * 10.6 + 11.6, py); }
            cx.fill(); }
        }
      }
      const ex = lv.exit.x, ey = lv.exit.y - T * 0.5;
      cx.fillStyle = '#16102C'; DC.rr(cx, ex + 3, ey, T - 6, T * 1.5, [12, 12, 2, 2]); cx.fill();
      if (doorOpen) {
        cx.save(); cx.globalAlpha = doorT; const dg = cx.createRadialGradient(ex + T / 2, ey + T, 2, ex + T / 2, ey + T, 30); dg.addColorStop(0, '#FFF3B0'); dg.addColorStop(1, '#FFB02000');
        cx.fillStyle = dg; cx.fillRect(ex - 20, ey - 20, T + 40, T * 1.5 + 40); cx.restore();
        cx.fillStyle = '#FFD34D'; DC.rr(cx, ex + 7, ey + 4, T - 14, T * 1.5 - 4, [10, 10, 1, 1]); cx.fill();
      } else {
        cx.fillStyle = '#3B2F66'; DC.rr(cx, ex + 7, ey + 4, T - 14, T * 1.5 - 4, [10, 10, 1, 1]); cx.fill();
        cx.fillStyle = '#8C7FD0'; cx.font = '700 13px Fredoka, system-ui'; cx.textAlign = 'center'; cx.textBaseline = 'alphabetic'; cx.fillText(left(), ex + T / 2, ey + T * 0.95);
      }
      for (const it of lv.items) {
        if (it.got && it.gotT > 0.25) continue;
        const bob = Math.sin(it.t * 3) * 2.5, k = it.got ? Math.max(0, 1 - it.gotT * 4) : 1;
        if (it.kind === 'o') DC.bubble(cx, it.x, it.y + bob, 10 * (1 + (it.got ? it.gotT * 3 : 0)), '170,225,255', k);
        else if (it.kind === 'c') {
          cx.save(); cx.translate(it.x, it.y + bob); cx.globalAlpha = k; const press = it.got ? 4 : 0;
          cx.fillStyle = '#2B2B3A'; DC.rr(cx, -11, 2, 22, 8, 3); cx.fill();
          cx.fillStyle = '#A3172A'; DC.rr(cx, -8, -5 + press, 16, 10 - press, 6); cx.fill();
          cx.fillStyle = '#FF4D5E'; cx.beginPath(); cx.ellipse(0, -5 + press, 8, 4.5, 0, 0, 7); cx.fill();
          cx.fillStyle = 'rgba(255,255,255,.6)'; cx.beginPath(); cx.ellipse(-3, -6 + press, 3, 1.4, 0, 0, 7); cx.fill(); cx.restore();
        } else { cx.save(); cx.globalAlpha = k; DC.jelly(cx, it.x - 10, it.y - 10 + bob, 20, 19, '#5EE07A', Math.sin(it.t * 6) * 0.08 + (it.got ? it.gotT * 2 : 0), 6); cx.restore(); }
      }
      if (!pl.dead) {
        const px = pl.x + PW / 2, py = pl.y + PH;
        cx.save(); cx.translate(px, py); cx.scale(squash.x, squash.y);
        cx.fillStyle = 'rgba(0,0,0,.25)'; cx.beginPath(); cx.ellipse(0, 0, 12, 3, 0, 0, 7); cx.fill();
        const bg = cx.createLinearGradient(0, -PH, 0, 0); bg.addColorStop(0, '#FFB3CF'); bg.addColorStop(1, '#FF6FA3');
        cx.fillStyle = bg; cx.beginPath(); cx.moveTo(-12, 0); cx.bezierCurveTo(-14, -14, -8, -PH - 2, 0, -PH - 2); cx.bezierCurveTo(8, -PH - 2, 14, -14, 12, 0); cx.closePath(); cx.fill();
        cx.fillStyle = 'rgba(255,255,255,.5)'; cx.beginPath(); cx.ellipse(-5, -PH + 5, 3.5, 2, -0.5, 0, 7); cx.fill();
        const eh = blink > 0 ? 0.6 : 3.2, lx = face * 2.5;
        cx.fillStyle = '#2A1630'; cx.beginPath(); cx.ellipse(-4 + lx, -12, 2.2, eh, 0, 0, 7); cx.ellipse(4 + lx, -12, 2.2, eh, 0, 0, 7); cx.fill();
        cx.fillStyle = '#FF4F8B'; cx.globalAlpha = .6; cx.beginPath(); cx.ellipse(-8 + lx, -7, 2.5, 1.5, 0, 0, 7); cx.ellipse(8 + lx, -7, 2.5, 1.5, 0, 0, 7); cx.fill(); cx.globalAlpha = 1;
        cx.restore();
      }
    }
    function drawPicker(now) {
      cx.fillStyle = 'rgba(20,14,40,.6)'; cx.fillRect(0, 0, W, H);
      cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillStyle = '#FFD34D'; cx.font = '700 40px Fredoka, system-ui'; cx.fillText('Pick a level', W / 2, 100);
      for (const b of pickBtns()) {
        const best = b.i < unlocked - 1;
        cx.fillStyle = b.open ? (best ? '#24502F' : '#33266B') : '#1C1438'; DC.rr(cx, b.x, b.y + 5, b.w, b.h, 18); cx.fill();
        cx.fillStyle = b.open ? (best ? '#3D7A4E' : '#5B48A8') : '#2C2152'; DC.rr(cx, b.x, b.y, b.w, b.h, 18); cx.fill();
        cx.fillStyle = b.open ? '#fff' : '#6A5E9C'; cx.font = '700 32px Fredoka, system-ui'; cx.fillText(b.open ? b.i + 1 : '🔒', b.x + b.w / 2, b.y + b.h / 2 - 6);
        cx.font = '500 11px Fredoka, system-ui'; cx.fillText(b.open ? LEVELS[b.i].name : 'Locked', b.x + b.w / 2, b.y + b.h - 14);
      }
    }
    lv = parseLevel(0); pl = newPlayer(lv);
    api.loop((dt, now) => {
      if (mode === 'play') { acc += dt; while (acc >= DT) { update(DT); acc -= DT; } } else acc = 0;
      P.update(dt);
      cx.save(); api.applyShake(cx, dt);
      const g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1E1638'); g.addColorStop(1, '#2C1F55'); cx.fillStyle = g; cx.fillRect(-10, -10, W + 20, H + 20);
      drawLevel(now); P.draw(cx); if (mode === 'pick') drawPicker(now);
      cx.restore();
    });
  }
});
})();
