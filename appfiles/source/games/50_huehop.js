/* ===== 50 Hue Hop (inspired by colour-matching tap-to-jump games) ===== */
DC.register({
  id: 'huehop', cat: 'arcade', isNew: true, name: 'Hue Hop', emoji: '🔴', color: '#B98CFF', tag: 'Only pass your own colour',
  how: 'Tap, click or Space to hop up. You can only pass through the part that matches your colour. Rainbow orbs change your colour, stars are points.',
  create(api) {
    const W = 480, H = 720, { cx, cv } = api.canvas(W, H, { bg: '#16122A' }), P = api.P, S = DC.sfx;
    const COL = ['#FF4FA3', '#FFD34D', '#3EE0C5', '#9B6BFF'], X = W / 2, BR = 11;
    let y = H - 160, vy = 0, ci = 0, cam = 0, obs = [], items = [], nextY = H - 420, score = 0, state = 'ready', t = 0, deadT = 0, trail = [];
    function spawn() {
      const lvl = Math.min(1, score / 30), k = DC.pick(score < 3 ? ['ring'] : ['ring', 'ring', 'bar', 'double', 'cross']);
      const sp = (1.3 + lvl * 1.4) * (Math.random() < .5 ? 1 : -1);
      if (k === 'ring') obs.push({ k, y: nextY, r: 105, w: 18, a: Math.random() * 7, sp });
      if (k === 'double') { obs.push({ k: 'ring', y: nextY, r: 120, w: 16, a: 0, sp }); obs.push({ k: 'ring', y: nextY, r: 92, w: 16, a: Math.PI / 4, sp: -sp }); }
      if (k === 'bar') obs.push({ k, y: nextY, off: Math.random() * W, sp: sp * 90 });
      if (k === 'cross') obs.push({ k, y: nextY, cxp: X + (Math.random() < .5 ? -70 : 70), len: 110, a: 0, sp: sp * .8 });
      items.push({ k: 'star', y: nextY });
      items.push({ k: 'switch', y: nextY - 160 });
      nextY -= 320;
    }
    for (let i = 0; i < 4; i++) spawn();
    function hop() { if (state === 'dead') return; if (state === 'ready') state = 'play'; vy = -560; S.boing(2 + Math.random() * .2); }
    api.on(cv, 'pointerdown', e => { e.preventDefault(); hop(); });
    api.on(window, 'keydown', e => { if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); hop(); } });
    const segColor = (ang, rot) => { const a = (((ang - rot) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2); return Math.floor(a / (Math.PI / 2)); };
    function die() { state = 'dead'; deadT = 0; S.bigpop(.7); S.buzz(); api.shake(12); P.burst(X, y, COL, 50, 380); api.after(1000, () => api.end(score, { msg: score > 20 ? 'Colour master.' : 'Match the colour!' })); }
    api.loop((dt, now) => {
      t += dt;
      if (state === 'play') {
        vy += 1500 * dt; y += vy * dt;
        if (y - cam < H * .45) cam = y - H * .45;
        if (y - cam > H + 20) die();
        for (const o of obs) {
          if (o.k === 'ring') { o.a += o.sp * dt; const d = Math.abs(y - o.y); if (Math.abs(d - o.r) < o.w / 2 + BR) { const ang = y < o.y ? -Math.PI / 2 : Math.PI / 2; if (segColor(ang, o.a) !== ci) { die(); break; } } }
          if (o.k === 'bar') { o.off = (o.off + o.sp * dt + W * 10) % W; if (Math.abs(y - o.y) < 9 + BR) { const seg = Math.floor((((X - o.off) % W) + W) % W / (W / 4)); if (seg !== ci) { die(); break; } } }
          if (o.k === 'cross') { o.a += o.sp * dt; for (let i = 0; i < 4; i++) { const a = o.a + i * Math.PI / 2, ex = o.cxp + Math.cos(a) * o.len, ey = o.y + Math.sin(a) * o.len; const px = X - o.cxp, py = y - o.y, vx = ex - o.cxp, vy2 = ey - o.y, tt = DC.clamp((px * vx + py * vy2) / (vx * vx + vy2 * vy2), 0, 1), dd = Math.hypot(px - vx * tt, py - vy2 * tt); if (dd < 8 + BR && i !== ci) { die(); break; } } if (state === 'dead') break; }
        }
        for (const it of items) {
          if (it.got || Math.abs(it.y - y) > 22) continue; it.got = true;
          if (it.k === 'star') { score++; api.score(score); S.coin(1.2 + Math.min(score, 30) * .02); P.burst(X, it.y, '#FFD34D', 14, 220); P.text(X, it.y - 24, '+1', '#FFD34D', 22); }
          else { let n; do { n = DC.randi(0, 3); } while (n === ci); ci = n; S.ding(1.5); P.burst(X, it.y, COL, 20, 240); }
        }
        while (nextY > cam - 400) spawn();
        obs = obs.filter(o => o.y - cam < H + 200); items = items.filter(i => i.y - cam < H + 100);
        trail.push(y); if (trail.length > 10) trail.shift();
      } else if (state === 'ready') { y = H - 160 + Math.sin(t * 4) * 6; for (const o of obs) if (o.k === 'ring') o.a += o.sp * dt; }
      P.update(dt);
      cx.save(); api.applyShake(cx, dt);
      cx.fillStyle = '#16122A'; cx.fillRect(-10, -10, W + 20, H + 20);
      cx.translate(0, -cam);
      for (const o of obs) {
        if (o.k === 'ring') { for (let i = 0; i < 4; i++) { cx.strokeStyle = COL[i]; cx.lineWidth = o.w; cx.lineCap = 'butt'; cx.beginPath(); cx.arc(X, o.y, o.r, o.a + i * Math.PI / 2 + .02, o.a + (i + 1) * Math.PI / 2 - .02); cx.stroke(); } }
        if (o.k === 'bar') { for (let i = -1; i < 4; i++) { const x0 = o.off + i * W / 4; cx.fillStyle = COL[((i % 4) + 4) % 4]; DC.rr(cx, x0, o.y - 9, W / 4 - 3, 18, 9); cx.fill(); cx.fillStyle = COL[((i % 4) + 4) % 4]; DC.rr(cx, x0 - W, o.y - 9, W / 4 - 3, 18, 9); cx.fill(); } }
        if (o.k === 'cross') { cx.lineCap = 'round'; for (let i = 0; i < 4; i++) { const a = o.a + i * Math.PI / 2; cx.strokeStyle = COL[i]; cx.lineWidth = 16; cx.beginPath(); cx.moveTo(o.cxp, o.y); cx.lineTo(o.cxp + Math.cos(a) * o.len, o.y + Math.sin(a) * o.len); cx.stroke(); } }
      }
      for (const it of items) {
        if (it.got) continue;
        if (it.k === 'star') { cx.save(); cx.translate(X, it.y); cx.rotate(Math.sin(t * 3) * .3); cx.scale(1 + Math.sin(t * 6) * .08, 1 + Math.sin(t * 6) * .08); cx.fillStyle = '#FFD34D'; cx.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 7 : 16, a = i * Math.PI / 5 - Math.PI / 2; cx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } cx.fill(); cx.restore(); }
        else for (let i = 0; i < 4; i++) { cx.fillStyle = COL[i]; cx.beginPath(); cx.moveTo(X, it.y); cx.arc(X, it.y, 13, t * 2 + i * Math.PI / 2, t * 2 + (i + 1) * Math.PI / 2); cx.fill(); }
      }
      if (state !== 'dead') {
        trail.forEach((ty, i) => { cx.fillStyle = COL[ci]; cx.globalAlpha = i / trail.length * .25; cx.beginPath(); cx.arc(X, ty + (trail.length - i) * 3, BR * (i / trail.length), 0, 7); cx.fill(); });
        cx.globalAlpha = 1; cx.fillStyle = COL[ci]; cx.shadowColor = COL[ci]; cx.shadowBlur = 16; cx.beginPath(); cx.arc(X, y, BR, 0, 7); cx.fill(); cx.shadowBlur = 0;
      }
      cx.restore(); P.draw(cx);
      cx.fillStyle = '#fff'; cx.font = '700 44px Fredoka, system-ui'; cx.textAlign = 'left'; cx.textBaseline = 'middle'; cx.fillText(score, 22, 44);
      if (state === 'ready') { cx.textAlign = 'center'; cx.font = '700 40px Fredoka, system-ui'; COL.forEach((c, i) => { cx.fillStyle = c; cx.fillText('HUE HOP'[i * 2] || '', 0, -100); }); cx.fillStyle = '#fff'; cx.fillText('Hue Hop', W / 2, H - 70); cx.font = '600 18px Fredoka'; cx.globalAlpha = .6 + Math.sin(t * 5) * .4; cx.fillText('Tap / Space to hop', W / 2, H - 36); cx.globalAlpha = 1; }
    });
  }
});
