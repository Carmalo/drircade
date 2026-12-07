/* ===== 20 Blob Dodge ===== */
DC.register({
  id: 'dodge', name: 'Blob Dodge', emoji: '🏃', color: '#B98CFF', tag: 'Dodge spikes, grab bubbles',
  how: 'Move left and right (mouse, finger, or ← →) to dodge the falling spikes. Grab bubbles for points and 🛡️ for a shield.',
  create(api) {
    const W = 480, H = 720, { cx, cv, pt } = api.canvas(W, H, { bg: '#1E1638' }), P = api.P, S = DC.sfx;
    const GROUND = H - 70;
    let blob = { x: W / 2, tx: W / 2, vx: 0, sq: 0, face: 1 }, falling = [], score = 0, t = 0, spawnT = 0.8, over = false, shield = 0, keys = { l: 0, r: 0 }, started = false, combo = 0, comboT = 0;
    api.on(cv, 'pointermove', e => { blob.tx = pt(e).x; started = true; });
    api.on(cv, 'pointerdown', e => { blob.tx = pt(e).x; started = true; });
    api.on(window, 'keydown', e => { if (e.code === 'ArrowLeft' || e.code === 'KeyA') { keys.l = 1; started = true; } if (e.code === 'ArrowRight' || e.code === 'KeyD') { keys.r = 1; started = true; } });
    api.on(window, 'keyup', e => { if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.l = 0; if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.r = 0; });
    function spawn() {
      const r = Math.random(), x = DC.rand(24, W - 24), sp = 260 + Math.min(360, t * 6);
      if (r < 0.62) falling.push({ k: 'spike', x, y: -30, vy: sp * DC.rand(0.9, 1.2), w: DC.rand(26, 38), rot: 0 });
      else if (r < 0.96) falling.push({ k: 'bubble', x, y: -30, vy: sp * 0.7, r: 14, sway: DC.rand(0, 6) });
      else falling.push({ k: 'shield', x, y: -30, vy: sp * 0.6, r: 16 });
      if (t > 20 && Math.random() < 0.3) falling.push({ k: 'spike', x: DC.rand(24, W - 24), y: -60, vy: sp * DC.rand(0.9, 1.2), w: DC.rand(26, 38), rot: 0 });
    }
    function die(f) {
      over = true; S.buzz(); S.squish(0.5); api.shake(14);
      P.burst(blob.x, GROUND - 16, ['#FF8FB8', '#FF6FA3', '#fff'], 36, 340, { kind: 'blob' });
      api.after(900, () => api.end(score, { msg: `Survived ${t.toFixed(1)}s` }));
    }
    api.loop((dt, now) => {
      if (!over) {
        if (keys.l || keys.r) blob.tx = blob.x + (keys.r - keys.l) * 60;
        const prev = blob.x; blob.x += (DC.clamp(blob.tx, 22, W - 22) - blob.x) * Math.min(1, dt * 12);
        blob.vx = (blob.x - prev) / dt; if (Math.abs(blob.vx) > 20) blob.face = Math.sign(blob.vx);
        if (started) {
          t += dt; spawnT -= dt; comboT -= dt; if (comboT <= 0) combo = 0;
          if (Math.floor(t * 10) % 10 === 0) api.score(score);
          if (spawnT <= 0) { spawn(); spawnT = Math.max(0.16, 0.6 - t * 0.008) * DC.rand(0.7, 1.3); }
        }
        shield = Math.max(0, shield - dt);
        for (const f of falling) {
          f.y += f.vy * dt; if (f.k === 'bubble') f.x += Math.sin(now * 3 + f.sway) * 40 * dt;
          const dx = f.x - blob.x, dy = f.y - (GROUND - 18);
          if (f.k === 'spike') {
            if (Math.abs(dx) < f.w * 0.32 + 16 && Math.abs(dy) < 26) {
              if (shield > 0) { f.gone = true; S.bigpop(1.4); P.burst(f.x, f.y, '#5CC8FF', 16, 240); api.shake(4); }
              else { die(f); break; }
            }
            if (f.y > GROUND - 4 && !f.landed) { f.landed = true; f.gone = true; S.thud(1.3 + Math.random() * 0.4); P.burst(f.x, GROUND, '#5B48A8', 6, 120, { kind: 'sq', size: 3 }); score += 1; }
          } else if (Math.hypot(dx, dy) < f.r + 18) {
            f.gone = true;
            if (f.k === 'bubble') { combo++; comboT = 1.2; const pts = 5 * Math.min(combo, 8); score += pts; S.pop(0.9 + Math.min(combo, 12) * 0.06); P.burst(f.x, f.y, ['#fff', '#BDE8FF'], 12, 200); P.text(f.x, f.y - 20, `+${pts}`, '#FFD34D', 18); }
            else { shield = 5; S.coin(1); S.ding(1.2); P.ring(blob.x, GROUND - 18, '#5CC8FF', 20, 120, 0.5); }
            blob.sq = 1;
          } else if (f.y > H + 30) f.gone = true;
        }
        falling = falling.filter(f => !f.gone);
        api.score(score);
      }
      blob.sq = Math.max(0, blob.sq - dt * 4);
      P.update(dt);
      cx.save(); api.applyShake(cx, dt);
      const g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2C1F55'); g.addColorStop(1, '#1E1638'); cx.fillStyle = g; cx.fillRect(-10, -10, W + 20, H + 20);
      cx.fillStyle = 'rgba(255,255,255,.04)'; for (let i = 0; i < 30; i++) { cx.beginPath(); cx.arc((i * 97) % W, (i * 53 + now * 20 * (1 + i % 3)) % H, 1.5 + i % 3, 0, 7); cx.fill(); }
      cx.fillStyle = '#3A2D6E'; cx.fillRect(0, GROUND, W, H - GROUND); cx.fillStyle = '#5B48A8'; cx.fillRect(0, GROUND, W, 8);
      for (const f of falling) {
        if (f.k === 'spike') { cx.save(); cx.translate(f.x, f.y); cx.fillStyle = '#FF5D73'; cx.beginPath(); cx.moveTo(-f.w / 2, -f.w * 0.5); cx.lineTo(f.w / 2, -f.w * 0.5); cx.lineTo(0, f.w * 0.55); cx.closePath(); cx.fill(); cx.fillStyle = '#FF9AA8'; cx.beginPath(); cx.moveTo(-f.w / 2 + 6, -f.w * 0.5); cx.lineTo(-2, -f.w * 0.5); cx.lineTo(-3, f.w * 0.2); cx.closePath(); cx.fill(); cx.restore(); }
        else if (f.k === 'bubble') DC.bubble(cx, f.x, f.y, f.r);
        else { cx.font = '28px system-ui'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('🛡️', f.x, f.y); }
      }
      if (!over) {
        const lean = DC.clamp(blob.vx / 1600, -0.3, 0.3), s = blob.sq * 0.25;
        cx.save(); cx.translate(blob.x, GROUND); cx.rotate(lean); cx.scale(1 + s, 1 - s);
        cx.fillStyle = 'rgba(0,0,0,.25)'; cx.beginPath(); cx.ellipse(0, 0, 18, 4, 0, 0, 7); cx.fill();
        const bg = cx.createLinearGradient(0, -36, 0, 0); bg.addColorStop(0, '#FFB3CF'); bg.addColorStop(1, '#FF6FA3'); cx.fillStyle = bg;
        cx.beginPath(); cx.moveTo(-19, 0); cx.bezierCurveTo(-22, -22, -12, -38, 0, -38); cx.bezierCurveTo(12, -38, 22, -22, 19, 0); cx.closePath(); cx.fill();
        cx.fillStyle = '#2A1630'; const lx = blob.face * 3; cx.beginPath(); cx.ellipse(-6 + lx, -20, 3, 4.5, 0, 0, 7); cx.ellipse(6 + lx, -20, 3, 4.5, 0, 0, 7); cx.fill();
        cx.restore();
        if (shield > 0) { cx.strokeStyle = `rgba(92,200,255,${shield < 1.5 ? (Math.sin(now * 20) > 0 ? .9 : .2) : .8})`; cx.lineWidth = 4; cx.beginPath(); cx.arc(blob.x, GROUND - 20, 34, 0, 7); cx.stroke(); }
      }
      P.draw(cx);
      cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillStyle = '#fff'; cx.font = '700 22px Fredoka, system-ui';
      cx.fillText(`${t.toFixed(1)}s`, W / 2, 34);
      if (!started) { cx.fillStyle = '#D9CFFF'; cx.font = '600 22px Fredoka, system-ui'; cx.fillText('Move to start', W / 2, H / 2); }
      cx.restore();
    });
  }
});
