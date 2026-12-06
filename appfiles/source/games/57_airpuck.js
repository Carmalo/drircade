/* ===== 57 Air Puck (inspired by air hockey tables) ===== */
DC.register({
  id: 'airpuck', cat: 'arcade', isNew: true, name: 'Air Puck', emoji: '🏒', color: '#5CE1FF', tag: 'Air hockey vs a sneaky bot',
  how: 'Drag your mallet (bottom half) with your finger or mouse. Smack the puck into the bot\'s goal. First to 7. The bot gets smarter every game you win.',
  create(api) {
    const W = 480, H = 760, { cx, cv, pt } = api.canvas(W, H, { bg: '#E8F7FF' }), P = api.P, S = DC.sfx;
    const GW = 150, PR = 20, MR = 34;
    const lvl = DC.store.get('airpuck_lvl', 1);
    let me = { x: W / 2, y: H - 120, px: W / 2, py: H - 120, vx: 0, vy: 0 }, bot = { x: W / 2, y: 120, vx: 0, vy: 0 }, puck, sMe = 0, sBot = 0, state = 'serve', stT = 0, t = 0, target = { x: W / 2, y: H - 120 }, trail = [];
    function serve(toMe) { puck = { x: W / 2, y: H / 2 + (toMe ? 60 : -60), vx: 0, vy: 0 }; state = 'serve'; stT = 0; }
    serve(true);
    api.on(cv, 'pointermove', e => { const p = pt(e); target = p; });
    api.on(cv, 'pointerdown', e => { e.preventDefault(); target = pt(e); });
    function hit(m, mvx, mvy) {
      const dx = puck.x - m.x, dy = puck.y - m.y, d = Math.hypot(dx, dy);
      if (d < PR + MR && d > 0) {
        const nx = dx / d, ny = dy / d; puck.x = m.x + nx * (PR + MR); puck.y = m.y + ny * (PR + MR);
        const rv = (puck.vx - mvx) * nx + (puck.vy - mvy) * ny;
        if (rv < 0) { puck.vx -= 2 * rv * nx; puck.vy -= 2 * rv * ny; puck.vx += mvx * .35; puck.vy += mvy * .35; S.click(.9 + Math.random() * .2); P.burst(puck.x - nx * PR, puck.y - ny * PR, '#fff', 6, 120, { up: 0, size: 3, life: .25 }); }
        const sp = Math.hypot(puck.vx, puck.vy), mx = 1500; if (sp > mx) { puck.vx *= mx / sp; puck.vy *= mx / sp; }
      }
    }
    api.loop((dt, now) => {
      t += dt; stT += dt;
      // my mallet
      const tx = DC.clamp(target.x, MR, W - MR), ty = DC.clamp(target.y, H / 2 + MR, H - MR);
      me.px = me.x; me.py = me.y; me.x += (tx - me.x) * Math.min(1, dt * 22); me.y += (ty - me.y) * Math.min(1, dt * 22); me.vx = (me.x - me.px) / dt; me.vy = (me.y - me.py) / dt;
      // bot
      const spd = 380 + lvl * 70, react = puck.y < H / 2 + 40;
      let bx = W / 2, byy = 110;
      if (react) { bx = puck.x + (puck.x - W / 2) * .1; byy = Math.max(60, Math.min(H / 2 - MR, puck.y - (puck.vy > 0 ? 0 : 30))); if (puck.vy > 200 && puck.y > bot.y) byy = puck.y - 10; }
      else { bx = W / 2 + (puck.x - W / 2) * .4; byy = 90; }
      const dx = bx - bot.x, dy = byy - bot.y, dl = Math.hypot(dx, dy), mv = Math.min(dl, spd * dt); const ox = bot.x, oy = bot.y;
      if (dl > 0) { bot.x += dx / dl * mv; bot.y += dy / dl * mv; } bot.x = DC.clamp(bot.x, MR, W - MR); bot.y = DC.clamp(bot.y, MR, H / 2 - MR); bot.vx = (bot.x - ox) / dt; bot.vy = (bot.y - oy) / dt;
      if (state === 'play' || (state === 'serve' && stT > .6)) {
        state = 'play';
        const steps = 4; for (let i = 0; i < steps; i++) {
          puck.x += puck.vx * dt / steps; puck.y += puck.vy * dt / steps;
          if (puck.x < PR) { puck.x = PR; puck.vx *= -.92; S.tick(1.3); } if (puck.x > W - PR) { puck.x = W - PR; puck.vx *= -.92; S.tick(1.3); }
          const inGoal = Math.abs(puck.x - W / 2) < GW / 2;
          if (puck.y < PR && !inGoal) { puck.y = PR; puck.vy *= -.92; S.tick(1.3); } if (puck.y > H - PR && !inGoal) { puck.y = H - PR; puck.vy *= -.92; S.tick(1.3); }
          hit(me, me.vx, me.vy); hit(bot, bot.vx, bot.vy);
        }
        puck.vx *= Math.pow(.6, dt); puck.vy *= Math.pow(.6, dt);
        if (puck.y < -PR) { sMe++; S.win(); api.shake(8); P.burst(W / 2, 10, ['#5CE1FF', '#FFD34D', '#fff'], 40, 300); api.score(sMe * 100 - sBot * 40 > 0 ? sMe * 100 - sBot * 40 : 0); serve(false); }
        if (puck.y > H + PR) { sBot++; S.buzz(); api.shake(8); serve(true); }
        if (sMe >= 7 || sBot >= 7) { state = 'over'; const won = sMe >= 7; if (won) DC.store.set('airpuck_lvl', lvl + 1); api.end(Math.max(0, sMe * 100 - sBot * 40 + (won ? 300 * lvl : 0)), { title: won ? 'You win! 🏆' : 'Bot wins 🤖', msg: `${sMe} – ${sBot} · bot level ${lvl}${won ? ' (it levels up now)' : ''}` }); }
      }
      trail.push({ x: puck.x, y: puck.y }); if (trail.length > 10) trail.shift();
      P.update(dt);
      cx.save(); api.applyShake(cx, dt);
      cx.fillStyle = '#E8F7FF'; cx.fillRect(-10, -10, W + 20, H + 20);
      cx.fillStyle = 'rgba(92,200,255,.12)'; for (let x = 20; x < W; x += 28) for (let y = 20; y < H; y += 28) { cx.beginPath(); cx.arc(x, y, 1.6, 0, 7); cx.fill(); }
      cx.strokeStyle = '#FF6FA3'; cx.lineWidth = 4; cx.beginPath(); cx.moveTo(0, H / 2); cx.lineTo(W, H / 2); cx.stroke(); cx.beginPath(); cx.arc(W / 2, H / 2, 70, 0, 7); cx.stroke();
      cx.strokeStyle = '#5CC8FF'; cx.beginPath(); cx.arc(W / 2, 0, 100, 0, Math.PI); cx.stroke(); cx.beginPath(); cx.arc(W / 2, H, 100, Math.PI, 0); cx.stroke();
      cx.fillStyle = '#1A1030'; cx.fillRect(W / 2 - GW / 2, 0, GW, 8); cx.fillRect(W / 2 - GW / 2, H - 8, GW, 8);
      cx.strokeStyle = '#3B2A70'; cx.lineWidth = 10; cx.strokeRect(5, 5, W - 10, H - 10);
      trail.forEach((p, i) => { cx.fillStyle = `rgba(26,16,48,${i / trail.length * .15})`; cx.beginPath(); cx.arc(p.x, p.y, PR * (i / trail.length), 0, 7); cx.fill(); });
      cx.fillStyle = '#1A1030'; cx.beginPath(); cx.arc(puck.x, puck.y + 3, PR, 0, 7); cx.fill(); cx.fillStyle = '#3B2A70'; cx.beginPath(); cx.arc(puck.x, puck.y, PR, 0, 7); cx.fill(); cx.strokeStyle = '#5CE1FF'; cx.lineWidth = 3; cx.beginPath(); cx.arc(puck.x, puck.y, PR - 6, 0, 7); cx.stroke();
      for (const [m, c] of [[bot, '#FF5D73'], [me, window.META ? META.skin().col : '#5CC8FF']]) { cx.fillStyle = 'rgba(0,0,0,.18)'; cx.beginPath(); cx.arc(m.x, m.y + 5, MR, 0, 7); cx.fill(); cx.fillStyle = DC.shade(c, -.25); cx.beginPath(); cx.arc(m.x, m.y, MR, 0, 7); cx.fill(); cx.fillStyle = c; cx.beginPath(); cx.arc(m.x, m.y - 3, MR - 6, 0, 7); cx.fill(); cx.fillStyle = DC.shade(c, .3); cx.beginPath(); cx.arc(m.x, m.y - 5, MR * .45, 0, 7); cx.fill(); }
      P.draw(cx);
      cx.font = '700 64px Fredoka, system-ui'; cx.textAlign = 'right'; cx.textBaseline = 'middle'; cx.fillStyle = 'rgba(255,93,115,.35)'; cx.fillText(sBot, W - 24, H / 2 - 50); cx.fillStyle = 'rgba(92,200,255,.45)'; cx.fillText(sMe, W - 24, H / 2 + 50);
      cx.textAlign = 'left'; cx.font = '700 15px Fredoka'; cx.fillStyle = '#FF5D73'; cx.fillText(`BOT LV ${lvl}`, 18, H / 2 - 18);
      cx.restore();
    });
  }
});
