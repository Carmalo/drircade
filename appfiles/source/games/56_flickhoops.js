/* ===== 56 Flick Hoops (inspired by flick basketball games) ===== */
DC.register({
  id: 'flickhoops', cat: 'arcade', isNew: true, name: 'Flick Hoops', emoji: '🏀', color: '#FF8A4C', tag: 'Flick the ball, sink it',
  how: 'Swipe up (or drag with the mouse) to throw. The harder you flick, the further it goes. Swishes score double, the hoop starts moving after 10. You have 60 seconds, every basket adds +2s.',
  create(api) {
    const W = 480, H = 720, { cx, cv, pt } = api.canvas(W, H, { bg: '#2A1B5C' }), P = api.P, S = DC.sfx;
    let ball, hoop = { x: W / 2, y: 230, dir: 1, sp: 0 }, score = 0, streak = 0, time = 60, state = 'ready', t = 0, drag = null, made = 0, rimHit = false, msgT = 0, msg = '';
    function reset() { ball = { x: W / 2, y: H - 110, vx: 0, vy: 0, z: 1, fly: false, r: 34, passed: false, scored: false, rot: 0 }; rimHit = false; }
    reset();
    api.on(cv, 'pointerdown', e => { e.preventDefault(); const p = pt(e); if (!ball.fly && Math.hypot(p.x - ball.x, p.y - ball.y) < 120) drag = { x: p.x, y: p.y, t: performance.now() }; });
    api.on(window, 'pointerup', e => {
      if (!drag || ball.fly) return; const p = pt(e), dt = Math.max(40, performance.now() - drag.t), dx = p.x - drag.x, dy = p.y - drag.y; drag = null;
      if (dy > -30) return; if (state === 'ready') state = 'play';
      const pow = DC.clamp(-dy / dt, .6, 3.2);
      ball.vx = dx / dt * 260; ball.vy = -pow * 420 - 380; ball.fly = true; S.whoosh(1.4);
    });
    function scoreIt(swish) { const pts = (swish ? 2 : 1) * (1 + Math.floor(streak / 3)); streak++; made++; score += pts; time += 2; api.score(score); S.coin(1 + Math.min(streak, 10) * .05); if (swish) { S.ding(1.5); msg = 'SWISH!'; } else msg = streak >= 3 ? `🔥 x${1 + Math.floor(streak / 3)}` : 'NICE'; msgT = 1; P.burst(hoop.x, hoop.y + 30, ['#FFD34D', '#FF8A4C', '#fff'], 24, 260); if (made === 10) { hoop.sp = 70; } }
    api.loop((dt, now) => {
      t += dt; msgT = Math.max(0, msgT - dt);
      if (state === 'play') { time -= dt; if (time <= 0 && !ball.fly) { state = 'over'; time = 0; S.lose(); api.after(500, () => api.end(score, { msg: `${made} baskets` })); } }
      if (hoop.sp) { hoop.x += hoop.dir * hoop.sp * dt * (1 + made * .02); if (hoop.x < 110 || hoop.x > W - 110) hoop.dir *= -1; }
      if (ball.fly) {
        ball.vy += 1300 * dt; ball.x += ball.vx * dt; ball.y += ball.vy * dt; ball.rot += ball.vx * dt * .02 + dt * 6;
        ball.z = Math.max(.55, ball.z - dt * .7); ball.r = 34 * ball.z;
        const rimL = hoop.x - 44, rimR = hoop.x + 44, ry = hoop.y + 34;
        if (ball.vy > 0 && ball.z < .75) {
          for (const rx of [rimL, rimR]) { const d = Math.hypot(ball.x - rx, ball.y - ry); if (d < ball.r + 4) { const nx = (ball.x - rx) / d, ny = (ball.y - ry) / d, v = ball.vx * nx + ball.vy * ny; if (v < 0) { ball.vx -= 1.7 * v * nx; ball.vy -= 1.7 * v * ny; rimHit = true; S.thud(1.6); } } }
          if (!ball.scored && ball.y > ry && ball.y < ry + 30 && ball.x > rimL + 6 && ball.x < rimR - 6) { ball.scored = true; scoreIt(!rimHit); }
        }
        if (ball.y > H + 60 || ball.x < -80 || ball.x > W + 80) { if (!ball.scored) { streak = 0; S.buzz(); msg = 'MISS'; msgT = .8; } reset(); }
      }
      P.update(dt);
      cx.save(); api.applyShake(cx, dt);
      const g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#2A1B5C'); g.addColorStop(1, '#4A2B7A'); cx.fillStyle = g; cx.fillRect(-10, -10, W + 20, H + 20);
      cx.fillStyle = '#C98A55'; cx.fillRect(0, H - 180, W, 180); cx.strokeStyle = 'rgba(255,255,255,.35)'; cx.lineWidth = 3; cx.beginPath(); cx.ellipse(W / 2, H - 40, 170, 50, 0, Math.PI, 0); cx.stroke();
      // backboard + hoop (back part)
      cx.fillStyle = 'rgba(255,255,255,.9)'; DC.rr(cx, hoop.x - 80, hoop.y - 60, 160, 100, 8); cx.fill(); cx.strokeStyle = '#FF5D73'; cx.lineWidth = 4; cx.strokeRect(hoop.x - 30, hoop.y - 20, 60, 44);
      const front = () => { cx.strokeStyle = '#FF6A2E'; cx.lineWidth = 6; cx.beginPath(); cx.ellipse(hoop.x, hoop.y + 34, 44, 9, 0, 0, Math.PI); cx.stroke(); cx.strokeStyle = 'rgba(255,255,255,.8)'; cx.lineWidth = 2; for (let i = 0; i <= 6; i++) { const x0 = hoop.x - 42 + i * 14; cx.beginPath(); cx.moveTo(x0, hoop.y + 36); cx.lineTo(hoop.x - 26 + i * 8.6 + Math.sin(t * 3 + i) * (ball.scored ? 4 : 1), hoop.y + 80); cx.stroke(); } };
      cx.strokeStyle = '#FF6A2E'; cx.lineWidth = 6; cx.beginPath(); cx.ellipse(hoop.x, hoop.y + 34, 44, 9, 0, Math.PI, Math.PI * 2); cx.stroke();
      const behind = ball.fly && ball.vy > 0 && ball.z < .75;
      const drawBall = () => { cx.fillStyle = 'rgba(0,0,0,.25)'; if (!ball.fly) { cx.beginPath(); cx.ellipse(ball.x, ball.y + ball.r, ball.r * .9, 8, 0, 0, 7); cx.fill(); } cx.save(); cx.translate(ball.x, ball.y); cx.rotate(ball.rot); cx.fillStyle = '#FF8A4C'; cx.beginPath(); cx.arc(0, 0, ball.r, 0, 7); cx.fill(); cx.strokeStyle = '#7A3A10'; cx.lineWidth = 2.5; cx.beginPath(); cx.arc(0, 0, ball.r, 0, 7); cx.moveTo(-ball.r, 0); cx.lineTo(ball.r, 0); cx.moveTo(0, -ball.r); cx.lineTo(0, ball.r); cx.stroke(); cx.beginPath(); cx.arc(-ball.r * 1.3, 0, ball.r * .9, -.8, .8); cx.stroke(); cx.beginPath(); cx.arc(ball.r * 1.3, 0, ball.r * .9, Math.PI - .8, Math.PI + .8); cx.stroke(); cx.restore(); };
      if (behind) { drawBall(); front(); } else { front(); drawBall(); }
      if (drag) { cx.strokeStyle = 'rgba(255,255,255,.3)'; cx.setLineDash([6, 8]); cx.lineWidth = 3; cx.beginPath(); cx.moveTo(ball.x, ball.y); cx.lineTo(ball.x, ball.y - 120); cx.stroke(); cx.setLineDash([]); }
      P.draw(cx);
      cx.fillStyle = '#fff'; cx.font = '700 40px Fredoka, system-ui'; cx.textAlign = 'left'; cx.textBaseline = 'middle'; cx.fillText(score, 20, 40);
      cx.textAlign = 'right'; cx.fillStyle = time < 10 ? '#FF5D73' : '#fff'; cx.fillText(`${Math.ceil(time)}s`, W - 20, 40);
      if (msgT) { cx.textAlign = 'center'; cx.font = '700 44px Fredoka, system-ui'; cx.globalAlpha = Math.min(1, msgT * 2); cx.fillStyle = msg === 'MISS' ? '#FF8A8A' : '#FFD34D'; cx.fillText(msg, W / 2, H / 2 - 30); cx.globalAlpha = 1; }
      if (state === 'ready') { cx.textAlign = 'center'; cx.font = '600 20px Fredoka'; cx.fillStyle = '#fff'; cx.fillText('Swipe up on the ball to shoot', W / 2, H - 200); }
      cx.restore();
    });
  }
});
