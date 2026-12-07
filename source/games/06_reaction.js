/* ===== 06 Reaction Wall ===== */
DC.register({
  id: 'reaction', name: 'Reaction Wall', emoji: '⚡', color: '#FFD34D', tag: 'Smash the lit tiles',
  how: 'Smash tiles the moment they light up. Faster hits score more. Miss 3 lit tiles or hit a red one and you lose a heart.',
  create(api) {
    const W = 520, H = 640, { cx, cv, pt } = api.canvas(W, H, { bg: '#1B1433' }), P = api.P, S = DC.sfx;
    const N = 4, GAP = 12, TS = (W - 60 - GAP * (N - 1)) / N, X0 = 30, Y0 = 150;
    const tiles = Array.from({ length: N * N }, (_, i) => ({ i, x: X0 + (i % N) * (TS + GAP), y: Y0 + Math.floor(i / N) * (TS + GAP), lit: 0, life: 0, max: 0, bad: false, press: 0, flash: 0 }));
    let score = 0, lives = 3, combo = 0, t = 0, spawnT = 0.6, started = false, over = false, hits = 0, avgMs = 0;
    const litCount = () => tiles.filter(k => k.lit).length;
    function spawn() {
      const free = tiles.filter(k => !k.lit); if (!free.length) return;
      const k = DC.pick(free), lifeMax = Math.max(0.55, 1.5 - t * 0.022);
      k.lit = 1; k.life = lifeMax; k.max = lifeMax; k.bad = t > 6 && Math.random() < 0.16; k.born = performance.now();
      S.tick(k.bad ? 0.6 : 1.4);
    }
    function hit(k) {
      if (over) return;
      if (!started) { started = true; }
      k.press = 1;
      if (k.lit && !k.bad) {
        const ms = performance.now() - k.born; hits++; avgMs += (ms - avgMs) / hits;
        combo++;
        const pts = Math.round(10 + Math.max(0, 1 - ms / 1200) * 40) * (1 + Math.floor(combo / 8));
        score += pts; api.score(score);
        S.click(0.9 + Math.min(combo, 20) * 0.04); if (combo % 8 === 0) S.ding(1 + combo * 0.01);
        P.burst(k.x + TS / 2, k.y + TS / 2, ['#FFD34D', '#fff', '#FF6FA3'], 16, 260, { kind: 'sq' });
        P.text(k.x + TS / 2, k.y + TS / 2, `${Math.round(ms)}ms`, '#fff', 18);
        k.lit = 0; k.flash = 1; api.shake(2);
      } else if (k.lit && k.bad) {
        k.lit = 0; loseLife(k, 'red!');
      } else {
        combo = 0; S.thud(1.4); score = Math.max(0, score - 5); api.score(score);
      }
    }
    function loseLife(k, why) {
      lives--; combo = 0; S.buzz(); api.shake(8);
      P.burst(k.x + TS / 2, k.y + TS / 2, '#FF5D73', 20, 260); P.text(k.x + TS / 2, k.y + TS / 2, why, '#FF5D73', 22);
      if (lives <= 0) { over = true; S.lose(); api.after(500, () => api.end(score, { msg: hits ? `Average reaction ${Math.round(avgMs)}ms` : '' })); }
    }
    api.on(cv, 'pointerdown', e => {
      const p = pt(e); const k = tiles.find(k => p.x > k.x && p.x < k.x + TS && p.y > k.y && p.y < k.y + TS);
      if (k) hit(k); else if (!started) started = true;
    });
    const KEYS = ['Digit7', 'Digit8', 'Digit9', 'Digit0', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'KeyM', 'Comma', 'Period', 'Slash'];
    api.on(window, 'keydown', e => { const i = KEYS.indexOf(e.code); if (i >= 0) hit(tiles[i]); });
    api.loop((dt, now) => {
      if (started && !over) {
        t += dt; spawnT -= dt;
        if (spawnT <= 0) { spawn(); if (t > 15 && Math.random() < .3) spawn(); spawnT = Math.max(0.28, 0.9 - t * 0.016) * DC.rand(0.7, 1.2); }
        for (const k of tiles) if (k.lit) { k.life -= dt; if (k.life <= 0) { k.lit = 0; if (!k.bad) loseLife(k, 'miss'); } }
      }
      for (const k of tiles) { k.press = Math.max(0, k.press - dt * 8); k.flash = Math.max(0, k.flash - dt * 4); }
      P.update(dt);
      cx.save(); api.applyShake(cx, dt);
      cx.fillStyle = '#1B1433'; cx.fillRect(-10, -10, W + 20, H + 20);
      cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.font = '600 22px Fredoka, system-ui'; cx.fillStyle = '#fff';
      cx.fillText('❤️'.repeat(Math.max(0, lives)) + '🖤'.repeat(3 - Math.max(0, lives)), W / 2, 60);
      cx.font = '500 16px Fredoka, system-ui'; cx.fillStyle = '#A99CD6';
      cx.fillText(started ? (combo > 2 ? `streak ${combo}` : ' ') : 'Tap anywhere to start', W / 2, 104);
      for (const k of tiles) {
        const d = k.press * 5, lit = k.lit ? k.life / k.max : 0;
        cx.fillStyle = '#0D0820'; DC.rr(cx, k.x, k.y + 6, TS, TS, 18); cx.fill();
        let face = '#2C2152';
        if (k.lit) face = k.bad ? '#FF3B5C' : '#FFD34D';
        cx.fillStyle = face; DC.rr(cx, k.x, k.y + d, TS, TS - 2, 18); cx.fill();
        if (k.lit) {
          cx.fillStyle = 'rgba(0,0,0,.18)'; DC.rr(cx, k.x + 10, k.y + d + TS - 22, (TS - 20) * lit, 8, 4); cx.fill();
          cx.font = '700 30px Fredoka, system-ui'; cx.fillStyle = 'rgba(0,0,0,.35)'; cx.fillText(k.bad ? '✕' : '', k.x + TS / 2, k.y + TS / 2 + d);
        }
        if (k.flash) { cx.fillStyle = `rgba(255,255,255,${k.flash * .7})`; DC.rr(cx, k.x, k.y + d, TS, TS - 2, 18); cx.fill(); }
        cx.fillStyle = 'rgba(255,255,255,.12)'; DC.rr(cx, k.x + 10, k.y + d + 8, TS - 20, 10, 5); cx.fill();
      }
      P.draw(cx);
      cx.restore();
    });
  }
});
