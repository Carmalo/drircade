/* ===== 15 Pop Chain ===== */
DC.register({
  id: 'popchain', name: 'Pop Chain', emoji: '🔗', color: '#FF6FA3', tag: 'Pop big groups',
  how: 'Tap a group of 2+ touching bubbles of the same colour to pop them. Bigger groups score way more. Clear the board for a huge bonus.',
  create(api) {
    const C = 10, R = 12, CS = 46, W = C * CS + 20, H = R * CS + 90, X0 = 10, Y0 = 80;
    const { cx, cv, pt } = api.canvas(W, H, { bg: '#1B1433' }), P = api.P, S = DC.sfx;
    const COLS = [['#FF6FA3', '255,111,163'], ['#FFD34D', '255,211,77'], ['#5EE07A', '94,224,122'], ['#5CC8FF', '92,200,255'], ['#B98CFF', '185,140,255']];
    let grid = [], score = 0, over = false, hover = [], busy = 0;
    for (let x = 0; x < C; x++) { grid[x] = []; for (let y = 0; y < R; y++) grid[x][y] = { c: DC.randi(0, 4), dy: -(R - y) * CS - DC.rand(0, 200), vy: 0, sq: 0 }; }
    const get = (x, y) => (x < 0 || y < 0 || x >= grid.length || y >= R) ? null : grid[x][y];
    function group(x, y) {
      const s = get(x, y); if (!s) return [];
      const out = [], seen = new Set([x + ',' + y]), st = [[x, y]];
      while (st.length) { const [a, b] = st.pop(); out.push([a, b]); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (a + dx) + ',' + (b + dy), o = get(a + dx, b + dy); if (o && o.c === s.c && !seen.has(k)) { seen.add(k); st.push([a + dx, b + dy]); } } }
      return out;
    }
    const cellAt = p => [Math.floor((p.x - X0) / CS), R - 1 - Math.floor((p.y - Y0) / CS)];
    function pos(x, y) { return { x: X0 + x * CS + CS / 2, y: Y0 + (R - 1 - y) * CS + CS / 2 }; }
    function tap(p) {
      if (over || busy > 0) return;
      const [x, y] = cellAt(p), g = group(x, y);
      if (g.length < 2) { if (g.length) { S.thud(1.5); grid[x][y].sq = 1; } return; }
      const color = grid[x][y].c, pts = g.length * g.length * 5;
      score += pts; api.score(score);
      g.sort((a, b) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(b[0] - x, b[1] - y));
      busy = 1;
      g.forEach(([a, b], i) => {
        const o = grid[a][b]; o.dead = true; o.popAt = i * 0.03;
        api.after(i * 30, () => { const q = pos(a, b); S.pop(0.8 + Math.min(i, 30) * 0.035); P.burst(q.x, q.y, [COLS[color][0], '#fff'], 8, 200); P.ring(q.x, q.y, COLS[color][0], 10, 120, 0.3); });
      });
      api.after(g.length * 30 + 60, () => {
        P.text(pos(x, y).x, pos(x, y).y, `+${pts}`, COLS[color][0], 18 + Math.min(20, g.length));
        if (g.length >= 10) { S.ding(1 + g.length * 0.01); api.shake(6); }
        collapse(); busy = 0;
      });
    }
    function collapse() {
      for (let x = 0; x < grid.length; x++) {
        const col = grid[x].filter(o => o && !o.dead), old = grid[x];
        for (let y = 0; y < R; y++) {
          const o = col[y] || null;
          if (o) { const from = old.indexOf(o); if (from !== y) { o.dy = (y - from) * CS; o.vy = 0; } }
          grid[x][y] = o;
        }
      }
      // remove empty columns, slide left
      const before = grid.length; grid = grid.filter(col => col.some(Boolean)); while (grid.length < before) grid.push(Array(R).fill(null));
      grid.forEach((col, x) => col.forEach(o => { if (o && o.col != null && o.col !== x) o.dx = (o.col - x) * CS; if (o) o.col = x; }));
      api.after(260, () => S.squish(1.3));
      // end?
      const left = grid.flat().filter(Boolean).length;
      let moves = false; for (let x = 0; x < C && !moves; x++) for (let y = 0; y < R; y++) if (get(x, y) && group(x, y).length > 1) { moves = true; break; }
      if (!moves) {
        over = true;
        const bonus = left === 0 ? 2000 : Math.max(0, 500 - left * 25);
        if (bonus) { score += bonus; api.score(score); P.text(W / 2, H / 2, left === 0 ? `CLEARED! +${bonus}` : `+${bonus} bonus`, '#FFD34D', 34); S.win(); } else S.lose();
        api.after(1300, () => api.end(score, { msg: left === 0 ? 'Board cleared!' : `${left} bubbles left` }));
      }
    }
    grid.forEach((col, x) => col.forEach(o => { o.col = x; }));
    api.on(cv, 'pointerdown', e => tap(pt(e)));
    api.on(cv, 'pointermove', e => { const [x, y] = cellAt(pt(e)); const g = get(x, y) ? group(x, y) : []; hover = g.length > 1 ? g : []; });
    api.on(cv, 'pointerleave', () => hover = []);
    let landed = new Set();
    api.loop((dt, now) => {
      P.update(dt);
      cx.save(); api.applyShake(cx, dt);
      cx.fillStyle = '#1B1433'; cx.fillRect(-10, -10, W + 20, H + 20);
      cx.fillStyle = '#231A48'; DC.rr(cx, X0 - 4, Y0 - 4, C * CS + 8, R * CS + 8, 16); cx.fill();
      const hs = new Set(hover.map(([a, b]) => a + ',' + b));
      cx.textAlign = 'center'; cx.fillStyle = '#A99CD6'; cx.font = '500 16px Fredoka, system-ui'; cx.textBaseline = 'middle';
      cx.fillText(hover.length > 1 ? `${hover.length} bubbles → +${hover.length * hover.length * 5}` : 'Pop groups of 2 or more', W / 2, 44);
      for (let x = 0; x < grid.length; x++) for (let y = 0; y < R; y++) {
        const o = grid[x][y]; if (!o) continue;
        if (o.dy) { o.vy += 2400 * dt; o.dy = Math.min(0, o.dy + o.vy * dt); if (o.dy === 0) { o.vy = 0; o.sq = 0.7; } }
        if (o.dx) { o.dx -= Math.sign(o.dx) * Math.min(Math.abs(o.dx), 900 * dt); }
        o.sq = Math.max(0, (o.sq || 0) - dt * 4);
        if (o.dead) continue;
        const q = pos(x, y), lift = hs.has(x + ',' + y) ? 1.1 + Math.sin(now * 12) * 0.04 : 1, w = Math.sin(now * 30) * o.sq * 0.12;
        cx.save(); cx.translate(q.x + (o.dx || 0), q.y + o.dy); cx.scale(lift + w, lift - w);
        DC.bubble(cx, 0, 0, CS * 0.45, COLS[o.c][1]);
        cx.restore();
      }
      P.draw(cx);
      cx.restore();
    });
  }
});
