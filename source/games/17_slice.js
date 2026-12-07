/* ===== 17 Jelly Slice ===== */
DC.register({
  id: 'slice', name: 'Jelly Slice', emoji: '🔪', color: '#5EE07A', tag: 'Swipe to slice',
  how: 'Swipe across the flying jellies to slice them. Slice several in one swipe for a combo. Never slice a 💣. Drop 3 and you lose.',
  create(api) {
    const W = 600, H = 720, { cx, cv, pt } = api.canvas(W, H, { bg: '#2A1F55' }), P = api.P, S = DC.sfx;
    const KINDS = [['#FF5D73', 330], ['#FFB020', 35], ['#5EE07A', 140], ['#5CC8FF', 200], ['#B98CFF', 270]];
    let things = [], halves = [], trail = [], score = 0, lives = 3, t = 0, waveT = 1, over = false, swiping = false, swipeHits = 0, swipeT = 0;
    function throwOne(bomb) {
      const x = DC.rand(80, W - 80), k = DC.pick(KINDS);
      things.push({ x, y: H + 40, vx: (W / 2 - x) * DC.rand(0.25, 0.6) + DC.rand(-50, 50), vy: -DC.rand(1060, 1300), r: bomb ? 30 : DC.rand(32, 40), rot: 0, vr: DC.rand(-3, 3), bomb, c: k[0], h: k[1], wob: 0 });
      S.whoosh(0.7);
    }
    function wave() {
      const n = Math.min(6, 1 + Math.floor(t / 12) + DC.randi(0, 2));
      for (let i = 0; i < n; i++) api.after(i * DC.rand(80, 260), () => !over && throwOne(t > 5 && Math.random() < 0.14));
    }
    function segHit(a, b, c, r) { const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy || 1; const k = DC.clamp(((c.x - a.x) * dx + (c.y - a.y) * dy) / l, 0, 1); return Math.hypot(a.x + dx * k - c.x, a.y + dy * k - c.y) < r; }
    function cut(o, a, b) {
      o.cut = true;
      if (o.bomb) {
        over = true; S.bigpop(0.4); S.buzz(); api.shake(18); P.burst(o.x, o.y, ['#FF5D73', '#FFD34D', '#333'], 60, 480); P.ring(o.x, o.y, '#FFD34D', 20, 500, 0.6);
        api.after(900, () => api.end(score, { title: 'Bomb! 💥' })); return;
      }
      swipeHits++;
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      for (const s of [-1, 1]) halves.push({ x: o.x, y: o.y, vx: o.vx * 0.4 + Math.cos(ang + Math.PI / 2) * 160 * s, vy: o.vy * 0.3 + Math.sin(ang + Math.PI / 2) * 160 * s - 100, r: o.r, rot: ang, vr: s * 4, side: s, c: o.c });
      S.slice(1 + swipeHits * 0.08); S.squish(1.1 + Math.random() * 0.3);
      P.burst(o.x, o.y, [o.c, DC.shade(o.c, .4)], 18, 300, { kind: 'blob' });
      score += 1 * swipeHits; api.score(score); api.shake(2);
    }
    api.on(cv, 'pointerdown', e => { swiping = true; swipeHits = 0; trail = [{ ...pt(e), t: 0 }]; cv.setPointerCapture?.(e.pointerId); });
    api.on(cv, 'pointermove', e => {
      if (!swiping || over) return;
      const p = pt(e), last = trail[trail.length - 1]; if (Math.hypot(p.x - last.x, p.y - last.y) < 3) return;
      trail.push({ ...p, t: 0 }); if (trail.length > 14) trail.shift();
      if (Math.hypot(p.x - last.x, p.y - last.y) > 8) for (const o of things) if (!o.cut && segHit(last, p, o, o.r)) cut(o, last, p);
    });
    const endSwipe = () => {
      if (swipeHits >= 3) { const bonus = swipeHits * 5; score += bonus; api.score(score); S.ding(1 + swipeHits * 0.05); P.text(W / 2, 140, `${swipeHits} COMBO +${bonus}`, '#FFD34D', 30); }
      swiping = false; swipeHits = 0;
    };
    api.on(window, 'pointerup', endSwipe);
    api.loop((dt, now) => {
      if (!over) { t += dt; waveT -= dt; if (waveT <= 0 && !things.some(o => !o.cut && o.vy < 0)) { wave(); waveT = Math.max(0.9, 2 - t * 0.02); } }
      for (const o of things) { o.vy += 1300 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.rot += o.vr * dt;
        if (!o.cut && o.vy > 0 && o.y > H + 60) { o.cut = true; if (!o.bomb && !over) { lives--; S.buzz(); api.shake(6); P.burst(o.x, H - 10, '#FF5D73', 14, 200); if (lives <= 0) { over = true; S.lose(); api.after(600, () => api.end(score)); } } } }
      things = things.filter(o => !o.cut);
      for (const h of halves) { h.vy += 1300 * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.rot += h.vr * dt; }
      halves = halves.filter(h => h.y < H + 80);
      trail.forEach(p => p.t += dt); trail = trail.filter(p => p.t < 0.15);
      P.update(dt);
      cx.save(); api.applyShake(cx, dt);
      const g = cx.createRadialGradient(W / 2, H / 2, 50, W / 2, H / 2, H); g.addColorStop(0, '#3A2D6E'); g.addColorStop(1, '#1B1433'); cx.fillStyle = g; cx.fillRect(-10, -10, W + 20, H + 20);
      for (const o of things) {
        cx.save(); cx.translate(o.x, o.y); cx.rotate(o.rot);
        if (o.bomb) {
          cx.fillStyle = '#222'; cx.beginPath(); cx.arc(0, 0, o.r, 0, 7); cx.fill(); cx.fillStyle = '#444'; cx.beginPath(); cx.arc(-9, -9, 9, 0, 7); cx.fill();
          cx.strokeStyle = '#C9A26B'; cx.lineWidth = 4; cx.beginPath(); cx.moveTo(0, -o.r); cx.quadraticCurveTo(12, -o.r - 14, 6, -o.r - 22); cx.stroke();
          cx.fillStyle = Math.sin(now * 30) > 0 ? '#FFD34D' : '#FF5D73'; cx.beginPath(); cx.arc(6, -o.r - 24, 6, 0, 7); cx.fill();
          cx.fillStyle = '#FF5D73'; cx.font = '700 20px Fredoka'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('✕', 0, 2);
        } else {
          DC.jelly(cx, -o.r, -o.r, o.r * 2, o.r * 2, o.c, Math.sin(now * 12 + o.x) * 0.05, o.r * 0.45);
          cx.fillStyle = 'rgba(0,0,0,.35)'; cx.beginPath(); cx.arc(-o.r * .3, -o.r * .2, 3.5, 0, 7); cx.arc(o.r * .3, -o.r * .2, 3.5, 0, 7); cx.fill();
        }
        cx.restore();
      }
      for (const h of halves) {
        cx.save(); cx.translate(h.x, h.y); cx.rotate(h.rot);
        cx.beginPath(); cx.rect(-h.r - 2, h.side < 0 ? -h.r - 2 : 0, h.r * 2 + 4, h.r + 2); cx.clip();
        DC.jelly(cx, -h.r, -h.r, h.r * 2, h.r * 2, h.c, 0, h.r * 0.45);
        cx.fillStyle = DC.shade(h.c, .35); cx.fillRect(-h.r, -2, h.r * 2, 4);
        cx.restore();
      }
      if (trail.length > 1) {
        cx.lineCap = 'round'; cx.lineJoin = 'round';
        for (let i = 1; i < trail.length; i++) { const k = i / trail.length; cx.strokeStyle = `rgba(255,255,255,${k})`; cx.lineWidth = 2 + k * 9; cx.beginPath(); cx.moveTo(trail[i - 1].x, trail[i - 1].y); cx.lineTo(trail[i].x, trail[i].y); cx.stroke(); }
      }
      P.draw(cx);
      cx.fillStyle = '#fff'; cx.font = '600 20px Fredoka, system-ui'; cx.textAlign = 'left'; cx.textBaseline = 'middle';
      cx.fillText('❤️'.repeat(Math.max(0, lives)) + '🖤'.repeat(3 - Math.max(0, lives)), 14, 32);
      if (t < 3) { cx.textAlign = 'center'; cx.fillStyle = '#D9CFFF'; cx.fillText('Swipe to slice!', W / 2, H / 2); }
      cx.restore();
    });
  }
});
