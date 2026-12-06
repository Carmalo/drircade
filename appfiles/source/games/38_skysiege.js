/* ===== 38 Sky Siege (inspired by classic fixed-shooter invasion games) ===== */
DC.register({
  id: 'skysiege', cat: 'arcade', isNew: true, name: 'Sky Siege', emoji: '👾', color: '#5EE07A', tag: 'Hold the line vs the swarm',
  how: 'Move with ← → / A D, the mouse or drag your finger. You fire on your own. Shoot the marching swarm before it lands, hide behind the bunkers, and blast the UFO for bonus points.',
  create(api) {
    const W = 480, H = 720, { cx, cv, pt } = api.canvas(W, H, { bg: '#080418' }), P = api.P, S = DC.sfx;
    const SPR = [
      ['..X....X..', '...X..X...', '..XXXXXX..', '.XX.XX.XX.', 'XXXXXXXXXX', 'X.XXXXXX.X', 'X.X....X.X', '...XX.XX..'],
      ['...XXXX...', '.XXXXXXXX.', 'XX.XXXX.XX', 'XXXXXXXXXX', '..XX..XX..', '.XX.XX.XX.', 'X........X', '.X......X.'],
      ['....XX....', '...XXXX...', '..XXXXXX..', '.XX.XX.XX.', '.XXXXXXXX.', '...X..X...', '..X.XX.X..', '.X.X..X.X.'],
    ];
    const ROWC = ['#FF6FA3', '#B98CFF', '#5CC8FF', '#5EE07A', '#FFD34D'];
    let wave = 0, score = 0, lives = 3, ship = { x: W / 2, tx: W / 2, inv: 0 }, shots = [], bombs = [], aliens, dir, stepT, frame = 0, bunkers, ufo = null, ufoT, fireT = 0, mode = 'play', modeT = 0, keys = { l: 0, r: 0 }, t = 0, pointer = false;
    const stars = Array.from({ length: 90 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: DC.rand(.3, 1.4) }));
    function newWave() {
      wave++; aliens = []; dir = 1; stepT = 0; ufoT = DC.rand(10, 18); bombs = []; shots = [];
      const top = 120 + Math.min(5, wave - 1) * 16;
      for (let r = 0; r < 5; r++) for (let c = 0; c < 9; c++) aliens.push({ x: 50 + c * 44, y: top + r * 40, r, kind: r === 0 ? 2 : r < 3 ? 0 : 1, alive: true });
      if (wave === 1 || wave % 3 === 1) {
        bunkers = [];
        for (let b = 0; b < 4; b++) { const bx = 50 + b * 115; for (let y = 0; y < 6; y++) for (let x = 0; x < 10; x++) { if ((y === 0 && (x < 2 || x > 7)) || (y > 3 && x > 2 && x < 7)) continue; bunkers.push({ x: bx + x * 6, y: H - 175 + y * 6, hp: 2 }); } }
      }
      mode = 'intro'; modeT = 0;
    }
    newWave();
    api.on(window, 'keydown', e => { if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.l = 1; if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.r = 1; });
    api.on(window, 'keyup', e => { if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.l = 0; if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.r = 0; });
    api.on(cv, 'pointermove', e => { if (e.pointerType === 'mouse' || pointer) ship.tx = pt(e).x; });
    api.on(cv, 'pointerdown', e => { e.preventDefault(); pointer = true; ship.tx = pt(e).x; });
    api.on(window, 'pointerup', () => pointer = false);
    const alive = () => aliens.filter(a => a.alive);
    function hitBunker(x, y, r) { for (const b of bunkers) if (b.hp > 0 && Math.abs(b.x + 3 - x) < 3 + r && Math.abs(b.y + 3 - y) < 3 + r) { b.hp--; P.burst(b.x + 3, b.y + 3, '#5EE07A', 3, 80, { size: 2, life: .3 }); return true; } return false; }
    function hurt() {
      if (ship.inv > 0 || mode !== 'play') return;
      lives--; ship.inv = 2.2; S.buzz(); S.bigpop(.5); api.shake(12); P.burst(ship.x, H - 70, ['#5CC8FF', '#fff', '#FF6FA3'], 40, 320);
      bombs = [];
      if (lives <= 0) { mode = 'over'; modeT = 0; api.after(1100, () => api.end(score, { msg: `Fell on wave ${wave}` })); }
    }
    api.loop((dt, now) => {
      t += dt; modeT += dt; ship.inv = Math.max(0, ship.inv - dt);
      if (mode !== 'over') {
        if (keys.l || keys.r) ship.tx = ship.x + (keys.r - keys.l) * 40;
        ship.x += (DC.clamp(ship.tx, 26, W - 26) - ship.x) * Math.min(1, dt * 14);
      }
      if (mode === 'intro' && modeT > 1.4) mode = 'play';
      if (mode === 'play') {
        // fire
        fireT -= dt;
        if (fireT <= 0 && shots.length < 2) { fireT = .32; shots.push({ x: ship.x, y: H - 92 }); S.zap(2.4); }
        for (const s of shots) {
          s.y -= 720 * dt;
          if (hitBunker(s.x, s.y, 2)) { s.gone = true; continue; }
          for (const a of aliens) if (a.alive && Math.abs(a.x - s.x) < 17 && Math.abs(a.y - s.y) < 14) {
            a.alive = false; s.gone = true; const pts = [20, 10, 40][a.kind] * wave; score += pts; api.score(score);
            S.pop(1.1 + a.r * .1); P.burst(a.x, a.y, ROWC[a.r], 16, 220, { kind: 'sq', size: 4 }); P.text(a.x, a.y - 10, '+' + pts, '#fff', 14); break;
          }
          if (ufo && Math.abs(ufo.x - s.x) < 26 && Math.abs(ufo.y - s.y) < 12) { const pts = DC.pick([100, 150, 300]) * wave; score += pts; api.score(score); S.win(); P.burst(ufo.x, ufo.y, DC.PALETTE, 40, 300); P.text(ufo.x, ufo.y + 20, '+' + pts, '#FFD34D', 22); ufo = null; s.gone = true; }
          if (s.y < 30) s.gone = true;
        }
        shots = shots.filter(s => !s.gone);
        // swarm march
        const al = alive(), n = al.length;
        if (!n) { mode = 'clear'; modeT = 0; S.level(); score += 500 * wave; api.score(score); }
        else {
          const interval = Math.max(.05, .03 + n / 45 * .75 - wave * .03);
          stepT += dt;
          if (stepT > interval) {
            stepT = 0; frame ^= 1; S.thud(0.6 + (frame ? .15 : 0));
            const minX = Math.min(...al.map(a => a.x)), maxX = Math.max(...al.map(a => a.x));
            if ((dir > 0 && maxX > W - 30) || (dir < 0 && minX < 30)) { dir = -dir; al.forEach(a => a.y += 18); }
            else al.forEach(a => a.x += dir * 9);
          }
          // bombs
          if (Math.random() < dt * (0.9 + wave * .35) && bombs.length < 3 + wave) {
            const cols = {}; for (const a of al) if (!cols[Math.round(a.x)] || cols[Math.round(a.x)].y < a.y) cols[Math.round(a.x)] = a;
            const shooters = Object.values(cols); const a = Math.random() < .5 ? shooters.reduce((b, s) => Math.abs(s.x - ship.x) < Math.abs(b.x - ship.x) ? s : b) : DC.pick(shooters);
            bombs.push({ x: a.x, y: a.y + 14, vy: 230 + wave * 20, w: DC.rand(0, 6) });
          }
          for (const a of al) { if (a.y > H - 110 && mode === 'play') { lives = 1; ship.inv = 0; hurt(); break; } for (const b of bunkers) if (b.hp > 0 && Math.abs(b.x - a.x) < 18 && Math.abs(b.y - a.y) < 14) b.hp = 0; }
        }
        for (const b of bombs) {
          b.y += b.vy * dt; b.w += dt * 14;
          if (hitBunker(b.x, b.y, 3)) b.gone = true;
          else if (Math.abs(b.x - ship.x) < 20 && Math.abs(b.y - (H - 70)) < 14) { b.gone = true; hurt(); }
          else if (b.y > H - 40) { b.gone = true; P.burst(b.x, H - 42, '#FF8A4C', 4, 80, { size: 2 }); }
        }
        bombs = bombs.filter(b => !b.gone);
        ufoT -= dt; if (!ufo && ufoT <= 0) { const d = Math.random() < .5 ? 1 : -1; ufo = { x: d > 0 ? -40 : W + 40, y: 86, d }; ufoT = DC.rand(14, 24); }
        if (ufo) { ufo.x += ufo.d * 130 * dt; if (Math.floor(t * 6) % 2 === 0 && Math.random() < .2) S.tick(2); if (ufo.x < -60 || ufo.x > W + 60) ufo = null; }
      }
      if (mode === 'clear' && modeT > 1.6) newWave();
      P.update(dt);
      // draw
      cx.save(); api.applyShake(cx, dt);
      cx.fillStyle = '#080418'; cx.fillRect(-10, -10, W + 20, H + 20);
      for (const s of stars) { s.y += s.s * 20 * dt; if (s.y > H) s.y = 0; cx.fillStyle = `rgba(255,255,255,${.25 + s.s * .3})`; cx.fillRect(s.x, s.y, s.s * 1.6, s.s * 1.6); }
      const pg = cx.createLinearGradient(0, H - 60, 0, H); pg.addColorStop(0, '#2A1A5E'); pg.addColorStop(1, '#130B30'); cx.fillStyle = pg; cx.fillRect(0, H - 40, W, 40);
      cx.fillStyle = '#5EE07A'; cx.fillRect(0, H - 40, W, 3);
      for (const b of bunkers) if (b.hp > 0) { cx.fillStyle = b.hp === 2 ? '#5EE07A' : '#2E8F48'; cx.fillRect(b.x, b.y, 6, 6); }
      for (const a of aliens) {
        if (!a.alive) continue; const spr = SPR[a.kind], ps = 3.2, w = spr[0].length * ps;
        cx.fillStyle = ROWC[a.r];
        const wob = frame ? 1 : 0;
        for (let y = 0; y < spr.length; y++) for (let x = 0; x < spr[y].length; x++) {
          let ch = spr[y][x]; if (y >= spr.length - 2 && frame) ch = spr[y][spr[y].length - 1 - x];
          if (ch === 'X') cx.fillRect(a.x - w / 2 + x * ps, a.y - 13 + y * ps + (y > 5 ? wob : 0), ps + .3, ps + .3);
        }
      }
      if (ufo) { cx.fillStyle = '#FF5D73'; cx.beginPath(); cx.ellipse(ufo.x, ufo.y, 28, 10, 0, 0, 7); cx.fill(); cx.fillStyle = '#BDE8FF'; cx.beginPath(); cx.ellipse(ufo.x, ufo.y - 7, 12, 9, 0, Math.PI, 0); cx.fill(); cx.fillStyle = '#FFD34D'; for (let i = -2; i <= 2; i++) if ((Math.floor(t * 8) + i) % 2) cx.fillRect(ufo.x + i * 10 - 2, ufo.y - 1, 4, 4); }
      cx.fillStyle = '#fff'; for (const s of shots) { cx.fillRect(s.x - 2, s.y - 10, 4, 14); cx.fillStyle = 'rgba(92,200,255,.5)'; cx.fillRect(s.x - 3, s.y + 4, 6, 10); cx.fillStyle = '#fff'; }
      cx.strokeStyle = '#FF8A4C'; cx.lineWidth = 3; for (const b of bombs) { cx.beginPath(); for (let i = 0; i < 4; i++) cx.lineTo(b.x + Math.sin(b.w + i * 1.5) * 4, b.y - 12 + i * 5); cx.stroke(); }
      if (mode !== 'over' && !(ship.inv > 0 && Math.sin(t * 30) > 0)) {
        const x = ship.x, y = H - 70;
        cx.fillStyle = 'rgba(92,200,255,.25)'; cx.beginPath(); cx.ellipse(x, y + 22, 18 + Math.sin(t * 30) * 2, 6, 0, 0, 7); cx.fill();
        cx.fillStyle = '#5CC8FF'; cx.beginPath(); cx.moveTo(x, y - 22); cx.lineTo(x + 24, y + 14); cx.lineTo(x - 24, y + 14); cx.closePath(); cx.fill();
        cx.fillStyle = '#2B7FD8'; cx.fillRect(x - 26, y + 6, 52, 10);
        cx.fillStyle = '#FFD34D'; cx.beginPath(); cx.ellipse(x, y - 2, 6, 9, 0, 0, 7); cx.fill();
      }
      P.draw(cx);
      cx.textBaseline = 'middle'; cx.font = '700 22px Fredoka, system-ui';
      cx.textAlign = 'left'; cx.fillStyle = '#fff'; cx.fillText(score.toLocaleString(), 16, 30);
      cx.textAlign = 'center'; cx.fillStyle = '#5EE07A'; cx.fillText(`WAVE ${wave}`, W / 2, 30);
      cx.textAlign = 'right'; cx.fillStyle = '#5CC8FF'; cx.fillText('▲'.repeat(Math.max(0, lives)), W - 16, 30);
      if (mode === 'intro') { cx.textAlign = 'center'; cx.font = '700 40px Fredoka, system-ui'; cx.fillStyle = '#FFD34D'; cx.globalAlpha = Math.min(1, (1.4 - modeT) * 2); cx.fillText(`WAVE ${wave}`, W / 2, H / 2); cx.globalAlpha = 1; }
      cx.restore();
    });
  }
});
