/* ===== 08 Memory Grid ===== */
DC.register({
  id: 'memory', name: 'Memory Grid', emoji: '🧠', color: '#5CC8FF', tag: 'Repeat the clicky song',
  how: 'Watch the tiles light up, then tap them back in the same order. Every round adds one more.',
  create(api) {
    const W = 520, H = 620, { cx, cv, pt } = api.canvas(W, H, { bg: '#1B1433' }), P = api.P, S = DC.sfx;
    const N = 3, GAP = 14, TS = (W - 80 - GAP * 2) / 3, X0 = 40, Y0 = 130;
    const HUES = [330, 20, 48, 100, 160, 195, 230, 270, 300];
    const tiles = Array.from({ length: 9 }, (_, i) => ({ i, x: X0 + (i % N) * (TS + GAP), y: Y0 + Math.floor(i / N) * (TS + GAP), glow: 0, press: 0 }));
    let seq = [], step = 0, phase = 'wait', showI = 0, showT = 0, round = 0, msgT = 0, msg = 'Tap to start', over = false;
    const notes = [0, 2, 4, 5, 7, 9, 11, 12, 14].map(s => 261.63 * Math.pow(2, s / 12));
    function play(i, vol = 0.22) { S.note(notes[i], 0.3, vol); S.tick(0.8 + i * 0.05); tiles[i].glow = 1; }
    function next() { round++; seq.push(DC.randi(0, 8)); phase = 'show'; showI = 0; showT = 0.55; step = 0; msg = `Round ${round}`; api.score(round - 1); }
    function tap(k) {
      if (over) return;
      if (phase === 'wait') { next(); return; }
      if (phase !== 'input') return;
      k.press = 1; play(k.i);
      if (k.i === seq[step]) {
        step++;
        P.burst(k.x + TS / 2, k.y + TS / 2, `hsl(${HUES[k.i]},90%,65%)`, 10, 180, { kind: 'sq' });
        if (step === seq.length) { phase = 'good'; msg = DC.pick(['Nice!', 'Yes!', 'Big brain', 'Clean']); S.ding(1 + round * 0.02); api.score(round); api.after(700, next); }
      } else {
        over = true; phase = 'over'; msg = 'Wrong tile!'; S.buzz(); api.shake(8);
        tiles[seq[step]].glow = 2;
        P.burst(k.x + TS / 2, k.y + TS / 2, '#FF5D73', 20, 260);
        api.after(1100, () => api.end(round - 1, { msg: `You remembered ${round - 1} in a row` }));
      }
    }
    api.on(cv, 'pointerdown', e => { const p = pt(e); const k = tiles.find(k => p.x > k.x && p.x < k.x + TS && p.y > k.y && p.y < k.y + TS); if (k) tap(k); else if (phase === 'wait') next(); });
    const KEYS = ['KeyQ', 'KeyW', 'KeyE', 'KeyA', 'KeyS', 'KeyD', 'KeyZ', 'KeyX', 'KeyC'];
    api.on(window, 'keydown', e => { const i = KEYS.indexOf(e.code); if (i >= 0) tap(tiles[i]); else if (e.code === 'Space' && phase === 'wait') next(); });
    api.loop((dt, now) => {
      if (phase === 'show') {
        showT -= dt;
        if (showT <= 0) {
          if (showI < seq.length) { play(seq[showI]); showI++; showT = Math.max(0.28, 0.6 - round * 0.02); }
          else { phase = 'input'; msg = 'Your turn'; }
        }
      }
      for (const k of tiles) { k.glow = Math.max(0, k.glow - dt * (k.glow > 1 ? 0.5 : 3)); k.press = Math.max(0, k.press - dt * 8); }
      P.update(dt);
      cx.save(); api.applyShake(cx, dt);
      cx.fillStyle = '#1B1433'; cx.fillRect(-10, -10, W + 20, H + 20);
      cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.fillStyle = '#fff'; cx.font = '700 30px Fredoka, system-ui'; cx.fillText(msg, W / 2, 60);
      cx.fillStyle = '#A99CD6'; cx.font = '500 15px Fredoka, system-ui';
      cx.fillText(phase === 'input' ? `${step} / ${seq.length}` : phase === 'show' ? 'Watch…' : ' ', W / 2, 96);
      for (const k of tiles) {
        const h = HUES[k.i], g = Math.min(1, k.glow), d = k.press * 5;
        cx.fillStyle = `hsl(${h},55%,${18 + g * 10}%)`; DC.rr(cx, k.x, k.y + 6, TS, TS, 22); cx.fill();
        cx.fillStyle = k.glow > 1 ? '#FF3B5C' : `hsl(${h},${40 + g * 55}%,${28 + g * 40}%)`; DC.rr(cx, k.x, k.y + d, TS, TS - 2, 22); cx.fill();
        if (g > 0) { cx.save(); cx.shadowColor = `hsl(${h},100%,60%)`; cx.shadowBlur = 40 * g; DC.rr(cx, k.x, k.y + d, TS, TS - 2, 22); cx.fill(); cx.restore(); }
        cx.fillStyle = 'rgba(255,255,255,.14)'; DC.rr(cx, k.x + 14, k.y + d + 10, TS - 28, 12, 6); cx.fill();
      }
      P.draw(cx);
      cx.restore();
    });
  }
});
