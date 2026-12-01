/* ===== 19 Block Drop ===== */
DC.register({
  id: 'blockdrop', name: 'Block Drop', emoji: '🟦', color: '#5CC8FF', tag: 'Falling blocks, jelly style',
  how: '← → move, ↑ or X rotates, ↓ soft drop, Space hard drop. On phone use the buttons. Clear full lines to score.',
  create(api) {
    const COLS = 10, ROWS = 20, CS = 30, SIDE = 140, W = COLS * CS + SIDE + 30, H = ROWS * CS + 20, X0 = 10, Y0 = 10;
    const { cx, cv } = api.canvas(W, H, { bg: '#1B1433' }), P = api.P, S = DC.sfx;
    const SHAPES = { I: [[0, 1], [1, 1], [2, 1], [3, 1]], O: [[1, 0], [2, 0], [1, 1], [2, 1]], T: [[1, 0], [0, 1], [1, 1], [2, 1]], S: [[1, 0], [2, 0], [0, 1], [1, 1]], Z: [[0, 0], [1, 0], [1, 1], [2, 1]], J: [[0, 0], [0, 1], [1, 1], [2, 1]], L: [[2, 0], [0, 1], [1, 1], [2, 1]] };
    const COL = { I: '#5CC8FF', O: '#FFD34D', T: '#B98CFF', S: '#5EE07A', Z: '#FF5D73', J: '#5B7CFF', L: '#FF8A4C' };
    const board = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    let bag = [], cur, next, fallT = 0, score = 0, lines = 0, level = 1, over = false, clearing = null, lockT = 0, wob = Array.from({ length: ROWS }, () => 0);
    const take = () => { if (!bag.length) bag = DC.shuffle ? DC.shuffle(Object.keys(SHAPES)) : Object.keys(SHAPES).sort(() => Math.random() - .5); return bag.pop(); };
    function piece(k) { return { k, cells: SHAPES[k].map(c => [...c]), x: 3, y: k === 'I' ? -1 : 0 }; }
    next = piece(take());
    function spawn() { cur = next; next = piece(take()); if (collides(cur.cells, cur.x, cur.y)) { over = true; S.lose(); api.shake(12); api.after(800, () => api.end(score, { msg: `${lines} lines, level ${level}` })); } }
    function collides(cells, x, y) { return cells.some(([a, b]) => { const cx2 = a + x, cy2 = b + y; return cx2 < 0 || cx2 >= COLS || cy2 >= ROWS || (cy2 >= 0 && board[cy2][cx2]); }); }
    function rotate() {
      if (cur.k === 'O') return;
      const size = cur.k === 'I' ? 4 : 3, rc = cur.cells.map(([a, b]) => [size - 1 - b, a]);
      for (const kick of [0, -1, 1, -2, 2]) if (!collides(rc, cur.x + kick, cur.y)) { cur.cells = rc; cur.x += kick; S.tick(1.3); lockT = 0; return; }
      S.thud(1.8);
    }
    function moveX(d) { if (!collides(cur.cells, cur.x + d, cur.y)) { cur.x += d; S.tick(0.9); lockT = 0; } }
    function soft() { if (!collides(cur.cells, cur.x, cur.y + 1)) { cur.y++; score++; api.score(score); fallT = 0; return true; } return false; }
    function hard() { let n = 0; while (!collides(cur.cells, cur.x, cur.y + 1)) { cur.y++; n++; } score += n * 2; api.score(score); S.whoosh(1.4); api.shake(4); lock(); }
    function lock() {
      for (const [a, b] of cur.cells) { const y = b + cur.y; if (y < 0) { over = true; break; } board[y][a + cur.x] = { c: COL[cur.k], wob: 1 }; wob[y] = 1; }
      S.squish(1.1); P.burst(X0 + (cur.x + 1.5) * CS, Y0 + (cur.y + 2) * CS, COL[cur.k], 8, 120, { kind: 'blob' });
      if (over) { S.lose(); api.after(800, () => api.end(score, { msg: `${lines} lines` })); return; }
      const full = []; for (let y = 0; y < ROWS; y++) if (board[y].every(Boolean)) full.push(y);
      if (full.length) {
        clearing = { rows: full, t: 0 };
        full.forEach((y, i) => { for (let x = 0; x < COLS; x++) api.after(x * 18, () => { S.pop(0.9 + x * 0.05 + i * 0.1); P.burst(X0 + x * CS + CS / 2, Y0 + y * CS + CS / 2, [board[y][x]?.c || '#fff', '#fff'], 5, 180); }); });
        const pts = [0, 100, 300, 500, 800][full.length] * level; score += pts; lines += full.length; api.score(score);
        if (full.length >= 4) { S.win(); P.text(X0 + COLS * CS / 2, Y0 + full[0] * CS, 'JELLY TETRIS!', '#FFD34D', 30); api.shake(12); } else { S.ding(1 + full.length * 0.1); api.shake(4 + full.length * 2); }
        level = 1 + Math.floor(lines / 10); cur = null;
        api.after(260, () => { for (const y of full) { board.splice(y, 1); board.unshift(Array(COLS).fill(null)); } wob.fill(0.6); clearing = null; spawn(); });
      } else spawn();
    }
    spawn();
    const act = a => { if (over || !cur || clearing) return; if (a === 'l') moveX(-1); if (a === 'r') moveX(1); if (a === 'rot') rotate(); if (a === 'd') soft(); if (a === 'h') hard(); };
    const KM = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'rot', KeyW: 'rot', KeyX: 'rot', ArrowDown: 'd', KeyS: 'd', Space: 'h' };
    api.on(window, 'keydown', e => { const a = KM[e.code]; if (a) { e.preventDefault(); act(a); } });
    const pad = document.createElement('div'); pad.className = 'gbtns touch-only';
    pad.innerHTML = '<span style="display:flex;gap:8px"><button data-a="l" aria-label="Left">◀</button><button data-a="r" aria-label="Right">▶</button></span><span style="display:flex;gap:8px"><button data-a="d" aria-label="Soft drop">▼</button><button data-a="h" aria-label="Hard drop">⤓</button><button data-a="rot" aria-label="Rotate" style="background:#FF6FA3">⟳</button></span>';
    api.stage.appendChild(pad); api.stage.style.paddingBottom = matchMedia('(pointer:coarse)').matches ? '100px' : '';
    let rep = null;
    pad.querySelectorAll('button').forEach(b => {
      api.on(b, 'pointerdown', e => { e.preventDefault(); act(b.dataset.a); b.classList.add('down'); if ('lrd'.includes(b.dataset.a)) { clearInterval(rep); rep = setTimeout(function r() { act(b.dataset.a); rep = setTimeout(r, 60); }, 220); } });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => api.on(b, ev, () => { clearTimeout(rep); b.classList.remove('down'); }));
    });
    function cell(x, y, c, w = 0, ghost = false) {
      const px = X0 + x * CS, py = Y0 + y * CS;
      if (ghost) { cx.strokeStyle = c; cx.globalAlpha = .35; cx.lineWidth = 2; DC.rr(cx, px + 3, py + 3, CS - 6, CS - 6, 7); cx.stroke(); cx.globalAlpha = 1; return; }
      DC.jelly(cx, px + 1, py + 1, CS - 2, CS - 2, c, w, 7);
    }
    api.loop((dt, now) => {
      if (!over && cur && !clearing) {
        fallT += dt; const speed = Math.max(0.06, 0.8 - (level - 1) * 0.07);
        if (fallT >= speed) { fallT = 0; if (!soft()) { lockT += speed; if (lockT >= 0.45) { lockT = 0; lock(); } } else score--; }
      }
      wob = wob.map(w => Math.max(0, w - dt * 3));
      P.update(dt);
      cx.save(); api.applyShake(cx, dt);
      cx.fillStyle = '#1B1433'; cx.fillRect(-10, -10, W + 20, H + 20);
      cx.fillStyle = '#140E28'; DC.rr(cx, X0 - 4, Y0 - 4, COLS * CS + 8, ROWS * CS + 8, 12); cx.fill();
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) { cx.fillStyle = (x + y) % 2 ? '#1D153A' : '#1A1335'; cx.fillRect(X0 + x * CS, Y0 + y * CS, CS, CS); }
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const b = board[y][x]; if (!b) continue;
        if (clearing && clearing.rows.includes(y)) { cx.globalAlpha = 0.5 + Math.sin(now * 40) * 0.5; cell(x, y, '#fff'); cx.globalAlpha = 1; continue; }
        cell(x, y, b.c, Math.sin(now * 30 + x) * wob[y] * 0.08);
      }
      if (cur && !over) {
        let gy = cur.y; while (!collides(cur.cells, cur.x, gy + 1)) gy++;
        for (const [a, b] of cur.cells) cell(a + cur.x, b + gy, COL[cur.k], 0, true);
        for (const [a, b] of cur.cells) if (b + cur.y >= 0) cell(a + cur.x, b + cur.y, COL[cur.k]);
      }
      // side panel
      const sx = X0 + COLS * CS + 20;
      cx.fillStyle = '#A99CD6'; cx.font = '500 15px Fredoka, system-ui'; cx.textAlign = 'left'; cx.textBaseline = 'alphabetic';
      cx.fillText('Next', sx, 34);
      cx.fillStyle = '#231A48'; DC.rr(cx, sx, 44, SIDE - 10, 90, 12); cx.fill();
      if (next) for (const [a, b] of SHAPES[next.k]) DC.jelly(cx, sx + 14 + a * 24, 64 + b * 24, 22, 22, COL[next.k], 0, 6);
      const stat = (label, v, y) => { cx.fillStyle = '#A99CD6'; cx.font = '500 15px Fredoka, system-ui'; cx.fillText(label, sx, y); cx.fillStyle = '#fff'; cx.font = '700 26px Fredoka, system-ui'; cx.fillText(v, sx, y + 30); };
      stat('Lines', lines, 180); stat('Level', level, 250);
      P.draw(cx);
      cx.restore();
    });
  }
});
