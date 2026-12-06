/* ===== 39 Spring Up (inspired by endless jump-up climbers) ===== */
DC.register({
  id: 'springup', cat: 'action', isNew: true, name: 'Spring Up', emoji: '🌱', color: '#5EE07A', tag: 'Bounce up forever',
  how: 'You bounce on your own. Steer with ← → / A D, the mouse, or hold the left / right side of the screen. Springs launch you, cracked pads crumble, stomp the blobs from above.',
  create(api) {
    const W = 480, H = 720, { cx, cv, pt } = api.canvas(W, H, { bg: '#FFF7E6' }), P = api.P, S = DC.sfx;
    const GRAV = 1500, BOUNCE = -760;
    let pl = { x: W / 2, y: H - 120, vx: 0, vy: BOUNCE, face: 1, sq: 0 }, plats = [], mons = [], camY = 0, top = H - 40, maxH = 0, keys = { l: 0, r: 0 }, touch = 0, mouseX = null, dead = false, t = 0, started = false, coins = [], gotC = 0;
    function addPlat(y) {
      const h = -y, r = Math.random(), lvl = Math.min(1, h / 12000);
      let k = 'n';
      if (h > 1500 && r < .12 + lvl * .18) k = 'm'; else if (h > 800 && r < .25 + lvl * .2) k = 'b'; else if (h > 2500 && r < .32 + lvl * .2) k = 'c';
      const p = { x: DC.rand(10, W - 80), y, w: 70, k, vx: k === 'm' ? DC.rand(60, 120) * (Math.random() < .5 ? 1 : -1) : 0, spring: k === 'n' && Math.random() < .08, broken: false, fall: 0, used: false };
      plats.push(p);
      if (h > 1200 && Math.random() < .045 + lvl * .05) mons.push({ x: DC.rand(40, W - 40), y: y - 90, t: Math.random() * 6, dead: false });
      if (Math.random() < .12) coins.push({ x: p.x + 35, y: y - 40 });
    }
    plats.push({ x: W / 2 - 35, y: H - 40, w: 70, k: 'n', vx: 0 });
    while (top > -H) { top -= DC.rand(55, 95); addPlat(top); }
    api.on(window, 'keydown', e => { if (e.code === 'ArrowLeft' || e.code === 'KeyA') { keys.l = 1; started = true; } if (e.code === 'ArrowRight' || e.code === 'KeyD') { keys.r = 1; started = true; } });
    api.on(window, 'keyup', e => { if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.l = 0; if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.r = 0; });
    api.on(cv, 'pointerdown', e => { e.preventDefault(); started = true; if (e.pointerType !== 'mouse') touch = pt(e).x < W / 2 ? -1 : 1; });
    api.on(cv, 'pointermove', e => { if (e.pointerType === 'mouse') { mouseX = pt(e).x; started = true; } else if (touch) touch = pt(e).x < W / 2 ? -1 : 1; });
    api.on(window, 'pointerup', () => touch = 0);
    function bounce(v, p) { pl.vy = v; pl.sq = 1; if (v < -1000) { S.boing(.8); P.burst(pl.x, pl.y + 20, '#FFD34D', 12, 200); } else S.boing(1.4 + Math.random() * .3); }
    function die() { if (dead) return; dead = true; S.lose(); api.after(1300, () => api.end(Math.floor(maxH / 10) + gotC * 25, { msg: `${Math.floor(maxH / 10)}m high · ${gotC} stars` })); }
    api.loop((dt, now) => {
      t += dt;
      if (!dead || pl.y < camY + H + 100) {
        let ax = (keys.r - keys.l) + touch;
        if (!ax && mouseX != null) ax = DC.clamp((mouseX - pl.x) / 60, -1, 1);
        pl.vx = DC.lerp(pl.vx, ax * 380, Math.min(1, dt * 10)); if (Math.abs(pl.vx) > 30) pl.face = Math.sign(pl.vx);
        pl.x += pl.vx * dt; if (pl.x < -20) pl.x += W + 40; if (pl.x > W + 20) pl.x -= W + 40;
        pl.vy += GRAV * dt;
        const py0 = pl.y; pl.y += pl.vy * dt;
        if (!dead && pl.vy > 0) for (const p of plats) {
          if (p.broken || p.k === 'gone') continue;
          if (py0 + 22 <= p.y && pl.y + 22 >= p.y && pl.x > p.x - 14 && pl.x < p.x + p.w + 14) {
            if (p.k === 'b') { p.broken = true; S.squish(1.6); P.burst(p.x + p.w / 2, p.y, '#B07A4A', 10, 160, { kind: 'sq', size: 5 }); continue; }
            pl.y = p.y - 22;
            if (p.spring && pl.x > p.x + 20 && pl.x < p.x + 50) { p.sprung = .3; bounce(BOUNCE * 1.85, p); }
            else bounce(BOUNCE, p);
            if (p.k === 'c') { p.k = 'gone'; S.whoosh(1.5); P.burst(p.x + p.w / 2, p.y, '#fff', 14, 140); }
            break;
          }
        }
        if (!dead) for (const m of mons) {
          if (m.dead) continue; const mx = m.x + Math.sin(m.t) * 40;
          if (Math.abs(pl.x - mx) < 34 && Math.abs(pl.y - m.y) < 30) {
            if (pl.vy > 0 && pl.y < m.y - 6) { m.dead = true; bounce(BOUNCE * 1.2); S.bigpop(1); P.burst(mx, m.y, ['#B98CFF', '#fff'], 24, 260, { kind: 'blob' }); P.text(mx, m.y - 20, 'STOMP!', '#FFD34D', 22); gotC++; }
            else { die(); pl.vy = 200; S.squish(.5); api.shake(12); }
          }
        }
        for (const c of coins) if (!c.got && Math.hypot(pl.x - c.x, pl.y - c.y) < 30) { c.got = true; gotC++; S.coin(1.3); P.text(c.x, c.y - 16, '+25', '#FFD34D', 18); }
        const h = (H - 120) - pl.y; if (h > maxH) { maxH = h; api.score(Math.floor(maxH / 10) + gotC * 25); }
        const want = pl.y - H * .42; if (want < camY) camY = want;
        if (!dead && pl.y > camY + H + 40) { die(); S.whoosh(.5); }
      }
      for (const p of plats) { if (p.vx) { p.x += p.vx * dt; if (p.x < 4 || p.x + p.w > W - 4) p.vx *= -1; } if (p.broken) { p.fall += dt * 600; } if (p.sprung) p.sprung -= dt; }
      for (const m of mons) m.t += dt * 1.6;
      while (top > camY - 200) { const gap = DC.rand(55, 95) + Math.min(60, -top / 400); top -= gap; addPlat(top); }
      plats = plats.filter(p => p.y < camY + H + 60 && p.k !== 'gone_old'); mons = mons.filter(m => m.y < camY + H + 60); coins = coins.filter(c => c.y < camY + H + 60 && !c.got);
      pl.sq = Math.max(0, pl.sq - dt * 5);
      P.update(dt);
      // draw
      cx.save(); api.applyShake(cx, dt);
      cx.fillStyle = '#FFF7E6'; cx.fillRect(-10, -10, W + 20, H + 20);
      cx.strokeStyle = '#E8DDF5'; cx.lineWidth = 1;
      const off = ((-camY) % 24 + 24) % 24; for (let y = off; y < H; y += 24) { cx.beginPath(); cx.moveTo(0, y); cx.lineTo(W, y); cx.stroke(); } for (let x = 0; x < W; x += 24) { cx.beginPath(); cx.moveTo(x, 0); cx.lineTo(x, H); cx.stroke(); }
      cx.translate(0, -camY);
      for (const p of plats) {
        if (p.k === 'gone') continue;
        const y = p.y + (p.fall || 0), col = { n: '#5EE07A', m: '#5CC8FF', b: '#C98A55', c: '#ffffff' }[p.k];
        cx.fillStyle = 'rgba(0,0,0,.08)'; DC.rr(cx, p.x + 3, y + 4, p.w, 14, 7); cx.fill();
        cx.fillStyle = DC.shade(col, -.25); DC.rr(cx, p.x, y + 2, p.w, 14, 7); cx.fill();
        cx.fillStyle = col; DC.rr(cx, p.x, y, p.w, 11, 7); cx.fill();
        if (p.k === 'c') { cx.strokeStyle = '#CFC4E8'; cx.lineWidth = 2; DC.rr(cx, p.x, y, p.w, 13, 7); cx.stroke(); }
        if (p.k === 'b') { cx.strokeStyle = '#7A4E2D'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(p.x + 20, y); cx.lineTo(p.x + 30, y + 7); cx.lineTo(p.x + 26, y + 13); cx.moveTo(p.x + 48, y); cx.lineTo(p.x + 42, y + 9); cx.stroke(); }
        if (p.spring) { const ex = p.sprung > 0 ? 14 : 0; cx.strokeStyle = '#888'; cx.lineWidth = 3; cx.beginPath(); for (let i = 0; i < 4; i++) { cx.lineTo(p.x + 29 + (i % 2) * 12, y - 2 - i * (3 + ex / 4)); } cx.stroke(); cx.fillStyle = '#FF5D73'; DC.rr(cx, p.x + 24, y - 14 - ex, 22, 5, 2); cx.fill(); }
      }
      for (const c of coins) { cx.font = '24px system-ui'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('⭐', c.x, c.y + Math.sin(t * 4 + c.x) * 4); }
      for (const m of mons) {
        if (m.dead) continue; const mx = m.x + Math.sin(m.t) * 40, s = 1 + Math.sin(m.t * 4) * .06;
        cx.save(); cx.translate(mx, m.y); cx.scale(1 / s, s);
        cx.fillStyle = '#B98CFF'; cx.beginPath(); cx.arc(0, 0, 24, Math.PI, 0); cx.lineTo(24, 14); for (let i = 0; i < 4; i++) cx.lineTo(24 - (i + .5) * 12, 14 + (i % 2 ? 0 : 7)); cx.lineTo(-24, 14); cx.fill();
        cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(-8, -4, 7, 0, 7); cx.arc(8, -4, 7, 0, 7); cx.fill();
        cx.fillStyle = '#2A1630'; cx.beginPath(); cx.arc(-8 + (pl.x - mx) / 80, -3, 3, 0, 7); cx.arc(8 + (pl.x - mx) / 80, -3, 3, 0, 7); cx.fill();
        cx.fillStyle = '#fff'; cx.beginPath(); cx.moveTo(-8, 8); cx.lineTo(-4, 13); cx.lineTo(0, 8); cx.lineTo(4, 13); cx.lineTo(8, 8); cx.fill();
        cx.restore();
      }
      // player: little sprout bean
      { const s = pl.sq * .25 - Math.min(.15, Math.max(0, -pl.vy / 5000)); cx.save(); cx.translate(pl.x, pl.y + 22); cx.scale(pl.face * (1 + s), 1 - s);
        cx.fillStyle = '#7BC96F'; DC.rr(cx, -18, -40, 36, 40, 16); cx.fill();
        cx.fillStyle = '#A6E39A'; DC.rr(cx, -12, -36, 12, 8, 4); cx.fill();
        cx.strokeStyle = '#3F8F44'; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(0, -40); cx.quadraticCurveTo(2, -52, 8, -54); cx.stroke();
        cx.fillStyle = '#5EE07A'; cx.beginPath(); cx.ellipse(12, -56, 9, 5, -.5, 0, 7); cx.fill(); cx.beginPath(); cx.ellipse(-2, -54, 7, 4, .6, 0, 7); cx.fill();
        cx.fillStyle = '#2A1630'; cx.beginPath(); cx.arc(2, -24, 3, 0, 7); cx.arc(11, -24, 3, 0, 7); cx.fill();
        cx.fillStyle = '#FF8FB8'; cx.beginPath(); cx.arc(15, -17, 3, 0, 7); cx.fill();
        cx.fillStyle = '#3F8F44'; cx.fillRect(-12, -2, 8, 6); cx.fillRect(4, -2, 8, 6);
        cx.restore(); }
      P.draw(cx);
      cx.restore();
      cx.textAlign = 'left'; cx.textBaseline = 'middle'; cx.font = '700 30px Fredoka, system-ui'; cx.fillStyle = '#3B2A70'; cx.fillText(`${Math.floor(maxH / 10)}m`, 16, 30);
      cx.textAlign = 'right'; cx.font = '700 22px Fredoka, system-ui'; cx.fillText(`⭐ ${gotC}`, W - 16, 30);
      if (!started) { cx.textAlign = 'center'; cx.fillStyle = '#3B2A70'; cx.font = '600 20px Fredoka, system-ui'; cx.fillText('Steer with arrows, mouse or hold a side', W / 2, H / 2 + 120); }
    });
  }
});
