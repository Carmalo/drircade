/* ================= drircade meta: profile, XP, achievements, daily challenge ================= */
(() => {
  const S = DC.store;
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const dayDiff = (a, b) => Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 864e5);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const DEF = { xp: 0, runs: 0, time: 0, bests: 0, played: {}, ach: {}, fav: [], recent: [], avatar: '😎', daily: { last: '', streak: 0, top: 0 }, surprise: 0, topRank: null, wr: 0, seen: 0 };
  const P = Object.assign(structuredClone(DEF), S.get('profile', {}));
  for (const k of Object.keys(DEF)) if (P[k] == null) P[k] = structuredClone(DEF[k]);
  const save = () => S.set('profile', P);

  /* ---------- levels ---------- */
  const need = L => Math.round(80 * Math.pow(L, 1.55)); // xp needed to go from L to L+1
  function levelOf(xp) { let L = 1, x = xp; while (x >= need(L)) { x -= need(L); L++; } return { L, into: x, need: need(L), pct: x / need(L) }; }
  const TITLES = [[1, 'Rookie'], [3, 'Button Masher'], [5, 'Regular'], [8, 'Arcade Rat'], [12, 'High Scorer'], [16, 'Pro'], [20, 'Legend'], [30, 'Arcade God']];
  const titleOf = L => (window.DRPASS && DRPASS.title()) || TITLES.filter(t => L >= t[0]).pop()[1]; // Arcade Pass titles override

  /* ---------- achievements ---------- */
  let catOf = g => g.cat || 'arcade';
  const scored = () => DC.games.filter(g => !g.toy && !g.href && !g.adm);
  const distinct = () => Object.keys(P.played).length;
  const A = [
    ['first', '🎮', 'Insert coin', 'Finish your first run', () => P.runs >= 1],
    ['runs10', '🔁', 'One more go', 'Finish 10 runs', () => P.runs >= 10],
    ['runs50', '🕹️', 'Regular', 'Finish 50 runs', () => P.runs >= 50],
    ['runs200', '💯', 'No life', 'Finish 200 runs', () => P.runs >= 200],
    ['try5', '🧭', 'Explorer', 'Play 5 different games', () => distinct() >= 5],
    ['try15', '🗺️', 'Tourist', 'Play 15 different games', () => distinct() >= 15],
    ['tryall', '🌍', 'Completionist', 'Play every game in the arcade', () => DC.games.filter(g => !g.toy && !g.adm).every(g => P.played[g.id])],
    ['best1', '⭐', 'Personal best', 'Beat your own best score', () => P.bests >= 1],
    ['best10', '🌟', 'Climbing', 'Set 10 personal bests', () => P.bests >= 10],
    ['best40', '✨', 'Unstoppable', 'Set 40 personal bests', () => P.bests >= 40],
    ['top10', '🏅', 'Top 10', 'Get into the top 10 of any live leaderboard', () => P.topRank != null && P.topRank <= 10],
    ['top3', '🥉', 'Podium', 'Reach the top 3 of any leaderboard', () => P.topRank != null && P.topRank <= 3],
    ['wr', '👑', 'World record', 'Hold #1 on any live leaderboard', () => P.wr >= 1],
    ['daily1', '📅', 'Daily player', 'Complete a daily challenge', () => P.daily.top >= 1],
    ['daily3', '🔥', 'On fire', 'Hit a 3-day daily streak', () => P.daily.top >= 3],
    ['daily7', '☄️', 'Week warrior', 'Hit a 7-day daily streak', () => P.daily.top >= 7],
    ['hour', '⏱️', 'Time flies', 'Play for 60 minutes in total', () => P.time >= 3600],
    ['hours5', '⌛', 'Dedicated', 'Play for 5 hours in total', () => P.time >= 18000],
    ['horror', '🩸', 'Brave', 'Play a horror game', () => DC.games.some(g => catOf(g) === 'horror' && P.played[g.id])],
    ['vr', '🥽', 'Headset on', 'Open a VR game', () => DC.games.some(g => catOf(g) === 'vr' && P.played[g.id])],
    ['fav3', '💖', 'Collector', 'Favourite 3 games', () => P.fav.length >= 3],
    ['dice', '🎲', 'Feeling lucky', 'Use Surprise me', () => P.surprise >= 1],
    ['owl', '🦉', 'Night owl', 'Finish a run between midnight and 5am', () => false],
    ['lvl5', '🎖️', 'Level 5', 'Reach level 5', () => levelOf(P.xp).L >= 5],
    ['lvl10', '🏆', 'Level 10', 'Reach level 10', () => levelOf(P.xp).L >= 10],
    ['lvl20', '💎', 'Level 20', 'Reach level 20', () => levelOf(P.xp).L >= 20],
  ];
  function unlock(id) {
    if (P.ach[id]) return false;
    const a = A.find(x => x[0] === id); if (!a) return false;
    P.ach[id] = Date.now(); save();
    queueToast(a[1], 'Achievement unlocked', a[2], true);
    addXP(50, true);
    return true;
  }
  function checkAch() { for (const a of A) if (!P.ach[a[0]] && a[4]()) unlock(a[0]); }

  /* ---------- XP ---------- */
  const listeners = new Set();
  function addXP(n, silent) {
    n = Math.round(n); if (!(n > 0)) return;
    const before = levelOf(P.xp).L; P.xp += n; save();
    const after = levelOf(P.xp).L;
    if (after > before) { queueToast('⬆️', `Level ${after}!`, titleOf(after), true); DC.sfx?.level(); }
    listeners.forEach(f => f());
    if (!silent) checkAch();
  }

  /* ---------- daily challenge ---------- */
  function hash(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  // pool is sorted by id and only uses games that existed before this fix, so adding new games never changes the pick;
  // the pick is also locked on this device for the whole day
  function dailyGame() {
    const d = today(), lock = P.dailyPick;
    if (lock && lock.day === d) { const g = DC.games.find(x => x.id === lock.id); if (g) return g; }
    const list = scored().filter(g => !g.isNew).sort((a, b) => a.id < b.id ? -1 : 1); if (!list.length) return null;
    const g = list[hash('drircade' + d) % list.length]; P.dailyPick = { day: d, id: g.id }; save(); return g;
  }
  const dailyDone = () => P.daily.last === today();
  const streak = () => (P.daily.last && dayDiff(P.daily.last, today()) <= 1) ? P.daily.streak : 0;

  /* ---------- runs ---------- */
  let runStart = 0;
  function onLaunch(g) {
    P.recent = [g.id, ...P.recent.filter(x => x !== g.id)].slice(0, 8);
    if (g.href || g.toy) { P.played[g.id] = (P.played[g.id] || 0) + 1; }
    runStart = performance.now(); save(); checkAch();
  }
  function onStop() { if (runStart) { P.time += Math.min(3600, (performance.now() - runStart) / 1000); runStart = 0; save(); } }
  // Called at game over. Returns the XP breakdown to show on the card.
  function onEnd(g, { score, isBest }) {
    const secs = runStart ? Math.min(3600, (performance.now() - runStart) / 1000) : 0;
    P.time += secs; runStart = performance.now();
    P.runs++; P.played[g.id] = (P.played[g.id] || 0) + 1;
    const parts = [['Run', 10]];
    if (secs > 20) parts.push(['Time played', Math.min(30, Math.round(secs / 10))]);
    if (isBest) { P.bests++; parts.push(['New best', 25]); }
    const dg = dailyGame();
    if (dg && dg.id === g.id && score > 0 && !dailyDone()) {
      const keep = P.daily.last && dayDiff(P.daily.last, today()) === 1;
      P.daily.streak = keep ? P.daily.streak + 1 : 1; P.daily.last = today(); P.daily.top = Math.max(P.daily.top, P.daily.streak);
      parts.push([`Daily challenge · ${P.daily.streak}🔥`, 100 + Math.min(100, (P.daily.streak - 1) * 20)]);
    }
    const h = new Date().getHours(); if (h < 5) unlock('owl');
    save();
    const total = parts.reduce((s, p) => s + p[1], 0);
    const before = levelOf(P.xp);
    addXP(total);
    return { parts, total, before, after: levelOf(P.xp) };
  }
  function onRank(r) {
    if (!r || !r.rank) return;
    if (P.topRank == null || r.rank < P.topRank) P.topRank = r.rank;
    if (r.rank === 1 && r.total >= 1) P.wr++;
    save(); checkAch();
  }
  // Events left by standalone pages (lb.js) in localStorage.
  function drainQueue() {
    let q; try { q = JSON.parse(localStorage.getItem('drc_q') || '[]'); localStorage.removeItem('drc_q'); } catch { q = []; }
    for (const e of q) {
      if (e.t === 'run') { P.runs++; addXP(15, true); }
      if (e.t === 'rank') onRank(e);
    }
    if (q.length) { save(); checkAch(); }
  }

  /* ---------- favourites ---------- */
  const isFav = id => P.fav.includes(id);
  function toggleFav(id) { P.fav = isFav(id) ? P.fav.filter(x => x !== id) : [...P.fav, id]; save(); checkAch(); return isFav(id); }

  /* ---------- toasts ---------- */
  const tq = []; let tBusy = false;
  function queueToast(icon, title, sub, big) { tq.push({ icon, title, sub, big }); if (!tBusy) nextToast(); }
  function nextToast() {
    const t = tq.shift(); if (!t) { tBusy = false; return; } tBusy = true;
    const el = document.createElement('div'); el.className = 'mtoast' + (t.big ? ' big' : '');
    el.innerHTML = `<span class="ti">${t.icon}</span><span><b>${esc(t.title)}</b><small>${esc(t.sub || '')}</small></span>`;
    document.body.appendChild(el);
    if (t.big) { DC.sfx?.coin(1.2); confetti(40, innerWidth / 2, 70); }
    setTimeout(() => el.classList.add('out'), 2600);
    setTimeout(() => { el.remove(); nextToast(); }, 3000);
  }

  /* ---------- confetti (full-screen overlay) ---------- */
  let ccv = null, cparts = [], craf = 0;
  function confetti(n = 120, x = innerWidth / 2, y = innerHeight / 3) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!ccv) { ccv = document.createElement('canvas'); ccv.id = 'confetti'; document.body.appendChild(ccv); }
    const dpr = Math.min(2, devicePixelRatio || 1); ccv.width = innerWidth * dpr; ccv.height = innerHeight * dpr;
    const cx = ccv.getContext('2d'); cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + DC.rand(-1.2, 1.2), s = DC.rand(250, 750);
      cparts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: DC.rand(5, 10), c: DC.pick(DC.PALETTE), a: DC.rand(0, 6), va: DC.rand(-12, 12), life: DC.rand(1.6, 2.6), sq: Math.random() < .6 });
    }
    if (craf) return;
    let last = performance.now();
    const f = now => {
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      cx.clearRect(0, 0, innerWidth, innerHeight);
      for (const p of cparts) {
        p.life -= dt; p.vy += 900 * dt; p.vx *= .99; p.vy *= .99; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt;
        cx.globalAlpha = Math.min(1, p.life * 2); cx.fillStyle = p.c; cx.save(); cx.translate(p.x, p.y); cx.rotate(p.a);
        if (p.sq) cx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); else { cx.beginPath(); cx.arc(0, 0, p.r / 2.4, 0, 7); cx.fill(); }
        cx.restore();
      }
      cparts = cparts.filter(p => p.life > 0 && p.y < innerHeight + 40);
      if (cparts.length) craf = requestAnimationFrame(f); else { craf = 0; cx.clearRect(0, 0, innerWidth, innerHeight); }
    };
    craf = requestAnimationFrame(f);
  }

  /* ---------- world records (read-only from the live leaderboards) ---------- */
  let records = S.get('wr_cache', {}), recAt = 0;
  async function loadRecords() {
    if (Date.now() - recAt < 60000) return records;
    recAt = Date.now();
    try {
      const r = await fetch('https://nuddbldodhammkjwtsyo.supabase.co/rest/v1/drc_scores?select=board,name,score&limit=5000',
        { headers: { apikey: 'sb_publishable_MZ-br375lNHLO0xjQw1hfg_omU0CZG_' } });
      if (!r.ok) throw 0;
      const out = {}, counts = {};
      for (const row of await r.json()) {
        const b = row.board, low = window.DRLB ? DRLB.isLower(b) : false;
        counts[b] = (counts[b] || 0) + 1;
        if (!out[b] || (low ? row.score < out[b].score : row.score > out[b].score)) out[b] = { name: row.name, score: row.score };
      }
      for (const b in out) out[b].n = counts[b];
      records = out; S.set('wr_cache', out);
    } catch {}
    return records;
  }


  /* ---------- cloud save (sync code) ---------- */
  const SB = 'https://nuddbldodhammkjwtsyo.supabase.co/rest/v1/rpc/', SBH = { apikey: 'sb_publishable_MZ-br375lNHLO0xjQw1hfg_omU0CZG_', 'Content-Type': 'application/json' };
  const ROBOT_M = navigator.webdriver || /bot|crawl|spider|slurp|headless|lighthouse|inspectiontool|preview/i.test(navigator.userAgent); // crawlers and automated test browsers never create players
  const rpc = async (fn, body, keepalive) => { if (ROBOT_M && fn !== 'drc_save_get') throw new Error('offline'); const r = await fetch(SB + fn, { method: 'POST', headers: SBH, body: JSON.stringify(body), keepalive }); if (!r.ok) throw new Error((await r.json().catch(() => ({}))).message || r.status); return r.json(); };
  const CK = 'drc_cloud';
  const RENAMED = { EC6L6KA4: 'DRISAVE', EQPWVRCK: 'KEBAB' }; // saves with a custom code: old code -> new one
  const cloudGet = () => { try { const c = JSON.parse(localStorage.getItem(CK)) || null; if (c && RENAMED[c.code]) { c.code = RENAMED[c.code]; localStorage.setItem(CK, JSON.stringify(c)); } return c; } catch { return null; } };
  const cloudSet = v => { try { v ? localStorage.setItem(CK, JSON.stringify(v)) : localStorage.removeItem(CK); } catch {} };
  function snapshot() {
    const ls = {}; let size = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i); if (!k || k === CK || k === 'drc_q' || k === 'drc_scroll') continue;
        const v = localStorage.getItem(k); if (v == null || v.length > 120000) continue;
        if (size + v.length > 350000) continue; size += v.length; ls[k] = v;
      }
    } catch {}
    return { v: 1, at: Date.now(), ls };
  }
  // Abattoir: never let a save with fewer floors replace one with more
  const AB = 'abattoir-v1';
  const floors = v => { try { return Math.max(1, +JSON.parse(v).un || 1); } catch { return 0; } };
  const samePlayer = ls => ['drlb_player', 'drlb_name'].some(k => { const v = localStorage.getItem(k); return !!v && !!ls[k] && v.toLowerCase() === ls[k].toLowerCase(); });
  let lastPushed = '', compared = false;
  async function cloudPush(keepalive) {
    const c = cloudGet(); if (!c) return false;
    if (JSON.stringify(snapshot().ls) === lastPushed) return true;
    // a closing page has no time to compare first, so it only skips that if this page already did it once
    if (!keepalive || !compared) {
      try {
        const [row] = await rpc('drc_save_get', { p_code: c.code }), v = row?.data?.ls?.[AB];
        if (floors(v) > floors(localStorage.getItem(AB))) localStorage.setItem(AB, v);
        compared = true;
      } catch { return false; }
    }
    const snap = snapshot(), sig = JSON.stringify(snap.ls);
    try { await rpc('drc_save_put', { p_code: c.code, p_secret: c.secret, p_data: snap }, keepalive); lastPushed = sig; c.at = Date.now(); cloudSet(c); return true; }
    catch (e) { if (/bad code/.test(e.message)) cloudSet(null); return false; }
  }
  async function cloudEnable() {
    const snap = snapshot(); const [row] = await rpc('drc_save_create', { p_data: snap });
    cloudSet({ code: row.code, secret: row.secret, at: Date.now() }); lastPushed = JSON.stringify(snap.ls); return row.code;
  }
  async function cloudLoad(code) {
    code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 8 && !Object.values(RENAMED).includes(code)) throw new Error('Codes are 8 letters/numbers');
    const rows = await rpc('drc_save_get', { p_code: code }); if (!rows.length) throw new Error('No save with that code');
    const { data, secret } = rows[0];
    const ls = data.ls || {}, mine = localStorage.getItem(AB), keep = floors(mine) > floors(ls[AB]) && samePlayer(ls);
    try { for (const [k, v] of Object.entries(ls)) if (!(keep && k === AB)) localStorage.setItem(k, v); } catch {}
    cloudSet({ code, secret, at: Date.now() });
    return true;
  }
  setTimeout(() => cloudPush(), 1500);
  setInterval(() => cloudPush(), 20000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) cloudPush(true); });
  addEventListener('pagehide', () => cloudPush(true));

  /* ---------- skins (unlocked by level) ---------- */
  const SKINS = [
    { id: 'pink', n: 'Bubblegum', col: '#FF6FA3', hat: '', lvl: 1 },
    { id: 'mint', n: 'Mint', col: '#5EE07A', hat: '', lvl: 2 },
    { id: 'sky', n: 'Sky', col: '#5CC8FF', hat: '', lvl: 3 },
    { id: 'cap', n: 'Cap', col: '#FF8A4C', hat: '🧢', lvl: 4 },
    { id: 'grape', n: 'Grape', col: '#B98CFF', hat: '', lvl: 5 },
    { id: 'party', n: 'Party', col: '#FFD34D', hat: '🥳', lvl: 6 },
    { id: 'bow', n: 'Bow', col: '#FF8FD0', hat: '🎀', lvl: 7 },
    { id: 'chef', n: 'Chef', col: '#F4F4F4', hat: '👨‍🍳', lvl: 8 },
    { id: 'cowboy', n: 'Cowboy', col: '#C98A55', hat: '🤠', lvl: 10 },
    { id: 'wizard', n: 'Wizard', col: '#6B4BD6', hat: '🧙', lvl: 12 },
    { id: 'crown', n: 'Royal', col: '#FFC81F', hat: '👑', lvl: 15 },
    { id: 'halo', n: 'Angel', col: '#FFFFFF', hat: '😇', lvl: 18 },
    { id: 'devil', n: 'Menace', col: '#E8524A', hat: '😈', lvl: 20 },
    { id: 'alien', n: 'Alien', col: '#7BE08A', hat: '👽', lvl: 25 },
    { id: 'gold', n: 'Arcade God', col: '#FFD34D', hat: '💎', lvl: 30 },
  ];
  const BGS = [
    { id: 'night', n: 'Night', css: 'linear-gradient(135deg,#2A1B5C,#140E28)', lvl: 1 },
    { id: 'candy', n: 'Candy', css: 'linear-gradient(135deg,#FF6FA3,#FFB3CF 50%,#B98CFF)', lvl: 2 },
    { id: 'ocean', n: 'Ocean', css: 'linear-gradient(160deg,#5CC8FF,#2B6FD8 60%,#1A2B6E)', lvl: 3 },
    { id: 'lime', n: 'Lime Pop', css: 'radial-gradient(circle at 20% 30%,#fff6 0 8%,transparent 9%),radial-gradient(circle at 75% 65%,#fff5 0 11%,transparent 12%),linear-gradient(135deg,#5EE07A,#1E9E55)', lvl: 4 },
    { id: 'sunset', n: 'Sunset', css: 'linear-gradient(180deg,#FFD34D,#FF8A4C 45%,#FF5D73 70%,#6B2B7A)', lvl: 5 },
    { id: 'dots', n: 'Polka', css: 'radial-gradient(#fff4 22%,transparent 24%) 0 0/26px 26px,linear-gradient(135deg,#FF8FD0,#FF6FA3)', lvl: 6 },
    { id: 'stripes', n: 'Hype Stripes', css: 'repeating-linear-gradient(-45deg,#FFD34D 0 18px,#1A1030 18px 36px)', lvl: 8 },
    { id: 'disco', n: 'Disco', css: 'conic-gradient(from 0deg,#FF6FA3,#FFD34D,#5EE07A,#5CC8FF,#B98CFF,#FF6FA3)', lvl: 10 },
    { id: 'aurora', n: 'Aurora', css: 'radial-gradient(ellipse at 20% 0%,#5EE07Aaa,transparent 60%),radial-gradient(ellipse at 90% 30%,#B98CFFaa,transparent 55%),linear-gradient(180deg,#0B1A3A,#140E28)', lvl: 12 },
    { id: 'lava', n: 'Lava', css: 'radial-gradient(circle at 30% 80%,#FFD34D,transparent 35%),radial-gradient(circle at 80% 20%,#FF8A4C,transparent 40%),linear-gradient(135deg,#E8524A,#5A0F1E)', lvl: 15 },
    { id: 'grid', n: 'Synthwave', css: 'repeating-linear-gradient(90deg,#FF6FA344 0 2px,transparent 2px 40px),linear-gradient(180deg,#2A0B4E,#FF6FA3)', lvl: 18 },
    { id: 'galaxy', n: 'Galaxy', css: 'radial-gradient(#fff 1px,transparent 1.5px) 0 0/34px 34px,radial-gradient(ellipse at 70% 40%,#B98CFF88,transparent 60%),#0A0620', lvl: 20 },
    { id: 'gold', n: 'Golden', css: 'linear-gradient(135deg,#7A5A10,#FFD34D 30%,#FFF2A8 50%,#FFD34D 70%,#7A5A10)', lvl: 25 },
    { id: 'wr', n: 'World Record', css: 'repeating-conic-gradient(#FFD34D 0 10deg,#FF6FA3 10deg 20deg)', lvl: 1, ach: 'wr' },
    { id: 'streak', n: 'On Fire', css: 'radial-gradient(ellipse at 50% 110%,#FFD34D,#FF8A4C 35%,#E8524A 60%,#2A0B1E)', lvl: 1, ach: 'daily7' },
  ];
  const passHas = n => !!(window.DRPASS && DRPASS.has(n));
  const bgOk = b => levelOf(P.xp).L >= b.lvl && (!b.ach || P.ach[b.ach]) && (!b.pass || passHas(b.pass));
  const bg = () => { const b = BGS.find(k => k.id === P.bg); return b && bgOk(b) ? b : BGS[0]; };
  const skin = () => { const L = levelOf(P.xp).L, s = SKINS.find(k => k.id === P.skin); return s && L >= s.lvl && (!s.pass || passHas(s.pass)) ? s : SKINS[0]; };
  // draw a hat emoji above a blob of radius r at (x,y) on a canvas
  function drawHat(cx, x, y, r) { const s = skin(); if (!s.hat) return; cx.save(); cx.font = `${Math.max(14, r * 1.1)}px system-ui`; cx.textAlign = 'center'; cx.textBaseline = 'bottom'; cx.fillText(s.hat, x, y - r * .55); cx.restore(); }

  /* ---------- modals ---------- */
  function modal(html, cls = '') {
    closeModal();
    const w = document.createElement('div'); w.className = 'mmodal'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true');
    w.innerHTML = `<div class="mcard ${cls}"><button class="mx" aria-label="Close">✕</button>${html}</div>`;
    w.addEventListener('click', e => { if (e.target === w || e.target.closest('.mx')) { DC.sfx?.ui(); closeModal(); } });
    document.body.appendChild(w); document.body.classList.add('modal-open');
    setTimeout(() => w.querySelector('.mx').focus(), 30);
    return w;
  }
  function closeModal() { document.querySelectorAll('.mmodal').forEach(m => m.remove()); document.body.classList.remove('modal-open'); }
  addEventListener('keydown', e => { if (e.key === 'Escape' && document.querySelector('.mmodal')) { e.stopImmediatePropagation(); closeModal(); } }, true);

  const AVATARS = ['😎', '🤠', '👾', '🤖', '👻', '🐸', '🦊', '🐼', '🐙', '🦄', '🐲', '🍄', '🌵', '🔥', '⚡', '🍩', '🧃', '🎧', '🛸', '💀'];
  const fmtTime = s => s >= 3600 ? (s / 3600).toFixed(1) + 'h' : Math.round(s / 60) + 'm';
  function openProfile() {
    const lv = levelOf(P.xp), got = A.filter(a => P.ach[a[0]]).length;
    const most = Object.entries(P.played).sort((a, b) => b[1] - a[1])[0];
    const mg = most && DC.games.find(g => g.id === most[0]);
    const w = modal(`
      <div class="pbanner"></div>
      <div class="prof">
        <button class="pav" aria-label="Change avatar">${P.avatar}</button>
        <div class="pmeta">
          <form class="pname"><input maxlength="16" value="${esc(window.DRLB ? DRLB.name : 'Player')}" aria-label="Your name"><button class="pill">Save</button></form>
          <div class="plv"><b>Level ${lv.L}</b> · ${titleOf(lv.L)}</div>
          <div class="xpbar"><i style="width:${(lv.pct * 100).toFixed(1)}%"></i></div>
          <small class="muted">${lv.into} / ${lv.need} XP to level ${lv.L + 1}</small>
        </div>
      </div>
      <div class="avpick" hidden>${AVATARS.map(a => `<button data-av="${a}" class="${a === P.avatar ? 'on' : ''}">${a}</button>`).join('')}</div>
      <p class="perr"></p>
      <div class="pstats">
        <div><b>${P.runs}</b><small>runs</small></div>
        <div><b>${distinct()}</b><small>games tried</small></div>
        <div><b>${P.bests}</b><small>bests set</small></div>
        <div><b>${fmtTime(P.time)}</b><small>played</small></div>
        <div><b>${streak()}🔥</b><small>daily streak</small></div>
        <div><b>${P.topRank ? '#' + P.topRank : '–'}</b><small>best rank</small></div>
      </div>
      ${mg ? `<p class="muted pfav">Most played: <b>${mg.emoji} ${esc(mg.name)}</b> (${most[1]}×)</p>` : ''}
      <h3 class="ah">Backgrounds <span>level up & achievements</span></h3>
      <div class="bgs">${BGS.map(b => { const ok = bgOk(b); return `<button class="bgo${bg().id === b.id ? ' on' : ''}" data-bg="${b.id}" ${ok ? '' : 'disabled'} title="${esc(b.n)}"><i style="background:${b.css}"></i><small>${ok ? esc(b.n) : b.pass ? '🎟️ Pass ' + b.pass : b.ach ? '🔒 ' + esc(A.find(a => a[0] === b.ach)[2]) : '🔒 Lv ' + b.lvl}</small></button>`; }).join('')}</div>
      <h3 class="ah">Skins <span>unlock by levelling up</span></h3>
      <div class="skins">${SKINS.map(k => { const ok = lv.L >= k.lvl && (!k.pass || passHas(k.pass)); return `<button class="sk${skin().id === k.id ? ' on' : ''}" data-sk="${k.id}" ${ok ? '' : 'disabled'} title="${esc(k.n)}${ok ? '' : ' · level ' + k.lvl}"><i style="background:${k.col}">${k.hat}</i><small>${ok ? esc(k.n) : k.pass ? '🎟️ Pass ' + k.pass : '🔒 Lv ' + k.lvl}</small></button>`; }).join('')}</div>
      <p class="muted" style="font-size:12.5px;margin:6px 0 0">Your skin shows up in Gulp and Flap Jelly.</p>
      <div class="cloud"></div>
      <h3 class="ah">Achievements <span>${got}/${A.length}</span></h3>
      <div class="achs">${A.map(a => `<div class="ach ${P.ach[a[0]] ? 'got' : ''}" title="${esc(a[3])}"><span>${P.ach[a[0]] ? a[1] : '🔒'}</span><b>${esc(a[2])}</b><small>${esc(a[3])}</small></div>`).join('')}</div>
    `, 'wide profm');
    const banner = () => w.querySelector('.mcard').style.setProperty('--pbg', bg().css);
    banner();
    w.querySelector('.bgs').onclick = e => { const b = e.target.closest('[data-bg]'); if (!b || b.disabled) return; P.bg = b.dataset.bg; save(); DC.sfx?.pop(1.1); w.querySelectorAll('[data-bg]').forEach(x => x.classList.toggle('on', x === b)); banner(); listeners.forEach(f => f()); };
    w.querySelector('.skins').onclick = e => { const b = e.target.closest('[data-sk]'); if (!b || b.disabled) return; P.skin = b.dataset.sk; save(); DC.sfx?.pop(1.3); w.querySelectorAll('[data-sk]').forEach(x => x.classList.toggle('on', x === b)); };
    const cbox = w.querySelector('.cloud');
    function drawCloud(msg = '') {
      const c = cloudGet();
      cbox.innerHTML = c
        ? `<h3 class="ah">Cloud save <span class="ok">on</span></h3><p class="muted cl">Your progress backs up online. On another phone or PC, open your profile and type this code:</p>
           <div class="code"><b>${c.code}</b><button class="pill" data-c="copy">Copy</button><button class="pill" data-c="sync">Sync now</button></div>
           <p class="muted cl">Last synced ${c.at ? new Date(c.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'never'}. Keep the code private, anyone with it can load your save.</p>`
        : `<h3 class="ah">Cloud save</h3><p class="muted cl">Back up your level, achievements, best scores and Pop Factory online, and get a code to play on any device.</p>
           <button class="big sm" data-c="on">Turn on cloud save</button>`;
      cbox.innerHTML += `<form class="load"><input maxlength="9" placeholder="Have a code? e.g. K7MX2PQA" aria-label="Sync code"><button class="pill">Load</button></form><p class="perr cmsg">${esc(msg)}</p>`;
    }
    drawCloud();
    cbox.onclick = async e => {
      const b = e.target.closest('[data-c]'); if (!b) return; DC.sfx?.ui();
      if (b.dataset.c === 'on') { b.disabled = true; b.textContent = '…'; try { const code = await cloudEnable(); DC.sfx?.win(); confetti(60); drawCloud(`Cloud save is on! Your code: ${code}`); } catch { drawCloud('Could not reach the cloud, try again in a sec.'); } }
      if (b.dataset.c === 'copy') { try { await navigator.clipboard.writeText(cloudGet().code); b.textContent = 'Copied ✓'; } catch {} }
      if (b.dataset.c === 'sync') { b.textContent = '…'; const ok = await cloudPush(); drawCloud(ok ? 'Synced ✓' : 'Sync failed, will retry automatically.'); }
    };
    cbox.onsubmit = async e => {
      e.preventDefault(); const inp = cbox.querySelector('.load input');
      if (!confirm('Load that save? Progress on this device gets replaced by the cloud save.')) return;
      try { await cloudLoad(inp.value); DC.sfx?.win(); drawCloud('Loaded! Reloading…'); setTimeout(() => location.reload(), 700); }
      catch (err) { DC.sfx?.buzz(); drawCloud(err.message || 'Could not load that code'); }
    };
    w.querySelector('.pav').onclick = () => { DC.sfx?.pop(); w.querySelector('.avpick').hidden = !w.querySelector('.avpick').hidden; };
    w.querySelector('.avpick').onclick = e => { const b = e.target.closest('[data-av]'); if (!b) return; DC.sfx?.pop(1.2); P.avatar = b.dataset.av; save(); w.querySelector('.pav').textContent = P.avatar; w.querySelectorAll('[data-av]').forEach(x => x.classList.toggle('on', x === b)); listeners.forEach(f => f()); };
    w.querySelector('.pname').onsubmit = async e => {
      e.preventDefault(); const v = w.querySelector('.pname input').value, err = w.querySelector('.perr');
      if (!window.DRLB) return; const ok = await DRLB.rename(v);
      err.textContent = ok ? 'Name saved on every leaderboard ✓' : 'Letters, numbers, spaces and _ . ! ? - only (max 16).';
      err.classList.toggle('ok', ok); if (ok) { DC.sfx?.ding(); listeners.forEach(f => f()); }
    };
  }
  async function openRecords(fmt) {
    const list = DC.games.filter(g => !g.toy && !g.noLb);
    const draw = rec => list.map(g => {
      const r = rec[g.id];
      return `<button class="rrow" data-id="${g.id}" style="--c:${g.color}"><span class="re">${g.emoji}</span><span class="rn"><b>${esc(g.name)}</b><small>${r ? `${r.n} player${r.n === 1 ? '' : 's'}` : 'No record yet'}</small></span>
        <span class="rv">${r ? `<b>${fmt(r.score, g.unit)}</b><small>👑 ${esc(r.name)}</small>` : '<small>be first</small>'}</span></button>`;
    }).join('');
    const w = modal(`<h2 class="mh">Hall of Fame</h2><p class="muted" style="margin:-4px 0 12px">World record holder of every game, live.</p><div class="rlist">${draw(records)}</div>`, 'wide');
    w.querySelector('.rlist').onclick = e => { const b = e.target.closest('[data-id]'); if (!b) return; const g = DC.games.find(x => x.id === b.dataset.id); DC.sfx?.ui(); if (window.DRLB && !g.toy) DRLB.open(g.href && g.id === 'hush' ? 'hush:normal' : g.id, { game: `${g.emoji} ${g.name}`, unit: g.unit }); };
    const rec = await loadRecords(); if (document.body.contains(w)) w.querySelector('.rlist').innerHTML = draw(rec);
  }

  window.META = {
    P, save, levelOf, titleOf, need, addXP, checkAch, A,
    dailyGame, dailyDone, streak, today,
    onLaunch, onStop, onEnd, onRank, drainQueue,
    isFav, toggleFav, toast: queueToast, confetti,
    loadRecords, get records() { return records; },
    openProfile, openRecords, cloudPush, cloudGet, SKINS, skin, drawHat, BGS, bg, closeModal, onChange: f => listeners.add(f),
    init(o) { if (o.catOf) catOf = o.catOf; drainQueue(); checkAch(); },
  };
})();
