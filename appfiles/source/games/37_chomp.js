/* ===== 37 Chomp Maze (inspired by classic maze-chase arcade games) ===== */
DC.register({
  id: 'chomp', cat: 'arcade', isNew: true, name: 'Chomp Maze', emoji: '🟡', color: '#FFD34D', tag: 'Eat dots, dodge the blobs',
  how: 'Arrows / WASD or swipe to steer. Eat every dot to clear the maze. Big dots make the blobs scared, so chomp them for big points. Use the side tunnels to escape.',
  create(api) {
    const MAP = [
      '###################', '#........#........#', '#o##.###.#.###.##o#', '#.................#', '#.##.#.#####.#.##.#', '#....#.......#....#',
      '####.#### ####.####', '####.#       #.####', '####.# ##-## #.####', '    .  #   #  .    ', '####.# ##### #.####', '####.#       #.####',
      '####.# ##### #.####', '#........#........#', '#.##.###.#.###.##.#', '#o.#...........#.o#', '##.#.#.#####.#.#.##', '#....#...#...#....#',
      '#.######.#.######.#', '#.................#', '###################'];
    const CW = 19, CH = 21, T = 28, TOP = 50, W = CW * T, H = CH * T + TOP + 10, { cx, cv, pt } = api.canvas(W, H, { bg: '#0B0720' }), P = api.P, S = DC.sfx;
    const DIRS = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] }, REV = { u: 'd', d: 'u', l: 'r', r: 'l' };
    const wall = (x, y) => { if (y === 9 && (x < 0 || x >= CW)) return false; if (x < 0 || x >= CW || y < 0 || y >= CH) return true; return MAP[y][x] === '#'; };
    const door = (x, y) => MAP[y] && MAP[y][x] === '-';
    let dots, level = 1, score = 0, lives = 3, pl, ghosts, fright = 0, frightChain = 0, mode = 'ready', modeT = 0, phaseT = 0, scatter = true, t = 0, want = null, fruit = null, eaten = 0;
    const GC = [['#FF5D73', 'chase'], ['#FF9ED6', 'ambush'], ['#5CE1FF', 'flank'], ['#FFB347', 'shy']];
    function resetDots() { dots = new Map(); MAP.forEach((r, y) => [...r].forEach((c, x) => { if (c === '.' || c === 'o') dots.set(x + ',' + y, c); })); eaten = 0; }
    function resetActors() {
      pl = { x: 9, y: 15, nx: 9, ny: 15, p: 0, dir: 'l', mouth: 0 }; want = 'l';
      ghosts = GC.map(([col, ai], i) => ({ col, ai, x: 8 + (i % 3), y: 9, nx: 8 + (i % 3), ny: 9, p: 0, dir: 'u', state: i === 0 ? 'out' : 'home', release: [0, 2, 5, 9][i] / Math.min(2, 1 + level * .15), sx: i < 2 ? CW - 2 : 1, sy: i % 2 ? CH - 2 : 1 }));
      Object.assign(ghosts[0], { x: 9, nx: 9, y: 7, ny: 7, dir: 'l' });
      fright = 0; mode = 'ready'; modeT = 0; phaseT = 0; scatter = true;
    }
    resetDots(); resetActors();
    const key = (x, y) => x + ',' + y;
    const passable = (x, y, g) => { const wx = ((x % CW) + CW) % CW; if (door(wx, y)) return !!g && (g.state === 'exit' || g.state === 'eyes'); return !wall(x, y); };
    const plSpeed = () => 7.2 + Math.min(2, level * .25);
    const gSpeed = g => g.state === 'eyes' ? 14 : fright > 0 && g.state === 'out' ? 4.2 : (g.y === 9 && (g.x < 4 || g.x > 14)) ? 4 : 6.6 + Math.min(2.4, level * .35);
    // input
    api.on(window, 'keydown', e => { const m = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' }[e.code]; if (m) { e.preventDefault(); want = m; if (mode === 'ready') mode = 'play'; } });
    let sw = null;
    api.on(cv, 'pointerdown', e => { e.preventDefault(); sw = pt(e); if (mode === 'ready') mode = 'play'; });
    api.on(cv, 'pointermove', e => { if (!sw) return; const p = pt(e), dx = p.x - sw.x, dy = p.y - sw.y; if (Math.hypot(dx, dy) > 18) { want = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : (dy > 0 ? 'd' : 'u'); sw = p; } });
    api.on(window, 'pointerup', () => sw = null);

    function stepPlayer(dt) {
      // instant reverse
      if (want === REV[pl.dir] && pl.p > 0) { [pl.x, pl.nx] = [pl.nx, pl.x]; [pl.y, pl.ny] = [pl.ny, pl.y]; pl.p = 1 - pl.p; pl.dir = want; }
      if (pl.p === 0) {
        const [wx, wy] = DIRS[want]; if (passable(pl.x + wx, pl.y + wy)) pl.dir = want;
        const [dx, dy] = DIRS[pl.dir]; if (passable(pl.x + dx, pl.y + dy)) { pl.nx = pl.x + dx; pl.ny = pl.y + dy; } else return;
      }
      pl.p += plSpeed() * dt; pl.mouth += dt * 14;
      if (pl.p >= 1) {
        pl.x = ((pl.nx % CW) + CW) % CW; pl.y = pl.ny; pl.p = 0; pl.nx = pl.x; pl.ny = pl.y;
        const k = key(pl.x, pl.y), d = dots.get(k);
        if (d) {
          dots.delete(k); eaten++;
          if (d === 'o') { score += 50; fright = Math.max(2.5, 7 - level * .6); frightChain = 0; S.bigpop(.8); ghosts.forEach(g => { if (g.state === 'out') { g.dir = REV[g.dir]; } }); P.ring(px(pl), py(pl), '#fff', 8, 200, .4); }
          else { score += 10; S.pop(eaten % 2 ? 1.5 : 1.7); }
          if (eaten === 70 || eaten === 150) fruit = { t: 9, x: 9, y: 11 };
          api.score(score);
          if (!dots.size) { mode = 'clear'; modeT = 0; S.win(); }
        }
        if (fruit && pl.x === fruit.x && pl.y === fruit.y) { score += 100 * level; S.coin(1.3); P.text(px(pl), py(pl) - 14, `+${100 * level}`, '#FF6FA3', 20); fruit = null; api.score(score); }
      }
    }
    function target(g) {
      if (g.state === 'eyes') return [9, 9];
      if (g.state === 'exit') return [9, 7];
      if (scatter) return [g.sx, g.sy];
      const [dx, dy] = DIRS[pl.dir];
      if (g.ai === 'chase') return [pl.x, pl.y];
      if (g.ai === 'ambush') return [pl.x + dx * 4, pl.y + dy * 4];
      if (g.ai === 'flank') { const r = ghosts[0]; return [pl.x + dx * 2 * 2 - r.x, pl.y + dy * 2 * 2 - r.y]; }
      return Math.hypot(g.x - pl.x, g.y - pl.y) > 8 ? [pl.x, pl.y] : [g.sx, g.sy];
    }
    function stepGhost(g, dt) {
      if (g.state === 'home') { g.release -= dt; g.bob = (g.bob || 0) + dt * 6; if (g.release <= 0) { g.state = 'exit'; g.x = g.nx = 9; g.y = g.ny = 9; } return; }
      if (g.p === 0) {
        if (g.state === 'exit' && g.x === 9 && g.y === 7) g.state = 'out';
        if (g.state === 'eyes' && g.x === 9 && g.y === 9) { g.state = 'exit'; }
        const opts = Object.keys(DIRS).filter(d => d !== REV[g.dir] && passable(g.x + DIRS[d][0], g.y + DIRS[d][1], g));
        const list = opts.length ? opts : [REV[g.dir]];
        let pick;
        if (fright > 0 && g.state === 'out') pick = DC.pick(list);
        else { const [tx, ty] = target(g); let bd = 1e9; for (const d of list) { const nx = g.x + DIRS[d][0], ny = g.y + DIRS[d][1], dd = (nx - tx) ** 2 + (ny - ty) ** 2; if (dd < bd) { bd = dd; pick = d; } } }
        g.dir = pick; g.nx = g.x + DIRS[pick][0]; g.ny = g.y + DIRS[pick][1];
      }
      g.p += gSpeed(g) * dt;
      if (g.p >= 1) { g.x = ((g.nx % CW) + CW) % CW; g.y = g.ny; g.p = 0; g.nx = g.x; g.ny = g.y; }
    }
    const px = e => { let x = DC.lerp(e.x, e.nx, e.p); if (Math.abs(e.nx - e.x) > 1) x = e.x; return x * T + T / 2; };
    const py = e => DC.lerp(e.y, e.ny, e.p) * T + T / 2 + TOP;
    function caught() {
      lives--; mode = 'dying'; modeT = 0; S.lose(); api.shake(10);
      P.burst(px(pl), py(pl), ['#FFD34D', '#fff'], 30, 260);
    }
    // pre-render walls
    const wc = document.createElement('canvas'); wc.width = W * 2; wc.height = H * 2; const wx = wc.getContext('2d'); wx.scale(2, 2);
    wx.strokeStyle = '#6A5CFF'; wx.lineWidth = 3; wx.lineCap = 'round'; wx.lineJoin = 'round'; wx.shadowColor = '#8C7CFF'; wx.shadowBlur = 8;
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) if (wall(x, y)) { wx.fillStyle = '#160F3E'; wx.fillRect(x * T - .5, y * T + TOP - .5, T + 1, T + 1); }
    const isW = (x, y) => x < 0 || x >= CW || y < 0 || y >= CH ? (y === 9 ? false : true) : MAP[y][x] === '#';
    wx.beginPath();
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) if (wall(x, y)) {
      const X = x * T, Y = y * T + TOP, i = 5;
      if (!isW(x, y - 1)) { wx.moveTo(X, Y + i); wx.lineTo(X + T, Y + i); }
      if (!isW(x, y + 1)) { wx.moveTo(X, Y + T - i); wx.lineTo(X + T, Y + T - i); }
      if (!isW(x - 1, y)) { wx.moveTo(X + i, Y); wx.lineTo(X + i, Y + T); }
      if (!isW(x + 1, y)) { wx.moveTo(X + T - i, Y); wx.lineTo(X + T - i, Y + T); }
    }
    wx.stroke();
    wx.shadowBlur = 0; wx.fillStyle = '#FF9ED6'; wx.fillRect(9 * T + 2, 8 * T + TOP + T / 2 - 2, T - 4, 4);

    api.loop((dt, now) => {
      t += dt; modeT += dt;
      if (mode === 'play') {
        if (fright > 0) fright -= dt; else { phaseT += dt; const len = scatter ? Math.max(3, 7 - level) : 20; if (phaseT > len) { phaseT = 0; scatter = !scatter; ghosts.forEach(g => { if (g.state === 'out') g.dir = REV[g.dir]; }); } }
        stepPlayer(dt);
        for (const g of ghosts) {
          stepGhost(g, dt);
          if (g.state !== 'out') continue;
          if (Math.hypot(px(g) - px(pl), py(g) - py(pl)) < T * .7) {
            if (fright > 0) { g.state = 'eyes'; frightChain++; const pts = 200 * 2 ** (frightChain - 1); score += pts; api.score(score); S.bigpop(1.4); S.coin(1.5); P.text(px(g), py(g), `+${pts}`, '#5CE1FF', 22); P.burst(px(g), py(g), g.col, 20, 240, { kind: 'blob' }); }
            else { caught(); break; }
          }
        }
        if (fruit) { fruit.t -= dt; if (fruit.t <= 0) fruit = null; }
      } else if (mode === 'dying' && modeT > 1.6) {
        if (lives <= 0) { mode = 'over'; api.end(score, { msg: `Reached maze ${level}` }); }
        else resetActors();
      } else if (mode === 'clear' && modeT > 2) { level++; resetDots(); resetActors(); S.level(); }
      P.update(dt);
      // draw
      cx.save(); api.applyShake(cx, dt);
      cx.fillStyle = '#0B0720'; cx.fillRect(-10, -10, W + 20, H + 20);
      if (mode === 'clear' && Math.sin(modeT * 18) > 0) cx.filter = 'brightness(1.8)';
      cx.drawImage(wc, 0, 0, W, H); cx.filter = 'none';
      for (const [k, d] of dots) { const [x, y] = k.split(',').map(Number), X = x * T + T / 2, Y = y * T + T / 2 + TOP; cx.fillStyle = '#FFE2B8'; cx.beginPath(); cx.arc(X, Y, d === 'o' ? 7 + Math.sin(t * 8) * 1.5 : 2.8, 0, 7); cx.fill(); }
      if (fruit) { cx.font = '22px system-ui'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(['🍒', '🍓', '🍊', '🍎', '🍇', '🍉'][(level - 1) % 6], fruit.x * T + T / 2, fruit.y * T + T / 2 + TOP); }
      for (const g of ghosts) {
        const X = g.state === 'home' ? (g.x * T + T / 2) : px(g), Y = g.state === 'home' ? 9 * T + T / 2 + TOP + Math.sin(g.bob || 0) * 3 : py(g);
        const fr = fright > 0 && g.state === 'out', blink = fr && fright < 1.6 && Math.sin(t * 20) > 0;
        if (g.state !== 'eyes') {
          cx.fillStyle = fr ? (blink ? '#fff' : '#3B4BFF') : g.col;
          cx.beginPath(); cx.arc(X, Y - 2, T * .46, Math.PI, 0); cx.lineTo(X + T * .46, Y + T * .42);
          for (let i = 0; i < 4; i++) { const xx = X + T * .46 - (i + .5) * T * .23; cx.quadraticCurveTo(xx, Y + T * .42 - (i % 2 ? -4 : 6) + Math.sin(t * 14 + i) * 2, X + T * .46 - (i + 1) * T * .23, Y + T * .42); }
          cx.closePath(); cx.fill();
        }
        if (fr && g.state === 'out') { cx.fillStyle = blink ? '#FF5D73' : '#FFE2B8'; cx.fillRect(X - 6, Y - 5, 3, 3); cx.fillRect(X + 3, Y - 5, 3, 3); cx.strokeStyle = cx.fillStyle; cx.lineWidth = 1.5; cx.beginPath(); for (let i = 0; i < 5; i++) cx.lineTo(X - 7 + i * 3.5, Y + 5 + (i % 2) * 2); cx.stroke(); }
        else { const [dx, dy] = DIRS[g.dir]; cx.fillStyle = '#fff'; cx.beginPath(); cx.ellipse(X - 5, Y - 4, 4, 5, 0, 0, 7); cx.ellipse(X + 5, Y - 4, 4, 5, 0, 0, 7); cx.fill(); cx.fillStyle = '#1A1060'; cx.beginPath(); cx.arc(X - 5 + dx * 2, Y - 4 + dy * 2, 2.2, 0, 7); cx.arc(X + 5 + dx * 2, Y - 4 + dy * 2, 2.2, 0, 7); cx.fill(); }
      }
      if (mode !== 'over') {
        const X = px(pl), Y = py(pl), ang = { r: 0, d: Math.PI / 2, l: Math.PI, u: -Math.PI / 2 }[pl.dir];
        const dying = mode === 'dying', m = dying ? Math.min(Math.PI, modeT * 2.2) : (Math.abs(Math.sin(pl.mouth)) * .7 + .05);
        if (!(dying && modeT > 1.4)) {
          const g = cx.createRadialGradient(X - 4, Y - 5, 2, X, Y, T * .5); g.addColorStop(0, '#FFF2A8'); g.addColorStop(1, '#FFC81F');
          cx.fillStyle = g; cx.beginPath(); cx.moveTo(X, Y); cx.arc(X, Y, T * .47, ang + m, ang + Math.PI * 2 - m); cx.closePath(); cx.fill();
          if (!dying) { const ex = Math.cos(ang - 1.1) * 6, ey = Math.sin(ang - 1.1) * 6; cx.fillStyle = '#2A1630'; cx.beginPath(); cx.arc(X + ex, Y + ey, 2, 0, 7); cx.fill(); }
        }
      }
      P.draw(cx);
      cx.textBaseline = 'middle'; cx.font = '700 22px Fredoka, system-ui'; cx.textAlign = 'left'; cx.fillStyle = '#fff'; cx.fillText(score.toLocaleString(), 12, 26);
      cx.textAlign = 'center'; cx.fillStyle = '#FFD34D'; cx.fillText(`MAZE ${level}`, W / 2, 26);
      cx.textAlign = 'right'; cx.fillStyle = '#FFD34D'; cx.fillText('●'.repeat(Math.max(0, lives)), W - 12, 26);
      if (mode === 'ready') { cx.textAlign = 'center'; cx.fillStyle = '#FFD34D'; cx.font = '700 22px Fredoka, system-ui'; cx.globalAlpha = .6 + Math.sin(t * 5) * .4; cx.fillText('READY? press an arrow / swipe', W / 2, 11 * T + T / 2 + TOP); cx.globalAlpha = 1; }
      if (mode === 'clear') { cx.textAlign = 'center'; cx.fillStyle = '#5EE07A'; cx.font = '700 30px Fredoka, system-ui'; cx.fillText('MAZE CLEAR!', W / 2, 11 * T + T / 2 + TOP); }
      cx.restore();
    });
  }
});
