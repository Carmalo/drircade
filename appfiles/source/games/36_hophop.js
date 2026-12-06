/* ===== 36 Hop Hop Road (inspired by endless road-crossing hoppers) ===== */
DC.register({
  id: 'hophop', cat: 'arcade', isNew: true, name: 'Hop Hop Road', emoji: '🐥', color: '#7BE08A', tag: 'Cross roads, rivers & rails',
  how: 'Arrow keys / WASD to hop, or swipe. Tap to hop forward. Dodge cars and trains, ride the logs over water, and don\'t dawdle or the hawk gets you.',
  create(api) {
    const C = 60, COLS = 9, W = C * COLS, H = 780, { cx, cv, pt } = api.canvas(W, H, { bg: '#7BE08A' }), P = api.P, S = DC.sfx;
    const rows = new Map(); let topGen = -1;
    let pc = 4, pr = 0, px = 4 * C + C / 2, hop = null, cam = 0, maxR = 0, dead = false, idle = 0, hawk = null, coins = 0, t = 0, started = false;
    const CARC = ['#FF5D73', '#5CC8FF', '#FFD34D', '#B98CFF', '#FF8A4C', '#F4F4F4'];
    function makeRow(r) {
      let type = 'grass';
      if (r > 3) { const x = Math.random(), d = Math.min(.25, r / 400); type = x < .34 + d ? 'road' : x < .52 + d ? 'river' : x < .6 + d ? 'rail' : 'grass'; }
      const prev = rows.get(r - 1); if (type === 'river' && prev && prev.type === 'river' && prev.dir === 1 && Math.random() < .5) {}
      const row = { type, items: [], trees: new Set(), dir: Math.random() < .5 ? 1 : -1, coin: -1 };
      if (type === 'grass') { const n = r < 3 ? 0 : DC.randi(1, 4); for (let i = 0; i < n; i++) { const c = DC.randi(0, COLS - 1); if (!(r < 2 && c === 4)) row.trees.add(c); } if (Math.random() < .25) { let c = DC.randi(0, COLS - 1); if (!row.trees.has(c)) row.coin = c; } }
      if (type === 'road') { row.speed = DC.rand(70, 140 + Math.min(160, r * 1.2)); const big = Math.random() < .3, w = big ? C * 2 : C * 1.2, n = DC.randi(1, big ? 2 : 3), gap = (W + 300) / n; for (let i = 0; i < n; i++) row.items.push({ x: i * gap + DC.rand(0, gap * .4), w, col: DC.pick(CARC), big }); }
      if (type === 'river') { row.speed = DC.rand(50, 100 + Math.min(80, r * .6)); const n = DC.randi(2, 3), gap = (W + 300) / n; for (let i = 0; i < n; i++) row.items.push({ x: i * gap, w: C * DC.randi(2, 4) }); }
      if (type === 'rail') { row.train = null; row.timer = DC.rand(1.5, 5); row.warn = 0; }
      rows.set(r, row);
    }
    function ensure() { while (topGen < pr + 16) makeRow(++topGen); for (const k of rows.keys()) if (k < cam - 4) rows.delete(k); }
    ensure();
    const sy = r => H - 140 - (r - cam) * C; // screen y of row centre
    function tryHop(dc, dr) {
      if (dead || hop) return;
      if (!started) started = true;
      if (rows.get(pr)?.type === 'river') pc = DC.clamp(Math.round((px - C / 2) / C), 0, COLS - 1);
      const nc = pc + dc, nr = pr + dr; if (nc < 0 || nc >= COLS || nr < Math.max(0, maxR - 6)) { S.thud(1.5); return; }
      const row = rows.get(nr); if (row && row.type === 'grass' && row.trees.has(nc)) { S.thud(1.4); return; }
      hop = { fx: px, fy: pr, tx: (row && row.type === 'river') ? px + dc * C : nc * C + C / 2, tr: nr, t: 0 };
      pc = nc; idle = 0; S.click(1.1 + Math.random() * .2);
    }
    api.on(window, 'keydown', e => {
      const m = { ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], Space: [0, 1] }[e.code];
      if (m) { e.preventDefault(); if (!e.repeat) tryHop(m[0], m[1]); }
    });
    let down = null;
    api.on(cv, 'pointerdown', e => { e.preventDefault(); down = { ...pt(e), t: performance.now() }; });
    api.on(cv, 'pointerup', e => {
      if (!down) return; const p = pt(e), dx = p.x - down.x, dy = p.y - down.y; down = null;
      if (Math.hypot(dx, dy) < 25) tryHop(0, 1);
      else if (Math.abs(dx) > Math.abs(dy)) tryHop(Math.sign(dx), 0); else tryHop(0, dy < 0 ? 1 : -1);
    });
    function die(how) {
      if (dead) return; dead = true; api.shake(how === 'splash' ? 6 : 14);
      if (how === 'splash') { S.splash(1); P.burst(px, sy(pr), ['#BDE8FF', '#fff', '#5CC8FF'], 30, 260); }
      else if (how === 'hawk') { S.buzz(); }
      else { S.squish(.7); S.thud(.8); P.burst(px, sy(pr), ['#FFE066', '#FF8A4C', '#fff'], 30, 300, { kind: 'blob' }); }
      api.after(1100, () => api.end(maxR + coins * 5, { title: how === 'splash' ? 'Splash!' : how === 'hawk' ? 'Snatched!' : 'Squished!', msg: `${maxR} hops · ${coins} coins` }));
    }
    api.loop((dt, now) => {
      t += dt;
      if (!dead) {
        if (hop) {
          hop.t += dt / .12; const k = Math.min(1, hop.t);
          px = DC.lerp(hop.fx, hop.tx, k);
          if (k >= 1) {
            pr = hop.tr; hop = null; px = DC.clamp(px, C / 2, W - C / 2);
            if (pr > maxR) { maxR = pr; api.score(maxR + coins * 5); }
            const row = rows.get(pr);
            if (row && row.type === 'grass' && row.coin === pc) { row.coin = -1; coins++; S.coin(1.2); P.text(px, sy(pr) - 30, '+5', '#FFD34D', 22); api.score(maxR + coins * 5); }
            if (row && row.type !== 'river') { pc = DC.clamp(Math.round((px - C / 2) / C), 0, COLS - 1); px = pc * C + C / 2; }
            P.burst(px, sy(pr) + 20, '#ffffff', 4, 60, { up: 0, life: .25, size: 3 });
          }
        }
        if (started) idle += dt;
        ensure();
        // camera
        const want = Math.max(cam, pr - 3);
        cam += (want - cam) * Math.min(1, dt * 4); if (started) cam += dt * Math.min(.5, .12 + maxR * .003);
        if (sy(pr) > H + 10 || idle > 7) { if (!hawk) { hawk = { y: -120 }; S.whoosh(.6); } }
      }
      // rows update
      for (const [r, row] of rows) {
        if (row.type === 'road' || row.type === 'river') for (const it of row.items) { it.x += row.speed * row.dir * dt; const span = W + 300; if (row.dir > 0 && it.x > W + 150) it.x -= span + it.w; if (row.dir < 0 && it.x + it.w < -150) it.x += span + it.w; }
        if (row.type === 'rail') {
          if (!row.train) { row.timer -= dt; if (row.timer < 1.2 && row.timer > 0) { if (row.warn <= 0 && Math.abs(r - pr) < 8) S.ding(2); row.warn = row.timer; } if (row.timer <= 0) { row.train = { x: row.dir > 0 ? -C * 8 : W }; row.warn = 0; if (Math.abs(r - pr) < 6) S.whoosh(.4); } }
          else { row.train.x += row.dir * 1100 * dt; if (row.train.x > W + 50 || row.train.x < -C * 8 - 50) { row.train = null; row.timer = DC.rand(3, 7); } }
        }
      }
      // collisions
      if (!dead && !hop) {
        const row = rows.get(pr);
        if (row && row.type === 'road') for (const it of row.items) if (px + 18 > it.x && px - 18 < it.x + it.w) { die('car'); break; }
        if (row && row.type === 'rail' && row.train && px + 18 > row.train.x && px - 18 < row.train.x + C * 8) die('car');
        if (row && row.type === 'river') {
          const log = row.items.find(it => px > it.x + 6 && px < it.x + it.w - 6);
          if (!log) die('splash'); else { px += row.speed * row.dir * dt; if (px < 8 || px > W - 8) die('splash'); }
        }
      }
      if (hawk) { hawk.y += dt * 900; if (!dead && hawk.y > sy(pr) - 10) die('hawk'); }
      P.update(dt);
      // ---- draw ----
      cx.save(); api.applyShake(cx, dt);
      cx.fillStyle = '#7BE08A'; cx.fillRect(-10, -10, W + 20, H + 20);
      const r0 = Math.floor(cam) - 3, r1 = Math.ceil(cam) + 15;
      for (let r = r0; r <= r1; r++) {
        const row = rows.get(r); if (!row) continue; const y = sy(r) - C / 2;
        if (row.type === 'grass') { cx.fillStyle = r % 2 ? '#86E494' : '#7BDB8B'; cx.fillRect(0, y, W, C); }
        else if (row.type === 'road') { cx.fillStyle = '#4A4560'; cx.fillRect(0, y, W, C); cx.fillStyle = 'rgba(255,255,255,.5)'; for (let x = 10; x < W; x += 60) cx.fillRect(x, y + C / 2 - 2, 30, 4); }
        else if (row.type === 'river') { cx.fillStyle = '#4FB5F0'; cx.fillRect(0, y, W, C); cx.fillStyle = 'rgba(255,255,255,.25)'; for (let x = (t * 30 * row.dir) % 60 - 60; x < W; x += 60) cx.fillRect(x, y + 14 + (r % 3) * 10, 22, 3); }
        else { cx.fillStyle = '#6E6A7C'; cx.fillRect(0, y, W, C); cx.fillStyle = '#8B5A3C'; for (let x = 4; x < W; x += 24) cx.fillRect(x, y + 8, 10, C - 16); cx.fillStyle = '#C9C6D6'; cx.fillRect(0, y + 16, W, 5); cx.fillRect(0, y + C - 21, W, 5);
          if (row.warn > 0) { const on = Math.sin(t * 20) > 0; cx.fillStyle = on ? '#FF3B4E' : '#5a1520'; cx.beginPath(); cx.arc(W - 22, y + 10, 7, 0, 7); cx.fill(); } }
      }
      for (let r = r1; r >= r0; r--) {
        const row = rows.get(r); if (!row) continue; const y = sy(r);
        if (row.type === 'river') for (const it of row.items) { cx.fillStyle = '#8B5A3C'; DC.rr(cx, it.x, y - 20, it.w, 40, 12); cx.fill(); cx.fillStyle = '#A8714E'; DC.rr(cx, it.x + 6, y - 16, it.w - 12, 10, 5); cx.fill(); }
        if (row.type === 'grass') {
          for (const c of row.trees) { const x = c * C + C / 2; cx.fillStyle = 'rgba(0,0,0,.15)'; cx.beginPath(); cx.ellipse(x, y + 20, 22, 7, 0, 0, 7); cx.fill(); cx.fillStyle = '#7A4E2D'; cx.fillRect(x - 5, y + 2, 10, 18); cx.fillStyle = '#2F9E55'; cx.beginPath(); cx.arc(x, y - 10, 22, 0, 7); cx.fill(); cx.fillStyle = '#45C46E'; cx.beginPath(); cx.arc(x - 6, y - 16, 12, 0, 7); cx.fill(); }
          if (row.coin >= 0) { const x = row.coin * C + C / 2, s = Math.abs(Math.cos(t * 3)); cx.fillStyle = '#E0A82E'; cx.beginPath(); cx.ellipse(x, y - 4, 13 * s + 2, 13, 0, 0, 7); cx.fill(); cx.fillStyle = '#FFD34D'; cx.beginPath(); cx.ellipse(x, y - 6, 11 * s + 1, 11, 0, 0, 7); cx.fill(); }
        }
        if (row.type === 'road') for (const it of row.items) {
          cx.fillStyle = 'rgba(0,0,0,.2)'; DC.rr(cx, it.x + 4, y - 14, it.w, 34, 8); cx.fill();
          cx.fillStyle = DC.shade(it.col, -.25); DC.rr(cx, it.x, y - 18, it.w, 34, 9); cx.fill();
          cx.fillStyle = it.col; DC.rr(cx, it.x, y - 22, it.w, 30, 9); cx.fill();
          cx.fillStyle = 'rgba(200,235,255,.9)'; const cw = it.big ? 30 : 20, fx = row.dir > 0 ? it.x + it.w - cw - 8 : it.x + 8; DC.rr(cx, fx, y - 18, cw, 20, 5); cx.fill();
          cx.fillStyle = '#FFF6B0'; cx.fillRect(row.dir > 0 ? it.x + it.w - 4 : it.x, y - 16, 4, 6); cx.fillRect(row.dir > 0 ? it.x + it.w - 4 : it.x, y - 2, 4, 6);
        }
        if (row.type === 'rail' && row.train) { const x = row.train.x; for (let i = 0; i < 4; i++) { cx.fillStyle = i === (row.dir > 0 ? 3 : 0) ? '#FF5D73' : '#5CC8FF'; DC.rr(cx, x + i * C * 2 + 3, y - 24, C * 2 - 6, 40, 8); cx.fill(); cx.fillStyle = 'rgba(255,255,255,.7)'; for (let w = 0; w < 3; w++) cx.fillRect(x + i * C * 2 + 14 + w * 32, y - 16, 20, 12); } }
        if (r === pr || (hop && r === hop.tr && r !== pr)) {}
      }
      // player
      if (!dead || hop) {
        const hk = hop ? Math.min(1, hop.t) : 0, rr = hop ? DC.lerp(hop.fy, hop.tr, hk) : pr, lift = hop ? Math.sin(hk * Math.PI) * 18 : 0, y = H - 140 - (rr - cam) * C;
        cx.fillStyle = 'rgba(0,0,0,.2)'; cx.beginPath(); cx.ellipse(px, y + 18, 16, 6, 0, 0, 7); cx.fill();
        const sq = hop ? 1 - Math.sin(hk * Math.PI) * .15 : 1 + Math.sin(t * 6) * .03;
        cx.save(); cx.translate(px, y + 14 - lift); cx.scale(2 - sq, sq);
        cx.fillStyle = '#FFE066'; DC.rr(cx, -17, -34, 34, 34, 10); cx.fill();
        cx.fillStyle = '#FFF3A8'; DC.rr(cx, -12, -30, 14, 8, 4); cx.fill();
        cx.fillStyle = '#FF8A4C'; cx.beginPath(); cx.moveTo(-5, -16); cx.lineTo(5, -16); cx.lineTo(0, -9); cx.fill();
        cx.fillStyle = '#FF5D73'; DC.rr(cx, -5, -40, 10, 8, 3); cx.fill();
        cx.fillStyle = '#2A1630'; cx.beginPath(); cx.arc(-7, -22, 2.6, 0, 7); cx.arc(7, -22, 2.6, 0, 7); cx.fill();
        cx.restore();
      }
      if (hawk) { const y = hawk.y; cx.fillStyle = '#5B3A2A'; cx.beginPath(); cx.moveTo(px, y); cx.lineTo(px - 60, y - 30); cx.lineTo(px - 10, y - 20); cx.lineTo(px, y - 50); cx.lineTo(px + 10, y - 20); cx.lineTo(px + 60, y - 30); cx.closePath(); cx.fill(); cx.fillStyle = '#FFD34D'; cx.beginPath(); cx.moveTo(px - 4, y); cx.lineTo(px + 4, y); cx.lineTo(px, y + 10); cx.fill(); }
      P.draw(cx);
      cx.textAlign = 'left'; cx.textBaseline = 'top'; cx.font = '700 40px Fredoka, system-ui'; cx.lineWidth = 6; cx.strokeStyle = 'rgba(0,0,0,.35)';
      cx.strokeText(maxR, 18, 14); cx.fillStyle = '#fff'; cx.fillText(maxR, 18, 14);
      cx.textAlign = 'right'; cx.font = '700 22px Fredoka, system-ui'; cx.strokeText(`🪙 ${coins}`, W - 16, 20); cx.fillStyle = '#FFD34D'; cx.fillText(`🪙 ${coins}`, W - 16, 20);
      if (!started) { cx.textAlign = 'center'; cx.font = '700 24px Fredoka, system-ui'; cx.strokeText('Tap, swipe or arrows to hop', W / 2, H - 70); cx.fillStyle = '#fff'; cx.fillText('Tap, swipe or arrows to hop', W / 2, H - 70); }
      cx.restore();
    });
  }
});
