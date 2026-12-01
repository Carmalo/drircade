/* ===== 16 Type Pop ===== */
DC.register({
  id: 'typepop', name: 'Type Pop', emoji: '⌨️', color: '#5CC8FF', tag: 'Type to pop the words',
  how: 'Words float up inside bubbles. Type a word to pop it before it reaches the top. Every key clicks. 3 escapes and it\'s over.',
  create(api) {
    const W = 600, H = 680, { cx, cv } = api.canvas(W, H, { bg: '#13304A' }), P = api.P, S = DC.sfx;
    const WORDS = ('pop click squish jelly bubble blob bounce wobble boing fizz snap crunch drip splash sticky gooey bloop plop zap ding chomp swirl sparkle squeak puff boop tap slurp wiggle jiggle mochi slime soda candy pixel combo arcade turbo neon cosmic glitch rocket comet orbit nebula galaxy laser shield dragon wizard potion castle ninja panda koala otter llama sushi ramen noodle mango lemon cherry melon cookie waffle donut taco pizza').split(' ');
    let bubbles = [], typed = '', target = null, score = 0, lives = 3, spawnT = 0.5, t = 0, over = false, streak = 0, wpmChars = 0;
    const input = document.createElement('input');
    input.setAttribute('aria-label', 'Type the words'); input.autocapitalize = 'off'; input.autocomplete = 'off'; input.spellcheck = false;
    input.style.cssText = 'position:absolute;left:50%;bottom:16px;transform:translateX(-50%);width:min(320px,80%);font:600 20px Fredoka,system-ui;text-align:center;padding:10px 14px;border-radius:14px;border:0;background:#1F1640;color:#fff;box-shadow:0 4px 0 #0D0820;opacity:.95';
    input.placeholder = 'type here…';
    api.stage.appendChild(input); api.stage.style.paddingBottom = '70px'; setTimeout(() => input.focus(), 50);
    api.on(cv, 'pointerdown', () => input.focus());
    function spawn() {
      const used = new Set(bubbles.map(b => b.w[0]));
      let w = DC.pick(WORDS), tries = 0; while (used.has(w[0]) && tries++ < 20) w = DC.pick(WORDS);
      const len = w.length, r = 30 + len * 5.5;
      bubbles.push({ w, x: DC.rand(r + 10, W - r - 10), y: H + r, r, vy: -(28 + Math.min(70, t * 1.1)) * DC.rand(0.85, 1.15), sway: DC.rand(0, 6), hit: 0 });
    }
    api.on(input, 'input', () => {
      if (over) { input.value = ''; return; }
      const v = input.value.toLowerCase().replace(/[^a-z]/g, '');
      if (v.length < typed.length) { typed = v; S.tick(0.6); target = bubbles.find(b => b.w.startsWith(typed)) || null; return; }
      const cand = bubbles.filter(b => b.w.startsWith(v)).sort((a, b) => a.y - b.y)[0];
      if (cand) {
        typed = v; target = cand; cand.hit = 1; S.click(1 + typed.length * 0.05); wpmChars++;
        if (typed === cand.w) {
          const pts = cand.w.length * 10 * (1 + Math.floor(streak / 5)); score += pts; streak++; api.score(score);
          S.bigpop(1.25 - cand.w.length * 0.03); P.burst(cand.x, cand.y, ['#fff', '#BDE8FF', '#FFD34D'], 22, 280); P.ring(cand.x, cand.y, '#fff', cand.r, 200, 0.4);
          P.text(cand.x, cand.y, `+${pts}`, '#FFD34D', 22); api.shake(3);
          if (streak % 5 === 0) { S.ding(1 + streak * 0.01); P.text(W / 2, 120, `streak x${1 + Math.floor(streak / 5)}`, '#FF6FA3', 28); }
          bubbles = bubbles.filter(b => b !== cand); typed = ''; target = null; input.value = '';
        }
      } else { S.thud(1.6); streak = 0; input.value = typed; input.animate([{ transform: 'translateX(-50%)' }, { transform: 'translateX(-46%)' }, { transform: 'translateX(-54%)' }, { transform: 'translateX(-50%)' }], { duration: 160 }); }
    });
    api.on(input, 'keydown', e => { if (e.key === 'Escape' || e.key === 'Enter') { input.value = ''; typed = ''; target = null; } });
    api.loop((dt, now) => {
      if (!over) {
        t += dt; spawnT -= dt;
        if (spawnT <= 0) { spawn(); spawnT = Math.max(0.9, 2.6 - t * 0.03) * DC.rand(0.8, 1.2); }
        for (const b of bubbles) {
          b.y += b.vy * dt; b.hit = Math.max(0, b.hit - dt * 5);
          if (b.y < b.r * 0.2) {
            b.gone = true; lives--; streak = 0; S.buzz(); api.shake(8); P.burst(b.x, 20, '#FF5D73', 20, 260);
            if (b === target) { target = null; typed = ''; input.value = ''; }
            if (lives <= 0) { over = true; S.lose(); input.blur(); api.after(700, () => api.end(score, { msg: `${Math.round(wpmChars / 5 / Math.max(t / 60, 0.1))} words per minute` })); }
          }
        }
        bubbles = bubbles.filter(b => !b.gone);
      }
      P.update(dt);
      cx.save(); api.applyShake(cx, dt);
      const g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0F2338'); g.addColorStop(1, '#1D4A6E'); cx.fillStyle = g; cx.fillRect(-10, -10, W + 20, H + 20);
      cx.fillStyle = 'rgba(255,93,115,.15)'; cx.fillRect(0, 0, W, 26); cx.strokeStyle = 'rgba(255,93,115,.6)'; cx.setLineDash([8, 8]); cx.beginPath(); cx.moveTo(0, 26); cx.lineTo(W, 26); cx.stroke(); cx.setLineDash([]);
      for (const b of bubbles) {
        const x = b.x + Math.sin(now * 1.5 + b.sway) * 10, isT = b === target, s = 1 + b.hit * 0.06;
        cx.save(); cx.translate(x, b.y); cx.scale(s, s);
        DC.bubble(cx, 0, 0, b.r, isT ? '255,211,77' : '170,225,255');
        cx.font = '700 22px Fredoka, system-ui'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
        const full = cx.measureText(b.w).width, done = isT ? b.w.slice(0, typed.length) : '';
        cx.textAlign = 'left'; const x0 = -full / 2;
        cx.lineWidth = 4; cx.strokeStyle = 'rgba(10,30,50,.55)'; cx.strokeText(b.w, x0, 2);
        cx.fillStyle = '#fff'; cx.fillText(b.w, x0, 2);
        if (done) { cx.fillStyle = '#FFD34D'; cx.fillText(done, x0, 2); }
        cx.restore();
      }
      P.draw(cx);
      cx.fillStyle = '#fff'; cx.font = '600 20px Fredoka, system-ui'; cx.textAlign = 'left'; cx.textBaseline = 'middle';
      cx.fillText('❤️'.repeat(Math.max(0, lives)), 14, 52);
      if (t < 4 && !over) { cx.textAlign = 'center'; cx.fillStyle = '#BDE8FF'; cx.font = '600 22px Fredoka, system-ui'; cx.fillText('Start typing!', W / 2, H / 2); }
      cx.restore();
    });
  }
});
