/* ===== 10 Squishy Snake ===== */
DC.register({
  id: 'snake', name: 'Squishy Snake', emoji: '🐍', color: '#5EE07A', tag: 'Jelly snake, juicy fruit',
  how: 'Arrows / WASD or swipe to steer. Eat jelly fruit to grow. Golden fruit is worth 5. Don\'t hit the walls or yourself.',
  create(api) {
    const N = 18, CS = 32, W = N * CS, H = N * CS, { cx, cv, pt } = api.canvas(W, H, { bg: '#16301F' }), P = api.P, S = DC.sfx;
    let snake = [{ x: 6, y: 9 }, { x: 5, y: 9 }, { x: 4, y: 9 }], dir = { x: 1, y: 0 }, queue = [], food = null, score = 0, tick = 0, rate = 0.13, dead = false, started = false, eatT = 0, prevSnake = null, wob = 0;
    const FRUIT = [['#FF5D73', '🍓'], ['#FFB020', '🍊'], ['#B98CFF', '🍇'], ['#5CC8FF', '🫐']];
    function place() {
      let p; do { p = { x: DC.randi(0, N - 1), y: DC.randi(0, N - 1) }; } while (snake.some(s => s.x === p.x && s.y === p.y));
      const gold = Math.random() < 0.12; food = { ...p, gold, c: gold ? ['#FFD34D', '⭐'] : DC.pick(FRUIT), t: 0 };
    }
    place(); prevSnake = snake.map(s => ({ ...s }));
    function turn(x, y) {
      started = true;
      const last = queue.length ? queue[queue.length - 1] : dir;
      if (last.x === -x && last.y === -y) return; if (last.x === x && last.y === y) return;
      if (queue.length < 3) { queue.push({ x, y }); S.tick(1.2); }
    }
    const KM = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
    api.on(window, 'keydown', e => { const d = KM[e.code]; if (d) { e.preventDefault(); turn(...d); } });
    let sw = null;
    api.on(cv, 'pointerdown', e => { sw = pt(e); started = true; });
    api.on(cv, 'pointermove', e => { if (!sw) return; const p = pt(e), dx = p.x - sw.x, dy = p.y - sw.y; if (Math.hypot(dx, dy) > 24) { Math.abs(dx) > Math.abs(dy) ? turn(Math.sign(dx), 0) : turn(0, Math.sign(dy)); sw = p; } });
    api.on(window, 'pointerup', () => sw = null);
    function stepSnake() {
      if (queue.length) dir = queue.shift();
      prevSnake = snake.map(s => ({ ...s }));
      const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
      if (head.x < 0 || head.y < 0 || head.x >= N || head.y >= N || snake.slice(0, -1).some(s => s.x === head.x && s.y === head.y)) {
        dead = true; S.buzz(); S.squish(0.6); api.shake(10);
        snake.forEach((s, i) => api.after(i * 35, () => { P.burst(s.x * CS + CS / 2, s.y * CS + CS / 2, ['#5EE07A', '#2FA84F'], 6, 160, { kind: 'blob' }); S.pop(1.4 - i * 0.02); }));
        api.after(snake.length * 35 + 600, () => api.end(score, { msg: `Length ${snake.length}` }));
        return;
      }
      snake.unshift(head);
      if (head.x === food.x && head.y === food.y) {
        const pts = food.gold ? 5 : 1; score += pts; api.score(score);
        (food.gold ? S.coin : S.squish)(1 + Math.min(score, 40) * 0.015);
        P.burst(head.x * CS + CS / 2, head.y * CS + CS / 2, [food.c[0], '#fff'], 18, 220, { kind: 'blob' });
        P.text(head.x * CS + CS / 2, head.y * CS - 6, '+' + pts, '#fff', 20);
        eatT = 1; wob = 1; api.shake(3);
        if (food.gold) { snake.push({ ...snake[snake.length - 1] }); snake.push({ ...snake[snake.length - 1] }); }
        rate = Math.max(0.065, 0.13 - score * 0.0018);
        place();
      } else snake.pop();
    }
    api.loop((dt, now) => {
      if (started && !dead) { tick += dt; while (tick >= rate && !dead) { tick -= rate; stepSnake(); } }
      const k = started && !dead ? Math.min(1, tick / rate) : 1;
      eatT = Math.max(0, eatT - dt * 4); wob = Math.max(0, wob - dt * 3); food.t += dt;
      P.update(dt);
      cx.save(); api.applyShake(cx, dt);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { cx.fillStyle = (x + y) % 2 ? '#1B3A26' : '#183421'; cx.fillRect(x * CS, y * CS, CS, CS); }
      // food
      const fb = 1 + Math.sin(food.t * 6) * 0.08;
      cx.save(); cx.translate(food.x * CS + CS / 2, food.y * CS + CS / 2); cx.scale(fb, 2 - fb);
      cx.fillStyle = 'rgba(0,0,0,.25)'; cx.beginPath(); cx.ellipse(2, 10, 11, 4, 0, 0, 7); cx.fill();
      cx.font = '24px system-ui'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(food.c[1], 0, 0); cx.restore();
      // snake (interpolated)
      if (!dead || true) {
        const segs = snake.map((s, i) => { const p = prevSnake[i] || prevSnake[prevSnake.length - 1] || s; return { x: (p.x + (s.x - p.x) * k) * CS + CS / 2, y: (p.y + (s.y - p.y) * k) * CS + CS / 2 }; });
        if (!dead) for (let i = segs.length - 1; i >= 0; i--) {
          const s = segs[i], t = i / Math.max(1, segs.length - 1), r = CS * (0.46 - t * 0.12) * (1 + Math.sin(now * 10 - i * 0.6) * 0.04 * (1 + wob * 3));
          cx.fillStyle = 'rgba(0,0,0,.2)'; cx.beginPath(); cx.arc(s.x + 2, s.y + 4, r, 0, 7); cx.fill();
          cx.fillStyle = `hsl(${135 - t * 25}, 70%, ${58 - t * 14}%)`; cx.beginPath(); cx.arc(s.x, s.y, r, 0, 7); cx.fill();
          cx.fillStyle = 'rgba(255,255,255,.35)'; cx.beginPath(); cx.ellipse(s.x - r * .3, s.y - r * .35, r * .35, r * .2, -0.5, 0, 7); cx.fill();
        }
        if (!dead) {
          const h = segs[0], ex = dir.y * 7, ey = dir.x * 7, ahead = 4;
          for (const sgn of [-1, 1]) {
            cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(h.x + ex * sgn + dir.x * ahead, h.y - ey * sgn + dir.y * ahead, 5.5, 0, 7); cx.fill();
            cx.fillStyle = '#132A1B'; cx.beginPath(); cx.arc(h.x + ex * sgn + dir.x * (ahead + 2), h.y - ey * sgn + dir.y * (ahead + 2), 3, 0, 7); cx.fill();
          }
          if (eatT > 0) { cx.fillStyle = '#FF6FA3'; cx.beginPath(); cx.arc(h.x + dir.x * 12, h.y + dir.y * 12, 4 * eatT, 0, 7); cx.fill(); }
        }
      }
      P.draw(cx);
      if (!started) { cx.fillStyle = 'rgba(0,0,0,.35)'; cx.fillRect(0, H / 2 - 40, W, 80); cx.fillStyle = '#fff'; cx.font = '700 24px Fredoka, system-ui'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('Arrow keys or swipe to start', W / 2, H / 2); }
      cx.restore();
    });
  }
});
