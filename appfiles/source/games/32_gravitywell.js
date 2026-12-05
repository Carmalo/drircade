/* ===== 32 Gravity Well (sci-fi: slingshot a probe through planets) ===== */
DC.register({
  id: 'gravitywell', wide: true, cat: 'puzzle', isNew: true, name: 'Gravity Well', emoji: '🪐', color: '#FF8A4C', tag: 'Bend your shot around planets',
  how: 'Drag back from your ship and let go to launch the probe. Planets pull it. Hit the beacon to warp to the next system. 3 probes per system, grab stars for bonus.',
  create(api) {
    const W = 960, H = 540, { cx, cv, pt } = api.canvas(W, H, { bg: '#05040d' }), P = api.P, S = DC.sfx;
    const G = 5200, MAXP = 520;
    let lvl = 0, shots, bodies, ship, beacon, stars, probe = null, trail = [], aim = null, mode = 'play', modeT = 0, score = 0, got = 0;
    const field = Array.from({ length: 160 }, () => ({ x: Math.random() * W, y: Math.random() * H, z: Math.random() * 0.8 + 0.2, t: Math.random() * 6 }));
    const PCOL = [['#FF8A4C', '#7a2e10'], ['#5CC8FF', '#103a6a'], ['#B98CFF', '#3a1d6a'], ['#5EE07A', '#13502a'], ['#FFD34D', '#6a4a10'], ['#FF6FA3', '#6a1838']];

    function gen() {
      shots = 3; bodies = []; stars = []; probe = null; trail = []; mode = 'play'; modeT = 0;
      ship = { x: 80, y: DC.rand(140, H - 140) };
      beacon = { x: DC.rand(W - 170, W - 80), y: DC.rand(90, H - 90), r: 26 };
      const n = Math.min(2 + Math.floor(lvl / 1.5), 6);
      let tries = 0;
      while (bodies.length < n && tries++ < 400) {
        const r = DC.rand(22, 52), b = { x: DC.rand(230, W - 220), y: DC.rand(60, H - 60), r, m: r * r * 0.9, col: DC.pick(PCOL), ring: Math.random() < 0.3, spin: DC.rand(0, 6) };
        if (bodies.some(o => Math.hypot(o.x - b.x, o.y - b.y) < o.r + b.r + 70)) continue;
        if (Math.hypot(b.x - beacon.x, b.y - beacon.y) < b.r + 90 || Math.hypot(b.x - ship.x, b.y - ship.y) < b.r + 120) continue;
        bodies.push(b);
      }
      // moons orbiting from level 3
      if (lvl >= 2) bodies.filter(b => b.r > 34).slice(0, 1 + Math.floor(lvl / 4)).forEach(p => bodies.push({ moon: p, orb: p.r + 46, ang: DC.rand(0, 6), w: DC.rand(0.5, 0.9) * DC.pick([-1, 1]), r: 11, m: 160, col: ['#cfd3dc', '#555a66'], x: 0, y: 0 }));
      // black hole from level 5
      if (lvl >= 4 && Math.random() < 0.7) {
        for (let i = 0; i < 60; i++) { const bh = { x: DC.rand(300, W - 260), y: DC.rand(80, H - 80), r: 13, m: 4200, hole: true, col: ['#000', '#000'] }; if (!bodies.some(o => Math.hypot(o.x - bh.x, o.y - bh.y) < o.r + 110) && Math.hypot(bh.x - beacon.x, bh.y - beacon.y) > 150) { bodies.push(bh); break; } }
      }
      for (let i = 0; i < 3; i++) for (let k = 0; k < 40; k++) { const s = { x: DC.rand(220, W - 140), y: DC.rand(50, H - 50), got: false }; if (!bodies.some(o => Math.hypot(o.x - s.x, o.y - s.y) < o.r + 30)) { stars.push(s); break; } }
      placeMoons(0);
      hud();
    }
    function hud() { api.info(`<b>System ${lvl + 1}</b> &nbsp; 🚀 ${'●'.repeat(shots)}${'○'.repeat(3 - shots)} &nbsp; ⭐ ${got}`); api.score(score); }
    function placeMoons(t) { for (const b of bodies) if (b.moon) { const a = b.ang + b.w * t; b.x = b.moon.x + Math.cos(a) * b.orb; b.y = b.moon.y + Math.sin(a) * b.orb; } }
    let simT = 0;
    function accel(x, y) {
      let ax = 0, ay = 0;
      for (const b of bodies) { const dx = b.x - x, dy = b.y - y, d2 = dx * dx + dy * dy + 400, d = Math.sqrt(d2), f = G * b.m / 1000 / d2; ax += dx / d * f; ay += dy / d * f; }
      return [ax, ay];
    }
    function hit(x, y) { for (const b of bodies) if (Math.hypot(b.x - x, b.y - y) < b.r + (b.hole ? 4 : 0)) return b; return null; }
    const launchVel = () => { let dx = aim.sx - aim.x, dy = aim.sy - aim.y; const d = Math.hypot(dx, dy), p = Math.min(d * 3.1, MAXP); return d < 1 ? [0, 0] : [dx / d * p, dy / d * p]; };

    api.on(cv, 'pointerdown', e => {
      DC.audio.get(); if (mode !== 'play' || probe) return; const p = pt(e);
      cv.setPointerCapture?.(e.pointerId); aim = { sx: p.x, sy: p.y, x: p.x, y: p.y }; S.tick(1);
    });
    api.on(cv, 'pointermove', e => { if (!aim) return; const p = pt(e), old = Math.floor(Math.hypot(aim.sx - aim.x, aim.sy - aim.y) / 20); aim.x = p.x; aim.y = p.y; const nw = Math.floor(Math.hypot(aim.sx - aim.x, aim.sy - aim.y) / 20); if (nw !== old && nw < 9) S.tick(0.8 + nw * 0.08); });
    api.on(window, 'pointerup', () => {
      if (!aim) return; const [vx, vy] = launchVel(); const pow = Math.hypot(vx, vy); aim = null;
      if (pow < 60) return;
      probe = { x: ship.x, y: ship.y, vx, vy, t: 0 }; trail = []; shots--; simT = simT || 0; S.whoosh(1.2); S.boing(0.5); P.burst(ship.x, ship.y, '#FFD34D', 14, 180, { up: 0, life: 0.4 }); hud();
    });

    function lose(reason, boom) {
      if (boom) { P.burst(probe.x, probe.y, ['#FF8A4C', '#FFD34D', '#fff'], 34, 300, { up: 0, gravity: 0 }); S.thud(1); S.squish(0.6); api.shake(10); }
      probe = null; if (shots <= 0) { mode = 'over'; modeT = 0; S.lose(); }
    }

    api.loop((dt, now) => {
      modeT += dt; simT += dt; placeMoons(simT); P.update(dt);
      if (mode === 'over' && modeT > 1.1 && !api.ended) api.end(score, { title: 'Lost in space', msg: `Reached system ${lvl + 1} · ${got} stars` });
      if (mode === 'warp' && modeT > 1.3) { lvl++; gen(); }
      if (probe) {
        for (let i = 0; i < 4; i++) {
          const h = dt / 4, [ax, ay] = accel(probe.x, probe.y); probe.vx += ax * h; probe.vy += ay * h; probe.x += probe.vx * h; probe.y += probe.vy * h; probe.t += h;
          const b = hit(probe.x, probe.y); if (b) { lose('crash', !b.hole); if (b.hole) { S.whoosh(0.4); S.zap(0.3); } break; }
          for (const s of stars) if (!s.got && Math.hypot(s.x - probe.x, s.y - probe.y) < 20) { s.got = true; got++; score += 25; S.coin(1.2); P.burst(s.x, s.y, '#FFD34D', 16, 200, { up: 0 }); P.text(s.x, s.y - 16, '+25', '#FFD34D'); hud(); }
          if (Math.hypot(beacon.x - probe.x, beacon.y - probe.y) < beacon.r) {
            const bonus = 100 + shots * 50; score += bonus; mode = 'warp'; modeT = 0; S.win(); P.burst(beacon.x, beacon.y, DC.PALETTE, 60, 400, { up: 0, gravity: 0 }); P.text(beacon.x, beacon.y - 30, `+${bonus}`, '#fff', 28); probe = null; api.record(score); hud(); break;
          }
        }
        if (probe) { trail.push([probe.x, probe.y]); if (trail.length > 140) trail.shift(); if (probe.x < -260 || probe.x > W + 260 || probe.y < -260 || probe.y > H + 260 || probe.t > 14) lose('lost'); }
      }
      // ---- draw ----
      cx.save(); api.applyShake(cx, dt);
      cx.fillStyle = '#05040d'; cx.fillRect(0, 0, W, H);
      const neb = cx.createRadialGradient(W * 0.7, H * 0.3, 20, W * 0.7, H * 0.3, 520); neb.addColorStop(0, 'rgba(120,60,200,.18)'); neb.addColorStop(1, 'rgba(0,0,0,0)'); cx.fillStyle = neb; cx.fillRect(0, 0, W, H);
      for (const s of field) { const tw = 0.5 + Math.sin(now * 2 + s.t) * 0.5; cx.fillStyle = `rgba(255,255,255,${s.z * (0.4 + tw * 0.6)})`; cx.fillRect((s.x - (mode === 'warp' ? modeT * modeT * 1400 * s.z : 0) + W * 4) % W, s.y, s.z * 2, s.z * 2); }
      // gravity contours
      for (const b of bodies) { for (let k = 1; k <= 3; k++) { cx.strokeStyle = `rgba(150,130,255,${0.07 / k})`; cx.lineWidth = 1; cx.beginPath(); cx.arc(b.x, b.y, b.r + k * Math.sqrt(b.m) * 0.9, 0, 7); cx.stroke(); } }
      // beacon
      cx.save(); cx.translate(beacon.x, beacon.y);
      for (let i = 0; i < 3; i++) { cx.strokeStyle = `rgba(94,224,122,${0.8 - i * 0.22})`; cx.lineWidth = 3; cx.beginPath(); cx.arc(0, 0, beacon.r - i * 7 + Math.sin(now * 4 + i) * 2, now * (i % 2 ? -2 : 2), now * (i % 2 ? -2 : 2) + 4.5); cx.stroke(); }
      cx.fillStyle = '#5EE07A'; cx.shadowColor = '#5EE07A'; cx.shadowBlur = 20; cx.beginPath(); cx.arc(0, 0, 5, 0, 7); cx.fill(); cx.restore();
      // stars
      for (const s of stars) if (!s.got) { cx.save(); cx.translate(s.x, s.y); cx.rotate(now); cx.fillStyle = '#FFD34D'; cx.shadowColor = '#FFD34D'; cx.shadowBlur = 12; cx.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 4 : 10, a = i / 10 * Math.PI * 2; cx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } cx.fill(); cx.restore(); }
      // bodies
      for (const b of bodies) {
        if (b.hole) {
          const g = cx.createRadialGradient(b.x, b.y, 4, b.x, b.y, 70); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.2, 'rgba(255,140,60,.55)'); g.addColorStop(0.45, 'rgba(180,60,255,.25)'); g.addColorStop(1, 'rgba(0,0,0,0)');
          cx.fillStyle = g; cx.beginPath(); cx.arc(b.x, b.y, 70, 0, 7); cx.fill();
          cx.save(); cx.translate(b.x, b.y); cx.rotate(now * 1.5); cx.strokeStyle = 'rgba(255,190,120,.7)'; cx.lineWidth = 2; cx.beginPath(); cx.ellipse(0, 0, 34, 10, 0, 0, 7); cx.stroke(); cx.restore();
          cx.fillStyle = '#000'; cx.beginPath(); cx.arc(b.x, b.y, b.r, 0, 7); cx.fill(); continue;
        }
        const gl = cx.createRadialGradient(b.x, b.y, b.r * 0.6, b.x, b.y, b.r * 1.8); gl.addColorStop(0, b.col[0] + '44'); gl.addColorStop(1, b.col[0] + '00'); cx.fillStyle = gl; cx.beginPath(); cx.arc(b.x, b.y, b.r * 1.8, 0, 7); cx.fill();
        const g = cx.createRadialGradient(b.x - b.r * 0.4, b.y - b.r * 0.4, b.r * 0.1, b.x, b.y, b.r); g.addColorStop(0, DC.shade(b.col[0], 0.35)); g.addColorStop(0.6, b.col[0]); g.addColorStop(1, b.col[1]);
        cx.fillStyle = g; cx.beginPath(); cx.arc(b.x, b.y, b.r, 0, 7); cx.fill();
        if (!b.moon) { cx.save(); cx.beginPath(); cx.arc(b.x, b.y, b.r, 0, 7); cx.clip(); cx.strokeStyle = 'rgba(0,0,0,.12)'; cx.lineWidth = b.r * 0.18; for (let i = -2; i <= 2; i++) { cx.beginPath(); cx.moveTo(b.x - b.r, b.y + i * b.r * 0.38 + Math.sin(now * 0.3 + b.spin) * 3); cx.lineTo(b.x + b.r, b.y + i * b.r * 0.38 - Math.sin(now * 0.3 + b.spin) * 3); cx.stroke(); } cx.restore(); }
        if (b.ring) { cx.strokeStyle = 'rgba(255,255,255,.45)'; cx.lineWidth = 3; cx.beginPath(); cx.ellipse(b.x, b.y, b.r * 1.7, b.r * 0.45, -0.35, 0, 7); cx.stroke(); }
      }
      // aim preview
      if (aim && !probe) {
        const [vx, vy] = launchVel(); let x = ship.x, y = ship.y, ux = vx, uy = vy;
        cx.fillStyle = '#fff';
        for (let i = 0; i < 70; i++) { const h = 1 / 60, [ax, ay] = accel(x, y); ux += ax * h; uy += ay * h; x += ux * h; y += uy * h; if (hit(x, y)) break; if (i % 3 === 0) { cx.globalAlpha = 1 - i / 70; cx.beginPath(); cx.arc(x, y, 2.4, 0, 7); cx.fill(); } }
        cx.globalAlpha = 1; cx.strokeStyle = 'rgba(255,211,77,.6)'; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(aim.sx, aim.sy); cx.lineTo(aim.x, aim.y); cx.stroke();
        const pw = Math.min(1, Math.hypot(vx, vy) / MAXP); cx.fillStyle = `hsl(${120 - pw * 120},90%,60%)`; cx.fillRect(ship.x - 30, ship.y + 34, 60 * pw, 5);
      }
      // trail
      if (trail.length > 1) { for (let i = 1; i < trail.length; i++) { cx.strokeStyle = `rgba(255,211,77,${i / trail.length * 0.8})`; cx.lineWidth = 3 * i / trail.length + 0.5; cx.beginPath(); cx.moveTo(trail[i - 1][0], trail[i - 1][1]); cx.lineTo(trail[i][0], trail[i][1]); cx.stroke(); } }
      if (probe) { cx.save(); cx.shadowColor = '#FFD34D'; cx.shadowBlur = 16; cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(probe.x, probe.y, 5, 0, 7); cx.fill(); cx.restore(); }
      // ship
      cx.save(); cx.translate(ship.x, ship.y); const aimA = aim ? Math.atan2(aim.sy - aim.y, aim.sx - aim.x) : 0; cx.rotate(aimA);
      cx.fillStyle = '#e9e4ff'; cx.beginPath(); cx.moveTo(24, 0); cx.lineTo(-14, -15); cx.lineTo(-8, 0); cx.lineTo(-14, 15); cx.closePath(); cx.fill();
      cx.fillStyle = '#5CC8FF'; cx.beginPath(); cx.arc(4, 0, 5, 0, 7); cx.fill();
      cx.fillStyle = `rgba(255,140,60,${0.6 + Math.sin(now * 30) * 0.3})`; cx.beginPath(); cx.moveTo(-10, -5); cx.lineTo(-22 - Math.random() * 6, 0); cx.lineTo(-10, 5); cx.fill(); cx.restore();
      if (!probe && !aim && mode === 'play' && shots === 3) { cx.fillStyle = 'rgba(255,255,255,.55)'; cx.font = '600 16px Fredoka, system-ui'; cx.textAlign = 'center'; cx.fillText('drag back anywhere, let go to launch', W / 2, H - 22); }
      P.draw(cx);
      if (mode === 'warp') { cx.fillStyle = `rgba(255,255,255,${Math.max(0, modeT - 0.8) * 2})`; cx.fillRect(0, 0, W, H); }
      cx.restore();
    });
    gen();
  }
});
