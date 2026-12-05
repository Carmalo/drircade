/* ===== 31 Loopback (sci-fi: time-loop co-op with your past selves) ===== */
DC.register({
  id: 'loopback', wide: true, cat: 'puzzle', isNew: true, name: 'Loopback', emoji: '⏳', color: '#9B7BFF', tag: 'Team up with your past selves',
  how: 'Every loop rewinds time and your past self replays your exact moves. Plates open doors only while someone stands on them. Arrows / WASD to move, R to start a new loop, Z to erase the last echo.',
  create(api) {
    const W = 960, H = 540, { cx, cv, pt } = api.canvas(W, H, { bg: '#0d0a1c' }), P = api.P, S = DC.sfx;
    const TICK = 0.18;
    const LEVELS = [
      { name: 'First Echo', max: 1, len: 26, hint: 'Walk onto the plate and wait. Then press R: your echo will hold it for you.', map: [
        '###########',
        '#P..#....E#',
        '#...A.....#',
        '#.a.#.....#',
        '###########'] },
      { name: 'Relay', max: 2, len: 30, hint: 'One echo holds the first plate, the next one goes through and holds the second.', map: [
        '#############',
        '#P..#...#...#',
        '#...A...B..E#',
        '#.a.#.b.#...#',
        '#############'] },
      { name: 'Both Hands', max: 2, len: 18, hint: 'This door needs BOTH plates held at the same time. The loop is short.', map: [
        '###############',
        '#a....#P#....a#',
        '#.....#.#.....#',
        '#.............#',
        '#######A#######',
        '#######E#######'] },
      { name: 'Ghost Key', max: 1, len: 26, hint: 'Only one echo. Echoes replay your key presses, not your positions: walk INTO the shut door and keep going.', map: [
        '###########',
        '#P...A..b.#',
        '#.#########',
        '#a.......B#',
        '#########E#'] },
      { name: 'Chain Reaction', max: 3, len: 24, hint: 'Three doors, three plates, three echoes.', map: [
        '#################',
        '#P..#...#...#...#',
        '#...A...B...C..E#',
        '#.a.#.b.#.c.#...#',
        '#################'] },
      { name: 'Double Shift', max: 2, len: 26, hint: 'Two echoes, three jobs. One of them has to work twice.', map: [
        '#############',
        '#P..b#....a.#',
        '#....B......#',
        '#a...#......#',
        '###A#########',
        '###E#########'] },
    ];
    let L = 0, map, cols, rows, Tz, ox, oy, start, exit, echoes, me, tick, loopOn, acc, mode = 'play', modeT = 0, loopsUsed = 0, score = 0, totalLoops = 0;
    const held = {}, queue = [];

    function load(i) {
      const lv = LEVELS[i]; map = lv.map.map(r => [...r]); rows = map.length; cols = map[0].length;
      Tz = Math.floor(Math.min(60, (W - 60) / cols, (H - 140) / rows)); ox = (W - cols * Tz) / 2; oy = 92 + (H - 110 - rows * Tz) / 2;
      map.forEach((r, y) => r.forEach((c, x) => { if (c === 'P') { start = [x, y]; r[x] = '.'; } if (c === 'E') exit = [x, y]; }));
      echoes = []; loopsUsed = 0; mode = 'play'; newLoop(); hud();
    }
    function newLoop() {
      me = { x: start[0], y: start[1], rec: [], trail: [[start[0], start[1]]], px: start[0], py: start[1] };
      echoes.forEach(e => { e.x = start[0]; e.y = start[1]; e.px = e.x; e.py = e.y; e.alive = true; });
      tick = 0; loopOn = false; acc = 0; queue.length = 0;
    }
    function hud() { api.info(`<b>${L + 1}/${LEVELS.length} · ${LEVELS[L].name}</b> &nbsp; echoes ${echoes.length}/${LEVELS[L].max} &nbsp; · &nbsp; ${LEVELS[L].hint}`); api.score(score); }
    const ents = () => [...echoes, me];
    function doorOpen(letter) {
      const lower = letter.toLowerCase(); let plates = 0, held = 0;
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (map[y][x] === lower) { plates++; if (ents().some(e => e.x === x && e.y === y)) held++; }
      return plates > 0 && held === plates;
    }
    function passable(x, y, opens) { const c = map[y]?.[x]; if (!c || c === '#') return false; if (/[A-D]/.test(c)) return opens[c]; return true; }
    const DIRS = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] };

    function step() {
      const opens = {}; for (const d of 'ABCD') opens[d] = doorOpen(d);
      // present input
      let dir = queue.shift() || ['u', 'd', 'l', 'r'].find(k => held[k]) || 0;
      me.rec.push(dir);
      const moves = [...echoes.map(e => [e, e.rec[tick] || 0]), [me, dir]];
      for (const [e, d] of moves) {
        e.px = e.x; e.py = e.y; if (!d) continue;
        const [dx, dy] = DIRS[d], nx = e.x + dx, ny = e.y + dy;
        if (passable(nx, ny, opens)) { e.x = nx; e.y = ny; if (e === me) S.tick(1.1); }
        else if (e === me) S.thud(1.2);
      }
      me.trail.push([me.x, me.y]);
      // plate / door sounds
      const after = {}; for (const d of 'ABCD') { after[d] = doorOpen(d); if (after[d] !== opens[d]) { after[d] ? S.click(0.9) : S.thud(0.8); } }
      tick++;
      if (me.x === exit[0] && me.y === exit[1]) {
        mode = 'clear'; modeT = 0; const pts = 500 + Math.max(0, LEVELS[L].max + 2 - loopsUsed) * 100; score += pts; totalLoops += loopsUsed + 1;
        S.win(); P.burst(ox + (exit[0] + 0.5) * Tz, oy + (exit[1] + 0.5) * Tz, DC.PALETTE, 60, 380); P.text(ox + (exit[0] + 0.5) * Tz, oy + exit[1] * Tz - 10, `+${pts}`, '#fff', 30); api.score(score); return;
      }
      if (tick >= LEVELS[L].len) endLoop(true);
    }
    function endLoop(auto) {
      if (mode !== 'play') return;
      if (!loopOn && !me.rec.length) return;
      if (echoes.length >= LEVELS[L].max) {
        // out of echoes: just rewind this attempt
        S.lose(); flash = 0.6; flashMsg = 'Out of echoes. Press Z to erase one.'; newLoop(); return;
      }
      const rec = me.rec.slice(); while (rec.length && !rec[rec.length - 1]) rec.pop();
      echoes.push({ rec, trail: me.trail.slice(), x: start[0], y: start[1], px: start[0], py: start[1], n: echoes.length + 1 });
      loopsUsed++; S.whoosh(0.5); S.boing(0.6); rewind = 0.5; newLoop(); hud();
    }
    let flash = 0, flashMsg = '', rewind = 0;
    function eraseEcho() { if (mode !== 'play' || !echoes.length) return; echoes.pop(); S.squish(1.2); newLoop(); hud(); }
    function input(d) { if (mode !== 'play') return; DC.audio.get(); if (!loopOn) { loopOn = true; acc = TICK; } queue.push(d); if (queue.length > 3) queue.shift(); }

    const KM = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
    api.on(window, 'keydown', e => {
      const k = KM[e.code];
      if (k) { e.preventDefault(); if (!e.repeat) input(k); held[k] = 1; }
      if (e.code === 'Space' || e.code === 'Period') { e.preventDefault(); if (!loopOn) { loopOn = true; acc = TICK; } queue.push(0); }
      if (e.code === 'KeyR') endLoop(false);
      if (e.code === 'KeyZ' || e.code === 'Backspace') { e.preventDefault(); eraseEcho(); }
    });
    api.on(window, 'keyup', e => { const k = KM[e.code]; if (k) held[k] = 0; });
    // on-screen pad (works for mouse and touch)
    const pad = document.createElement('div'); pad.className = 'gbtns';
    pad.innerHTML = `<div class="lbpad" style="display:grid;grid-template-columns:repeat(3,64px);gap:6px;pointer-events:auto">
      <span></span><button data-k="u" aria-label="Up">⬆️</button><span></span>
      <button data-k="l" aria-label="Left">⬅️</button><button data-k="w" aria-label="Wait">⏸</button><button data-k="r" aria-label="Right">➡️</button>
      <span></span><button data-k="d" aria-label="Down">⬇️</button><span></span></div>
      <div style="display:flex;flex-direction:column;gap:8px;pointer-events:auto"><button data-k="loop" aria-label="New loop" style="width:120px;font-size:18px;font-weight:700">⟲ Loop</button><button data-k="erase" aria-label="Erase last echo" style="width:120px;font-size:16px">Erase echo</button></div>`;
    pad.querySelectorAll('button').forEach(b => { b.style.width = b.style.width || '64px'; b.style.height = '58px'; });
    api.stage.appendChild(pad);
    api.on(pad, 'pointerdown', e => {
      const b = e.target.closest('button'); if (!b) return; e.preventDefault(); b.classList.add('down'); setTimeout(() => b.classList.remove('down'), 120);
      const k = b.dataset.k;
      if (k === 'loop') endLoop(false); else if (k === 'erase') eraseEcho(); else if (k === 'w') { if (!loopOn) { loopOn = true; acc = TICK; } queue.push(0); } else input(k);
    });
    if (matchMedia('(pointer:fine)').matches) { pad.querySelector('.lbpad').style.visibility = 'hidden'; pad.style.opacity = '0.8'; }

    function drawEnt(x, y, col, alpha, label, now, bob) {
      const px = ox + (x + 0.5) * Tz, py = oy + (y + 0.5) * Tz + Math.sin(now * 6 + bob) * 2, r = Tz * 0.3;
      cx.save(); cx.globalAlpha = alpha; cx.shadowColor = col; cx.shadowBlur = 16; cx.fillStyle = col;
      cx.beginPath(); cx.arc(px, py, r, 0, 7); cx.fill(); cx.shadowBlur = 0;
      cx.fillStyle = '#0d0a1c'; cx.beginPath(); cx.arc(px - r * 0.32, py - r * 0.1, r * 0.13, 0, 7); cx.arc(px + r * 0.32, py - r * 0.1, r * 0.13, 0, 7); cx.fill();
      if (label) { cx.fillStyle = '#fff'; cx.font = `700 ${Math.round(Tz * 0.24)}px Fredoka, system-ui`; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(label, px, py - r - 10); }
      cx.restore();
    }

    api.loop((dt, now) => {
      modeT += dt; flash = Math.max(0, flash - dt); rewind = Math.max(0, rewind - dt); P.update(dt);
      if (mode === 'play' && loopOn) { acc += dt; while (acc >= TICK && mode === 'play' && loopOn) { acc -= TICK; step(); } }
      if (mode === 'clear' && modeT > 1.6) { L++; if (L >= LEVELS.length) { mode = 'done'; api.end(score, { title: 'Timeline fixed!', msg: `All ${LEVELS.length} levels in ${totalLoops} loops` }); } else load(L); }
      const k = loopOn ? Math.min(1, acc / TICK) : 1, ease = t => t * t * (3 - 2 * t);
      cx.fillStyle = '#0d0a1c'; cx.fillRect(0, 0, W, H);
      // title + loop bar
      cx.fillStyle = '#e9e4ff'; cx.font = '700 26px Fredoka, system-ui'; cx.textAlign = 'left'; cx.textBaseline = 'middle'; cx.fillText(LEVELS[L]?.name || '', 30, 34);
      const len = LEVELS[L]?.len || 1, frac = tick / len;
      cx.fillStyle = '#231b44'; DC.rr(cx, 30, 58, W - 60, 14, 7); cx.fill();
      cx.fillStyle = frac > 0.75 ? '#FF6FA3' : '#9B7BFF'; DC.rr(cx, 30, 58, (W - 60) * frac, 14, 7); cx.fill();
      cx.fillStyle = '#a99cd6'; cx.font = '600 15px Fredoka, system-ui'; cx.textAlign = 'right';
      cx.fillText(loopOn ? `loop ${echoes.length + 1} · ${((len - tick) * TICK).toFixed(1)}s` : 'move to start the loop', W - 30, 34);
      // tiles
      if (map) for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const c = map[y][x], px = ox + x * Tz, py = oy + y * Tz;
        if (c === '#') { cx.fillStyle = '#211a3d'; DC.rr(cx, px + 1, py + 1, Tz - 2, Tz - 2, 6); cx.fill(); cx.fillStyle = '#2c2352'; DC.rr(cx, px + 1, py + 1, Tz - 2, Tz * 0.25, 6); cx.fill(); continue; }
        cx.fillStyle = (x + y) % 2 ? '#15112b' : '#181331'; cx.fillRect(px, py, Tz, Tz);
        if (/[a-d]/.test(c)) {
          const on = ents().some(e => e.x === x && e.y === y), col = { a: '#FFD34D', b: '#5CC8FF', c: '#FF6FA3', d: '#5EE07A' }[c];
          cx.save(); cx.shadowColor = col; cx.shadowBlur = on ? 22 : 0; cx.strokeStyle = col; cx.lineWidth = 4; cx.fillStyle = on ? col : 'transparent';
          DC.rr(cx, px + Tz * 0.18, py + Tz * 0.18, Tz * 0.64, Tz * 0.64, 8); if (on) { cx.globalAlpha = 0.35; cx.fill(); cx.globalAlpha = 1; } cx.stroke(); cx.restore();
        }
        if (/[A-D]/.test(c)) {
          const open = doorOpen(c), col = { A: '#FFD34D', B: '#5CC8FF', C: '#FF6FA3', D: '#5EE07A' }[c];
          cx.fillStyle = open ? 'rgba(255,255,255,.04)' : '#2a2148'; cx.fillRect(px, py, Tz, Tz);
          cx.strokeStyle = col; cx.globalAlpha = open ? 0.25 : 1; cx.lineWidth = 4;
          for (let i = 1; i < 4; i++) { const bx = px + Tz * i / 4; cx.beginPath(); cx.moveTo(bx, py + 4); cx.lineTo(bx, open ? py + 10 : py + Tz - 4); cx.stroke(); }
          cx.globalAlpha = 1;
        }
        if (c === 'E') { cx.save(); cx.translate(px + Tz / 2, py + Tz / 2); for (let i = 0; i < 3; i++) { cx.rotate(now * (1 + i * 0.5)); cx.strokeStyle = ['#9B7BFF', '#FF6FA3', '#5CC8FF'][i]; cx.lineWidth = 3; cx.beginPath(); cx.arc(0, 0, Tz * (0.16 + i * 0.08), 0, 4.2); cx.stroke(); } cx.restore(); }
      }
      // echo future trails
      echoes.forEach(e => {
        cx.strokeStyle = 'rgba(92,200,255,.25)'; cx.lineWidth = 3; cx.setLineDash([4, 6]); cx.beginPath();
        e.trail.forEach(([x, y], i) => { const X = ox + (x + 0.5) * Tz, Y = oy + (y + 0.5) * Tz; i ? cx.lineTo(X, Y) : cx.moveTo(X, Y); }); cx.stroke(); cx.setLineDash([]);
      });
      // entities (interpolated)
      echoes.forEach((e, i) => drawEnt(DC.lerp(e.px, e.x, ease(k)), DC.lerp(e.py, e.y, ease(k)), '#5CC8FF', 0.55, `${i + 1}`, now, i));
      if (me) drawEnt(DC.lerp(me.px, me.x, ease(k)), DC.lerp(me.py, me.y, ease(k)), '#FFD34D', 1, 'you', now, 9);
      P.draw(cx);
      if (rewind > 0) { cx.fillStyle = `rgba(155,123,255,${rewind * 0.6})`; cx.fillRect(0, 0, W, H); cx.fillStyle = '#fff'; cx.font = '700 40px Fredoka, system-ui'; cx.textAlign = 'center'; cx.fillText('⟲ REWIND', W / 2, H / 2); }
      if (flash > 0) { cx.fillStyle = `rgba(255,111,163,${flash * 0.4})`; cx.fillRect(0, 0, W, H); cx.fillStyle = '#fff'; cx.font = '600 20px Fredoka, system-ui'; cx.textAlign = 'center'; cx.fillText(flashMsg, W / 2, H - 30); }
      if (mode === 'clear') { cx.fillStyle = 'rgba(13,10,28,.6)'; cx.fillRect(0, 0, W, H); cx.fillStyle = '#FFD34D'; cx.font = '700 52px Fredoka, system-ui'; cx.textAlign = 'center'; cx.fillText('Loop closed', W / 2, H / 2); }
    });
    load(0);
  }
});
