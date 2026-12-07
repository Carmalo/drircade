/* ===== Vault Bandit: 8-bit maze heist, unlocked at Arcade Pass level 50 ===== */
window.DRVAULT = (() => {
  const T = 16, COLS = 21, ROWS = 16, W = COLS * T, H = ROWS * T;
  const MAPS = [["#####################", "#.........#.........#", "#*###.###.#.###.###*#", "#.###.###.#.###.###.#", "#...................#", "#.###.#.#####.#.###.#", "#.....#...#...#.....#", "#####.### # ###.#####", "#.....#   G   #.....#", "#.###.# ##### #.###.#", "#*..#.....P.....#..*#", "###.#.#.#####.#.#.###", "#.....#...#...#.....#", "#.#######.#.#######.#", "#...................#", "#####################"], ["#####################", "#*........#........*#", "#.#####.#.#.#.#####.#", "#.#.....#...#.....#.#", "#.#.###.#####.###.#.#", "#.......#   #.......#", "###.###.# G #.###.###", "#.....#.## ##.#.....#", "#.###.#.......#.###.#", "#...#...#.P.#...#...#", "###.#.###.#.###.#.###", "#.....#...#...#.....#", "#.###.#.#####.#.###.#", "#*..#.....#.....#..*#", "#.....###...###.....#", "#####################"], ["#####################", "#.........*.........#", "#.##.####.#.####.##.#", "#.##.#....#....#.##.#", "#....#.##.#.##.#....#", "####.#.#.....#.#.####", "#*...#.#.# #.#.#...*#", "#.##.....# G #......#", "#.##.###.## ##.###.##", "#......#...P...#....#", "#.####.#.#####.#.##.#", "#.#....#...#...#....#", "#.#.######.#.######.#", "#*..................#", "#...#####...#####...#", "#####################"]];
  const WALLS = [['#1B0B3A', '#B66BFF', '#5A2BB8'], ['#062433', '#4FD8FF', '#1F6E8F'], ['#330A1A', '#FF4F6E', '#8F1F3A']];
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  // 12x12 pixel sprites
  const THIEF = [
    ['...KKKKKK...', '..KKKKKKKK..', '..SSSSSSSS..', '..KKWKKWKK..', '..SSSSSSSS..', '...RRRRRR...', '..BBBBBBBBY.', '.SBBBBBBBYYY', '..BBBBBBBYYY', '..BB....BB..', '..KK....KK..', '............'],
    ['...KKKKKK...', '..KKKKKKKK..', '..SSSSSSSS..', '..KKWKKWKK..', '..SSSSSSSS..', '...RRRRRR...', '..BBBBBBBBY.', '.SBBBBBBBYYY', '..BBBBBBBYYY', '...BB..BB...', '...KK..KK...', '............'],
  ];
  const BOT = [
    ['....CCCC....', '...CCCCCC...', '..CCCCCCCC..', '..CEECCEEC..', '..CEPCCEPC..', '..CCCCCCCC..', '..CCCCCCCC..', '..CDDCCDDC..', '..CCCCCCCC..', '..CCCCCCCC..', '..C.C..C.C..', '............'],
    ['....CCCC....', '...CCCCCC...', '..CCCCCCCC..', '..CEECCEEC..', '..CEPCCEPC..', '..CCCCCCCC..', '..CCCCCCCC..', '..CDDCCDDC..', '..CCCCCCCC..', '..CCCCCCCC..', '...C.CC.C...', '............'],
  ];
  const DIZZY = ['....CCCC....', '...CCCCCC...', '..CCCCCCCC..', '..CECCCCEC..', '..CCECCECC..', '..CECCCCEC..', '..CCCCCCCC..', '..CECECECC..', '..CCECECEC..', '..CCCCCCCC..', '..C.C..C.C..', '............'];
  const BOMB = ['.....YY.', '....Y...', '..KKKK..', '.KKKKKK.', '.KWKKKK.', '.KKKKKK.', '.KKKKKK.', '..KKKK..'];
  const GEM = ['...WW...', '..WCCW..', '.WCCCCW.', 'WCCCCCCW', '.CCCCCC.', '..CCCC..', '...CC...', '........'];
  const TPAL = { K: '#1A1030', S: '#FFC9A3', W: '#FFFFFF', R: '#FF4F6E', B: '#3A3A7A', Y: '#FFD34D' };
  const GCOL = [['#FF4F6E', '#A8203F'], ['#4FD8FF', '#1F7FA8'], ['#FFB84F', '#B8701F'], ['#7BE08A', '#2F8F45']];
  function spr(cx, rows, x, y, pal, flip) {
    const n = rows[0].length;
    for (let j = 0; j < rows.length; j++) { const r = rows[j]; for (let i = 0; i < n; i++) { const ch = r[flip ? n - 1 - i : i]; if (ch === '.') continue; cx.fillStyle = pal[ch]; cx.fillRect(x + i, y + j, 1, 1); } }
  }

  return {
    id: 'vaultbandit', wide: true, cat: 'arcade', pass: 1, name: 'Vault Bandit', emoji: '💰', color: '#FF4FD8',
    tag: '8-bit vault heist · Pass reward',
    how: 'Grab every coin in the vault. Guard bots chase you: grab a smoke bomb to stun them, then tackle them for big points. Arrows/WASD or swipe. Clear vaults to go deeper.',
    create(api) {
      const c = api.canvas(W, H, { bg: '#05030F' }), cx = c.cx;
      c.cv.style.imageRendering = 'pixelated'; c.cv.style.touchAction = 'none';
      let lvl = 1, score = 0, lives = 3, extra = false, map, coins = 0, total = 0, state = 'title', stT = 0, fright = 0, chain = 0, modeT = 0, scatter = true, gem = null, gemDone = false, time = 0, chomp = 0;
      const pl = { x: 0, y: 0, dx: 0, dy: 0, t: 0, wdx: -1, wdy: 0, sx: 0, sy: 0, face: -1 };
      let guards = [], spawn = [10, 8], maze = null, scan = null;
      const open = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS && map[y][x] !== '#';
      const hud = () => { api.score(score); api.info(`<b>VAULT ${lvl}</b> · ${'❤️'.repeat(Math.max(0, lives))}`); };

      function bfs(tx, ty) {
        const d = new Int16Array(COLS * ROWS).fill(-1); if (!open(tx, ty)) return d;
        const q = [tx + ty * COLS]; d[q[0]] = 0;
        for (let h = 0; h < q.length; h++) { const p = q[h], x = p % COLS, y = (p / COLS) | 0; for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy; if (open(nx, ny) && d[nx + ny * COLS] < 0) { d[nx + ny * COLS] = d[p] + 1; q.push(nx + ny * COLS); } } }
        return d;
      }
      function drawMaze() {
        const k = c.cv.width / W, o = document.createElement('canvas'); o.width = c.cv.width; o.height = c.cv.height;
        const ox = o.getContext('2d'); ox.scale(k, k);
        const [dark, neon, mid] = WALLS[(lvl - 1) % WALLS.length];
        for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
          if (map[y][x] !== '#') continue;
          const X = x * T, Y = y * T; ox.fillStyle = dark; ox.fillRect(X, Y, T, T);
          ox.fillStyle = mid; if ((x + y) % 2) { ox.fillRect(X + 4, Y + 4, 2, 2); ox.fillRect(X + 10, Y + 10, 2, 2); } else { ox.fillRect(X + 10, Y + 4, 2, 2); ox.fillRect(X + 4, Y + 10, 2, 2); }
          ox.fillStyle = neon;
          if (open(x, y - 1)) ox.fillRect(X, Y + 1, T, 2);
          if (open(x, y + 1)) ox.fillRect(X, Y + T - 3, T, 2);
          if (open(x - 1, y)) ox.fillRect(X + 1, Y, 2, T);
          if (open(x + 1, y)) ox.fillRect(X + T - 3, Y, 2, T);
        }
        maze = o;
        if (!scan) { // CRT scanlines + vignette, drawn once
          const s = document.createElement('canvas'); s.width = c.cv.width; s.height = c.cv.height; const sx = s.getContext('2d'); sx.scale(k, k);
          sx.fillStyle = 'rgba(0,0,0,.22)'; for (let y = 0; y < H; y += 2) sx.fillRect(0, y, W, 1);
          const g = sx.createRadialGradient(W / 2, H / 2, H * .35, W / 2, H / 2, W * .72); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.55)'); sx.fillStyle = g; sx.fillRect(0, 0, W, H);
          scan = s;
        }
      }
      function load() {
        map = MAPS[(lvl - 1) % MAPS.length].map(r => r.split(''));
        coins = 0;
        for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
          const ch = map[y][x];
          if (ch === '.' || ch === '*') coins++;
          if (ch === 'P') { pl.sx = x; pl.sy = y; map[y][x] = ' '; }
          if (ch === 'G') { spawn = [x, y]; map[y][x] = ' '; }
        }
        total = coins; gem = null; gemDone = false;
        const n = Math.min(4, lvl + 1);
        guards = Array.from({ length: n }, (_, i) => ({ i, x: 0, y: 0, dx: 0, dy: 0, t: 0, wait: 0, fr: false }));
        drawMaze(); reset();
      }
      function reset() {
        Object.assign(pl, { x: pl.sx, y: pl.sy, dx: 0, dy: 0, t: 0, wdx: -1, wdy: 0, face: -1 });
        guards.forEach((g, i) => Object.assign(g, { x: spawn[0], y: spawn[1], dx: 0, dy: 0, t: 0, wait: 1 + i * 2.2, fr: false }));
        fright = 0; chain = 0; modeT = 0; scatter = true;
      }
      function jingle(notes, gap = 110) { notes.forEach((f, i) => api.after(i * gap, () => DC.sfx.note(f, .12, .14, 'square'))); }
      function begin() { state = 'ready'; stT = 1.8; jingle([523, 659, 784, 1047, 784, 1047]); DC.audio.get(); }

      // ---------- input ----------
      function want(dx, dy) {
        pl.wdx = dx; pl.wdy = dy;
        if (state === 'play' && pl.t > 0 && dx === -pl.dx && dy === -pl.dy && (dx || dy)) { pl.x += pl.dx; pl.y += pl.dy; pl.dx = dx; pl.dy = dy; pl.t = 1 - pl.t; }
      }
      const KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1], A: [-1, 0], D: [1, 0], W: [0, -1], S: [0, 1] };
      api.on(window, 'keydown', e => {
        const d = KEYS[e.key];
        if (state === 'title' && (d || e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); begin(); }
        if (d) { e.preventDefault(); want(d[0], d[1]); }
      });
      let sw = null;
      api.on(c.cv, 'pointerdown', e => { sw = { x: e.clientX, y: e.clientY }; if (state === 'title') begin(); });
      api.on(window, 'pointermove', e => {
        if (!sw) return; const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
        if (Math.hypot(dx, dy) > 18) { Math.abs(dx) > Math.abs(dy) ? want(Math.sign(dx), 0) : want(0, Math.sign(dy)); sw = { x: e.clientX, y: e.clientY }; }
      });
      api.on(window, 'pointerup', () => { sw = null; });

      // ---------- movement ----------
      function step(e, sp, dt, decide, arrive) {
        let rem = sp * dt, guard = 0;
        while (rem > 0 && guard++ < 8) {
          if (e.t === 0) { decide(e); if (!(e.dx || e.dy) || !open(e.x + e.dx, e.y + e.dy)) { e.dx = e.dy = 0; return; } }
          const need = 1 - e.t;
          if (rem < need) { e.t += rem; rem = 0; } else { rem -= need; e.x += e.dx; e.y += e.dy; e.t = 0; arrive && arrive(e); }
        }
      }
      function plDecide(e) {
        if ((e.wdx || e.wdy) && open(e.x + e.wdx, e.y + e.wdy)) { e.dx = e.wdx; e.dy = e.wdy; }
        else if (!open(e.x + e.dx, e.y + e.dy)) { e.dx = e.dy = 0; }
        if (e.dx) e.face = e.dx;
      }
      function plArrive(e) {
        const ch = map[e.y][e.x];
        if (ch === '.') { map[e.y][e.x] = ' '; coins--; add(10); chomp ^= 1; DC.sfx.tick(chomp ? 1.5 : 1.15); }
        if (ch === '*') {
          map[e.y][e.x] = ' '; coins--; add(50); DC.sfx.zap(.7); DC.sfx.whoosh(.8); api.shake(5);
          fright = Math.max(2.6, 7.5 - lvl * .7); chain = 0;
          guards.forEach(g => { if (g.wait <= 0) { g.fr = true; if (g.t > 0) { g.x += g.dx; g.y += g.dy; g.t = 1 - g.t; } g.dx = -g.dx; g.dy = -g.dy; } });
          api.P.burst(e.x * T + 8, e.y * T + 8, ['#B8C2FF', '#FFFFFF', '#7A86C8'], 26, 120, { size: 4, gravity: -40, life: .8 });
        }
        if (gem && e.x === gem.x && e.y === gem.y) { add(500 * lvl); api.P.text(gem.x * T + 8, gem.y * T, String(500 * lvl), '#4FD8FF', 11); DC.sfx.ding(1.2); gem = null; }
        if (!gemDone && coins <= total / 2) { gemDone = true; gem = { x: pl.sx, y: pl.sy, t: 9 }; }
        if (coins <= 0) { state = 'clear'; stT = 2.2; add(250 * lvl); DC.sfx.win(); }
      }
      function add(n) {
        score += n;
        if (!extra && score >= 10000) { extra = true; lives++; DC.sfx.level(); api.P.text(pl.x * T + 8, pl.y * T, '1UP', '#5EE07A', 12); }
        hud();
      }
      function gDecide(g) {
        let opts = DIRS.filter(([dx, dy]) => open(g.x + dx, g.y + dy) && !((g.dx || g.dy) && dx === -g.dx && dy === -g.dy));
        if (!opts.length) opts = [[-g.dx, -g.dy]];
        let d;
        if (g.fr) {
          const dist = bfs(pl.x, pl.y);
          d = Math.random() < .25 ? DC.pick(opts) : opts.reduce((a, b) => dist[(g.x + b[0]) + (g.y + b[1]) * COLS] > dist[(g.x + a[0]) + (g.y + a[1]) * COLS] ? b : a);
        } else {
          let tx = pl.x, ty = pl.y;
          if (scatter) { [tx, ty] = [[COLS - 2, 1], [1, 1], [COLS - 2, ROWS - 2], [1, ROWS - 2]][g.i]; }
          else if (g.i === 1) { tx = pl.x + (pl.dx || pl.face) * 4; ty = pl.y + pl.dy * 4; }
          else if (g.i === 2 && Math.abs(g.x - pl.x) + Math.abs(g.y - pl.y) < 6) { [tx, ty] = [1, ROWS - 2]; }
          if (!open(tx, ty)) { tx = pl.x; ty = pl.y; }
          const dist = bfs(tx, ty), sloppy = g.i === 3 ? .3 : Math.max(0, .18 - lvl * .03);
          d = Math.random() < sloppy ? DC.pick(opts) : opts.reduce((a, b) => { const da = dist[(g.x + a[0]) + (g.y + a[1]) * COLS], db = dist[(g.x + b[0]) + (g.y + b[1]) * COLS]; return db >= 0 && (da < 0 || db < da || (db === da && Math.random() < .5)) ? b : a; });
        }
        g.dx = d[0]; g.dy = d[1];
      }
      const px = e => (e.x + e.dx * e.t) * T, py = e => (e.y + e.dy * e.t) * T;

      function update(dt) {
        time += dt;
        if (state === 'ready') { stT -= dt; if (stT <= 0) state = 'play'; return; }
        if (state === 'dying') {
          stT -= dt;
          if (stT <= 0) { if (lives <= 0) { state = 'over'; stT = 1.6; api.after(1600, () => api.end(score, { title: score >= 10000 ? 'Master thief!' : 'Busted!', msg: `Vault ${lvl} · ${score.toLocaleString()} pts` })); } else { reset(); state = 'ready'; stT = 1.4; } }
          return;
        }
        if (state === 'clear') { stT -= dt; if (stT <= 0) { lvl++; load(); hud(); state = 'ready'; stT = 1.6; jingle([659, 784, 988, 1319]); } return; }
        if (state !== 'play') return;

        modeT += dt; if (scatter && modeT > 5) { scatter = false; modeT = 0; } else if (!scatter && modeT > 18) { scatter = true; modeT = 0; }
        if (fright > 0) { fright -= dt; if (fright <= 0) { guards.forEach(g => g.fr = false); chain = 0; } }
        if (gem) { gem.t -= dt; if (gem.t <= 0) gem = null; }

        step(pl, 6.2, dt, plDecide, plArrive);
        if (state !== 'play') return;
        const base = Math.min(6.3, 4.4 + (lvl - 1) * .35);
        for (const g of guards) {
          if (g.wait > 0) { g.wait -= dt; continue; }
          step(g, g.fr ? 3.1 : base, dt, gDecide);
          if (Math.hypot(px(g) - px(pl), py(g) - py(pl)) < T * .7) {
            if (g.fr) {
              chain++; const pts = 200 * 2 ** (chain - 1); add(pts);
              api.P.text(px(g) + 8, py(g), String(pts), '#4FD8FF', 11); api.P.burst(px(g) + 8, py(g) + 8, GCOL[g.i][0], 18, 160, { size: 3, kind: 'sq' });
              DC.sfx.coin(1 + chain * .15); api.shake(4);
              Object.assign(g, { x: spawn[0], y: spawn[1], dx: 0, dy: 0, t: 0, wait: 3, fr: false });
            } else {
              state = 'dying'; stT = 1.5; lives--; hud(); DC.sfx.lose(); api.shake(10);
              api.P.burst(px(pl) + 8, py(pl) + 8, ['#FFD34D', '#FF4F6E', '#FFFFFF'], 34, 200, { size: 3, kind: 'sq' });
              return;
            }
          }
        }
      }

      function text(s, y, col, size = 14) {
        cx.font = `700 ${size}px ui-monospace, Menlo, Consolas, monospace`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
        cx.fillStyle = '#05030F'; cx.fillText(s, W / 2 + 1, y + 1); cx.fillStyle = col; cx.fillText(s, W / 2, y);
      }
      function draw(dt) {
        cx.save(); cx.fillStyle = '#05030F'; cx.fillRect(0, 0, W, H);
        api.applyShake(cx, dt);
        if (state === 'clear' && ((time * 6) | 0) % 2) { cx.globalAlpha = .45; }
        cx.drawImage(maze, 0, 0, W, H); cx.globalAlpha = 1;
        const blink = ((time * 4) | 0) % 2;
        for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
          const ch = map[y][x];
          if (ch === '.') { cx.fillStyle = '#C99A1F'; cx.fillRect(x * T + 6, y * T + 7, 4, 4); cx.fillStyle = '#FFD34D'; cx.fillRect(x * T + 6, y * T + 6, 4, 4); cx.fillStyle = '#FFF2A8'; cx.fillRect(x * T + 6, y * T + 6, 2, 2); }
          if (ch === '*' && (blink || state !== 'play')) spr(cx, BOMB, x * T + 4, y * T + 4, { K: '#2A2A4A', W: '#9AA4FF', Y: ((time * 10) | 0) % 2 ? '#FFD34D' : '#FF4F6E' });
        }
        if (gem) spr(cx, GEM, gem.x * T + 4, gem.y * T + 4 + Math.round(Math.sin(time * 6)), { W: '#FFFFFF', C: '#4FD8FF' });
        const frame = ((time * 8) | 0) % 2;
        for (const g of guards) {
          const gx = Math.round(px(g)) + 2, gy = Math.round(py(g)) + 2 + (g.wait > 0 ? Math.round(Math.sin(time * 8 + g.i)) : 0);
          if (g.fr) { const flash = fright < 1.6 && ((time * 8) | 0) % 2; spr(cx, DIZZY, gx, gy, { C: flash ? '#FFFFFF' : '#3B4BFF', E: flash ? '#FF4F6E' : '#FFFFFF' }); }
          else { const [col, dk] = GCOL[g.i]; spr(cx, BOT[frame], gx, gy, { C: col, D: dk, E: '#FFFFFF', P: '#1A1030' }, g.dx < 0); }
        }
        if (!(state === 'dying' && ((time * 10) | 0) % 2) && state !== 'over') spr(cx, THIEF[(pl.dx || pl.dy) && state === 'play' ? frame : 0], Math.round(px(pl)) + 2, Math.round(py(pl)) + 2, TPAL, pl.face < 0);
        api.P.update(dt); api.P.draw(cx);
        cx.restore();
        cx.drawImage(scan, 0, 0, W, H);
        if (state === 'title') {
          cx.fillStyle = 'rgba(5,3,15,.72)'; cx.fillRect(0, 0, W, H);
          text('VAULT BANDIT', H / 2 - 40, '#FF4FD8', 26);
          text('8-BIT HEIST', H / 2 - 12, '#4FD8FF', 12);
          if (((time * 2) | 0) % 2) text(matchMedia('(pointer:coarse)').matches ? 'TAP TO START' : 'PRESS ANY KEY', H / 2 + 26, '#FFD34D', 14);
          text('ARCADE PASS REWARD · LV 50', H - 22, '#A99CD6', 9);
        }
        if (state === 'ready') text(`VAULT ${lvl} · READY!`, H / 2 + 24, '#FFD34D', 14);
        if (state === 'clear') text('VAULT CLEARED!', H / 2 + 24, '#5EE07A', 16);
        if (state === 'over') text('GAME OVER', H / 2 + 24, '#FF4F6E', 18);
      }

      load(); hud();
      api.loop(dt => { update(dt); draw(dt); });
    },
  };
})();
