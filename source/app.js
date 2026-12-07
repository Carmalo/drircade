/* ================= drircade hub ================= */
(() => {
  const $ = s => document.querySelector(s);
  const hub = $('#hub'), play = $('#play'), stage = $('#stage'), over = $('#over');
  let current = null, currentGame = null, overLb = null, lastResult = null, challenge = null;
  const isLow = id => ['blobpop', 'minepop'].includes(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const fmt = (v, unit) => v == null ? '–' : (unit === 's' ? v.toFixed(2) + 's' : unit === '%' ? v.toFixed(1) + '%' : Math.round(v).toLocaleString());

  const CATS = [
    { id: 'horror', name: 'Horror', icon: '🩸', blurb: 'Lights off, sound on.' },
    { id: 'action', name: 'Action & Missions', icon: '🎯', blurb: 'Heists, platformers and open worlds.' },
    { id: 'vr', name: 'VR', icon: '🥽', blurb: 'Best on Meta Quest, also playable on screen.' },
    { id: 'puzzle', name: 'Brain & Sci-Fi', icon: '🧠', blurb: 'Time loops, gravity and big-brain stuff.' },
    { id: 'arcade', name: 'Arcade', icon: '🕹️', blurb: 'Quick, poppy, one-more-go games.' },
    { id: 'chill', name: 'Toys & Chill', icon: '🧸', blurb: 'No score, just squish.' },
  ];
  const CAT_OF = {
    abattoir: 'horror', hush: 'horror',
    'abattoir-vr': 'vr', 'pulse-blades': 'vr',
    blobpop: 'action', 'palm-heat': 'action', dodge: 'action', float: 'action', 'last-words': 'action',
    squish2048: 'puzzle', minepop: 'puzzle', memory: 'puzzle', colour: 'puzzle', circle: 'puzzle', popchain: 'puzzle', typepop: 'puzzle',
    snake: 'arcade', brickpop: 'arcade', pong: 'arcade', blockdrop: 'arcade', reaction: 'arcade', slice: 'arcade', bubblewrap: 'arcade', jellystack: 'arcade',
    sandbox: 'chill', fidget: 'chill', void: 'chill',
  };
  const catOf = g => g.cat || CAT_OF[g.id] || 'arcade';
  const byId = id => DC.games.find(g => g.id === id);
  META.init({ catOf });

  let filter = DC.store.get('filter', 'all'), query = '';
  if (!['all', 'new', 'fav'].includes(filter) && !CATS.some(c => c.id === filter)) filter = 'all';

  /* ---------- hub rendering ---------- */
  const recBoard = g => g.id === 'hush' ? 'hush:normal' : g.id;
  function wrLine(g) {
    const r = META.records[recBoard(g)]; if (!r || g.toy) return '';
    const u = g.id === 'hush' ? 'time' : g.id === 'palm-heat' ? '$' : g.id === 'last-words' ? 'm' : /abattoir/.test(g.id) ? 'floor' : g.unit;
    return `<span class="wr">👑 ${window.DRLB ? DRLB.fmt(r.score, u) : fmt(r.score, u)} · ${esc(r.name)}</span>`;
  }
  const daily = () => META.dailyGame();
  const card = (g, i) => {
    const b = DC.best(g.id), fav = META.isFav(g.id), isDaily = daily()?.id === g.id;
    return `<a class="card" href="${g.href || '#/play/' + g.id}" style="--c:${g.color};--d:${Math.min(i, 16) * 25}ms" data-id="${g.id}">
        ${isDaily ? '<span class="dailytag">DAILY</span>' : g.isNew ? '<span class="newtag">NEW</span>' : ''}
        <span class="art" aria-hidden="true">${g.emoji}</span>
        <span class="meta"><b>${esc(g.name)}</b><small>${esc(g.tag)}</small>${wrLine(g)}</span>
        <span class="best">${g.href ? (g.badge || 'Open') : g.toy ? 'Toy' : b == null ? '▶ Play' : '★ ' + fmt(b, g.unit)}</span>
        <span class="fav${fav ? ' on' : ''}" role="button" tabindex="0" data-fav="${g.id}" aria-pressed="${fav}" aria-label="${fav ? 'Remove from' : 'Add to'} favourites">💖</span>
      </a>`;
  };
  const section = (title, icon, blurb, list) => list.length ? `<section class="cat">
      <div class="cathead"><h2><span aria-hidden="true">${icon}</span> ${title}</h2><span class="catn">${list.length}</span>${blurb ? `<p>${blurb}</p>` : ''}</div>
      <div class="grid">${list.map(card).join('')}</div></section>` : '';

  function renderProfilePill() {
    const P = META.P, lv = META.levelOf(P.xp);
    $('#pAv').textContent = P.avatar; document.querySelector('.ppill').style.setProperty('--pbgs', META.bg().id === 'night' ? 'var(--panel)' : META.bg().css);
    $('#pName').textContent = window.DRLB ? DRLB.name : 'Player';
    $('#pLv').textContent = `Lv ${lv.L}`;
    $('#pXp').style.width = (lv.pct * 100).toFixed(1) + '%';
    const got = META.A.filter(a => P.ach[a[0]]).length;
    $('#statsline').innerHTML = `<span>⚡ <b>Level ${lv.L}</b> ${META.titleOf(lv.L)}</span><span>🎮 <b>${P.runs}</b> runs</span><span>🏅 <b>${got}</b>/${META.A.length} achievements</span>${META.streak() ? `<span>🔥 <b>${META.streak()}</b> day streak</span>` : ''}`;
  }
  function renderDaily() {
    const g = daily(), el = $('#daily'); if (!g) { el.hidden = true; return; }
    const done = META.dailyDone(), st = META.streak();
    const now = new Date(), mid = new Date(now); mid.setHours(24, 0, 0, 0);
    const left = mid - now, hh = Math.floor(left / 36e5), mm = Math.floor(left % 36e5 / 6e4);
    el.href = '#/play/' + g.id; el.style.setProperty('--c', g.color); el.classList.toggle('done', done);
    el.innerHTML = `<span class="dk">📅 DAILY CHALLENGE</span>
      <h3>${esc(g.name)}</h3><p>${done ? 'Done for today. Come back tomorrow to keep your streak.' : 'Set any score today for bonus XP and keep your streak going.'}</p>
      <div class="drow"><span class="dchip">+${100 + Math.min(100, st * 20)} XP</span><span class="dchip">🔥 ${st} day${st === 1 ? '' : 's'}</span><span class="dchip">⏳ ${hh}h ${mm}m left</span></div>
      <span class="dgo">${done ? '✓ Completed · play again' : '▶ Play now'}</span>
      <span class="dart" aria-hidden="true">${g.emoji}</span>`;
  }
  function renderRecent() {
    const list = META.P.recent.map(byId).filter(Boolean).slice(0, 8), el = $('#recent');
    el.hidden = !list.length || !!query;
    if (!list.length) return;
    el.innerHTML = `<h2>⏪ Continue playing</h2><div class="rrowx">${list.map(g => {
      const b = DC.best(g.id);
      return `<a class="mini" href="${g.href || '#/play/' + g.id}" data-id="${g.id}" style="--c:${g.color}"><span class="me">${g.emoji}</span><span><b>${esc(g.name)}</b><small>${g.href ? (g.badge || 'Open') : g.toy ? 'Toy' : b == null ? 'Not played' : '★ ' + fmt(b, g.unit)}</small></span></a>`;
    }).join('')}</div>`;
  }
  function renderHot() {
    const el = $('#hot'), rec = META.records;
    const list = DC.games.filter(g => !g.toy && rec[recBoard(g)] && rec[recBoard(g)].n > 0).sort((a, b) => rec[recBoard(b)].n - rec[recBoard(a)].n).slice(0, 8);
    el.hidden = list.length < 3 || !!query; if (el.hidden) return;
    el.innerHTML = `<h2>🔥 Hot right now</h2><div class="rrowx">${list.map(g => `<a class="mini" href="${g.href || '#/play/' + g.id}" data-id="${g.id}" style="--c:${g.color}"><span class="me">${g.emoji}</span><span><b>${esc(g.name)}</b><small>👥 ${rec[recBoard(g)].n} players</small></span></a>`).join('')}</div>`;
  }
  function renderHub() {
    const fresh = DC.games.filter(g => g.isNew), favs = DC.games.filter(g => META.isFav(g.id));
    if (filter === 'fav' && !favs.length) filter = 'all';
    const chips = [{ id: 'all', name: 'All', n: DC.games.length }, ...(favs.length ? [{ id: 'fav', name: '💖 Favourites', n: favs.length }] : []),
      ...(fresh.length ? [{ id: 'new', name: 'New', n: fresh.length }] : []),
      ...CATS.map(c => ({ id: c.id, name: c.name, n: DC.games.filter(g => catOf(g) === c.id).length }))];
    $('#chips').innerHTML = chips.map(c => `<button class="chip${c.id === filter ? ' on' : ''}" data-f="${c.id}" aria-pressed="${c.id === filter}">${c.name}<i>${c.n}</i></button>`).join('');
    let html = '';
    const q = query.trim().toLowerCase();
    if (q) {
      const hits = DC.games.filter(g => (g.name + ' ' + g.tag + ' ' + catOf(g) + ' ' + (CATS.find(c => c.id === catOf(g))?.name || '')).toLowerCase().includes(q));
      html = hits.length ? section(`Results for “${esc(query.trim())}”`, '🔎', '', hits) : `<p class="empty">No games match “${esc(query.trim())}”. Try “horror”, “vr” or “pop”.</p>`;
    } else if (filter === 'all') {
      if (favs.length) html += section('Favourites', '💖', '', favs);
      html += section('New drops', '✨', 'Just added to the arcade.', fresh);
      for (const c of CATS) html += section(c.name, c.icon, c.blurb, DC.games.filter(g => catOf(g) === c.id));
    } else if (filter === 'new') html = section('New drops', '✨', 'Just added to the arcade.', fresh);
    else if (filter === 'fav') html = section('Favourites', '💖', 'Your picks.', favs);
    else { const c = CATS.find(x => x.id === filter); html = section(c.name, c.icon, c.blurb, DC.games.filter(g => catOf(g) === c.id)); }
    $('#grid').innerHTML = html;
    $('#count').textContent = DC.games.length;
    $('#q').placeholder = `Search ${DC.games.length} games`;
    renderProfilePill(); renderDaily(); renderRecent(); renderHot();
    $('#spinBtn').hidden = META.P.spinDay === META.today();
  }
  META.onChange(() => { if (!hub.hidden) renderProfilePill(); });
  document.querySelectorAll('.logo .lw').forEach((l, i) => l.style.setProperty('--i', i));

  $('#chips').addEventListener('click', e => {
    const b = e.target.closest('[data-f]'); if (!b) return;
    DC.audio.get(); DC.sfx.click(1.1); filter = b.dataset.f; DC.store.set('filter', filter);
    if (query) { query = ''; $('#q').value = ''; }
    renderHub();
  });
  $('#q').addEventListener('input', e => { query = e.target.value; renderHub(); if (DC.audio.ctx) DC.sfx.tick(1 + Math.random() * .3); });
  $('#q').addEventListener('keydown', e => {
    if (e.key === 'Escape') { query = ''; e.target.value = ''; renderHub(); e.target.blur(); }
    if (e.key === 'Enter') { const c = $('#grid .card'); if (c) c.click(); }
  });

  // favourites, launching standalone games, card tilt
  $('#hub').addEventListener('click', e => {
    const f = e.target.closest('[data-fav]');
    if (f) {
      e.preventDefault(); e.stopPropagation(); DC.audio.get();
      const on = META.toggleFav(f.dataset.fav); on ? DC.sfx.pop(1.3) : DC.sfx.squish(1.2);
      if (on) { const r = f.getBoundingClientRect(); META.confetti(18, r.left + r.width / 2, r.top); }
      renderHub(); return;
    }
    const c = e.target.closest('a[data-id]');
    if (c) { DC.audio.get(); DC.sfx.pop(); const g = byId(c.dataset.id); if (g && g.href) META.onLaunch(g); }
  }, true);
  $('#hub').addEventListener('keydown', e => { const f = e.target.closest?.('[data-fav]'); if (f && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); f.click(); } });
  if (matchMedia('(pointer:fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let tilted = null;
    $('#grid').addEventListener('pointermove', e => {
      const c = e.target.closest('.card'); if (tilted && tilted !== c) { tilted.classList.remove('tilt'); tilted = null; }
      if (!c) return; const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      c.style.setProperty('--rx', (-y * 14).toFixed(1) + 'deg'); c.style.setProperty('--ry', (x * 16).toFixed(1) + 'deg'); c.classList.add('tilt'); tilted = c;
    });
    $('#grid').addEventListener('pointerleave', () => { tilted?.classList.remove('tilt'); tilted = null; });
  }
  $('#grid').addEventListener('pointerover', e => { const c = e.target.closest('.card'); if (c && c !== $('#grid').last) { $('#grid').last = c; if (DC.audio.ctx) DC.sfx.hover(); } });

  /* ---------- surprise me ---------- */
  function surprise() {
    const pool = DC.games.filter(g => !g.toy), pickG = DC.pick(pool), box = $('#spin'), reel = $('#spinreel'), nm = $('#spinname');
    META.P.surprise++; META.save(); META.checkAch();
    box.hidden = false; let n = 0; const steps = 22;
    const tick = () => {
      const g = n >= steps ? pickG : DC.pick(pool);
      reel.textContent = g.emoji; reel.style.setProperty('--c', g.color); nm.textContent = g.name;
      DC.sfx.tick(1 + n / steps);
      if (n >= steps) {
        reel.classList.remove('land'); void reel.offsetWidth; reel.classList.add('land'); DC.sfx.win(); META.confetti(80);
        setTimeout(() => { box.hidden = true; if (pickG.href) { META.onLaunch(pickG); location.href = pickG.href; } else location.hash = '#/play/' + pickG.id; }, 900);
        return;
      }
      n++; setTimeout(tick, 40 + Math.pow(n / steps, 3) * 260);
    };
    tick();
  }

  /* ---------- daily spin wheel ---------- */
  function dailySpin() {
    if (META.P.spinDay === META.today()) return;
    const RT = window.DRROLE?.theme, GOAT = !!RT;
    // players with a role (GOAT, NONSTOP, ...) get a wheel where every slot is 1000 XP, so it's guaranteed
    const PR = GOAT ? Array.from({ length: 8 }, (_, i) => [`${RT.spinXp} XP`, RT.spinXp, i % 2 ? RT.c2 : RT.c1]) : [['25 XP', 25, '#5CC8FF'], ['50 XP', 50, '#5EE07A'], ['100 XP', 100, '#FFD34D'], ['25 XP', 25, '#B98CFF'], ['200 XP', 200, '#FF6FA3'], ['50 XP', 50, '#FF8A4C'], ['75 XP', 75, '#4FD1C5'], ['500 XP', 500, '#FFC81F']];
    const wts = GOAT ? PR.map(() => 1) : [22, 18, 12, 22, 5, 18, 10, 2], tot = wts.reduce((a, b) => a + b);
    let r = Math.random() * tot, pick = 0; while (r > wts[pick]) { r -= wts[pick]; pick++; }
    const w = document.createElement('div'); w.className = 'mmodal'; w.innerHTML = `<div class="mcard"><div class="wheelwrap"><h2 class="mh" style="margin:0">🎡 Daily spin</h2><div class="ptr">🔻</div><canvas width="640" height="640"></canvas><p class="muted res">${GOAT ? (DC.lang === 'pt' ? `${RT.icon} Roda ${RT.label}: ${RT.spinXp} XP garantidos. A rodar…` : `${RT.icon} ${RT.label} spin: ${RT.spinXp} XP guaranteed. Spinning…`) : 'Free XP every day. Spinning…'}</p><button class="big sm" hidden>Collect</button></div></div>`;
    document.body.appendChild(w);
    const cv = w.querySelector('canvas'), x = cv.getContext('2d'), n = PR.length, seg = Math.PI * 2 / n;
    const draw = rot => { x.clearRect(0, 0, 640, 640); x.save(); x.translate(320, 320); x.rotate(rot); for (let i = 0; i < n; i++) { x.fillStyle = PR[i][2]; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 300, i * seg, (i + 1) * seg); x.fill(); x.save(); x.rotate(i * seg + seg / 2); x.fillStyle = '#1A1030'; x.font = '700 38px Fredoka, system-ui'; x.textAlign = 'right'; x.textBaseline = 'middle'; x.fillText(PR[i][0], 270, 0); x.restore(); } x.fillStyle = '#1A1030'; x.beginPath(); x.arc(0, 0, 46, 0, 7); x.fill(); x.fillStyle = '#FFD34D'; x.beginPath(); x.arc(0, 0, 34, 0, 7); x.fill(); x.restore(); x.strokeStyle = '#1A1030'; x.lineWidth = 14; x.beginPath(); x.arc(320, 320, 304, 0, 7); x.stroke(); };
    const final = -Math.PI / 2 - (pick * seg + seg / 2) + Math.PI * 2 * 7, t0 = performance.now(), dur = 4200; let lastSeg = -1;
    const tick = now => { const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 4), rot = final * e; draw(rot); const s = Math.floor(((-rot - Math.PI / 2) % (Math.PI * 2) + Math.PI * 4) % (Math.PI * 2) / seg); if (s !== lastSeg) { lastSeg = s; DC.sfx.tick(1.2 + k); } if (k < 1) requestAnimationFrame(tick); else land(); };
    function land() { const p = PR[pick]; META.P.spinDay = META.today(); META.save(); DC.sfx.win(); META.confetti(90); if (GOAT) { window.DRROLE.voice(); window.DRROLE.rain(40); } w.querySelector('.res').textContent = `You won ${p[0]}!`; const b = w.querySelector('button'); b.hidden = false; b.onclick = () => { META.addXP(p[1]); w.remove(); renderHub(); }; }
    requestAnimationFrame(tick);
  }

  window.DRSPIN = dailySpin;

  /* ---------- game screen ---------- */
  const ui = {
    score(n) { $('#score').textContent = typeof n === 'number' ? fmt(n, currentGame?.unit) : n; },
    info(html) { $('#info').innerHTML = html; },
    best(v) { $('#bestv').textContent = `★ ${fmt(v, currentGame?.unit)}`; },
    over({ score, prev, isBest, unit, title, msg, lb }) {
      overLb?.stop(); overLb = null; $('#overLb').innerHTML = '';
      if (window.DRLB && !currentGame.toy && !currentGame.noLb) overLb = DRLB.mount($('#overLb'), currentGame.id, { limit: 5, unit: currentGame.unit, pending: lb });
      $('#overTitle').textContent = title || (isBest ? 'New best!' : DC.pick(['Nice one', 'So close', 'Again?', 'Not bad']));
      $('#overScore').textContent = fmt(score, unit);
      $('#overBest').textContent = isBest ? (prev == null ? 'First score saved' : `Old best ${fmt(prev, unit)}`) : `Best ${fmt(prev, unit)}`;
      $('#overMsg').textContent = msg || '';
      lastResult = { score, unit, game: currentGame, rank: null }; const lr = lastResult;
      lb?.then(r => { if (r) lr.rank = r.rank; });
      const ch = challenge && challenge.id === currentGame.id ? challenge : null, chEl = $('#chal');
      chEl.className = ''; chEl.textContent = '';
      if (ch && score > 0) { const won = isLow(ch.id) ? score < ch.score : score > ch.score; chEl.className = won ? 'win' : 'lose'; if (ch.cid) window.DRFRIENDS?.done(ch.cid, score, won); chEl.textContent = won ? `🏆 You beat ${ch.name}'s ${fmt(ch.score, unit)}!` : `😤 ${ch.name}'s ${fmt(ch.score, unit)} still stands. Again!`; if (won) { challenge = null; } }
      // XP
      const xp = META.onEnd(currentGame, { score, isBest });
      const b = xp.before, a = xp.after, levelled = a.L > b.L;
      $('#overXp').innerHTML = `<div class="xpbox">${xp.parts.map(p => `<div class="xr"><span>${esc(p[0])}</span><b>+${p[1]}</b></div>`).join('')}
        <div class="xt"><span>${levelled ? `⬆️ Level ${a.L}!` : `Level ${a.L}`}</span><b>+${xp.total} XP</b></div><div class="xpbar"><i style="width:${levelled ? 0 : (b.pct * 100).toFixed(1)}%"></i></div></div>`;
      requestAnimationFrame(() => requestAnimationFrame(() => { const i = $('#overXp .xpbar i'); if (i) i.style.width = (a.pct * 100).toFixed(1) + '%'; }));
      const sim = DC.games.filter(x => x.id !== currentGame.id && !x.toy && catOf(x) === catOf(currentGame)).sort(() => Math.random() - .5).slice(0, 3);
      $('#overNext').innerHTML = sim.length ? `<h4>Try next</h4><div class="nx">${sim.map(x => `<a class="mini" href="${x.href || '#/play/' + x.id}" style="--c:${x.color}"><span class="me">${x.emoji}</span><span><b>${esc(x.name)}</b></span></a>`).join('')}</div>` : '';
      over.classList.add('on'); over.classList.toggle('best', !!isBest);
      if (isBest) { DC.sfx.win(); META.confetti(140); }
      setTimeout(() => $('#again').focus(), 50);
    }
  };

  function start(g) {
    if (current) { current.stop(); META.onStop(); }
    over.classList.remove('on'); overLb?.stop(); overLb = null;
    $('#lbBtn').hidden = !!g.toy || !!g.noLb || !window.DRLB;
    currentGame = g;
    META.onLaunch(g);
    document.body.classList.toggle('wide-game', !!g.wide);
    document.title = `${g.name} · drircade`;
    $('#gname').textContent = `${g.emoji} ${g.name}`;
    $('#score').textContent = g.toy ? '' : '0';
    $('#bestv').textContent = g.toy ? '' : `★ ${fmt(DC.best(g.id), g.unit)}`;
    $('#info').innerHTML = '';
    $('#how').textContent = g.how;
    $('#howbox').classList.add('on');
    clearTimeout(start.t); start.t = setTimeout(() => $('#howbox').classList.remove('on'), 3200);
    stage.innerHTML = '';
    current = DC.makeAPI(g, stage, ui);
    g.create(current);
    if (challenge && challenge.id === g.id) current.info(`<span class="chalbar">⚔️ Challenge: beat ${esc(challenge.name)}'s ${fmt(challenge.score, g.unit)}</span>`);
  }
  function route() {
    const m = location.hash.match(/^#\/play\/([\w-]+)/);
    const g = m && byId(m[1]);
    const q = new URLSearchParams(location.hash.split('?')[1] || '');
    if (g && q.has('c')) { const sc = parseFloat(q.get('c')); if (isFinite(sc) && sc > 0) challenge = { id: g.id, score: sc, cid: /^\d{1,15}$/.test(q.get('cid') || '') ? q.get('cid') : null, name: (q.get('n') || 'A mate').replace(/[^\p{L}\p{N} _.!?-]/gu, '').slice(0, 16) || 'A mate' }; history.replaceState(null, '', '#/play/' + g.id); }
    META.closeModal();
    if (g && g.href) { META.onLaunch(g); location.replace(g.href); return; }
    if (g) { hub.hidden = true; play.hidden = false; document.body.classList.add('in-game'); scrollTo(0, 0); start(g); }
    else {
      if (current) { current.stop(); current = null; META.onStop(); }
      overLb?.stop(); overLb = null; window.DRLB?.close();
      hub.hidden = false; play.hidden = true; document.body.classList.remove('in-game', 'wide-game'); document.title = 'drircade';
      renderHub();
      const y = DC.store.get('scroll', 0); if (y) requestAnimationFrame(() => scrollTo(0, y));
    }
  }
  addEventListener('scroll', () => { if (!hub.hidden) DC.store.set('scroll', scrollY); }, { passive: true });

  function shareCard(r, name) {
    const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), g = r.game;
    const bg = x.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#140E28'); bg.addColorStop(1, '#2A1B5C'); x.fillStyle = bg; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < W; i += 40) for (let j = 0; j < H; j += 40) { x.beginPath(); x.arc(i, j, 3, 0, 7); x.fill(); }
    x.fillStyle = g.color; x.beginPath(); x.roundRect(90, 200, W - 180, 760, 60); x.fill();
    x.fillStyle = 'rgba(0,0,0,.22)'; x.beginPath(); x.roundRect(90, 930, W - 180, 30, [0, 0, 60, 60]); x.fill();
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '700 110px Fredoka, system-ui'; { const w1 = x.measureText('dri').width, w2 = x.measureText('rcade').width, x0 = W / 2 - (w1 + w2) / 2; x.textAlign = 'left'; x.fillStyle = '#FFD34D'; x.fillText('dri', x0, 110); x.fillStyle = '#FF6FA3'; x.fillText('rcade', x0 + w1, 110); x.textAlign = 'center'; }
    x.font = '230px system-ui'; x.fillText(g.emoji, W / 2, 400);
    x.fillStyle = '#1A1030'; x.font = '700 76px Fredoka, system-ui'; x.fillText(g.name, W / 2, 590);
    x.font = '700 170px Fredoka, system-ui'; x.fillText(fmt(r.score, r.unit), W / 2, 740);
    x.font = '600 50px Fredoka, system-ui'; x.fillStyle = 'rgba(26,16,48,.75)'; x.fillText(r.rank ? `#${r.rank} in the world` : `by ${name}`, W / 2, 870);
    x.fillStyle = '#fff'; x.font = '700 64px Fredoka, system-ui'; x.fillText('Can you beat me?', W / 2, 1090);
    x.fillStyle = '#A99CD6'; x.font = '500 40px Fredoka, system-ui'; x.fillText(location.host || 'drircade.netlify.app', W / 2, 1180);
    return new Promise(res => c.toBlob(res, 'image/png'));
  }
  async function share() {
    const r = lastResult; if (!r) return;
    const name = window.DRLB ? DRLB.name : 'A mate';
    const url = `${location.origin}${location.pathname}#/play/${r.game.id}${r.score > 0 ? `?c=${encodeURIComponent(r.score)}&n=${encodeURIComponent(name)}` : ''}`;
    const text = `I got ${fmt(r.score, r.unit)} in ${r.game.name} on drircade. Beat me 👉`;
    try {
      const blob = await shareCard(r, name), file = blob && new File([blob], `drircade-${r.game.id}.png`, { type: 'image/png' });
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: `${text} ${url}` }); return; }
      if (navigator.share) { await navigator.share({ title: 'drircade', text, url }); return; }
      await navigator.clipboard.writeText(`${text} ${url}`).catch(() => {});
      if (blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `drircade-${r.game.id}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
      META.toast('📋', 'Challenge link copied', 'Card image downloaded too');
    } catch {}
  }

  /* ---------- PWA install ---------- */
  let deferred = null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; $('#installBtn').hidden = false; $('#installBtn2').hidden = false; });
  addEventListener('appinstalled', () => { $('#installBtn').hidden = true; $('#installBtn2').hidden = true; META.toast('📲', 'Installed', 'drircade is on your home screen'); });
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));

  document.addEventListener('pointerdown', () => DC.audio.get(), { once: true });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-ui]'); if (!b) return;
    DC.audio.get(); DC.sfx.ui();
    const a = b.dataset.ui;
    if (a === 'restart' || a === 'again') start(currentGame);
    if (a === 'back') location.hash = '#/';
    if (a === 'how') { $('#howbox').classList.toggle('on'); }
    if (a === 'sound') { DC.opts.sound = !DC.opts.sound; DC.saveOpts(); syncOpts(); }
    if (a === 'shake') { DC.opts.shake = !DC.opts.shake; DC.saveOpts(); syncOpts(); }
    if (a === 'settings') $('#settings').classList.toggle('on');
    if (a === 'lb' && window.DRLB) DRLB.open(currentGame.id, { game: `${currentGame.emoji} ${currentGame.name}`, unit: currentGame.unit });
    if (a === 'profile') META.openProfile();
    if (a === 'records') META.openRecords((v, u) => window.DRLB ? DRLB.fmt(v, u) : fmt(v, u));
    if (a === 'surprise') surprise();
    if (a === 'spin') dailySpin();
    if (a === 'lang') DC.setLang(DC.lang === 'pt' ? 'en' : 'pt');
    if (a === 'share') (window.DRFRIENDS ? DRFRIENDS.pick(lastResult, share) : share());
    if (a === 'fullscreen') { const d = document; if (d.fullscreenElement) d.exitFullscreen?.(); else d.documentElement.requestFullscreen?.().catch(() => {}); }
    if (a === 'install' && deferred) { deferred.prompt(); deferred = null; }
  });
  $('#vol').addEventListener('input', e => { DC.opts.volume = +e.target.value; DC.saveOpts(); DC.audio.get(); });
  $('#vol').addEventListener('change', () => DC.sfx.pop());
  function syncOpts() {
    document.querySelectorAll('[data-ui=sound]').forEach(b => { b.textContent = DC.opts.sound ? '🔊' : '🔇'; b.setAttribute('aria-label', DC.opts.sound ? 'Mute' : 'Unmute'); });
    $('#shakeBtn').textContent = DC.opts.shake ? 'Screen shake: on' : 'Screen shake: off';
    $('#vol').value = DC.opts.volume;
    DC.audio.ctx && DC.audio.get();
  }
  addEventListener('keydown', e => {
    if (e.target.closest?.('input,textarea,.drlb-modal,.mmodal')) return;
    if (play.hidden) {
      if (e.key === '/' && !document.querySelector('.mmodal')) { e.preventDefault(); $('#q').focus(); }
      return;
    }
    if (e.code === 'Escape') { location.hash = '#/'; }
    if (e.code === 'Enter' && over.classList.contains('on')) { e.preventDefault(); start(currentGame); }
  });
  addEventListener('hashchange', route);
  addEventListener('pagehide', () => META.onStop());
  document.addEventListener('visibilitychange', () => { if (!document.hidden && hub.hidden === false) { META.drainQueue(); renderHub(); } });
  setInterval(() => { if (!hub.hidden) renderDaily(); }, 60000);
  $('#langBtn').textContent = DC.lang === 'pt' ? '🇬🇧 EN' : '🇵🇹 PT'; $('#langBtn').title = DC.lang === 'pt' ? 'Switch to English' : 'Mudar para Português';
  syncOpts(); route();
  META.loadRecords().then(() => { if (!hub.hidden) renderHub(); });
})();
