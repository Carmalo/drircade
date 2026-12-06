/* ===== 53 Paper Grab (inspired by territory-capture io games) ===== */
DC.register({
  id: 'papergrab', wide: true, cat: 'arcade', isNew: true, name: 'Paper Grab', emoji: '🟪', color: '#B98CFF', tag: 'Loop out, claim the map',
  how: 'Steer with arrows / WASD or swipe. Leave your zone to draw a trail, come back to claim everything inside. If anyone touches your trail you are out, so cut the bots\' trails first!',
  create(api) {
    const W = 960, H = 540, { cx, cv, pt } = api.canvas(W, H, { bg: '#EFEAF8' }), P = api.P, S = DC.sfx;
    const N = 64, C = 18, own = new Int8Array(N * N), trail = new Int8Array(N * N);
    const DIRS = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] }, REV = { u: 'd', d: 'u', l: 'r', r: 'l' };
    const COLS = [null, '#FF6FA3', '#5CC8FF', '#5EE07A', '#FFB347', '#B98CFF'];
    const NAMES = [null, 'You', 'Blue', 'Lime', 'Mango', 'Grape'];
    const idx = (x, y) => y * N + x;
    let pl = [], t = 0, over = false, cam = { x: 0, y: 0 }, best = 0;
    function spawn(id) {
      let x, y, tries = 0; do { x = DC.randi(5, N - 6); y = DC.randi(5, N - 6); tries++; } while (tries < 200 && [...Array(25)].some((_, i) => own[idx(x - 2 + i % 5, y - 2 + Math.floor(i / 5))] !== 0));
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) own[idx(x + dx, y + dy)] = id;
      const p = pl[id] || {}; Object.assign(p, { id, x, y, px: x, py: y, prog: 0, dir: DC.pick(['u', 'd', 'l', 'r']), want: null, alive: true, trailCells: [], out: 0, plan: 0, home: [x, y], resp: 0, kills: p.kills || 0 });
      pl[id] = p;
    }
    for (let i = 1; i <= 5; i++) spawn(i);
    const me = pl[1];
    api.on(window, 'keydown', e => { const m = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' }[e.code]; if (m) { e.preventDefault(); me.want = m; } });
    let sw = null;
    api.on(cv, 'pointerdown', e => { e.preventDefault(); sw = pt(e); });
    api.on(cv, 'pointermove', e => { if (!sw) return; const p = pt(e), dx = p.x - sw.x, dy = p.y - sw.y; if (Math.hypot(dx, dy) > 22) { me.want = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : (dy > 0 ? 'd' : 'u'); sw = p; } });
    api.on(window, 'pointerup', () => sw = null);
    const share = id => { let n = 0; for (let i = 0; i < N * N; i++) if (own[i] === id) n++; return n / (N * N) * 100; };
    function kill(p, by) {
      if (!p.alive) return; p.alive = false;
      for (const c of p.trailCells) trail[c] = 0; p.trailCells = [];
      for (let i = 0; i < N * N; i++) if (own[i] === p.id) own[i] = 0;
      P.burst((p.x + .5) * C - cam.x, (p.y + .5) * C - cam.y, COLS[p.id], 30, 260);
      if (by) by.kills++;
      if (p === me) { over = true; S.lose(); api.shake(12); api.after(1200, () => api.end(Math.round(best * 10) / 10, { unit: '%', title: by && by !== me ? `${NAMES[by.id]} cut your trail` : 'You crossed your own trail', msg: `Best territory ${best.toFixed(1)}% · ${me.kills} kills` })); }
      else { p.resp = 3; if (by === me) { S.bigpop(1); P.text(W / 2, 80, `Cut ${NAMES[p.id]}'s trail!`, COLS[p.id], 26); } }
    }
    function capture(p) {
      for (const c of p.trailCells) { trail[c] = 0; own[c] = p.id; } p.trailCells = [];
      const out = new Uint8Array(N * N), q = [];
      for (let i = 0; i < N; i++) for (const c of [idx(i, 0), idx(i, N - 1), idx(0, i), idx(N - 1, i)]) if (own[c] !== p.id && !out[c]) { out[c] = 1; q.push(c); }
      while (q.length) { const c = q.pop(), x = c % N, y = (c / N) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue; const n = idx(nx, ny); if (!out[n] && own[n] !== p.id) { out[n] = 1; q.push(n); } } }
      let gained = 0; for (let i = 0; i < N * N; i++) if (!out[i] && own[i] !== p.id) { if (own[i] > 0 && pl[own[i]] && pl[own[i]].alive && i === idx(pl[own[i]].x, pl[own[i]].y)) {} own[i] = p.id; gained++; }
      // anyone whose head is now inside someone else's fresh territory and has no own land left dies
      for (const o of pl) if (o && o.alive && o !== p && ![...own].includes(o.id)) kill(o, p);
      if (p === me) { S.win(); if (gained > 10) { api.shake(4); P.text(W / 2, H / 2 - 40, `+${(gained / N / N * 100).toFixed(1)}%`, COLS[1], 30); } }
    }
    function botThink(b) {
      const [dx, dy] = DIRS[b.dir]; const ahead = (x, y) => x < 0 || y < 0 || x >= N || y >= N || trail[idx(x, y)] === b.id;
      const inside = own[idx(b.x, b.y)] === b.id;
      if (inside) { b.out = 0; if (Math.random() < .25) b.dir = DC.pick(Object.keys(DIRS).filter(d => d !== REV[b.dir])); b.plan = DC.randi(4, 10 + Math.min(10, share(b.id))); }
      else { b.out++; if (b.out > b.plan) { // head home
          let tx = b.home[0], ty = b.home[1], bd = 1e9; for (let i = 0; i < 40; i++) { const c = DC.randi(0, N * N - 1); if (own[c] === b.id) { const x = c % N, y = (c / N) | 0, d = Math.abs(x - b.x) + Math.abs(y - b.y); if (d < bd) { bd = d; tx = x; ty = y; } } }
          const opts = Object.keys(DIRS).filter(d => d !== REV[b.dir]); opts.sort((a, c) => (Math.abs(b.x + DIRS[a][0] - tx) + Math.abs(b.y + DIRS[a][1] - ty)) - (Math.abs(b.x + DIRS[c][0] - tx) + Math.abs(b.y + DIRS[c][1] - ty)));
          b.dir = opts.find(d => !ahead(b.x + DIRS[d][0], b.y + DIRS[d][1])) || opts[0];
        } else if (b.out % 4 === 0 && Math.random() < .6) { const opts = Object.keys(DIRS).filter(d => d !== REV[b.dir]); b.dir = DC.pick(opts); } }
      // chase player trail if close
      if (me.alive && me.trailCells.length) for (const c of me.trailCells.slice(-20)) { const x = c % N, y = (c / N) | 0; if (Math.abs(x - b.x) + Math.abs(y - b.y) < 6) { const d = Math.abs(x - b.x) > Math.abs(y - b.y) ? (x > b.x ? 'r' : 'l') : (y > b.y ? 'd' : 'u'); if (d !== REV[b.dir]) b.dir = d; break; } }
      const [nx, ny] = [b.x + DIRS[b.dir][0], b.y + DIRS[b.dir][1]]; if (ahead(nx, ny)) { const alt = Object.keys(DIRS).filter(d => d !== REV[b.dir] && !ahead(b.x + DIRS[d][0], b.y + DIRS[d][1])); if (alt.length) b.dir = DC.pick(alt); }
    }
    function step(p) {
      if (p === me && p.want && p.want !== REV[p.dir]) p.dir = p.want;
      if (p !== me) botThink(p);
      const [dx, dy] = DIRS[p.dir]; let nx = p.x + dx, ny = p.y + dy;
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) { if (p === me) { nx = p.x; ny = p.y; return; } else { p.dir = REV[p.dir]; return; } }
      p.px = p.x; p.py = p.y; p.x = nx; p.y = ny;
      const c = idx(nx, ny), tr = trail[c];
      if (tr) { const victim = pl[tr]; kill(victim, p === victim ? null : p); if (!p.alive) return; }
      if (own[c] === p.id) { if (p.trailCells.length) capture(p); }
      else { trail[c] = p.id; p.trailCells.push(c); if (p === me && p.trailCells.length === 1) S.tick(1.4); }
    }
    let acc = 0;
    api.loop((dt, now) => {
      t += dt;
      if (!over) {
        acc += dt * 9.5;
        while (acc >= 1) { acc -= 1; for (const p of pl) if (p && p.alive) step(p); }
        for (const p of pl) if (p && !p.alive && p !== me) { p.resp -= dt; if (p.resp <= 0) spawn(p.id); }
        const sh = share(1); if (sh > best) { best = sh; api.score(Math.round(best * 10) / 10); }
      }
      const k = acc, mx = (DC.lerp(me.px, me.x, k) + .5) * C, my = (DC.lerp(me.py, me.y, k) + .5) * C;
      cam.x = DC.lerp(cam.x, mx - W / 2, Math.min(1, dt * 6)); cam.y = DC.lerp(cam.y, my - H / 2, Math.min(1, dt * 6));
      P.update(dt);
      cx.save(); api.applyShake(cx, dt);
      cx.fillStyle = '#D8D0EA'; cx.fillRect(-10, -10, W + 20, H + 20);
      cx.translate(-cam.x, -cam.y);
      cx.fillStyle = '#F7F4FC'; cx.fillRect(0, 0, N * C, N * C);
      const x0 = Math.max(0, Math.floor(cam.x / C)), x1 = Math.min(N, Math.ceil((cam.x + W) / C) + 1), y0 = Math.max(0, Math.floor(cam.y / C)), y1 = Math.min(N, Math.ceil((cam.y + H) / C) + 1);
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const o = own[idx(x, y)], tr = trail[idx(x, y)];
        if (o) { cx.fillStyle = COLS[o]; cx.globalAlpha = .85; cx.fillRect(x * C, y * C, C + .5, C + .5); cx.globalAlpha = 1; cx.fillStyle = 'rgba(0,0,0,.08)'; cx.fillRect(x * C, y * C + C - 3, C + .5, 3); }
        if (tr) { cx.fillStyle = COLS[tr]; cx.globalAlpha = .45; cx.fillRect(x * C + 3, y * C + 3, C - 6, C - 6); cx.globalAlpha = 1; }
      }
      for (const p of pl) {
        if (!p || !p.alive) continue; const kk = acc, x = (DC.lerp(p.px, p.x, kk) + .5) * C, y = (DC.lerp(p.py, p.y, kk) + .5) * C;
        cx.fillStyle = 'rgba(0,0,0,.2)'; DC.rr(cx, x - 12, y - 8, 24, 24, 7); cx.fill();
        cx.fillStyle = DC.shade(COLS[p.id], -.2); DC.rr(cx, x - 12, y - 13, 24, 24, 7); cx.fill();
        cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(x - 4, y - 3, 3, 0, 7); cx.arc(x + 4, y - 3, 3, 0, 7); cx.fill();
        cx.fillStyle = '#2A1630'; const [ddx, ddy] = DIRS[p.dir]; cx.beginPath(); cx.arc(x - 4 + ddx, y - 3 + ddy, 1.6, 0, 7); cx.arc(x + 4 + ddx, y - 3 + ddy, 1.6, 0, 7); cx.fill();
        cx.fillStyle = '#3B2A70'; cx.font = '700 12px Fredoka'; cx.textAlign = 'center'; cx.fillText(NAMES[p.id], x, y - 18);
        if (p === me && window.META) META.drawHat(cx, x, y - 2, 14);
      }
      cx.restore(); P.draw(cx);
      // board
      const rows = pl.filter(Boolean).map(p => ({ p, s: p.alive ? share(p.id) : 0 })).sort((a, b) => b.s - a.s);
      cx.fillStyle = 'rgba(59,42,112,.8)'; DC.rr(cx, W - 180, 12, 168, 24 + rows.length * 22, 12); cx.fill();
      rows.forEach((r, i) => { cx.fillStyle = COLS[r.p.id]; cx.fillRect(W - 168, 30 + i * 22, 10, 10); cx.fillStyle = '#fff'; cx.font = '600 14px Fredoka'; cx.textAlign = 'left'; cx.textBaseline = 'middle'; cx.fillText(r.p.alive ? NAMES[r.p.id] : `${NAMES[r.p.id]} 💀`, W - 152, 35 + i * 22); cx.textAlign = 'right'; cx.fillText(r.s.toFixed(1) + '%', W - 22, 35 + i * 22); });
      cx.fillStyle = '#3B2A70'; cx.font = '700 26px Fredoka, system-ui'; cx.textAlign = 'left'; cx.fillText(`${share(1).toFixed(1)}%`, 18, 30);
      if (t < 4) { cx.textAlign = 'center'; cx.font = '600 18px Fredoka'; cx.fillText('Arrows / swipe to steer · loop back home to claim land', W / 2, H - 24); }
    });
  }
});
