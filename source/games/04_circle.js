/* ===== 04 Perfect Circle ===== */
DC.register({
  id: 'circle', name: 'Perfect Circle', emoji: '⭕', color: '#B98CFF', tag: 'How round can you draw?', unit: '%',
  how: 'Draw one circle around the dot without lifting your finger. The rounder it is, the higher your score.',
  create(api) {
    const W = 600, H = 600, { cx, cv, pt } = api.canvas(W, H, { bg: '#1B1433' }), P = api.P, S = DC.sfx;
    const C = { x: W / 2, y: H / 2 };
    let pts = [], drawing = false, result = null, msg = 'Draw a circle around the dot', tickD = 0, angle = 0, lastA = null, best = DC.best('circle');
    const dist = p => Math.hypot(p.x - C.x, p.y - C.y);
    function meanR() { return pts.reduce((a, p) => a + dist(p), 0) / pts.length; }
    function devColor(p, r) { const e = Math.min(1, Math.abs(dist(p) - r) / (r * 0.12)); return `hsl(${120 - e * 120}, 90%, 60%)`; }
    function score() {
      if (pts.length < 20) return { fail: 'Too short. Draw a full circle.' };
      const r = meanR();
      if (r < 50) return { fail: 'Too small. Go bigger!' };
      if (Math.abs(angle) < Math.PI * 1.85) return { fail: 'Go all the way around the dot.' };
      const close = Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y);
      if (close > r * 0.6) return { fail: 'Close the circle!' };
      const dev = pts.reduce((a, p) => a + Math.abs(dist(p) - r), 0) / pts.length / r;
      const pct = DC.clamp(100 * (1 - dev * 3.2) - Math.max(0, close / r - 0.2) * 10, 0, 100);
      return { pct, r };
    }
    api.on(cv, 'pointerdown', e => {
      cv.setPointerCapture?.(e.pointerId);
      pts = [pt(e)]; drawing = true; result = null; angle = 0; lastA = null; msg = '';
      S.tick(1);
    });
    api.on(cv, 'pointermove', e => {
      if (!drawing) return;
      for (const ev of (e.getCoalescedEvents ? e.getCoalescedEvents() : [e])) {
        const p = pt(ev), prev = pts[pts.length - 1], d = Math.hypot(p.x - prev.x, p.y - prev.y);
        if (d < 2) continue;
        pts.push(p);
        const a = Math.atan2(p.y - C.y, p.x - C.x);
        if (lastA != null) { let da = a - lastA; if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2; angle += da; }
        lastA = a; tickD += d;
        if (dist(p) < 18) { drawing = false; msg = 'Too close to the dot!'; S.buzz(); pts = []; return; }
        if (tickD > 22) { tickD = 0; const r = meanR(), err = Math.abs(dist(p) - r) / r; S.tick(1.3 - Math.min(0.6, err * 4)); }
      }
    });
    api.on(window, 'pointerup', () => {
      if (!drawing) return; drawing = false;
      result = score();
      if (result.fail) { msg = result.fail; S.buzz(); return; }
      const p = result.pct;
      msg = p >= 98 ? 'Basically a robot 🤖' : p >= 95 ? 'Insane!' : p >= 90 ? 'Super round!' : p >= 80 ? 'Pretty good' : p >= 60 ? 'Kind of an egg 🥚' : 'Is that a potato? 🥔';
      if (p >= 90) S.win(); else if (p >= 75) S.ding(1 + (p - 75) / 50); else S.squish(0.9);
      const nb = api.record(+p.toFixed(1)); if (nb) { best = +p.toFixed(1); msg += '  New best!'; P.burst(C.x, C.y, DC.PALETTE, 50, 380); }
      P.ring(C.x, C.y, '#fff', result.r, 60, 0.5);
      api.score(p);
    });
    api.loop((dt, now) => {
      P.update(dt);
      cx.fillStyle = '#1B1433'; cx.fillRect(0, 0, W, H);
      // guide rings
      cx.strokeStyle = 'rgba(255,255,255,.04)'; cx.lineWidth = 1;
      for (let r = 60; r < 300; r += 60) { cx.beginPath(); cx.arc(C.x, C.y, r, 0, 7); cx.stroke(); }
      // the dot
      const pulse = 1 + Math.sin(now * 3) * 0.12;
      cx.fillStyle = '#FFD34D'; cx.beginPath(); cx.arc(C.x, C.y, 7 * pulse, 0, 7); cx.fill();
      cx.fillStyle = 'rgba(255,211,77,.18)'; cx.beginPath(); cx.arc(C.x, C.y, 18 * pulse, 0, 7); cx.fill();
      // stroke
      if (pts.length > 1) {
        const r = meanR(); cx.lineCap = 'round'; cx.lineWidth = 7;
        for (let i = 1; i < pts.length; i++) { cx.strokeStyle = devColor(pts[i], r); cx.beginPath(); cx.moveTo(pts[i - 1].x, pts[i - 1].y); cx.lineTo(pts[i].x, pts[i].y); cx.stroke(); }
        if (result && !result.fail) { cx.setLineDash([6, 8]); cx.strokeStyle = 'rgba(255,255,255,.35)'; cx.lineWidth = 2; cx.beginPath(); cx.arc(C.x, C.y, result.r, 0, 7); cx.stroke(); cx.setLineDash([]); }
      }
      cx.textAlign = 'center'; cx.textBaseline = 'middle';
      if (result && !result.fail) {
        const p = result.pct; cx.fillStyle = `hsl(${p * 1.2}, 90%, 62%)`; cx.font = '700 64px Fredoka, system-ui';
        cx.fillText(p.toFixed(1) + '%', C.x, C.y - 50 + (drawing ? 0 : 0));
      } else if (drawing && pts.length > 10) {
        const r = meanR(), dev = pts.reduce((a, p) => a + Math.abs(dist(p) - r), 0) / pts.length / r, live = DC.clamp(100 * (1 - dev * 3.2), 0, 100);
        cx.fillStyle = 'rgba(255,255,255,.75)'; cx.font = '700 40px Fredoka, system-ui'; cx.fillText(live.toFixed(1) + '%', C.x, C.y - 50);
      }
      cx.fillStyle = '#D9CFFF'; cx.font = '600 20px Fredoka, system-ui'; cx.fillText(msg, C.x, H - 40);
      if (best != null) { cx.fillStyle = 'rgba(255,255,255,.45)'; cx.font = '500 15px Fredoka, system-ui'; cx.fillText(`Your best: ${best}%`, C.x, 34); }
      P.draw(cx);
    });
  }
});
