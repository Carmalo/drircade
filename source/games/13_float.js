/* ===== 13 Bubble Float ===== */
DC.register({
  id: 'float', name: 'Bubble Float', emoji: '🎈', color: '#5CC8FF', tag: 'Float through the gaps',
  how: 'Tap, click or press Space to puff the bubble upward. Float through the gaps between the spikes. Don\'t pop!',
  create(api) {
    const W = 440, H = 720, { cx, cv } = api.canvas(W, H, { bg: '#8FD3FF' }), P = api.P, S = DC.sfx;
    let b = { x: 130, y: H / 2, vy: 0, r: 20, sq: 0 }, pipes = [], score = 0, started = false, dead = false, spawn = 0, speed = 170, clouds = [], deadT = 0;
    for (let i = 0; i < 6; i++) clouds.push({ x: DC.rand(0, W), y: DC.rand(40, H - 200), s: DC.rand(0.6, 1.3) });
    function flap() {
      if (dead) return;
      if (!started) started = true;
      b.vy = -330; b.sq = 1; S.boing(1.6 + Math.random() * .2); P.burst(b.x - 4, b.y + b.r, '#ffffff', 4, 80, { size: 3, gravity: 200 });
    }
    api.on(cv, 'pointerdown', flap);
    api.on(window, 'keydown', e => { if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); flap(); } });
    function die() {
      dead = true; S.bigpop(0.9); S.buzz(); api.shake(10);
      P.burst(b.x, b.y, ['#fff', '#D6F0FF', '#BDE8FF'], 30, 320); P.ring(b.x, b.y, '#fff', b.r, 240, 0.5);
      api.after(900, () => api.end(score));
    }
    api.loop((dt, now) => {
      if (started && !dead) {
        b.vy = Math.min(520, b.vy + 1150 * dt); b.y += b.vy * dt;
        spawn -= dt;
        if (spawn <= 0) { const gap = Math.max(150, 205 - score * 2.5), gy = DC.rand(110, H - 110 - gap); pipes.push({ x: W + 40, gy, gap, passed: false }); spawn = Math.max(1.1, 1.6 - score * 0.012); }
        speed = Math.min(260, 170 + score * 3);
        for (const p of pipes) {
          p.x -= speed * dt;
          if (!p.passed && p.x + 30 < b.x) { p.passed = true; score++; api.score(score); S.coin(1 + Math.min(score, 30) * 0.02); P.text(b.x, b.y - 40, '+1', '#fff', 22); }
          if (b.x + b.r * 0.8 > p.x - 30 && b.x - b.r * 0.8 < p.x + 30 && (b.y - b.r * 0.8 < p.gy || b.y + b.r * 0.8 > p.gy + p.gap)) die();
        }
        pipes = pipes.filter(p => p.x > -60);
        if (b.y < b.r) { b.y = b.r; b.vy = Math.max(0, b.vy); }
        if (b.y > H - 50 - b.r) die();
      } else if (!started) b.y = H / 2 + Math.sin(now * 3) * 12;
      b.sq = Math.max(0, b.sq - dt * 4);
      for (const c of clouds) { c.x -= (started && !dead ? speed * 0.25 : 15) * c.s * dt; if (c.x < -120) { c.x = W + 60; c.y = DC.rand(40, H - 200); } }
      P.update(dt);
      cx.save(); api.applyShake(cx, dt);
      const g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#6EC6FF'); g.addColorStop(1, '#C9ECFF'); cx.fillStyle = g; cx.fillRect(-10, -10, W + 20, H + 20);
      cx.fillStyle = 'rgba(255,255,255,.8)';
      for (const c of clouds) { cx.beginPath(); cx.arc(c.x, c.y, 26 * c.s, 0, 7); cx.arc(c.x + 26 * c.s, c.y - 10 * c.s, 30 * c.s, 0, 7); cx.arc(c.x + 56 * c.s, c.y, 24 * c.s, 0, 7); cx.fill(); }
      for (const p of pipes) {
        const spike = (y0, y1, down) => {
          cx.fillStyle = '#7B5CFF'; DC.rr(cx, p.x - 30, y0, 60, y1 - y0, 10); cx.fill();
          cx.fillStyle = '#9C84FF'; cx.fillRect(p.x - 22, y0, 8, y1 - y0);
          cx.fillStyle = '#FF5D73'; const ey = down ? y1 : y0;
          for (let i = 0; i < 4; i++) { cx.beginPath(); cx.moveTo(p.x - 30 + i * 15, ey); cx.lineTo(p.x - 22.5 + i * 15, ey + (down ? 14 : -14)); cx.lineTo(p.x - 15 + i * 15, ey); cx.fill(); }
        };
        spike(-20, p.gy - 14, true); spike(p.gy + p.gap + 14, H - 50, false);
      }
      cx.fillStyle = '#5EE07A'; cx.fillRect(0, H - 50, W, 50); cx.fillStyle = '#3FB45E'; cx.fillRect(0, H - 50, W, 8);
      if (!dead) {
        const sq = b.sq * 0.25, tilt = DC.clamp(b.vy / 900, -0.4, 0.5);
        cx.save(); cx.translate(b.x, b.y); cx.rotate(tilt); cx.scale(1 - sq * 0.5, 1 + sq);
        DC.bubble(cx, 0, 0, b.r, '160,220,255');
        cx.fillStyle = '#20324A'; cx.beginPath(); cx.arc(5, -3, 2.6, 0, 7); cx.arc(12, -3, 2.6, 0, 7); cx.fill();
        cx.restore();
      }
      P.draw(cx);
      cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.font = '700 60px Fredoka, system-ui'; cx.lineWidth = 6; cx.strokeStyle = 'rgba(20,40,80,.35)';
      cx.strokeText(score, W / 2, 90); cx.fillStyle = '#fff'; cx.fillText(score, W / 2, 90);
      if (!started) { cx.font = '700 22px Fredoka, system-ui'; cx.fillStyle = '#20324A'; cx.fillText('Tap to float', W / 2, H / 2 + 70); }
      cx.restore();
    });
  }
});
