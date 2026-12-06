/* ===== 34 Flap Jelly (inspired by one-tap flappy games) ===== */
DC.register({
  id: 'flapjelly', cat: 'arcade', isNew: true, name: 'Flap Jelly', emoji: '🪼', color: '#FF8FD0', tag: 'One tap. So many walls.',
  how: 'Tap, click or press Space to flap. Squeeze through the gummy pillars. Grab bubbles for bonus points.',
  create(api) {
    const W = 480, H = 720, { cx, cv } = api.canvas(W, H, { bg: '#2A1B5C' }), P = api.P, S = DC.sfx;
    const GROUND = H - 64, GAP0 = 190, SP0 = 170;
    let jy = H * 0.42, vy = 0, rot = 0, sq = 0, state = 'ready', score = 0, pipes = [], bubbles = [], t = 0, spawnX = 0, dist = 0, deadT = 0, flash = 0;
    const clouds = Array.from({ length: 7 }, (_, i) => ({ x: i * 90, y: DC.rand(60, 320), s: DC.rand(.6, 1.3) }));
    const hills = Array.from({ length: 8 }, (_, i) => ({ x: i * 80, h: DC.rand(40, 110) }));
    function flap() {
      if (state === 'dead') return;
      if (state === 'ready') state = 'play';
      vy = -430; sq = 1; S.boing(1.6 + Math.random() * .2);
      P.burst(110, jy + 14, ['#FFC2E6', '#fff'], 5, 90, { up: -80, life: .4, size: 3 });
    }
    api.on(cv, 'pointerdown', e => { e.preventDefault(); flap(); });
    api.on(window, 'keydown', e => { if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); flap(); } });
    function addPipe(x) {
      const gap = Math.max(132, GAP0 - score * 2.4), top = DC.rand(90, GROUND - gap - 90);
      const moving = score > 12 && Math.random() < Math.min(.45, (score - 12) * .03);
      pipes.push({ x, top, gap, scored: false, col: DC.pick(DC.PALETTE), mv: moving ? DC.rand(1, 2) : 0, ph: DC.rand(0, 6), base: top });
      if (Math.random() < .55) bubbles.push({ x: x + 130, y: top + gap / 2 + DC.rand(-40, 40), r: 13 });
    }
    function die() {
      if (state === 'dead') return;
      state = 'dead'; deadT = 0; flash = 1; S.squish(.6); S.buzz(); api.shake(14);
      P.burst(110, jy, ['#FF8FD0', '#FFC2E6', '#fff'], 34, 320, { kind: 'blob' });
      vy = -250;
      api.after(1000, () => api.end(score, { msg: score >= 40 ? 'Absolute menace.' : score >= 15 ? 'Respectable flapping.' : 'Flap harder.' }));
    }
    function drawJelly(x, y) {
      const s = sq * .22; cx.save(); cx.translate(x, y); cx.rotate(rot); cx.scale(1 + s, 1 - s);
      const g = cx.createRadialGradient(-6, -10, 2, 0, 0, 26); const sc = window.META ? META.skin().col : '#FF6FBF'; g.addColorStop(0, DC.shade(sc, .75)); g.addColorStop(1, sc);
      cx.fillStyle = g; cx.beginPath(); cx.arc(0, 0, 22, Math.PI, 0); cx.bezierCurveTo(22, 12, 14, 14, 8, 10); cx.bezierCurveTo(4, 16, -4, 16, -8, 10); cx.bezierCurveTo(-14, 14, -22, 12, -22, 0); cx.fill();
      cx.strokeStyle = DC.shade(sc, .35); cx.lineWidth = 3; cx.lineCap = 'round';
      for (let i = -1; i <= 1; i++) { cx.beginPath(); cx.moveTo(i * 9, 12); cx.quadraticCurveTo(i * 9 + Math.sin(t * 12 + i) * 6, 22, i * 9 - 2, 30 + sq * 4); cx.stroke(); }
      cx.fillStyle = '#2A1630'; cx.beginPath(); cx.ellipse(-7, -4, 3, 4.5, 0, 0, 7); cx.ellipse(7, -4, 3, 4.5, 0, 0, 7); cx.fill();
      cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(-6, -6, 1.2, 0, 7); cx.arc(8, -6, 1.2, 0, 7); cx.fill();
      cx.fillStyle = 'rgba(255,255,255,.6)'; cx.beginPath(); cx.ellipse(-10, -12, 6, 3, -.5, 0, 7); cx.fill();
      if (window.META) META.drawHat(cx, 0, 4, 22);
      cx.restore();
    }
    function drawPipe(p) {
      const w = 74, c = p.col, d = DC.shade(c, -.3), l = DC.shade(c, .35);
      for (const [y0, y1, cap] of [[-10, p.top, p.top - 26], [p.top + p.gap, GROUND, p.top + p.gap]]) {
        cx.fillStyle = d; DC.rr(cx, p.x - w / 2 + 6, y0, w - 12, y1 - y0, 10); cx.fill();
        cx.fillStyle = c; DC.rr(cx, p.x - w / 2 + 6, y0, w - 22, y1 - y0, 10); cx.fill();
        cx.fillStyle = l; cx.fillRect(p.x - w / 2 + 14, y0 + 4, 8, y1 - y0 - 8);
        cx.fillStyle = d; DC.rr(cx, p.x - w / 2, cap, w, 26, 10); cx.fill();
        cx.fillStyle = c; DC.rr(cx, p.x - w / 2, cap, w, 21, 10); cx.fill();
        cx.fillStyle = 'rgba(255,255,255,.4)'; DC.rr(cx, p.x - w / 2 + 8, cap + 4, w * .35, 5, 3); cx.fill();
      }
    }
    api.loop((dt, now) => {
      t += dt; sq = Math.max(0, sq - dt * 5); flash = Math.max(0, flash - dt * 3);
      const sp = SP0 + Math.min(110, score * 3);
      if (state === 'ready') { jy = H * .42 + Math.sin(t * 3) * 12; rot = 0; }
      else {
        vy += 1350 * dt; vy = Math.min(vy, 760); jy += vy * dt;
        rot = DC.clamp(vy / 900, -.5, 1.1);
        if (state === 'play') {
          dist += sp * dt;
          if (dist > spawnX) { addPipe(W + 60); spawnX = dist + 230; }
          for (const p of pipes) {
            p.x -= sp * dt;
            if (p.mv) p.top = DC.clamp(p.base + Math.sin(t * p.mv + p.ph) * 50, 70, GROUND - p.gap - 70);
            if (!p.scored && p.x < 110) { p.scored = true; score++; api.score(score); S.coin(1 + Math.min(score, 30) * .02); P.ring(110, jy, '#FFD34D', 10, 160, .35); if (score % 10 === 0) { S.level(); P.text(W / 2, 140, `${score}!`, '#FFD34D', 42); } }
            if (Math.abs(p.x - 110) < 37 + 18 && (jy - 18 < p.top || jy + 18 > p.top + p.gap)) die();
          }
          for (const b of bubbles) {
            b.x -= sp * dt;
            if (!b.got && Math.hypot(b.x - 110, b.y - jy) < 32) { b.got = true; score += 2; api.score(score); S.pop(1.2); P.burst(b.x, b.y, ['#fff', '#BDE8FF'], 12, 200); P.text(b.x, b.y - 20, '+2', '#BDE8FF', 20); }
          }
          pipes = pipes.filter(p => p.x > -80); bubbles = bubbles.filter(b => b.x > -30 && !b.got);
          if (jy > GROUND - 18) { jy = GROUND - 18; die(); }
          if (jy < -40) { jy = -40; vy = 0; }
        } else { deadT += dt; if (jy > GROUND - 18) { jy = GROUND - 18; vy = 0; } }
      }
      P.update(dt);
      // draw
      cx.save(); api.applyShake(cx, dt);
      const g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#3B2585'); g.addColorStop(.6, '#7A4AB8'); g.addColorStop(1, '#F08FC0'); cx.fillStyle = g; cx.fillRect(-10, -10, W + 20, H + 20);
      const mv = state === 'play' ? sp * dt : 18 * dt;
      cx.fillStyle = 'rgba(255,255,255,.18)';
      for (const c of clouds) { c.x -= mv * .2 * c.s; if (c.x < -120) { c.x = W + 60; c.y = DC.rand(60, 320); } cx.beginPath(); cx.ellipse(c.x, c.y, 50 * c.s, 18 * c.s, 0, 0, 7); cx.ellipse(c.x + 30 * c.s, c.y - 10 * c.s, 32 * c.s, 18 * c.s, 0, 0, 7); cx.fill(); }
      cx.fillStyle = '#5A3B9C';
      for (const h of hills) { h.x -= mv * .45; if (h.x < -90) { h.x += 640; h.h = DC.rand(40, 110); } cx.beginPath(); cx.ellipse(h.x, GROUND, 70, h.h, 0, Math.PI, 0); cx.fill(); }
      for (const p of pipes) drawPipe(p);
      for (const b of bubbles) DC.bubble(cx, b.x, b.y + Math.sin(t * 4 + b.x * .05) * 4, b.r);
      cx.fillStyle = '#3B2A70'; cx.fillRect(0, GROUND, W, H - GROUND);
      cx.fillStyle = '#5EE07A'; cx.fillRect(0, GROUND, W, 12);
      cx.fillStyle = '#3FB85C'; const off = (dist % 32);
      for (let x = -off; x < W; x += 32) { cx.beginPath(); cx.moveTo(x, GROUND + 12); cx.lineTo(x + 16, GROUND + 12); cx.lineTo(x + 8, GROUND + 22); cx.fill(); }
      drawJelly(110, jy);
      P.draw(cx);
      cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.font = '700 64px Fredoka, system-ui'; cx.lineWidth = 8; cx.strokeStyle = 'rgba(30,16,60,.7)';
      if (state !== 'ready') { cx.strokeText(score, W / 2, 80); cx.fillStyle = '#fff'; cx.fillText(score, W / 2, 80); }
      if (state === 'ready') {
        cx.font = '700 40px Fredoka, system-ui'; cx.strokeText('Flap Jelly', W / 2, 170); cx.fillStyle = '#FFD34D'; cx.fillText('Flap Jelly', W / 2, 170);
        cx.font = '600 22px Fredoka, system-ui'; cx.fillStyle = '#fff'; cx.globalAlpha = .6 + Math.sin(t * 5) * .4; cx.fillText('Tap or Space to flap', W / 2, H * .6); cx.globalAlpha = 1;
      }
      if (flash) { cx.fillStyle = `rgba(255,255,255,${flash * .6})`; cx.fillRect(0, 0, W, H); }
      cx.restore();
    });
  }
});
