/* ===== 46 Gulp (inspired by grow-by-eating cell arena games) ===== */
DC.register({
  id: 'gulp', wide: true, cat: 'arcade', isNew: true, name: 'Gulp', emoji: '🟢', color: '#5EE07A', tag: 'Eat smaller blobs, grow huge',
  how: 'Your blob follows the mouse or your finger (WASD / arrows work too). Eat dots and anything smaller than you. Run from bigger blobs. Space for a speed dash (costs a bit of size).',
  create(api) {
    const W = 960, H = 540, { cx, cv, pt } = api.canvas(W, H, { bg: '#F4F1FB' }), P = api.P, S = DC.sfx;
    const WORLD = 3000;
    const NAMES = ['Squishy', 'Blorp', 'Gloop', 'Mochi', 'Bean', 'Noodle', 'Pickle', 'Jelly', 'Dumpling', 'Tofu', 'Sprout', 'Wobble', 'Bubbles', 'Nugget', 'Pudding', 'Zippy', 'Marsh', 'Goo', 'Pebble', 'Muffin'];
    const me = { x: WORLD / 2, y: WORLD / 2, m: 20, col: '#FF6FA3', name: 'You', vx: 0, vy: 0 };
    let food = [], bots = [], cam = { x: me.x, y: me.y, z: 1 }, aim = null, keys = {}, dead = false, peak = 20, t = 0, dash = 0, eatenBots = 0;
    const R = m => Math.sqrt(m) * 4.2;
    for (let i = 0; i < 700; i++) food.push({ x: Math.random() * WORLD, y: Math.random() * WORLD, c: DC.pick(DC.PALETTE) });
    function bot() { const m = DC.rand(10, 60) * (Math.random() < .15 ? 4 : 1); let x, y; do { x = Math.random() * WORLD; y = Math.random() * WORLD; } while (Math.hypot(x - me.x, y - me.y) < 500); bots.push({ x, y, m, col: DC.pick(['#5CC8FF', '#B98CFF', '#FFD34D', '#FF8A4C', '#5EE07A', '#4FD1C5', '#FF5D73']), name: DC.pick(NAMES), tx: x, ty: y, think: 0 }); }
    for (let i = 0; i < 24; i++) bot();
    api.on(cv, 'pointermove', e => { aim = pt(e); });
    api.on(cv, 'pointerdown', e => { e.preventDefault(); aim = pt(e); });
    const KM = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
    api.on(window, 'keydown', e => { if (KM[e.code]) { e.preventDefault(); keys[KM[e.code]] = 1; aim = null; } if (e.code === 'Space') { e.preventDefault(); doDash(); } });
    api.on(window, 'keyup', e => { if (KM[e.code]) keys[KM[e.code]] = 0; });
    api.on(cv, 'dblclick', doDash);
    function doDash() { if (dead || dash > 0 || me.m < 30) return; dash = .35; me.m *= .93; S.whoosh(1.3); }
    const speed = m => 230 * Math.pow(m, -.22) * 2.2;
    function eat(a, b) { a.m += b.m * .85; }
    api.loop((dt, now) => {
      t += dt; dash = Math.max(0, dash - dt);
      if (!dead) {
        let dx = 0, dy = 0;
        if (aim) { dx = (aim.x - W / 2) / 120; dy = (aim.y - H / 2) / 120; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } if (l < .08) { dx = dy = 0; } }
        else { dx = (keys.r || 0) - (keys.l || 0); dy = (keys.d || 0) - (keys.u || 0); const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } }
        const sp = speed(me.m) * (dash ? 2.6 : 1);
        me.x = DC.clamp(me.x + dx * sp * dt, 0, WORLD); me.y = DC.clamp(me.y + dy * sp * dt, 0, WORLD);
        me.m = Math.max(20, me.m - me.m * .0025 * dt * (me.m > 200 ? 2 : 1));
        const r = R(me.m);
        for (const f of food) if (!f.e && Math.abs(f.x - me.x) < r && Math.abs(f.y - me.y) < r && Math.hypot(f.x - me.x, f.y - me.y) < r) { f.e = true; me.m += 1; if (Math.random() < .5) S.pop(1.6 + Math.random() * .5); }
      }
      for (const b of bots) {
        b.think -= dt;
        if (b.think <= 0) {
          b.think = DC.rand(.3, .8);
          let threat = null, prey = null, bd = 1e9, pd = 1e9;
          for (const o of [me, ...bots]) { if (o === b || (o === me && dead)) continue; const d = Math.hypot(o.x - b.x, o.y - b.y); if (d > 600) continue; if (o.m > b.m * 1.15 && d < bd) { bd = d; threat = o; } if (o.m * 1.15 < b.m && d < pd) { pd = d; prey = o; } }
          if (threat && bd < 300) { b.tx = b.x - (threat.x - b.x); b.ty = b.y - (threat.y - b.y); }
          else if (prey) { b.tx = prey.x; b.ty = prey.y; }
          else { let best = null, fd = 1e9; for (let i = 0; i < 30; i++) { const f = food[Math.floor(Math.random() * food.length)]; const d = Math.hypot(f.x - b.x, f.y - b.y); if (!f.e && d < fd) { fd = d; best = f; } } if (best) { b.tx = best.x; b.ty = best.y; } }
        }
        const a = Math.atan2(b.ty - b.y, b.tx - b.x), sp = speed(b.m) * .9;
        b.x = DC.clamp(b.x + Math.cos(a) * sp * dt, 0, WORLD); b.y = DC.clamp(b.y + Math.sin(a) * sp * dt, 0, WORLD);
        b.m = Math.max(10, b.m - b.m * .002 * dt);
        const r = R(b.m); for (const f of food) if (!f.e && Math.abs(f.x - b.x) < r && Math.abs(f.y - b.y) < r) { f.e = true; b.m += 1; }
      }
      // blob vs blob
      const all = dead ? bots : [me, ...bots];
      for (let i = 0; i < all.length; i++) for (let j = 0; j < all.length; j++) {
        const a = all[i], b = all[j]; if (a === b || a.gone || b.gone) continue;
        if (a.m > b.m * 1.15 && Math.hypot(a.x - b.x, a.y - b.y) < R(a.m) - R(b.m) * .4) {
          eat(a, b); b.gone = true;
          if (a === me) { eatenBots++; S.bigpop(1); S.coin(1.2); api.shake(4); P.text(W / 2, H / 2 - R(me.m) * cam.z - 20, `Gulped ${b.name}!`, '#FF6FA3', 22); }
          if (b === me) { dead = true; S.squish(.5); S.lose(); api.shake(14); api.after(1500, () => api.end(Math.round(peak), { title: `${a.name} gulped you`, msg: `Peak size ${Math.round(peak)} · ate ${eatenBots} blobs` })); }
        }
      }
      bots = bots.filter(b => !b.gone); while (bots.length < 24) bot();
      food = food.filter(f => !f.e); while (food.length < 700) food.push({ x: Math.random() * WORLD, y: Math.random() * WORLD, c: DC.pick(DC.PALETTE) });
      if (me.m > peak) { peak = me.m; api.score(Math.round(peak)); }
      // camera
      const tz = DC.clamp(1.25 / Math.pow(me.m / 20, .28), .35, 1.25);
      cam.z = DC.lerp(cam.z, tz, dt * 2); cam.x = DC.lerp(cam.x, me.x, dt * 8); cam.y = DC.lerp(cam.y, me.y, dt * 8);
      P.update(dt);
      // draw
      cx.save(); api.applyShake(cx, dt);
      cx.fillStyle = '#F4F1FB'; cx.fillRect(-10, -10, W + 20, H + 20);
      cx.translate(W / 2, H / 2); cx.scale(cam.z, cam.z); cx.translate(-cam.x, -cam.y);
      const vw = W / 2 / cam.z + 60, vh = H / 2 / cam.z + 60;
      cx.strokeStyle = '#E3DDF2'; cx.lineWidth = 1 / cam.z; const g = 50;
      for (let x = Math.floor((cam.x - vw) / g) * g; x < cam.x + vw; x += g) { cx.beginPath(); cx.moveTo(x, cam.y - vh); cx.lineTo(x, cam.y + vh); cx.stroke(); }
      for (let y = Math.floor((cam.y - vh) / g) * g; y < cam.y + vh; y += g) { cx.beginPath(); cx.moveTo(cam.x - vw, y); cx.lineTo(cam.x + vw, y); cx.stroke(); }
      cx.strokeStyle = '#FF6FA3'; cx.lineWidth = 8; cx.strokeRect(0, 0, WORLD, WORLD);
      for (const f of food) { if (Math.abs(f.x - cam.x) > vw || Math.abs(f.y - cam.y) > vh) continue; cx.fillStyle = f.c; cx.beginPath(); cx.arc(f.x, f.y, 5, 0, 7); cx.fill(); }
      const list = (dead ? bots : [me, ...bots]).slice().sort((a, b) => a.m - b.m);
      for (const b of list) {
        const r = R(b.m); if (Math.abs(b.x - cam.x) > vw + r || Math.abs(b.y - cam.y) > vh + r) continue;
        const wob = Math.sin(t * 5 + b.x * .01) * .03;
        cx.save(); cx.translate(b.x, b.y); cx.scale(1 + wob, 1 - wob);
        cx.fillStyle = DC.shade(b.col, -.2); cx.beginPath(); cx.arc(0, 0, r, 0, 7); cx.fill();
        cx.fillStyle = b.col; cx.beginPath(); cx.arc(0, 0, r - Math.max(3, r * .08), 0, 7); cx.fill();
        cx.fillStyle = 'rgba(255,255,255,.4)'; cx.beginPath(); cx.ellipse(-r * .35, -r * .4, r * .25, r * .14, -.6, 0, 7); cx.fill();
        cx.fillStyle = '#2A1630'; const ex = b === me && aim ? DC.clamp((aim.x - W / 2) / 200, -1, 1) * r * .08 : 0; cx.beginPath(); cx.arc(-r * .22 + ex, -r * .05, r * .09, 0, 7); cx.arc(r * .22 + ex, -r * .05, r * .09, 0, 7); cx.fill();
        cx.restore();
        cx.fillStyle = '#fff'; cx.strokeStyle = 'rgba(42,22,48,.6)'; cx.lineWidth = 4 / cam.z; cx.font = `700 ${Math.max(12, r * .32)}px Fredoka, system-ui`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
        cx.strokeText(b.name, b.x, b.y + r * .38); cx.fillText(b.name, b.x, b.y + r * .38);
      }
      cx.restore();
      P.draw(cx);
      // HUD + mini leaderboard
      cx.fillStyle = '#3B2A70'; cx.font = '700 22px Fredoka, system-ui'; cx.textAlign = 'left'; cx.textBaseline = 'middle'; cx.fillText(`Size ${Math.round(me.m)}`, 16, 28);
      if (dash === 0 && me.m >= 30) { cx.font = '600 14px Fredoka'; cx.fillStyle = '#8C83B8'; cx.fillText('Space / double-tap: dash', 16, 52); }
      const top = (dead ? bots : [me, ...bots]).slice().sort((a, b) => b.m - a.m).slice(0, 6);
      cx.fillStyle = 'rgba(59,42,112,.75)'; DC.rr(cx, W - 190, 12, 178, 30 + top.length * 22, 12); cx.fill();
      cx.fillStyle = '#FFD34D'; cx.font = '700 15px Fredoka'; cx.fillText('Biggest blobs', W - 176, 30);
      top.forEach((b, i) => { cx.fillStyle = b === me ? '#FF8FB8' : '#fff'; cx.font = '600 14px Fredoka'; cx.textAlign = 'left'; cx.fillText(`${i + 1}. ${b.name}`, W - 176, 54 + i * 22); cx.textAlign = 'right'; cx.fillText(Math.round(b.m), W - 24, 54 + i * 22); });
      // minimap
      cx.fillStyle = 'rgba(59,42,112,.25)'; cx.fillRect(W - 110, H - 110, 96, 96); if (!dead) { cx.fillStyle = '#FF6FA3'; cx.beginPath(); cx.arc(W - 110 + me.x / WORLD * 96, H - 110 + me.y / WORLD * 96, 4, 0, 7); cx.fill(); }
    });
  }
});
