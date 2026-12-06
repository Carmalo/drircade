/* ===== 40 Swarm Night (inspired by auto-attack horde survival games) ===== */
DC.register({
  id: 'swarmnight', wide: true, cat: 'action', isNew: true, name: 'Swarm Night', emoji: '🧛', color: '#9B6BFF', tag: 'Survive the horde till dawn',
  how: 'Move with WASD / arrows, or drag anywhere on a phone. Your weapons fire by themselves. Grab the gems to level up and pick an upgrade. Survive 10 minutes to see the sunrise.',
  create(api) {
    const W = 960, H = 540, { cx, cv, pt } = api.canvas(W, H, { bg: '#1a1230' }), P = api.P, S = DC.sfx;
    const WIN = 600;
    const pl = { x: 0, y: 0, hp: 100, max: 100, spd: 160, face: 1, inv: 0, magnet: 70, cdMul: 1, dmgMul: 1, area: 1, regen: 0 };
    let enemies = [], gems = [], bolts = [], fx = [], time = 0, kills = 0, xp = 0, lvl = 1, need = 6, choosing = null, over = false, spawnT = 0, bossT = 120, keys = {}, joy = null, cam = { x: 0, y: 0 }, chestHint = 0;
    const W8 = {
      bolt: { n: 'Spark Bolt', i: '✨', d: 'Fires at the closest monster', lv: 1, cd: 0, t: 0 },
      orb: { n: 'Moon Orbs', i: '🌙', d: 'Orbs circle around you', lv: 0, t: 0 },
      aura: { n: 'Garlic Cloud', i: '🧄', d: 'Hurts everything close to you', lv: 0, t: 0 },
      slash: { n: 'Night Slash', i: '🗡️', d: 'Big slash left and right', lv: 0, t: 0 },
      zap: { n: 'Storm Call', i: '⚡', d: 'Lightning hits random monsters', lv: 0, t: 0 },
    };
    const PASS = [
      { id: 'spd', n: 'Swift Boots', i: '👟', d: '+12% move speed', f: () => pl.spd *= 1.12 },
      { id: 'hp', n: 'Big Heart', i: '❤️', d: '+25 max HP and heal', f: () => { pl.max += 25; pl.hp = Math.min(pl.max, pl.hp + 40); } },
      { id: 'mag', n: 'Gem Magnet', i: '🧲', d: 'Pick up gems from further', f: () => pl.magnet *= 1.4 },
      { id: 'cd', n: 'Quick Hands', i: '⏩', d: 'Weapons fire 10% faster', f: () => pl.cdMul *= .9 },
      { id: 'dmg', n: 'Sharp Fangs', i: '🦷', d: '+15% damage', f: () => pl.dmgMul *= 1.15 },
      { id: 'area', n: 'Wide Reach', i: '🌀', d: '+15% weapon size', f: () => pl.area *= 1.15 },
      { id: 'regen', n: 'Night Snack', i: '🍖', d: 'Slowly regain HP', f: () => pl.regen += .8 },
    ];
    const KEYM = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
    api.on(window, 'keydown', e => {
      if (KEYM[e.code]) { e.preventDefault(); keys[KEYM[e.code]] = 1; }
      if (choosing && ['Digit1', 'Digit2', 'Digit3'].includes(e.code)) pick(+e.code.slice(-1) - 1);
    });
    api.on(window, 'keyup', e => { if (KEYM[e.code]) keys[KEYM[e.code]] = 0; });
    api.on(cv, 'pointerdown', e => {
      e.preventDefault(); const p = pt(e);
      if (choosing) { choosing.cards.forEach((c, i) => { if (p.x > c.x && p.x < c.x + c.w && p.y > c.y && p.y < c.y + c.h) pick(i); }); return; }
      joy = { ox: p.x, oy: p.y, x: p.x, y: p.y, id: e.pointerId };
    });
    api.on(cv, 'pointermove', e => { if (joy && e.pointerId === joy.id) { const p = pt(e); joy.x = p.x; joy.y = p.y; } });
    api.on(window, 'pointerup', () => joy = null);

    function spawnEnemy(boss) {
      const a = Math.random() * 7, d = Math.hypot(W, H) / 2 + 40, m = Math.min(1, time / WIN);
      const r = Math.random(), type = boss ? 'boss' : r < .55 - m * .2 ? 'bat' : r < .85 ? 'ghoul' : 'brute';
      const base = { bat: { hp: 6, spd: 105, r: 12, dmg: 6, col: '#7E5BD6', xp: 1 }, ghoul: { hp: 16, spd: 70, r: 16, dmg: 10, col: '#5EB37A', xp: 2 }, brute: { hp: 60, spd: 52, r: 24, dmg: 18, col: '#C9485B', xp: 5 }, boss: { hp: 700, spd: 62, r: 46, dmg: 30, col: '#FF6FA3', xp: 40 } }[type];
      const hpScale = 1 + time / 70;
      enemies.push({ ...base, type, x: pl.x + Math.cos(a) * d, y: pl.y + Math.sin(a) * d, hp: base.hp * hpScale, max: base.hp * hpScale, hit: 0, kb: 0, kx: 0, ky: 0, wob: Math.random() * 6 });
    }
    function damage(e, d, kx = 0, ky = 0) {
      d *= pl.dmgMul; e.hp -= d; e.hit = .1; const l = Math.hypot(kx, ky) || 1; e.kx = kx / l * 180; e.ky = ky / l * 180; e.kb = .12;
      if (Math.random() < .3) S.tick(1.5 + Math.random());
      if (e.hp <= 0 && !e.dead) {
        e.dead = true; kills++; api.score(score());
        gems.push({ x: e.x, y: e.y, v: e.xp, big: e.xp >= 5 });
        P.burst(e.x - cam.x, e.y - cam.y, [e.col, '#fff'], e.type === 'boss' ? 50 : 8, e.type === 'boss' ? 400 : 160, { kind: 'blob', life: .4 });
        if (e.type === 'boss') { S.win(); api.shake(14); for (let i = 0; i < 12; i++) gems.push({ x: e.x + DC.rand(-60, 60), y: e.y + DC.rand(-60, 60), v: 5, big: true }); pl.hp = pl.max; }
        else S.pop(.8 + Math.random() * .4);
      }
    }
    const score = () => kills + Math.floor(time) * 2 + (lvl - 1) * 10;
    function levelUp() {
      lvl++; need = Math.floor(6 + lvl * 4.5 + lvl * lvl * .35); S.level();
      const opts = [];
      const ws = Object.entries(W8).filter(([k, w]) => w.lv < 6).map(([k, w]) => ({ k, n: w.n, i: w.i, d: w.lv ? `Level ${w.lv + 1}: stronger, bigger, faster` : w.d, f: () => w.lv++ , tag: w.lv ? 'UPGRADE' : 'NEW' }));
      const pool = [...ws, ...PASS.map(p => ({ ...p, tag: 'BOOST' }))];
      while (opts.length < 3 && pool.length) opts.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
      const cw = 240, gap = 24, x0 = W / 2 - (cw * opts.length + gap * (opts.length - 1)) / 2;
      choosing = { opts, cards: opts.map((o, i) => ({ x: x0 + i * (cw + gap), y: 170, w: cw, h: 230 })), t: 0 };
      keys = {}; joy = null;
    }
    function pick(i) { const o = choosing && choosing.opts[i]; if (!o || choosing.t < .35) return; o.f(); S.coin(1.2); choosing = null; if (xp >= need) { xp -= need; levelUp(); } }
    function nearest(x, y, skip) { let b = null, bd = 1e12; for (const e of enemies) { if (e.dead || e === skip) continue; const d = (e.x - x) ** 2 + (e.y - y) ** 2; if (d < bd) { bd = d; b = e; } } return b; }

    function weapons(dt) {
      const B = W8.bolt; if (B.lv) { B.t -= dt; if (B.t <= 0) { B.t = (1.1 - B.lv * .1) * pl.cdMul; const n = 1 + Math.floor(B.lv / 2); let last = null; for (let i = 0; i < n; i++) { const e = nearest(pl.x, pl.y, last); if (!e) break; last = e; const a = Math.atan2(e.y - pl.y, e.x - pl.x) + (i ? DC.rand(-.2, .2) : 0); bolts.push({ x: pl.x, y: pl.y, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520, life: 1.2, dmg: 8 + B.lv * 4, pierce: Math.floor(B.lv / 3) }); } if (last) S.zap(2.5); } }
      const O = W8.orb; if (O.lv) { O.t += dt * (2.4 + O.lv * .3); const n = 1 + O.lv, R = (70 + O.lv * 6) * pl.area; for (let i = 0; i < n; i++) { const a = O.t + i / n * Math.PI * 2, ox = pl.x + Math.cos(a) * R, oy = pl.y + Math.sin(a) * R; for (const e of enemies) if (!e.dead && (e.ox || 0) <= 0 && Math.hypot(e.x - ox, e.y - oy) < e.r + 12 * pl.area) { damage(e, 6 + O.lv * 3, e.x - pl.x, e.y - pl.y); e.ox = .3; } } }
      const A = W8.aura; if (A.lv) { A.t -= dt; if (A.t <= 0) { A.t = .45 * pl.cdMul; const R = (55 + A.lv * 12) * pl.area; for (const e of enemies) if (!e.dead && Math.hypot(e.x - pl.x, e.y - pl.y) < R + e.r) damage(e, 3 + A.lv * 2, e.x - pl.x, e.y - pl.y); } }
      const L = W8.slash; if (L.lv) { L.t -= dt; if (L.t <= 0) { L.t = (1.5 - L.lv * .1) * pl.cdMul; const sides = L.lv >= 3 ? [1, -1] : [pl.face]; for (const s of sides) { const w = (150 + L.lv * 20) * pl.area, h = 60 * pl.area; fx.push({ k: 'slash', x: pl.x + s * w / 2, y: pl.y, w, h, s, t: .22 }); for (const e of enemies) if (!e.dead && Math.abs(e.x - (pl.x + s * w / 2)) < w / 2 + e.r && Math.abs(e.y - pl.y) < h / 2 + e.r) damage(e, 14 + L.lv * 7, s, 0); } S.slice(1.2); } }
      const Z = W8.zap; if (Z.lv) { Z.t -= dt; if (Z.t <= 0) { Z.t = (2.2 - Z.lv * .2) * pl.cdMul; const n = Z.lv + 1; const vis = enemies.filter(e => !e.dead && Math.abs(e.x - pl.x) < W / 2 && Math.abs(e.y - pl.y) < H / 2); for (let i = 0; i < n && vis.length; i++) { const e = vis.splice(Math.floor(Math.random() * vis.length), 1)[0]; fx.push({ k: 'zap', x: e.x, y: e.y, t: .25 }); for (const o of enemies) if (!o.dead && Math.hypot(o.x - e.x, o.y - e.y) < 50 * pl.area) damage(o, 20 + Z.lv * 8); } if (n) { S.zap(.7); api.shake(3); } } }
    }

    api.loop((dt, now) => {
      if (choosing) { choosing.t += dt; }
      else if (!over) {
        time += dt;
        // move
        let mx = (keys.r || 0) - (keys.l || 0), my = (keys.d || 0) - (keys.u || 0);
        if (joy) { const dx = joy.x - joy.ox, dy = joy.y - joy.oy, l = Math.hypot(dx, dy); if (l > 8) { mx = dx / Math.max(l, 50); my = dy / Math.max(l, 50); } }
        const ml = Math.hypot(mx, my); if (ml > 1) { mx /= ml; my /= ml; }
        pl.x += mx * pl.spd * dt; pl.y += my * pl.spd * dt; if (mx) pl.face = Math.sign(mx);
        pl.inv = Math.max(0, pl.inv - dt); pl.hp = Math.min(pl.max, pl.hp + pl.regen * dt);
        // spawn
        spawnT -= dt; const rate = .55 - Math.min(.47, time / 900);
        while (spawnT <= 0) { spawnT += rate; const n = 1 + Math.floor(time / 90); for (let i = 0; i < n; i++) if (enemies.length < 320) spawnEnemy(); }
        bossT -= dt; if (bossT <= 0) { bossT = 120; spawnEnemy(true); S.buzz(); chestHint = 2.5; }
        if (time >= WIN) { over = true; S.win(); api.after(2200, () => api.end(score() + 1000, { title: 'You saw the sunrise! 🌅', msg: `${kills} monsters, level ${lvl}` })); }
        weapons(dt);
        // enemies
        for (const e of enemies) {
          if (e.dead) continue;
          e.hit = Math.max(0, e.hit - dt); e.ox = (e.ox || 0) - dt; e.wob += dt * 8;
          if (e.kb > 0) { e.kb -= dt; e.x += e.kx * dt; e.y += e.ky * dt; }
          else { const a = Math.atan2(pl.y - e.y, pl.x - e.x); e.x += Math.cos(a) * e.spd * dt; e.y += Math.sin(a) * e.spd * dt; }
          const d = Math.hypot(e.x - pl.x, e.y - pl.y);
          if (d < e.r + 14 && pl.inv <= 0) { pl.hp -= e.dmg; pl.inv = .5; S.squish(.7); api.shake(6); if (pl.hp <= 0) { over = true; S.lose(); api.after(1200, () => api.end(score(), { title: 'Swarmed', msg: `Survived ${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')} · ${kills} monsters · level ${lvl}` })); } }
          if (d > 1300) e.dead = true;
        }
        enemies = enemies.filter(e => !e.dead);
        // simple separation
        for (let i = 0; i < enemies.length; i += 2) { const a = enemies[i], b = enemies[(i + 7) % enemies.length]; if (a === b) continue; const dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy), m = a.r + b.r; if (d < m && d > 0) { const k = (m - d) / d * .5; a.x += dx * k; a.y += dy * k; b.x -= dx * k; b.y -= dy * k; } }
        for (const b of bolts) {
          b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
          for (const e of enemies) if (!e.dead && Math.hypot(e.x - b.x, e.y - b.y) < e.r + 6) { damage(e, b.dmg, b.vx, b.vy); if (b.pierce-- <= 0) { b.life = 0; break; } }
        }
        bolts = bolts.filter(b => b.life > 0);
        for (const g of gems) {
          const d = Math.hypot(g.x - pl.x, g.y - pl.y);
          if (d < pl.magnet || g.pull) { g.pull = true; const a = Math.atan2(pl.y - g.y, pl.x - g.x), sp = 420; g.x += Math.cos(a) * sp * dt; g.y += Math.sin(a) * sp * dt; }
          if (d < 18) { g.got = true; xp += g.v; S.coin(1.6 + Math.min(.6, xp / need * .6)); if (xp >= need && !choosing) { xp -= need; levelUp(); } }
        }
        gems = gems.filter(g => !g.got && Math.hypot(g.x - pl.x, g.y - pl.y) < 1400);
      }
      for (const f of fx) f.t -= dt; fx = fx.filter(f => f.t > 0);
      cam.x += (pl.x - W / 2 - cam.x) * Math.min(1, dt * 8); cam.y += (pl.y - H / 2 - cam.y) * Math.min(1, dt * 8);
      chestHint = Math.max(0, chestHint - dt);
      P.update(dt);
      // ---- draw ----
      cx.save(); api.applyShake(cx, dt);
      const dawn = Math.max(0, (time - WIN + 60) / 60);
      cx.fillStyle = dawn ? `rgb(${26 + dawn * 120},${18 + dawn * 70},${48 + dawn * 40})` : '#1a1230'; cx.fillRect(-10, -10, W + 20, H + 20);
      // ground tiles
      const T = 80, ox = -((cam.x % T) + T) % T, oy = -((cam.y % T) + T) % T;
      for (let x = ox; x < W; x += T) for (let y = oy; y < H; y += T) { const gx = Math.floor((x + cam.x) / T), gy = Math.floor((y + cam.y) / T), h = (gx * 73856093 ^ gy * 19349663) >>> 0; cx.fillStyle = h % 2 ? 'rgba(255,255,255,.025)' : 'rgba(0,0,0,.06)'; cx.fillRect(x, y, T, T); if (h % 11 === 0) { cx.fillStyle = 'rgba(126,91,214,.35)'; cx.font = '18px system-ui'; cx.fillText(h % 3 ? '🌿' : '🪨', x + T / 2, y + T / 2); } }
      cx.translate(-cam.x, -cam.y);
      if (W8.aura.lv) { const R = (55 + W8.aura.lv * 12) * pl.area; const g = cx.createRadialGradient(pl.x, pl.y, R * .3, pl.x, pl.y, R); g.addColorStop(0, 'rgba(255,240,200,0)'); g.addColorStop(1, `rgba(255,240,200,${.18 + Math.sin(time * 6) * .05})`); cx.fillStyle = g; cx.beginPath(); cx.arc(pl.x, pl.y, R, 0, 7); cx.fill(); }
      for (const g of gems) { cx.fillStyle = g.big ? '#FF6FA3' : '#5CC8FF'; const s = g.big ? 8 : 5; cx.beginPath(); cx.moveTo(g.x, g.y - s); cx.lineTo(g.x + s * .7, g.y); cx.lineTo(g.x, g.y + s); cx.lineTo(g.x - s * .7, g.y); cx.fill(); }
      for (const e of enemies) {
        const wob = Math.sin(e.wob) * .08;
        cx.save(); cx.translate(e.x, e.y); cx.scale((e.x < pl.x ? 1 : -1) * (1 + wob), 1 - wob);
        cx.fillStyle = 'rgba(0,0,0,.25)'; cx.beginPath(); cx.ellipse(0, e.r * .9, e.r * .8, e.r * .25, 0, 0, 7); cx.fill();
        cx.fillStyle = e.hit > 0 ? '#fff' : e.col;
        if (e.type === 'bat') { cx.beginPath(); cx.arc(0, 0, e.r * .7, 0, 7); cx.fill(); const f = Math.sin(e.wob * 2) * 6; cx.beginPath(); cx.moveTo(-4, -2); cx.lineTo(-e.r * 1.6, -8 + f); cx.lineTo(-e.r, 4); cx.fill(); cx.beginPath(); cx.moveTo(4, -2); cx.lineTo(e.r * 1.6, -8 + f); cx.lineTo(e.r, 4); cx.fill(); }
        else { cx.beginPath(); cx.arc(0, 0, e.r, Math.PI, 0); cx.lineTo(e.r, e.r * .7); for (let i = 0; i < 3; i++) cx.lineTo(e.r - (i + .5) * e.r * 2 / 3, e.r * (i % 2 ? .7 : 1)); cx.lineTo(-e.r, e.r * .7); cx.fill(); }
        cx.fillStyle = e.type === 'boss' ? '#FFD34D' : '#FFE2E2'; cx.beginPath(); cx.arc(e.r * .3, -e.r * .2, Math.max(2, e.r * .14), 0, 7); cx.arc(-e.r * .1, -e.r * .2, Math.max(2, e.r * .14), 0, 7); cx.fill();
        cx.restore();
        if (e.type === 'boss') { cx.fillStyle = 'rgba(0,0,0,.5)'; cx.fillRect(e.x - 40, e.y - e.r - 16, 80, 6); cx.fillStyle = '#FF6FA3'; cx.fillRect(e.x - 40, e.y - e.r - 16, 80 * e.hp / e.max, 6); }
      }
      for (const b of bolts) { cx.fillStyle = '#FFE58A'; cx.beginPath(); cx.arc(b.x, b.y, 6, 0, 7); cx.fill(); cx.fillStyle = 'rgba(255,229,138,.35)'; cx.beginPath(); cx.arc(b.x - b.vx * .02, b.y - b.vy * .02, 5, 0, 7); cx.fill(); }
      if (W8.orb.lv) { const n = 1 + W8.orb.lv, R = (70 + W8.orb.lv * 6) * pl.area; for (let i = 0; i < n; i++) { const a = W8.orb.t + i / n * Math.PI * 2, x = pl.x + Math.cos(a) * R, y = pl.y + Math.sin(a) * R; cx.fillStyle = '#E8E4FF'; cx.beginPath(); cx.arc(x, y, 11 * pl.area, 0, 7); cx.fill(); cx.fillStyle = '#B9AEFF'; cx.beginPath(); cx.arc(x + 3, y - 2, 8 * pl.area, 0, 7); cx.fill(); } }
      for (const f of fx) {
        if (f.k === 'slash') { cx.save(); cx.globalAlpha = f.t / .22; cx.fillStyle = '#fff'; cx.beginPath(); cx.ellipse(f.x, f.y, f.w / 2, f.h / 2 * (f.t / .22), 0, 0, 7); cx.fill(); cx.restore(); }
        if (f.k === 'zap') { cx.strokeStyle = `rgba(190,230,255,${f.t * 4})`; cx.lineWidth = 4; cx.beginPath(); let x = f.x, y = f.y - 400; cx.moveTo(x, y); while (y < f.y) { y += 40; x = f.x + DC.rand(-18, 18); cx.lineTo(x, y); } cx.stroke(); cx.fillStyle = `rgba(190,230,255,${f.t * 2})`; cx.beginPath(); cx.arc(f.x, f.y, 50 * pl.area, 0, 7); cx.fill(); }
      }
      // player
      if (!(pl.inv > 0 && Math.sin(time * 40) > 0)) {
        cx.save(); cx.translate(pl.x, pl.y); cx.scale(pl.face, 1);
        cx.fillStyle = 'rgba(0,0,0,.3)'; cx.beginPath(); cx.ellipse(0, 16, 14, 5, 0, 0, 7); cx.fill();
        cx.fillStyle = '#3B1F5E'; cx.beginPath(); cx.moveTo(-15, 14); cx.lineTo(-11, -10); cx.lineTo(11, -10); cx.lineTo(15, 14); cx.fill();
        cx.fillStyle = '#FF6FA3'; cx.beginPath(); cx.moveTo(-11, -10); cx.lineTo(-6, 12); cx.lineTo(6, 12); cx.lineTo(11, -10); cx.fill();
        cx.fillStyle = '#FFE0C8'; cx.beginPath(); cx.arc(0, -14, 10, 0, 7); cx.fill();
        cx.fillStyle = '#1A1030'; cx.beginPath(); cx.arc(0, -18, 11, Math.PI, 0); cx.fill();
        cx.fillStyle = '#2A1630'; cx.fillRect(2, -15, 3, 4); cx.fillRect(-4, -15, 3, 4);
        cx.restore();
      }
      cx.restore();
      P.draw(cx);
      // HUD
      cx.fillStyle = 'rgba(0,0,0,.45)'; cx.fillRect(0, 0, W, 14); cx.fillStyle = '#5CC8FF'; cx.fillRect(0, 0, W * Math.min(1, xp / need), 14);
      cx.fillStyle = '#fff'; cx.font = '700 12px Fredoka, system-ui'; cx.textAlign = 'right'; cx.textBaseline = 'middle'; cx.fillText(`LV ${lvl}`, W - 8, 7);
      cx.textAlign = 'center'; cx.font = '700 26px Fredoka, system-ui'; const left = Math.max(0, WIN - time); cx.fillText(`${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`, W / 2, 38);
      cx.textAlign = 'left'; cx.font = '600 16px Fredoka, system-ui'; cx.fillText(`💀 ${kills}`, 14, 34);
      cx.fillStyle = 'rgba(0,0,0,.5)'; DC.rr(cx, 14, 48, 160, 12, 6); cx.fill(); cx.fillStyle = pl.hp / pl.max < .3 ? '#FF5D73' : '#5EE07A'; DC.rr(cx, 14, 48, 160 * Math.max(0, pl.hp / pl.max), 12, 6); cx.fill();
      let wx = 14; for (const w of Object.values(W8)) if (w.lv) { cx.font = '18px system-ui'; cx.fillText(w.i, wx, 80); cx.font = '700 11px Fredoka'; cx.fillStyle = '#FFD34D'; cx.fillText(w.lv, wx + 20, 86); cx.fillStyle = '#fff'; wx += 38; }
      if (chestHint) { cx.textAlign = 'center'; cx.font = '700 28px Fredoka, system-ui'; cx.fillStyle = '#FF6FA3'; cx.globalAlpha = Math.min(1, chestHint); cx.fillText('A BIG ONE IS COMING', W / 2, 110); cx.globalAlpha = 1; }
      if (joy) { cx.strokeStyle = 'rgba(255,255,255,.3)'; cx.lineWidth = 3; cx.beginPath(); cx.arc(joy.ox, joy.oy, 50, 0, 7); cx.stroke(); cx.fillStyle = 'rgba(255,255,255,.35)'; const dx = joy.x - joy.ox, dy = joy.y - joy.oy, l = Math.min(50, Math.hypot(dx, dy)), a = Math.atan2(dy, dx); cx.beginPath(); cx.arc(joy.ox + Math.cos(a) * l, joy.oy + Math.sin(a) * l, 20, 0, 7); cx.fill(); }
      if (time < 4 && !choosing) { cx.textAlign = 'center'; cx.font = '600 20px Fredoka, system-ui'; cx.fillStyle = 'rgba(255,255,255,.85)'; cx.fillText('Move: WASD / arrows · drag on phone. Weapons fire by themselves.', W / 2, H - 40); }
      if (choosing) {
        cx.fillStyle = 'rgba(10,6,24,.75)'; cx.fillRect(0, 0, W, H);
        cx.textAlign = 'center'; cx.fillStyle = '#FFD34D'; cx.font = '700 36px Fredoka, system-ui'; cx.fillText(`LEVEL ${lvl}!`, W / 2, 110); cx.fillStyle = '#fff'; cx.font = '500 17px Fredoka, system-ui'; cx.fillText('Pick an upgrade (tap or press 1 / 2 / 3)', W / 2, 142);
        choosing.opts.forEach((o, i) => {
          const c = choosing.cards[i], k = Math.min(1, choosing.t * 4 - i * .3), y = c.y + (1 - Math.max(0, k)) * 40;
          cx.globalAlpha = Math.max(0, k); cx.fillStyle = '#2A1F55'; DC.rr(cx, c.x, y, c.w, c.h, 20); cx.fill(); cx.strokeStyle = o.tag === 'NEW' ? '#5EE07A' : o.tag === 'UPGRADE' ? '#FFD34D' : '#5CC8FF'; cx.lineWidth = 3; DC.rr(cx, c.x, y, c.w, c.h, 20); cx.stroke();
          cx.font = '56px system-ui'; cx.fillText(o.i, c.x + c.w / 2, y + 66);
          cx.fillStyle = cx.strokeStyle; cx.font = '700 13px Fredoka, system-ui'; cx.fillText(o.tag, c.x + c.w / 2, y + 116);
          cx.fillStyle = '#fff'; cx.font = '700 21px Fredoka, system-ui'; cx.fillText(o.n, c.x + c.w / 2, y + 144);
          cx.fillStyle = '#C9BEF0'; cx.font = '500 15px Fredoka, system-ui'; const words = o.d.split(' '); let line = '', ly = y + 172; for (const w of words) { if (cx.measureText(line + w).width > c.w - 30) { cx.fillText(line, c.x + c.w / 2, ly); ly += 19; line = ''; } line += w + ' '; } cx.fillText(line, c.x + c.w / 2, ly);
          cx.fillStyle = 'rgba(255,255,255,.4)'; cx.font = '700 14px Fredoka'; cx.fillText(i + 1, c.x + c.w / 2, y + c.h - 14);
          cx.globalAlpha = 1;
        });
      }
    });
  }
});
