/* ===== 49 Bubble Blast (inspired by classic bubble shooter puzzles) ===== */
DC.register({
  id: 'bubbleblast', cat: 'puzzle', isNew: true, name: 'Bubble Blast', emoji: '🔵', color: '#5CC8FF', tag: 'Aim, match 3, drop the rest',
  how: 'Aim with the mouse or your finger and let go (or click) to shoot. Bounce off the walls. Hit 3+ of the same colour to pop them, anything left hanging falls for bonus points. Every few shots a new row pushes down.',
  create(api) {
    const W = 480, H = 720, { cx, cv, pt } = api.canvas(W, H, { bg: '#1E1640' }), P = api.P, S = DC.sfx;
    const RAD = 21, DX = RAD * 2, DY = RAD * 1.74, COLS = 11, LEFT = (W - COLS * DX) / 2 + RAD, SX = W / 2, SY = H - 70, LOSE = SY - 70;
    const COLR = ['#FF6FA3', '#FFD34D', '#5EE07A', '#5CC8FF', '#B98CFF', '#FF8A4C'];
    let grid = [], top = 40, shot = null, cur, nxt, aim = -Math.PI / 2, shots = 0, score = 0, over = false, falling = [], pops = [], t = 0, ncol = 4, rowParity = 0;
    const cols = r => ((r + rowParity) % 2 ? COLS - 1 : COLS);
    const pos = (r, c) => ({ x: LEFT + c * DX + ((r + rowParity) % 2 ? RAD : 0), y: top + r * DY });
    const colorsLeft = () => { const s = new Set(); grid.forEach(row => row.forEach(v => v != null && s.add(v))); return [...s]; };
    const pickColor = () => { const l = colorsLeft(); return l.length ? DC.pick(l) : DC.randi(0, ncol - 1); };
    for (let r = 0; r < 7; r++) grid.push(Array.from({ length: cols(r) }, () => DC.randi(0, ncol - 1)));
    cur = pickColor(); nxt = pickColor();
    function setAim(p) { aim = DC.clamp(Math.atan2(p.y - SY, p.x - SX), -Math.PI + .12, -.12); }
    let holding = false;
    api.on(cv, 'pointerdown', e => { e.preventDefault(); holding = true; setAim(pt(e)); });
    api.on(cv, 'pointermove', e => setAim(pt(e)));
    api.on(cv, 'pointerup', e => { setAim(pt(e)); if (holding || e.pointerType === 'mouse') fire(); holding = false; });
    api.on(window, 'keydown', e => { if (e.code === 'ArrowLeft') aim = Math.max(-Math.PI + .12, aim - .06); if (e.code === 'ArrowRight') aim = Math.min(-.12, aim + .06); if (e.code === 'Space') { e.preventDefault(); fire(); } });
    function fire() { if (shot || over) return; shot = { x: SX, y: SY, vx: Math.cos(aim) * 900, vy: Math.sin(aim) * 900, k: cur }; cur = nxt; nxt = pickColor(); S.zap(2); }
    const neighbors = (r, c) => { const odd = (r + rowParity) % 2; const d = odd ? [[0, -1], [0, 1], [-1, 0], [-1, 1], [1, 0], [1, 1]] : [[0, -1], [0, 1], [-1, -1], [-1, 0], [1, -1], [1, 0]]; return d.map(([dr, dc]) => [r + dr, c + dc]).filter(([rr, cc]) => rr >= 0 && rr < grid.length && cc >= 0 && cc < cols(rr)); };
    function snap(x, y) {
      let best = null, bd = 1e9;
      for (let r = 0, n = grid.length + 1; r < n; r++) { if (!grid[r]) grid[r] = Array(cols(r)).fill(null); for (let c = 0; c < cols(r); c++) { if (grid[r][c] != null) continue; const p = pos(r, c), d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd) { bd = d; best = [r, c]; } } }
      return best;
    }
    function settle(k, x, y) {
      const [r, c] = snap(x, y); grid[r][c] = k; S.thud(1.6);
      // match
      const seen = new Set([r + ',' + c]), st = [[r, c]], grp = [];
      while (st.length) { const [a, b] = st.pop(); grp.push([a, b]); for (const [nr, nc] of neighbors(a, b)) { const key = nr + ',' + nc; if (!seen.has(key) && grid[nr][nc] === k) { seen.add(key); st.push([nr, nc]); } } }
      if (grp.length >= 3) {
        grp.forEach(([a, b], i) => { const p = pos(a, b); grid[a][b] = null; api.after(i * 35, () => { S.pop(1 + i * .05); P.burst(p.x, p.y, [COLR[k], '#fff'], 8, 180); }); });
        score += grp.length * 10;
        // floating
        const conn = new Set(), q = []; for (let cc = 0; cc < cols(0); cc++) if (grid[0][cc] != null) { conn.add('0,' + cc); q.push([0, cc]); }
        while (q.length) { const [a, b] = q.pop(); for (const [nr, nc] of neighbors(a, b)) { const key = nr + ',' + nc; if (!conn.has(key) && grid[nr][nc] != null) { conn.add(key); q.push([nr, nc]); } } }
        let dropped = 0;
        for (let a = 0; a < grid.length; a++) for (let b = 0; b < cols(a); b++) if (grid[a][b] != null && !conn.has(a + ',' + b)) { const p = pos(a, b); falling.push({ x: p.x, y: p.y, vx: DC.rand(-60, 60), vy: DC.rand(-200, 0), k: grid[a][b] }); grid[a][b] = null; dropped++; }
        if (dropped) { score += dropped * 25 * Math.min(4, 1 + dropped / 5); S.bigpop(1); api.shake(4 + Math.min(10, dropped)); P.text(W / 2, H / 2, `DROP ×${dropped}!`, '#FFD34D', 32); }
        api.score(Math.round(score));
      } else { shots++; if (shots % Math.max(4, 8 - Math.floor(score / 1500)) === 0) pushRow(); }
      while (grid.length && grid[grid.length - 1].every(v => v == null)) grid.pop();
      if (!colorsLeft().length) { score += 1000; api.score(Math.round(score)); S.win(); P.text(W / 2, H / 3, 'CLEARED! +1000', '#5EE07A', 34); ncol = Math.min(6, ncol + 1); for (let r = 0; r < 6; r++) grid[r] = Array.from({ length: cols(r) }, () => DC.randi(0, ncol - 1)); cur = pickColor(); nxt = pickColor(); }
      for (let a = 0; a < grid.length; a++) if (grid[a].some(v => v != null) && pos(a, 0).y > LOSE) { over = true; S.lose(); api.shake(12); api.after(1000, () => api.end(Math.round(score), { msg: 'The bubbles reached the bottom' })); }
    }
    function pushRow() { rowParity ^= 1; grid.unshift(Array.from({ length: cols(0) }, () => DC.randi(0, ncol - 1))); S.thud(.8); api.shake(5); if (score > 800) ncol = Math.min(6, Math.max(ncol, 5)); }
    api.loop((dt, now) => {
      t += dt;
      if (shot) {
        const steps = 4; for (let i = 0; i < steps && shot; i++) {
          shot.x += shot.vx * dt / steps; shot.y += shot.vy * dt / steps;
          if (shot.x < RAD + (W - COLS * DX) / 2) { shot.x = RAD + (W - COLS * DX) / 2; shot.vx *= -1; S.tick(1.5); }
          if (shot.x > W - RAD - (W - COLS * DX) / 2) { shot.x = W - RAD - (W - COLS * DX) / 2; shot.vx *= -1; S.tick(1.5); }
          let hit = shot.y < top;
          if (!hit) for (let r = 0; r < grid.length && !hit; r++) for (let c = 0; c < cols(r); c++) if (grid[r][c] != null) { const p = pos(r, c); if ((p.x - shot.x) ** 2 + (p.y - shot.y) ** 2 < (DX * .88) ** 2) { hit = true; break; } }
          if (hit) { const s = shot; shot = null; settle(s.k, s.x, s.y); }
        }
      }
      for (const f of falling) { f.vy += 1500 * dt; f.x += f.vx * dt; f.y += f.vy * dt; }
      falling = falling.filter(f => f.y < H + 40);
      P.update(dt);
      cx.save(); api.applyShake(cx, dt);
      const g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2A1F5C'); g.addColorStop(1, '#140E28'); cx.fillStyle = g; cx.fillRect(-10, -10, W + 20, H + 20);
      cx.fillStyle = 'rgba(255,93,115,.12)'; cx.fillRect(0, LOSE + RAD, W, 3);
      const bub = (x, y, k, s = 1) => { const c = COLR[k]; cx.save(); cx.translate(x, y); cx.scale(s, s); const gg = cx.createRadialGradient(-6, -7, 2, 0, 0, RAD); gg.addColorStop(0, DC.shade(c, .55)); gg.addColorStop(1, c); cx.fillStyle = gg; cx.beginPath(); cx.arc(0, 0, RAD - 1, 0, 7); cx.fill(); cx.fillStyle = 'rgba(255,255,255,.6)'; cx.beginPath(); cx.ellipse(-7, -8, 6, 3.5, -.6, 0, 7); cx.fill(); cx.restore(); };
      for (let r = 0; r < grid.length; r++) for (let c = 0; c < cols(r); c++) if (grid[r][c] != null) { const p = pos(r, c); bub(p.x, p.y + Math.sin(t * 2 + c + r) * .8, grid[r][c]); }
      for (const f of falling) bub(f.x, f.y, f.k);
      // aim line
      if (!over && !shot) { cx.strokeStyle = 'rgba(255,255,255,.35)'; cx.setLineDash([4, 10]); cx.lineWidth = 3; cx.beginPath(); let x = SX, y = SY, vx = Math.cos(aim), vy = Math.sin(aim); cx.moveTo(x, y); for (let i = 0; i < 70; i++) { x += vx * 10; y += vy * 10; const lo = RAD + (W - COLS * DX) / 2, hi = W - lo; if (x < lo || x > hi) { vx *= -1; x = DC.clamp(x, lo, hi); } if (y < top) break; cx.lineTo(x, y); } cx.stroke(); cx.setLineDash([]); }
      if (shot) bub(shot.x, shot.y, shot.k);
      cx.fillStyle = '#3B2A70'; cx.beginPath(); cx.arc(SX, SY + 18, 46, Math.PI, 0); cx.fill();
      if (!shot && !over) bub(SX, SY, cur); bub(SX + 80, SY + 30, nxt, .7);
      P.draw(cx);
      cx.fillStyle = '#fff'; cx.font = '700 28px Fredoka, system-ui'; cx.textAlign = 'left'; cx.textBaseline = 'middle'; cx.fillText(Math.round(score), 16, H - 30);
      cx.textAlign = 'right'; cx.font = '600 14px Fredoka'; cx.fillStyle = '#A99CD6'; const left = Math.max(4, 8 - Math.floor(score / 1500)) - (shots % Math.max(4, 8 - Math.floor(score / 1500))); cx.fillText(`New row in ${left}`, W - 16, H - 30);
      cx.restore();
    });
  }
});
