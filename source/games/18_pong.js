/* ===== 18 Squish Pong ===== */
DC.register({
  id: 'pong', name: 'Squish Pong', emoji: '🏓', color: '#FF6FA3', tag: 'First to 7 vs the bot',
  how: 'Move your paddle (bottom) with your mouse, finger or ← →. First to 7 wins. Score = your points minus the bot\'s, plus a win bonus.',
  create(api) {
    const W = 480, H = 720, { cx, cv, pt } = api.canvas(W, H, { bg: '#1B1433' }), P = api.P, S = DC.sfx;
    const me = { x: W / 2, y: H - 60, w: 100, sq: 0, tx: W / 2 }, bot = { x: W / 2, y: 60, w: 100, sq: 0 };
    let ball, mine = 0, theirs = 0, serveT = 1.2, over = false, keys = { l: 0, r: 0 }, rally = 0, trail = [];
    function serve(toMe) { ball = { x: W / 2, y: H / 2, vx: DC.rand(-160, 160), vy: (toMe ? 1 : -1) * 340, r: 12, sq: 0, rot: 0 }; rally = 0; serveT = 0.9; trail = []; }
    serve(Math.random() < 0.5);
    api.score('0–0');
    api.on(cv, 'pointermove', e => { me.tx = pt(e).x; });
    api.on(cv, 'pointerdown', e => { me.tx = pt(e).x; });
    api.on(window, 'keydown', e => { if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.l = 1; if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.r = 1; });
    api.on(window, 'keyup', e => { if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.l = 0; if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.r = 0; });
    function bounce(p, dir) {
      const off = DC.clamp((ball.x - p.x) / (p.w / 2), -1, 1), sp = Math.min(900, Math.hypot(ball.vx, ball.vy) * 1.05 + 8);
      const a = off * 1.0; ball.vx = Math.sin(a) * sp; ball.vy = dir * Math.cos(a) * sp; ball.sq = 1; p.sq = 1; rally++;
      S.squish(1 + Math.min(rally, 20) * 0.03); S.click(0.8 + Math.abs(off) * 0.4);
      P.burst(ball.x, p.y, ['#fff', dir < 0 ? '#FF6FA3' : '#5CC8FF'], 8, 160);
      api.shake(Math.min(5, 1 + rally * 0.2));
    }
    function point(mineScored) {
      if (mineScored) { mine++; S.coin(1.1); P.burst(ball.x, 20, DC.PALETTE, 30, 300); P.text(W / 2, H / 2, 'POINT!', '#5EE07A', 40); }
      else { theirs++; S.buzz(); P.burst(ball.x, H - 20, '#FF5D73', 24, 260); }
      api.score(`${mine}–${theirs}`); api.shake(8);
      if (mine >= 7 || theirs >= 7) {
        over = true; const won = mine > theirs; won ? S.win() : S.lose();
        const sc = (mine - theirs) * 10 + (won ? 50 : 0);
        api.after(900, () => api.end(Math.max(0, sc), { title: won ? 'You win! 🏆' : 'Bot wins 🤖', msg: `${mine} – ${theirs}` }));
      } else serve(!mineScored);
    }
    api.loop((dt, now) => {
      if (!over) {
        if (keys.l || keys.r) me.tx = me.x + (keys.r - keys.l) * 40;
        me.x += (DC.clamp(me.tx, me.w / 2, W - me.w / 2) - me.x) * Math.min(1, dt * 20);
        // bot: tracks with lag and a speed cap, gets a bit better as you score
        const skill = 0.55 + mine * 0.05, aim = ball.vy < 0 ? ball.x + ball.vx * 0.05 : W / 2;
        bot.x += DC.clamp(aim - bot.x, -1, 1) * Math.min(Math.abs(aim - bot.x), (260 + skill * 260) * dt);
        bot.x = DC.clamp(bot.x, bot.w / 2, W - bot.w / 2);
        if (serveT > 0) serveT -= dt;
        else {
          ball.x += ball.vx * dt; ball.y += ball.vy * dt; ball.rot += ball.vx * dt * 0.02;
          if (ball.x < ball.r || ball.x > W - ball.r) { ball.vx *= -1; ball.x = DC.clamp(ball.x, ball.r, W - ball.r); ball.sq = 0.6; S.tick(0.9); }
          if (ball.vy > 0 && ball.y + ball.r > me.y - 9 && ball.y < me.y + 9 && Math.abs(ball.x - me.x) < me.w / 2 + ball.r) { ball.y = me.y - 9 - ball.r; bounce(me, -1); }
          if (ball.vy < 0 && ball.y - ball.r < bot.y + 9 && ball.y > bot.y - 9 && Math.abs(ball.x - bot.x) < bot.w / 2 + ball.r) { ball.y = bot.y + 9 + ball.r; bounce(bot, 1); }
          if (ball.y > H + 20) point(false); else if (ball.y < -20) point(true);
          trail.push({ x: ball.x, y: ball.y }); if (trail.length > 10) trail.shift();
        }
      }
      me.sq = Math.max(0, me.sq - dt * 5); bot.sq = Math.max(0, bot.sq - dt * 5); if (ball) ball.sq = Math.max(0, ball.sq - dt * 6);
      P.update(dt);
      cx.save(); api.applyShake(cx, dt);
      cx.fillStyle = '#1B1433'; cx.fillRect(-10, -10, W + 20, H + 20);
      cx.strokeStyle = 'rgba(255,255,255,.08)'; cx.lineWidth = 4; cx.setLineDash([14, 14]); cx.beginPath(); cx.moveTo(0, H / 2); cx.lineTo(W, H / 2); cx.stroke(); cx.setLineDash([]);
      cx.fillStyle = 'rgba(255,255,255,.12)'; cx.font = '700 120px Fredoka, system-ui'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.fillText(theirs, W / 2, H / 2 - 110); cx.fillText(mine, W / 2, H / 2 + 110);
      const paddle = (p, c, dk) => { const s = Math.sin(now * 40) * p.sq * 0.2; cx.save(); cx.translate(p.x, p.y); cx.scale(1 + s, 1 - s); cx.fillStyle = dk; DC.rr(cx, -p.w / 2, -6, p.w, 18, 9); cx.fill(); cx.fillStyle = c; DC.rr(cx, -p.w / 2, -10, p.w, 18, 9); cx.fill(); cx.fillStyle = 'rgba(255,255,255,.4)'; DC.rr(cx, -p.w / 2 + 10, -7, p.w * .4, 4, 2); cx.fill(); cx.restore(); };
      paddle(bot, '#5CC8FF', '#2B6CB0'); paddle(me, '#FF6FA3', '#B23A6A');
      cx.font = '22px system-ui'; cx.fillText('🤖', bot.x, bot.y - 30);
      trail.forEach((t, i) => { cx.globalAlpha = i / trail.length * 0.3; cx.fillStyle = '#FFD34D'; cx.beginPath(); cx.arc(t.x, t.y, ball.r * i / trail.length, 0, 7); cx.fill(); }); cx.globalAlpha = 1;
      if (ball && !over) { const s = ball.sq * 0.3; cx.save(); cx.translate(ball.x, ball.y); cx.scale(1 + s, 1 - s); cx.fillStyle = '#FFD34D'; cx.beginPath(); cx.arc(0, 0, ball.r, 0, 7); cx.fill(); cx.fillStyle = 'rgba(255,255,255,.6)'; cx.beginPath(); cx.arc(-4, -4, 4, 0, 7); cx.fill(); cx.restore();
        if (serveT > 0) { cx.fillStyle = '#fff'; cx.font = '600 18px Fredoka, system-ui'; cx.fillText('Ready…', W / 2, H / 2 - 30); } }
      P.draw(cx);
      cx.restore();
    });
  }
});
