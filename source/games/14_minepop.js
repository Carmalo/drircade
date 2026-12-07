/* ===== 14 Mine Pop ===== */
DC.register({
  id: 'minepop', name: 'Mine Pop', emoji: '💣', color: '#FF5D73', tag: 'Minesweeper with pops', unit: 's',
  how: 'Tap a bubble to pop it. Numbers show how many mines touch it. Flag mines with right-click, long-press, or the 🚩 button. Fastest clear wins.',
  create(api) {
    const N = 10, MINES = 14, CS = 50, W = N * CS + 40, H = N * CS + 110;
    const { cx, cv, pt } = api.canvas(W, H, { bg: '#1B1433' }), P = api.P, S = DC.sfx, X0 = 20, Y0 = 90;
    let cells, first = true, time = 0, started = false, over = false, flagMode = false, popQueue = [], flags = 0;
    function reset() { cells = []; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) cells.push({ x, y, mine: false, n: 0, open: false, flag: false, t: 0, wob: 0 }); }
    reset();
    const at = (x, y) => (x < 0 || y < 0 || x >= N || y >= N) ? null : cells[y * N + x];
    const around = c => { const r = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) { const o = at(c.x + dx, c.y + dy); if (o) r.push(o); } return r; };
    function plant(safe) {
      const banned = new Set([safe, ...around(safe)]); let n = 0;
      while (n < MINES) { const c = DC.pick(cells); if (!c.mine && !banned.has(c)) { c.mine = true; n++; } }
      cells.forEach(c => c.n = around(c).filter(o => o.mine).length);
    }
    function reveal(c) {
      if (over || c.open || c.flag) return;
      if (first) { first = false; plant(c); started = true; }
      if (c.mine) { lose(c); return; }
      // flood with a little delay per ring for a satisfying cascade
      const seen = new Set([c]); let ring = [c], d = 0;
      while (ring.length) {
        const next = [];
        for (const k of ring) { popQueue.push({ c: k, t: d * 0.035 }); if (k.n === 0) for (const o of around(k)) if (!seen.has(o) && !o.open && !o.flag && !o.mine) { seen.add(o); next.push(o); } }
        ring = next; d++;
      }
      for (const q of popQueue) q.c.open = true;
    }
    function lose(c) {
      over = true; c.open = true; c.boom = true; S.bigpop(0.5); S.buzz(); api.shake(12);
      P.burst(X0 + c.x * CS + CS / 2, Y0 + c.y * CS + CS / 2, ['#FF5D73', '#FFD34D', '#222'], 40, 380);
      cells.filter(k => k.mine && k !== c).forEach((k, i) => api.after(120 + i * 60, () => { k.open = true; S.pop(0.6); P.burst(X0 + k.x * CS + CS / 2, Y0 + k.y * CS + CS / 2, '#FF5D73', 8, 160); }));
      api.after(1400, () => api.end(0, { title: 'Boom 💥', msg: 'You popped a mine. Clear the board to set a time.' }));
    }
    function toggleFlag(c) {
      if (over || c.open) return; if (first) return;
      c.flag = !c.flag; flags += c.flag ? 1 : -1; c.wob = 1; S.click(c.flag ? 1.2 : 0.9);
    }
    function chord(c) { // tap an opened number with enough flags around it to open the rest
      if (!c.open || !c.n) return;
      const ar = around(c); if (ar.filter(o => o.flag).length === c.n) ar.forEach(o => { if (!o.flag && !o.open) reveal(o); });
    }
    let pressT = null, pressCell = null, longFired = false;
    const cellAt = p => { const x = Math.floor((p.x - X0) / CS), y = Math.floor((p.y - Y0) / CS); return at(x, y); };
    const fbtn = { x: W - 120, y: 26, w: 100, h: 40 };
    api.on(cv, 'contextmenu', e => e.preventDefault());
    api.on(cv, 'pointerdown', e => {
      const p = pt(e);
      if (p.x > fbtn.x && p.x < fbtn.x + fbtn.w && p.y > fbtn.y && p.y < fbtn.y + fbtn.h) { flagMode = !flagMode; S.click(flagMode ? 1.2 : 0.9); return; }
      const c = cellAt(p); if (!c) return;
      if (e.button === 2) { toggleFlag(c); return; }
      pressCell = c; longFired = false;
      pressT = setTimeout(() => { longFired = true; toggleFlag(c); navigator.vibrate?.(15); }, 380);
    });
    api.on(cv, 'pointerup', e => {
      clearTimeout(pressT); if (!pressCell || longFired || e.button === 2) { pressCell = null; return; }
      const c = pressCell; pressCell = null;
      if (c.open) chord(c); else if (flagMode) toggleFlag(c); else reveal(c);
    });
    api.on(cv, 'pointerleave', () => { clearTimeout(pressT); pressCell = null; });
    api.loop((dt, now) => {
      if (started && !over) { time += dt; api.score(+time.toFixed(2)); }
      // play queued pops
      let played = 0;
      for (const q of popQueue) { q.t -= dt; if (q.t <= 0 && !q.done) { q.done = true; q.c.t = 1; if (played < 3) { S.pop(0.9 + q.c.n * 0.1 + Math.random() * .1); played++; } P.burst(X0 + q.c.x * CS + CS / 2, Y0 + q.c.y * CS + CS / 2, '#D6F0FF', 4, 120, { size: 3 }); } }
      popQueue = popQueue.filter(q => !q.done);
      if (!over && !first && !popQueue.length && cells.every(c => c.mine || c.open)) {
        over = true; S.win(); P.burst(W / 2, H / 2, DC.PALETTE, 80, 420);
        cells.filter(c => c.mine).forEach(c => c.flag = true);
        api.after(900, () => api.end(+time.toFixed(2), { lower: true, unit: 's', title: 'Board cleared!' }));
      }
      for (const c of cells) { c.t = Math.max(0, c.t - dt * 3); c.wob = Math.max(0, c.wob - dt * 4); }
      P.update(dt);
      cx.save(); api.applyShake(cx, dt);
      cx.fillStyle = '#1B1433'; cx.fillRect(-10, -10, W + 20, H + 20);
      cx.textBaseline = 'middle'; cx.textAlign = 'left'; cx.fillStyle = '#fff'; cx.font = '700 22px Fredoka, system-ui';
      cx.fillText(`💣 ${MINES - flags}`, 24, 46); cx.fillText(`⏱ ${time.toFixed(1)}`, 130, 46);
      cx.fillStyle = flagMode ? '#FF6FA3' : '#2C2152'; DC.rr(cx, fbtn.x, fbtn.y, fbtn.w, fbtn.h, 12); cx.fill();
      cx.fillStyle = '#fff'; cx.textAlign = 'center'; cx.font = '600 16px Fredoka, system-ui'; cx.fillText(flagMode ? '🚩 Flag: on' : '🚩 Flag', fbtn.x + fbtn.w / 2, fbtn.y + fbtn.h / 2);
      const NC = ['', '#5CC8FF', '#5EE07A', '#FF6F6F', '#B98CFF', '#FF8A4C', '#4ED6C8', '#fff', '#ccc'];
      for (const c of cells) {
        const x = X0 + c.x * CS, y = Y0 + c.y * CS;
        if (c.open && !(popQueue.some(q => q.c === c))) {
          cx.fillStyle = c.boom ? '#7A1F33' : (c.x + c.y) % 2 ? '#2A2050' : '#2F2459'; cx.fillRect(x, y, CS, CS);
          if (c.mine) { cx.font = '26px system-ui'; cx.textAlign = 'center'; cx.fillText('💣', x + CS / 2, y + CS / 2 + 2); }
          else if (c.n) { const s = 1 + c.t * 0.4; cx.save(); cx.translate(x + CS / 2, y + CS / 2 + 2); cx.scale(s, s); cx.fillStyle = NC[c.n]; cx.font = '700 26px Fredoka, system-ui'; cx.textAlign = 'center'; cx.fillText(c.n, 0, 0); cx.restore(); }
        } else {
          cx.fillStyle = (c.x + c.y) % 2 ? '#3E2F80' : '#45348C'; cx.fillRect(x, y, CS, CS);
          const hov = pressCell === c ? 0.85 : 1, w = Math.sin(now * 30) * c.wob * 0.1;
          cx.save(); cx.translate(x + CS / 2, y + CS / 2); cx.scale(hov + w, hov - w);
          DC.bubble(cx, 0, 0, CS * 0.4, c.flag ? '255,120,140' : '180,200,255', 0.95);
          if (c.flag) { cx.font = '22px system-ui'; cx.textAlign = 'center'; cx.fillText('🚩', 0, 2); }
          cx.restore();
        }
      }
      P.draw(cx);
      cx.restore();
    });
  }
});
