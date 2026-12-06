/* ================= drircade hub ================= */
(() => {
  const $ = s => document.querySelector(s);
  const hub = $('#hub'), play = $('#play'), stage = $('#stage'), over = $('#over');
  let current = null, currentGame = null, overLb = null;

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
  let filter = DC.store.get('filter', 'all');
  if (filter !== 'all' && filter !== 'new' && !CATS.some(c => c.id === filter)) filter = 'all';

  const card = (g, i) => {
    const b = DC.best(g.id);
    return `<a class="card" href="${g.href||'#/play/'+g.id}" style="--c:${g.color};--d:${Math.min(i, 16) * 25}ms" data-id="${g.id}">
        ${g.isNew ? '<span class="newtag">NEW</span>' : ''}
        <span class="art" aria-hidden="true">${g.emoji}</span>
        <span class="meta"><b>${g.name}</b><small>${g.tag}</small></span>
        <span class="best">${g.href ? (g.badge||'Open') : g.toy ? 'Toy' : b == null ? 'New' : '★ ' + fmt(b, g.unit)}</span>
      </a>`;
  };
  const section = (title, icon, blurb, list) => list.length ? `<section class="cat">
      <div class="cathead"><h2><span aria-hidden="true">${icon}</span> ${title}</h2><span class="catn">${list.length}</span>${blurb ? `<p>${blurb}</p>` : ''}</div>
      <div class="grid">${list.map(card).join('')}</div></section>` : '';

  function renderHub() {
    const fresh = DC.games.filter(g => g.isNew);
    const chips = [{ id: 'all', name: 'All', n: DC.games.length }, ...(fresh.length ? [{ id: 'new', name: 'New', n: fresh.length }] : []),
      ...CATS.map(c => ({ id: c.id, name: c.name, n: DC.games.filter(g => catOf(g) === c.id).length }))];
    $('#chips').innerHTML = chips.map(c => `<button class="chip${c.id === filter ? ' on' : ''}" data-f="${c.id}" aria-pressed="${c.id === filter}">${c.name}<i>${c.n}</i></button>`).join('');
    let html = '';
    if (filter === 'all') {
      html += section('New drops', '✨', 'Just added to the arcade.', fresh);
      for (const c of CATS) html += section(c.name, c.icon, c.blurb, DC.games.filter(g => catOf(g) === c.id));
    } else if (filter === 'new') html = section('New drops', '✨', 'Just added to the arcade.', fresh);
    else { const c = CATS.find(x => x.id === filter); html = section(c.name, c.icon, c.blurb, DC.games.filter(g => catOf(g) === c.id)); }
    $('#grid').innerHTML = html;
    $('#count').textContent = DC.games.length;
  }
  $('#chips').addEventListener('click', e => {
    const b = e.target.closest('[data-f]'); if (!b) return;
    DC.audio.get(); DC.sfx.click(1.1); filter = b.dataset.f; DC.store.set('filter', filter); renderHub();
  });

  const ui = {
    score(n) { $('#score').textContent = typeof n === 'number' ? fmt(n, currentGame?.unit) : n; },
    info(html) { $('#info').innerHTML = html; },
    best(v) { $('#bestv').textContent = `★ ${fmt(v, currentGame?.unit)}`; },
    over({ score, prev, isBest, unit, title, msg, lb }) {
      overLb?.stop(); overLb = null; $('#overLb').innerHTML = '';
      if (window.DRLB && !currentGame.toy) overLb = DRLB.mount($('#overLb'), currentGame.id, { limit: 5, unit: currentGame.unit, pending: lb });
      $('#overTitle').textContent = title || (isBest ? 'New best!' : DC.pick(['Nice one', 'So close', 'Again?', 'Not bad']));
      $('#overScore').textContent = fmt(score, unit);
      $('#overBest').textContent = isBest ? (prev == null ? 'First score saved' : `Old best ${fmt(prev, unit)}`) : `Best ${fmt(prev, unit)}`;
      $('#overMsg').textContent = msg || '';
      over.classList.add('on'); over.classList.toggle('best', !!isBest);
      if (isBest) DC.sfx.win();
      setTimeout(() => $('#again').focus(), 50);
    }
  };

  function start(g) {
    if (current) current.stop();
    over.classList.remove('on'); overLb?.stop(); overLb = null;
    $('#lbBtn').hidden = !!g.toy || !window.DRLB;
    currentGame = g;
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
  }
  function route() {
    const m = location.hash.match(/^#\/play\/([\w-]+)/);
    const g = m && DC.games.find(x => x.id === m[1]);
    if (g && g.href) { location.replace(g.href); return; }
    if (g) { hub.hidden = true; play.hidden = false; document.body.classList.add('in-game'); start(g); }
    else {
      if (current) { current.stop(); current = null; }
      overLb?.stop(); overLb = null; window.DRLB?.close();
      hub.hidden = false; play.hidden = true; document.body.classList.remove('in-game', 'wide-game'); document.title = 'drircade';
      renderHub();
    }
  }

  document.addEventListener('pointerdown', () => DC.audio.get(), { once: true });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-ui]'); if (!b) return;
    DC.audio.get(); DC.sfx.ui();
    const a = b.dataset.ui;
    if (a === 'restart' || a === 'again') start(currentGame);
    if (a === 'back') location.hash = '#/';
    if (a === 'lb' && window.DRLB) DRLB.open(currentGame.id, { game: `${currentGame.emoji} ${currentGame.name}`, unit: currentGame.unit });
    if (a === 'how') { $('#howbox').classList.toggle('on'); }
    if (a === 'sound') { DC.opts.sound = !DC.opts.sound; DC.saveOpts(); syncOpts(); }
    if (a === 'shake') { DC.opts.shake = !DC.opts.shake; DC.saveOpts(); syncOpts(); }
    if (a === 'settings') $('#settings').classList.toggle('on');
  });
  $('#grid').addEventListener('pointerover', e => { const c = e.target.closest('.card'); if (c && c !== $('#grid').last) { $('#grid').last = c; if (DC.audio.ctx) DC.sfx.hover(); } });
  $('#grid').addEventListener('click', () => { DC.audio.get(); DC.sfx.pop(); });
  $('#vol').addEventListener('input', e => { DC.opts.volume = +e.target.value; DC.saveOpts(); DC.audio.get(); });
  $('#vol').addEventListener('change', () => DC.sfx.pop());
  function syncOpts() {
    document.querySelectorAll('[data-ui=sound]').forEach(b => { b.textContent = DC.opts.sound ? '🔊' : '🔇'; b.setAttribute('aria-label', DC.opts.sound ? 'Mute' : 'Unmute'); });
    $('#shakeBtn').textContent = DC.opts.shake ? 'Screen shake: on' : 'Screen shake: off';
    $('#vol').value = DC.opts.volume;
    DC.audio.ctx && DC.audio.get();
  }
  addEventListener('keydown', e => {
    if (play.hidden || e.target.closest?.('input,textarea,.drlb-modal')) return;
    if (e.code === 'Escape') { location.hash = '#/'; }
    if (e.code === 'Enter' && over.classList.contains('on')) { e.preventDefault(); start(currentGame); }
  });
  addEventListener('hashchange', route);
  syncOpts(); route();
})();
