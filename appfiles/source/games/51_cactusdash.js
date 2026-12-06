/* ===== 51 Cactus Dash (inspired by the offline browser dino runner) ===== */
DC.register({
  id: 'cactusdash', wide: true, cat: 'arcade', isNew: true, name: 'Cactus Dash', emoji: '🦖', color: '#9BE07A', tag: 'Jump cacti, duck birds',
  how: 'Space / ↑ / tap to jump (hold for higher), ↓ or swipe down to duck. Dodge cacti and birds. It gets faster, and night falls every 700m.',
  create(api) {
    const W = 960, H = 400, { cx, cv, pt } = api.canvas(W, H, { bg: '#F7F3EA' }), P = api.P, S = DC.sfx;
    const GY = H - 70, DX = 110;
    let y = 0, vy = 0, duck = false, hold = false, speed = 430, dist = 0, obs = [], spawnD = 600, state = 'ready', t = 0, legT = 0, night = 0, clouds = Array.from({ length: 5 }, (_, i) => ({ x: i * 220 + 60, y: DC.rand(40, 140) })), hi = DC.best('cactusdash') || 0, milestone = 100;
    function jump() { if (state === 'dead') return; if (state === 'ready') state = 'run'; if (y === 0) { vy = -820; S.boing(1.8); P.burst(DX, GY, '#C9B48A', 6, 120, { up: 0, size: 3, life: .3 }); } hold = true; }
    api.on(window, 'keydown', e => { if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) { e.preventDefault(); if (!e.repeat) jump(); } if (e.code === 'ArrowDown' || e.code === 'KeyS') { e.preventDefault(); duck = true; if (state === 'ready') state = 'run'; } });
    api.on(window, 'keyup', e => { if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) hold = false; if (e.code === 'ArrowDown' || e.code === 'KeyS') duck = false; });
    let sy = null;
    api.on(cv, 'pointerdown', e => { e.preventDefault(); sy = pt(e).y; jump(); });
    api.on(cv, 'pointermove', e => { if (sy != null && pt(e).y - sy > 30) { duck = true; hold = false; } });
    api.on(window, 'pointerup', () => { sy = null; hold = false; duck = false; });
    function spawn() {
      const m = dist / 10, r = Math.random();
      if (m > 300 && r < .25) obs.push({ k: 'bird', x: W + 40, y: GY - DC.pick([28, 62, 96]), w: 46, h: 30, f: 0 });
      else { const n = m > 150 && Math.random() < .4 ? DC.randi(2, 3) : 1, big = Math.random() < .4; obs.push({ k: 'cactus', x: W + 40, w: n * (big ? 26 : 20), h: big ? 62 : 44, n, big }); }
      spawnD = DC.rand(380, 700) * Math.max(.75, speed / 700) + 260;
    }
    function die() { state = 'dead'; S.thud(.6); S.buzz(); api.shake(10); P.burst(DX, GY - 30 + y, ['#5A8F3A', '#9BE07A'], 30, 260); const m = Math.floor(dist / 10); api.after(800, () => api.end(m, { msg: `${m}m · top speed ${Math.round(speed / 10)}` })); }
    api.loop((dt, now) => {
      t += dt;
      if (state === 'run') {
        speed = Math.min(1150, speed + dt * 9); dist += speed * dt; legT += dt * speed / 40;
        vy += (hold && vy < 0 ? 1700 : 3300) * dt * (duck && y < 0 ? 2.2 : 1); y = Math.min(0, y + vy * dt); if (y === 0) vy = 0;
        spawnD -= speed * dt; if (spawnD <= 0) spawn();
        for (const o of obs) { o.x -= speed * dt; if (o.k === 'bird') { o.x -= 60 * dt; o.f += dt * 8; } }
        obs = obs.filter(o => o.x > -80);
        const dh = duck && y === 0 ? 30 : 50, dw = duck && y === 0 ? 56 : 40, bx = DX - dw / 2 + 4, by = GY + y - dh, bw = dw - 10, bh = dh - 6;
        for (const o of obs) { const ox = o.x + 4, oy = o.k === 'bird' ? o.y - o.h / 2 + 6 : GY - o.h + 4, ow = o.w - 8, oh = (o.k === 'bird' ? o.h - 12 : o.h - 4); if (bx < ox + ow && bx + bw > ox && by < oy + oh && by + bh > oy) { die(); break; } }
        const m = Math.floor(dist / 10); api.score(m);
        if (m >= milestone) { S.ding(1.6); milestone += 100; P.text(W / 2, 60, `${m}m!`, '#3B2A70', 26); }
        night = DC.lerp(night, Math.floor(dist / 7000) % 2, dt * 1.5);
      }
      P.update(dt);
      cx.save(); api.applyShake(cx, dt);
      const bg = night > .5 ? '#1B1730' : '#F7F3EA', ink = night > .5 ? '#E8E2F5' : '#4A4560';
      cx.fillStyle = `rgb(${DC.lerp(247, 27, night)},${DC.lerp(243, 23, night)},${DC.lerp(234, 48, night)})`; cx.fillRect(-10, -10, W + 20, H + 20);
      if (night > .1) { cx.globalAlpha = night; cx.fillStyle = '#fff'; for (let i = 0; i < 40; i++) cx.fillRect((i * 173 - dist * .02) % W + (i * 173 - dist * .02 < 0 ? W : 0), (i * 47) % 200, 2, 2); cx.fillStyle = '#F4EFD8'; cx.beginPath(); cx.arc(W - 120, 70, 22, 0, 7); cx.fill(); cx.globalAlpha = 1; }
      cx.fillStyle = night > .5 ? 'rgba(255,255,255,.12)' : 'rgba(74,69,96,.12)';
      for (const c of clouds) { if (state === 'run') c.x -= speed * .08 * dt; if (c.x < -80) { c.x = W + 40; c.y = DC.rand(40, 140); } DC.rr(cx, c.x, c.y, 70, 16, 8); cx.fill(); DC.rr(cx, c.x + 14, c.y - 10, 36, 16, 8); cx.fill(); }
      cx.strokeStyle = ink; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(0, GY); cx.lineTo(W, GY); cx.stroke();
      cx.fillStyle = ink; for (let i = 0; i < 40; i++) { const x = ((i * 97 - dist) % W + W) % W; cx.fillRect(x, GY + 6 + (i % 3) * 7, 2 + (i % 4) * 2, 2); }
      for (const o of obs) {
        if (o.k === 'cactus') for (let i = 0; i < o.n; i++) { const w = o.big ? 26 : 20, x = o.x + i * w, h = o.h - (i % 2) * 8; cx.fillStyle = '#5A9E3A'; DC.rr(cx, x + w * .3, GY - h, w * .4, h, 5); cx.fill(); DC.rr(cx, x, GY - h * .7, w * .25, h * .35, 4); cx.fill(); DC.rr(cx, x + w * .75, GY - h * .8, w * .25, h * .3, 4); cx.fill(); cx.fillStyle = '#7CC456'; cx.fillRect(x + w * .42, GY - h + 4, 2, h - 8); }
        else { cx.fillStyle = '#7A6BC4'; cx.beginPath(); cx.ellipse(o.x + 23, o.y, 16, 9, 0, 0, 7); cx.fill(); const f = Math.sin(o.f) * 14; cx.beginPath(); cx.moveTo(o.x + 16, o.y); cx.lineTo(o.x + 26, o.y - 4 - f); cx.lineTo(o.x + 34, o.y); cx.fill(); cx.fillStyle = '#FFB347'; cx.beginPath(); cx.moveTo(o.x + 6, o.y - 2); cx.lineTo(o.x - 4, o.y + 1); cx.lineTo(o.x + 6, o.y + 4); cx.fill(); cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(o.x + 12, o.y - 3, 2.5, 0, 7); cx.fill(); }
      }
      if (state !== 'dead' || Math.sin(t * 20) > 0) {
        const d = duck && y === 0, bx = DX, by = GY + y;
        cx.save(); cx.translate(bx, by);
        cx.fillStyle = '#5EC26A';
        if (d) { DC.rr(cx, -28, -30, 56, 26, 12); cx.fill(); DC.rr(cx, 14, -34, 26, 20, 8); cx.fill(); }
        else { DC.rr(cx, -20, -50, 36, 38, 12); cx.fill(); DC.rr(cx, 2, -66, 30, 24, 9); cx.fill(); cx.beginPath(); cx.moveTo(-20, -30); cx.lineTo(-36, -22); cx.lineTo(-20, -20); cx.fill(); }
        cx.fillStyle = '#8FE09A'; DC.rr(cx, d ? -20 : -12, d ? -24 : -40, 16, 12, 5); cx.fill();
        cx.fillStyle = '#2A1630'; cx.beginPath(); cx.arc(d ? 32 : 22, d ? -28 : -58, 3, 0, 7); cx.fill();
        const lp = state === 'run' && y === 0 ? Math.sin(legT) * 6 : 0; cx.fillStyle = '#3F9E4E'; cx.fillRect(-10, -14, 8, 14 + lp); cx.fillRect(4, -14, 8, 14 - lp);
        cx.restore();
      }
      P.draw(cx);
      cx.fillStyle = ink; cx.font = '700 22px Fredoka, system-ui'; cx.textAlign = 'right'; cx.textBaseline = 'middle';
      cx.fillText(`${String(Math.floor(dist / 10)).padStart(5, '0')}m`, W - 24, 30); if (hi) { cx.globalAlpha = .55; cx.fillText(`HI ${String(hi).padStart(5, '0')}`, W - 150, 30); cx.globalAlpha = 1; }
      if (state === 'ready') { cx.textAlign = 'center'; cx.font = '600 22px Fredoka, system-ui'; cx.globalAlpha = .6 + Math.sin(t * 5) * .4; cx.fillText('Space / tap to run & jump · ↓ to duck', W / 2, H / 2 - 40); cx.globalAlpha = 1; }
      cx.restore();
    });
  }
});
