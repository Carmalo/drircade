/* ===== 55 Helix Drop (inspired by spiral-tower bouncing ball games) ===== */
DC.register({
  id: 'helixdrop', cat: 'arcade', isNew: true, name: 'Helix Drop', emoji: '🌀', color: '#FF8FD0', tag: 'Spin the tower, drop the ball',
  how: 'Drag left / right (or ← →) to spin the tower. The ball bounces on its own: line up the gaps to fall through. Never land on red. Fall through 3 floors in a row to go fireball and smash anything.',
  create(api) {
    const W = 480, H = 720, { cx, cv, pt } = api.canvas(W, H, { bg: '#FFE6F2' }), P = api.P, S = DC.sfx;
    const SEG = 12, GAP = 170, RX = 150, RY = 46, CXX = W / 2, SA = Math.PI * 2 / SEG;
    let rot = 0, vrot = 0, rings = [], by = 0, bv = 0, cam = -260, score = 0, combo = 0, state = 'play', t = 0, keys = { l: 0, r: 0 }, drag = null, level = 1, hue = 330, splats = [];
    function makeRing(i) {
      const segs = Array(SEG).fill(1), gs = DC.randi(0, SEG - 1), gl = i === 0 ? 0 : DC.randi(2, 3);
      for (let k = 0; k < gl; k++) segs[(gs + k) % SEG] = 0;
      const reds = i < 2 ? 0 : Math.min(5, DC.randi(1, 2 + Math.floor(i / 6)));
      for (let k = 0; k < reds; k++) { const j = DC.randi(0, SEG - 1); if (segs[j] === 1 && Math.abs(j - gs) > 1) segs[j] = 2; }
      return { y: i * GAP, segs, broken: 0, i };
    }
    for (let i = 0; i < 40; i++) rings.push(makeRing(i));
    rings.push({ y: 40 * GAP, segs: Array(SEG).fill(3), broken: 0, i: 40, goal: true });
    api.on(cv, 'pointerdown', e => { e.preventDefault(); drag = pt(e).x; });
    api.on(cv, 'pointermove', e => { if (drag == null) return; const x = pt(e).x; rot += (x - drag) * .012; drag = x; });
    api.on(window, 'pointerup', () => drag = null);
    api.on(window, 'keydown', e => { if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.l = 1; if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.r = 1; });
    api.on(window, 'keyup', e => { if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.l = 0; if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.r = 0; });
    const segAtFront = r => { const a = ((Math.PI / 2 - rot) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2); return Math.floor(a / SA) % SEG; };
    function nextLevel() { level++; S.win(); rings = []; for (let i = 0; i < 40 + level * 4; i++) { const r = makeRing(i + level * 2); r.y = i * GAP; r.i = i; rings.push(r); } rings.push({ y: rings.length * GAP, segs: Array(SEG).fill(3), broken: 0, i: rings.length, goal: true }); by = -60; bv = 0; cam = -260; hue = (hue + 60) % 360; splats = []; P.text(W / 2, H / 2, `LEVEL ${level}`, '#3B2A70', 40); }
    api.loop((dt, now) => {
      t += dt;
      rot += (keys.r - keys.l) * 3.4 * dt;
      if (state === 'play') {
        bv += 1900 * dt; const prev = by; by += bv * dt;
        for (const r of rings) {
          if (r.broken || prev > r.y || by < r.y) continue;
          const s = r.segs[segAtFront(r)];
          if (s === 0) { r.broken = .001; combo++; score += combo * level; api.score(score); S.pop(1 + Math.min(combo, 8) * .1); P.text(CXX + 60, r.y - cam - 10, `+${combo * level}`, '#3B2A70', 20); continue; }
          if (s === 3) { by = r.y; nextLevel(); return; }
          if (combo >= 3) { r.broken = .001; combo = 0; score += 5 * level; api.score(score); S.bigpop(1); api.shake(8); P.burst(CXX, r.y - cam, `hsl(${hue},80%,60%)`, 40, 300, { kind: 'sq', size: 6 }); bv = -720; continue; }
          if (s === 2) { state = 'dead'; S.squish(.5); S.buzz(); api.shake(12); P.burst(CXX, r.y - cam + RY, '#FF3B4E', 30, 260, { kind: 'blob' }); api.after(1100, () => api.end(score, { msg: `Level ${level}` })); break; }
          by = r.y; bv = -720; combo = 0; S.squish(1.6 + Math.random() * .2); splats.push({ r, a: Math.PI / 2 - rot, s: DC.rand(8, 13) }); if (splats.length > 40) splats.shift(); P.burst(CXX, r.y - cam + RY - 8, `hsl(${hue},80%,70%)`, 6, 120, { up: 80, size: 3, life: .3 });
          break;
        }
      }
      for (const r of rings) if (r.broken) r.broken += dt;
      cam = DC.lerp(cam, by - 260, Math.min(1, dt * 6));
      P.update(dt);
      cx.save(); api.applyShake(cx, dt);
      const bg = cx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, `hsl(${hue},90%,94%)`); bg.addColorStop(1, `hsl(${(hue + 30) % 360},90%,86%)`); cx.fillStyle = bg; cx.fillRect(-10, -10, W + 20, H + 20);
      // pole
      cx.fillStyle = `hsl(${hue},40%,92%)`; cx.fillRect(CXX - 26, 0, 52, H); cx.fillStyle = 'rgba(0,0,0,.05)'; cx.fillRect(CXX + 8, 0, 18, H);
      const vis = rings.filter(r => r.y - cam > -120 && r.y - cam < H + 100);
      const ringDraw = (r, front) => {
        const y = r.y - cam, k = r.broken ? Math.min(1, r.broken * 2) : 0, drop = k * 300, alpha = 1 - k;
        if (alpha <= 0) return; cx.globalAlpha = alpha;
        for (let j = 0; j < SEG; j++) {
          const s = r.segs[j]; if (!s) continue;
          const a0 = j * SA + rot, a1 = a0 + SA, mid = ((a0 + a1) / 2 % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2), isFront = mid < Math.PI;
          if (isFront !== front) continue;
          const col = s === 2 ? '#FF3B4E' : s === 3 ? '#FFD34D' : `hsl(${hue},75%,${62 + (r.i % 2) * 6}%)`, ex = Math.cos(mid) * drop * .5;
          cx.fillStyle = DC.shade(s === 2 ? '#FF3B4E' : s === 3 ? '#FFD34D' : '#888888', -.2); if (s === 1) cx.fillStyle = `hsl(${hue},55%,${48 + (r.i % 2) * 6}%)`;
          cx.beginPath(); cx.ellipse(CXX + ex, y + 14 + drop, RX, RY, 0, a0 + .02, a1 - .02); cx.ellipse(CXX + ex, y + drop, 30, 9, 0, a1 - .02, a0 + .02, true); cx.fill();
          cx.fillStyle = col; cx.beginPath(); cx.ellipse(CXX + ex, y + drop, RX, RY, 0, a0 + .02, a1 - .02); cx.ellipse(CXX + ex, y + drop - 1, 28, 8, 0, a1 - .02, a0 + .02, true); cx.fill();
        }
        if (front) for (const sp of splats) if (sp.r === r && !r.broken) { const a = sp.a + rot, sx = CXX + Math.cos(a) * RX * .72, sy = y + Math.sin(a) * RY * .72; if (Math.sin(a) > 0) { cx.fillStyle = `hsla(${hue},90%,40%,.35)`; cx.beginPath(); cx.ellipse(sx, sy, sp.s, sp.s * .35, 0, 0, 7); cx.fill(); } }
        cx.globalAlpha = 1;
      };
      for (const r of vis) ringDraw(r, false);
      for (const r of vis) ringDraw(r, true);
      if (state === 'play') {
        const y = by - cam + RY * .72 - 14, sq = bv < -500 ? .85 : 1;
        cx.fillStyle = 'rgba(0,0,0,.12)'; cx.beginPath(); cx.ellipse(CXX, y + 14, 12, 4, 0, 0, 7); cx.fill();
        cx.fillStyle = combo >= 3 ? `hsl(${(t * 600) % 60},100%,55%)` : '#FF5D73'; cx.beginPath(); cx.ellipse(CXX, y, 14 * (2 - sq), 14 * sq, 0, 0, 7); cx.fill();
        cx.fillStyle = 'rgba(255,255,255,.6)'; cx.beginPath(); cx.arc(CXX - 5, y - 5, 4, 0, 7); cx.fill();
        if (combo >= 3) P.burst(CXX, y, ['#FFD34D', '#FF8A4C'], 1, 60, { up: 0, life: .3, size: 4 });
      }
      P.draw(cx);
      cx.fillStyle = '#3B2A70'; cx.font = '700 50px Fredoka, system-ui'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(score, W / 2, 56);
      const prog = Math.min(1, Math.max(0, by / (rings[rings.length - 1].y))); cx.fillStyle = 'rgba(59,42,112,.15)'; DC.rr(cx, W / 2 - 110, 94, 220, 10, 5); cx.fill(); cx.fillStyle = '#FF5D73'; DC.rr(cx, W / 2 - 110, 94, 220 * prog, 10, 5); cx.fill();
      cx.font = '700 14px Fredoka'; cx.fillText(level, W / 2 - 128, 99); cx.fillText(level + 1, W / 2 + 128, 99);
      if (t < 3) { cx.font = '600 18px Fredoka'; cx.fillText('Drag or ← → to spin the tower', W / 2, H - 40); }
      cx.restore();
    });
  }
});
