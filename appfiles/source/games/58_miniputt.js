/* ===== 58 Mini Putt (inspired by mini golf games) ===== */
DC.register({
  id: 'miniputt', wide: true, cat: 'puzzle', isNew: true, name: 'Mini Putt', emoji: '⛳', color: '#5EE07A', tag: '9 holes of squishy mini golf',
  how: 'Drag back from the ball and let go to putt. The longer the pull, the harder the hit. Avoid water, sand slows you down, boosters zoom. Fewer strokes = more points.',
  create(api) {
    const W = 960, H = 540, { cx, cv, pt } = api.canvas(W, H, { bg: '#2E7D46' }), P = api.P, S = DC.sfx;
    // each hole: start, cup, par, walls [x,y,w,h], water, sand, boost [x,y,w,h,dx,dy], movers [x,y,w,h,ax,ay,sp]
    const HOLES = [
      { s: [140, 270], c: [820, 270], par: 2, walls: [[420, 180, 30, 180]], water: [], sand: [], boost: [] },
      { s: [120, 420], c: [840, 120], par: 3, walls: [[300, 0, 30, 360], [600, 180, 30, 360]], water: [], sand: [[640, 60, 140, 90]], boost: [] },
      { s: [480, 470], c: [480, 80], par: 2, walls: [[330, 260, 300, 26]], water: [[200, 150, 120, 120], [640, 150, 120, 120]], sand: [], boost: [] },
      { s: [100, 100], c: [860, 440], par: 3, walls: [[0, 200, 700, 26], [260, 340, 700, 26]], water: [], sand: [], boost: [[720, 60, 90, 120, 0, 1]] },
      { s: [130, 270], c: [830, 270], par: 3, walls: [], water: [[380, 120, 200, 300]], sand: [], boost: [[230, 220, 110, 100, 1, 0]] },
      { s: [480, 480], c: [480, 60], par: 3, walls: [], water: [], sand: [[300, 200, 360, 60]], boost: [], mov: [[300, 320, 120, 24, 1, 0, 180], [540, 140, 120, 24, -1, 0, 220]] },
      { s: [100, 450], c: [880, 90], par: 4, walls: [[200, 300, 26, 240], [400, 0, 26, 300], [600, 240, 26, 300], [780, 0, 26, 240]], water: [], sand: [], boost: [] },
      { s: [120, 270], c: [860, 270], par: 3, walls: [[460, 0, 40, 220], [460, 320, 40, 220]], water: [[700, 160, 60, 40], [700, 340, 60, 40]], sand: [[600, 230, 80, 80]], boost: [], mov: [[455, 220, 50, 100, 0, 1, 0]] },
      { s: [100, 100], c: [480, 270], par: 4, walls: [[300, 120, 360, 22], [300, 400, 360, 22], [300, 120, 22, 200], [638, 220, 22, 202]], water: [], sand: [[400, 240, 60, 60]], boost: [[700, 60, 120, 80, 0, 1]] },
    ];
    let hi = 0, ball, strokes = 0, total = 0, points = 0, aim = null, state = 'aim', t = 0, cardT = 0, holeStrokes = [];
    function load() { const h = HOLES[hi]; ball = { x: h.s[0], y: h.s[1], vx: 0, vy: 0, last: [h.s[0], h.s[1]] }; strokes = 0; state = 'aim'; (h.mov || []).forEach(m => m.t = 0); }
    load();
    const rects = () => { const h = HOLES[hi]; return [...h.walls, ...(h.mov || []).map(m => movPos(m))]; };
    function movPos(m) { const o = Math.sin((m.t || 0) * (m[6] || 0) / 120) * 120; return [m[0] + o * m[4], m[1] + o * m[5], m[2], m[3]]; }
    const inR = (x, y, r) => x > r[0] && x < r[0] + r[2] && y > r[1] && y < r[1] + r[3];
    api.on(cv, 'pointerdown', e => { e.preventDefault(); if (state !== 'aim') return; const p = pt(e); aim = { x: p.x, y: p.y, cx: p.x, cy: p.y }; });
    api.on(cv, 'pointermove', e => { if (aim) { const p = pt(e); aim.cx = p.x; aim.cy = p.y; } });
    api.on(window, 'pointerup', () => {
      if (!aim || state !== 'aim') { aim = null; return; }
      const dx = aim.x - aim.cx, dy = aim.y - aim.cy, l = Math.hypot(dx, dy); aim = null;
      if (l < 8) return; const pow = Math.min(l, 220) * 3.6; ball.vx = dx / l * pow; ball.vy = dy / l * pow; ball.last = [ball.x, ball.y]; strokes++; state = 'roll'; S.click(.8); S.thud(1.4);
    });
    function holeDone() {
      const h = HOLES[hi], pts = Math.max(0, (h.par + 3 - strokes) * 10) + (strokes === 1 ? 50 : 0); points += pts; total += strokes; holeStrokes.push(strokes); api.score(points);
      const name = strokes === 1 ? 'HOLE IN ONE!' : strokes <= h.par - 2 ? 'EAGLE!' : strokes === h.par - 1 ? 'BIRDIE!' : strokes === h.par ? 'PAR' : strokes === h.par + 1 ? 'BOGEY' : `+${strokes - h.par}`;
      state = 'sunk'; cardT = 0; S.win(); if (strokes <= h.par) P.burst(h.c[0], h.c[1], DC.PALETTE, 50, 320); P.text(W / 2, H / 2 - 40, name, '#FFD34D', 48);
      api.after(1800, () => { hi++; if (hi >= HOLES.length) { state = 'done'; api.end(points, { title: 'Round done! ⛳', msg: `${total} strokes over 9 holes (par ${HOLES.reduce((a, h) => a + h.par, 0)})` }); } else load(); });
    }
    api.loop((dt, now) => {
      t += dt; const h = HOLES[hi] || HOLES[HOLES.length - 1]; (h.mov || []).forEach(m => m.t = (m.t || 0) + dt);
      if (state === 'roll') {
        const steps = 6;
        for (let i = 0; i < steps; i++) {
          const sdt = dt / steps; ball.x += ball.vx * sdt; ball.y += ball.vy * sdt;
          let fr = .978; for (const r of h.sand) if (inR(ball.x, ball.y, r)) fr = .94;
          for (const b of h.boost) if (inR(ball.x, ball.y, b)) { ball.vx += b[4] * 1400 * sdt; ball.vy += b[5] * 1400 * sdt; }
          ball.vx *= Math.pow(fr, sdt * 60); ball.vy *= Math.pow(fr, sdt * 60);
          if (ball.x < 30) { ball.x = 30; ball.vx *= -.8; S.tick(1.3); } if (ball.x > W - 30) { ball.x = W - 30; ball.vx *= -.8; S.tick(1.3); } if (ball.y < 30) { ball.y = 30; ball.vy *= -.8; S.tick(1.3); } if (ball.y > H - 30) { ball.y = H - 30; ball.vy *= -.8; S.tick(1.3); }
          for (const r of rects()) { const nx = DC.clamp(ball.x, r[0], r[0] + r[2]), ny = DC.clamp(ball.y, r[1], r[1] + r[3]), dx = ball.x - nx, dy = ball.y - ny, d = Math.hypot(dx, dy); if (d < 10 && d > 0) { const ux = dx / d, uy = dy / d; ball.x = nx + ux * 10; ball.y = ny + uy * 10; const v = ball.vx * ux + ball.vy * uy; if (v < 0) { ball.vx -= 1.8 * v * ux; ball.vy -= 1.8 * v * uy; S.tick(1.1); } } }
          for (const w of h.water) if (inR(ball.x, ball.y, w)) { S.splash(1); P.burst(ball.x, ball.y, ['#BDE8FF', '#5CC8FF'], 16, 180); strokes++; ball.x = ball.last[0]; ball.y = ball.last[1]; ball.vx = ball.vy = 0; P.text(ball.x, ball.y - 30, '+1 SPLASH', '#5CC8FF', 18); break; }
          const dc = Math.hypot(ball.x - h.c[0], ball.y - h.c[1]), sp = Math.hypot(ball.vx, ball.vy);
          if (dc < 16 && sp < 650) { ball.x = h.c[0]; ball.y = h.c[1]; ball.vx = ball.vy = 0; S.coin(1); holeDone(); break; }
          if (dc < 40 && sp < 300) { ball.vx += (h.c[0] - ball.x) * 3 * sdt; ball.vy += (h.c[1] - ball.y) * 3 * sdt; }
        }
        if (state === 'roll' && Math.hypot(ball.vx, ball.vy) < 12) { ball.vx = ball.vy = 0; state = 'aim'; }
      }
      P.update(dt);
      cx.save(); api.applyShake(cx, dt);
      cx.fillStyle = '#245F36'; cx.fillRect(-10, -10, W + 20, H + 20);
      cx.fillStyle = '#5EC26A'; DC.rr(cx, 20, 20, W - 40, H - 40, 26); cx.fill();
      cx.fillStyle = 'rgba(255,255,255,.05)'; for (let x = 20; x < W - 20; x += 60) cx.fillRect(x, 20, 30, H - 40);
      for (const s of h.sand) { cx.fillStyle = '#F2D88A'; DC.rr(cx, ...s, 20); cx.fill(); cx.fillStyle = 'rgba(0,0,0,.05)'; for (let i = 0; i < 20; i++) cx.fillRect(s[0] + (i * 37) % s[2], s[1] + (i * 23) % s[3], 2, 2); }
      for (const w of h.water) { cx.fillStyle = '#4FB5F0'; DC.rr(cx, ...w, 16); cx.fill(); cx.strokeStyle = 'rgba(255,255,255,.35)'; cx.lineWidth = 2; for (let i = 0; i < 3; i++) { cx.beginPath(); cx.moveTo(w[0] + 12, w[1] + 20 + i * w[3] / 3 + Math.sin(t * 2 + i) * 3); cx.quadraticCurveTo(w[0] + w[2] / 2, w[1] + 12 + i * w[3] / 3, w[0] + w[2] - 12, w[1] + 20 + i * w[3] / 3); cx.stroke(); } }
      for (const b of h.boost) { cx.fillStyle = 'rgba(255,211,77,.35)'; DC.rr(cx, b[0], b[1], b[2], b[3], 10); cx.fill(); cx.fillStyle = '#FFD34D'; cx.font = '700 26px Fredoka'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; const ch = b[4] > 0 ? '»' : b[4] < 0 ? '«' : b[5] > 0 ? '⌄' : '⌃'; cx.fillText(ch, b[0] + b[2] / 2 + (b[4] * ((t * 40) % 20)), b[1] + b[3] / 2 + (b[5] * ((t * 40) % 20))); }
      for (const r of rects()) { cx.fillStyle = '#7A4E2D'; DC.rr(cx, r[0], r[1] + 4, r[2], r[3], 6); cx.fill(); cx.fillStyle = '#B07A4A'; DC.rr(cx, r[0], r[1], r[2], r[3], 6); cx.fill(); }
      cx.fillStyle = '#1A3A22'; cx.beginPath(); cx.arc(h.c[0], h.c[1], 15, 0, 7); cx.fill();
      cx.strokeStyle = '#eee'; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(h.c[0], h.c[1]); cx.lineTo(h.c[0], h.c[1] - 60); cx.stroke(); cx.fillStyle = '#FF5D73'; cx.beginPath(); cx.moveTo(h.c[0], h.c[1] - 60); cx.lineTo(h.c[0] + 30 + Math.sin(t * 4) * 3, h.c[1] - 50); cx.lineTo(h.c[0], h.c[1] - 40); cx.fill();
      if (aim) { const dx = aim.x - aim.cx, dy = aim.y - aim.cy, l = Math.min(220, Math.hypot(dx, dy)), a = Math.atan2(dy, dx); cx.strokeStyle = `hsl(${120 - l / 220 * 120},90%,60%)`; cx.lineWidth = 5; cx.setLineDash([8, 8]); cx.beginPath(); cx.moveTo(ball.x, ball.y); cx.lineTo(ball.x + Math.cos(a) * l * 1.2, ball.y + Math.sin(a) * l * 1.2); cx.stroke(); cx.setLineDash([]); }
      if (state !== 'sunk' && state !== 'done') { cx.fillStyle = 'rgba(0,0,0,.25)'; cx.beginPath(); cx.ellipse(ball.x + 2, ball.y + 4, 10, 6, 0, 0, 7); cx.fill(); cx.fillStyle = window.META ? META.skin().col : '#fff'; cx.beginPath(); cx.arc(ball.x, ball.y, 10, 0, 7); cx.fill(); cx.fillStyle = 'rgba(255,255,255,.7)'; cx.beginPath(); cx.arc(ball.x - 3, ball.y - 3, 3.5, 0, 7); cx.fill(); }
      P.draw(cx);
      cx.fillStyle = 'rgba(26,16,48,.6)'; DC.rr(cx, W / 2 - 170, 26, 340, 36, 12); cx.fill();
      cx.fillStyle = '#fff'; cx.font = '700 18px Fredoka, system-ui'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.fillText(`Hole ${Math.min(hi + 1, 9)}/9 · Par ${h.par} · Strokes ${strokes} · ${points} pts`, W / 2, 44);
      if (hi === 0 && strokes === 0 && state === 'aim') { cx.font = '600 18px Fredoka'; cx.fillText('Drag back from anywhere and let go to putt', W / 2, H - 46); }
      cx.restore();
    });
  }
});
