/* ================= drircade hub ================= */
(() => {
  const $ = s => document.querySelector(s);
  const hub = $('#hub'), play = $('#play'), stage = $('#stage'), over = $('#over');
  let current = null, currentGame = null;

  const fmt = (v, unit) => v == null ? '–' : (unit === 's' ? v.toFixed(2) + 's' : unit === '%' ? v.toFixed(1) + '%' : Math.round(v).toLocaleString());

  function renderHub() {
    $('#grid').innerHTML = DC.games.map((g, i) => {
      const b = DC.best(g.id);
      return `<a class="card" href="${g.href||'#/play/'+g.id}" style="--c:${g.color};--d:${i * 25}ms" data-id="${g.id}">
        <span class="art" aria-hidden="true">${g.emoji}</span>
        <span class="meta"><b>${g.name}</b><small>${g.tag}</small></span>
        <span class="best">${g.href ? (g.badge||'Open') : g.toy ? 'Toy' : b == null ? 'New' : '★ ' + fmt(b, g.unit)}</span>
      </a>`;
    }).join('');
    $('#count').textContent = DC.games.length;
  }

  const ui = {
    score(n) { $('#score').textContent = typeof n === 'number' ? fmt(n, currentGame?.unit) : n; },
    info(html) { $('#info').innerHTML = html; },
    best(v) { $('#bestv').textContent = `★ ${fmt(v, currentGame?.unit)}`; },
    over({ score, prev, isBest, unit, title, msg }) {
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
    over.classList.remove('on');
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
    if (play.hidden) return;
    if (e.code === 'Escape') { location.hash = '#/'; }
    if (e.code === 'Enter' && over.classList.contains('on')) { e.preventDefault(); start(currentGame); }
  });
  addEventListener('hashchange', route);
  syncOpts(); route();
})();
