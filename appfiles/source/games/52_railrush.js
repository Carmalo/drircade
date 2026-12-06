/* ===== 52 Rail Rush (inspired by endless 3-lane runner games) ===== */
DC.register({
  id: 'railrush', cat: 'action', isNew: true, name: 'Rail Rush', emoji: '🚇', color: '#FF8A4C', tag: 'Dodge trains, grab coins',
  how: 'Swipe or use the arrows: ← → switch lanes, ↑ jump, ↓ roll. Jump low barriers, roll under high ones, switch lanes to dodge trains. Grab coins and 🧲 magnets.',
  create(api) {
    const W = 480, H = 720, { cx, cv, pt } = api.canvas(W, H, { bg: '#7EC8F5' }), P = api.P, S = DC.sfx;
    const HZ = 190, GY = H - 40, F = 260, LW = 150;
    let lane = 0, lx = 0, jy = 0, jv = 0, roll = 0, speed = 520, dist = 0, coins = 0, objs = [], spawnZ = 900, state = 'ready', t = 0, magnet = 0, deadT = 0, stumble = 0;
    const proj = (lx, z, h = 0) => { const s = F / (z + F); return { x: W / 2 + lx * LW * s, y: HZ + (GY - HZ) * s - h * s, s }; };
    function act(a) {
      if (state === 'dead') return; if (state === 'ready') { state = 'run'; }
      if (a === 'l' && lane > -1) { lane--; S.whoosh(2); } if (a === 'r' && lane < 1) { lane++; S.whoosh(2); }
      if (a === 'u' && jy === 0) { jv = 780; roll = 0; S.boing(1.6); } if (a === 'd') { roll = .6; if (jy > 0) jv = -900; S.whoosh(1.2); }
    }
    api.on(window, 'keydown', e => { const m = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', Space: 'u', ArrowDown: 'd', KeyS: 'd' }[e.code]; if (m) { e.preventDefault(); if (!e.repeat) act(m); } });
    let sw = null;
    api.on(cv, 'pointerdown', e => { e.preventDefault(); sw = pt(e); if (state === 'ready') state = 'run'; });
    api.on(cv, 'pointermove', e => { if (!sw) return; const p = pt(e), dx = p.x - sw.x, dy = p.y - sw.y; if (Math.hypot(dx, dy) > 30) { act(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : (dy > 0 ? 'd' : 'u')); sw = null; } });
    api.on(window, 'pointerup', () => sw = null);
    function spawn(z) {
      const lanes = [-1, 0, 1], busy = new Set(objs.filter(o => o.k === 'train' && o.z + o.len > z - 150).map(o => o.l)), open = lanes.filter(l => !busy.has(l));
      if (!open.length) return; const free = DC.pick(open);
      for (const l of lanes) {
        if (busy.has(l)) continue;
        if (l === free) { for (let i = 0; i < 5; i++) objs.push({ k: 'coin', l, z: z + i * 60, h: 40 }); continue; }
        const q = Math.random();
        if (q < .35) objs.push({ k: 'train', l, z, len: DC.rand(400, 800), col: DC.pick(['#E8524A', '#5CC8FF', '#FFD34D']) });
        else if (q < .6) objs.push({ k: 'low', l, z });
        else if (q < .78) objs.push({ k: 'high', l, z });
        else for (let i = 0; i < 4; i++) objs.push({ k: 'coin', l, z: z + i * 60, h: 110 });
      }
      if (Math.random() < .05) objs.push({ k: 'mag', l: free, z: z + 320, h: 50 });
    }
    function crash() { state = 'dead'; deadT = 0; S.thud(.6); S.buzz(); api.shake(14); P.burst(W / 2 + lx * LW, GY - 60, ['#FF8A4C', '#fff', '#FFD34D'], 40, 320); const sc = Math.floor(dist / 10) + coins * 10; api.after(1100, () => api.end(sc, { title: 'Caught!', msg: `${Math.floor(dist / 10)}m · ${coins} coins` })); }
    api.loop((dt, now) => {
      t += dt;
      if (state === 'run') {
        speed = Math.min(1200, speed + dt * 12); const mv = speed * dt; dist += mv;
        lx = DC.lerp(lx, lane, Math.min(1, dt * 16));
        if (jy > 0 || jv > 0) { jv -= 2600 * dt; jy = Math.max(0, jy + jv * dt); if (jy === 0) jv = 0; }
        roll = Math.max(0, roll - dt); magnet = Math.max(0, magnet - dt); stumble = Math.max(0, stumble - dt);
        for (const o of objs) o.z -= mv;
        spawnZ -= mv; if (spawnZ <= 1800) { spawn(spawnZ + 900); spawnZ += DC.rand(420, 640) * Math.max(.7, 520 / speed + .4); }
        const pl = Math.round(lx);
        for (const o of objs) {
          if (o.got) continue;
          const near = o.k === 'train' ? o.z < 30 && o.z + o.len > -10 : Math.abs(o.z) < 30;
          if (o.k === 'coin' || o.k === 'mag') { const pull = magnet > 0 && o.k === 'coin' && o.z < 400 && o.z > -20; if (pull) { o.l = DC.lerp(o.l, lx, dt * 8); } if ((pull && o.z < 40) || (near && Math.abs(o.l - lx) < .5 && Math.abs(o.h - (jy + 40)) < 80)) { o.got = true; if (o.k === 'coin') { coins++; S.coin(1.4 + (coins % 5) * .05); } else { magnet = 10; S.ding(1.3); P.text(W / 2, 220, '🧲 MAGNET!', '#FF6FA3', 26); } } continue; }
          if (!near || o.l !== pl || Math.abs(lx - pl) > .35) continue;
          if (o.k === 'low' && jy < 40) crash(); else if (o.k === 'high' && roll <= 0) crash(); else if (o.k === 'train') { if (jy > 140 && o.z < 0) {} else crash(); }
          if (state === 'dead') break;
        }
        objs = objs.filter(o => (o.k === 'train' ? o.z + o.len > -80 : o.z > -80) && !o.got);
        api.score(Math.floor(dist / 10) + coins * 10);
      }
      P.update(dt);
      cx.save(); api.applyShake(cx, dt);
      const sky = cx.createLinearGradient(0, 0, 0, HZ); sky.addColorStop(0, '#5CB8F0'); sky.addColorStop(1, '#BDE8FF'); cx.fillStyle = sky; cx.fillRect(-10, -10, W + 20, HZ + 10);
      cx.fillStyle = '#B07A55'; cx.fillRect(-10, HZ, W + 20, H);
      // buildings
      for (let i = 0; i < 9; i++) { const bx = ((i * 70 - dist * .03) % 630 + 630) % 630 - 70, bh = 40 + (i * 37) % 70; cx.fillStyle = i % 2 ? '#8FA8D8' : '#A9B9E0'; cx.fillRect(bx, HZ - bh, 60, bh); }
      // track bed
      const n = proj(-1.9, 2000), f2 = proj(1.9, 2000), a = proj(-1.9, -60), b = proj(1.9, -60);
      cx.fillStyle = '#8C6A50'; cx.beginPath(); cx.moveTo(n.x, n.y); cx.lineTo(f2.x, f2.y); cx.lineTo(b.x, b.y); cx.lineTo(a.x, a.y); cx.fill();
      for (let z = 1600 - (dist % 80); z > -60; z -= 80) { const l = proj(-1.6, z), r = proj(1.6, z); cx.fillStyle = '#6B4A35'; cx.fillRect(l.x, l.y - 3 * l.s, r.x - l.x, 7 * l.s); }
      for (const L of [-1, 0, 1]) for (const side of [-.32, .32]) { const p1 = proj(L + side, 2000), p2 = proj(L + side, -60); cx.strokeStyle = '#C9C6D6'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(p1.x, p1.y); cx.lineTo(p2.x, p2.y); cx.stroke(); }
      // objects far → near
      const draw = objs.slice().sort((a, b) => b.z - a.z);
      for (const o of draw) {
        if (o.z > 2000 || o.z < -80) continue;
        if (o.k === 'train') {
          const zf = Math.max(-60, o.z), zb = Math.min(2000, o.z + o.len), A = proj(o.l - .42, zf), B = proj(o.l + .42, zf), C = proj(o.l + .42, zb), D = proj(o.l - .42, zb), hA = 190 * A.s, hC = 190 * C.s;
          cx.fillStyle = DC.shade(o.col, -.35); cx.beginPath(); cx.moveTo(D.x, D.y - hC); cx.lineTo(C.x, C.y - hC); cx.lineTo(B.x, B.y - hA); cx.lineTo(A.x, A.y - hA); cx.fill();
          cx.fillStyle = DC.shade(o.col, -.15); const side = o.l <= 0 ? [B, C] : [A, D]; cx.beginPath(); cx.moveTo(side[0].x, side[0].y); cx.lineTo(side[1].x, side[1].y); cx.lineTo(side[1].x, side[1].y - hC); cx.lineTo(side[0].x, side[0].y - hA); cx.fill();
          if (o.z > -60) { cx.fillStyle = o.col; cx.fillRect(A.x, A.y - hA, B.x - A.x, hA); cx.fillStyle = '#BDE8FF'; cx.fillRect(A.x + (B.x - A.x) * .15, A.y - hA * .85, (B.x - A.x) * .7, hA * .3); cx.fillStyle = '#FFF6B0'; cx.fillRect(A.x + (B.x - A.x) * .12, A.y - hA * .3, (B.x - A.x) * .16, hA * .1); cx.fillRect(A.x + (B.x - A.x) * .72, A.y - hA * .3, (B.x - A.x) * .16, hA * .1); }
        } else if (o.k === 'low' || o.k === 'high') {
          const A = proj(o.l - .45, o.z), B = proj(o.l + .45, o.z), w = B.x - A.x;
          if (o.k === 'low') { cx.fillStyle = '#FFD34D'; cx.fillRect(A.x, A.y - 60 * A.s, w, 26 * A.s); cx.fillStyle = '#E8524A'; for (let i = 0; i < 4; i++) cx.fillRect(A.x + i * w / 4, A.y - 60 * A.s, w / 8, 26 * A.s); cx.fillStyle = '#555'; cx.fillRect(A.x + 4 * A.s, A.y - 34 * A.s, 6 * A.s, 34 * A.s); cx.fillRect(B.x - 10 * A.s, A.y - 34 * A.s, 6 * A.s, 34 * A.s); }
          else { cx.fillStyle = '#555'; cx.fillRect(A.x, A.y - 170 * A.s, 8 * A.s, 170 * A.s); cx.fillRect(B.x - 8 * A.s, A.y - 170 * A.s, 8 * A.s, 170 * A.s); cx.fillStyle = '#FF6FA3'; cx.fillRect(A.x, A.y - 170 * A.s, w, 40 * A.s); cx.fillStyle = '#fff'; cx.font = `700 ${Math.max(8, 22 * A.s)}px Fredoka`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('ROLL', (A.x + B.x) / 2, A.y - 150 * A.s); }
        } else {
          const p = proj(o.l, o.z, o.h);
          if (o.k === 'coin') { const w = Math.abs(Math.cos(t * 5 + o.z * .01)); cx.fillStyle = '#E0A82E'; cx.beginPath(); cx.ellipse(p.x, p.y, 15 * p.s * w + 2 * p.s, 15 * p.s, 0, 0, 7); cx.fill(); cx.fillStyle = '#FFD34D'; cx.beginPath(); cx.ellipse(p.x, p.y, 11 * p.s * w + 1, 11 * p.s, 0, 0, 7); cx.fill(); }
          else { cx.font = `${30 * p.s}px system-ui`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('🧲', p.x, p.y); }
        }
      }
      // runner
      if (state !== 'dead' || Math.sin(t * 25) > 0) {
        const p = proj(lx, 0), x = p.x, y = GY - jy * .6, rl = roll > 0 && jy === 0;
        cx.fillStyle = 'rgba(0,0,0,.25)'; cx.beginPath(); cx.ellipse(x, GY, 30, 9, 0, 0, 7); cx.fill();
        cx.save(); cx.translate(x, y);
        if (rl) { cx.fillStyle = '#5CC8FF'; cx.beginPath(); cx.arc(0, -24, 24, 0, 7); cx.fill(); cx.fillStyle = '#FFD34D'; cx.beginPath(); cx.arc(0, -24, 24, t * 20, t * 20 + 1.2); cx.lineTo(0, -24); cx.fill(); }
        else {
          const run = state === 'run' && jy === 0 ? Math.sin(t * 22) * 10 : 0;
          cx.fillStyle = '#2B3A67'; cx.fillRect(-14, -36, 10, 36 + run); cx.fillRect(4, -36, 10, 36 - run);
          cx.fillStyle = '#5CC8FF'; DC.rr(cx, -20, -86, 40, 54, 12); cx.fill();
          cx.fillStyle = '#FFE0C8'; cx.beginPath(); cx.arc(0, -100, 17, 0, 7); cx.fill();
          cx.fillStyle = '#FF5D73'; cx.beginPath(); cx.arc(0, -104, 18, Math.PI, 0); cx.fill(); cx.fillRect(-2, -108, 26, 6);
          cx.fillStyle = '#FFD34D'; DC.rr(cx, -24, -82, 10, 34, 5); cx.fill();
        }
        cx.restore();
        if (magnet) { cx.strokeStyle = `rgba(255,111,163,${.4 + Math.sin(t * 10) * .2})`; cx.lineWidth = 3; cx.beginPath(); cx.arc(x, y - 60, 60, 0, 7); cx.stroke(); }
      }
      P.draw(cx);
      cx.fillStyle = '#fff'; cx.strokeStyle = 'rgba(0,0,0,.35)'; cx.lineWidth = 5; cx.font = '700 30px Fredoka, system-ui'; cx.textBaseline = 'middle';
      cx.textAlign = 'left'; const sc = Math.floor(dist / 10) + coins * 10; cx.strokeText(sc, 18, 36); cx.fillText(sc, 18, 36);
      cx.textAlign = 'right'; cx.fillStyle = '#FFD34D'; cx.strokeText(`🪙 ${coins}`, W - 18, 36); cx.fillText(`🪙 ${coins}`, W - 18, 36);
      if (state === 'ready') { cx.textAlign = 'center'; cx.fillStyle = '#fff'; cx.font = '700 24px Fredoka, system-ui'; cx.strokeText('Swipe or arrows to run', W / 2, H / 2 - 60); cx.fillText('Swipe or arrows to run', W / 2, H / 2 - 60); }
      cx.restore();
    });
  }
});
