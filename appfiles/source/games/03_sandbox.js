/* ===== 03 Sand Box ===== */
DC.register({
  id: 'sandbox', wide: true, name: 'Sand Box', emoji: '⏳', color: '#FFC86B', tag: 'Falling sand toy', toy: true,
  how: 'Pick a material and paint. Sand piles, water flows, fire burns wood and plants, water puts fire out.',
  create(api) {
    const CW = 160, CH = 120, PX = 4, W = CW * PX, H = CH * PX;
    const { cx, cv, pt } = api.canvas(W, H, { bg: '#17122B' });
    const E = 0, SAND = 1, WATER = 2, STONE = 3, WOOD = 4, FIRE = 5, SMOKE = 6, PLANT = 7, STEAM = 8;
    const MATS = [
      { id: SAND, name: 'Sand', emoji: '🟨', color: [232, 196, 104] },
      { id: WATER, name: 'Water', emoji: '💧', color: [70, 150, 255] },
      { id: STONE, name: 'Stone', emoji: '🪨', color: [120, 118, 140] },
      { id: WOOD, name: 'Wood', emoji: '🪵', color: [140, 90, 50] },
      { id: FIRE, name: 'Fire', emoji: '🔥', color: [255, 120, 40] },
      { id: PLANT, name: 'Plant', emoji: '🌱', color: [80, 200, 90] },
      { id: E, name: 'Eraser', emoji: '🧽', color: [0, 0, 0] },
    ];
    const g = new Uint8Array(CW * CH), life = new Uint8Array(CW * CH), shade = new Uint8Array(CW * CH), stamp = new Uint8Array(CW * CH);
    let sizzleCool = 0, frame = 0, tool = SAND, brush = 4, down = false, last = null, sizzleT = 0, grainT = 0;
    const img = cx.createImageData(CW, CH), off = document.createElement('canvas'); off.width = CW; off.height = CH; const ox = off.getContext('2d');
    for (let i = 0; i < g.length; i++) shade[i] = Math.random() * 40;
    // starter scene
    for (let x = 0; x < CW; x++) for (let y = CH - 6; y < CH; y++) set(x, y, STONE);
    for (let x = 20; x < 60; x++) for (let y = CH - 30; y < CH - 26; y++) set(x, y, WOOD);
    for (let x = 100; x < 150; x++) for (let y = CH - 20; y < CH - 6; y++) if (Math.random() < .9) set(x, y, WATER);
    function idx(x, y) { return y * CW + x; }
    function set(x, y, m) { if (x < 0 || y < 0 || x >= CW || y >= CH) return; const i = idx(x, y); g[i] = m; life[i] = m === FIRE ? 40 + Math.random() * 40 : m === SMOKE || m === STEAM ? 60 + Math.random() * 60 : 0; }
    const at = (x, y) => (x < 0 || y < 0 || x >= CW || y >= CH) ? STONE : g[idx(x, y)];
    function swap(a, b) { const t = g[a]; g[a] = g[b]; g[b] = t; const l = life[a]; life[a] = life[b]; life[b] = l; const s = shade[a]; shade[a] = shade[b]; shade[b] = s; stamp[b] = frame; }
    function step() {
      frame = (frame + 1) & 255;
      const ltr = frame & 1;
      for (let y = CH - 1; y >= 0; y--) {
        for (let k = 0; k < CW; k++) {
          const x = ltr ? k : CW - 1 - k, i = idx(x, y), m = g[i];
          if (m === E || m === STONE || m === WOOD || stamp[i] === frame) continue;
          if (m === SAND) {
            const b = at(x, y + 1);
            if (b === E || b === WATER || b === STEAM || b === SMOKE) { swap(i, idx(x, y + 1)); continue; }
            const d = Math.random() < .5 ? -1 : 1;
            for (const dx of [d, -d]) { const c = at(x + dx, y + 1); if (c === E || c === WATER) { swap(i, idx(x + dx, y + 1)); break; } }
          } else if (m === WATER) {
            if (at(x, y + 1) === E) { swap(i, idx(x, y + 1)); continue; }
            const d = Math.random() < .5 ? -1 : 1;
            if (at(x + d, y + 1) === E) { swap(i, idx(x + d, y + 1)); continue; }
            if (at(x - d, y + 1) === E) { swap(i, idx(x - d, y + 1)); continue; }
            for (let s = 1; s <= 3; s++) { if (at(x + d * s, y) !== E) break; if (s === 3 || at(x + d * (s + 1), y) !== E) { swap(i, idx(x + d * s, y)); break; } }
          } else if (m === FIRE) {
            life[i]--;
            if (life[i] <= 0) { g[i] = Math.random() < .4 ? SMOKE : E; life[i] = 50 + Math.random() * 40; continue; }
            for (let n = 0; n < 4; n++) {
              const dx = DC.randi(-1, 1), dy = DC.randi(-1, 1), nx = x + dx, ny = y + dy, c = at(nx, ny);
              if ((c === WOOD && Math.random() < .06) || (c === PLANT && Math.random() < .2)) set(nx, ny, FIRE);
              if (c === WATER) { set(x, y, STEAM); set(nx, ny, Math.random() < .5 ? STEAM : WATER); sizzleT = 0.15; break; }
            }
            if (g[i] === FIRE && Math.random() < .5) { const up = at(x + DC.randi(-1, 1), y - 1); if (up === E) swap(i, idx(DC.clamp(x + DC.randi(-1, 1), 0, CW - 1), Math.max(0, y - 1))); }
          } else if (m === SMOKE || m === STEAM) {
            life[i]--; if (life[i] <= 0) { g[i] = m === STEAM && Math.random() < .25 ? WATER : E; continue; }
            const nx = x + DC.randi(-1, 1); if (y > 0 && at(nx, y - 1) === E) swap(i, idx(DC.clamp(nx, 0, CW - 1), y - 1));
          } else if (m === PLANT) {
            if (Math.random() < .03) { const nx = x + DC.randi(-1, 1), ny = y + DC.randi(-1, 1); if (at(nx, ny) === WATER) set(nx, ny, PLANT); }
          }
        }
      }
    }
    const COLORS = { [SAND]: [232, 196, 104], [WATER]: [70, 150, 255], [STONE]: [120, 118, 140], [WOOD]: [140, 90, 50], [PLANT]: [80, 200, 90], [SMOKE]: [90, 85, 110], [STEAM]: [200, 215, 235] };
    function render() {
      const d = img.data;
      for (let i = 0; i < g.length; i++) {
        const m = g[i], o = i * 4, s = shade[i];
        if (m === E) { d[o] = 23; d[o + 1] = 18; d[o + 2] = 43; d[o + 3] = 255; continue; }
        if (m === FIRE) { const f = life[i] / 80; d[o] = 255; d[o + 1] = 80 + f * 160 + s; d[o + 2] = 20 + s; d[o + 3] = 255; continue; }
        const c = COLORS[m]; let k = (s - 20) * (m === WATER ? .5 : 1);
        if (m === SMOKE || m === STEAM) { const a = Math.min(1, life[i] / 60); d[o] = 23 + (c[0] - 23) * a; d[o + 1] = 18 + (c[1] - 18) * a; d[o + 2] = 43 + (c[2] - 43) * a; d[o + 3] = 255; continue; }
        if (m === WATER) k += Math.sin(frame * .2 + i) * 6;
        d[o] = c[0] + k; d[o + 1] = c[1] + k; d[o + 2] = c[2] + k; d[o + 3] = 255;
      }
      ox.putImageData(img, 0, 0);
      cx.imageSmoothingEnabled = false; cx.drawImage(off, 0, 0, W, H);
    }
    function paint(p) {
      const gx = Math.floor(p.x / PX), gy = Math.floor(p.y / PX);
      const pts = []; if (last) { const n = Math.max(Math.abs(gx - last.x), Math.abs(gy - last.y)); for (let s = 0; s <= n; s++) pts.push([Math.round(last.x + (gx - last.x) * s / (n || 1)), Math.round(last.y + (gy - last.y) * s / (n || 1))]); } else pts.push([gx, gy]);
      let placed = 0;
      for (const [px, py] of pts) for (let dy = -brush; dy <= brush; dy++) for (let dx = -brush; dx <= brush; dx++) {
        if (dx * dx + dy * dy > brush * brush) continue;
        const x = px + dx, y = py + dy; if (x < 0 || y < 0 || x >= CW || y >= CH) continue;
        const cur = g[idx(x, y)];
        if (tool === E) { if (cur !== E) { set(x, y, E); placed++; } }
        else if (cur === E && (tool === STONE || tool === WOOD || Math.random() < .55)) { set(x, y, tool); shade[idx(x, y)] = Math.random() * 40; placed++; }
      }
      last = { x: gx, y: gy };
      if (placed && grainT <= 0) {
        grainT = 0.045;
        if (tool === SAND) DC.sfx.tick(0.55 + Math.random() * .3);
        else if (tool === WATER) DC.sfx.splash(0.8 + Math.random() * .4);
        else if (tool === FIRE) DC.sfx.sizzle(0.7);
        else if (tool === E) DC.sfx.whoosh(0.8);
        else DC.sfx.click(0.7 + Math.random() * .2);
        grainT = tool === WATER || tool === E || tool === FIRE ? 0.14 : 0.07;
      }
    }
    api.on(cv, 'pointerdown', e => { down = true; last = null; cv.setPointerCapture?.(e.pointerId); paint(pt(e)); });
    api.on(cv, 'pointermove', e => { if (down) paint(pt(e)); });
    api.on(window, 'pointerup', () => { down = false; last = null; });
    // toolbar
    const bar = document.createElement('div');
    bar.className = 'tb'; bar.style.cssText = 'position:absolute;top:2px;left:50%;transform:translateX(-50%);display:flex;gap:6px;flex-wrap:wrap;justify-content:center;z-index:2;max-width:96%';
    bar.innerHTML = MATS.map(m => `<button data-m="${m.id}" style="border:0;border-radius:12px;padding:7px 11px;background:#2C2152;color:#fff;font:600 14px Fredoka,system-ui;box-shadow:0 3px 0 #0D0820" aria-label="${m.name}">${m.emoji}<span class="lbl"> ${m.name}</span></button>`).join('')
      + `<button data-b style="border:0;border-radius:12px;padding:7px 11px;background:#2C2152;color:#fff;font:600 14px Fredoka,system-ui;box-shadow:0 3px 0 #0D0820">Brush: M</button>`
      + `<button data-clear style="border:0;border-radius:12px;padding:7px 11px;background:#5B2140;color:#fff;font:600 14px Fredoka,system-ui;box-shadow:0 3px 0 #0D0820">Clear</button>`;
    api.stage.appendChild(bar);
    const pad = () => { api.stage.style.paddingTop = (bar.offsetHeight + 10) + 'px'; window.dispatchEvent(new Event('resize')); };
    requestAnimationFrame(pad); api.on(window, 'orientationchange', pad);
    const sync = () => bar.querySelectorAll('[data-m]').forEach(b => { const on = +b.dataset.m === tool; b.style.background = on ? '#FF6FA3' : '#2C2152'; b.setAttribute('aria-pressed', on); });
    sync();
    api.on(bar, 'click', e => {
      const b = e.target.closest('button'); if (!b) return; DC.sfx.pop(1.1);
      if (b.dataset.m != null) { tool = +b.dataset.m; sync(); }
      if (b.dataset.b != null) { brush = brush === 2 ? 4 : brush === 4 ? 7 : 2; b.textContent = 'Brush: ' + (brush === 2 ? 'S' : brush === 4 ? 'M' : 'L'); }
      if (b.dataset.clear != null) { g.fill(0); DC.sfx.whoosh(0.6); }
    });
    let accT = 0;
    api.loop(dt => {
      accT += dt; grainT -= dt;
      let n = 0; while (accT > 1 / 60 && n < 3) { step(); accT -= 1 / 60; n++; } if (n === 3) accT = 0;
      sizzleCool -= dt; if (sizzleT > 0 && sizzleCool <= 0) { sizzleCool = 0.3; DC.sfx.sizzle(1); } sizzleT = 0;
      render();
    });
  }
});
