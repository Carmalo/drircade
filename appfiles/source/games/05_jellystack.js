/* ===== 05 Jelly Stack ===== */
DC.register({
  id: 'jellystack', name: 'Jelly Stack', emoji: '🟩', color: '#5EE07A', tag: 'Stack wobbly jelly high',
  how: 'Tap (or Space) to drop the sliding jelly. Whatever hangs over gets sliced off. Perfect drops keep it wide!',
  create(api) {
    const W = 420, H = 720, { cx, cv } = api.canvas(W, H, { bg: '#1F1745' }), P = api.P, S = DC.sfx;
    const BH = 34;
    let stack = [{ x: 90, w: 240, y: H - 80, hue: 140, wob: 0 }], cur = null, debris = [], cam = 0, camT = 0, score = 0, perfect = 0, over = false, speed = 190;
    const col = h => `hsl(${h % 360}, 80%, 62%)`;
    function spawn() {
      const top = stack[stack.length - 1], dir = stack.length % 2 ? 1 : -1;
      cur = { x: dir > 0 ? -top.w : W, w: top.w, y: top.y - BH, hue: top.hue + 14, dir, wob: 0 };
      speed = Math.min(420, 190 + stack.length * 8);
    }
    spawn();
    function drop() {
      if (over || !cur) return;
      const top = stack[stack.length - 1];
      const l = Math.max(cur.x, top.x), r = Math.min(cur.x + cur.w, top.x + top.w), overlap = r - l;
      if (overlap <= 0) {
        over = true; debris.push({ ...cur, vy: 0, vx: cur.dir * 60, rot: 0, vr: cur.dir * 2 });
        S.lose(); api.shake(10); cur = null;
        api.after(900, () => api.end(score, { msg: perfect ? `${perfect} perfect drops in a row at the end` : '' }));
        return;
      }
      const off = Math.abs(cur.x - top.x);
      if (off < 6) {
        perfect++; cur.x = top.x;
        if (perfect >= 3) { const grow = Math.min(16, W - 40 - cur.w); cur.x -= grow / 2; cur.w += grow; }
        S.ding(1 + Math.min(perfect, 10) * 0.06); S.squish(1.2 + perfect * 0.03);
        P.ring(cur.x + cur.w / 2, cur.y + BH / 2, '#fff', 20, 260, 0.45);
        P.text(cur.x + cur.w / 2, cur.y - 10, perfect > 1 ? `PERFECT x${perfect}` : 'PERFECT', '#FFD34D', 20);
        P.burst(cur.x + cur.w / 2, cur.y, ['#fff', col(cur.hue)], 18, 220);
      } else {
        perfect = 0;
        const cutL = cur.x < l, cutW = cur.w - overlap;
        debris.push({ x: cutL ? cur.x : r, w: cutW, y: cur.y, hue: cur.hue, vy: -60, vx: cutL ? -80 : 80, rot: 0, vr: cutL ? -3 : 3, wob: 0 });
        cur.x = l; cur.w = overlap;
        S.slice(1); S.squish(0.9 + Math.random() * .2);
        P.burst(cutL ? l : r, cur.y + BH / 2, col(cur.hue), 12, 160, { kind: 'blob' });
      }
      cur.wob = 0.35; top.wob = 0.2;
      stack.push(cur); score++; api.score(score); api.shake(2);
      camT = Math.max(0, (H - 80 - cur.y) - H * 0.45);
      spawn();
    }
    api.on(cv, 'pointerdown', drop);
    api.on(window, 'keydown', e => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); drop(); } });
    api.loop((dt, now) => {
      if (cur && !over) {
        cur.x += cur.dir * speed * dt;
        if (cur.x + cur.w > W + 40 && cur.dir > 0) cur.dir = -1; if (cur.x < -40 && cur.dir < 0) cur.dir = 1;
      }
      cam += (camT - cam) * Math.min(1, dt * 6);
      for (const b of stack) b.wob *= Math.pow(0.02, dt);
      for (const d of debris) { d.vy += 1400 * dt; d.y += d.vy * dt; d.x += d.vx * dt; d.rot += d.vr * dt; }
      debris = debris.filter(d => d.y - cam < H + 200);
      P.update(dt);
      cx.save(); api.applyShake(cx, dt);
      const g = cx.createLinearGradient(0, 0, 0, H); const hh = 260 + score * 3;
      g.addColorStop(0, `hsl(${hh}, 45%, ${18 + Math.min(10, score / 5)}%)`); g.addColorStop(1, '#1F1745');
      cx.fillStyle = g; cx.fillRect(-10, -10, W + 20, H + 20);
      cx.translate(0, cam);
      cx.fillStyle = '#140E28'; cx.fillRect(-10, H - 80 + BH, W + 20, 400);
      const drawB = (b, i) => {
        const w = Math.sin(now * 18 + i) * b.wob;
        DC.jelly(cx, b.x, b.y, b.w, BH, col(b.hue), w * 0.5, 9);
      };
      stack.forEach(drawB);
      if (cur) drawB(cur, 99);
      for (const d of debris) { cx.save(); cx.translate(d.x + d.w / 2, d.y + BH / 2); cx.rotate(d.rot); DC.jelly(cx, -d.w / 2, -BH / 2, d.w, BH, col(d.hue), 0, 9); cx.restore(); }
      P.draw(cx);
      cx.restore();
      cx.fillStyle = '#fff'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.font = '700 64px Fredoka, system-ui'; cx.globalAlpha = .9;
      cx.fillText(score, W / 2, 90); cx.globalAlpha = 1;
      if (score === 0) { cx.font = '500 18px Fredoka, system-ui'; cx.fillStyle = '#C9BFEA'; cx.fillText('Tap to drop', W / 2, 140); }
    });
  }
});
