/* ===== 28 Night Shift (horror: cameras, doors, power) ===== */
DC.register({
  id: 'nightshift', wide: true, cat: 'horror', isNew: true, name: 'Night Shift', emoji: '📹', color: '#7A8CA8', tag: 'Survive till 6 AM on the cameras',
  how: 'Watch the cameras, shut the doors when something is there, and do not run out of power. Q/E doors, A/D lights, Space cameras, 1-6 switch cam.',
  create(api) {
    const W = 960, H = 540, { cx, cv, pt } = api.canvas(W, H, { bg: '#050407' }), S = DC.sfx;
    const HOUR_LEN = 38, HOURS = ['12 AM', '1 AM', '2 AM', '3 AM', '4 AM', '5 AM', '6 AM'];
    const ROOMS = [
      { id: 'stage', name: 'Show Stage', tint: '#3a2a4a' }, { id: 'kitchen', name: 'Kitchen', tint: '#2c3a33' },
      { id: 'hallA', name: 'West Hall', tint: '#33302a' }, { id: 'hallB', name: 'East Hall', tint: '#2a3038' },
      { id: 'storage', name: 'Storage', tint: '#3a2626' }, { id: 'lobby', name: 'Lobby', tint: '#26323a' }];
    // tablet map layout (cam buttons)
    const MAP = { storage: [0, 0], stage: [76, 0], kitchen: [152, 0], hallA: [0, 52], hallB: [152, 52], lobby: [76, 104] };
    let night = 1, hour = 0, hourT = 0, power = 100, totalHours = 0, mode = 'intro', modeT = 0;
    let doorL = false, doorR = false, lightL = false, lightR = false, cams = false, cam = 'stage', camFlash = 0, tabletK = 0;
    let doorLy = 0, doorRy = 0, fanA = 0, flick = 1, killer = null, outT = 0, outLimit = 0, moveT = 0, wispT = 0, ambient = null, msgT = 0, msg = '';
    let mons, usage = 1;
    const regions = [];
    const btn = (x, y, w, h, fn) => regions.push({ x, y, w, h, fn });

    function resetNight() {
      power = 100; hour = 0; hourT = 0; doorL = doorR = lightL = lightR = cams = false; cam = 'stage'; outT = 0;
      const b = (night - 1) * 3;
      mons = {
        hollow: { name: 'The Hollow', route: ['stage', 'hallA', 'doorL'], i: 0, ai: 3 + b, side: 'L' },
        grin: { name: 'Grin', route: ['stage', 'kitchen', 'hallB', 'doorR'], i: 0, ai: 2 + b, side: 'R' },
        wisp: { name: 'Wisp', stage: 0, ai: 1 + b, cool: 0 }
      };
      api.info(`<b>Night ${night}</b> &nbsp;·&nbsp; survive until 6 AM`);
    }
    resetNight();

    // ---------- audio ----------
    function startAmbient() {
      const a = DC.audio.get(); if (!a || ambient) return;
      const g = a.createGain(); g.gain.value = 0.05; g.connect(DC.audio.master);
      const o1 = a.createOscillator(), o2 = a.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 55; o2.type = 'sine'; o2.frequency.value = 58.5;
      const f = a.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 180;
      o1.connect(f); o2.connect(f); f.connect(g); o1.start(); o2.start();
      ambient = { stop() { try { o1.stop(); o2.stop(); g.disconnect(); } catch {} }, g };
    }
    const stopOrig = api.stop; api.stop = () => { ambient?.stop(); stopOrig(); };
    const scream = () => { const a = DC.audio.get(); if (!a) return; for (let i = 0; i < 5; i++) S.zap(0.4 + i * 0.15); S.buzz(); S.squish(0.4); for (let i = 0; i < 6; i++) api.after(i * 90, () => { S.buzz(); S.whoosh(3); }); };
    const knock = () => { S.thud(0.8); api.after(160, () => S.thud(0.9)); api.after(330, () => S.thud(0.7)); };
    const flash = (m) => { msg = m; msgT = 2.2; };

    // ---------- AI ----------
    function attack(m) { if (mode !== 'play' && mode !== 'out') return; killer = m; mode = 'scare'; modeT = 0; cams = false; scream(); api.shake(30); }
    function moveTick() {
      for (const key of ['hollow', 'grin']) {
        const m = mons[key]; if (DC.randi(1, 20) > m.ai) continue;
        const atDoor = m.i === m.route.length - 1;
        if (atDoor) {
          const closed = m.side === 'L' ? doorL : doorR;
          if (closed) { m.i = 0; knock(); flash('Something walked away…'); }
          else attack(m);
        } else {
          m.i++; S.thud(0.5 + m.i * 0.1);
          if (cams && (cam === m.route[m.i - 1] || cam === m.route[m.i])) camFlash = 0.5; // static when it moves on screen
        }
      }
    }
    function wispTick() {
      const w = mons.wisp;
      if (w.stage >= 3) return;
      if (cams && cam === 'storage') return; // watching it keeps it still
      if (DC.randi(1, 20) <= w.ai) { w.stage++; if (w.stage === 3) { w.side = DC.pick(['L', 'R']); w.run = 2.4; S.whoosh(0.6); } }
    }

    // ---------- input ----------
    const toggleDoor = s => { if (mode !== 'play') return; if (s === 'L') doorL = !doorL; else doorR = !doorR; S.thud(1.4); S.click(0.6); };
    const toggleLight = s => { if (mode !== 'play' || cams) return; if (s === 'L') { lightL = !lightL; lightR = false; } else { lightR = !lightR; lightL = false; } S.click(1.4);
      const m = s === 'L' ? mons.hollow : mons.grin; if ((s === 'L' ? lightL : lightR) && m.i === m.route.length - 1) S.zap(0.5); };
    const toggleCams = () => { if (mode !== 'play') return; cams = !cams; lightL = lightR = false; camFlash = 0.35; S.whoosh(cams ? 1.6 : 0.9); };
    const setCam = id => { if (!cams) return; cam = id; camFlash = 0.3; S.tick(1.2); };
    api.on(cv, 'pointerdown', e => {
      DC.audio.get(); const p = pt(e);
      for (let i = regions.length - 1; i >= 0; i--) { const r = regions[i]; if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) { r.fn(); return; } }
    });
    api.on(window, 'keydown', e => {
      if (mode === 'intro' || mode === 'win') { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); begin(); } return; }
      const k = e.code;
      if (k === 'KeyQ') toggleDoor('L'); if (k === 'KeyE') toggleDoor('R');
      if (k === 'KeyA') toggleLight('L'); if (k === 'KeyD') toggleLight('R');
      if (k === 'Space' || k === 'KeyS') { e.preventDefault(); toggleCams(); }
      const n = +k.replace('Digit', ''); if (n >= 1 && n <= 6) { if (!cams) toggleCams(); setCam(ROOMS[n - 1].id); }
    });
    function begin() { startAmbient(); mode = 'play'; modeT = 0; S.ding(0.6); }

    // ---------- update ----------
    function update(dt) {
      modeT += dt; fanA += dt * 18; msgT -= dt; camFlash = Math.max(0, camFlash - dt);
      doorLy = DC.lerp(doorLy, doorL ? 1 : 0, Math.min(1, dt * 14)); doorRy = DC.lerp(doorRy, doorR ? 1 : 0, Math.min(1, dt * 14));
      tabletK = DC.lerp(tabletK, cams ? 1 : 0, Math.min(1, dt * 10));
      flick = Math.random() < 0.02 ? 0.6 : DC.lerp(flick, 1, dt * 6);
      if (mode === 'night') { if (modeT > 3) { night++; resetNight(); mode = 'play'; modeT = 0; } return; }
      if (mode === 'scare') { if (modeT > 1.3 && !api.ended) api.end(totalHours, { title: 'Caught', msg: `${killer.name} got you · Night ${night}, ${HOURS[hour]}` }); return; }
      if (mode !== 'play' && mode !== 'out') return;
      hourT += dt;
      if (hourT >= HOUR_LEN) {
        hourT = 0; hour++; totalHours++; api.score(totalHours); S.ding(0.5);
        if (hour === 2 || hour === 4) { mons.hollow.ai++; mons.grin.ai++; mons.wisp.ai++; }
        if (hour >= 6) { mode = 'night'; modeT = 0; ambient && (ambient.g.gain.value = 0.05); S.win(); api.record(totalHours); return; }
      }
      if (mode === 'out') {
        outT += dt; if (ambient) ambient.g.gain.value = 0;
        if (outT > outLimit) attack(mons.hollow);
        return;
      }
      // power
      const use = 1 + (doorL ? 1 : 0) + (doorR ? 1 : 0) + (lightL || lightR ? 1 : 0) + (cams ? 1 : 0);
      power -= dt * (0.085 + (doorL ? 0.27 : 0) + (doorR ? 0.27 : 0) + (lightL || lightR ? 0.2 : 0) + (cams ? 0.12 : 0)) * (1 + (night - 1) * 0.08);
      usage = use;
      if (power <= 0) {
        power = 0; mode = 'out'; outT = 0; outLimit = DC.rand(5, 14); doorL = doorR = lightL = lightR = cams = false; S.lose();
        return;
      }
      moveT += dt; if (moveT > Math.max(2.6, 4.6 - night * 0.25)) { moveT = 0; moveTick(); }
      wispT += dt; if (wispT > 5) { wispT = 0; wispTick(); }
      const w = mons.wisp;
      if (w.stage === 3) {
        w.run -= dt;
        if (w.run <= 0) {
          const closed = w.side === 'L' ? doorL : doorR;
          if (closed) { knock(); api.after(200, knock); power = Math.max(0, power - 6); w.stage = 0; flash('Something slammed the door. -6% power'); api.shake(10); }
          else attack(w);
        }
      }
    }

    // ---------- drawing helpers ----------
    function hollowFig(x, y, s, a = 1) {
      cx.save(); cx.translate(x, y); cx.scale(s, s); cx.globalAlpha = a;
      cx.fillStyle = '#0c0a0d'; cx.beginPath(); cx.moveTo(-34, 0); cx.quadraticCurveTo(-40, -160, -22, -210); cx.lineTo(22, -210); cx.quadraticCurveTo(40, -160, 34, 0); cx.fill();
      cx.beginPath(); cx.moveTo(-26, -150); cx.lineTo(-48, -40); cx.lineTo(-40, -38); cx.lineTo(-20, -140); cx.moveTo(26, -150); cx.lineTo(48, -40); cx.lineTo(40, -38); cx.lineTo(20, -140); cx.fill();
      cx.fillStyle = '#d9d2c5'; cx.beginPath(); cx.ellipse(0, -238, 24, 34, 0, 0, 7); cx.fill();
      cx.fillStyle = '#000'; cx.beginPath(); cx.ellipse(-9, -244, 7, 10, 0, 0, 7); cx.ellipse(9, -244, 7, 10, 0, 0, 7); cx.fill();
      cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(-9, -242, 1.6, 0, 7); cx.arc(9, -242, 1.6, 0, 7); cx.fill();
      cx.fillStyle = '#000'; cx.beginPath(); cx.ellipse(0, -218, 5, 9, 0, 0, 7); cx.fill();
      cx.restore();
    }
    function grinFig(x, y, s, a = 1) {
      cx.save(); cx.translate(x, y); cx.scale(s, s); cx.globalAlpha = a;
      cx.fillStyle = '#1a1210'; cx.beginPath(); cx.ellipse(0, -90, 62, 95, 0, 0, 7); cx.fill();
      cx.beginPath(); cx.ellipse(0, -200, 48, 42, 0, 0, 7); cx.fill();
      cx.beginPath(); cx.moveTo(-40, -228); cx.lineTo(-30, -262); cx.lineTo(-18, -234); cx.moveTo(40, -228); cx.lineTo(30, -262); cx.lineTo(18, -234); cx.fill();
      cx.fillStyle = '#f2e6c9'; cx.beginPath(); cx.moveTo(-34, -192); cx.quadraticCurveTo(0, -150, 34, -192); cx.quadraticCurveTo(0, -172, -34, -192); cx.fill();
      cx.strokeStyle = '#1a1210'; cx.lineWidth = 2; for (let i = -28; i <= 28; i += 7) { cx.beginPath(); cx.moveTo(i, -190); cx.lineTo(i, -170 + Math.abs(i) * 0.5); cx.stroke(); }
      cx.fillStyle = '#ffe14a'; cx.shadowColor = '#ffe14a'; cx.shadowBlur = 12; cx.beginPath(); cx.arc(-16, -212, 4, 0, 7); cx.arc(16, -212, 4, 0, 7); cx.fill();
      cx.restore();
    }
    function wispFig(x, y, s, a = 1) {
      cx.save(); cx.translate(x, y); cx.scale(s, s); cx.globalAlpha = a;
      const g = cx.createRadialGradient(0, -80, 5, 0, -80, 90); g.addColorStop(0, 'rgba(160,220,255,.5)'); g.addColorStop(1, 'rgba(160,220,255,0)');
      cx.fillStyle = g; cx.beginPath(); cx.arc(0, -80, 90, 0, 7); cx.fill();
      cx.fillStyle = 'rgba(210,235,255,.85)'; cx.beginPath(); cx.moveTo(-30, -120); cx.quadraticCurveTo(0, -170, 30, -120); cx.lineTo(36, 0); cx.lineTo(18, -18); cx.lineTo(0, 0); cx.lineTo(-18, -18); cx.lineTo(-36, 0); cx.fill();
      cx.fillStyle = '#000'; cx.beginPath(); cx.ellipse(-11, -118, 6, 11, 0.2, 0, 7); cx.ellipse(11, -118, 6, 11, -0.2, 0, 7); cx.ellipse(0, -92, 6, 10, 0, 0, 7); cx.fill();
      cx.restore();
    }
    function vignette(k = 0.85) {
      const g = cx.createRadialGradient(W / 2, H / 2, 140, W / 2, H / 2, 620); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${k})`);
      cx.fillStyle = g; cx.fillRect(0, 0, W, H);
    }
    function label(t, x, y, size = 16, col = '#d7dce6', align = 'left', font = 'ui-monospace, Menlo, monospace') { cx.font = `700 ${size}px ${font}`; cx.textAlign = align; cx.textBaseline = 'middle'; cx.fillStyle = col; cx.fillText(t, x, y); }
    function panelBtn(x, y, w, h, text, on, col, fn) {
      cx.fillStyle = on ? col : '#2a2730'; DC.rr(cx, x, y, w, h, 8); cx.fill();
      cx.strokeStyle = on ? '#fff' : '#4a4652'; cx.lineWidth = 2; cx.stroke();
      if (on) { cx.save(); cx.shadowColor = col; cx.shadowBlur = 18; DC.rr(cx, x, y, w, h, 8); cx.fill(); cx.restore(); }
      label(text, x + w / 2, y + h / 2 + 1, 13, on ? '#111' : '#aaa', 'center'); btn(x, y, w, h, fn);
    }

    function drawDoorway(side) {
      const x = side === 'L' ? 34 : 766, w = 160, y = 110, h = 360, light = side === 'L' ? lightL : lightR, dy = side === 'L' ? doorLy : doorRy;
      const lit = light && mode === 'play';
      cx.fillStyle = '#020203'; cx.fillRect(x, y, w, h);
      if (lit) {
        const g = cx.createLinearGradient(x, y, x, y + h); g.addColorStop(0, 'rgba(255,230,160,.08)'); g.addColorStop(1, 'rgba(255,220,140,.35)');
        cx.fillStyle = g; cx.fillRect(x, y, w, h);
        const m = side === 'L' ? mons.hollow : mons.grin, w2 = mons.wisp;
        cx.save(); cx.beginPath(); cx.rect(x, y, w, h); cx.clip();
        if (m.i === m.route.length - 1) (side === 'L' ? hollowFig : grinFig)(x + w / 2, y + h + 10, 1.25);
        if (w2.stage === 3 && w2.side === side && w2.run < 1.6) wispFig(x + w / 2, y + h, 1.4);
        cx.restore();
      } else if (mode === 'out' && side === 'L' && outT > outLimit * 0.5) {
        cx.fillStyle = '#fff'; cx.shadowColor = '#fff'; cx.shadowBlur = 10; cx.beginPath(); cx.arc(x + 70, y + 92, 3, 0, 7); cx.arc(x + 88, y + 92, 3, 0, 7); cx.fill(); cx.shadowBlur = 0;
      }
      // door slab
      const sh = h * dy;
      if (sh > 1) {
        cx.fillStyle = '#4b4f58'; cx.fillRect(x, y, w, sh);
        cx.fillStyle = '#3a3d45'; for (let i = 0; i < sh - 10; i += 30) cx.fillRect(x, y + i, w, 3);
        cx.fillStyle = '#d6a21a'; for (let i = 0; i < w; i += 28) { cx.beginPath(); cx.moveTo(x + i, y + sh - 18); cx.lineTo(x + i + 14, y + sh - 18); cx.lineTo(x + i + 28, y + sh); cx.lineTo(x + i + 14, y + sh); cx.fill(); }
      }
      cx.strokeStyle = '#2b2a30'; cx.lineWidth = 10; cx.strokeRect(x - 5, y - 5, w + 10, h + 10);
    }

    function drawOffice(now) {
      const dark = mode === 'out' ? 0.15 : flick;
      // walls
      const g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1b1820'); g.addColorStop(1, '#0d0b10');
      cx.fillStyle = g; cx.fillRect(0, 0, W, H);
      cx.fillStyle = '#16131a'; for (let i = 0; i < W; i += 48) cx.fillRect(i, 0, 2, 380);
      // posters
      cx.fillStyle = '#3b2b33'; cx.fillRect(330, 70, 90, 120); cx.fillStyle = '#c9a85c'; label('SMILE!', 375, 90, 14, '#e9c46a', 'center', 'Fredoka, system-ui');
      cx.save(); cx.translate(375, 150); cx.scale(0.25, 0.25); grinFig(0, 120, 1, 0.8); cx.restore();
      cx.fillStyle = '#26323a'; cx.fillRect(560, 80, 110, 80); label('NO RUNNING', 615, 120, 12, '#9fb2c2', 'center');
      // checker floor
      cx.fillStyle = '#121016'; cx.fillRect(0, 380, W, 160);
      for (let i = 0; i < 20; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) { cx.fillStyle = '#1b1820'; cx.fillRect(i * 48 + (j % 2) * 0, 380 + j * 40, 48, 40); }
      drawDoorway('L'); drawDoorway('R');
      // desk
      cx.fillStyle = '#2b2119'; cx.fillRect(250, 360, 460, 30); cx.fillStyle = '#1e1712'; cx.fillRect(270, 390, 420, 150);
      // monitor
      cx.fillStyle = '#111'; DC.rr(cx, 400, 250, 160, 110, 8); cx.fill(); cx.fillStyle = mode === 'out' ? '#000' : '#0e2a1e'; cx.fillRect(410, 260, 140, 90);
      if (mode !== 'out') { label(`PWR ${Math.ceil(power)}%`, 480, 290, 16, power < 20 ? '#ff5b5b' : '#5effa0', 'center'); label(HOURS[hour], 480, 320, 14, '#5effa0', 'center'); }
      // fan
      cx.save(); cx.translate(640, 318); cx.fillStyle = '#333'; cx.fillRect(-4, 0, 8, 42); cx.beginPath(); cx.arc(0, 0, 34, 0, 7); cx.fillStyle = '#1d1d22'; cx.fill();
      cx.rotate(mode === 'out' ? 0 : fanA); cx.fillStyle = '#555'; for (let i = 0; i < 3; i++) { cx.rotate(2.094); cx.beginPath(); cx.ellipse(0, -16, 8, 16, 0, 0, 7); cx.fill(); } cx.restore();
      // cups/papers
      cx.fillStyle = '#ddd'; cx.fillRect(300, 340, 50, 20); cx.fillStyle = '#c33'; cx.fillRect(360, 336, 16, 24);
      // panels
      panelBtn(204, 210, 62, 50, 'DOOR', doorL, '#ff4b4b', () => toggleDoor('L'));
      panelBtn(204, 270, 62, 50, 'LIGHT', lightL, '#ffe9a6', () => toggleLight('L'));
      panelBtn(694, 210, 62, 50, 'DOOR', doorR, '#ff4b4b', () => toggleDoor('R'));
      panelBtn(694, 270, 62, 50, 'LIGHT', lightR, '#ffe9a6', () => toggleLight('R'));
      // lamp glow
      const lg = cx.createRadialGradient(480, 0, 10, 480, 0, 520); lg.addColorStop(0, `rgba(255,230,180,${0.12 * dark})`); lg.addColorStop(1, 'rgba(0,0,0,0)');
      cx.fillStyle = lg; cx.fillRect(0, 0, W, H);
      cx.fillStyle = `rgba(0,0,0,${1 - dark * 0.9})`; cx.fillRect(0, 0, W, H);
      vignette(0.9);
      // camera bar
      if (mode === 'play') {
        cx.fillStyle = 'rgba(120,140,170,.25)'; DC.rr(cx, 300, 500, 360, 34, 10); cx.fill(); cx.strokeStyle = 'rgba(200,215,240,.5)'; cx.lineWidth = 2; cx.stroke();
        label('▲  CAMERAS  ▲', 480, 517, 14, '#dfe6f2', 'center'); btn(300, 496, 360, 44, toggleCams);
      }
    }

    function drawCam(now) {
      const r = ROOMS.find(x => x.id === cam);
      // room perspective
      cx.fillStyle = '#050506'; cx.fillRect(0, 0, W, H);
      cx.save(); cx.translate((Math.sin(now * 0.4) * 30), 0);
      cx.fillStyle = r.tint; cx.globalAlpha = 0.55;
      cx.beginPath(); cx.moveTo(-40, 0); cx.lineTo(300, 140); cx.lineTo(300, 380); cx.lineTo(-40, 540); cx.fill();
      cx.beginPath(); cx.moveTo(1000, 0); cx.lineTo(660, 140); cx.lineTo(660, 380); cx.lineTo(1000, 540); cx.fill();
      cx.globalAlpha = 0.35; cx.fillRect(300, 140, 360, 240);
      cx.globalAlpha = 0.25; cx.beginPath(); cx.moveTo(-40, 540); cx.lineTo(300, 380); cx.lineTo(660, 380); cx.lineTo(1000, 540); cx.fill();
      cx.globalAlpha = 1;
      // room props
      if (cam === 'stage') { cx.fillStyle = '#5a1f2e'; cx.fillRect(300, 140, 360, 40); for (let i = 0; i < 6; i++) { cx.fillStyle = i % 2 ? '#4a1826' : '#5a1f2e'; cx.fillRect(300 + i * 60, 140, 60, 200); } cx.fillStyle = '#2a2025'; cx.fillRect(260, 330, 440, 50); }
      if (cam === 'kitchen') { cx.fillStyle = '#3a4a40'; cx.fillRect(320, 260, 130, 120); cx.fillRect(520, 230, 120, 150); cx.fillStyle = '#88a'; cx.fillRect(540, 250, 30, 8); }
      if (cam === 'storage') { cx.fillStyle = '#2a1a1a'; cx.fillRect(360, 170, 240, 210); const op = mons.wisp.stage; cx.fillStyle = '#5a1a2a';
        const gap = [0, 30, 80, 120][op]; cx.fillRect(360, 170, 120 - gap, 210); cx.fillRect(480 + gap, 170, 120 - gap, 210);
        label(op === 3 ? 'IT\'S GONE' : 'KEEP WATCHING', 480, 160, 14, '#c99', 'center'); }
      if (cam === 'lobby') { cx.fillStyle = '#334'; for (let i = 0; i < 4; i++) { cx.fillRect(330 + i * 90, 300, 60, 40); } }
      if (cam === 'hallA' || cam === 'hallB') { cx.fillStyle = '#111'; cx.fillRect(430, 170, 100, 210); cx.strokeStyle = '#444'; cx.lineWidth = 2; cx.strokeRect(430, 170, 100, 210); }
      // monsters in room
      const H1 = mons.hollow, G1 = mons.grin, Wi = mons.wisp;
      if (H1.route[H1.i] === cam) hollowFig(cam === 'stage' ? 400 : 480, cam === 'hallA' ? 420 : 390, cam === 'hallA' ? 1.0 : 0.85);
      if (G1.route[G1.i] === cam) grinFig(cam === 'stage' ? 560 : cam === 'kitchen' ? 400 : 480, 400, cam === 'hallB' ? 1.05 : 0.85);
      if (cam === 'storage' && Wi.stage > 0 && Wi.stage < 3) wispFig(480, 380, 0.6 + Wi.stage * 0.2, 0.5 + Wi.stage * 0.2);
      cx.restore();
      // green tint & noise
      cx.fillStyle = 'rgba(40,90,70,.18)'; cx.fillRect(0, 0, W, H);
      const n = 0.12 + camFlash * 1.6;
      for (let i = 0; i < 220 * n * 6; i++) { cx.fillStyle = `rgba(255,255,255,${Math.random() * 0.25})`; cx.fillRect(Math.random() * W, Math.random() * H, DC.rand(1, 4), 1); }
      if (camFlash > 0.05) { cx.fillStyle = `rgba(200,200,200,${camFlash})`; cx.fillRect(0, 0, W, H); }
      cx.fillStyle = 'rgba(0,0,0,.18)'; for (let y = (now * 60) % 4; y < H; y += 4) cx.fillRect(0, y, W, 1);
      vignette(0.75);
      label(`CAM ${ROOMS.indexOf(r) + 1} · ${r.name.toUpperCase()}`, 28, 36, 22);
      if (Math.floor(now * 2) % 2) { cx.fillStyle = '#ff3030'; cx.beginPath(); cx.arc(30, 70, 7, 0, 7); cx.fill(); } label('REC', 44, 71, 15, '#ff7070');
      // map
      const mx = 712, my = 330;
      cx.fillStyle = 'rgba(10,14,18,.8)'; DC.rr(cx, mx - 14, my - 18, 250, 186, 12); cx.fill(); cx.strokeStyle = '#3a4a55'; cx.lineWidth = 2; cx.stroke();
      ROOMS.forEach((rm, i) => {
        const [ox, oy] = MAP[rm.id], bx = mx + ox, by = my + oy, on = rm.id === cam;
        cx.fillStyle = on ? '#9be8c4' : '#2c3b44'; DC.rr(cx, bx, by, 70, 34, 6); cx.fill();
        label(`${i + 1} ${rm.name.split(' ')[0]}`, bx + 35, by + 17, 11, on ? '#0b1a14' : '#c8d6de', 'center');
        btn(bx, by, 70, 34, () => setCam(rm.id));
      });
      label('▲ YOU', mx + 111, my + 154, 11, '#ffd34d', 'center');
      // close bar
      cx.fillStyle = 'rgba(120,140,170,.25)'; DC.rr(cx, 300, 500, 360, 34, 10); cx.fill(); label('▼  CLOSE  ▼', 480, 517, 14, '#dfe6f2', 'center'); btn(300, 496, 360, 44, toggleCams);
    }

    function hud() {
      label(HOURS[hour], W - 24, 30, 26, '#f1f1f1', 'right');
      label(`Night ${night}`, W - 24, 58, 14, '#9aa', 'right');
      label(`Power left: ${Math.ceil(power)}%`, 24, H - 54, 15, power < 20 ? '#ff6b6b' : '#e8e8e8');
      const u = usage; label('Usage:', 24, H - 30, 15, '#e8e8e8');
      for (let i = 0; i < 5; i++) { cx.fillStyle = i < u ? (i < 2 ? '#5ee07a' : i < 3 ? '#ffd34d' : '#ff5b5b') : '#333'; cx.fillRect(92 + i * 16, H - 38, 12, 16); }
      if (msgT > 0) { cx.globalAlpha = Math.min(1, msgT); label(msg, W / 2, 30, 16, '#ffb4b4', 'center'); cx.globalAlpha = 1; }
    }

    function drawScare(now) {
      cx.fillStyle = '#000'; cx.fillRect(0, 0, W, H);
      const k = Math.min(1, modeT / 0.25), s = 1.2 + k * 2.2 + Math.sin(now * 60) * 0.05;
      cx.save(); cx.translate(W / 2 + DC.rand(-14, 14), H / 2 + DC.rand(-14, 14));
      const fig = killer === mons.hollow ? hollowFig : killer === mons.grin ? grinFig : wispFig;
      const off = killer === mons.wisp ? 120 : 235;
      fig(0, off * s * 0.85, s * 1.1); cx.restore();
      if (Math.random() < 0.4) { cx.fillStyle = 'rgba(255,0,0,.15)'; cx.fillRect(0, 0, W, H); }
    }

    function drawCard(title, sub, lines, cta) {
      cx.fillStyle = '#050407'; cx.fillRect(0, 0, W, H);
      cx.save(); cx.globalAlpha = 0.25; hollowFig(160, 560, 1.6); grinFig(800, 560, 1.4); cx.restore();
      vignette(0.9);
      label(title, W / 2, 150, 64, '#e9e4ff', 'center', 'Fredoka, system-ui');
      label(sub, W / 2, 210, 20, '#a99cd6', 'center', 'Fredoka, system-ui');
      lines.forEach((l, i) => label(l, W / 2, 262 + i * 28, 15, '#c9c4dd', 'center'));
      if (cta) { cx.fillStyle = '#d9453b'; DC.rr(cx, W / 2 - 120, 410, 240, 56, 14); cx.fill(); label(cta, W / 2, 439, 22, '#fff', 'center', 'Fredoka, system-ui'); btn(W / 2 - 120, 410, 240, 56, begin); }
    }

    api.loop((dt, now) => {
      regions.length = 0;
      update(dt);
      cx.save(); api.applyShake(cx, dt);
      if (mode === 'intro') drawCard('NIGHT SHIFT', 'Security guard wanted. Midnight to 6 AM.', [
        'Three things roam the building after close. Watch the cameras.',
        'Light a doorway to check it. If something is there, shut the door.',
        'Doors, lights and cameras drain power. At 0% the lights go out.',
        'Keep checking STORAGE (cam 5). Watching it keeps it still.'], 'Clock in');
      else if (mode === 'night') { cx.fillStyle = '#000'; cx.fillRect(0, 0, W, H); label('6 AM', W / 2, H / 2 - 20, 90, '#fff', 'center', 'Fredoka, system-ui'); label(`Night ${night} survived · next night is harder`, W / 2, H / 2 + 50, 18, '#a99cd6', 'center', 'Fredoka, system-ui'); }
      else if (mode === 'scare') drawScare(now);
      else {
        if (tabletK > 0.5 && cams) drawCam(now); else drawOffice(now);
        if (tabletK > 0.02 && tabletK < 0.98) { cx.fillStyle = `rgba(20,24,30,${Math.sin(tabletK * Math.PI)})`; cx.fillRect(0, H * (1 - tabletK), W, H * tabletK); }
        hud();
        if (mode === 'out') { cx.fillStyle = 'rgba(0,0,0,.4)'; cx.fillRect(0, 0, W, H); if (Math.floor(now * 3) % 2) label('POWER OUT', W / 2, 60, 26, '#ff5b5b', 'center'); }
      }
      cx.restore();
    });
  }
});
