/* ===== 60 Tower Stack (inspired by isometric block stacking games) ===== */
DC.register({
  id: 'towerstack', cat: 'arcade', isNew: true, name: 'Tower Stack', emoji: '🧱', color: '#5CC8FF', tag: 'Stack it to the clouds',
  how: 'Tap, click or Space to drop the sliding block. Whatever hangs off gets chopped. Land 3 perfect drops in a row and the block grows back.',
  create(api) {
    const W = 480, H = 720, { cx, cv } = api.canvas(W, H, { bg: '#1E2A4A' }), P = api.P, S = DC.sfx;
    const HB = 26, C30 = Math.cos(Math.PI / 6), S30 = Math.sin(Math.PI / 6);
    let stack = [{ x: 0, z: 0, w: 150, d: 150, y: 0, hue: 200 }], cur, axis = 'x', dir = 1, speed = 210, cam = 0, score = 0, perfect = 0, state = 'ready', t = 0, chips = [], hue = 200;
    function spawn() { const top = stack[stack.length - 1]; hue = (hue + 7) % 360; cur = { x: top.x, z: top.z, w: top.w, d: top.d, y: top.y + 1, hue }; if (axis === 'x') cur.x = -220; else cur.z = -220; dir = 1; speed = Math.min(420, 210 + score * 5); }
    spawn();
    const iso = (x, y, z) => ({ x: W / 2 + (x - z) * C30, y: 470 + (x + z) * S30 - y * HB + cam });
    function box(b, alpha = 1) {
      const top = [iso(b.x, b.y + 1, b.z), iso(b.x + b.w, b.y + 1, b.z), iso(b.x + b.w, b.y + 1, b.z + b.d), iso(b.x, b.y + 1, b.z + b.d)];
      const bot = [iso(b.x, b.y, b.z), iso(b.x + b.w, b.y, b.z), iso(b.x + b.w, b.y, b.z + b.d), iso(b.x, b.y, b.z + b.d)];
      cx.globalAlpha = alpha;
      cx.fillStyle = `hsl(${b.hue},70%,48%)`; cx.beginPath(); cx.moveTo(top[1].x, top[1].y); cx.lineTo(top[2].x, top[2].y); cx.lineTo(bot[2].x, bot[2].y); cx.lineTo(bot[1].x, bot[1].y); cx.fill();
      cx.fillStyle = `hsl(${b.hue},70%,38%)`; cx.beginPath(); cx.moveTo(top[2].x, top[2].y); cx.lineTo(top[3].x, top[3].y); cx.lineTo(bot[3].x, bot[3].y); cx.lineTo(bot[2].x, bot[2].y); cx.fill();
      cx.fillStyle = `hsl(${b.hue},75%,62%)`; cx.beginPath(); top.forEach((p, i) => i ? cx.lineTo(p.x, p.y) : cx.moveTo(p.x, p.y)); cx.fill();
      cx.globalAlpha = 1;
    }
    function place() {
      if (state === 'over') return; if (state === 'ready') { state = 'play'; return; }
      const top = stack[stack.length - 1], k = axis === 'x' ? 'x' : 'z', s = axis === 'x' ? 'w' : 'd';
      const delta = cur[k] - top[k], over = Math.abs(delta);
      if (over >= top[s]) { state = 'over'; chips.push({ ...cur, vy: 0, vy2: 0, rot: 0 }); S.lose(); api.shake(10); api.after(1100, () => api.end(score, { msg: `${score} blocks high` })); return; }
      if (over < 5) { cur[k] = top[k]; perfect++; S.ding(1 + Math.min(perfect, 10) * .06); P.ring(W / 2, iso(cur.x + cur.w / 2, cur.y + 1, cur.z + cur.d / 2).y, '#fff', 20, 260, .4);
        if (perfect >= 3) { const g = Math.min(14, 160 - cur[s]); if (g > 0) { cur[s] += g; cur[k] -= g / 2; } } }
      else {
        perfect = 0; const keep = top[s] - over, chip = { ...cur, vy: 0, fall: 0 };
        if (delta > 0) { chip[k] = top[k] + top[s]; chip[s] = over; cur[s] = keep; } else { chip[k] = cur[k]; chip[s] = over; cur[k] = top[k]; cur[s] = keep; }
        chips.push(chip); S.slice(1.2);
      }
      S.thud(1.2 + Math.min(score, 30) * .02); stack.push(cur); score++; api.score(score); axis = axis === 'x' ? 'z' : 'x'; spawn();
    }
    api.on(cv, 'pointerdown', e => { e.preventDefault(); place(); });
    api.on(window, 'keydown', e => { if (e.code === 'Space') { e.preventDefault(); place(); } });
    api.loop((dt, now) => {
      t += dt;
      if (state === 'play') { const k = axis === 'x' ? 'x' : 'z'; cur[k] += dir * speed * dt; if (cur[k] > 220) dir = -1; if (cur[k] < -220) dir = 1; }
      cam = DC.lerp(cam, Math.max(0, stack.length - 6) * HB, Math.min(1, dt * 3));
      for (const c of chips) { c.fall = (c.fall || 0) + dt; c.y -= c.fall * dt * 14; }
      chips = chips.filter(c => c.fall < 2.5);
      P.update(dt);
      cx.save(); api.applyShake(cx, dt);
      const bg = cx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, `hsl(${(hue + 180) % 360},45%,22%)`); bg.addColorStop(1, `hsl(${(hue + 200) % 360},50%,38%)`); cx.fillStyle = bg; cx.fillRect(-10, -10, W + 20, H + 20);
      const vis = stack.slice(Math.max(0, stack.length - 30));
      for (const b of vis) box(b);
      if (state !== 'over') box(cur); for (const c of chips) box(c, Math.max(0, 1 - c.fall / 2.5));
      P.draw(cx);
      cx.fillStyle = '#fff'; cx.font = '700 64px Fredoka, system-ui'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(score, W / 2, 90);
      if (perfect >= 2 && state === 'play') { cx.font = '700 20px Fredoka'; cx.fillStyle = '#FFD34D'; cx.fillText(`PERFECT ×${perfect}`, W / 2, 140); }
      if (state === 'ready') { cx.font = '600 22px Fredoka'; cx.fillStyle = '#fff'; cx.globalAlpha = .6 + Math.sin(t * 5) * .4; cx.fillText('Tap to start · tap to drop', W / 2, H - 80); cx.globalAlpha = 1; }
      cx.restore();
    });
  }
});
