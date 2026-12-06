/* ===== 43 Rock Drift (inspired by vector space-rock shooters) ===== */
DC.register({
  id: 'rockdrift', wide: true, cat: 'arcade', isNew: true, name: 'Rock Drift', emoji: '☄️', color: '#5CC8FF', tag: 'Blast space rocks to bits',
  how: '← → / A D to turn, ↑ / W to thrust, Space to shoot. On a phone use the buttons. Big rocks split into smaller ones. Grab ⚡ for triple shot.',
  create(api) {
    const W = 960, H = 540, { cx, cv } = api.canvas(W, H, { bg: '#05030f' }), P = api.P, S = DC.sfx;
    const ship = { x: W / 2, y: H / 2, a: -Math.PI / 2, vx: 0, vy: 0, inv: 2, thr: 0 };
    let rocks = [], shots = [], pups = [], lives = 3, score = 0, wave = 0, keys = {}, fireT = 0, triple = 0, over = false, t = 0, nextLife = 10000, clearT = 0;
    const stars = Array.from({ length: 140 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: Math.random() }));
    const COLS = ['#FF8A4C', '#B98CFF', '#5EE07A', '#FF6FA3', '#FFD34D'];
    function rock(x, y, size, v) {
      const n = 11, pts = Array.from({ length: n }, (_, i) => DC.rand(.72, 1.08));
      const a = Math.random() * 7, sp = (v || DC.rand(40, 80)) * (4 - size) * .5 * (1 + wave * .06);
      rocks.push({ x, y, size, r: [0, 16, 32, 56][size], vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, rot: 0, vr: DC.rand(-1.4, 1.4), pts, col: DC.pick(COLS) });
    }
    function newWave() { wave++; for (let i = 0; i < 3 + wave; i++) { let x, y; do { x = Math.random() * W; y = Math.random() * H; } while (Math.hypot(x - ship.x, y - ship.y) < 220); rock(x, y, 3); } S.level(); }
    newWave();
    const KM = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', Space: 'f', KeyJ: 'f' };
    api.on(window, 'keydown', e => { const k = KM[e.code]; if (k) { e.preventDefault(); keys[k] = 1; } });
    api.on(window, 'keyup', e => { const k = KM[e.code]; if (k) keys[k] = 0; });
    const pad = document.createElement('div'); pad.className = 'gbtns touch-only';
    pad.innerHTML = '<span style="display:flex;gap:10px"><button data-k="l" aria-label="Turn left">⟲</button><button data-k="r" aria-label="Turn right">⟳</button></span><span style="display:flex;gap:10px"><button data-k="u" aria-label="Thrust">🔥</button><button data-k="f" aria-label="Fire" style="background:#FF6FA3">✦</button></span>';
    api.stage.appendChild(pad);
    pad.querySelectorAll('button').forEach(b => {
      const k = b.dataset.k;
      api.on(b, 'pointerdown', e => { e.preventDefault(); keys[k] = 1; b.classList.add('down'); });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => api.on(b, ev, () => { keys[k] = 0; b.classList.remove('down'); }));
    });
    const wrap = o => { if (o.x < -60) o.x += W + 120; if (o.x > W + 60) o.x -= W + 120; if (o.y < -60) o.y += H + 120; if (o.y > H + 60) o.y -= H + 120; };
    function breakRock(r, i) {
      rocks.splice(i, 1); const pts = [0, 100, 50, 20][r.size]; score += pts; api.score(score);
      S.bigpop(1.6 - r.size * .3); api.shake(r.size * 3);
      P.burst(r.x, r.y, [r.col, '#fff'], 10 + r.size * 8, 120 + r.size * 60, { kind: 'sq', size: 3 + r.size });
      if (r.size > 1) for (let k = 0; k < 2; k++) { rock(r.x, r.y, r.size - 1); }
      if (Math.random() < .06) pups.push({ x: r.x, y: r.y, t: 8 });
      if (score >= nextLife) { nextLife += 10000; lives++; S.win(); P.text(ship.x, ship.y - 30, '+1 SHIP', '#5EE07A', 22); }
    }
    function crash() {
      lives--; S.buzz(); S.bigpop(.5); api.shake(16); P.burst(ship.x, ship.y, ['#5CC8FF', '#fff', '#FFD34D'], 50, 380);
      if (lives <= 0) { over = true; api.after(1200, () => api.end(score, { msg: `Reached wave ${wave}` })); return; }
      Object.assign(ship, { x: W / 2, y: H / 2, vx: 0, vy: 0, a: -Math.PI / 2, inv: 2.5 });
    }
    api.loop((dt, now) => {
      t += dt;
      if (!over) {
        ship.a += ((keys.r || 0) - (keys.l || 0)) * 4.6 * dt;
        ship.thr = keys.u ? 1 : 0;
        if (keys.u) { ship.vx += Math.cos(ship.a) * 380 * dt; ship.vy += Math.sin(ship.a) * 380 * dt; if (Math.random() < dt * 30) P.burst(ship.x - Math.cos(ship.a) * 16, ship.y - Math.sin(ship.a) * 16, ['#FF8A4C', '#FFD34D'], 1, 60, { up: 0, gravity: 0, life: .3, size: 3 }); }
        const sp = Math.hypot(ship.vx, ship.vy); if (sp > 420) { ship.vx *= 420 / sp; ship.vy *= 420 / sp; }
        ship.vx *= Math.pow(.55, dt); ship.vy *= Math.pow(.55, dt);
        ship.x += ship.vx * dt; ship.y += ship.vy * dt; wrap(ship); ship.inv = Math.max(0, ship.inv - dt); triple = Math.max(0, triple - dt);
        fireT -= dt;
        if (keys.f && fireT <= 0) {
          fireT = .17; const spread = triple ? [-.18, 0, .18] : [0];
          for (const o of spread) { const a = ship.a + o; shots.push({ x: ship.x + Math.cos(a) * 18, y: ship.y + Math.sin(a) * 18, vx: Math.cos(a) * 680 + ship.vx, vy: Math.sin(a) * 680 + ship.vy, life: .9 }); }
          S.zap(2.2 + Math.random() * .2);
        }
      }
      for (const s of shots) { s.x += s.vx * dt; s.y += s.vy * dt; wrap(s); s.life -= dt; }
      for (const r of rocks) { r.x += r.vx * dt; r.y += r.vy * dt; r.rot += r.vr * dt; wrap(r); }
      for (const s of shots) { if (s.life <= 0) continue; for (let i = rocks.length - 1; i >= 0; i--) { const r = rocks[i]; if (Math.hypot(r.x - s.x, r.y - s.y) < r.r * .9) { s.life = 0; breakRock(r, i); break; } } }
      shots = shots.filter(s => s.life > 0);
      if (!over && ship.inv <= 0) for (const r of rocks) if (Math.hypot(r.x - ship.x, r.y - ship.y) < r.r * .85 + 10) { crash(); break; }
      for (const p of pups) { p.t -= dt; if (!over && Math.hypot(p.x - ship.x, p.y - ship.y) < 26) { p.t = 0; triple = 10; S.coin(1.2); S.ding(1.4); P.text(ship.x, ship.y - 30, 'TRIPLE SHOT!', '#FFD34D', 20); } }
      pups = pups.filter(p => p.t > 0);
      if (!rocks.length && !over) { clearT += dt; if (clearT > 1.2) { clearT = 0; newWave(); } }
      P.update(dt);
      // draw
      cx.save(); api.applyShake(cx, dt);
      cx.fillStyle = 'rgba(5,3,15,1)'; cx.fillRect(-10, -10, W + 20, H + 20);
      for (const s of stars) { cx.fillStyle = `rgba(255,255,255,${.2 + s.s * .5 * (.7 + Math.sin(t * 2 + s.x) * .3)})`; cx.fillRect(s.x, s.y, 1 + s.s * 1.5, 1 + s.s * 1.5); }
      cx.lineJoin = 'round';
      for (const r of rocks) {
        cx.save(); cx.translate(r.x, r.y); cx.rotate(r.rot);
        cx.beginPath(); r.pts.forEach((k, i) => { const a = i / r.pts.length * Math.PI * 2; cx.lineTo(Math.cos(a) * r.r * k, Math.sin(a) * r.r * k); }); cx.closePath();
        cx.fillStyle = DC.shade(r.col, -.55); cx.fill(); cx.strokeStyle = r.col; cx.lineWidth = 3; cx.shadowColor = r.col; cx.shadowBlur = 12; cx.stroke(); cx.shadowBlur = 0;
        cx.fillStyle = DC.shade(r.col, -.35); cx.beginPath(); cx.arc(r.r * .3, -r.r * .2, r.r * .18, 0, 7); cx.arc(-r.r * .3, r.r * .3, r.r * .12, 0, 7); cx.fill();
        cx.restore();
      }
      cx.fillStyle = '#fff'; cx.shadowColor = '#5CC8FF'; cx.shadowBlur = 10; for (const s of shots) { cx.beginPath(); cx.arc(s.x, s.y, 3, 0, 7); cx.fill(); } cx.shadowBlur = 0;
      for (const p of pups) { cx.font = '26px system-ui'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.globalAlpha = p.t < 2 && Math.sin(t * 20) > 0 ? .3 : 1; cx.fillText('⚡', p.x, p.y + Math.sin(t * 4) * 4); cx.globalAlpha = 1; }
      if (!over && !(ship.inv > 0 && Math.sin(t * 30) > 0)) {
        cx.save(); cx.translate(ship.x, ship.y); cx.rotate(ship.a);
        if (ship.thr) { cx.fillStyle = Math.random() < .5 ? '#FFD34D' : '#FF8A4C'; cx.beginPath(); cx.moveTo(-12, -6); cx.lineTo(-24 - Math.random() * 12, 0); cx.lineTo(-12, 6); cx.fill(); }
        cx.fillStyle = '#16304d'; cx.strokeStyle = triple ? '#FFD34D' : '#5CC8FF'; cx.lineWidth = 3; cx.shadowColor = cx.strokeStyle; cx.shadowBlur = 14;
        cx.beginPath(); cx.moveTo(20, 0); cx.lineTo(-14, -13); cx.lineTo(-8, 0); cx.lineTo(-14, 13); cx.closePath(); cx.fill(); cx.stroke(); cx.shadowBlur = 0;
        cx.restore();
      }
      P.draw(cx);
      cx.textBaseline = 'middle'; cx.font = '700 24px Fredoka, system-ui'; cx.textAlign = 'left'; cx.fillStyle = '#fff'; cx.fillText(score.toLocaleString(), 18, 30);
      cx.textAlign = 'center'; cx.fillStyle = '#5CC8FF'; cx.fillText(`WAVE ${wave}`, W / 2, 30);
      cx.textAlign = 'right'; cx.fillStyle = '#5CC8FF'; cx.fillText('▲ '.repeat(Math.max(0, lives)), W - 18, 30);
      if (triple) { cx.textAlign = 'left'; cx.fillStyle = '#FFD34D'; cx.font = '600 16px Fredoka'; cx.fillText(`⚡ ${Math.ceil(triple)}s`, 18, 58); }
      if (t < 4) { cx.textAlign = 'center'; cx.fillStyle = 'rgba(255,255,255,.8)'; cx.font = '600 18px Fredoka, system-ui'; cx.fillText('← → turn · ↑ thrust · Space shoot', W / 2, H - 30); }
      cx.restore();
    });
  }
});
