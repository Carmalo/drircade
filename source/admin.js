/* ================= drircade admin mode =================
   Unlock: type the admin passcode into the search bar. Only a PBKDF2 hash of it lives here.
   Everything admin changes is local to this device (looks, profile, secret game). Leaderboards are never touched. */
(() => {
  const $ = s => document.querySelector(s);
  const S = DC.store, P = META.P;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const HASH = '6d7eb76d2d8791828293420f6e0e9d427acc2e01e2f3b2dbfb8dadb977c13b34', SALT = 'drircade-hq-v1', ITER = 150000;

  async function check(code) {
    try {
      const enc = new TextEncoder(), key = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']);
      const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(SALT), iterations: ITER }, key, 256);
      return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('') === HASH;
    } catch { return false; }
  }

  const O = Object.assign({ bg: true, fps: false, trail: true, banner: '' }, S.get('adm_opts', {}));
  const saveO = () => S.set('adm_opts', O);
  let on = !!S.get('adm_on', false);
  // admin only works for the owner's player (drigo). Anyone else who got the passcode is switched off.
  const OWNER = '40b00b6f-ae6e-4896-848f-d787de4e2375';
  const isOwner = () => { try { return JSON.parse(localStorage.getItem('drlb_player')) === OWNER; } catch { return false; } };
  if (on && !isOwner()) { on = false; S.set('adm_on', false); }

  /* ---------- admin-only profile goodies ---------- */
  const ADM_AV = ['🛡️', '👑', '🦾', '🧠', '💠', '🗝️', '🪐', '⚙️'];
  const ADM_SKINS = [
    { id: 'adm-hq', n: 'Admin', col: '#FFD34D', hat: '🛡️', lvl: 1, adm: 1 },
    { id: 'adm-void', n: 'Root', col: '#1A1030', hat: '🗝️', lvl: 1, adm: 1 },
  ];
  const ADM_BGS = [
    { id: 'adm-hq', n: 'Admin HQ', css: 'linear-gradient(rgba(255,211,77,.16) 1px,transparent 1px) 0 0/22px 22px,linear-gradient(90deg,rgba(255,211,77,.16) 1px,transparent 1px) 0 0/22px 22px,radial-gradient(ellipse at 50% 0%,#5A3E00,#0B0716 70%)', lvl: 1, adm: 1 },
    { id: 'adm-gold', n: 'Founder Gold', css: 'linear-gradient(120deg,#0B0716 0%,#3A2800 35%,#FFD34D 50%,#3A2800 65%,#0B0716 100%)', lvl: 1, adm: 1 },
    { id: 'adm-matrix', n: 'Root Access', css: 'repeating-linear-gradient(0deg,rgba(94,224,122,.14) 0 2px,transparent 2px 6px),linear-gradient(180deg,#02140A,#0B0716)', lvl: 1, adm: 1 },
  ];
  function syncLists() {
    const strip = arr => { for (let i = arr.length - 1; i >= 0; i--) if (arr[i].adm) arr.splice(i, 1); };
    strip(META.SKINS); strip(META.BGS); strip(DC.games);
    if (on) { META.SKINS.push(...ADM_SKINS); META.BGS.push(...ADM_BGS); DC.games.push(GAME); }
  }

  /* ---------- secret admin game: Ban Hammer ---------- */
  const GAME = {
    id: 'banhammer', adm: 1, noLb: true, wide: true, cat: 'action', name: 'Ban Hammer', emoji: '🔨', color: '#FFD34D', tag: 'Admin only. Ban the cheaters',
    how: 'Cheaters pop out of the servers: bonk them before they log off. Do NOT bonk real players (3 strikes). Gold Mega Hackers take 3 hits and add time. Keys 1-9 work too.',
    create(api) {
      const W = 960, H = 600, { cx, cv, pt } = api.canvas(W, H, { bg: '#0B0716' }), PT = api.P, SF = DC.sfx;
      const COLS = 3, ROWS = 3, HW = 160, HH = 118;
      const holes = []; for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) holes.push({ x: 210 + c * 270, y: 190 + r * 150, e: null });
      const TAGS = ['AIMBOT', 'WALLHACK', 'SPEED.EXE', 'XRAY', 'NOCLIP', 'BOT', 'DUPE', 'FLY'];
      let score = 0, lives = 3, combo = 0, time = 60, t = 0, spawnT = 1.2, ready = 1.2, over = false, flash = 0, bossOn = false;
      const ham = { x: W / 2, y: H / 2, swing: 0, seen: false };
      api.score(0);

      function spawn() {
        const free = holes.filter(h => !h.e); if (!free.length) return;
        const h = DC.pick(free), k = Math.min(1, t / 60), r = Math.random();
        const type = !bossOn && t > 8 && r < .07 ? 'boss' : r < .25 ? 'player' : 'cheat';
        if (type === 'boss') bossOn = true;
        h.e = { type, age: 0, stay: (type === 'boss' ? 2.4 : 1.15 - k * .55) * DC.rand(.85, 1.15), hp: type === 'boss' ? 3 : 1, hitT: 0, dead: 0, tag: DC.pick(TAGS), wob: 0 };
      }
      const rise = e => { const a = e.age, up = .14, st = e.stay; return e.dead ? Math.max(0, 1 - e.dead * 4) : a < up ? a / up : a < up + st ? 1 : Math.max(0, 1 - (a - up - st) / up); };

      function bonk(h) {
        ham.swing = 1;
        const e = h && h.e;
        if (!e || e.dead || rise(e) < .45) { SF.thud(1.4); PT.burst(h ? h.x : ham.x, h ? h.y + 30 : ham.y, '#5B4B8A', 6, 120); return; }
        api.shake(e.type === 'boss' ? 10 : 6);
        if (e.type === 'player') {
          lives--; combo = 0; flash = .35; e.dead = .001; SF.buzz(); SF.squish(.7);
          PT.text(h.x, h.y - 40, 'THAT’S A PLAYER!', '#FF5D73', 26); PT.burst(h.x, h.y, '#FFD34D', 16, 260);
          if (lives <= 0) finish('Banned the wrong people');
          return;
        }
        e.hp--; e.hitT = .18; e.wob = 1;
        if (e.hp > 0) { SF.click(.8); SF.squish(1.3); PT.burst(h.x, h.y, '#FFD34D', 10, 200); PT.text(h.x, h.y - 50, e.hp + ' MORE', '#FFD34D', 22); return; }
        combo++; const mult = 1 + Math.floor(combo / 5), pts = (e.type === 'boss' ? 50 : 10) * mult;
        score += pts; api.score(score); e.dead = .001;
        SF.squish(e.type === 'boss' ? .6 : 1.1); SF.pop(1.2 + Math.min(.6, combo * .03));
        PT.burst(h.x, h.y, e.type === 'boss' ? '#FFD34D' : '#B98CFF', e.type === 'boss' ? 40 : 18, 320); PT.ring(h.x, h.y, '#fff', 8, 160);
        PT.text(h.x, h.y - 50, `BANNED +${pts}`, '#fff', e.type === 'boss' ? 30 : 22);
        if (e.type === 'boss') { bossOn = false; time += 3; SF.win(); PT.text(h.x, h.y - 85, '+3s', '#5EE07A', 24); }
        if (combo % 5 === 0) SF.coin(1 + mult * .1);
      }
      function finish(msg) { if (over) return; over = true; api.after(700, () => api.end(score, { title: msg || 'Server clean', msg: `Combo record this run: x${1 + Math.floor(bestCombo / 5)}` })); }
      let bestCombo = 0;

      const holeAt = p => holes.find(h => Math.abs(p.x - h.x) < HW / 2 + 10 && Math.abs(p.y - h.y) < HH / 2 + 30);
      api.on(cv, 'pointermove', e => { const p = pt(e); ham.x = p.x; ham.y = p.y; ham.seen = true; });
      api.on(cv, 'pointerdown', e => { e.preventDefault(); const p = pt(e); ham.x = p.x; ham.y = p.y; ham.seen = true; if (ready > 0 || over) return; bonk(holeAt(p)); });
      api.on(window, 'keydown', e => {
        const n = '789456123'.indexOf(e.key); if (n < 0 || ready > 0 || over) return;
        const h = holes[n]; ham.x = h.x + 40; ham.y = h.y; ham.seen = true; bonk(h);
      });
      cv.style.cursor = 'none';

      /* drawing */
      function blob(x, y, e, k) {
        const boss = e.type === 'boss', pl = e.type === 'player', R = boss ? 50 : 40, sq = e.dead ? 1 - Math.min(.6, e.dead * 3) : 1;
        const wob = Math.sin(e.age * 30) * e.wob * .15;
        cx.save(); cx.translate(x, y); cx.scale(1 + wob + (1 - sq) * .6, sq - wob);
        if (boss && !e.dead) for (const [dx, col] of [[-4, 'rgba(255,93,115,.6)'], [4, 'rgba(92,200,255,.6)']]) { cx.fillStyle = col; cx.beginPath(); cx.arc(dx + DC.rand(-2, 2), 0, R, 0, 7); cx.fill(); }
        const col = e.hitT > 0 ? '#fff' : boss ? '#FFC81F' : pl ? '#5EE07A' : '#B98CFF';
        cx.fillStyle = DC.shade(col, -.25); cx.beginPath(); cx.arc(0, 4, R, 0, 7); cx.fill();
        cx.fillStyle = col; cx.beginPath(); cx.arc(0, 0, R, 0, 7); cx.fill();
        cx.fillStyle = 'rgba(255,255,255,.4)'; cx.beginPath(); cx.ellipse(-R * .38, -R * .45, R * .28, R * .16, -.5, 0, 7); cx.fill();
        if (pl) { // happy player
          cx.fillStyle = '#1A1030'; for (const s of [-1, 1]) { cx.beginPath(); cx.arc(s * R * .32, -R * .08, R * .11, 0, 7); cx.fill(); }
          cx.strokeStyle = '#1A1030'; cx.lineWidth = 4; cx.beginPath(); cx.arc(0, R * .12, R * .25, .2, Math.PI - .2); cx.stroke();
          cx.fillStyle = 'rgba(255,111,163,.6)'; for (const s of [-1, 1]) { cx.beginPath(); cx.ellipse(s * R * .55, R * .15, R * .13, R * .08, 0, 0, 7); cx.fill(); }
        } else { // cheater: shades + smirk
          cx.fillStyle = '#1A1030'; DC.rr(cx, -R * .7, -R * .3, R * 1.4, R * .34, R * .12); cx.fill();
          cx.fillStyle = 'rgba(255,255,255,.35)'; cx.fillRect(-R * .55, -R * .24, R * .25, R * .06);
          cx.strokeStyle = '#1A1030'; cx.lineWidth = 4; cx.beginPath(); cx.moveTo(-R * .2, R * .35); cx.quadraticCurveTo(R * .15, R * .45, R * .35, R * .25); cx.stroke();
          if (boss) { cx.font = `${R * .9}px system-ui`; cx.textAlign = 'center'; cx.textBaseline = 'bottom'; cx.fillText('👑', 0, -R * .6); }
        }
        cx.restore();
        if (!e.dead && k > .6) { // name tag
          const txt = pl ? 'PLAYER' : boss ? `MEGA HACKER ${'♦'.repeat(e.hp)}` : e.tag;
          cx.font = '700 15px Fredoka, system-ui'; const tw = cx.measureText(txt).width + 16;
          cx.fillStyle = pl ? '#2B8A4A' : boss ? '#8A6A00' : '#6B2B7A'; DC.rr(cx, x - tw / 2, y - R - 34, tw, 22, 11); cx.fill();
          cx.fillStyle = '#fff'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(txt, x, y - R - 23);
        }
      }
      function draw() {
        cx.save(); api.applyShake(cx, 1 / 60);
        const g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#120A26'); g.addColorStop(1, '#05030C'); cx.fillStyle = g; cx.fillRect(-20, -20, W + 40, H + 40);
        cx.strokeStyle = 'rgba(255,211,77,.06)'; cx.lineWidth = 1; for (let x = 0; x < W; x += 40) { cx.beginPath(); cx.moveTo(x, 0); cx.lineTo(x, H); cx.stroke(); }
        holes.forEach((h, i) => {
          // rack
          cx.fillStyle = '#1F1640'; DC.rr(cx, h.x - HW / 2 - 18, h.y - HH / 2 - 26, HW + 36, HH + 62, 14); cx.fill();
          cx.fillStyle = '#2C2160'; DC.rr(cx, h.x - HW / 2 - 18, h.y - HH / 2 - 26, HW + 36, 8, 4); cx.fill();
          for (let l = 0; l < 6; l++) { const blink = Math.sin(t * 6 + i * 3 + l * 1.7) > .2; cx.fillStyle = blink ? (l % 3 ? '#5EE07A' : '#FFD34D') : '#2C2160'; cx.fillRect(h.x - HW / 2 - 8 + l * 12, h.y + HH / 2 + 18, 6, 4); }
          cx.fillStyle = 'rgba(255,255,255,.25)'; cx.font = '600 13px Fredoka, system-ui'; cx.textAlign = 'right'; cx.fillText('SRV-0' + (i + 1), h.x + HW / 2 + 8, h.y + HH / 2 + 24);
          // opening
          cx.fillStyle = '#05030C'; DC.rr(cx, h.x - HW / 2, h.y - HH / 2, HW, HH, 10); cx.fill();
          if (h.e) {
            const k = rise(h.e);
            cx.save(); cx.beginPath(); cx.rect(h.x - HW / 2, h.y - HH / 2 - 60, HW, HH + 60); cx.clip();
            blob(h.x, h.y + HH / 2 + 50 - k * 110, h.e, k);
            cx.restore();
          }
          cx.strokeStyle = '#33276A'; cx.lineWidth = 4; DC.rr(cx, h.x - HW / 2, h.y - HH / 2, HW, HH, 10); cx.stroke();
          cx.fillStyle = 'rgba(169,156,214,.35)'; cx.font = '700 12px Fredoka, system-ui'; cx.textAlign = 'left'; cx.fillText('789456123'[i], h.x - HW / 2 - 10, h.y - HH / 2 - 12);
        });
        PT.draw(cx);
        cx.restore();
        // HUD
        cx.fillStyle = 'rgba(11,7,22,.85)'; DC.rr(cx, 16, 14, W - 32, 44, 14); cx.fill();
        cx.font = '22px system-ui'; cx.textAlign = 'left'; cx.textBaseline = 'middle'; cx.fillText('❤️'.repeat(Math.max(0, lives)) + '🖤'.repeat(3 - Math.max(0, lives)), 30, 36);
        cx.fillStyle = '#2C2160'; DC.rr(cx, 170, 28, 520, 16, 8); cx.fill();
        cx.fillStyle = time < 10 ? '#FF5D73' : '#FFD34D'; DC.rr(cx, 170, 28, 520 * DC.clamp(time / 60, 0, 1), 16, 8); cx.fill();
        cx.fillStyle = '#F4EEFF'; cx.font = '700 18px Fredoka, system-ui'; cx.fillText(Math.ceil(Math.max(0, time)) + 's', 702, 37);
        cx.textAlign = 'right'; cx.fillStyle = combo >= 5 ? '#FFD34D' : '#A99CD6'; cx.fillText(`combo ${combo} · x${1 + Math.floor(combo / 5)}`, W - 30, 37);
        if (flash > 0) { cx.fillStyle = `rgba(255,93,115,${flash})`; cx.fillRect(0, 0, W, H); }
        if (ready > 0) { cx.fillStyle = 'rgba(11,7,22,.6)'; cx.fillRect(0, 0, W, H); cx.fillStyle = '#FFD34D'; cx.textAlign = 'center'; cx.font = '700 64px Fredoka, system-ui'; cx.fillText('BAN HAMMER', W / 2, H / 2 - 20); cx.fillStyle = '#F4EEFF'; cx.font = '600 22px Fredoka, system-ui'; cx.fillText('Admins only. Ban the cheaters, spare the players.', W / 2, H / 2 + 30); }
        // hammer
        if (ham.seen) {
          cx.save(); cx.translate(ham.x, ham.y); cx.rotate(-.6 + ham.swing * 1.1);
          cx.fillStyle = '#8A5A2B'; DC.rr(cx, -5, -6, 10, 70, 4); cx.fill();
          cx.fillStyle = '#FFD34D'; DC.rr(cx, -30, -34, 60, 32, 8); cx.fill();
          cx.fillStyle = '#C99412'; DC.rr(cx, -30, -10, 60, 8, 4); cx.fill();
          cx.fillStyle = '#1A1030'; cx.font = '700 12px Fredoka, system-ui'; cx.textAlign = 'center'; cx.fillText('BAN', 0, -19);
          cx.restore();
        }
      }
      api.loop(dt => {
        t += dt; ham.swing = Math.max(0, ham.swing - dt * 7); flash = Math.max(0, flash - dt * 1.5);
        if (ready > 0) { ready -= dt; if (ready <= 0) SF.ding(); }
        else if (!over) {
          time -= dt; if (time <= 0) { time = 0; finish('Time’s up'); }
          spawnT -= dt; const k = Math.min(1, t / 60);
          if (spawnT <= 0) { spawn(); if (Math.random() < k * .5) spawn(); spawnT = (.95 - k * .55) * DC.rand(.8, 1.2); }
          for (const h of holes) {
            const e = h.e; if (!e) continue; e.age += dt; e.hitT = Math.max(0, e.hitT - dt); e.wob = Math.max(0, e.wob - dt * 3);
            if (e.dead) { e.dead += dt; if (e.dead > .3) h.e = null; continue; }
            if (e.age > e.stay + .28) { if (e.type !== 'player') { combo = 0; PT.text(h.x, h.y - 30, 'logged off', '#A99CD6', 16); } if (e.type === 'boss') bossOn = false; h.e = null; }
          }
          bestCombo = Math.max(bestCombo, combo);
        }
        PT.update(dt); draw();
      });
    },
  };

  /* ---------- look + feel ---------- */
  let fpsEl = null, fpsRaf = 0, trailCv = null, dots = [], trailRaf = 0;
  function applyLook() {
    document.body.classList.toggle('adm', on);
    document.body.classList.toggle('adm-bg', on && O.bg);
    $('#admBtn').hidden = !on;
    // fps meter
    if (on && O.fps && !fpsEl) {
      fpsEl = document.createElement('div'); fpsEl.className = 'adm-fps'; document.body.appendChild(fpsEl);
      let n = 0, last = performance.now(); const f = now => { n++; if (now - last >= 500) { fpsEl.textContent = Math.round(n * 1000 / (now - last)) + ' fps'; n = 0; last = now; } fpsRaf = requestAnimationFrame(f); }; fpsRaf = requestAnimationFrame(f);
    } else if ((!on || !O.fps) && fpsEl) { cancelAnimationFrame(fpsRaf); fpsEl.remove(); fpsEl = null; }
    // golden cursor trail
    if (on && O.trail && !trailCv && matchMedia('(pointer:fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      trailCv = document.createElement('canvas'); trailCv.className = 'adm-trail'; document.body.appendChild(trailCv);
    } else if ((!on || !O.trail) && trailCv) { trailCv.remove(); trailCv = null; dots = []; }
    // announcement banner
    let ban = $('#admBanner');
    if (on && O.banner) { if (!ban) { ban = document.createElement('div'); ban.id = 'admBanner'; $('#hub').prepend(ban); } ban.textContent = '📢 ' + O.banner; }
    else if (ban) ban.remove();
  }
  addEventListener('pointermove', e => {
    if (!trailCv) return;
    dots.push({ x: e.clientX, y: e.clientY, l: 1, r: DC.rand(2, 4.5) }); if (dots.length > 60) dots.shift();
    if (!trailRaf) trailRaf = requestAnimationFrame(drawTrail);
  }, { passive: true });
  function drawTrail() {
    trailRaf = 0; if (!trailCv) return;
    const d = Math.min(2, devicePixelRatio || 1); if (trailCv.width !== innerWidth * d) { trailCv.width = innerWidth * d; trailCv.height = innerHeight * d; }
    const x = trailCv.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of dots) { p.l -= .05; p.y += .4; }
    dots = dots.filter(p => p.l > 0);
    for (const p of dots) { x.globalAlpha = p.l; x.fillStyle = p.l > .6 ? '#FFF2A8' : '#FFD34D'; x.beginPath(); x.arc(p.x, p.y, p.r * p.l, 0, 7); x.fill(); }
    x.globalAlpha = 1; if (dots.length) trailRaf = requestAnimationFrame(drawTrail);
  }

  // admin badge on the profile pill + extras inside the profile window
  new MutationObserver(() => {
    const m = document.querySelector('.mmodal .profm');
    if (!on || !m || m.dataset.adm) return; m.dataset.adm = 1;
    m.querySelector('.plv')?.insertAdjacentHTML('beforeend', ' <span class="adm-chip">🛡️ ADMIN</span>');
    const pick = m.querySelector('.avpick');
    pick?.insertAdjacentHTML('beforeend', `<span class="adm-sep">Admin only</span>${ADM_AV.map(a => `<button data-av="${a}" class="adm-av${a === P.avatar ? ' on' : ''}">${a}</button>`).join('')}`);
  }).observe(document.body, { childList: true });

  /* ---------- unlock via the search bar ---------- */
  const q = $('#q'); let qt = 0;
  q.addEventListener('input', () => {
    clearTimeout(qt); const v = q.value;
    if (v.length < 6 || v.length > 32 || /\s/.test(v)) return;
    qt = setTimeout(async () => {
      if (q.value !== v || !isOwner() || !(await check(v))) return;
      q.value = ''; q.dispatchEvent(new Event('input')); q.blur();
      if (on) openHQ(); else login();
    }, 250);
  });

  function login() {
    on = true; S.set('adm_on', true); syncLists(); applyLook();
    const g = document.createElement('div'); g.className = 'adm-grant';
    g.innerHTML = `<div class="adm-gcard"><div class="adm-shield">🛡️</div><h2>ACCESS GRANTED</h2><p>Welcome back, admin.</p></div>`;
    document.body.appendChild(g);
    DC.audio.get(); DC.sfx.level(); setTimeout(() => { DC.sfx.win(); META.confetti(160); }, 250);
    setTimeout(() => { g.classList.add('out'); }, 1700);
    setTimeout(() => { g.remove(); dispatchEvent(new HashChangeEvent('hashchange')); openHQ(); }, 2100);
  }
  function logout() {
    on = false; S.set('adm_on', false); META.closeModal(); syncLists(); applyLook();
    if (location.hash.includes('banhammer')) location.hash = '#/'; else dispatchEvent(new HashChangeEvent('hashchange'));
    META.toast('🔒', 'Admin mode', 'Logged out', false);
  }

  /* ---------- Admin HQ panel ---------- */
  const xpFor = L => { let t = 0; for (let i = 1; i < L; i++) t += META.need(i); return t; };
  function openHQ() {
    if (!on) return;
    META.closeModal(); DC.audio.get();
    const lv = META.levelOf(P.xp), rec = META.records || {};
    const players = Object.values(rec).reduce((a, r) => a + (r?.n || 0), 0), boards = Object.values(rec).filter(r => r?.n).length;
    const name = window.DRLB ? DRLB.name : 'Player';
    const w = document.createElement('div'); w.className = 'mmodal adm-wrap'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', 'Admin HQ');
    w.innerHTML = `<div class="mcard wide adm-card"><button class="mx" aria-label="Close">✕</button>
      <div class="adm-head"><span class="adm-logo">🛡️</span><div><h2>Admin HQ</h2><p class="muted">Logged in as <b>${esc(name)}</b> · ${P.avatar}</p></div></div>
      <div class="adm-stats">
        <div><b>${DC.games.length}</b><small>games live</small></div>
        <div><b>${players || '–'}</b><small>leaderboard entries</small></div>
        <div><b>${boards || '–'}</b><small>active boards</small></div>
        <div><b>${lv.L}</b><small>your level</small></div>
        <div><b>${P.runs}</b><small>your runs</small></div>
        <div><b>${Math.round(P.time / 60)}m</b><small>played</small></div>
      </div>
      <a class="adm-game" href="#/play/banhammer"><span>🔨</span><span><b>Ban Hammer</b><small>Secret admin game. Bonk the cheaters, spare the players.</small></span><i>▶ Play</i></a>
      <h3 class="ah">Looks</h3>
      <div class="adm-tg">
        <button data-o="bg" class="${O.bg ? 'on' : ''}">🌌 Admin background</button>
        <button data-o="trail" class="${O.trail ? 'on' : ''}">✨ Gold cursor trail</button>
        <button data-o="fps" class="${O.fps ? 'on' : ''}">📈 FPS meter</button>
      </div>
      <p class="muted adm-hint">Admin avatars, skins (Admin, Root) and backgrounds (Admin HQ, Founder Gold, Root Access) are unlocked in your profile.</p>
      <h3 class="ah">Profile tools</h3>
      <div class="adm-row"><label>Set level</label><input type="number" min="1" max="99" value="${lv.L}" data-in="lv"><button class="pill" data-a="lv">Apply</button></div>
      <div class="adm-row"><label>Give XP</label><input type="number" min="1" max="100000" value="1000" data-in="xp"><button class="pill" data-a="xp">Give</button></div>
      <div class="adm-row"><label>Daily streak</label><input type="number" min="0" max="365" value="${META.streak()}" data-in="st"><button class="pill" data-a="st">Set</button></div>
      <div class="adm-row"><label>Banner</label><input type="text" maxlength="80" placeholder="Message shown on top of the arcade" value="${esc(O.banner)}" data-in="bn"><button class="pill" data-a="bn">Show</button></div>
      <div class="adm-btns">
        <button class="pill" data-a="all">🏅 Unlock everything</button>
        <button class="pill" data-a="spin">🎡 Reset daily spin</button>
        <button class="pill" data-a="cs">🧰 Open cheatsafe</button>
        <button class="pill" data-a="copy">📋 Copy profile backup</button>
        <button class="pill" data-a="reset">🧨 Reset my profile</button>
        <button class="pill adm-out" data-a="out">🔒 Log out</button>
      </div>
      <p class="perr adm-msg"></p>
      <p class="muted adm-hint">Admin mode only changes this device. Leaderboards are never touched. Type the code in search again to reopen HQ.</p>
    </div>`;
    document.body.appendChild(w); document.body.classList.add('modal-open');
    const msg = (t, ok = true) => { const m = w.querySelector('.adm-msg'); m.textContent = t; m.classList.toggle('ok', ok); };
    let dirty = false, armed = false;
    const done = t => { META.save(); META.checkAch(); dirty = true; DC.sfx.coin(1.1); msg(t); };
    const mo = new MutationObserver(() => { if (!document.body.contains(w)) { mo.disconnect(); if (dirty && on) dispatchEvent(new HashChangeEvent('hashchange')); } });
    mo.observe(document.body, { childList: true });
    w.addEventListener('click', e => {
      if (e.target === w || e.target.closest('.mx')) { DC.sfx.ui(); META.closeModal(); return; }
      if (e.target.closest('.adm-game')) { DC.sfx.pop(); META.closeModal(); return; }
      const o = e.target.closest('[data-o]');
      if (o) { O[o.dataset.o] = !O[o.dataset.o]; saveO(); applyLook(); o.classList.toggle('on', O[o.dataset.o]); O[o.dataset.o] ? DC.sfx.pop(1.3) : DC.sfx.squish(1.2); return; }
      const b = e.target.closest('[data-a]'); if (!b) return;
      const val = k => w.querySelector(`[data-in=${k}]`).value, a = b.dataset.a;
      if (a === 'lv') { const L = DC.clamp(Math.round(+val('lv') || 1), 1, 99); P.xp = xpFor(L); done(`Level set to ${L}`); }
      if (a === 'xp') { const n = DC.clamp(Math.round(+val('xp') || 0), 0, 100000); if (n) { META.addXP(n, true); done(`+${n} XP`); } }
      if (a === 'st') { const n = DC.clamp(Math.round(+val('st') || 0), 0, 365); P.daily.streak = n; P.daily.last = n ? META.today() : ''; P.daily.top = Math.max(P.daily.top, n); done(`Daily streak set to ${n}`); }
      if (a === 'bn') { O.banner = val('bn').trim(); saveO(); applyLook(); DC.sfx.pop(); msg(O.banner ? 'Banner is up' : 'Banner removed'); }
      if (a === 'all') { P.xp = Math.max(P.xp, xpFor(30)); for (const x of META.A) if (!P.ach[x[0]]) P.ach[x[0]] = Date.now(); done('Everything unlocked'); META.confetti(80); }
      if (a === 'spin') { P.spinDay = ''; done('Daily spin is back'); }
      if (a === 'cs') { if (window.CHEATSAFE) CHEATSAFE.open(); }
      if (a === 'copy') { navigator.clipboard.writeText(JSON.stringify(P)).then(() => msg('Profile copied to clipboard'), () => msg('Copy was blocked here', false)); }
      if (a === 'reset') {
        if (!armed) { armed = true; b.textContent = '🧨 Tap again to confirm'; DC.sfx.buzz(); setTimeout(() => { armed = false; b.textContent = '🧨 Reset my profile'; }, 3000); return; }
        const keep = { avatar: P.avatar }; for (const k of Object.keys(P)) delete P[k];
        Object.assign(P, { xp: 0, runs: 0, time: 0, bests: 0, played: {}, ach: {}, fav: [], recent: [], avatar: keep.avatar, daily: { last: '', streak: 0, top: 0 }, surprise: 0, topRank: null, wr: 0, seen: 0 });
        done('Profile reset'); b.textContent = '🧨 Reset my profile'; armed = false;
      }
      if (a === 'out') logout();
    });
    setTimeout(() => w.querySelector('.mx').focus(), 30);
  }

  /* ---------- header button + startup ---------- */
  const hb = document.createElement('button');
  hb.className = 'ibtn adm-hb'; hb.id = 'admBtn'; hb.hidden = true; hb.setAttribute('aria-label', 'Admin HQ'); hb.title = 'Admin HQ'; hb.textContent = '🛡️';
  hb.addEventListener('click', () => { DC.sfx.ui(); openHQ(); });
  document.querySelector('.tright')?.prepend(hb);
  syncLists(); applyLook();
  window.DRADMIN = { get on() { return on; }, open: openHQ };
})();
