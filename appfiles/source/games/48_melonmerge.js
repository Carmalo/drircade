/* ===== 48 Melon Merge (inspired by fruit-merging drop puzzles) ===== */
DC.register({
  id: 'melonmerge', cat: 'puzzle', isNew: true, name: 'Melon Merge', emoji: '🍉', color: '#FF7A8A', tag: 'Drop fruit, merge into melons',
  how: 'Move with the mouse, your finger or ← →, then tap / Space to drop. Two of the same fruit touching merge into a bigger one. Don\'t let the pile go over the red line.',
  create(api) {
    const W = 480, H = 720, { cx, cv, pt } = api.canvas(W, H, { bg: '#FFF4E0' }), P = api.P, S = DC.sfx;
    const L = 28, R = W - 28, FLOOR = H - 30, LINE = 150;
    const T = [
      { r: 14, c: '#E8344E', e: '🍒' }, { r: 19, c: '#FF5D73', e: '🍓' }, { r: 25, c: '#B98CFF', e: '🍇' }, { r: 31, c: '#FFB347', e: '🍊' },
      { r: 38, c: '#FF8A4C', e: '🍑' }, { r: 46, c: '#FFD34D', e: '🍋' }, { r: 55, c: '#7BD448', e: '🍏' }, { r: 64, c: '#FFC5A8', e: '🍑' },
      { r: 74, c: '#F7E15A', e: '🍍' }, { r: 86, c: '#9BE07A', e: '🍈' }, { r: 100, c: '#3FB85C', e: '🍉' },
    ];
    let balls = [], aimX = W / 2, next = DC.randi(0, 3), cur = DC.randi(0, 3), cool = 0, score = 0, over = false, danger = 0, t = 0, keys = { l: 0, r: 0 }, best = 0;
    api.on(cv, 'pointermove', e => aimX = pt(e).x);
    api.on(cv, 'pointerdown', e => { e.preventDefault(); aimX = pt(e).x; });
    api.on(cv, 'pointerup', e => { aimX = pt(e).x; drop(); });
    api.on(window, 'keydown', e => { if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.l = 1; if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.r = 1; if (e.code === 'Space' || e.code === 'ArrowDown') { e.preventDefault(); drop(); } });
    api.on(window, 'keyup', e => { if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.l = 0; if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.r = 0; });
    function drop() {
      if (over || cool > 0) return; const r = T[cur].r;
      balls.push({ x: DC.clamp(aimX, L + r, R - r), y: 90, vx: 0, vy: 0, k: cur, r, born: t, sq: 0 });
      cur = next; next = DC.randi(0, 4); cool = .45; S.whoosh(1.6);
    }
    function merge(a, b) {
      a.dead = b.dead = true; const k = a.k + 1;
      score += (k + 1) * (k + 2) / 2 * 2; api.score(score); best = Math.max(best, k);
      if (k >= T.length) { S.win(); P.burst((a.x + b.x) / 2, (a.y + b.y) / 2, DC.PALETTE, 60, 400); score += 500; return; }
      const n = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, vx: 0, vy: -60, k, r: T[k].r, born: t, sq: 1 };
      balls.push(n); S.squish(1.8 - k * .1); S.pop(1.4 - k * .06); if (k >= 7) { S.bigpop(.9); api.shake(6); }
      P.burst(n.x, n.y, [T[k].c, '#fff'], 10 + k * 3, 160 + k * 20, { kind: 'blob' });
      P.text(n.x, n.y - n.r, `+${(k + 1) * (k + 2)}`, '#3B2A70', 18 + k);
    }
    api.loop((dt, now) => {
      t += dt; cool = Math.max(0, cool - dt);
      if (keys.l || keys.r) aimX = DC.clamp(aimX + (keys.r - keys.l) * 380 * dt, L, R);
      if (!over) {
        const SUB = 4, h = dt / SUB;
        for (let s = 0; s < SUB; s++) {
          for (const b of balls) { b.vy += 1400 * h; b.x += b.vx * h; b.y += b.vy * h; b.vx *= .995;
            if (b.x - b.r < L) { b.x = L + b.r; b.vx *= -.3; } if (b.x + b.r > R) { b.x = R - b.r; b.vx *= -.3; }
            if (b.y + b.r > FLOOR) { b.y = FLOOR - b.r; if (b.vy > 200) b.sq = .5; b.vy *= -.2; b.vx *= .9; } }
          for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
            const a = balls[i], b = balls[j]; if (a.dead || b.dead) continue;
            const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || .01, m = a.r + b.r;
            if (d < m) {
              if (a.k === b.k) { merge(a, b); continue; }
              const nx = dx / d, ny = dy / d, ov = (m - d), ma = a.r * a.r, mb = b.r * b.r, ta = mb / (ma + mb), tb = ma / (ma + mb);
              a.x -= nx * ov * ta; a.y -= ny * ov * ta; b.x += nx * ov * tb; b.y += ny * ov * tb;
              const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
              if (rv < 0) { const imp = -1.2 * rv; a.vx -= imp * nx * ta; a.vy -= imp * ny * ta; b.vx += imp * nx * tb; b.vy += imp * ny * tb; }
            }
          }
          balls = balls.filter(b => !b.dead);
        }
        const high = balls.some(b => t - b.born > 1.2 && b.y - b.r < LINE);
        danger = high ? danger + dt : Math.max(0, danger - dt * 2);
        if (danger > 2.2) { over = true; S.lose(); api.shake(10); api.after(1000, () => api.end(score, { msg: `Biggest fruit: ${T[Math.min(best, T.length - 1)].e}` })); }
      }
      for (const b of balls) b.sq = Math.max(0, b.sq - dt * 4);
      P.update(dt);
      cx.save(); api.applyShake(cx, dt);
      cx.fillStyle = '#FFF4E0'; cx.fillRect(-10, -10, W + 20, H + 20);
      cx.fillStyle = '#F6DDB4'; DC.rr(cx, L - 12, LINE - 20, R - L + 24, FLOOR - LINE + 32, 22); cx.fill();
      cx.fillStyle = '#FFF9EF'; DC.rr(cx, L, LINE - 20, R - L, FLOOR - LINE + 20, 16); cx.fill();
      cx.strokeStyle = danger > 0 && Math.sin(t * 20) > 0 ? '#FF3B4E' : 'rgba(255,93,115,.45)'; cx.setLineDash([10, 8]); cx.lineWidth = 3; cx.beginPath(); cx.moveTo(L, LINE); cx.lineTo(R, LINE); cx.stroke(); cx.setLineDash([]);
      if (!over) { const r = T[cur].r, x = DC.clamp(aimX, L + r, R - r); cx.strokeStyle = 'rgba(59,42,112,.15)'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(x, 90); cx.lineTo(x, FLOOR); cx.stroke(); drawFruit({ x, y: 90 - (cool > 0 ? 20 * cool : 0), k: cur, r, sq: 0 }); }
      for (const b of balls) drawFruit(b);
      P.draw(cx);
      cx.fillStyle = '#3B2A70'; cx.font = '700 34px Fredoka, system-ui'; cx.textAlign = 'left'; cx.textBaseline = 'middle'; cx.fillText(score, 24, 40);
      cx.textAlign = 'right'; cx.font = '600 15px Fredoka'; cx.fillText('Next', R - 46, 40); drawFruit({ x: R - 16, y: 40, k: next, r: Math.min(18, T[next].r), sq: 0 });
      cx.restore();
      function drawFruit(b) {
        const tt = T[b.k], s = b.sq * .15; cx.save(); cx.translate(b.x, b.y); cx.scale(1 + s, 1 - s);
        const g = cx.createRadialGradient(-b.r * .35, -b.r * .4, b.r * .1, 0, 0, b.r); g.addColorStop(0, DC.shade(tt.c, .45)); g.addColorStop(1, tt.c);
        cx.fillStyle = g; cx.beginPath(); cx.arc(0, 0, b.r, 0, 7); cx.fill();
        cx.strokeStyle = DC.shade(tt.c, -.25); cx.lineWidth = 2; cx.stroke();
        if (b.r > 16) { cx.fillStyle = '#2A1630'; cx.beginPath(); cx.arc(-b.r * .25, -b.r * .05, Math.max(1.5, b.r * .08), 0, 7); cx.arc(b.r * .25, -b.r * .05, Math.max(1.5, b.r * .08), 0, 7); cx.fill(); cx.strokeStyle = '#2A1630'; cx.lineWidth = Math.max(1.2, b.r * .05); cx.beginPath(); cx.arc(0, b.r * .1, b.r * .14, .2, Math.PI - .2); cx.stroke(); }
        cx.fillStyle = 'rgba(255,255,255,.55)'; cx.beginPath(); cx.ellipse(-b.r * .4, -b.r * .45, b.r * .22, b.r * .12, -.6, 0, 7); cx.fill();
        cx.fillStyle = '#4E8F3A'; cx.beginPath(); cx.ellipse(b.r * .15, -b.r * .95, b.r * .22, b.r * .1, -.5, 0, 7); cx.fill();
        cx.restore();
      }
    });
  }
});
