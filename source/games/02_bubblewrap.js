/* ===== 02 Bubble Wrap Rush ===== */
DC.register({
  id: 'bubblewrap', name: 'Bubble Wrap Rush', emoji: '🫧', color: '#5CC8FF', tag: 'Pop it all in 30s',
  how: 'Tap or drag across the bubbles to pop them. Keep a streak going for bonus points. Gold bubbles give +2 seconds.',
  create(api) {
    const W = 480, H = 680, { cx, cv, pt } = api.canvas(W, H, { bg: '#BFE3F7' }), P = api.P, S = DC.sfx;
    const COLS = 7, ROWS = 9, R = 27, GX = (W - COLS * 64) / 2 + 32, GY = 120;
    let cells = [], score = 0, time = 30, combo = 0, lastPop = 0, sheets = 0, started = false, down = false, slide = 0, over = false;
    function sheet() {
      cells = [];
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++)
        cells.push({ x: GX + x * 64 + (y % 2 ? 16 : -16) * 0, y: GY + y * 60, popped: false, gold: Math.random() < 0.06, t: 0, wob: 0 });
      slide = 1; sheets++;
    }
    sheet();
    function popAt(p, now) {
      for (const c of cells) {
        if (c.popped) continue;
        const dx = p.x - c.x, dy = p.y - c.y;
        if (dx * dx + dy * dy < (R + 4) ** 2) {
          c.popped = true; c.t = 0;
          if (!started) started = true;
          combo = now - lastPop < 0.45 ? combo + 1 : 0; lastPop = now;
          const pts = 1 + Math.floor(combo / 6) + (c.gold ? 4 : 0);
          score += pts; api.score(score);
          const pitch = 0.85 + Math.min(combo, 24) * 0.03;
          if (c.gold) { S.coin(1.2); time += 2; P.text(c.x, c.y - 30, '+2s', '#FFB800', 22); P.burst(c.x, c.y, ['#FFD34D', '#FFF3B0'], 22, 280); }
          else { (Math.random() < 0.5 ? S.pop : S.bigpop)(pitch); P.burst(c.x, c.y, ['#ffffff', '#D6F0FF'], 10, 200, { size: 3 }); }
          P.ring(c.x, c.y, c.gold ? '#FFD34D' : '#ffffff', R * 0.7, 120);
          if (combo > 0 && combo % 6 === 0) { P.text(c.x, c.y - 34, `x${1 + Math.floor(combo / 6)}`, '#FF6FA3', 24); S.ding(1 + combo * 0.01); }
          api.shake(c.gold ? 5 : 1.5);
          if (cells.every(k => k.popped)) { S.win(); time += 3; P.text(W / 2, 80, 'SHEET CLEARED +3s', '#2B6CB0', 26); api.after(350, sheet); }
          return;
        }
      }
    }
    const move = e => { if (!down || over) return; const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e]; for (const ev of evs) popAt(pt(ev), performance.now() / 1000); };
    api.on(cv, 'pointerdown', e => { if (over) return; down = true; cv.setPointerCapture?.(e.pointerId); popAt(pt(e), performance.now() / 1000); });
    api.on(cv, 'pointermove', move);
    api.on(window, 'pointerup', () => { down = false; });
    api.loop((dt, now) => {
      if (started && !over) { time -= dt; if (time <= 0) { time = 0; over = true; S.lose(); api.end(score, { msg: `${sheets - 1} sheets cleared` }); } }
      slide = Math.max(0, slide - dt * 3.5);
      P.update(dt);
      cx.save(); api.applyShake(cx, dt);
      cx.fillStyle = '#BFE3F7'; cx.fillRect(-10, -10, W + 20, H + 20);
      // plastic sheet
      const off = slide * slide * -H;
      cx.save(); cx.translate(0, off);
      cx.fillStyle = 'rgba(255,255,255,.35)'; DC.rr(cx, 14, GY - 46, W - 28, ROWS * 60 + 34, 22); cx.fill();
      cx.strokeStyle = 'rgba(255,255,255,.7)'; cx.lineWidth = 2; cx.stroke();
      for (const c of cells) {
        c.t += dt;
        if (c.popped) {
          const k = Math.min(1, c.t * 6);
          cx.fillStyle = 'rgba(160,200,225,.5)'; cx.beginPath(); cx.ellipse(c.x, c.y + 4 * k, R * (1 + k * .12), R * (1 - k * .55), 0, 0, 7); cx.fill();
          cx.strokeStyle = 'rgba(255,255,255,.65)'; cx.lineWidth = 1.5; cx.beginPath();
          for (let i = 0; i < 5; i++) { const a = i * 1.3 + c.x; cx.moveTo(c.x + Math.cos(a) * 6, c.y + 2 + Math.sin(a) * 3); cx.lineTo(c.x + Math.cos(a) * R * .8, c.y + 2 + Math.sin(a) * R * .35); }
          cx.stroke();
        } else {
          const breathe = 1 + Math.sin(now * 2 + c.x * .05 + c.y * .03) * 0.015;
          cx.fillStyle = 'rgba(70,120,160,.18)'; cx.beginPath(); cx.ellipse(c.x + 3, c.y + 6, R, R * .9, 0, 0, 7); cx.fill();
          DC.bubble(cx, c.x, c.y, R * breathe, c.gold ? '255,205,60' : '185,228,255');
          if (c.gold) { cx.fillStyle = 'rgba(255,200,40,.35)'; cx.beginPath(); cx.arc(c.x, c.y, R * breathe, 0, 7); cx.fill(); }
        }
      }
      cx.restore();
      // timer bar
      const tk = DC.clamp(time / 30, 0, 1);
      cx.fillStyle = 'rgba(30,60,90,.15)'; DC.rr(cx, 30, 30, W - 60, 22, 11); cx.fill();
      cx.fillStyle = time < 6 ? '#FF5D73' : '#2B8FD6'; DC.rr(cx, 30, 30, Math.max(22, (W - 60) * tk), 22, 11); cx.fill();
      cx.fillStyle = '#fff'; cx.font = '700 15px Fredoka, system-ui'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(started ? time.toFixed(1) + 's' : 'Tap to start', W / 2, 41);
      if (combo > 2 && now - lastPop < 0.45) { cx.fillStyle = '#FF6FA3'; cx.font = '700 22px Fredoka, system-ui'; cx.fillText(`streak ${combo + 1}`, W / 2, 80); }
      P.draw(cx);
      cx.restore();
    });
  }
});
