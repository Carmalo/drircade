/* ===== 07 Colour Match ===== */
DC.register({
  id: 'colour', name: 'Colour Match', emoji: '🎨', color: '#FF8A4C', tag: 'Remember the colour', unit: '',
  how: 'Memorise the colour, then rebuild it with the hue, saturation and brightness dials. 5 rounds, 10 points each.',
  create(api) {
    const W = 520, H = 640, { cx, cv, pt } = api.canvas(W, H, { bg: '#1B1433' }), P = api.P, S = DC.sfx;
    let round = 0, total = 0, phase = 'show', phaseT = 3, target = null, mine = { h: 180, s: 50, b: 50 }, last = null, scores = [];
    const SL = [ { k: 'h', max: 360, y: 400, name: 'Hue' }, { k: 's', max: 100, y: 470, name: 'Saturation' }, { k: 'b', max: 100, y: 540, name: 'Brightness' } ];
    const SX = 60, SW = W - 120;
    const hsb2rgb = (h, s, b) => { s /= 100; b /= 100; const k = n => (n + h / 60) % 6, f = n => b * (1 - s * Math.max(0, Math.min(k(n), 4 - k(n), 1))); return [f(5) * 255, f(3) * 255, f(1) * 255]; };
    const css = c => { const [r, g, b] = hsb2rgb(c.h, c.s, c.b); return `rgb(${r | 0},${g | 0},${b | 0})`; };
    function lab([r, g, b]) {
      [r, g, b] = [r, g, b].map(v => { v /= 255; return v > .04045 ? ((v + .055) / 1.055) ** 2.4 : v / 12.92; });
      let x = (r * .4124 + g * .3576 + b * .1805) / .95047, y = r * .2126 + g * .7152 + b * .0722, z = (r * .0193 + g * .1192 + b * .9505) / 1.08883;
      [x, y, z] = [x, y, z].map(v => v > .008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
      return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
    }
    function newRound() {
      round++; target = { h: DC.rand(0, 360), s: DC.rand(35, 100), b: DC.rand(40, 100) };
      mine = { h: DC.rand(0, 360), s: 50, b: 60 }; phase = 'show'; phaseT = 3; last = null; S.level();
      api.info(`Round ${round} of 5`);
    }
    newRound();
    let drag = null, lastStep = {};
    function setFrom(p, s) {
      const v = DC.clamp((p.x - SX) / SW, 0, 1) * s.max, step = Math.round(v / (s.max / 40));
      mine[s.k] = v;
      if (lastStep[s.k] !== step) { lastStep[s.k] = step; S.tick(0.7 + step / 40 * 0.8); }
    }
    const btn = { x: W / 2 - 110, y: 588, w: 220, h: 44 };
    api.on(cv, 'pointerdown', e => {
      const p = pt(e);
      if (phase === 'show') { phase = 'make'; S.whoosh(); return; }
      if (phase === 'result') { if (round >= 5) return; newRound(); return; }
      if (p.x > btn.x && p.x < btn.x + btn.w && p.y > btn.y - 6 && p.y < btn.y + btn.h) { lockIn(); return; }
      const s = SL.find(s => Math.abs(p.y - s.y) < 28); if (s) { drag = s; cv.setPointerCapture?.(e.pointerId); setFrom(p, s); }
    });
    api.on(cv, 'pointermove', e => { if (drag) setFrom(pt(e), drag); });
    api.on(window, 'pointerup', () => { if (drag) S.click(1); drag = null; });
    api.on(window, 'keydown', e => { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); if (phase === 'make') lockIn(); else if (phase === 'show') phase = 'make'; else if (round < 5) newRound(); } });
    function lockIn() {
      const [l1, a1, b1] = lab(hsb2rgb(target.h, target.s, target.b)), [l2, a2, b2] = lab(hsb2rgb(mine.h, mine.s, mine.b));
      const dE = Math.hypot(l1 - l2, a1 - a2, b1 - b2);
      const pts = +(10 * Math.max(0, 1 - Math.pow(dE / 60, 0.8))).toFixed(2);
      total += pts; scores.push(pts); api.score(+total.toFixed(2)); last = { pts, dE };
      phase = 'result';
      if (pts >= 9) { S.win(); P.burst(W / 2, 220, DC.PALETTE, 40, 320); } else if (pts >= 7) S.ding(1.1); else if (pts >= 4) S.pop(); else S.squish(0.8);
      if (round >= 5) api.after(1500, () => api.end(+total.toFixed(2), { unit: '', msg: `Rounds: ${scores.map(s => s.toFixed(1)).join(' · ')} (out of 50)` }));
    }
    api.loop((dt, now) => {
      if (phase === 'show') { phaseT -= dt; if (phaseT <= 0) { phase = 'make'; S.whoosh(); } }
      P.update(dt);
      cx.fillStyle = '#1B1433'; cx.fillRect(0, 0, W, H);
      cx.textAlign = 'center'; cx.textBaseline = 'middle';
      if (phase === 'show') {
        cx.fillStyle = css(target); DC.rr(cx, 40, 40, W - 80, 300, 28); cx.fill();
        cx.fillStyle = 'rgba(0,0,0,.35)'; DC.rr(cx, W / 2 - 70, 300, 140, 30, 15); cx.fill();
        cx.fillStyle = '#fff'; cx.font = '700 18px Fredoka, system-ui'; cx.fillText(`Remember! ${phaseT.toFixed(1)}`, W / 2, 315);
        cx.fillStyle = '#A99CD6'; cx.font = '500 16px Fredoka, system-ui'; cx.fillText('Tap when you are ready', W / 2, 400);
      } else {
        const half = (W - 100) / 2;
        if (phase === 'result') { cx.fillStyle = css(target); DC.rr(cx, 40, 40, half, 300, [28, 0, 0, 28]); cx.fill(); }
        cx.fillStyle = css(mine); DC.rr(cx, phase === 'result' ? 60 + half : 40, 40, phase === 'result' ? half : W - 80, 300, phase === 'result' ? [0, 28, 28, 0] : 28); cx.fill();
        if (phase === 'result') {
          cx.font = '600 14px Fredoka, system-ui'; cx.fillStyle = 'rgba(0,0,0,.45)'; cx.fillText('Target', 40 + half / 2, 320); cx.fillText('Yours', 60 + half * 1.5, 320);
          cx.fillStyle = '#fff'; cx.font = '700 60px Fredoka, system-ui'; cx.fillText(last.pts.toFixed(1), W / 2, 420);
          cx.font = '500 18px Fredoka, system-ui'; cx.fillStyle = '#A99CD6';
          cx.fillText(last.pts >= 9.5 ? 'Perfect eyes 👀' : last.pts >= 8 ? 'So close!' : last.pts >= 6 ? 'Not bad' : 'Way off 😭', W / 2, 470);
          cx.fillText(round >= 5 ? `Total ${total.toFixed(1)} / 50` : 'Tap for the next round', W / 2, 540);
        } else {
          for (const s of SL) {
            const grd = cx.createLinearGradient(SX, 0, SX + SW, 0);
            for (let i = 0; i <= 12; i++) { const c = { ...mine, [s.k]: s.max * i / 12 }; grd.addColorStop(i / 12, css(c)); }
            cx.fillStyle = grd; DC.rr(cx, SX, s.y - 14, SW, 28, 14); cx.fill();
            const kx = SX + mine[s.k] / s.max * SW, active = drag === s;
            cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(kx, s.y, active ? 19 : 16, 0, 7); cx.fill();
            cx.fillStyle = css(mine); cx.beginPath(); cx.arc(kx, s.y, active ? 13 : 11, 0, 7); cx.fill();
            cx.fillStyle = '#A99CD6'; cx.font = '500 13px Fredoka, system-ui'; cx.textAlign = 'left'; cx.fillText(s.name, SX, s.y - 26); cx.textAlign = 'center';
          }
          cx.fillStyle = '#B23A6A'; DC.rr(cx, btn.x, btn.y + 5, btn.w, btn.h, 16); cx.fill();
          cx.fillStyle = '#FF6FA3'; DC.rr(cx, btn.x, btn.y, btn.w, btn.h, 16); cx.fill();
          cx.fillStyle = '#fff'; cx.font = '700 20px Fredoka, system-ui'; cx.fillText('Lock it in', W / 2, btn.y + btn.h / 2);
        }
      }
      P.draw(cx);
    });
  }
});
