/* ===== 54 Blast Grid (inspired by classic maze bomb-battle games) ===== */
DC.register({
  id: 'blastgrid', wide: true, cat: 'action', isNew: true, name: 'Blast Grid', emoji: '💣', color: '#FF5D73', tag: 'Bomb the bots, last one standing',
  how: 'Arrows / WASD to move (or swipe), Space / B or the 💣 button to drop a bomb. Blow up crates for power-ups: 🔥 range, 💣 more bombs, 👟 speed. Be the last one standing to win the round.',
  create(api) {
    const CW = 15, CH = 11, T = 44, OY = 44, W = CW * T, H = CH * T + OY, { cx, cv, pt } = api.canvas(W, H, { bg: '#3E8E4A' }), P = api.P, S = DC.sfx;
    const DIRS = [[0, -1], [0, 1], [-1, 0], [1, 0]], KEYD = { ArrowUp: 0, KeyW: 0, ArrowDown: 1, KeyS: 1, ArrowLeft: 2, KeyA: 2, ArrowRight: 3, KeyD: 3 };
    let grid, bombs, fires, items, ps, round = 0, wins = 0, crates = 0, mode, modeT = 0, t = 0, held = [], bombKey = false;
    const COL = ['#FFFFFF', '#FF6FA3', '#5CC8FF', '#FFD34D'];
    const at = (x, y) => (x < 0 || y < 0 || x >= CW || y >= CH) ? 1 : grid[y][x];
    function newRound() {
      round++; grid = []; bombs = []; fires = []; items = [];
      for (let y = 0; y < CH; y++) { grid.push([]); for (let x = 0; x < CW; x++) { const wall = x === 0 || y === 0 || x === CW - 1 || y === CH - 1 || (x % 2 === 0 && y % 2 === 0); const corner = [[1, 1], [CW - 2, CH - 2], [CW - 2, 1], [1, CH - 2]].some(([sx, sy]) => Math.abs(x - sx) + Math.abs(y - sy) <= 2); grid[y].push(wall ? 1 : (!corner && Math.random() < .72) ? 2 : 0); } }
      const starts = [[1, 1], [CW - 2, CH - 2], [CW - 2, 1], [1, CH - 2]];
      ps = starts.map(([x, y], i) => ({ id: i, x, y, nx: x, ny: y, p: 0, dir: -1, alive: true, max: 1, range: 2, spd: 4.2, bot: i > 0, think: 0, path: [], face: 1 }));
      ps.forEach(p => { p.max = 1 + Math.floor((round - 1) / 3) * (p.bot ? 1 : 0); });
      mode = 'intro'; modeT = 0;
    }
    newRound();
    api.on(window, 'keydown', e => { if (e.code in KEYD) { e.preventDefault(); const d = KEYD[e.code]; held = held.filter(h => h !== d); held.push(d); } if (e.code === 'Space' || e.code === 'KeyB') { e.preventDefault(); bombKey = true; } });
    api.on(window, 'keyup', e => { if (e.code in KEYD) held = held.filter(h => h !== KEYD[e.code]); });
    const pad = document.createElement('div'); pad.className = 'gbtns touch-only';
    pad.innerHTML = '<span style="display:grid;grid-template-columns:repeat(3,58px);gap:6px"><i></i><button data-d="0">▲</button><i></i><button data-d="2">◀</button><button data-d="1">▼</button><button data-d="3">▶</button></span><button data-b="1" style="background:#FF5D73;width:86px">💣</button>';
    api.stage.appendChild(pad);
    pad.querySelectorAll('button').forEach(b => { b.style.width = b.dataset.b ? '86px' : '58px'; b.style.height = '58px';
      api.on(b, 'pointerdown', e => { e.preventDefault(); b.classList.add('down'); if (b.dataset.b) bombKey = true; else held.push(+b.dataset.d); });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => api.on(b, ev, () => { b.classList.remove('down'); if (!b.dataset.b) held = held.filter(h => h !== +b.dataset.d); })); });
    const bombAt = (x, y) => bombs.find(b => b.x === x && b.y === y);
    const free = (x, y, p) => at(x, y) === 0 && (!bombAt(x, y) || (p && p.x === x && p.y === y));
    function blastCells(b) { const out = [[b.x, b.y]]; for (const [dx, dy] of DIRS) for (let i = 1; i <= b.range; i++) { const x = b.x + dx * i, y = b.y + dy * i, c = at(x, y); if (c === 1) break; out.push([x, y]); if (c === 2) break; } return out; }
    function danger() { const d = new Set(); for (const b of bombs) for (const [x, y] of blastCells(b)) d.add(x + ',' + y); for (const f of fires) d.add(f.x + ',' + f.y); return d; }
    function place(p) { if (!p.alive || bombs.filter(b => b.o === p.id).length >= p.max || bombAt(p.x, p.y)) return; bombs.push({ x: p.x, y: p.y, o: p.id, t: 2.2, range: p.range }); S.thud(1.6); }
    function explode(b) {
      bombs = bombs.filter(q => q !== b); S.bigpop(.6); api.shake(7);
      for (const [x, y] of blastCells(b)) {
        fires.push({ x, y, t: .5 });
        if (at(x, y) === 2) { grid[y][x] = 0; if (b.o === 0) crates++; if (Math.random() < .3) items.push({ x, y, k: DC.pick(['range', 'bomb', 'spd']), fresh: true }); P.burst(x * T + T / 2, y * T + T / 2 + OY, '#C98A55', 8, 160, { kind: 'sq', size: 5 }); }
        const ob = bombAt(x, y); if (ob) ob.t = Math.min(ob.t, .05);
        items = items.filter(it => !(it.x === x && it.y === y && at(x, y) === 0 && !it.fresh));
      }
      P.burst(b.x * T + T / 2, b.y * T + T / 2 + OY, ['#FFD34D', '#FF8A4C', '#fff'], 24, 240);
    }
    function bfs(p, goal, avoid) {
      const q = [[p.x, p.y]], prev = new Map([[p.x + ',' + p.y, null]]);
      while (q.length) { const [x, y] = q.shift(); if (goal(x, y)) { const path = []; let k = x + ',' + y; while (prev.get(k)) { path.unshift(k.split(',').map(Number)); k = prev.get(k); } return path; } for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy, k = nx + ',' + ny; if (prev.has(k) || !free(nx, ny) || (avoid && avoid.has(k))) continue; prev.set(k, x + ',' + y); q.push([nx, ny]); } if (prev.size > 300) break; }
      return null;
    }
    function botThink(p) {
      const d = danger(), here = p.x + ',' + p.y;
      if (d.has(here)) { p.path = bfs(p, (x, y) => !d.has(x + ',' + y)) || []; return; }
      const me = ps[0], near = (x, y) => DIRS.some(([dx, dy]) => at(x + dx, y + dy) === 2);
      const lineToMe = me.alive && ((me.x === p.x && Math.abs(me.y - p.y) <= p.range) || (me.y === p.y && Math.abs(me.x - p.x) <= p.range));
      if ((near(p.x, p.y) && Math.random() < .5) || (lineToMe && Math.random() < .35 + round * .05)) {
        const fake = { x: p.x, y: p.y, range: p.range }, nd = new Set([...d, ...blastCells(fake).map(c => c.join(','))]);
        const esc = bfs(p, (x, y) => !nd.has(x + ',' + y), d); if (esc && esc.length) { place(p); p.path = esc; return; }
      }
      const it = items[0];
      const target = Math.random() < .4 && me.alive ? ((x, y) => Math.abs(x - me.x) + Math.abs(y - me.y) <= 2) : it && Math.random() < .5 ? ((x, y) => x === it.x && y === it.y) : ((x, y) => near(x, y) && Math.random() < .3);
      p.path = (bfs(p, target, d) || []).slice(0, 3);
    }
    function move(p, dt) {
      if (p.p === 0) {
        let dir = -1;
        if (p.bot) { if (!p.path.length) { p.think -= dt; if (p.think <= 0) { p.think = .15; botThink(p); } } const n = p.path[0]; if (n) { dir = DIRS.findIndex(([dx, dy]) => p.x + dx === n[0] && p.y + dy === n[1]); if (dir < 0 || !free(n[0], n[1])) { p.path = []; dir = -1; } else p.path.shift(); } }
        else dir = held.length ? held[held.length - 1] : -1;
        if (dir >= 0) { const [dx, dy] = DIRS[dir]; if (dx) p.face = dx; if (free(p.x + dx, p.y + dy)) { p.nx = p.x + dx; p.ny = p.y + dy; p.p = .0001; } }
      } else {
        p.p += p.spd * dt;
        if (p.p >= 1) { p.x = p.nx; p.y = p.ny; p.p = 0; const it = items.find(i => i.x === p.x && i.y === p.y); if (it) { items = items.filter(i => i !== it); if (it.k === 'range') p.range++; if (it.k === 'bomb') p.max++; if (it.k === 'spd') p.spd = Math.min(7, p.spd + .6); if (!p.bot) { S.coin(1.3); P.text(p.x * T + T / 2, p.y * T + OY, { range: '+RANGE', bomb: '+BOMB', spd: '+SPEED' }[it.k], '#FFD34D', 16); } } }
      }
    }
    const score = () => wins * 150 + crates * 5 + (round - 1) * 20;
    api.loop((dt, now) => {
      t += dt; modeT += dt;
      if (mode === 'intro' && modeT > 1.3) mode = 'play';
      if (mode === 'play') {
        if (bombKey) { place(ps[0]); bombKey = false; }
        for (const p of ps) if (p.alive) move(p, dt);
        for (const b of bombs.slice()) { b.t -= dt; if (b.t <= 0) explode(b); }
        for (const f of fires) { f.t -= dt; for (const p of ps) if (p.alive && p.x === f.x && p.y === f.y && (p.p < .5 || (p.nx === f.x && p.ny === f.y))) { p.alive = false; S.squish(.6); P.burst(p.x * T + T / 2, p.y * T + T / 2 + OY, [COL[p.id], '#fff'], 30, 260, { kind: 'blob' }); if (!p.bot) S.lose(); } }
        fires = fires.filter(f => f.t > 0);
        items.forEach(i => i.fresh = false);
        const alive = ps.filter(p => p.alive);
        if (!ps[0].alive) { mode = 'lost'; modeT = 0; api.after(1300, () => api.end(score(), { title: 'Blown up!', msg: `Won ${wins} round${wins === 1 ? '' : 's'} · ${crates} crates` })); }
        else if (alive.length === 1) { wins++; mode = 'won'; modeT = 0; S.win(); api.score(score()); }
        api.score(score());
      }
      if (mode === 'won' && modeT > 2) newRound();
      P.update(dt);
      cx.save(); api.applyShake(cx, dt);
      cx.fillStyle = '#2A1F55'; cx.fillRect(-10, -10, W + 20, H + 20);
      for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
        const X = x * T, Y = y * T + OY, c = grid[y][x];
        cx.fillStyle = (x + y) % 2 ? '#4FA65C' : '#58B266'; cx.fillRect(X, Y, T, T);
        if (c === 1) { cx.fillStyle = '#5B6478'; cx.fillRect(X, Y, T, T); cx.fillStyle = '#7C869C'; cx.fillRect(X + 3, Y + 3, T - 6, T - 12); }
        if (c === 2) { cx.fillStyle = '#A8693C'; DC.rr(cx, X + 3, Y + 3, T - 6, T - 6, 5); cx.fill(); cx.fillStyle = '#C98A55'; DC.rr(cx, X + 6, Y + 5, T - 12, T - 16, 4); cx.fill(); cx.strokeStyle = '#8B5530'; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(X + 8, Y + 8); cx.lineTo(X + T - 8, Y + T - 10); cx.moveTo(X + T - 8, Y + 8); cx.lineTo(X + 8, Y + T - 10); cx.stroke(); }
      }
      for (const it of items) { cx.font = '26px system-ui'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText({ range: '🔥', bomb: '💣', spd: '👟' }[it.k], it.x * T + T / 2, it.y * T + T / 2 + OY + Math.sin(t * 5) * 2); }
      for (const b of bombs) { const X = b.x * T + T / 2, Y = b.y * T + T / 2 + OY, s = 1 + Math.sin(t * (b.t < .8 ? 30 : 10)) * .08; cx.fillStyle = '#1A1030'; cx.beginPath(); cx.arc(X, Y + 2, 15 * s, 0, 7); cx.fill(); cx.fillStyle = '#3B2A70'; cx.beginPath(); cx.arc(X - 4, Y - 3, 5, 0, 7); cx.fill(); cx.strokeStyle = '#C98A55'; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(X + 8, Y - 10); cx.quadraticCurveTo(X + 14, Y - 20, X + 10, Y - 22); cx.stroke(); cx.fillStyle = Math.random() < .5 ? '#FFD34D' : '#FF8A4C'; cx.beginPath(); cx.arc(X + 10, Y - 23, 3 + Math.random() * 2, 0, 7); cx.fill(); }
      for (const f of fires) { const X = f.x * T, Y = f.y * T + OY, k = f.t / .5; cx.fillStyle = `rgba(255,138,76,${k})`; cx.fillRect(X + 2, Y + 2, T - 4, T - 4); cx.fillStyle = `rgba(255,230,140,${k})`; cx.fillRect(X + 10, Y + 10, T - 20, T - 20); }
      for (const p of ps) {
        if (!p.alive) continue; const X = (DC.lerp(p.x, p.nx, p.p)) * T + T / 2, Y = DC.lerp(p.y, p.ny, p.p) * T + T / 2 + OY, bob = p.p ? Math.sin(p.p * Math.PI) * 3 : 0;
        cx.fillStyle = 'rgba(0,0,0,.25)'; cx.beginPath(); cx.ellipse(X, Y + 16, 13, 4, 0, 0, 7); cx.fill();
        cx.fillStyle = COL[p.id]; DC.rr(cx, X - 14, Y - 16 - bob, 28, 30, 12); cx.fill();
        cx.fillStyle = p.id === 0 ? '#FF6FA3' : DC.shade(COL[p.id], -.3); DC.rr(cx, X - 14, Y - 18 - bob, 28, 10, 6); cx.fill();
        cx.fillStyle = '#2A1630'; cx.fillRect(X - 6 + p.face * 2, Y - 6 - bob, 3, 6); cx.fillRect(X + 3 + p.face * 2, Y - 6 - bob, 3, 6);
        if (p.id === 0 && window.META) META.drawHat(cx, X, Y - 4 - bob, 16);
      }
      P.draw(cx);
      cx.fillStyle = '#fff'; cx.font = '700 20px Fredoka, system-ui'; cx.textBaseline = 'middle'; cx.textAlign = 'left'; cx.fillText(`Round ${round}`, 12, 22);
      cx.textAlign = 'center'; cx.fillText(`🏆 ${wins}`, W / 2, 22); cx.textAlign = 'right'; const me = ps[0]; cx.fillText(`🔥${me.range}  💣${me.max}  👟${me.spd.toFixed(1)}`, W - 12, 22);
      if (mode === 'intro' || mode === 'won') { cx.textAlign = 'center'; cx.font = '700 44px Fredoka, system-ui'; cx.lineWidth = 8; cx.strokeStyle = 'rgba(0,0,0,.5)'; const s = mode === 'won' ? 'YOU WIN THE ROUND!' : `ROUND ${round}`; cx.strokeText(s, W / 2, H / 2); cx.fillStyle = '#FFD34D'; cx.fillText(s, W / 2, H / 2); }
      cx.restore();
    });
  }
});
