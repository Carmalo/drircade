/* ===== 12 2048 Squish ===== */
DC.register({
  id: 'squish2048', name: '2048 Squish', emoji: '🔢', color: '#FFD34D', tag: 'Merge the jellies',
  how: 'Swipe or use the arrow keys to slide every jelly. Two of the same number squish into one. Reach 2048!',
  create(api) {
    const W = 500, H = 580, N = 4, G = 12, TS = (W - 40 - G * (N - 1)) / N, X0 = 20, Y0 = 80;
    const { cx, cv, pt } = api.canvas(W, H, { bg: '#1B1433' }), P = api.P, S = DC.sfx;
    let grid, tiles = [], score = 0, over = false, won = false, idc = 0;
    const COLORS = { 2: '#FFE9F2', 4: '#FFD3E4', 8: '#FFB07A', 16: '#FF8A4C', 32: '#FF6F6F', 64: '#FF4D5E', 128: '#FFD34D', 256: '#F2C230', 512: '#5EE07A', 1024: '#5CC8FF', 2048: '#B98CFF' };
    const col = v => COLORS[v] || '#7A5CFF';
    function empty() { const e = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!grid[y][x]) e.push({ x, y }); return e; }
    function add() { const e = empty(); if (!e.length) return; const c = DC.pick(e); const t = { id: idc++, v: Math.random() < 0.9 ? 2 : 4, x: c.x, y: c.y, px: c.x, py: c.y, born: 0, merge: 0 }; grid[c.y][c.x] = t; tiles.push(t); }
    function reset() { grid = Array.from({ length: N }, () => Array(N).fill(null)); tiles = []; add(); add(); }
    reset();
    let anim = 1;
    function move(dx, dy) {
      if (over) return;
      let moved = false, merges = [];
      tiles.forEach(t => { t.px = t.x; t.py = t.y; t.merged = false; });
      const order = [...Array(N).keys()]; if (dx > 0 || dy > 0) order.reverse();
      for (const a of order) for (const b of order) {
        const x = dx ? a : b, y = dy ? a : b, t = grid[y][x]; if (!t) continue;
        let nx = x, ny = y;
        while (true) {
          const tx = nx + dx, ty = ny + dy; if (tx < 0 || ty < 0 || tx >= N || ty >= N) break;
          const o = grid[ty][tx];
          if (!o) { nx = tx; ny = ty; continue; }
          if (o.v === t.v && !o.merged && !t.merged) { nx = tx; ny = ty; merges.push({ keep: o, gone: t }); }
          break;
        }
        if (nx !== x || ny !== y) {
          moved = true; grid[y][x] = null;
          const m = merges.find(m => m.gone === t && m.keep.x === nx && m.keep.y === ny);
          if (m) { m.keep.merged = true; t.x = nx; t.y = ny; t.dead = true; } else { grid[ny][nx] = t; t.x = nx; t.y = ny; }
        }
      }
      if (!moved) { S.thud(1.6); api.shake(2); return; }
      anim = 0; S.whoosh(1.4);
      api.after(110, () => {
        let best = 0;
        for (const m of merges) {
          m.keep.v *= 2; m.keep.merge = 1; score += m.keep.v; best = Math.max(best, m.keep.v);
          const cxp = X0 + m.keep.x * (TS + G) + TS / 2, cyp = Y0 + m.keep.y * (TS + G) + TS / 2;
          P.burst(cxp, cyp, [col(m.keep.v), '#fff'], 10 + Math.log2(m.keep.v) * 2, 200, { kind: 'blob' });
          if (m.keep.v >= 128) P.ring(cxp, cyp, col(m.keep.v), TS / 2, 200, 0.4);
        }
        tiles = tiles.filter(t => !t.dead);
        if (merges.length) { S.squish(0.7 + Math.log2(best) * 0.09); if (merges.length > 1) S.pop(0.8 + Math.log2(best) * 0.06); api.shake(Math.min(6, merges.length * 1.5)); }
        api.score(score);
        if (best >= 2048 && !won) { won = true; S.win(); P.burst(W / 2, H / 2, DC.PALETTE, 80, 400); P.text(W / 2, H / 2, '2048!!', '#FFD34D', 60); }
        add();
        if (!canMove()) { over = true; S.lose(); api.after(800, () => api.end(score, { msg: `Biggest jelly: ${Math.max(...tiles.map(t => t.v))}` })); }
      });
    }
    function canMove() {
      if (empty().length) return true;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = grid[y][x].v; if ((x < N - 1 && grid[y][x + 1].v === v) || (y < N - 1 && grid[y + 1][x].v === v)) return true; }
      return false;
    }
    const KM = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
    api.on(window, 'keydown', e => { const d = KM[e.code]; if (d) { e.preventDefault(); if (anim >= 1) move(...d); } });
    let sw = null;
    api.on(cv, 'pointerdown', e => { sw = pt(e); });
    api.on(cv, 'pointermove', e => { if (!sw) return; const p = pt(e), dx = p.x - sw.x, dy = p.y - sw.y; if (Math.hypot(dx, dy) > 30) { if (anim >= 1) (Math.abs(dx) > Math.abs(dy) ? move(Math.sign(dx), 0) : move(0, Math.sign(dy))); sw = null; } });
    api.on(window, 'pointerup', () => sw = null);
    api.loop((dt, now) => {
      anim = Math.min(1, anim + dt * 9);
      for (const t of tiles) { t.born = Math.min(1, t.born + dt * 6); t.merge = Math.max(0, t.merge - dt * 4); }
      P.update(dt);
      cx.save(); api.applyShake(cx, dt);
      cx.fillStyle = '#1B1433'; cx.fillRect(-10, -10, W + 20, H + 20);
      cx.fillStyle = '#2C2152'; DC.rr(cx, X0 - 10, Y0 - 10, W - 20, W - 20, 22); cx.fill();
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { cx.fillStyle = '#1F1640'; DC.rr(cx, X0 + x * (TS + G), Y0 + y * (TS + G), TS, TS, 16); cx.fill(); }
      const e = 1 - Math.pow(1 - anim, 3);
      for (const t of [...tiles].sort((a, b) => (a.dead ? 0 : 1) - (b.dead ? 0 : 1))) {
        const gx = DC.lerp(t.px, t.x, e), gy = DC.lerp(t.py, t.y, e);
        const x = X0 + gx * (TS + G), y = Y0 + gy * (TS + G);
        const s = (t.born < 1 ? 0.3 + 0.7 * (1 - Math.pow(1 - t.born, 3)) : 1);
        const w = t.merge * Math.sin(now * 40) * 0.12 + t.merge * 0.08;
        cx.save(); cx.translate(x + TS / 2, y + TS / 2); cx.scale(s, s); cx.translate(-TS / 2, -TS / 2);
        DC.jelly(cx, 0, 0, TS, TS, col(t.v), w, 16);
        cx.fillStyle = t.v <= 4 ? '#7A3B55' : '#fff'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
        cx.font = `700 ${t.v < 100 ? 44 : t.v < 1000 ? 36 : 28}px Fredoka, system-ui`;
        cx.save(); cx.translate(TS / 2, TS / 2 + 4); cx.scale(1 + w, 1 - w); cx.fillText(t.v, 0, 0); cx.restore();
        cx.restore();
      }
      P.draw(cx);
      cx.restore();
    });
  }
});
