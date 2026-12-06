/* ===== 46 Gulp (inspired by grow-by-eating cell arena games) ===== */
DC.register({
  id: 'gulp', wide: true, cat: 'arcade', isNew: true, name: 'Gulp', emoji: '🟢', color: '#5EE07A', tag: 'Eat smaller blobs, grow huge',
  how: 'Live online: real players share the arena with bots. Your blob follows the mouse or your finger (WASD / arrows work too). Eat dots and anything smaller than you. Run from bigger blobs. Space for a speed dash (costs a bit of size).',
  create(api) {
    const W = 960, H = 540, { cx, cv, pt } = api.canvas(W, H, { bg: '#F4F1FB' }), P = api.P, S = DC.sfx;
    const WORLD = 3000;
    const NAMES = ['Squishy', 'Blorp', 'Gloop', 'Mochi', 'Bean', 'Noodle', 'Pickle', 'Jelly', 'Dumpling', 'Tofu', 'Sprout', 'Wobble', 'Bubbles', 'Nugget', 'Pudding', 'Zippy', 'Marsh', 'Goo', 'Pebble', 'Muffin'];
    const myName = window.DRLB ? DRLB.name : 'You';
    const me = { x: DC.rand(400, WORLD - 400), y: DC.rand(400, WORLD - 400), m: 20, col: window.META ? META.skin().col : '#FF6FA3', name: myName, vx: 0, vy: 0, id: crypto.randomUUID ? crypto.randomUUID() : String(Math.random()), me: true };
    /* ---- online: Supabase Realtime broadcast ---- */
    const remotes = new Map(); let ch = null, sbc = null, online = 'connecting', sendT = 0, killedBy = null;
    (async () => {
      try {
        const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
        sbc = createClient('https://nuddbldodhammkjwtsyo.supabase.co', 'sb_publishable_MZ-br375lNHLO0xjQw1hfg_omU0CZG_', { auth: { persistSession: false } });
        ch = sbc.channel('drircade-gulp-arena', { config: { broadcast: { self: false }, presence: { key: me.id } } });
        ch.on('broadcast', { event: 'st' }, ({ payload: p }) => {
          if (!p || p.id === me.id) return;
          let r = remotes.get(p.id);
          if (!r) { r = { id: p.id, x: p.x, y: p.y, m: p.m, remote: true }; remotes.set(p.id, r); }
          Object.assign(r, { tx: p.x, ty: p.y, tm: p.m, col: p.c, name: String(p.n || 'Player').slice(0, 16), last: performance.now(), gone: false });
        });
        ch.on('broadcast', { event: 'eat' }, ({ payload: p }) => {
          if (!p) return;
          if (p.v === me.id && !dead) { const r = remotes.get(p.by); killedBy = r ? r.name : 'someone'; die(killedBy); }
          else remotes.delete(p.v);
        });
        ch.on('broadcast', { event: 'bye' }, ({ payload: p }) => p && remotes.delete(p.id));
        ch.subscribe(st => { online = st === 'SUBSCRIBED' ? 'on' : st === 'CHANNEL_ERROR' || st === 'TIMED_OUT' ? 'off' : online; });
      } catch { online = 'off'; }
    })();
    const os = api.stop; api.stop = () => { try { ch && ch.send({ type: 'broadcast', event: 'bye', payload: { id: me.id } }); ch && sbc.removeChannel(ch); } catch {} os(); };
    let food = [], bots = [], cam = { x: me.x, y: me.y, z: 1 }, aim = null, keys = {}, dead = false, peak = 20, t = 0, dash = 0, eatenBots = 0;
    const R = m => Math.sqrt(m) * 4.2;
    for (let i = 0; i < 700; i++) food.push({ x: Math.random() * WORLD, y: Math.random() * WORLD, c: DC.pick(DC.PALETTE) });
    function bot() { const m = DC.rand(10, 60) * (Math.random() < .15 ? 4 : 1); let x, y; do { x = Math.random() * WORLD; y = Math.random() * WORLD; } while (Math.hypot(x - me.x, y - me.y) < 500); bots.push({ x, y, m, col: DC.pick(['#5CC8FF', '#B98CFF', '#FFD34D', '#FF8A4C', '#5EE07A', '#4FD1C5', '#FF5D73']), name: DC.pick(NAMES), tx: x, ty: y, think: 0 }); }
    for (let i = 0; i < 24; i++) bot();
    api.on(cv, 'pointermove', e => { aim = pt(e); });
    api.on(cv, 'pointerdown', e => { e.preventDefault(); aim = pt(e); });
    const KM = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
    api.on(window, 'keydown', e => { if (KM[e.code]) { e.preventDefault(); keys[KM[e.code]] = 1; aim = null; } if (e.code === 'Space') { e.preventDefault(); doDash(); } });
    api.on(window, 'keyup', e => { if (KM[e.code]) keys[KM[e.code]] = 0; });
    api.on(cv, 'dblclick', doDash);
    function die(by) {
      if (dead) return; dead = true; S.squish(.5); S.lose(); api.shake(14);
      try { ch && ch.send({ type: 'broadcast', event: 'bye', payload: { id: me.id } }); } catch {}
      api.after(1500, () => api.end(peak >= 25 ? Math.round(peak) : 0, { title: `${by} gulped you`, msg: `Peak size ${Math.round(peak)} · ate ${eatenBots} blobs` }));
    }
    function doDash() { if (dead || dash > 0 || me.m < 30) return; dash = .35; me.m *= .93; S.whoosh(1.3); }
    const speed = m => 230 * Math.pow(m, -.22) * 2.2;
    function eat(a, b) { a.m += b.m * .85; }
    api.loop((dt, now) => {
      t += dt; dash = Math.max(0, dash - dt);
      if (!dead) {
        let dx = 0, dy = 0;
        if (aim) { dx = (aim.x - W / 2) / 120; dy = (aim.y - H / 2) / 120; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } if (l < .08) { dx = dy = 0; } }
        else { dx = (keys.r || 0) - (keys.l || 0); dy = (keys.d || 0) - (keys.u || 0); const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } }
        const sp = speed(me.m) * (dash ? 2.6 : 1);
        me.x = DC.clamp(me.x + dx * sp * dt, 0, WORLD); me.y = DC.clamp(me.y + dy * sp * dt, 0, WORLD);
        me.m = Math.max(20, me.m - me.m * .0025 * dt * (me.m > 200 ? 2 : 1));
        const r = R(me.m);
        for (const f of food) if (!f.e && Math.abs(f.x - me.x) < r && Math.abs(f.y - me.y) < r && Math.hypot(f.x - me.x, f.y - me.y) < r) { f.e = true; me.m += 1; if (Math.random() < .5) S.pop(1.6 + Math.random() * .5); }
      }
      for (const b of bots) {
        b.think -= dt;
        if (b.think <= 0) {
          b.think = DC.rand(.3, .8);
          let threat = null, prey = null, bd = 1e9, pd = 1e9;
          for (const o of [me, ...bots]) { if (o === b || (o === me && dead)) continue; const d = Math.hypot(o.x - b.x, o.y - b.y); if (d > 600) continue; if (o.m > b.m * 1.15 && d < bd) { bd = d; threat = o; } if (o.m * 1.15 < b.m && d < pd) { pd = d; prey = o; } }
          if (threat && bd < 300) { b.tx = b.x - (threat.x - b.x); b.ty = b.y - (threat.y - b.y); }
          else if (prey) { b.tx = prey.x; b.ty = prey.y; }
          else { let best = null, fd = 1e9; for (let i = 0; i < 30; i++) { const f = food[Math.floor(Math.random() * food.length)]; const d = Math.hypot(f.x - b.x, f.y - b.y); if (!f.e && d < fd) { fd = d; best = f; } } if (best) { b.tx = best.x; b.ty = best.y; } }
        }
        const a = Math.atan2(b.ty - b.y, b.tx - b.x), sp = speed(b.m) * .9;
        b.x = DC.clamp(b.x + Math.cos(a) * sp * dt, 0, WORLD); b.y = DC.clamp(b.y + Math.sin(a) * sp * dt, 0, WORLD);
        b.m = Math.max(10, b.m - b.m * .002 * dt);
        const r = R(b.m); for (const f of food) if (!f.e && Math.abs(f.x - b.x) < r && Math.abs(f.y - b.y) < r) { f.e = true; b.m += 1; }
      }
      // remote players: smooth + expire + I can eat them
      const nowp = performance.now();
      for (const [id, r] of remotes) {
        if (nowp - r.last > 3000) { remotes.delete(id); continue; }
        r.x = DC.lerp(r.x, r.tx, Math.min(1, dt * 10)); r.y = DC.lerp(r.y, r.ty, Math.min(1, dt * 10)); r.m = DC.lerp(r.m, r.tm, Math.min(1, dt * 6));
        if (!dead && me.m > r.m * 1.15 && Math.hypot(me.x - r.x, me.y - r.y) < R(me.m) - R(r.m) * .4) {
          eat(me, r); remotes.delete(id); eatenBots++; S.bigpop(.8); S.win(); api.shake(6);
          P.text(W / 2, H / 2 - R(me.m) * cam.z - 20, `Gulped ${r.name}! 🌐`, '#FFD34D', 24);
          try { ch && ch.send({ type: 'broadcast', event: 'eat', payload: { by: me.id, v: id } }); } catch {}
        }
      }
      sendT -= dt;
      if (ch && online === 'on' && !dead && sendT <= 0) { sendT = .1; ch.send({ type: 'broadcast', event: 'st', payload: { id: me.id, n: me.name, c: me.col, x: Math.round(me.x), y: Math.round(me.y), m: Math.round(me.m * 10) / 10 } }); }
      // blob vs blob
      const all = dead ? bots : [me, ...bots];
      for (let i = 0; i < all.length; i++) for (let j = 0; j < all.length; j++) {
        const a = all[i], b = all[j]; if (a === b || a.gone || b.gone) continue;
        if (a.m > b.m * 1.15 && Math.hypot(a.x - b.x, a.y - b.y) < R(a.m) - R(b.m) * .4) {
          eat(a, b); b.gone = true;
          if (a === me) { eatenBots++; S.bigpop(1); S.coin(1.2); api.shake(4); P.text(W / 2, H / 2 - R(me.m) * cam.z - 20, `Gulped ${b.name}!`, '#FF6FA3', 22); }
          if (b === me) die(a.name);
        }
      }
      bots = bots.filter(b => !b.gone); const nb = Math.max(10, 24 - remotes.size * 2); while (bots.length < nb) bot();
      food = food.filter(f => !f.e); while (food.length < 700) food.push({ x: Math.random() * WORLD, y: Math.random() * WORLD, c: DC.pick(DC.PALETTE) });
      if (me.m > peak) { peak = me.m; api.score(Math.round(peak)); }
      // camera
      const tz = DC.clamp(1.25 / Math.pow(me.m / 20, .28), .35, 1.25);
      cam.z = DC.lerp(cam.z, tz, dt * 2); cam.x = DC.lerp(cam.x, me.x, dt * 8); cam.y = DC.lerp(cam.y, me.y, dt * 8);
      P.update(dt);
      // draw
      cx.save(); api.applyShake(cx, dt);
      cx.fillStyle = '#F4F1FB'; cx.fillRect(-10, -10, W + 20, H + 20);
      cx.translate(W / 2, H / 2); cx.scale(cam.z, cam.z); cx.translate(-cam.x, -cam.y);
      const vw = W / 2 / cam.z + 60, vh = H / 2 / cam.z + 60;
      cx.strokeStyle = '#E3DDF2'; cx.lineWidth = 1 / cam.z; const g = 50;
      for (let x = Math.floor((cam.x - vw) / g) * g; x < cam.x + vw; x += g) { cx.beginPath(); cx.moveTo(x, cam.y - vh); cx.lineTo(x, cam.y + vh); cx.stroke(); }
      for (let y = Math.floor((cam.y - vh) / g) * g; y < cam.y + vh; y += g) { cx.beginPath(); cx.moveTo(cam.x - vw, y); cx.lineTo(cam.x + vw, y); cx.stroke(); }
      cx.strokeStyle = '#FF6FA3'; cx.lineWidth = 8; cx.strokeRect(0, 0, WORLD, WORLD);
      for (const f of food) { if (Math.abs(f.x - cam.x) > vw || Math.abs(f.y - cam.y) > vh) continue; cx.fillStyle = f.c; cx.beginPath(); cx.arc(f.x, f.y, 5, 0, 7); cx.fill(); }
      const list = [...(dead ? bots : [me, ...bots]), ...remotes.values()].sort((a, b) => a.m - b.m);
      for (const b of list) {
        const r = R(b.m); if (Math.abs(b.x - cam.x) > vw + r || Math.abs(b.y - cam.y) > vh + r) continue;
        const wob = Math.sin(t * 5 + b.x * .01) * .03;
        cx.save(); cx.translate(b.x, b.y); cx.scale(1 + wob, 1 - wob);
        cx.fillStyle = DC.shade(b.col, -.2); cx.beginPath(); cx.arc(0, 0, r, 0, 7); cx.fill();
        cx.fillStyle = b.col; cx.beginPath(); cx.arc(0, 0, r - Math.max(3, r * .08), 0, 7); cx.fill();
        cx.fillStyle = 'rgba(255,255,255,.4)'; cx.beginPath(); cx.ellipse(-r * .35, -r * .4, r * .25, r * .14, -.6, 0, 7); cx.fill();
        cx.fillStyle = '#2A1630'; const ex = b === me && aim ? DC.clamp((aim.x - W / 2) / 200, -1, 1) * r * .08 : 0; cx.beginPath(); cx.arc(-r * .22 + ex, -r * .05, r * .09, 0, 7); cx.arc(r * .22 + ex, -r * .05, r * .09, 0, 7); cx.fill();
        cx.restore();
        if (b === me && window.META) META.drawHat(cx, b.x, b.y, r);
        cx.fillStyle = '#fff'; cx.strokeStyle = 'rgba(42,22,48,.6)'; cx.lineWidth = 4 / cam.z; cx.font = `700 ${Math.max(12, r * .32)}px Fredoka, system-ui`; cx.textAlign = 'center'; cx.textBaseline = 'middle';
        const lab = b.remote ? '🌐 ' + b.name : b.name;
        cx.strokeText(lab, b.x, b.y + r * .38); cx.fillText(lab, b.x, b.y + r * .38);
      }
      cx.restore();
      P.draw(cx);
      // HUD + mini leaderboard
      cx.fillStyle = '#3B2A70'; cx.font = '700 22px Fredoka, system-ui'; cx.textAlign = 'left'; cx.textBaseline = 'middle'; cx.fillText(`Size ${Math.round(me.m)}`, 16, 28);
      cx.font = '600 14px Fredoka'; cx.fillStyle = online === 'on' ? '#2E9E55' : online === 'off' ? '#C9485B' : '#8C83B8';
      cx.fillText(online === 'on' ? `🌐 Online · ${remotes.size + 1} player${remotes.size ? 's' : ''} in the arena` : online === 'off' ? 'Offline · bots only' : 'Connecting…', 16, H - 20);
      if (dash === 0 && me.m >= 30) { cx.font = '600 14px Fredoka'; cx.fillStyle = '#8C83B8'; cx.fillText('Space / double-tap: dash', 16, 52); }
      const top = [...(dead ? bots : [me, ...bots]), ...remotes.values()].sort((a, b) => b.m - a.m).slice(0, 6);
      cx.fillStyle = 'rgba(59,42,112,.75)'; DC.rr(cx, W - 190, 12, 178, 30 + top.length * 22, 12); cx.fill();
      cx.fillStyle = '#FFD34D'; cx.font = '700 15px Fredoka'; cx.fillText('Biggest blobs', W - 176, 30);
      top.forEach((b, i) => { cx.fillStyle = b === me ? '#FF8FB8' : b.remote ? '#FFD34D' : '#fff'; cx.font = '600 14px Fredoka'; cx.textAlign = 'left'; cx.fillText(`${i + 1}. ${b.remote ? '🌐' : ''}${b === me ? 'You' : b.name}`, W - 176, 54 + i * 22); cx.textAlign = 'right'; cx.fillText(Math.round(b.m), W - 24, 54 + i * 22); });
      // minimap
      cx.fillStyle = 'rgba(59,42,112,.25)'; cx.fillRect(W - 110, H - 110, 96, 96);
      cx.fillStyle = '#FFB020'; for (const r of remotes.values()) { cx.beginPath(); cx.arc(W - 110 + r.x / WORLD * 96, H - 110 + r.y / WORLD * 96, 3, 0, 7); cx.fill(); } if (!dead) { cx.fillStyle = '#FF6FA3'; cx.beginPath(); cx.arc(W - 110 + me.x / WORLD * 96, H - 110 + me.y / WORLD * 96, 4, 0, 7); cx.fill(); }
    });
  }
});
