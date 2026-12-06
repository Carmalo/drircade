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
  const titleOf = L => TITLES.filter(t => L >= t[0]).pop()[1];

  /* ---------- achievements ---------- */
  let catOf = g => g.cat || 'arcade';
  const scored = () => DC.games.filter(g => !g.toy && !g.href);
  const distinct = () => Object.keys(P.played).length;
  const A = [
    ['first', '🎮', 'Insert coin', 'Finish your first run', () => P.runs >= 1],
    ['runs10', '🔁', 'One more go', 'Finish 10 runs', () => P.runs >= 10],
    ['runs50', '🕹️', 'Regular', 'Finish 50 runs', () => P.runs >= 50],
    ['runs200', '💯', 'No life', 'Finish 200 runs', () => P.runs >= 200],
    ['try5', '🧭', 'Explorer', 'Play 5 different games', () => distinct() >= 5],
    ['try15', '🗺️', 'Tourist', 'Play 15 different games', () => distinct() >= 15],
    ['tryall', '🌍', 'Completionist', 'Play every game in the arcade', () => DC.games.filter(g => !g.toy).every(g => P.played[g.id])],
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
  function dailyGame() { const list = scored(); return list.length ? list[hash('drircade' + today()) % list.length] : null; }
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
      <h3 class="ah">Achievements <span>${got}/${A.length}</span></h3>
      <div class="achs">${A.map(a => `<div class="ach ${P.ach[a[0]] ? 'got' : ''}" title="${esc(a[3])}"><span>${P.ach[a[0]] ? a[1] : '🔒'}</span><b>${esc(a[2])}</b><small>${esc(a[3])}</small></div>`).join('')}</div>
    `, 'wide');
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
    const list = DC.games.filter(g => !g.toy);
    const draw = rec => list.map(g => {
      const r = rec[g.id];
      return `<button class="rrow" data-id="${g.id}" style="--c:${g.color}"><span class="re">${g.emoji}</span><span class="rn"><b>${esc(g.name)}</b><small>${r ? `${r.n} player${r.n === 1 ? '' : 's'}` : 'No record yet'}</small></span>
        <span class="rv">${r ? `<b>${fmt(r.score, g.unit)}</b><small>👑 ${esc(r.name)}</small>` : '<small>be first</small>'}</span></button>`;
    }).join('');
    const w = modal(`<h2 class="mh">👑 Hall of Fame</h2><p class="muted" style="margin:-4px 0 12px">World record holder of every game, live.</p><div class="rlist">${draw(records)}</div>`, 'wide');
    w.querySelector('.rlist').onclick = e => { const b = e.target.closest('[data-id]'); if (!b) return; const g = DC.games.find(x => x.id === b.dataset.id); DC.sfx?.ui(); if (window.DRLB && !g.toy) DRLB.open(g.href && g.id === 'hush' ? 'hush:normal' : g.id, { game: `${g.emoji} ${g.name}`, unit: g.unit }); };
    const rec = await loadRecords(); if (document.body.contains(w)) w.querySelector('.rlist').innerHTML = draw(rec);
  }

  window.META = {
    P, save, levelOf, titleOf, need, addXP, checkAch, A,
    dailyGame, dailyDone, streak, today,
    onLaunch, onStop, onEnd, onRank, drainQueue,
    isFav, toggleFav, toast: queueToast, confetti,
    loadRecords, get records() { return records; },
    openProfile, openRecords, closeModal, onChange: f => listeners.add(f),
    init(o) { if (o.catOf) catOf = o.catOf; drainQueue(); checkAch(); },
  };
})();
