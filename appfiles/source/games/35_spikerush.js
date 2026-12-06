/* ===== 35 Spike Rush (inspired by rhythm auto-runner platformers) ===== */
DC.register({
  id: 'spikerush', wide: true, cat: 'action', isNew: true, name: 'Spike Rush', emoji: '🟨', color: '#FFD34D', tag: 'Jump to the beat, dodge spikes',
  how: 'Your cube runs on its own. Tap, click, Space or ↑ to jump. Hold to keep bouncing. Yellow pads launch you, pink rings give a mid-air jump. Don\'t touch spikes or block sides.',
  create(api) {
    const W = 960, H = 540, { cx, cv } = api.canvas(W, H, { bg: '#120a2e' }), P = api.P, S = DC.sfx;
    const FLOOR = H - 110, SZ = 40, GRAV = 3300, JUMP = -930, PX = 240;
    let objs, px, y, vy, rot, onGround, hold, speed, state, att = DC.store.get('spikerush_att', 0), best = DC.best('spikerush') || 0, beatT = 0, beat = 0, pulse = 0, hue = 260, genX, trail, deadT, usedOrb;
    const stars = Array.from({ length: 80 }, () => ({ x: Math.random() * W, y: Math.random() * FLOOR, z: DC.rand(.2, 1) }));

    function reset() {
      objs = []; px = 0; y = FLOOR - SZ; vy = 0; rot = 0; onGround = true; speed = 430; state = 'ready'; genX = 900; trail = []; deadT = 0; usedOrb = new Set();
      while (genX < 3000) gen();
      api.score(0);
    }
    // pattern builders: each returns width used
    const PAT = [
      x => { spike(x); return 260; },
      x => { spike(x); spike(x + 40); return 320; },
      x => { spike(x); spike(x + 40); spike(x + 80); return 380; },
      x => { block(x, 1, 3); spike(x + 160); return 360; },
      x => { block(x, 1, 2); block(x + 200, 2, 2); block(x + 400, 3, 2); spike(x + 160, 0); spike(x + 360, 0); return 620; },
      x => { pad(x); block(x + 230, 4, 3); spike(x + 100); spike(x + 140); return 520; },
      x => { spike(x); spike(x + 40); orb(x + 130, 3.4); spike(x + 160); spike(x + 200); spike(x + 240); return 480; },
      x => { block(x, 2, 6); spike(x + 80, 2); spike(x + 200, 2); return 420; },
      x => { block(x, 1, 1); spike(x + 40); spike(x + 80); block(x + 200, 1, 1); return 380; },
      x => { pad(x); spike(x + 60); spike(x + 100); spike(x + 140); spike(x + 180); spike(x + 220); return 440; },
    ];
    function spike(x, lvl = 0) { objs.push({ k: 's', x, y: FLOOR - lvl * SZ }); }
    function block(x, h, w) { for (let i = 0; i < w; i++) objs.push({ k: 'b', x: x + i * SZ, y: FLOOR - h * SZ, h: h * SZ, top: i === 0 ? 1 : 0 }); }
    function pad(x) { objs.push({ k: 'p', x, y: FLOOR }); }
    function orb(x, lvl) { objs.push({ k: 'o', x, y: FLOOR - lvl * SZ, id: Math.random() }); }
    function gen() {
      const diff = Math.min(PAT.length, 3 + Math.floor(genX / 2500));
      const w = DC.pick(PAT.slice(0, diff))(genX);
      genX += w + DC.rand(80, 200) * Math.max(.5, 1 - genX / 40000);
    }
    function jump(v = JUMP) { vy = v; onGround = false; S.boing(2.2); P.burst(PX, y + SZ, '#FFE58A', 6, 120, { up: 0, life: .3, size: 3 }); }
    function press(on) {
      hold = on; if (!on) return;
      if (state === 'ready') { state = 'run'; att++; DC.store.set('spikerush_att', att); }
      if (state !== 'run') return;
      if (onGround) jump();
      else for (const o of objs) if (o.k === 'o' && !usedOrb.has(o.id) && Math.abs(o.x - (px + PX)) < 50 && Math.abs(o.y - (y + SZ / 2)) < 60) { usedOrb.add(o.id); jump(JUMP * .95); S.zap(2); P.ring(o.x - px, o.y, '#FF6FA3', 16, 180, .4); break; }
    }
    api.on(cv, 'pointerdown', e => { e.preventDefault(); press(true); });
    api.on(window, 'pointerup', () => press(false));
    api.on(window, 'keydown', e => { if ((e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') && !e.repeat) { e.preventDefault(); press(true); } });
    api.on(window, 'keyup', e => { if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') press(false); });

    function die() {
      state = 'dead'; deadT = 0; S.bigpop(.6); S.buzz(); api.shake(16);
      P.burst(PX + SZ / 2, y + SZ / 2, ['#FFD34D', '#FF8A4C', '#fff', '#5CC8FF'], 50, 420, { kind: 'sq', size: 7 });
      const m = Math.floor(px / 50);
      api.after(900, () => api.end(m, { msg: `Attempt ${att} · ${m >= best && m > 0 ? 'new furthest run!' : 'tap Play again for instant retry'}` }));
    }
    reset();
    api.loop((dt, now) => {
      pulse = Math.max(0, pulse - dt * 4);
      if (state === 'run') {
        speed = Math.min(640, 430 + px / 120);
        beatT += dt; const spb = 60 / 128 / 2;
        if (beatT > spb) { beatT -= spb; beat++; if (beat % 2 === 0) { S.thud(.9); pulse = 1; } else S.tick(.8); if (beat % 8 === 4) S.zap(.6); }
        px += speed * dt; if (Math.floor(px / 50) % 5 === 0) api.score(Math.floor(px / 50));
        while (genX < px + 2400) gen();
        objs = objs.filter(o => o.x > px - 200);
        if (hold && onGround) jump();
        vy += GRAV * dt; const ny = y + vy * dt; let landed = false;
        const L = px + PX, R = L + SZ;
        for (const o of objs) {
          if (o.x > R + 10 || o.x + SZ < L - 10) continue;
          if (o.k === 'b') {
            const top = o.y;
            if (vy >= 0 && y + SZ <= top + 6 && ny + SZ >= top && R > o.x + 2 && L < o.x + SZ - 2) { landed = true; y = top - SZ; }
          }
        }
        if (!landed) y = ny;
        if (y + SZ >= FLOOR) { y = FLOOR - SZ; landed = true; }
        if (landed) { if (!onGround) { P.burst(PX + SZ / 2, y + SZ, '#8C7CFF', 5, 90, { up: 20, life: .25, size: 3 }); } onGround = true; vy = 0; rot = Math.round(rot / (Math.PI / 2)) * (Math.PI / 2); }
        else { onGround = false; rot += dt * 7.2; }
        for (const o of objs) {
          if (o.x > R + 10 || o.x + SZ < L - 10) continue;
          if (o.k === 's') { if (L + 10 < o.x + SZ - 12 && R - 10 > o.x + 12 && y + SZ - 4 > o.y - SZ + 14 && y < o.y) { die(); break; } }
          else if (o.k === 'b') { if (L + 4 < o.x + SZ && R - 4 > o.x && y + SZ - 8 > o.y && y + 6 < o.y + o.h) { die(); break; } }
          else if (o.k === 'p') { if (onGround && R > o.x && L < o.x + SZ && y + SZ >= FLOOR - 2) { jump(-1350); S.boing(1.2); P.ring(o.x - px + 20, FLOOR - 4, '#FFD34D', 10, 200, .4); } }
        }
        trail.push({ x: L, y: y + SZ / 2 }); if (trail.length > 14) trail.shift();
        hue = (hue + dt * 8) % 360;
      } else if (state === 'dead') deadT += dt;
      P.update(dt);
      // ---- draw ----
      cx.save(); api.applyShake(cx, dt);
      const bg = cx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, `hsl(${hue},70%,${14 + pulse * 5}%)`); bg.addColorStop(1, `hsl(${(hue + 40) % 360},70%,${24 + pulse * 6}%)`);
      cx.fillStyle = bg; cx.fillRect(-10, -10, W + 20, H + 20);
      for (const s of stars) { const x = ((s.x - px * s.z * .2) % W + W) % W; cx.fillStyle = `rgba(255,255,255,${.25 * s.z + pulse * .2})`; cx.fillRect(x, s.y, 2 * s.z + 1, 2 * s.z + 1); }
      // big background squares
      cx.fillStyle = `hsla(${hue},80%,70%,.06)`;
      for (let i = 0; i < 8; i++) { const x = ((i * 180 - px * .35) % (W + 180) + W + 180) % (W + 180) - 90, s = 90 + (i % 3) * 30; cx.save(); cx.translate(x, 170 + (i % 4) * 50); cx.rotate(i + px * .001); cx.fillRect(-s / 2, -s / 2, s, s); cx.restore(); }
      // floor
      cx.fillStyle = `hsl(${hue},60%,18%)`; cx.fillRect(0, FLOOR, W, H - FLOOR);
      cx.fillStyle = '#fff'; cx.fillRect(0, FLOOR, W, 3);
      cx.strokeStyle = 'rgba(255,255,255,.08)'; cx.lineWidth = 2;
      for (let x = -(px % 80); x < W; x += 80) { cx.beginPath(); cx.moveTo(x, FLOOR); cx.lineTo(x - 40, H); cx.stroke(); }
      // objects
      for (const o of objs) {
        const x = o.x - px; if (x < -60 || x > W + 60) continue;
        if (o.k === 's') {
          cx.fillStyle = '#0d0820'; cx.beginPath(); cx.moveTo(x + 2, o.y); cx.lineTo(x + SZ / 2, o.y - SZ + 2); cx.lineTo(x + SZ - 2, o.y); cx.closePath(); cx.fill();
          cx.strokeStyle = '#fff'; cx.lineWidth = 2.5; cx.stroke();
        } else if (o.k === 'b') {
          cx.fillStyle = '#0d0820'; cx.fillRect(x, o.y, SZ, o.h); cx.strokeStyle = 'rgba(255,255,255,.85)'; cx.lineWidth = 2.5; cx.strokeRect(x + 1, o.y + 1, SZ - 2, o.h - 2);
          cx.fillStyle = `hsla(${hue},90%,70%,.25)`; cx.fillRect(x + 8, o.y + 8, SZ - 16, Math.min(SZ - 16, o.h - 16));
        } else if (o.k === 'p') {
          cx.fillStyle = '#FFD34D'; cx.beginPath(); cx.ellipse(x + SZ / 2, o.y - 3, SZ / 2, 7 + pulse * 2, 0, Math.PI, 0); cx.fill();
          cx.fillStyle = 'rgba(255,211,77,.25)'; cx.fillRect(x + 4, o.y - 40, SZ - 8, 37);
        } else if (o.k === 'o') {
          const used = usedOrb.has(o.id), r = 15 + Math.sin(now * 8) * 2;
          cx.strokeStyle = used ? 'rgba(255,111,163,.3)' : '#FF6FA3'; cx.lineWidth = 4; cx.beginPath(); cx.arc(x, o.y, r + 8, 0, 7); cx.stroke();
          cx.fillStyle = used ? 'rgba(255,111,163,.3)' : '#FF6FA3'; cx.beginPath(); cx.arc(x, o.y, r - 4, 0, 7); cx.fill();
        }
      }
      // trail + player
      if (state !== 'dead') {
        trail.forEach((t, i) => { cx.fillStyle = `rgba(255,211,77,${i / trail.length * .35})`; const s = 10 + i; cx.fillRect(t.x - px - 10 - (trail.length - i) * 6, t.y - s / 2, s, s); });
        cx.save(); cx.translate(PX + SZ / 2, y + SZ / 2); cx.rotate(rot);
        const s = state === 'ready' ? 1 + Math.sin(now * 6) * .04 : 1; cx.scale(s, s);
        cx.fillStyle = '#FFD34D'; cx.fillRect(-SZ / 2, -SZ / 2, SZ, SZ);
        cx.fillStyle = '#FF8A4C'; cx.fillRect(-SZ / 2 + 7, -SZ / 2 + 7, SZ - 14, SZ - 14);
        cx.fillStyle = '#FFD34D'; cx.fillRect(-SZ / 2 + 12, -SZ / 2 + 12, SZ - 24, SZ - 24);
        cx.fillStyle = '#1a0f30'; cx.fillRect(-9, -6, 5, 7); cx.fillRect(4, -6, 5, 7); cx.fillRect(-7, 6, 14, 3);
        cx.strokeStyle = '#1a0f30'; cx.lineWidth = 3; cx.strokeRect(-SZ / 2, -SZ / 2, SZ, SZ);
        cx.restore();
      }
      P.draw(cx);
      // HUD: progress-ish bar = distance vs best
      const m = Math.floor(px / 50);
      cx.fillStyle = 'rgba(0,0,0,.35)'; DC.rr(cx, W / 2 - 160, 16, 320, 12, 6); cx.fill();
      const goal = Math.max(100, best * 1.1); cx.fillStyle = '#5EE07A'; DC.rr(cx, W / 2 - 160, 16, 320 * Math.min(1, m / goal), 12, 6); cx.fill();
      if (best) { const bx = W / 2 - 160 + 320 * Math.min(1, best / goal); cx.fillStyle = '#FFD34D'; cx.fillRect(bx - 1, 12, 3, 20); }
      cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillStyle = '#fff'; cx.font = '700 22px Fredoka, system-ui';
      cx.fillText(`${m}m`, W / 2, 48);
      cx.textAlign = 'left'; cx.font = '600 16px Fredoka, system-ui'; cx.fillStyle = 'rgba(255,255,255,.7)'; cx.fillText(`Attempt ${att + (state === 'ready' ? 1 : 0)}`, 18, 24);
      if (state === 'ready') {
        cx.textAlign = 'center'; cx.font = '700 46px Fredoka, system-ui'; cx.fillStyle = '#FFD34D'; cx.fillText('SPIKE RUSH', W / 2, H / 2 - 80);
        cx.font = '600 20px Fredoka, system-ui'; cx.fillStyle = '#fff'; cx.globalAlpha = .6 + Math.sin(now * 5) * .4; cx.fillText('Tap / Space to jump · hold to keep jumping', W / 2, H / 2 - 36); cx.globalAlpha = 1;
      }
      cx.restore();
    });
  }
});
