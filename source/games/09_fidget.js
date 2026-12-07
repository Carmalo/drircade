/* ===== 09 Fidget Board ===== */
DC.register({
  id: 'fidget', name: 'Fidget Board', emoji: '🎛️', color: '#B98CFF', tag: 'Switches, pops & spinners', toy: true,
  how: 'Flip switches, pop the pop-it, drag the slider and dial, smash the big button, flick the spinner. No goal, just vibes.',
  create(api) {
    const W = 600, H = 760, { cx, cv, pt } = api.canvas(W, H, { bg: '#2A1F55' }), P = api.P, S = DC.sfx;
    // --- parts
    const switches = [0, 1, 2, 3].map(i => ({ x: 50 + i * 70, y: 60, w: 48, h: 90, on: i % 2 === 1, anim: i % 2 }));
    const popit = []; for (let y = 0; y < 4; y++) for (let x = 0; x < 5; x++) popit.push({ x: 352 + x * 46, y: 72 + y * 46, down: false, a: 0, hue: [330, 20, 50, 140, 200][x] });
    const slider = { x: 50, y: 290, w: 500, v: 0.3, steps: 16, last: -1 };
    const dial = { x: 150, y: 470, r: 80, a: -1, last: 0 };
    const big = { x: 440, y: 470, r: 78, press: 0 };
    const spin = { x: 300, y: 655, r: 70, a: 0, v: 0, lastTick: 0 };
    let drag = null, popMode = null, dragPrev = null;
    const inR = (p, c, r) => Math.hypot(p.x - c.x, p.y - c.y) < r;
    function down(p, e) {
      for (const s of switches) if (p.x > s.x && p.x < s.x + s.w && p.y > s.y && p.y < s.y + s.h) {
        s.on = !s.on; S.click(s.on ? 1.1 : 0.85); P.burst(s.x + s.w / 2, s.on ? s.y + 20 : s.y + s.h - 20, '#fff', 6, 120, { kind: 'sq', size: 3 }); api.shake(1.5); return;
      }
      for (const b of popit) if (inR(p, b, 20)) { popMode = !b.down; togglePop(b); drag = 'pop'; return; }
      if (Math.abs(p.y - slider.y) < 30 && p.x > slider.x - 20 && p.x < slider.x + slider.w + 20) { drag = 'slider'; moveSlider(p); return; }
      if (inR(p, dial, dial.r + 10)) { drag = 'dial'; dragPrev = Math.atan2(p.y - dial.y, p.x - dial.x); return; }
      if (inR(p, big, big.r)) { big.press = 1; S.bigpop(0.7); S.thud(0.8); api.shake(6); P.burst(big.x, big.y, ['#FF5D73', '#FFD34D', '#fff'], 26, 340, { kind: 'sq' }); P.ring(big.x, big.y, '#FF5D73', big.r, 200, 0.5); return; }
      if (inR(p, spin, spin.r + 20)) { drag = 'spin'; dragPrev = { a: Math.atan2(p.y - spin.y, p.x - spin.x), t: performance.now() }; return; }
    }
    function togglePop(b) {
      if (b.down === popMode) return;
      b.down = popMode; b.a = 1;
      if (b.down) S.pop(0.8 + b.hue / 600); else S.squish(1.3);
      P.burst(b.x, b.y, `hsl(${b.hue},90%,70%)`, 6, 90, { size: 3 });
    }
    function moveSlider(p) {
      slider.v = DC.clamp((p.x - slider.x) / slider.w, 0, 1);
      const st = Math.round(slider.v * slider.steps);
      if (st !== slider.last) { slider.last = st; S.tick(0.6 + st / slider.steps); if (st === 0 || st === slider.steps) S.thud(1.6); }
    }
    function move(p) {
      if (drag === 'pop') { for (const b of popit) if (inR(p, b, 20)) togglePop(b); }
      if (drag === 'slider') moveSlider(p);
      if (drag === 'dial') {
        const a = Math.atan2(p.y - dial.y, p.x - dial.x); let d = a - dragPrev; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
        dial.a += d; dragPrev = a;
        const st = Math.round(dial.a / (Math.PI / 12)); if (st !== dial.last) { dial.last = st; S.tick(1 + ((st % 12) + 12) % 12 * 0.04); }
      }
      if (drag === 'spin') {
        const a = Math.atan2(p.y - spin.y, p.x - spin.x), now = performance.now(); let d = a - dragPrev.a; if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2;
        spin.a += d; spin.v = d / Math.max(0.008, (now - dragPrev.t) / 1000); dragPrev = { a, t: now };
      }
    }
    api.on(cv, 'pointerdown', e => { cv.setPointerCapture?.(e.pointerId); down(pt(e), e); });
    api.on(cv, 'pointermove', e => { if (drag) move(pt(e)); });
    api.on(window, 'pointerup', () => { if (drag === 'spin' && Math.abs(spin.v) > 3) S.whoosh(1.2); drag = null; });
    api.loop((dt, now) => {
      if (drag !== 'spin') { spin.a += spin.v * dt; spin.v *= Math.pow(0.55, dt); if (Math.abs(spin.v) < 0.05) spin.v = 0; }
      const seg = Math.floor(spin.a / (Math.PI / 3)); if (seg !== spin.lastTick) { spin.lastTick = seg; S.tick(0.7 + Math.min(1, Math.abs(spin.v) / 30)); }
      big.press = Math.max(0, big.press - dt * 6);
      for (const s of switches) s.anim += ((s.on ? 1 : 0) - s.anim) * Math.min(1, dt * 22);
      for (const b of popit) b.a = Math.max(0, b.a - dt * 5);
      P.update(dt);
      cx.save(); api.applyShake(cx, dt);
      cx.fillStyle = '#2A1F55'; cx.fillRect(-10, -10, W + 20, H + 20);
      const panel = (x, y, w, h) => { cx.fillStyle = '#1F1640'; DC.rr(cx, x, y + 5, w, h, 24); cx.fill(); cx.fillStyle = '#382B72'; DC.rr(cx, x, y, w, h, 24); cx.fill(); };
      panel(30, 40, 290, 130); panel(334, 40, 246, 220); panel(30, 240, 540, 100); panel(30, 370, 540, 210); panel(170, 590, 260, 150);
      // switches
      for (const s of switches) {
        cx.fillStyle = '#140E28'; DC.rr(cx, s.x, s.y, s.w, s.h, 14); cx.fill();
        cx.fillStyle = s.on ? '#5EE07A' : '#3B2F66'; DC.rr(cx, s.x + 4, s.y + 4, s.w - 8, s.h - 8, 11); cx.fill();
        const ky = s.y + 6 + (1 - s.anim) * (s.h - 52);
        cx.fillStyle = '#C9C2E6'; DC.rr(cx, s.x + 6, ky + 3, s.w - 12, 40, 10); cx.fill();
        cx.fillStyle = '#fff'; DC.rr(cx, s.x + 6, ky, s.w - 12, 38, 10); cx.fill();
      }
      // pop-it
      for (const b of popit) {
        const c = `hsl(${b.hue},85%,${b.down ? 45 : 62}%)`;
        cx.fillStyle = `hsl(${b.hue},70%,32%)`; cx.beginPath(); cx.arc(b.x, b.y + 3, 19, 0, 7); cx.fill();
        cx.fillStyle = c; cx.beginPath(); cx.arc(b.x, b.y, 19 * (1 - b.a * 0.08), 0, 7); cx.fill();
        if (!b.down) { cx.fillStyle = 'rgba(255,255,255,.4)'; cx.beginPath(); cx.ellipse(b.x - 6, b.y - 7, 6, 3.5, -0.6, 0, 7); cx.fill(); }
        else { cx.fillStyle = 'rgba(0,0,0,.25)'; cx.beginPath(); cx.arc(b.x + 2, b.y + 3, 12, 0, 7); cx.fill(); }
      }
      // slider
      cx.fillStyle = '#140E28'; DC.rr(cx, slider.x, slider.y - 8, slider.w, 16, 8); cx.fill();
      cx.fillStyle = '#FFD34D'; DC.rr(cx, slider.x, slider.y - 8, slider.w * slider.v, 16, 8); cx.fill();
      for (let i = 0; i <= slider.steps; i++) { cx.fillStyle = 'rgba(255,255,255,.25)'; cx.fillRect(slider.x + slider.w * i / slider.steps - 1, slider.y + 16, 2, i % 4 ? 6 : 12); }
      const kx = slider.x + slider.w * slider.v;
      cx.fillStyle = '#C9C2E6'; DC.rr(cx, kx - 16, slider.y - 22, 32, 46, 10); cx.fill(); cx.fillStyle = '#fff'; DC.rr(cx, kx - 16, slider.y - 25, 32, 44, 10); cx.fill();
      cx.fillStyle = '#A99CD6'; cx.fillRect(kx - 6, slider.y - 12, 2, 18); cx.fillRect(kx + 4, slider.y - 12, 2, 18);
      // dial
      for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; cx.fillStyle = 'rgba(255,255,255,.22)'; cx.save(); cx.translate(dial.x, dial.y); cx.rotate(a); cx.fillRect(dial.r + 6, -1.5, i % 6 ? 6 : 12, 3); cx.restore(); }
      cx.fillStyle = '#140E28'; cx.beginPath(); cx.arc(dial.x, dial.y + 5, dial.r, 0, 7); cx.fill();
      const dg = cx.createRadialGradient(dial.x - 20, dial.y - 25, 5, dial.x, dial.y, dial.r); dg.addColorStop(0, '#fff'); dg.addColorStop(1, '#BDB4E2');
      cx.fillStyle = dg; cx.beginPath(); cx.arc(dial.x, dial.y, dial.r, 0, 7); cx.fill();
      cx.save(); cx.translate(dial.x, dial.y); cx.rotate(dial.a); cx.fillStyle = '#FF6FA3'; DC.rr(cx, dial.r * 0.35, -6, dial.r * 0.5, 12, 6); cx.fill(); cx.restore();
      // big button
      const bp = big.press * 10;
      cx.fillStyle = '#5A1020'; cx.beginPath(); cx.ellipse(big.x, big.y + 16, big.r, big.r * 0.85, 0, 0, 7); cx.fill();
      cx.fillStyle = '#B21E37'; cx.beginPath(); cx.ellipse(big.x, big.y + 6 + bp, big.r - 6, big.r * 0.8, 0, 0, 7); cx.fill();
      cx.fillStyle = '#FF3B5C'; cx.beginPath(); cx.ellipse(big.x, big.y - 4 + bp, big.r - 6, big.r * 0.72, 0, 0, 7); cx.fill();
      cx.fillStyle = 'rgba(255,255,255,.45)'; cx.beginPath(); cx.ellipse(big.x - 22, big.y - 26 + bp, 22, 10, -0.4, 0, 7); cx.fill();
      // spinner (3 lobes)
      cx.save(); cx.translate(spin.x, spin.y); cx.rotate(spin.a);
      for (let i = 0; i < 3; i++) { cx.rotate(Math.PI * 2 / 3); cx.fillStyle = '#5CC8FF'; cx.beginPath(); cx.arc(0, -spin.r * 0.62, spin.r * 0.36, 0, 7); cx.fill(); cx.fillStyle = '#140E28'; cx.beginPath(); cx.arc(0, -spin.r * 0.62, spin.r * 0.18, 0, 7); cx.fill(); cx.fillStyle = '#5CC8FF'; DC.rr(cx, -14, -spin.r * 0.62, 28, spin.r * 0.62, 10); cx.fill(); }
      cx.fillStyle = '#FFD34D'; cx.beginPath(); cx.arc(0, 0, 20, 0, 7); cx.fill(); cx.restore();
      P.draw(cx);
      cx.restore();
    });
  }
});
