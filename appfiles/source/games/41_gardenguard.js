/* ===== 41 Garden Guard (inspired by lane-defence plant games) ===== */
DC.register({
  id: 'gardenguard', wide: true, cat: 'puzzle', isNew: true, name: 'Garden Guard', emoji: '🌻', color: '#8BD45A', tag: 'Plant a defence vs slimes',
  how: 'Tap a seed card, then tap a tile to plant it. Sunblooms make ☀️ sun, tap the sun to collect it. Shooters, walls and peppers stop the slimes. If a slime reaches your house twice in a lane, game over.',
  create(api) {
    const W = 960, H = 540, { cx, cv, pt } = api.canvas(W, H, { bg: '#4E8F3A' }), P = api.P, S = DC.sfx;
    const ROWS = 5, COLS = 9, CW = 84, CH = 84, GX = 150, GY = 104;
    const PL = [
      { id: 'sun', n: 'Sunbloom', i: '🌻', cost: 50, hp: 60, cd: 6 },
      { id: 'shoot', n: 'Pea Pod', i: '🌱', cost: 100, hp: 60, cd: 6 },
      { id: 'wall', n: 'Rock Bud', i: '🪨', cost: 50, hp: 450, cd: 18 },
      { id: 'frost', n: 'Frost Pod', i: '❄️', cost: 150, hp: 60, cd: 10 },
      { id: 'twin', n: 'Twin Pod', i: '🌿', cost: 200, hp: 70, cd: 12 },
      { id: 'pepper', n: 'Pop Pepper', i: '🌶️', cost: 125, hp: 999, cd: 30 },
    ];
    let sun = 150, grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null)), slimes = [], peas = [], suns = [], sel = null, shovel = false, cds = {}, wave = 0, waveT = 14, toSpawn = [], spawnT = 0, kills = 0, mowers = Array(ROWS).fill(true), over = false, t = 0, skyT = 6, banner = null;
    PL.forEach(p => cds[p.id] = 0);
    const cellAt = (x, y) => { const c = Math.floor((x - GX) / CW), r = Math.floor((y - GY) / CH); return r >= 0 && r < ROWS && c >= 0 && c < COLS ? { r, c } : null; };
    function startWave() {
      wave++; const n = 3 + Math.floor(wave * 2.2); toSpawn = [];
      for (let i = 0; i < n; i++) { const r = Math.random(); toSpawn.push(wave > 5 && r < .12 ? 'big' : wave > 3 && r < .3 ? 'fast' : wave > 1 && r < .55 ? 'cone' : 'basic'); }
      if (wave % 4 === 0) toSpawn.push('big', 'big');
      spawnT = 1; banner = { txt: wave % 4 === 0 ? `BIG WAVE ${wave}!` : `Wave ${wave}`, t: 2 }; S.ding(.8);
    }
    function spawnSlime(k) {
      const D = { basic: { hp: 100, spd: 18, col: '#9B6BFF', dmg: 20 }, cone: { hp: 260, spd: 18, col: '#FF8A4C', dmg: 20 }, fast: { hp: 90, spd: 38, col: '#5CC8FF', dmg: 20 }, big: { hp: 900, spd: 12, col: '#FF5D73', dmg: 60 } }[k];
      const hpS = 1 + wave * .06;
      slimes.push({ k, ...D, hp: D.hp * hpS, max: D.hp * hpS, r: DC.randi(0, ROWS - 1), x: W + 30, slow: 0, eat: null, hit: 0, wob: Math.random() * 6 });
    }
    api.on(cv, 'pointerdown', e => {
      e.preventDefault(); if (over) return; const p = pt(e);
      for (const s of suns) if (!s.got && Math.hypot(p.x - s.x, p.y - s.y) < 34) { collect(s); return; }
      // seed bar
      if (p.y < 92) {
        PL.forEach((pl, i) => { const x = 12 + i * 86; if (p.x > x && p.x < x + 80) { if (sun >= pl.cost && cds[pl.id] <= 0) { sel = sel === pl.id ? null : pl.id; shovel = false; S.click(1.2); } else S.buzz(); } });
        if (p.x > W - 92) { shovel = !shovel; sel = null; S.click(.9); }
        return;
      }
      const c = cellAt(p.x, p.y); if (!c) return;
      if (shovel) { if (grid[c.r][c.c]) { grid[c.r][c.c] = null; S.squish(1.3); P.burst(GX + c.c * CW + CW / 2, GY + c.r * CH + CH / 2, '#8B5A3C', 10, 160); } shovel = false; return; }
      if (sel && !grid[c.r][c.c]) {
        const d = PL.find(x => x.id === sel); sun -= d.cost; cds[sel] = d.cd;
        grid[c.r][c.c] = { id: sel, hp: d.hp, max: d.hp, t: sel === 'sun' ? 5 : 0, fuse: sel === 'pepper' ? 1 : 0, sq: 1 };
        S.squish(1.6); S.pop(1.2); P.burst(GX + c.c * CW + CW / 2, GY + c.r * CH + CH * .7, '#6B4A2A', 10, 140, { kind: 'sq', size: 4 });
        sel = null;
      }
    });
    api.on(window, 'keydown', e => { const n = +e.key; if (n >= 1 && n <= PL.length) { const pl = PL[n - 1]; if (sun >= pl.cost && cds[pl.id] <= 0) { sel = pl.id; shovel = false; S.click(1.2); } } if (e.code === 'KeyS') { shovel = !shovel; sel = null; } if (e.code === 'Escape') { sel = null; shovel = false; } });
    function collect(s) { s.got = true; sun += s.v; S.coin(1.4); P.text(s.x, s.y, '+' + s.v, '#FFD34D', 20); }
    function addSun(x, y, v = 25, fall) { suns.push({ x, y, ty: fall ? DC.rand(GY + 20, GY + ROWS * CH - 20) : y + 20, v, t: 0, fall }); }
    api.loop((dt, now) => {
      t += dt;
      if (!over) {
        for (const k in cds) cds[k] = Math.max(0, cds[k] - dt);
        skyT -= dt; if (skyT <= 0) { skyT = DC.rand(7, 11); addSun(DC.rand(GX + 30, GX + COLS * CW - 30), -20, 25, true); }
        if (!toSpawn.length && !slimes.length) { waveT -= dt; if (waveT <= 0) { startWave(); waveT = 8; } }
        if (toSpawn.length) { spawnT -= dt; if (spawnT <= 0) { spawnSlime(toSpawn.shift()); spawnT = Math.max(1.2, 6 - wave * .35) * DC.rand(.6, 1.3); } }
        // plants
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
          const p = grid[r][c]; if (!p) continue; p.sq = Math.max(0, p.sq - dt * 3);
          const x = GX + c * CW + CW / 2, y = GY + r * CH + CH / 2;
          const ahead = slimes.some(s => s.r === r && s.x > x - 10 && s.x < W);
          if (p.id === 'sun') { p.t -= dt; if (p.t <= 0) { p.t = 14; addSun(x + 14, y - 10, 25); p.sq = 1; S.ding(1.6); } }
          if ((p.id === 'shoot' || p.id === 'frost' || p.id === 'twin') && ahead) { p.t -= dt; if (p.t <= 0) { p.t = 1.4; p.sq = .6; peas.push({ r, x: x + 20, y: y - 12, frost: p.id === 'frost' }); if (p.id === 'twin') api.after(180, () => peas.push({ r, x: x + 20, y: y - 12 })); S.pop(2); } }
          if (p.id === 'pepper') { p.fuse -= dt; if (p.fuse <= 0) { grid[r][c] = null; S.bigpop(.6); S.thud(.7); api.shake(12); P.burst(x, y, ['#FF5D73', '#FF8A4C', '#FFD34D'], 50, 380); for (const s of slimes) if (Math.abs(s.r - r) <= 1 && Math.abs(s.x - x) < CW * 1.6) { s.hp -= 1800; s.hit = .2; } } }
        }
        for (const pe of peas) {
          pe.x += 420 * dt;
          for (const s of slimes) if (s.r === pe.r && s.hp > 0 && Math.abs(s.x - pe.x) < 22) { s.hp -= 20; s.hit = .1; if (pe.frost) s.slow = 3; pe.gone = true; S.squish(2 + Math.random() * .4); P.burst(pe.x, pe.y, pe.frost ? '#BDE8FF' : '#8BE06A', 5, 100, { size: 3, life: .3 }); break; }
          if (pe.x > W + 20) pe.gone = true;
        }
        peas = peas.filter(p => !p.gone);
        for (const s of slimes) {
          s.hit = Math.max(0, s.hit - dt); s.slow = Math.max(0, s.slow - dt); s.wob += dt * (s.slow ? 3 : 6);
          if (s.hp <= 0) { if (!s.dead) { s.dead = true; kills++; api.score(kills * 10 + (wave - 1) * 50); S.pop(.7); P.burst(s.x, GY + s.r * CH + CH / 2, s.col, 18, 220, { kind: 'blob' }); if (Math.random() < .2) addSun(s.x, GY + s.r * CH + 20, 25); } continue; }
          const c = Math.floor((s.x - 20 - GX) / CW), pl = c >= 0 && c < COLS ? grid[s.r][c] : null;
          if (pl && pl.id !== 'pepper' && s.x - 20 < GX + c * CW + CW * .8) { pl.hp -= s.dmg * dt * (s.slow ? .5 : 1); if (Math.random() < dt * 3) S.squish(1.8); if (pl.hp <= 0) { grid[s.r][c] = null; S.thud(1); } }
          else s.x -= s.spd * (s.slow ? .5 : 1) * dt;
          if (s.x < GX - 20) {
            if (mowers[s.r]) { mowers[s.r] = 'go'; S.whoosh(.8); S.zap(.5); for (const o of slimes) if (o.r === s.r) o.hp = 0; mowers[s.r] = { x: GX - 50, r: s.r }; }
            else if (!over) { over = true; S.lose(); api.shake(14); api.after(1200, () => api.end(kills * 10 + (wave - 1) * 50, { title: 'The slimes got in!', msg: `Held out ${wave} waves · ${kills} slimes popped` })); }
          }
        }
        slimes = slimes.filter(s => !s.dead);
        for (let r = 0; r < ROWS; r++) { const m = mowers[r]; if (m && typeof m === 'object') { m.x += 600 * dt; if (m.x > W + 60) mowers[r] = false; } }
        for (const s of suns) { s.t += dt; if (s.fall) s.y = Math.min(s.ty, s.y + 80 * dt); else s.y = DC.lerp(s.y, s.ty, dt * 3); if (s.t > 9 && !s.got) { s.x = DC.lerp(s.x, 60, dt * 4); s.y = DC.lerp(s.y, 46, dt * 4); if (s.t > 10) collect(s); } }
        suns = suns.filter(s => !s.got);
      }
      if (banner) { banner.t -= dt; if (banner.t <= 0) banner = null; }
      P.update(dt);
      // ---- draw ----
      cx.save(); api.applyShake(cx, dt);
      cx.fillStyle = '#4E8F3A'; cx.fillRect(-10, -10, W + 20, H + 20);
      // house
      cx.fillStyle = '#C98A55'; cx.fillRect(0, GY - 10, GX - 60, ROWS * CH + 20); cx.fillStyle = '#A86B3C'; for (let y = GY; y < GY + ROWS * CH; y += 18) cx.fillRect(0, y, GX - 60, 3);
      cx.fillStyle = '#FF6FA3'; cx.beginPath(); cx.moveTo(-10, GY - 10); cx.lineTo(GX - 50, GY - 10); cx.lineTo(GX - 50, GY + ROWS * CH + 10); cx.lineTo(-10, GY + ROWS * CH + 10); cx.globalAlpha = .0; cx.fill(); cx.globalAlpha = 1;
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { cx.fillStyle = (r + c) % 2 ? '#7CC456' : '#8BD45A'; cx.fillRect(GX + c * CW, GY + r * CH, CW, CH); }
      cx.fillStyle = 'rgba(0,0,0,.08)'; cx.fillRect(GX, GY + ROWS * CH, COLS * CW, 6);
      // hover target
      for (let r = 0; r < ROWS; r++) { const m = mowers[r]; const x = typeof m === 'object' && m ? m.x : GX - 44; if (m) { cx.font = '34px system-ui'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('🛒', x, GY + r * CH + CH / 2); } }
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        const p = grid[r][c]; if (!p) continue; const x = GX + c * CW + CW / 2, y = GY + r * CH + CH / 2, d = PL.find(q => q.id === p.id);
        cx.fillStyle = 'rgba(0,0,0,.18)'; cx.beginPath(); cx.ellipse(x, y + 28, 26, 7, 0, 0, 7); cx.fill();
        const s = 1 + p.sq * .15 + (p.id === 'pepper' ? (1 - p.fuse) * .4 + Math.sin(t * 40) * .05 : Math.sin(t * 3 + c) * .03);
        cx.save(); cx.translate(x, y + 26); cx.scale(s, 2 - s); cx.font = '50px system-ui'; cx.textAlign = 'center'; cx.textBaseline = 'bottom'; cx.fillText(d.i, 0, 6); cx.restore();
        if (p.hp < p.max && p.id !== 'pepper') { cx.fillStyle = 'rgba(0,0,0,.4)'; cx.fillRect(x - 24, y + 34, 48, 5); cx.fillStyle = '#5EE07A'; cx.fillRect(x - 24, y + 34, 48 * p.hp / p.max, 5); }
      }
      for (const pe of peas) { cx.fillStyle = pe.frost ? '#BDE8FF' : '#7BD448'; cx.beginPath(); cx.arc(pe.x, pe.y, 9, 0, 7); cx.fill(); cx.fillStyle = 'rgba(255,255,255,.5)'; cx.beginPath(); cx.arc(pe.x - 3, pe.y - 3, 3, 0, 7); cx.fill(); }
      for (const s of slimes.slice().sort((a, b) => a.r - b.r)) {
        const y = GY + s.r * CH + CH / 2 + 10, sz = s.k === 'big' ? 38 : s.k === 'fast' ? 22 : 28, w = Math.sin(s.wob) * .1;
        cx.save(); cx.translate(s.x, y + sz * .6); cx.scale(1 + w, 1 - w);
        cx.fillStyle = 'rgba(0,0,0,.2)'; cx.beginPath(); cx.ellipse(0, 2, sz, sz * .25, 0, 0, 7); cx.fill();
        cx.fillStyle = s.hit > 0 ? '#fff' : s.slow ? '#A9D8FF' : s.col; cx.beginPath(); cx.moveTo(-sz, 0); cx.bezierCurveTo(-sz, -sz * 1.6, sz, -sz * 1.6, sz, 0); cx.closePath(); cx.fill();
        cx.fillStyle = 'rgba(255,255,255,.35)'; cx.beginPath(); cx.ellipse(-sz * .35, -sz * .8, sz * .25, sz * .14, -.6, 0, 7); cx.fill();
        cx.fillStyle = '#1A1030'; cx.beginPath(); cx.arc(-sz * .38, -sz * .55, sz * .12, 0, 7); cx.arc(sz * .05, -sz * .55, sz * .12, 0, 7); cx.fill();
        if (s.k === 'cone') { cx.fillStyle = '#FF8A4C'; cx.beginPath(); cx.moveTo(-sz * .5, -sz * 1.05); cx.lineTo(0, -sz * 2); cx.lineTo(sz * .5, -sz * 1.05); cx.fill(); cx.fillStyle = '#fff'; cx.fillRect(-sz * .32, -sz * 1.4, sz * .64, 4); }
        cx.restore();
      }
      for (const s of suns) { const r = 22 + Math.sin(s.t * 4) * 2; cx.fillStyle = 'rgba(255,211,77,.35)'; cx.beginPath(); cx.arc(s.x, s.y, r + 8, 0, 7); cx.fill(); cx.save(); cx.translate(s.x, s.y); cx.rotate(s.t); cx.fillStyle = '#FFB020'; for (let i = 0; i < 8; i++) { cx.rotate(Math.PI / 4); cx.beginPath(); cx.moveTo(0, -r - 4); cx.lineTo(5, -r + 6); cx.lineTo(-5, -r + 6); cx.fill(); } cx.restore(); cx.fillStyle = '#FFD34D'; cx.beginPath(); cx.arc(s.x, s.y, r - 4, 0, 7); cx.fill(); }
      P.draw(cx);
      // seed bar
      cx.fillStyle = 'rgba(40,24,10,.75)'; DC.rr(cx, 4, 4, PL.length * 86 + 14, 86, 14); cx.fill();
      PL.forEach((pl, i) => {
        const x = 12 + i * 86, ok = sun >= pl.cost && cds[pl.id] <= 0, on = sel === pl.id;
        cx.fillStyle = on ? '#FFD34D' : ok ? '#F4E3C1' : '#9C8F7A'; DC.rr(cx, x, 10, 80, 74, 10); cx.fill();
        cx.font = '34px system-ui'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.globalAlpha = ok ? 1 : .45; cx.fillText(pl.i, x + 40, 38); cx.globalAlpha = 1;
        cx.fillStyle = '#3B2400'; cx.font = '700 14px Fredoka, system-ui'; cx.fillText(`☀ ${pl.cost}`, x + 40, 72);
        if (cds[pl.id] > 0) { cx.fillStyle = 'rgba(0,0,0,.45)'; DC.rr(cx, x, 10, 80, 74 * cds[pl.id] / pl.cd, 10); cx.fill(); }
        cx.fillStyle = 'rgba(0,0,0,.35)'; cx.font = '700 11px Fredoka'; cx.fillText(i + 1, x + 9, 20);
      });
      cx.fillStyle = 'rgba(40,24,10,.75)'; DC.rr(cx, PL.length * 86 + 26, 4, 120, 86, 14); cx.fill();
      cx.font = '30px system-ui'; cx.fillText('☀️', PL.length * 86 + 56, 46); cx.fillStyle = '#FFD34D'; cx.font = '700 28px Fredoka, system-ui'; cx.textAlign = 'left'; cx.fillText(sun, PL.length * 86 + 74, 48);
      cx.textAlign = 'center'; cx.fillStyle = shovel ? '#FFD34D' : 'rgba(40,24,10,.75)'; DC.rr(cx, W - 92, 4, 86, 86, 14); cx.fill(); cx.font = '40px system-ui'; cx.fillText('⛏️', W - 49, 47);
      cx.fillStyle = '#fff'; cx.font = '700 18px Fredoka, system-ui'; cx.textAlign = 'right'; cx.fillText(wave ? `Wave ${wave}` : `First wave in ${Math.ceil(waveT)}`, W - 104, 26); cx.fillText(`💀 ${kills}`, W - 104, 54);
      if (banner) { cx.textAlign = 'center'; cx.font = '700 46px Fredoka, system-ui'; cx.lineWidth = 8; cx.strokeStyle = 'rgba(0,0,0,.5)'; cx.globalAlpha = Math.min(1, banner.t * 2); cx.strokeText(banner.txt, W / 2, H / 2); cx.fillStyle = '#FFD34D'; cx.fillText(banner.txt, W / 2, H / 2); cx.globalAlpha = 1; }
      if (sel || shovel) { cx.textAlign = 'center'; cx.font = '600 16px Fredoka, system-ui'; cx.fillStyle = '#fff'; cx.fillText(shovel ? 'Tap a plant to dig it up' : 'Tap a tile to plant', W / 2, H - 14); }
      cx.restore();
    });
  }
});
