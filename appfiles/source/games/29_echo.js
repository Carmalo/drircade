/* ===== 29 Echo (horror: blind sonar maze) ===== */
DC.register({
  id: 'echo', wide: true, cat: 'horror', isNew: true, name: 'Echo', emoji: '🦇', color: '#4FD1C5', tag: 'Blind maze. It hunts by sound.',
  how: 'You cannot see. Ping (Space / click / right side of screen) to light up the walls, but the thing in the dark hears every ping. Grab the key, find the exit. Move with WASD / arrows or drag on the left.',
  create(api) {
    const W = 960, H = 540, { cx, cv, pt } = api.canvas(W, H, { bg: '#020306' }), S = DC.sfx;
    let level = 0, grid, cols, rows, T, ox, oy, pl, mon, key, exit, hasKey, pings, lit, ghost, mode = 'play', modeT = 0, stepT = 0, growlT = 2, beatT = 0, pingCD = 0, flash = 0;
    const keys = {}, stick = { on: false, id: null, sx: 0, sy: 0, x: 0, y: 0 };

    // ---------- spatial audio ----------
    function panTone(type, f0, f1, dur, vol, pan) {
      const a = DC.audio.get(); if (!a) return;
      const t = a.currentTime, o = a.createOscillator(), g = a.createGain(), p = a.createStereoPanner ? a.createStereoPanner() : null;
      o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      if (p) { p.pan.value = DC.clamp(pan, -1, 1); o.connect(g).connect(p).connect(DC.audio.master); } else o.connect(g).connect(DC.audio.master);
      o.start(t); o.stop(t + dur + 0.05);
    }
    const pingSound = () => { [0, 0.18, 0.36, 0.54].forEach((d, i) => api.after(d * 1000, () => panTone('sine', 1760, 1500, 0.35, 0.22 / (i + 1), 0))); };
    function growl() {
      const dx = mon.x - pl.x, dy = mon.y - pl.y, d = Math.hypot(dx, dy), v = DC.clamp(0.4 / (0.6 + d * 0.35), 0.01, 0.4);
      panTone('sawtooth', 70, 48, 0.9, v, dx / 6); panTone('sine', 140, 90, 0.7, v * 0.6, dx / 6);
    }

    // ---------- maze ----------
    function build() {
      const cw = Math.min(6 + level, 14), ch = Math.min(4 + Math.floor(level / 1.5), 8);
      cols = cw * 2 + 1; rows = ch * 2 + 1; grid = Array.from({ length: rows }, () => Array(cols).fill(1));
      const st = [[0, 0]], seen = new Set(['0,0']); grid[1][1] = 0;
      while (st.length) {
        const [x, y] = st[st.length - 1];
        const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [x + a, y + b, a, b]).filter(([a, b]) => a >= 0 && b >= 0 && a < cw && b < ch && !seen.has(a + ',' + b));
        if (!nb.length) { st.pop(); continue; }
        const [nx, ny, a, b] = DC.pick(nb); seen.add(nx + ',' + ny);
        grid[y * 2 + 1 + b][x * 2 + 1 + a] = 0; grid[ny * 2 + 1][nx * 2 + 1] = 0; st.push([nx, ny]);
      }
      // braid: knock out some walls so there are loops to escape through
      for (let i = 0; i < cw * ch * 0.18; i++) {
        const x = DC.randi(1, cols - 2), y = DC.randi(1, rows - 2);
        if (grid[y][x] && ((grid[y][x - 1] === 0 && grid[y][x + 1] === 0 && grid[y - 1][x] && grid[y + 1][x]) || (grid[y - 1][x] === 0 && grid[y + 1][x] === 0 && grid[y][x - 1] && grid[y][x + 1]))) grid[y][x] = 0;
      }
      T = Math.floor(Math.min((W - 20) / cols, (H - 20) / rows)); ox = (W - cols * T) / 2; oy = (H - rows * T) / 2;
      pl = { x: 1.5, y: 1.5 };
      const far = (a, b) => { const d = bfs(Math.floor(a), Math.floor(b)); let best = null, bd = -1; for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (d[y][x] > bd && d[y][x] < 1e9) { bd = d[y][x]; best = [x, y]; } return [best, d]; };
      const [ex, d0] = far(1, 1); exit = { x: ex[0] + 0.5, y: ex[1] + 0.5 };
      // key: far from both start and exit
      const d1 = bfs(ex[0], ex[1]); let kb = null, ks = -1;
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (!grid[y][x]) { const s = Math.min(d0[y][x], d1[y][x]); if (s > ks && s < 1e9) { ks = s; kb = [x, y]; } }
      key = { x: kb[0] + 0.5, y: kb[1] + 0.5 };
      // monster spawns near the key side, away from player
      let mb = null, ms = -1; for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (!grid[y][x] && d0[y][x] > ms * 0.98 && d0[y][x] < 1e9 && Math.abs(x - ex[0]) + Math.abs(y - ex[1]) > 4) { if (d0[y][x] > ms) { ms = d0[y][x]; mb = [x, y]; } }
      mon = { x: mb[0] + 0.5, y: mb[1] + 0.5, path: [], target: null, repath: 0, hunt: false };
      hasKey = false; pings = []; lit = Array.from({ length: rows }, () => Array(cols).fill(-99)); ghost = null; mode = 'play'; modeT = 0;
      api.info(`<b>Depth ${level + 1}</b> &nbsp; Find the key 🗝️ then the exit. Every ping gives you away.`);
      api.after(300, () => ping(pl.x, pl.y, 7, true));
    }
    function bfs(sx, sy) {
      const d = Array.from({ length: rows }, () => Array(cols).fill(1e9)); d[sy][sx] = 0; const q = [[sx, sy]];
      while (q.length) { const [x, y] = q.shift(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + a, ny = y + b; if (grid[ny]?.[nx] === 0 && d[ny][nx] > d[y][x] + 1) { d[ny][nx] = d[y][x] + 1; q.push([nx, ny]); } } }
      return d;
    }
    function pathTo(sx, sy, tx, ty) {
      const d = bfs(tx, ty); if (d[sy]?.[sx] >= 1e9) return [];
      const p = []; let x = sx, y = sy;
      while (!(x === tx && y === ty) && p.length < 400) { let bx = x, by = y; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (d[y + b]?.[x + a] < d[by][bx]) { bx = x + a; by = y + b; } if (bx === x && by === y) break; x = bx; y = by; p.push([x + 0.5, y + 0.5]); }
      return p;
    }

    // ---------- sound events ----------
    function ping(x, y, maxR, silent) {
      pings.push({ x, y, r: 0, max: maxR, born: performance.now() / 1000 });
      if (!silent) { pingSound(); heard(x, y, 99); }
    }
    function heard(x, y, range) {
      if (Math.hypot(mon.x - x, mon.y - y) > range) return;
      mon.target = [Math.floor(x), Math.floor(y)]; mon.hunt = true; mon.repath = 0;
    }
    function doPing() { if (mode !== 'play' || pingCD > 0) return; pingCD = 0.9; ping(pl.x, pl.y, 8.5); }

    // ---------- input ----------
    const KM = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
    api.on(window, 'keydown', e => { if (KM[e.code]) { keys[KM[e.code]] = 1; e.preventDefault(); } if (e.code === 'Space') { e.preventDefault(); doPing(); } });
    api.on(window, 'keyup', e => { if (KM[e.code]) keys[KM[e.code]] = 0; });
    api.on(cv, 'pointerdown', e => {
      DC.audio.get(); const p = pt(e);
      if (e.pointerType === 'mouse') { doPing(); return; }
      if (p.x < W * 0.55 && !stick.on) { stick.on = true; stick.id = e.pointerId; stick.sx = stick.x = p.x; stick.sy = stick.y = p.y; cv.setPointerCapture?.(e.pointerId); }
      else doPing();
    });
    api.on(cv, 'pointermove', e => { if (stick.on && e.pointerId === stick.id) { const p = pt(e); stick.x = p.x; stick.y = p.y; } });
    const up = e => { if (e.pointerId === stick.id) stick.on = false; };
    api.on(cv, 'pointerup', up); api.on(cv, 'pointercancel', up);

    const solid = (x, y) => grid[Math.floor(y)]?.[Math.floor(x)] !== 0;
    function moveCircle(o, dx, dy, r) {
      o.x += dx; if (solid(o.x + Math.sign(dx) * r, o.y - r * 0.8) || solid(o.x + Math.sign(dx) * r, o.y + r * 0.8)) o.x = dx > 0 ? Math.floor(o.x + r) - r - 0.001 : Math.floor(o.x - r) + 1 + r + 0.001;
      o.y += dy; if (solid(o.x - r * 0.8, o.y + Math.sign(dy) * r) || solid(o.x + r * 0.8, o.y + Math.sign(dy) * r)) o.y = dy > 0 ? Math.floor(o.y + r) - r - 0.001 : Math.floor(o.y - r) + 1 + r + 0.001;
    }

    function update(dt, now) {
      modeT += dt; pingCD -= dt; flash = Math.max(0, flash - dt);
      if (mode === 'caught') { if (modeT > 1.2) api.end(level, { title: 'It heard you', msg: `Made it to depth ${level + 1}` }); return; }
      if (mode === 'clear') { if (modeT > 1.4) { level++; api.score(level); build(); } return; }
      // player move
      let mx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0), my = (keys.d ? 1 : 0) - (keys.u ? 1 : 0);
      if (stick.on) { const dx = stick.x - stick.sx, dy = stick.y - stick.sy, d = Math.hypot(dx, dy); if (d > 8) { mx = dx / Math.max(d, 40); my = dy / Math.max(d, 40); } }
      const ml = Math.hypot(mx, my); if (ml > 1) { mx /= ml; my /= ml; }
      const sp = 2.7;
      if (ml > 0.05) {
        moveCircle(pl, mx * sp * dt, 0, 0.28); moveCircle(pl, 0, my * sp * dt, 0.28);
        stepT += dt * Math.min(1, ml); if (stepT > 0.42) { stepT = 0; ping(pl.x, pl.y, 1.5, true); S.tick(0.5); heard(pl.x, pl.y, 3.2); }
      }
      // key / exit
      if (!hasKey && Math.hypot(pl.x - key.x, pl.y - key.y) < 0.5) { hasKey = true; S.coin(1); S.ding(1.2); ping(key.x, key.y, 4, true); api.info(`<b>Depth ${level + 1}</b> &nbsp; Got the key. Now find the exit 🚪`); }
      if (hasKey && Math.hypot(pl.x - exit.x, pl.y - exit.y) < 0.55) { mode = 'clear'; modeT = 0; S.win(); ping(exit.x, exit.y, 30, true); return; }
      // pings expand, light walls
      for (const p of pings) {
        p.r += dt * 13;
        const r0 = p.r - dt * 13 - 0.6, r1 = p.r;
        for (let y = Math.max(0, Math.floor(p.y - r1 - 1)); y < Math.min(rows, p.y + r1 + 1); y++) for (let x = Math.max(0, Math.floor(p.x - r1 - 1)); x < Math.min(cols, p.x + r1 + 1); x++) {
          if (!grid[y][x]) continue; const d = Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y); if (d >= r0 && d <= r1 + 0.5) lit[y][x] = Math.max(lit[y][x], now - (1 - Math.min(1, p.max / 8.5)) * 1.2);
        }
        const dm = Math.hypot(mon.x - p.x, mon.y - p.y); if (!p.sawMon && dm <= p.r && dm <= p.max) { p.sawMon = true; ghost = { x: mon.x, y: mon.y, t: now }; }
      }
      pings = pings.filter(p => p.r < p.max);
      // monster
      const dpl = Math.hypot(mon.x - pl.x, mon.y - pl.y);
      if (dpl < 1.6) { mon.target = [Math.floor(pl.x), Math.floor(pl.y)]; mon.hunt = true; }
      mon.repath -= dt;
      if (mon.repath <= 0) {
        mon.repath = 0.35;
        if (!mon.target) mon.target = (() => { for (;;) { const x = DC.randi(1, cols - 2), y = DC.randi(1, rows - 2); if (!grid[y][x]) return [x, y]; } })();
        mon.path = pathTo(Math.floor(mon.x), Math.floor(mon.y), mon.target[0], mon.target[1]);
      }
      const msp = (mon.hunt ? 2.0 + level * 0.12 : 1.1) * (dpl < 1.6 ? 1.15 : 1);
      if (mon.path.length) {
        const [tx, ty] = mon.path[0], dx = tx - mon.x, dy = ty - mon.y, d = Math.hypot(dx, dy);
        if (d < 0.08) mon.path.shift(); else { const s = Math.min(d, msp * dt); mon.x += dx / d * s; mon.y += dy / d * s; }
      } else { mon.target = null; mon.hunt = false; }
      if (dpl < 0.5) { mode = 'caught'; modeT = 0; flash = 1.2; api.shake(28); S.buzz(); panTone('sawtooth', 220, 40, 1.0, 0.5, 0); panTone('square', 600, 90, 0.6, 0.25, 0); return; }
      // ambience: growl + heartbeat
      growlT -= dt; if (growlT <= 0) { growlT = DC.rand(1.8, 3.4); growl(); }
      beatT -= dt; if (beatT <= 0) { beatT = DC.clamp(dpl * 0.12, 0.32, 1.3); if (dpl < 8) { S.thud(0.6); api.after(140, () => S.thud(0.5)); } }
    }

    api.loop((dt, now) => {
      update(dt, now);
      cx.save(); api.applyShake(cx, dt);
      cx.fillStyle = '#020306'; cx.fillRect(0, 0, W, H);
      // walls
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        if (!grid[y][x]) continue; const k = 1 - (now - lit[y][x]) / 2.2; if (k <= 0) continue;
        const px = ox + x * T, py = oy + y * T;
        cx.fillStyle = `rgba(79,209,197,${k * 0.16})`; cx.fillRect(px, py, T, T);
        cx.strokeStyle = `rgba(140,255,240,${k * 0.85})`; cx.lineWidth = 1.5;
        cx.beginPath();
        if (!grid[y - 1]?.[x]) { cx.moveTo(px, py); cx.lineTo(px + T, py); }
        if (!grid[y + 1]?.[x]) { cx.moveTo(px, py + T); cx.lineTo(px + T, py + T); }
        if (!grid[y]?.[x - 1]) { cx.moveTo(px, py); cx.lineTo(px, py + T); }
        if (!grid[y]?.[x + 1]) { cx.moveTo(px + T, py); cx.lineTo(px + T, py + T); }
        cx.stroke();
      }
      // ping rings
      for (const p of pings) { const k = 1 - p.r / p.max; cx.strokeStyle = `rgba(160,255,245,${k * 0.5})`; cx.lineWidth = 2; cx.beginPath(); cx.arc(ox + p.x * T, oy + p.y * T, p.r * T, 0, 7); cx.stroke(); }
      // key & exit (faint shimmer always, bright when lit)
      const pulse = 0.5 + Math.sin(now * 3) * 0.5;
      if (!hasKey) { cx.save(); cx.shadowColor = '#ffd34d'; cx.shadowBlur = 14; cx.fillStyle = `rgba(255,211,77,${0.25 + pulse * 0.3})`; cx.beginPath(); cx.arc(ox + key.x * T, oy + key.y * T, T * 0.18, 0, 7); cx.fill(); cx.restore(); }
      cx.save(); cx.globalAlpha = hasKey ? 0.5 + pulse * 0.5 : 0.18; cx.strokeStyle = hasKey ? '#5ee07a' : '#888'; cx.lineWidth = 2; cx.strokeRect(ox + (exit.x - 0.35) * T, oy + (exit.y - 0.35) * T, T * 0.7, T * 0.7); cx.restore();
      // ghost of where the monster was when the ping hit it
      if (ghost) {
        const k = 1 - (now - ghost.t) / 2.2;
        if (k > 0) {
          const gx = ox + ghost.x * T, gy = oy + ghost.y * T;
          cx.save(); cx.globalAlpha = k; cx.shadowColor = '#ff2d55'; cx.shadowBlur = 18; cx.fillStyle = '#ff2d55';
          cx.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + now * 2, r = T * (0.32 + (i % 2) * 0.16); cx.lineTo(gx + Math.cos(a) * r, gy + Math.sin(a) * r); } cx.fill();
          cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(gx - T * 0.1, gy - T * 0.05, 2.2, 0, 7); cx.arc(gx + T * 0.1, gy - T * 0.05, 2.2, 0, 7); cx.fill(); cx.restore();
        }
      }
      // player
      const px = ox + pl.x * T, py = oy + pl.y * T;
      const g = cx.createRadialGradient(px, py, 2, px, py, T * 1.1); g.addColorStop(0, 'rgba(255,255,255,.18)'); g.addColorStop(1, 'rgba(255,255,255,0)'); cx.fillStyle = g; cx.beginPath(); cx.arc(px, py, T * 1.1, 0, 7); cx.fill();
      cx.fillStyle = '#f4eeff'; cx.beginPath(); cx.arc(px, py, T * 0.2, 0, 7); cx.fill();
      // ping cooldown ring
      if (pingCD > 0) { cx.strokeStyle = 'rgba(160,255,245,.6)'; cx.lineWidth = 2; cx.beginPath(); cx.arc(px, py, T * 0.32, -Math.PI / 2, -Math.PI / 2 + (1 - pingCD / 0.9) * Math.PI * 2); cx.stroke(); }
      // touch stick
      if (stick.on) { cx.strokeStyle = 'rgba(255,255,255,.25)'; cx.lineWidth = 3; cx.beginPath(); cx.arc(stick.sx, stick.sy, 44, 0, 7); cx.stroke(); cx.fillStyle = 'rgba(255,255,255,.25)'; cx.beginPath(); cx.arc(stick.sx + DC.clamp(stick.x - stick.sx, -44, 44), stick.sy + DC.clamp(stick.y - stick.sy, -44, 44), 18, 0, 7); cx.fill(); }
      // fear vignette (closer = redder)
      const dm = Math.hypot(mon.x - pl.x, mon.y - pl.y), fear = DC.clamp(1 - dm / 6, 0, 1);
      const vg = cx.createRadialGradient(W / 2, H / 2, 160, W / 2, H / 2, 600); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(${Math.round(120 * fear)},0,10,${0.5 + fear * 0.4})`); cx.fillStyle = vg; cx.fillRect(0, 0, W, H);
      if (flash > 0) { cx.fillStyle = `rgba(255,30,60,${Math.min(0.85, flash)})`; cx.fillRect(0, 0, W, H); cx.fillStyle = '#000'; cx.font = '700 80px Fredoka, system-ui'; cx.textAlign = 'center'; cx.fillText('CAUGHT', W / 2, H / 2 + 28); }
      if (mode === 'clear') { cx.fillStyle = `rgba(94,224,122,${Math.min(0.3, modeT)})`; cx.fillRect(0, 0, W, H); cx.fillStyle = '#fff'; cx.font = '700 46px Fredoka, system-ui'; cx.textAlign = 'center'; cx.fillText(`Depth ${level + 1} escaped`, W / 2, H / 2); }
      // touch hint
      if (matchMedia('(pointer:coarse)').matches) { cx.fillStyle = 'rgba(160,255,245,.25)'; cx.font = '600 15px Fredoka, system-ui'; cx.textAlign = 'center'; cx.fillText('drag here to move', W * 0.22, H - 16); cx.fillText('tap here to ping', W * 0.8, H - 16); }
      cx.restore();
    });
    build();
  }
});
