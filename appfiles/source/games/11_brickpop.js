/* ===== 11 Brick Pop ===== */
DC.register({
  id: 'brickpop', name: 'Brick Pop', emoji: '🧱', color: '#FF8A4C', tag: 'Breakout, but poppy',
  how: 'Move with your mouse/finger or ← →. Bounce the ball to pop every jelly brick. Catch ⭐ for multi-ball. 3 lives.',
  create(api) {
    const W = 520, H = 720, { cx, cv, pt } = api.canvas(W, H, { bg: '#1B1433' }), P = api.P, S = DC.sfx;
    const COLS = 8, BW = 56, BH = 24, GAP = 6, X0 = (W - (COLS * BW + (COLS - 1) * GAP)) / 2;
    let bricks = [], balls = [], pad = { x: W / 2, w: 96, y: H - 60, squish: 0 }, lives = 3, score = 0, level = 1, drops = [], launched = false, over = false, keys = { l: 0, r: 0 };
    const HUES = [340, 18, 45, 140, 195, 265];
    function build() {
      bricks = []; const rows = Math.min(8, 4 + level);
      for (let r = 0; r < rows; r++) for (let c = 0; c < COLS; c++) {
        if (level > 1 && Math.random() < 0.12) continue;
        const hp = level > 2 && r < 2 ? 2 : 1;
        bricks.push({ x: X0 + c * (BW + GAP), y: 90 + r * (BH + GAP), hp, max: hp, hue: HUES[r % HUES.length], row: r, wob: 0 });
      }
    }
    function resetBall() { balls = [{ x: pad.x, y: pad.y - 14, vx: 0, vy: 0, r: 9, trail: [] }]; launched = false; }
    build(); resetBall();
    function launch() { if (launched || over) return; launched = true; const sp = 380 + level * 25; balls[0].vx = DC.rand(-0.5, 0.5) * sp; balls[0].vy = -sp; S.boing(1.2); }
    api.on(cv, 'pointermove', e => { pad.x = DC.clamp(pt(e).x, pad.w / 2, W - pad.w / 2); });
    api.on(cv, 'pointerdown', e => { pad.x = DC.clamp(pt(e).x, pad.w / 2, W - pad.w / 2); launch(); });
    api.on(window, 'keydown', e => { if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.l = 1; if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.r = 1; if (e.code === 'Space') { e.preventDefault(); launch(); } });
    api.on(window, 'keyup', e => { if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.l = 0; if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.r = 0; });
    function hitBrick(b, ball) {
      b.hp--; b.wob = 1;
      if (b.hp <= 0) {
        score += 10 * level; api.score(score);
        S.pop(0.8 + (7 - b.row) * 0.08); P.burst(b.x + BW / 2, b.y + BH / 2, [`hsl(${b.hue},85%,62%)`, '#fff'], 14, 220, { kind: 'blob' });
        api.shake(2);
        if (Math.random() < 0.08) drops.push({ x: b.x + BW / 2, y: b.y, vy: 160 });
      } else { S.click(1.1); score += 2; api.score(score); }
    }
    function step(dt) {
      pad.x = DC.clamp(pad.x + (keys.r - keys.l) * 520 * dt, pad.w / 2, W - pad.w / 2);
      pad.squish = Math.max(0, pad.squish - dt * 5);
      for (const b of bricks) b.wob = Math.max(0, b.wob - dt * 4);
      if (!launched) { balls[0].x = pad.x; balls[0].y = pad.y - 14; return; }
      for (const ball of balls) {
        const steps = 3;
        for (let s = 0; s < steps; s++) {
          ball.x += ball.vx * dt / steps; ball.y += ball.vy * dt / steps;
          if (ball.x < ball.r) { ball.x = ball.r; ball.vx = Math.abs(ball.vx); S.tick(0.8); }
          if (ball.x > W - ball.r) { ball.x = W - ball.r; ball.vx = -Math.abs(ball.vx); S.tick(0.8); }
          if (ball.y < ball.r) { ball.y = ball.r; ball.vy = Math.abs(ball.vy); S.tick(0.8); }
          if (ball.vy > 0 && ball.y + ball.r > pad.y - 8 && ball.y < pad.y + 10 && Math.abs(ball.x - pad.x) < pad.w / 2 + ball.r) {
            const off = (ball.x - pad.x) / (pad.w / 2), sp = Math.hypot(ball.vx, ball.vy) * 1.01;
            const ang = off * 1.05; ball.vx = Math.sin(ang) * sp; ball.vy = -Math.abs(Math.cos(ang) * sp); ball.y = pad.y - 8 - ball.r;
            pad.squish = 1; S.squish(1.2 + off * 0.1); P.burst(ball.x, pad.y - 8, '#fff', 5, 100, { size: 3 });
          }
          for (const b of bricks) {
            if (b.hp <= 0) continue;
            const nx = DC.clamp(ball.x, b.x, b.x + BW), ny = DC.clamp(ball.y, b.y, b.y + BH), dx = ball.x - nx, dy = ball.y - ny;
            if (dx * dx + dy * dy < ball.r * ball.r) {
              if (Math.abs(dx) > Math.abs(dy)) ball.vx = Math.sign(dx || -ball.vx) * Math.abs(ball.vx); else ball.vy = Math.sign(dy || -ball.vy) * Math.abs(ball.vy);
              hitBrick(b, ball); break;
            }
          }
        }
        ball.trail.push({ x: ball.x, y: ball.y }); if (ball.trail.length > 8) ball.trail.shift();
      }
      balls = balls.filter(b => b.y < H + 30);
      bricks = bricks.filter(b => b.hp > 0);
      for (const d of drops) { d.y += d.vy * dt; if (d.y > pad.y - 12 && d.y < pad.y + 12 && Math.abs(d.x - pad.x) < pad.w / 2 + 10) { d.got = true; S.coin(1.2); const src = balls[0]; if (src) for (let i = 0; i < 2; i++) balls.push({ x: src.x, y: src.y, vx: DC.rand(-300, 300), vy: -Math.abs(src.vy || 400), r: 9, trail: [] }); } }
      drops = drops.filter(d => !d.got && d.y < H + 20);
      if (!balls.length) {
        lives--; S.buzz(); api.shake(8);
        if (lives <= 0) { over = true; S.lose(); api.after(600, () => api.end(score, { msg: `Reached level ${level}` })); balls = [{ x: -99, y: -99, vx: 0, vy: 0, r: 0, trail: [] }]; launched = true; return; }
        resetBall();
      }
      if (!bricks.length) { level++; S.win(); P.text(W / 2, H / 2, `Level ${level}`, '#FFD34D', 40); build(); resetBall(); }
    }
    api.loop((dt, now) => {
      if (!over) step(dt);
      P.update(dt);
      cx.save(); api.applyShake(cx, dt);
      cx.fillStyle = '#1B1433'; cx.fillRect(-10, -10, W + 20, H + 20);
      for (const b of bricks) {
        const w = Math.sin(now * 30) * b.wob * 0.1;
        DC.jelly(cx, b.x, b.y, BW, BH, `hsl(${b.hue},80%,${b.hp < b.max ? 45 : 62}%)`, w, 7);
        if (b.max > 1 && b.hp === b.max) { cx.strokeStyle = 'rgba(255,255,255,.6)'; cx.lineWidth = 2; DC.rr(cx, b.x + 3, b.y + 3, BW - 6, BH - 8, 5); cx.stroke(); }
      }
      for (const d of drops) { cx.font = '24px system-ui'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('⭐', d.x, d.y); }
      const sq = pad.squish * Math.sin(now * 40) * 0.15;
      cx.save(); cx.translate(pad.x, pad.y); cx.scale(1 + sq, 1 - sq);
      cx.fillStyle = '#B23A6A'; DC.rr(cx, -pad.w / 2, -6, pad.w, 18, 9); cx.fill();
      cx.fillStyle = '#FF6FA3'; DC.rr(cx, -pad.w / 2, -9, pad.w, 16, 8); cx.fill();
      cx.fillStyle = 'rgba(255,255,255,.4)'; DC.rr(cx, -pad.w / 2 + 10, -6, pad.w * 0.4, 4, 2); cx.fill(); cx.restore();
      for (const ball of balls) {
        ball.trail.forEach((t, i) => { cx.globalAlpha = i / ball.trail.length * 0.3; cx.fillStyle = '#BDE8FF'; cx.beginPath(); cx.arc(t.x, t.y, ball.r * i / ball.trail.length, 0, 7); cx.fill(); });
        cx.globalAlpha = 1; if (ball.r) DC.bubble(cx, ball.x, ball.y, ball.r);
      }
      cx.fillStyle = '#fff'; cx.font = '600 18px Fredoka, system-ui'; cx.textAlign = 'left'; cx.textBaseline = 'middle';
      cx.fillText('❤️'.repeat(Math.max(0, lives)), 16, 40); cx.textAlign = 'right'; cx.fillText(`Level ${level}`, W - 16, 40);
      if (!launched && !over) { cx.textAlign = 'center'; cx.fillStyle = '#A99CD6'; cx.fillText('Tap or Space to launch', W / 2, H - 130); }
      P.draw(cx);
      cx.restore();
    });
  }
});
