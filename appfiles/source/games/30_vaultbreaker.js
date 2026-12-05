/* ===== 30 Vaultbreaker (mission: stealth heist) ===== */
DC.register({
  id: 'vaultbreaker', wide: true, cat: 'action', isNew: true, name: 'Vaultbreaker', emoji: '💎', color: '#5CC8FF', tag: 'Stealth heist, 4 missions',
  how: 'Steal the diamond and reach the exit without being seen. Stay out of flashlight cones and cameras, time the lasers, throw coins (F or the coin button) to distract guards. WASD / arrows or drag to move.',
  create(api) {
    const LEVELS = [
  { name: 'Corner Jeweller', map: [
    '##############################',
    '#P.....#...........#.........#',
    '#......#...........#..$......#',
    '#......#....####...#.........#',
    '#......#....#D.#...#.........#',
    '#......#....#..#...#####.#####',
    '#...........#..#.............#',
    '#......#....##.#.............#',
    '#......#.....................#',
    '####.###.....................#',
    '#......#.....#######.........#',
    '#..$...#.....#.....#.........#',
    '#......#.....#..$..#......####',
    '#............#.....#......#X.#',
    '#......#.....##.####.........#',
    '#......#.....................#',
    '##############################'],
    guards: [[[9, 8], [25, 8], [25, 15], [9, 15]]],
    cams: [{ x: 19.5, y: 6.1, a0: 100, a1: 170, spd: 30 }] },
  { name: 'Night Bank', map: [
    '##############################',
    '#P....#.........#...........$#',
    '#.....#.........#............#',
    '#.....#..$......#....####K####',
    '#.....|.........|....#.......#',
    '#.....#.........#....#...D...#',
    '###.###.........#....#.......#',
    '#.....#####.#####....#########',
    '#............................#',
    '#............................#',
    '#####.######.#######.#####.###',
    '#.......#........#.......#...#',
    '#.......#........#..k....#...#',
    '#...$...|........|.......|.X.#',
    '#.......#........#.......#...#',
    '#.......#...$....#.......#...#',
    '##############################'],
    guards: [[[2, 8], [27, 8]], [[10, 1], [10, 6], [15, 6], [15, 1]], [[20, 11], [20, 15], [24, 15], [24, 11]]],
    cams: [{ x: 11.5, y: 7.9, a0: 20, a1: 160, spd: 45 }] },
  { name: 'Gallery of Glass', map: [
    '##############################',
    '#P..#....................#..$#',
    '#...#....................#...#',
    '#...#...##....##....##...#...#',
    '#...|...##....##....##...|...#',
    '#...#....................#...#',
    '##.##....................##.##',
    '#...#...##....##....##...#...#',
    '#...#...##....##....##...#...#',
    '#...#....................#...#',
    '#...######.#######.#######...#',
    '#.k.#....................#...#',
    '#...#.....#........#.....#...#',
    '#...K.....#...D....#.....#.X.#',
    '#...#.....#........#.....|...#',
    '#.$.#....................#...#',
    '##############################'],
    guards: [[[6, 2], [23, 2], [23, 9], [6, 9]], [[23, 5], [6, 5]], [[6, 11], [23, 11], [23, 15], [6, 15]]],
    cams: [{ x: 14.5, y: 10.9, a0: 30, a1: 150, spd: 40 }, { x: 4.9, y: 1.5, a0: 10, a1: 80, spd: 30 }] },
  { name: 'Casino Vault', map: [
    '##############################',
    '#.....$#........P.......#$...#',
    '#......#................#....#',
    '#......|....###..###....|....#',
    '#......#....#......#....#....#',
    '###.####....#......#....###.##',
    '#...........#......#.........#',
    '#...........###..###.........#',
    '#..k.........................#',
    '#............................#',
    '######.###########K#####.#####',
    '#.....|.......#.......#......#',
    '#.....#.......#...D...#......#',
    '#.....#.......#.......#......#',
    '#.X...#.......|.......|....$.#',
    '#.....#...$...#.......#......#',
    '##############################'],
    guards: [[[1, 8], [28, 8]], [[21, 6], [28, 6], [28, 9], [21, 9]], [[8, 1], [8, 4], [11, 4], [11, 1]], [[16, 11], [20, 11], [20, 15], [16, 15]]],
    cams: [{ x: 18.5, y: 9.9, a0: 200, a1: 340, spd: 50 }, { x: 13.5, y: 4.0, a0: 60, a1: 120, spd: 35 }, { x: 7.1, y: 12.5, a0: -60, a1: 60, spd: 40 }] },
];
    const W = 960, H = 544, T = 32, { cx, cv, pt } = api.canvas(W, H, { bg: '#0b0d14' }), P = api.P, S = DC.sfx;
    let L = 0, lives = 3, banked = 0, loot, map, pl, guards, cams, coins, coinFx, hasD, hasK, lvT, mode, modeT, susp, msg, msgT;
    const keys = {}, stick = { on: false, id: null, sx: 0, sy: 0, x: 0, y: 0 };
    const COINBTN = { x: W - 58, y: 58, r: 38 }, TOUCH = matchMedia('(pointer:coarse)').matches;

    function load(i) {
      const lv = LEVELS[i]; map = lv.map.map(r => [...r]);
      loot = 0; hasD = false; hasK = false; lvT = 0; coins = 3; coinFx = []; mode = 'play'; modeT = 0; susp = 0; msgT = 0;
      map.forEach((r, y) => r.forEach((c, x) => { if (c === 'P') { pl = { x: x + 0.5, y: y + 0.5, fx: 1, fy: 0, bob: 0 }; r[x] = '.'; } }));
      guards = lv.guards.map(wp => ({ x: wp[0][0] + 0.5, y: wp[0][1] + 0.5, wp, wi: 1 % wp.length, ang: 0, state: 'patrol', wait: 0.3, path: [], look: 0, sus: 0 }));
      guards.forEach(g => { const n = g.wp[g.wi]; g.ang = Math.atan2(n[1] + 0.5 - g.y, n[0] + 0.5 - g.x); });
      cams = lv.cams.map(c => ({ ...c, t: Math.random() * 6, ang: c.a0 * Math.PI / 180, sus: 0 }));
      hud();
    }
    function hud() { api.info(`<b>${L + 1}/${LEVELS.length} · ${LEVELS[L].name}</b> &nbsp; ${hasD ? '💎 got it, get out!' : '💎 steal the diamond'} &nbsp; 💰 $${(banked + loot).toLocaleString()} &nbsp; ${'❤️'.repeat(lives)} &nbsp; 🪙 ${coins}${hasK ? ' &nbsp; 🔑' : ''}`); api.score(banked + loot); }
    const tile = (x, y) => map[Math.floor(y)]?.[Math.floor(x)] ?? '#';
    const solid = (x, y) => { const c = tile(x, y); return c === '#' || c === 'K'; };
    const laserOn = (x) => ((lvT + x * 0.37) % 3) < 1.5;
    function los(ax, ay, bx, by) { const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 0.12); for (let i = 1; i < n; i++) { const t = i / n; if (solid(ax + (bx - ax) * t, ay + (by - ay) * t)) return false; } return true; }
    function ray(ax, ay, a, max) { const dx = Math.cos(a), dy = Math.sin(a); let d = 0; while (d < max) { d += 0.12; if (solid(ax + dx * d, ay + dy * d)) return d; } return max; }
    function bfsPath(sx, sy, tx, ty) {
      const k = (x, y) => y * 30 + x, prev = new Map([[k(sx, sy), -1]]), q = [[sx, sy]];
      while (q.length) { const [x, y] = q.shift(); if (x === tx && y === ty) break; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + a, ny = y + b; if (!solid(nx + 0.5, ny + 0.5) && !prev.has(k(nx, ny))) { prev.set(k(nx, ny), k(x, y)); q.push([nx, ny]); } } }
      if (!prev.has(k(tx, ty))) return []; const out = []; let c = k(tx, ty); while (c !== -1 && c !== k(sx, sy)) { out.unshift([c % 30 + 0.5, Math.floor(c / 30) + 0.5]); c = prev.get(c); } return out;
    }

    // ---------- input ----------
    const KM = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
    api.on(window, 'keydown', e => { if (KM[e.code]) { keys[KM[e.code]] = 1; e.preventDefault(); } if (e.code === 'KeyF' || e.code === 'KeyC' || e.code === 'Space') { e.preventDefault(); throwCoin(); } });
    api.on(window, 'keyup', e => { if (KM[e.code]) keys[KM[e.code]] = 0; });
    api.on(cv, 'pointerdown', e => {
      DC.audio.get(); const p = pt(e);
      if (TOUCH && Math.hypot(p.x - COINBTN.x, p.y - COINBTN.y) < COINBTN.r + 8) { throwCoin(); return; }
      if (!stick.on) { stick.on = true; stick.id = e.pointerId; stick.sx = stick.x = p.x; stick.sy = stick.y = p.y; cv.setPointerCapture?.(e.pointerId); }
    });
    api.on(cv, 'pointermove', e => { if (stick.on && e.pointerId === stick.id) { const p = pt(e); stick.x = p.x; stick.y = p.y; } });
    const up = e => { if (e.pointerId === stick.id) stick.on = false; };
    api.on(cv, 'pointerup', up); api.on(cv, 'pointercancel', up);

    function throwCoin() {
      if (mode !== 'play' || coins <= 0) return; coins--;
      let d = 0; while (d < 4.2 && !solid(pl.x + pl.fx * (d + 0.3), pl.y + pl.fy * (d + 0.3))) d += 0.1;
      const tx = pl.x + pl.fx * d, ty = pl.y + pl.fy * d;
      coinFx.push({ sx: pl.x, sy: pl.y, x: tx, y: ty, t: 0 }); S.whoosh(1.4); hud();
      api.after(380, () => {
        S.coin(1.3); S.tick(0.8); P.ring(tx * T, ty * T, '#ffd34d', 6, 200, 0.6);
        for (const g of guards) if (Math.hypot(g.x - tx, g.y - ty) < 7.5) {
          const path = bfsPath(Math.floor(g.x), Math.floor(g.y), Math.floor(tx), Math.floor(ty));
          if (path.length || (Math.floor(g.x) === Math.floor(tx) && Math.floor(g.y) === Math.floor(ty))) { g.state = 'investigate'; g.path = path; g.look = 2.6; g.alertT = 0.6; }
        }
      });
    }
    function moveCircle(o, dx, dy, r) {
      o.x += dx; if (solid(o.x + Math.sign(dx) * r, o.y - r * 0.8) || solid(o.x + Math.sign(dx) * r, o.y + r * 0.8)) o.x = dx > 0 ? Math.floor(o.x + r) - r - 0.001 : Math.floor(o.x - r) + 1 + r + 0.001;
      o.y += dy; if (solid(o.x - r * 0.8, o.y + Math.sign(dy) * r) || solid(o.x + r * 0.8, o.y + Math.sign(dy) * r)) o.y = dy > 0 ? Math.floor(o.y + r) - r - 0.001 : Math.floor(o.y - r) + 1 + r + 0.001;
    }
    const turn = (a, b, s) => { let d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI; return a + DC.clamp(d, -s, s); };

    function busted(why) {
      if (mode !== 'play') return; mode = 'busted'; modeT = 0; lives--; S.buzz(); S.lose(); api.shake(16); msg = why; hud();
    }

    function update(dt) {
      modeT += dt; msgT -= dt;
      if (mode === 'busted') { if (modeT > 1.6) { if (lives <= 0) api.end(banked, { title: 'Busted', msg: `Caught on mission ${L + 1}. Banked $${banked.toLocaleString()}` }); else load(L); } return; }
      if (mode === 'clear') { if (modeT > 1.8) { L++; if (L >= LEVELS.length) api.end(banked, { title: 'Clean getaway!', msg: `All ${LEVELS.length} missions done with ${lives} ❤️ left` }); else load(L); } return; }
      lvT += dt;
      let mx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0), my = (keys.d ? 1 : 0) - (keys.u ? 1 : 0);
      if (stick.on) { const dx = stick.x - stick.sx, dy = stick.y - stick.sy, d = Math.hypot(dx, dy); if (d > 8) { mx = dx / Math.max(d, 40); my = dy / Math.max(d, 40); } }
      const ml = Math.hypot(mx, my); if (ml > 1) { mx /= ml; my /= ml; }
      if (ml > 0.05) { pl.fx = mx / Math.hypot(mx, my); pl.fy = my / Math.hypot(mx, my); moveCircle(pl, mx * 3.3 * dt, 0, 0.3); moveCircle(pl, 0, my * 3.3 * dt, 0.3); pl.bob += dt * 12; }
      // tiles
      const tx = Math.floor(pl.x), ty = Math.floor(pl.y), c = map[ty][tx];
      if (c === '$') { map[ty][tx] = '.'; loot += 500; S.coin(); P.text(pl.x * T, pl.y * T - 10, '+$500', '#5ee07a'); P.burst(pl.x * T, pl.y * T, '#5ee07a', 12, 160); hud(); }
      if (c === 'k') { map[ty][tx] = '.'; hasK = true; S.ding(1.3); map.forEach(r => r.forEach((ch, x) => { if (ch === 'K') r[x] = 'o'; })); msg = 'Keycard! Security doors unlocked'; msgT = 2; hud(); }
      if (c === 'D') { map[ty][tx] = '.'; hasD = true; loot += 5000; S.win(); P.burst(pl.x * T, pl.y * T, ['#9ef0ff', '#fff', '#5cc8ff'], 40, 300); P.text(pl.x * T, pl.y * T - 14, '+$5,000', '#9ef0ff', 26); msg = 'Diamond secured. Get to the exit!'; msgT = 2.5; hud(); }
      if (c === '|' && laserOn(tx)) { busted('Tripped a laser'); return; }
      if (c === 'X') { if (hasD) { const bonus = Math.max(0, Math.round(90 - lvT)) * 40; banked += loot + bonus; loot = 0; mode = 'clear'; modeT = 0; msg = `Mission complete! Time bonus $${bonus.toLocaleString()}`; S.level(); api.after(250, () => S.win()); hud(); return; } else if (msgT <= 0) { msg = 'Not leaving without the diamond'; msgT = 1.5; } }
      // guards
      for (const g of guards) {
        g.alertT = Math.max(0, (g.alertT || 0) - dt);
        if (g.wait > 0) { g.wait -= dt; }
        else if (g.state === 'patrol') {
          const n = g.wp[g.wi], txp = n[0] + 0.5, typ = n[1] + 0.5, d = Math.hypot(txp - g.x, typ - g.y);
          const want = Math.atan2(typ - g.y, txp - g.x); g.ang = turn(g.ang, want, dt * 5);
          if (d < 0.05) { g.wi = (g.wi + 1) % g.wp.length; g.wait = 0.7; } else { const s = Math.min(d, 1.9 * dt); g.x += (txp - g.x) / d * s; g.y += (typ - g.y) / d * s; }
        } else {
          if (g.path.length) {
            const [px, py] = g.path[0], d = Math.hypot(px - g.x, py - g.y); g.ang = turn(g.ang, Math.atan2(py - g.y, px - g.x), dt * 7);
            if (d < 0.05) g.path.shift(); else { const s = Math.min(d, (g.state === 'investigate' ? 2.6 : 1.9) * dt); g.x += (px - g.x) / d * s; g.y += (py - g.y) / d * s; }
          } else if (g.state === 'investigate') {
            g.look -= dt; g.ang += Math.sin(g.look * 2.4) * dt * 2.6;
            if (g.look <= 0) { g.state = 'return'; const n = g.wp[g.wi]; g.path = bfsPath(Math.floor(g.x), Math.floor(g.y), n[0], n[1]); }
          } else { g.state = 'patrol'; }
        }
        // vision
        const dx = pl.x - g.x, dy = pl.y - g.y, d = Math.hypot(dx, dy), da = Math.abs(((Math.atan2(dy, dx) - g.ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        const sees = d < 5.5 && da < 0.62 && los(g.x, g.y, pl.x, pl.y);
        g.sus = sees ? g.sus + dt * (1.6 + (5.5 - d) * 0.9) : Math.max(0, g.sus - dt * 0.8);
        if (g.sus > 0.05 && sees && !g.beeped) { g.beeped = true; S.zap(1.6); } if (!sees) g.beeped = false;
        if (g.sus >= 1) { busted('A guard spotted you'); return; }
        if (d < 0.6) { busted('Bumped right into a guard'); return; }
      }
      for (const cm of cams) {
        cm.t += dt; const k = (Math.sin(cm.t * cm.spd / 60) + 1) / 2; cm.ang = (cm.a0 + (cm.a1 - cm.a0) * k) * Math.PI / 180;
        const dx = pl.x - cm.x, dy = pl.y - cm.y, d = Math.hypot(dx, dy), da = Math.abs(((Math.atan2(dy, dx) - cm.ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        const sees = d < 6.5 && da < 0.36 && los(cm.x, cm.y, pl.x, pl.y);
        cm.sus = sees ? cm.sus + dt * 2.2 : Math.max(0, cm.sus - dt);
        if (sees && !cm.beeped) { cm.beeped = true; S.tick(2); } if (!sees) cm.beeped = false;
        if (cm.sus >= 1) { busted('A camera saw you'); return; }
      }
      for (const f of coinFx) f.t += dt; coinFx = coinFx.filter(f => f.t < 1.6);
    }

    function cone(x, y, ang, half, range, col) {
      cx.fillStyle = col; cx.beginPath(); cx.moveTo(x * T, y * T);
      const n = 22; for (let i = 0; i <= n; i++) { const a = ang - half + (half * 2) * i / n, d = ray(x, y, a, range); cx.lineTo((x + Math.cos(a) * d) * T, (y + Math.sin(a) * d) * T); }
      cx.closePath(); cx.fill();
    }

    api.loop((dt, now) => {
      update(dt); P.update(dt);
      cx.save(); api.applyShake(cx, dt);
      // floor + walls
      for (let y = 0; y < 17; y++) for (let x = 0; x < 30; x++) {
        const c = map[y][x], px = x * T, py = y * T;
        if (c === '#') { cx.fillStyle = '#2a3042'; cx.fillRect(px, py, T, T); if (map[y + 1]?.[x] !== '#' && y < 16) { cx.fillStyle = '#1c2130'; cx.fillRect(px, py + T - 8, T, 8); } cx.fillStyle = '#353d54'; cx.fillRect(px, py, T, 3); continue; }
        cx.fillStyle = (x + y) % 2 ? '#12151f' : '#151926'; cx.fillRect(px, py, T, T);
        if (c === 'X') { cx.fillStyle = hasD ? `rgba(94,224,122,${0.35 + Math.sin(now * 5) * 0.2})` : 'rgba(94,224,122,.15)'; cx.fillRect(px + 2, py + 2, T - 4, T - 4); cx.fillStyle = '#5ee07a'; cx.font = '700 11px Fredoka, system-ui'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('EXIT', px + T / 2, py + T / 2); }
        if (c === 'K') { cx.fillStyle = '#6b3a3a'; cx.fillRect(px, py, T, T); cx.fillStyle = '#ff5b5b'; cx.fillRect(px + T / 2 - 4, py + T / 2 - 4, 8, 8); }
        if (c === 'o') { cx.fillStyle = 'rgba(94,224,122,.15)'; cx.fillRect(px, py, T, T); }
        if (c === '|') { cx.fillStyle = '#20242f'; cx.fillRect(px + 4, py, 4, T); cx.fillRect(px + T - 8, py, 4, T);
          if (laserOn(x)) { cx.save(); cx.shadowColor = '#ff2040'; cx.shadowBlur = 10; cx.strokeStyle = '#ff4060'; cx.lineWidth = 2; for (let i = 0; i < 3; i++) { cx.beginPath(); cx.moveTo(px + 6, py + 6 + i * 10); cx.lineTo(px + T - 6, py + 6 + i * 10); cx.stroke(); } cx.restore(); }
          else { const left = 3 - ((lvT + x * 0.37) % 3); if (left < 0.5) { cx.strokeStyle = 'rgba(255,64,96,.35)'; cx.setLineDash([3, 3]); cx.beginPath(); cx.moveTo(px + 6, py + T / 2); cx.lineTo(px + T - 6, py + T / 2); cx.stroke(); cx.setLineDash([]); } } }
        if (c === '$') { cx.fillStyle = '#2f7a46'; cx.beginPath(); cx.ellipse(px + 16, py + 19, 9, 8, 0, 0, 7); cx.fill(); cx.fillStyle = '#5ee07a'; cx.font = '700 12px Fredoka, system-ui'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('$', px + 16, py + 19); cx.fillStyle = '#2f7a46'; cx.fillRect(px + 12, py + 8, 8, 4); }
        if (c === 'k') { cx.fillStyle = '#ffd34d'; DC.rr(cx, px + 8, py + 10, 16, 12, 2); cx.fill(); cx.fillStyle = '#7a5a10'; cx.fillRect(px + 10, py + 13, 12, 2); }
        if (c === 'D') { cx.fillStyle = 'rgba(158,240,255,.12)'; cx.fillRect(px - 4, py - 4, T + 8, T + 8); cx.save(); cx.translate(px + 16, py + 16 + Math.sin(now * 3) * 2); cx.shadowColor = '#9ef0ff'; cx.shadowBlur = 18; cx.fillStyle = '#9ef0ff';
          cx.beginPath(); cx.moveTo(-9, -4); cx.lineTo(-4, -10); cx.lineTo(4, -10); cx.lineTo(9, -4); cx.lineTo(0, 10); cx.closePath(); cx.fill(); cx.fillStyle = '#fff'; cx.beginPath(); cx.moveTo(-4, -4); cx.lineTo(0, -10); cx.lineTo(4, -4); cx.fill(); cx.restore(); }
      }
      // vision cones
      for (const cm of cams) cone(cm.x, cm.y, cm.ang, 0.36, 6.5, cm.sus > 0.05 ? `rgba(255,70,70,${0.18 + cm.sus * 0.25})` : 'rgba(120,200,255,.13)');
      for (const g of guards) cone(g.x, g.y, g.ang, 0.62, 5.5, g.sus > 0.05 ? `rgba(255,70,70,${0.2 + g.sus * 0.3})` : g.state === 'investigate' ? 'rgba(255,200,80,.2)' : 'rgba(255,240,170,.15)');
      // cameras
      for (const cm of cams) { cx.save(); cx.translate(cm.x * T, cm.y * T); cx.rotate(cm.ang); cx.fillStyle = '#9aa3b8'; DC.rr(cx, -6, -5, 14, 10, 3); cx.fill(); cx.fillStyle = cm.sus > 0.05 ? '#ff4040' : '#3df'; cx.beginPath(); cx.arc(8, 0, 2.5, 0, 7); cx.fill(); cx.restore(); }
      // coins in flight
      for (const f of coinFx) { const k = Math.min(1, f.t / 0.38), x = DC.lerp(f.sx, f.x, k), y = DC.lerp(f.sy, f.y, k) - Math.sin(k * Math.PI) * 1.2; cx.fillStyle = '#ffd34d'; cx.beginPath(); cx.arc(x * T, y * T, 4, 0, 7); cx.fill(); }
      // guards
      for (const g of guards) {
        cx.save(); cx.translate(g.x * T, g.y * T);
        cx.fillStyle = 'rgba(0,0,0,.35)'; cx.beginPath(); cx.ellipse(0, 8, 12, 5, 0, 0, 7); cx.fill();
        cx.rotate(g.ang); cx.fillStyle = '#2b4c8c'; cx.beginPath(); cx.arc(0, 0, 11, 0, 7); cx.fill(); cx.fillStyle = '#1a2f5c'; cx.beginPath(); cx.arc(2, 0, 7, 0, 7); cx.fill(); cx.fillStyle = '#ffe9a6'; cx.fillRect(9, 3, 7, 4);
        cx.restore();
        const mark = g.sus > 0.05 ? '!' : g.state === 'investigate' ? '?' : '';
        if (mark) { cx.fillStyle = mark === '!' ? '#ff5050' : '#ffd34d'; cx.font = '700 20px Fredoka, system-ui'; cx.textAlign = 'center'; cx.fillText(mark, g.x * T, g.y * T - 18); }
        if (g.sus > 0.05) { cx.fillStyle = 'rgba(0,0,0,.6)'; cx.fillRect(g.x * T - 14, g.y * T - 34, 28, 5); cx.fillStyle = '#ff5050'; cx.fillRect(g.x * T - 14, g.y * T - 34, 28 * Math.min(1, g.sus), 5); }
      }
      // player
      cx.save(); cx.translate(pl.x * T, pl.y * T + Math.sin(pl.bob) * 1.2);
      cx.fillStyle = 'rgba(0,0,0,.35)'; cx.beginPath(); cx.ellipse(0, 9, 11, 4, 0, 0, 7); cx.fill();
      cx.fillStyle = '#1b1b24'; cx.beginPath(); cx.arc(0, 0, 10, 0, 7); cx.fill(); cx.strokeStyle = '#B98CFF'; cx.lineWidth = 2; cx.stroke();
      cx.fillStyle = '#B98CFF'; cx.fillRect(-8 + pl.fx * 3, -3 + pl.fy * 3, 16, 5); cx.fillStyle = '#fff'; cx.fillRect(-5 + pl.fx * 4, -2 + pl.fy * 3, 3, 3); cx.fillRect(2 + pl.fx * 4, -2 + pl.fy * 3, 3, 3);
      if (hasD) { cx.fillStyle = '#9ef0ff'; cx.beginPath(); cx.arc(-pl.fx * 9, -pl.fy * 9 - 2, 3, 0, 7); cx.fill(); }
      cx.restore();
      P.draw(cx);
      // coin button
      if (TOUCH) {
      cx.globalAlpha = coins ? 0.75 : 0.3; cx.fillStyle = 'rgba(30,26,50,.85)'; cx.beginPath(); cx.arc(COINBTN.x, COINBTN.y, COINBTN.r, 0, 7); cx.fill(); cx.strokeStyle = '#ffd34d'; cx.lineWidth = 3; cx.stroke();
      cx.fillStyle = '#ffd34d'; cx.beginPath(); cx.arc(COINBTN.x, COINBTN.y - 6, 13, 0, 7); cx.fill(); cx.fillStyle = '#fff'; cx.font = '700 13px Fredoka, system-ui'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(`×${coins}`, COINBTN.x, COINBTN.y + 20); cx.globalAlpha = 1;
      }
      if (stick.on) { cx.strokeStyle = 'rgba(255,255,255,.25)'; cx.lineWidth = 3; cx.beginPath(); cx.arc(stick.sx, stick.sy, 44, 0, 7); cx.stroke(); cx.fillStyle = 'rgba(255,255,255,.25)'; cx.beginPath(); cx.arc(stick.sx + DC.clamp(stick.x - stick.sx, -44, 44), stick.sy + DC.clamp(stick.y - stick.sy, -44, 44), 18, 0, 7); cx.fill(); }
      // overlays
      if (mode === 'busted') { cx.fillStyle = `rgba(200,20,40,${Math.min(0.5, modeT)})`; cx.fillRect(0, 0, W, H); cx.fillStyle = '#fff'; cx.font = '700 64px Fredoka, system-ui'; cx.textAlign = 'center'; cx.fillText('BUSTED', W / 2, H / 2 - 10); cx.font = '600 20px Fredoka, system-ui'; cx.fillText(msg + (lives > 0 ? ` · ${lives} ❤️ left` : ''), W / 2, H / 2 + 30); }
      else if (mode === 'clear') { cx.fillStyle = 'rgba(10,30,20,.55)'; cx.fillRect(0, 0, W, H); cx.fillStyle = '#5ee07a'; cx.font = '700 54px Fredoka, system-ui'; cx.textAlign = 'center'; cx.fillText('Clean job', W / 2, H / 2 - 10); cx.fillStyle = '#fff'; cx.font = '600 20px Fredoka, system-ui'; cx.fillText(msg, W / 2, H / 2 + 30); }
      else if (msgT > 0) { cx.globalAlpha = Math.min(1, msgT); cx.fillStyle = 'rgba(0,0,0,.6)'; DC.rr(cx, W / 2 - 200, 10, 400, 34, 10); cx.fill(); cx.fillStyle = '#fff'; cx.font = '600 16px Fredoka, system-ui'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(msg, W / 2, 27); cx.globalAlpha = 1; }
      cx.restore();
    });
    load(0);
  }
});
