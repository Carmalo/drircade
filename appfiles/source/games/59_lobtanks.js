/* ===== 59 Lob Tanks (inspired by turn-based artillery games) ===== */
DC.register({
  id: 'lobtanks', wide: true, cat: 'action', isNew: true, name: 'Lob Tanks', emoji: '🪖', color: '#8BD45A', tag: 'Aim, mind the wind, boom',
  how: 'Your turn: drag back from your tank to set angle and power, let go to fire. Watch the wind arrow. Shots blow holes in the ground. Beat a bot to face a sharper one.',
  create(api) {
    const W = 960, H = 540, { cx, cv, pt } = api.canvas(W, H, { bg: '#8FD3FF' }), P = api.P, S = DC.sfx;
    let ground, tanks, turn, shell, wind, state, t = 0, aim = null, round = 0, wins = 0, dealt = 0, botErr = 1, msg = '', msgT = 0, wait = 0;
    function newRound() {
      round++; ground = new Float32Array(W); const a = DC.rand(0, 6), b = DC.rand(0, 6), base = DC.rand(330, 380);
      for (let x = 0; x < W; x++) ground[x] = base + Math.sin(x * .006 + a) * 60 + Math.sin(x * .017 + b) * 25 + Math.sin(x * .002) * 40;
      const p1 = DC.randi(80, 220), p2 = DC.randi(W - 220, W - 80);
      tanks = [{ x: p1, hp: 100, ang: -.9, pow: 520, col: window.META ? META.skin().col : '#5CC8FF', me: true }, { x: p2, hp: 100 + round * 10, max: 100 + round * 10, ang: -Math.PI + .9, pow: 520, col: '#FF5D73' }];
      tanks[0].max = 100; turn = 0; shell = null; wind = DC.rand(-60, 60) * (1 + round * .15); state = 'aim'; botErr = Math.max(.15, 1 - round * .15);
      msg = `ROUND ${round}`; msgT = 1.4;
    }
    newRound();
    const gy = x => ground[DC.clamp(Math.round(x), 0, W - 1)];
    const tankY = tk => gy(tk.x) - 10;
    api.on(cv, 'pointerdown', e => { e.preventDefault(); if (state !== 'aim' || turn !== 0) return; aim = pt(e); });
    api.on(cv, 'pointermove', e => { if (!aim) return; const p = pt(e), tk = tanks[0], dx = aim.x - p.x, dy = aim.y - p.y; tk.ang = Math.atan2(Math.min(-5, dy), dx); tk.pow = DC.clamp(Math.hypot(dx, dy) * 4.2, 150, 900); });
    api.on(window, 'pointerup', () => { if (aim && state === 'aim' && turn === 0) { aim = null; fire(tanks[0]); } aim = null; });
    api.on(window, 'keydown', e => { if (state !== 'aim' || turn !== 0) return; const tk = tanks[0]; if (e.code === 'ArrowLeft') tk.ang = Math.max(-Math.PI + .05, tk.ang - .04); if (e.code === 'ArrowRight') tk.ang = Math.min(-.05, tk.ang + .04); if (e.code === 'ArrowUp') tk.pow = Math.min(900, tk.pow + 15); if (e.code === 'ArrowDown') tk.pow = Math.max(150, tk.pow - 15); if (e.code === 'Space') { e.preventDefault(); fire(tk); } });
    function fire(tk) { const y = tankY(tk) - 12; shell = { x: tk.x + Math.cos(tk.ang) * 26, y: y + Math.sin(tk.ang) * 26, vx: Math.cos(tk.ang) * tk.pow, vy: Math.sin(tk.ang) * tk.pow, from: tk, trail: [] }; state = 'fly'; S.bigpop(.5); S.thud(.7); api.shake(3); }
    function simulate(ang, pow, from) { let x = from.x + Math.cos(ang) * 26, y = tankY(from) - 12 + Math.sin(ang) * 26, vx = Math.cos(ang) * pow, vy = Math.sin(ang) * pow; for (let i = 0; i < 600; i++) { vx += wind * .016; vy += 500 * .016; x += vx * .016; y += vy * .016; if (x < 0 || x >= W || y > gy(x)) return x; } return x; }
    function botTurn() {
      const tk = tanks[1], target = tanks[0].x; let best = null, bd = 1e9;
      for (let i = 0; i < 60; i++) { const ang = -Math.PI + DC.rand(.35, 1.3), pow = DC.rand(250, 880), x = simulate(ang, pow, tk), d = Math.abs(x - target); if (d < bd) { bd = d; best = [ang, pow]; } }
      tk.ang = best[0] + DC.rand(-.06, .06) * botErr; tk.pow = best[1] * (1 + DC.rand(-.08, .08) * botErr);
      fire(tk);
    }
    function boom(x, y) {
      const R = 38; S.bigpop(.7); S.thud(.6); api.shake(10); P.burst(x, y, ['#FFD34D', '#FF8A4C', '#5A3B2A', '#fff'], 40, 320);
      for (let i = Math.max(0, Math.floor(x - R)); i < Math.min(W, x + R); i++) { const h = Math.sqrt(R * R - (i - x) ** 2); if (ground[i] < y + h) ground[i] = Math.max(ground[i], y + h); }
      for (const tk of tanks) { const d = Math.hypot(tk.x - x, tankY(tk) - y); if (d < 70) { const dmg = Math.round((1 - d / 70) * 45 + 5); tk.hp = Math.max(0, tk.hp - dmg); P.text(tk.x, tankY(tk) - 40, `-${dmg}`, '#FF5D73', 22); if (!tk.me) { dealt += dmg; api.score(dealt + wins * 200); } } }
    }
    api.loop((dt, now) => {
      t += dt; msgT = Math.max(0, msgT - dt);
      if (state === 'fly' && shell) {
        for (let i = 0; i < 3; i++) {
          const s = dt / 3; shell.vx += wind * s; shell.vy += 500 * s; shell.x += shell.vx * s; shell.y += shell.vy * s;
          shell.trail.push([shell.x, shell.y]); if (shell.trail.length > 40) shell.trail.shift();
          const hitTank = tanks.find(tk => tk !== shell.from && Math.hypot(tk.x - shell.x, tankY(tk) - 8 - shell.y) < 18);
          if (shell.x < -50 || shell.x > W + 50 || shell.y > H + 50) { shell = null; break; }
          if (hitTank || (shell.x >= 0 && shell.x < W && shell.y > gy(shell.x))) { boom(shell.x, shell.y); shell = null; break; }
        }
        if (!shell) {
          state = 'wait'; wait = .9;
          if (tanks[1].hp <= 0) { wins++; S.win(); msg = 'BOT DOWN!'; msgT = 1.6; state = 'next'; wait = 2; api.score(dealt + wins * 200); }
          else if (tanks[0].hp <= 0) { state = 'over'; S.lose(); api.after(1200, () => api.end(dealt + wins * 200, { title: 'Tank down', msg: `Beat ${wins} bot${wins === 1 ? '' : 's'} · ${dealt} damage dealt` })); }
        }
      }
      if (state === 'wait') { wait -= dt; if (wait <= 0) { turn = 1 - turn; wind = DC.clamp(wind + DC.rand(-25, 25), -140, 140); state = 'aim'; if (turn === 1) { wait = .7; state = 'botaim'; } } }
      if (state === 'botaim') { wait -= dt; if (wait <= 0) botTurn(); }
      if (state === 'next') { wait -= dt; if (wait <= 0) newRound(); }
      P.update(dt);
      cx.save(); api.applyShake(cx, dt);
      const sky = cx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#5CB8F0'); sky.addColorStop(1, '#D8F0FF'); cx.fillStyle = sky; cx.fillRect(-10, -10, W + 20, H + 20);
      cx.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 5; i++) { const x = ((i * 230 + t * wind * .3) % (W + 200) + W + 200) % (W + 200) - 100; cx.beginPath(); cx.ellipse(x, 70 + i * 20, 60, 16, 0, 0, 7); cx.ellipse(x + 30, 60 + i * 20, 40, 16, 0, 0, 7); cx.fill(); }
      cx.fillStyle = '#6BBF59'; cx.beginPath(); cx.moveTo(0, H); for (let x = 0; x < W; x += 3) cx.lineTo(x, ground[x]); cx.lineTo(W, H); cx.fill();
      cx.fillStyle = '#8B5A3C'; cx.beginPath(); cx.moveTo(0, H); for (let x = 0; x < W; x += 3) cx.lineTo(x, ground[x] + 14); cx.lineTo(W, H); cx.fill();
      for (const tk of tanks) {
        if (tk.hp <= 0) continue; const y = tankY(tk);
        cx.save(); cx.translate(tk.x, y);
        cx.strokeStyle = '#3B2A70'; cx.lineWidth = 7; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(0, -10); cx.lineTo(Math.cos(tk.ang) * 28, -10 + Math.sin(tk.ang) * 28); cx.stroke();
        cx.fillStyle = DC.shade(tk.col, -.25); DC.rr(cx, -22, -4, 44, 14, 7); cx.fill(); cx.fillStyle = tk.col; DC.rr(cx, -18, -16, 36, 16, 8); cx.fill(); cx.beginPath(); cx.arc(0, -14, 11, Math.PI, 0); cx.fill();
        cx.fillStyle = '#2A1630'; for (let i = -2; i <= 2; i++) { cx.beginPath(); cx.arc(i * 8, 4, 3, 0, 7); cx.fill(); }
        cx.restore();
        cx.fillStyle = 'rgba(0,0,0,.35)'; cx.fillRect(tk.x - 26, y - 46, 52, 7); cx.fillStyle = tk.hp / tk.max < .3 ? '#FF5D73' : '#5EE07A'; cx.fillRect(tk.x - 26, y - 46, 52 * tk.hp / tk.max, 7);
        if (tk.me && window.META) META.drawHat(cx, tk.x, y - 14, 14);
      }
      if (state === 'aim' && turn === 0) { const tk = tanks[0]; let x = tk.x + Math.cos(tk.ang) * 26, y = tankY(tk) - 12 + Math.sin(tk.ang) * 26, vx = Math.cos(tk.ang) * tk.pow, vy = Math.sin(tk.ang) * tk.pow; cx.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 26; i++) { for (let k = 0; k < 3; k++) { vx += wind * .016 * 0; vy += 500 * .016; x += vx * .016; y += vy * .016; } cx.beginPath(); cx.arc(x, y, 3 - i * .08, 0, 7); cx.fill(); } }
      if (shell) { shell.trail.forEach((p, i) => { cx.fillStyle = `rgba(255,255,255,${i / shell.trail.length * .6})`; cx.beginPath(); cx.arc(p[0], p[1], 3, 0, 7); cx.fill(); }); cx.fillStyle = '#1A1030'; cx.beginPath(); cx.arc(shell.x, shell.y, 6, 0, 7); cx.fill(); }
      P.draw(cx);
      cx.fillStyle = 'rgba(26,16,48,.7)'; DC.rr(cx, W / 2 - 90, 14, 180, 40, 12); cx.fill();
      cx.fillStyle = '#fff'; cx.font = '700 15px Fredoka'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('WIND', W / 2, 26);
      const wl = wind / 140 * 60; cx.strokeStyle = '#FFD34D'; cx.lineWidth = 4; cx.beginPath(); cx.moveTo(W / 2 - wl, 42); cx.lineTo(W / 2 + wl, 42); cx.lineTo(W / 2 + wl - Math.sign(wl) * 8, 36); cx.moveTo(W / 2 + wl, 42); cx.lineTo(W / 2 + wl - Math.sign(wl) * 8, 48); cx.stroke();
      cx.textAlign = 'left'; cx.font = '700 20px Fredoka'; cx.fillStyle = '#1A1030'; cx.fillText(`${dealt + wins * 200} pts · Round ${round}`, 16, 32);
      cx.textAlign = 'right'; cx.fillText(turn === 0 && state === 'aim' ? `Your turn · power ${Math.round(tanks[0].pow / 9)}%` : state === 'botaim' || (turn === 1 && state === 'fly') ? 'Bot is aiming…' : '', W - 16, 32);
      if (msgT) { cx.textAlign = 'center'; cx.font = '700 46px Fredoka, system-ui'; cx.globalAlpha = Math.min(1, msgT * 2); cx.lineWidth = 8; cx.strokeStyle = 'rgba(0,0,0,.4)'; cx.strokeText(msg, W / 2, H / 2 - 60); cx.fillStyle = '#FFD34D'; cx.fillText(msg, W / 2, H / 2 - 60); cx.globalAlpha = 1; }
      if (round === 1 && state === 'aim' && turn === 0 && t < 6) { cx.textAlign = 'center'; cx.font = '600 18px Fredoka'; cx.fillStyle = '#1A1030'; cx.fillText('Drag back from anywhere and let go to fire (or arrows + Space)', W / 2, H - 24); }
      cx.restore();
    });
  }
});
