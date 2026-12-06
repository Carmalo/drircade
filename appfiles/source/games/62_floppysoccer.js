/* ===== 62 Floppy Soccer (inspired by one-button floppy ragdoll soccer games) ===== */
DC.register({
  id: 'floppysoccer', wide: true, cat: 'action', isNew: true, name: 'Floppy Soccer', emoji: '⚽', color: '#5EE07A', tag: 'One-button stickman soccer, online',
  how: 'One button per team: your 2 floppy players jump and kick together. Play online with a room code, vs the bot, or 2 players on one screen. Every goal changes the field: huge ball, ice, low gravity… First to 5 wins.',
  create(api) {
    const W = 960, H = 540, { cx, cv, pt } = api.canvas(W, H, { bg: '#7CC8F0' }), P = api.P, S = DC.sfx;
    const GY = H - 70, GOAL_H = 150, GOAL_W = 50, WIN = 5;
    const MODS = [
      { n: 'Normal', br: 18, g: 1500, fr: .99, bb: .75 }, { n: 'Huge ball', br: 40, g: 1500, fr: .99, bb: .7 }, { n: 'Tiny ball', br: 10, g: 1500, fr: .99, bb: .8 },
      { n: 'Moon gravity', br: 18, g: 620, fr: .995, bb: .8 }, { n: 'Ice field', br: 18, g: 1500, fr: .999, bb: .75, ice: 1 }, { n: 'Beach ball', br: 30, g: 700, fr: .985, bb: .9, beach: 1 },
      { n: 'Bouncy ball', br: 18, g: 1500, fr: .995, bb: 1.05 }, { n: 'Heavy ball', br: 22, g: 2300, fr: .98, bb: .45 },
    ];
    let mode = null, G = null, net = null, btn = [0, 0], t = 0, menu = null, myTeam = 0, sendT = 0, lastState = null, prevState = null, stateT = 0, ended = false;

    /* ---------- game state ---------- */
    function newGame() {
      G = { score: [0, 0], mod: 0, kick: 0, players: [], ball: null, msg: 'KICK OFF', msgT: 1.6, freeze: 1.2, over: false };
      for (let team = 0; team < 2; team++) for (let k = 0; k < 2; k++) G.players.push({ team, k, x: 0, y: 0, vx: 0, vy: 0, a: 0, av: 0, leg: 0, lv: 0, kickT: 0, ground: true, ph: Math.random() * 6 });
      kickoff(0);
    }
    function kickoff(m) {
      G.mod = m; const M = MODS[m];
      G.players.forEach(p => { const f = p.team ? -1 : 1; p.x = W / 2 - f * (p.k ? 330 : 140); p.y = GY - 40; p.vx = p.vy = p.av = p.lv = 0; p.a = 0; p.leg = 0; p.kickT = 0; });
      G.ball = { x: W / 2, y: GY - 220, vx: DC.rand(-40, 40), vy: 0, r: M.br, spin: 0 };
      G.freeze = 1.1;
    }
    function press(team) {
      for (const p of G.players) {
        if (p.team !== team) continue; const f = p.team ? -1 : 1;
        if (p.ground) { p.vy = -MODS[G.mod].g * .43 - 120; p.vx = Math.sin(p.a) * 520 + f * 30; p.av += Math.sign(p.a || f) * DC.rand(1.5, 3); p.ground = false; }
        p.lv += -f * 26;
        p.kickT = .28;
      }
    }
    function seg(ax, ay, bx, by, ball, vx, vy, boost) {
      const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy, tt = DC.clamp(((ball.x - ax) * dx + (ball.y - ay) * dy) / l2, 0, 1), px = ax + dx * tt, py = ay + dy * tt, ex = ball.x - px, ey = ball.y - py, d = Math.hypot(ex, ey), rr = ball.r + 6;
      if (d < rr && d > 0) {
        const nx = ex / d, ny = ey / d; ball.x = px + nx * rr; ball.y = py + ny * rr;
        const rv = (ball.vx - vx) * nx + (ball.vy - vy) * ny;
        if (rv < 0) { ball.vx -= 1.6 * rv * nx; ball.vy -= 1.6 * rv * ny; ball.vx += vx * .5 + boost[0]; ball.vy += vy * .3 + boost[1]; ball.spin += (vx - ball.vx) * .01; return true; }
      }
      return false;
    }
    const body = p => { const hx = p.x, hy = p.y, tx = hx + Math.sin(p.a) * 46, ty = hy - Math.cos(p.a) * 46, f = p.team ? -1 : 1, la = p.a + p.leg * f, fx = hx + Math.sin(la) * 38, fy = hy + Math.cos(la) * 38; return { hx, hy, tx, ty, fx, fy, f }; };
    function step(dt) {
      const M = MODS[G.mod], b = G.ball;
      if (G.freeze > 0) { G.freeze -= dt; }
      G.msgT = Math.max(0, G.msgT - dt);
      for (const p of G.players) {
        const f = p.team ? -1 : 1;
        p.kickT = Math.max(0, p.kickT - dt);
        const lt = p.kickT > 0 ? -1.8 : .25 * Math.sin(t * 5 + p.ph); p.lv += (-(p.leg - lt) * 70 - p.lv * 3.2) * dt; p.leg += p.lv * dt; p.leg = DC.clamp(p.leg, -2.4, 1.4);
        if (G.freeze > 0) continue;
        p.vy += M.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        const sway = p.ground ? Math.sin(t * 2.6 + p.ph) * .85 : 0; p.av += (-(p.a - sway) * (p.ground ? 14 : 4) - p.av * (p.ground ? 1.2 : .6)) * dt; p.a += p.av * dt; p.a = DC.clamp(p.a, -1.3, 1.3);
        const B = body(p);
        if (B.fy > GY) { p.y -= B.fy - GY; if (p.vy > 0) p.vy = 0; p.ground = true; p.vx *= Math.pow(M.ice ? .5 : .02, dt); } else p.ground = false;
        if (p.x < 30) { p.x = 30; p.vx = Math.abs(p.vx) * .5; } if (p.x > W - 30) { p.x = W - 30; p.vx = -Math.abs(p.vx) * .5; }
      }
      // player-player bump
      for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) { const A = G.players[i], C = G.players[j], dx = C.x - A.x; if (Math.abs(dx) < 26 && Math.abs(C.y - A.y) < 60) { const push = (26 - Math.abs(dx)) / 2 * Math.sign(dx || 1); A.x -= push; C.x += push; } }
      if (G.freeze > 0) return;
      // ball
      b.vy += M.g * dt * (M.beach ? .7 : 1); b.vx *= Math.pow(M.fr, dt * 60); b.x += b.vx * dt; b.y += b.vy * dt; b.spin *= .99;
      if (b.y + b.r > GY) { b.y = GY - b.r; b.vy *= -M.bb; b.vx *= M.ice ? .995 : .96; if (Math.abs(b.vy) > 120) S.thud(1.4); }
      if (b.y - b.r < 0) { b.y = b.r; b.vy = Math.abs(b.vy) * .6; }
      // walls above goals + crossbars
      for (const side of [0, 1]) {
        const wx = side ? W - GOAL_W : GOAL_W, top = GY - GOAL_H;
        if (b.y < top - 4) { if (!side && b.x - b.r < 0) { b.x = b.r; b.vx = Math.abs(b.vx) * .7; } if (side && b.x + b.r > W) { b.x = W - b.r; b.vx = -Math.abs(b.vx) * .7; } }
        const cbx = side ? W - GOAL_W : 0, cbw = GOAL_W; // crossbar
        if (b.x > cbx - b.r && b.x < cbx + cbw + b.r && Math.abs(b.y - top) < b.r + 4) { b.vy = b.y < top ? -Math.abs(b.vy) * .7 - 60 : Math.abs(b.vy) * .7; b.y = b.y < top ? top - b.r - 4 : top + b.r + 4; S.tick(1); }
        // goal
        if (b.y > top + 4 && (side ? b.x - b.r > W - GOAL_W + 6 : b.x + b.r < GOAL_W - 6)) return goal(side ? 0 : 1);
        if (b.x < -60 || b.x > W + 60) return goal(b.x < 0 ? 1 : 0);
      }
      for (const p of G.players) {
        const B = body(p), kick = p.kickT > 0;
        let hit = seg(B.hx, B.hy, B.fx, B.fy, b, p.vx, p.vy, kick ? [B.f * 420, -380] : [0, 0]);
        hit = seg(B.hx, B.hy, B.tx, B.ty, b, p.vx, p.vy, [0, 0]) || hit;
        const hdx = b.x - B.tx, hdy = b.y - (B.ty - 12), hd = Math.hypot(hdx, hdy);
        if (hd < b.r + 13 && hd > 0) { const nx = hdx / hd, ny = hdy / hd; b.x = B.tx + nx * (b.r + 13); b.y = B.ty - 12 + ny * (b.r + 13); const rv = (b.vx - p.vx) * nx + (b.vy - p.vy) * ny; if (rv < 0) { b.vx -= 1.7 * rv * nx; b.vy -= 1.7 * rv * ny - (p.vy < 0 ? p.vy * .4 : 0); hit = true; } }
        if (hit && (Math.abs(b.vx) + Math.abs(b.vy) > 300)) { S.click(.8 + Math.random() * .3); }
      }
      const sp = Math.hypot(b.vx, b.vy), mx = 1500; if (sp > mx) { b.vx *= mx / sp; b.vy *= mx / sp; }
    }
    function goal(team) {
      G.score[team]++; S.win(); api.shake(10); P.burst(team ? GOAL_W / 2 : W - GOAL_W / 2, GY - 60, team ? ['#FF5D73', '#fff'] : ['#5CC8FF', '#fff'], 50, 380);
      if (G.score[team] >= WIN) { G.over = true; G.msg = team === myTeam || mode === 'local' ? (mode === 'local' ? `${team ? 'PINK' : 'BLUE'} WINS!` : 'YOU WIN! 🏆') : 'YOU LOSE'; G.msgT = 3; finish(); return; }
      let m; do { m = DC.randi(0, MODS.length - 1); } while (m === G.mod); kickoff(m); G.msg = `GOAL! · ${MODS[m].n}`; G.msgT = 1.8;
    }
    function finish() {
      if (ended) return; ended = true;
      const me = myTeam, my = G.score[me], th = G.score[1 - me], won = my >= WIN;
      const sc = mode === 'local' ? 0 : Math.max(0, my * 100 - th * 30 + (won ? (mode === 'online' ? 800 : 400) : 0));
      if (net && net.host) sendState(true);
      api.after(2200, () => api.end(sc, { title: mode === 'local' ? G.msg : won ? 'You win! 🏆' : 'You lose', msg: `${G.score[0]} – ${G.score[1]}${mode === 'online' ? ' · online match' : mode === 'bot' ? ' · vs bot' : ''}` }));
    }
    /* ---------- bot ---------- */
    let botT = 0;
    function bot(dt) {
      botT -= dt; if (botT > 0 || G.freeze > 0) return; const b = G.ball;
      for (const p of G.players) if (p.team === 1 && p.ground) { const dx = b.x - p.x; if (dx < 40 && dx > -140 && Math.abs(b.y - (p.y - 20)) < 120) { press(1); botT = DC.rand(.35, .7); return; } }
      if (Math.random() < dt * .9) { press(1); botT = DC.rand(.4, .9); }
    }
    /* ---------- online (Supabase Realtime broadcast) ---------- */
    async function connect(code, host) {
      const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
      const sb = createClient('https://nuddbldodhammkjwtsyo.supabase.co', 'sb_publishable_MZ-br375lNHLO0xjQw1hfg_omU0CZG_', { auth: { persistSession: false } });
      const id = Math.random().toString(36).slice(2);
      const ch = sb.channel('drircade-fsoccer-' + code, { config: { broadcast: { self: false }, presence: { key: id } } });
      net = { sb, ch, host, code, peers: 0, ready: false, name: window.DRLB ? DRLB.name : 'Player', peerName: '…' };
      ch.on('presence', { event: 'sync' }, () => { const st = ch.presenceState(); net.peers = Object.keys(st).length; const other = Object.entries(st).find(([k]) => k !== id); net.peerName = other ? (other[1][0]?.name || 'Player') : '…'; });
      ch.on('broadcast', { event: 'in' }, ({ payload }) => { if (net.host && payload && payload.p) press(1); });
      ch.on('broadcast', { event: 'st' }, ({ payload }) => { if (!net.host && payload) { prevState = lastState; lastState = payload; stateT = 0; } });
      ch.on('broadcast', { event: 'start' }, () => { if (!net.host) { startOnline(); } });
      await new Promise((res, rej) => ch.subscribe(async s => { if (s === 'SUBSCRIBED') { await ch.track({ name: net.name, host }); res(); } else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') rej(new Error(s)); }));
    }
    function sendState(force) {
      if (!net || !net.host) return;
      net.ch.send({ type: 'broadcast', event: 'st', payload: { p: G.players.map(p => [Math.round(p.x), Math.round(p.y), +p.a.toFixed(2), +p.leg.toFixed(2)]), b: [Math.round(G.ball.x), Math.round(G.ball.y), G.ball.r, +G.ball.spin.toFixed(2)], s: G.score, m: G.mod, msg: G.msg, mt: +G.msgT.toFixed(2), o: G.over ? 1 : 0, f: G.freeze > 0 ? 1 : 0 } });
    }
    function startOnline() { closeMenu(); mode = 'online'; myTeam = net.host ? 0 : 1; newGame(); S.level(); }

    /* ---------- menu (DOM) ---------- */
    function closeMenu() { if (menu) { menu.remove(); menu = null; } }
    function showMenu() {
      closeMenu(); menu = document.createElement('div');
      menu.style.cssText = 'position:absolute;inset:0;display:grid;place-items:center;z-index:3;padding:12px';
      menu.innerHTML = `<style>.fsm{background:rgba(20,14,40,.92);border-radius:24px;padding:20px;width:min(420px,96%);text-align:center;box-shadow:0 8px 0 #0D0820}.fsm h2{margin:0 0 4px;color:#FFD34D;font-size:32px}.fsm p{color:var(--muted);margin:0 0 14px;font-size:14px}.fsm .b{display:block;width:100%;margin:8px 0;border:0;border-radius:14px;padding:12px;font-size:17px;font-weight:700;color:#fff;background:#4A3F86;box-shadow:0 4px 0 #251C52}.fsm .b.pk{background:#FF6FA3;box-shadow:0 4px 0 #A93A6A}.fsm .row{display:flex;gap:6px}.fsm input{flex:1;min-width:0;font:inherit;font-size:20px;letter-spacing:.2em;text-transform:uppercase;text-align:center;border:2px solid #4A3F86;background:#140E28;color:#fff;border-radius:12px;padding:8px}.fsm .code{font-size:44px;letter-spacing:.2em;color:#FFD34D;font-weight:700;margin:6px 0}.fsm .err{color:#FF8A8A;min-height:18px;font-size:13px;margin:6px 0 0}</style>
        <div class="fsm"><h2>⚽ Floppy Soccer</h2><p>One button: your two players jump & kick. First to ${WIN}.</p>
        <button class="b pk" data-m="host">🌐 Create online room</button>
        <div class="row"><input maxlength="4" placeholder="CODE" aria-label="Room code"><button class="b" data-m="join" style="width:auto;margin:0;padding:0 18px">Join</button></div>
        <button class="b" data-m="bot">🤖 Play vs bot</button><button class="b" data-m="local">👥 2 players, 1 screen</button><div class="err"></div></div>`;
      api.stage.appendChild(menu);
      const err = menu.querySelector('.err');
      menu.addEventListener('pointerdown', e => e.stopPropagation());
      menu.onclick = async e => {
        const b = e.target.closest('[data-m]'); if (!b) return; S.ui(); const m = b.dataset.m;
        if (m === 'bot' || m === 'local') { closeMenu(); mode = m; myTeam = 0; newGame(); return; }
        if (m === 'host') {
          const code = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');
          b.disabled = true; b.textContent = 'Opening room…';
          try { await connect(code, true); } catch { err.textContent = 'Could not connect. Check your internet and try again.'; b.disabled = false; b.textContent = '🌐 Create online room'; return; }
          menu.querySelector('.fsm').innerHTML = `<h2>Room open</h2><p>Tell your mate to open Floppy Soccer, tap Join and type:</p><div class="code">${code}</div><p class="wt">Waiting for a player…</p><button class="b" data-m="cancel">Cancel</button>`;
          const iv = setInterval(() => { if (!net || !menu) return clearInterval(iv); if (net.peers >= 2) { clearInterval(iv); S.coin(1.2); net.ch.send({ type: 'broadcast', event: 'start', payload: {} }); startOnline(); } }, 300);
        }
        if (m === 'join') {
          const code = menu.querySelector('input').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length !== 4) { err.textContent = 'Room codes are 4 letters/numbers'; return; }
          b.disabled = true; b.textContent = '…';
          try { await connect(code, false); } catch { err.textContent = 'Could not connect. Try again.'; b.disabled = false; b.textContent = 'Join'; return; }
          setTimeout(() => { if (mode !== 'online' && menu) { err.textContent = net.peers < 2 ? 'No room with that code (or the host left).' : 'Waiting for the host to start…'; } }, 3500);
        }
        if (m === 'cancel') { try { net && net.sb.removeChannel(net.ch); } catch {} net = null; showMenu(); }
      };
      menu.querySelector('input').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') menu.querySelector('[data-m=join]').click(); });
    }
    showMenu();
    const os = api.stop; api.stop = () => { try { net && net.sb.removeChannel(net.ch); } catch {} os(); };

    /* ---------- input ---------- */
    function myPress(team) {
      if (!mode || (G && G.over)) return;
      if (mode === 'online') { if (net.host) press(0); else net.ch.send({ type: 'broadcast', event: 'in', payload: { p: 1 } }); S.boing(1.8); return; }
      press(team); S.boing(team ? 1.5 : 1.9);
    }
    api.on(window, 'keydown', e => {
      if (e.repeat) return;
      if (mode === 'local') { if (e.code === 'KeyW' || e.code === 'KeyA' || e.code === 'ShiftLeft') { e.preventDefault(); myPress(0); } if (e.code === 'ArrowUp' || e.code === 'Enter' || e.code === 'ArrowLeft') { e.preventDefault(); myPress(1); } }
      else if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) { e.preventDefault(); myPress(0); }
    });
    api.on(cv, 'pointerdown', e => { e.preventDefault(); if (!mode) return; const p = pt(e); myPress(mode === 'local' ? (p.x > W / 2 ? 1 : 0) : 0); });

    /* ---------- loop ---------- */
    api.loop((dt, now) => {
      t += dt;
      if (G && mode !== 'online') { if (!G.over) { step(dt); if (mode === 'bot') bot(dt); } else G.msgT = Math.max(0, G.msgT - dt); }
      if (G && mode === 'online') {
        if (net.host) { if (!G.over) step(dt); sendT -= dt; if (sendT <= 0) { sendT = 1 / 20; sendState(); } if (net.peers < 2 && !G.over) { G.over = true; G.msg = 'Opponent left'; G.msgT = 3; G.score[0] = Math.max(G.score[0], WIN); finish(); } }
        else if (lastState) {
          stateT += dt; const s = lastState, ps = prevState || s, k = Math.min(1, stateT * 20);
          G.players.forEach((p, i) => { p.x = DC.lerp(ps.p[i][0], s.p[i][0], k); p.y = DC.lerp(ps.p[i][1], s.p[i][1], k); p.a = s.p[i][2]; p.leg = s.p[i][3]; });
          G.ball.x = DC.lerp(ps.b[0], s.b[0], k); G.ball.y = DC.lerp(ps.b[1], s.b[1], k); G.ball.r = s.b[2]; G.ball.spin = s.b[3];
          if (s.s[0] !== G.score[0] || s.s[1] !== G.score[1]) { const team = s.s[0] !== G.score[0] ? 0 : 1; S.win(); api.shake(10); P.burst(team ? GOAL_W / 2 : W - GOAL_W / 2, GY - 60, team ? ['#FF5D73', '#fff'] : ['#5CC8FF', '#fff'], 50, 380); }
          G.score = s.s.slice(); G.mod = s.m; G.msg = s.msg; G.msgT = s.mt;
          if (s.o && !G.over) { G.over = true; finish(); }
          if (stateT > 4 && !G.over) { G.over = true; G.msg = 'Host left'; G.msgT = 3; finish(); }
        }
      }
      P.update(dt);
      // ---- draw ----
      cx.save(); api.applyShake(cx, dt);
      const M = G ? MODS[G.mod] : MODS[0];
      const sky = cx.createLinearGradient(0, 0, 0, GY); sky.addColorStop(0, M.ice ? '#BFE6FF' : M.g < 1000 ? '#2A1F55' : '#6CC0F0'); sky.addColorStop(1, M.ice ? '#E8F6FF' : M.g < 1000 ? '#5B48A8' : '#C8ECFF'); cx.fillStyle = sky; cx.fillRect(-10, -10, W + 20, H + 20);
      if (M.g < 1000 && !M.beach) { cx.fillStyle = '#fff'; for (let i = 0; i < 40; i++) cx.fillRect((i * 97) % W, (i * 53) % (GY - 60), 2, 2); cx.fillStyle = '#E8E4D8'; cx.beginPath(); cx.arc(W - 120, 90, 40, 0, 7); cx.fill(); }
      // crowd
      for (let i = 0; i < 48; i++) { const x = i * 20 + 10, y = GY - 190 + Math.sin(t * 6 + i) * (G && G.msgT > 0 && /GOAL/.test(G.msg) ? 6 : 1); cx.fillStyle = DC.PALETTE[i % 6]; cx.globalAlpha = .35; cx.beginPath(); cx.arc(x, y, 7, 0, 7); cx.fill(); cx.fillRect(x - 6, y + 6, 12, 14); } cx.globalAlpha = 1;
      cx.fillStyle = M.ice ? '#DFF3FF' : M.beach ? '#F2D88A' : '#4FAE5C'; cx.fillRect(-10, GY, W + 20, H - GY + 10);
      if (!M.ice && !M.beach) for (let i = 0; i < 12; i++) { cx.fillStyle = i % 2 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.04)'; cx.fillRect(i * 80, GY, 80, H - GY); }
      cx.strokeStyle = 'rgba(255,255,255,.7)'; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(W / 2, GY); cx.lineTo(W / 2, H); cx.stroke();
      // goals
      for (const side of [0, 1]) { const x = side ? W - GOAL_W : 0, top = GY - GOAL_H; cx.fillStyle = 'rgba(255,255,255,.25)'; cx.fillRect(x, top, GOAL_W, GOAL_H); cx.strokeStyle = 'rgba(255,255,255,.5)'; cx.lineWidth = 1; for (let k = 0; k < GOAL_H; k += 12) { cx.beginPath(); cx.moveTo(x, top + k); cx.lineTo(x + GOAL_W, top + k); cx.stroke(); } for (let k = 0; k < GOAL_W; k += 12) { cx.beginPath(); cx.moveTo(x + k, top); cx.lineTo(x + k, GY); cx.stroke(); } cx.fillStyle = '#fff'; cx.fillRect(x, top - 6, GOAL_W, 8); cx.fillRect(side ? x : x + GOAL_W - 6, top - 6, 6, GOAL_H + 6); }
      if (G) {
        for (const p of G.players) {
          const B = body(p), col = p.team ? '#FF5D73' : '#5CC8FF', mine = mode === 'online' ? p.team === myTeam : (mode !== 'local' && p.team === 0);
          cx.strokeStyle = '#1A1030'; cx.lineCap = 'round'; cx.lineWidth = 9; cx.beginPath(); cx.moveTo(B.hx, B.hy); cx.lineTo(B.fx, B.fy); cx.stroke();
          cx.strokeStyle = '#fff'; cx.lineWidth = 9; cx.beginPath(); cx.moveTo(B.hx + (B.fx - B.hx) * .75, B.hy + (B.fy - B.hy) * .75); cx.lineTo(B.fx, B.fy); cx.stroke();
          cx.strokeStyle = col; cx.lineWidth = 14; cx.beginPath(); cx.moveTo(B.hx, B.hy); cx.lineTo(B.tx, B.ty); cx.stroke();
          cx.strokeStyle = '#1A1030'; cx.lineWidth = 6; const ax = (B.hx + B.tx) / 2 + Math.sin(p.a) * 10, ay = (B.hy + B.ty) / 2 - Math.cos(p.a) * 10; cx.beginPath(); cx.moveTo(ax, ay); cx.lineTo(ax - B.f * 16 + Math.sin(t * 8 + p.k) * 4, ay + 18); cx.stroke();
          const hx = B.tx + Math.sin(p.a) * 12, hy = B.ty - Math.cos(p.a) * 12; cx.fillStyle = '#FFE0C8'; cx.beginPath(); cx.arc(hx, hy, 13, 0, 7); cx.fill(); cx.fillStyle = col; cx.beginPath(); cx.arc(hx, hy - 2, 13, Math.PI + p.a, p.a); cx.fill();
          cx.fillStyle = '#1A1030'; cx.beginPath(); cx.arc(hx + B.f * 5, hy + 1, 2.2, 0, 7); cx.fill();
          if (mine && window.META) META.drawHat(cx, hx, hy + 4, 13);
          cx.fillStyle = '#fff'; cx.font = '700 11px Fredoka'; cx.textAlign = 'center'; cx.fillText(p.k ? '2' : '1', (B.hx + B.tx) / 2, (B.hy + B.ty) / 2 + 4);
        }
        const b = G.ball; cx.save(); cx.translate(b.x, b.y); cx.rotate(t * b.spin * 3 + b.x * .03); cx.fillStyle = 'rgba(0,0,0,.15)';
        cx.restore(); cx.fillStyle = 'rgba(0,0,0,.18)'; cx.beginPath(); cx.ellipse(b.x, GY + 4, b.r * (1 - Math.min(.7, (GY - b.y) / 600)), 5, 0, 0, 7); cx.fill();
        cx.save(); cx.translate(b.x, b.y); cx.rotate(b.x * .04);
        if (M.beach) { for (let i = 0; i < 6; i++) { cx.fillStyle = ['#FF5D73', '#fff', '#FFD34D', '#fff', '#5CC8FF', '#fff'][i]; cx.beginPath(); cx.moveTo(0, 0); cx.arc(0, 0, b.r, i * Math.PI / 3, (i + 1) * Math.PI / 3); cx.fill(); } }
        else { cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(0, 0, b.r, 0, 7); cx.fill(); cx.fillStyle = '#1A1030'; for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; cx.beginPath(); cx.arc(Math.cos(a) * b.r * .62, Math.sin(a) * b.r * .62, b.r * .2, 0, 7); cx.fill(); } cx.beginPath(); cx.arc(0, 0, b.r * .26, 0, 7); cx.fill(); }
        cx.strokeStyle = 'rgba(0,0,0,.3)'; cx.lineWidth = 2; cx.beginPath(); cx.arc(0, 0, b.r, 0, 7); cx.stroke(); cx.restore();
      }
      P.draw(cx);
      // scoreboard
      cx.fillStyle = 'rgba(26,16,48,.85)'; DC.rr(cx, W / 2 - 120, 10, 240, 50, 14); cx.fill();
      cx.font = '700 34px Fredoka, system-ui'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.fillStyle = '#5CC8FF'; cx.fillText(G ? G.score[0] : 0, W / 2 - 60, 36); cx.fillStyle = '#fff'; cx.fillText('–', W / 2, 36); cx.fillStyle = '#FF5D73'; cx.fillText(G ? G.score[1] : 0, W / 2 + 60, 36);
      cx.font = '600 13px Fredoka'; cx.fillStyle = '#fff'; cx.fillText(G ? MODS[G.mod].n : '', W / 2, 74);
      if (mode) {
        cx.font = '700 14px Fredoka'; cx.textAlign = 'left'; cx.fillStyle = '#1A1030';
        const L = mode === 'online' ? (myTeam === 0 ? `YOU (${net.name})` : net.peerName) : mode === 'local' ? 'BLUE · W / tap left' : 'YOU · Space / tap';
        const R = mode === 'online' ? (myTeam === 1 ? `YOU (${net.name})` : net.peerName) : mode === 'local' ? 'PINK · ↑ / tap right' : 'BOT';
        cx.fillText(L, 14, 24); cx.textAlign = 'right'; cx.fillText(R, W - 14, 24);
        if (mode === 'online') { cx.textAlign = 'center'; cx.fillStyle = 'rgba(26,16,48,.7)'; cx.fillText(`🌐 Room ${net.code}`, W / 2, H - 14); }
      }
      if (G && G.msgT > 0) { cx.textAlign = 'center'; cx.font = '700 52px Fredoka, system-ui'; cx.lineWidth = 9; cx.strokeStyle = 'rgba(0,0,0,.45)'; cx.globalAlpha = Math.min(1, G.msgT * 2); cx.strokeText(G.msg, W / 2, H / 2 - 40); cx.fillStyle = '#FFD34D'; cx.fillText(G.msg, W / 2, H / 2 - 40); cx.globalAlpha = 1; }
      cx.restore();
    });
  }
});
