/* ================= drircade friends + friend challenges =================
   Everyone gets a 6-character friend code (Supabase drc_friend_codes, tied to the leaderboard
   player id, so it follows a cloud save). Adding a code sends a request; when the other player
   accepts, you're friends. The Challenge button after a game sends your score to a friend
   (drc_challenges); it shows up in their Friends tab, and their result comes back to you.
   Other players only ever see friend codes, never anyone's player id. */
(() => {
  const $ = s => document.querySelector(s);
  const S = DC.store, pt = DC.lang === 'pt', L = (en, p) => pt ? p : en;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const API = 'https://nuddbldodhammkjwtsyo.supabase.co/rest/v1', KEY = 'sb_publishable_MZ-br375lNHLO0xjQw1hfg_omU0CZG_';
  const HEX = /^#[0-9a-f]{6}$/i;
  const byId = id => DC.games.find(g => g.id === id);
  const isLow = id => ['blobpop', 'minepop'].includes(id);
  const fmt = (v, unit) => v == null ? '–' : (unit === 's' ? v.toFixed(2) + 's' : unit === '%' ? v.toFixed(1) + '%' : Math.round(v).toLocaleString());
  const ago = t => { const s = (Date.now() - new Date(t)) / 1000; if (s < 300) return L('online', 'online'); if (s < 3600) return L(`${Math.round(s / 60)}m ago`, `há ${Math.round(s / 60)}m`); if (s < 86400) return L(`${Math.round(s / 3600)}h ago`, `há ${Math.round(s / 3600)}h`); return L(`${Math.round(s / 86400)}d ago`, `há ${Math.round(s / 86400)}d`); };

  const ROBOT = navigator.webdriver || /bot|crawl|spider|slurp|headless|lighthouse|inspectiontool|preview/i.test(navigator.userAgent); // crawlers and automated test browsers never create players
  async function rpc(fn, body) {
    if (!window.DRLB || ROBOT) throw new Error('offline');
    const r = await fetch(`${API}/rpc/${fn}`, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ p_player: DRLB.player }, body || {})) });
    if (!r.ok) throw new Error('rpc ' + r.status);
    const t = await r.text(); return t ? JSON.parse(t) : null;
  }

  let code = S.get('fcode', null), friends = [], inbox = [], loaded = false;
  const seen = Object.assign({ req: [], ch: [], res: [] }, S.get('fseen', {}));
  const saveSeen = () => S.set('fseen', seen);

  /* ---------- styles ---------- */
  const st = document.createElement('style');
  st.textContent = `
.fbtn{position:relative}
.fbadge{position:absolute;top:-7px;right:-7px;min-width:22px;height:22px;padding:0 6px;border-radius:999px;background:#FF5C6C;color:#fff;font-size:12px;font-weight:700;display:grid;place-items:center;box-shadow:0 2px 0 #0D0820;animation:pop .35s}
.fr-code{display:flex;align-items:center;gap:10px;flex-wrap:wrap;background:var(--line);border-radius:18px;padding:12px 14px;margin:0 0 6px}
.fr-code .cd{font:700 30px/1 Fredoka,system-ui,sans-serif;letter-spacing:.18em;color:#FFD34D;flex:1;min-width:150px}
.fr-add{display:flex;gap:8px;margin:0 0 4px}
.fr-add input{flex:1;min-width:0;font:700 18px Fredoka,system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;background:rgba(0,0,0,.25);color:inherit;border:2px solid var(--line);border-radius:14px;padding:10px 12px}
.fr-add input:focus{outline:none;border-color:#FFD34D}
.fr-msg{min-height:20px;font-size:14px;font-weight:600;margin:4px 0 0}
.fr-msg.ok{color:#5EE07A}.fr-msg.bad{color:#FF8A8A}
.fr-list{display:grid;gap:8px;margin:0;padding:0;list-style:none}
.fr-row{display:flex;align-items:center;gap:10px;background:rgba(255,255,255,.05);border-radius:16px;padding:10px 12px}
.fr-row .who{flex:1;min-width:0}
.fr-row .who b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.fr-row .who small{color:var(--muted);font-size:13px}
.fr-row .ge{font-size:28px;width:40px;height:40px;display:grid;place-items:center;border-radius:12px;background:var(--c,#2A1B5C);flex:none}
.fr-row .dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:#5EE07A;margin-right:5px;vertical-align:1px}
.fr-row .pill,.fr-row .big{margin:0;flex:none}
.fr-row .pill{padding:7px 12px}
.fr-rb{font-style:normal;font-size:10.5px;font-weight:700;letter-spacing:.06em;color:#1A1030;background:var(--rc,#FFD34D);border-radius:999px;padding:1px 6px;margin-left:4px;vertical-align:1px}
.fr-chip{font-size:12px;font-weight:700;border-radius:999px;padding:4px 10px;flex:none}
.fr-chip.won{background:rgba(94,224,122,.18);color:#5EE07A}.fr-chip.lost{background:rgba(255,92,108,.18);color:#FF8A8A}.fr-chip.wait{background:rgba(255,255,255,.08);color:var(--muted)}
.fr-new{box-shadow:inset 0 0 0 2px #FFD34D}
.fr-empty{color:var(--muted);font-size:14px;margin:0}
.fr-x{width:34px;height:34px;border-radius:10px;border:0;background:var(--line);color:inherit;font-weight:700;flex:none}
.fr-x.sure{background:#FF5C6C;color:#fff;width:auto;padding:0 10px}
.fr-sc{text-align:center;margin:0 0 14px}
.fr-sc .ge{font-size:46px}
.fr-sc b{display:block;font:700 34px/1.1 Fredoka,system-ui,sans-serif;color:#FFD34D}`;
  document.head.appendChild(st);

  /* ---------- hero button ---------- */
  const hb = document.createElement('button');
  hb.className = 'pill hb fbtn'; hb.id = 'friendsBtn'; hb.innerHTML = `👥 ${L('Friends', 'Amigos')}<span class="fbadge" hidden></span>`;
  hb.addEventListener('click', () => { DC.sfx.ui(); openFriends(); });
  document.querySelector('[data-ui="records"].hb')?.after(hb);

  function counts() {
    const req = friends.filter(f => f.status === 'incoming' && !seen.req.includes(f.code)).length;
    const ch = inbox.filter(c => c.dir === 'in' && c.won !== true && c.reply_score == null && !seen.ch.includes(c.id)).length;
    const res = inbox.filter(c => c.dir === 'out' && c.replied_at && !seen.res.includes(c.id)).length;
    return { req, ch, res, all: req + ch + res };
  }
  function badge() {
    const n = counts().all, b = hb.querySelector('.fbadge');
    b.hidden = !n; b.textContent = n > 9 ? '9+' : n;
  }

  /* ---------- sync with the server ---------- */
  let notified = new Set(S.get('fnoted', []));
  async function refresh(quiet) {
    if (!window.DRLB) return;
    try {
      const c = await rpc('drc_my_code', { p_name: DRLB.name });
      if (c) { code = c; S.set('fcode', c); }
      const [fl, ib] = await Promise.all([rpc('drc_friends_list'), rpc('drc_challenge_inbox')]);
      friends = Array.isArray(fl) ? fl : []; inbox = Array.isArray(ib) ? ib : []; loaded = true;
    } catch { return; }
    badge();
    if (!quiet) toastNew();
    if ($('.mmodal .fr-root')) renderFriends($('.mmodal .fr-root'));
  }
  function toastNew() {
    // one toast per new thing, never repeated
    for (const f of friends) if (f.status === 'incoming' && !notified.has('r' + f.code)) { notified.add('r' + f.code); META.toast('👥', L('Friend request', 'Pedido de amizade'), L(`${f.name} wants to be friends`, `${f.name} quer ser teu amigo`)); }
    for (const c of inbox) {
      const g = byId(c.game); if (!g) continue;
      if (c.dir === 'in' && c.reply_score == null && !notified.has('c' + c.id)) { notified.add('c' + c.id); META.toast('⚔️', L(`${c.other_name} challenged you`, `${c.other_name} desafiou-te`), L(`Beat ${fmt(c.score, g.unit)} in ${g.name}`, `Bate ${fmt(c.score, g.unit)} em ${g.name}`)); }
      if (c.dir === 'out' && c.replied_at && !notified.has('o' + c.id + (c.won ? 'w' : 'l'))) { notified.add('o' + c.id + (c.won ? 'w' : 'l')); META.toast(c.won ? '😤' : '🏆', c.won ? L(`${c.other_name} beat you`, `${c.other_name} bateu-te`) : L(`${c.other_name} couldn't beat you`, `${c.other_name} não te bateu`), `${g.name}: ${fmt(c.reply_score, g.unit)} vs ${fmt(c.score, g.unit)}`); }
    }
    S.set('fnoted', [...notified].slice(-300));
  }

  /* ---------- Friends window ---------- */
  function roleBadge(f) {
    if (!f.role) return '';
    const c = HEX.test(f.role_c1 || '') ? f.role_c1 : '#FFD34D';
    return ` <i class="fr-rb" style="--rc:${c}">${esc((f.role_icon || '⭐') + ' ' + (f.role_label || f.role).toUpperCase())}</i>`;
  }
  function chRow(c) {
    const g = byId(c.game); if (!g) return '';
    const u = g.unit, isNew = c.dir === 'in' ? !seen.ch.includes(c.id) && c.reply_score == null : c.replied_at && !seen.res.includes(c.id);
    let right;
    if (c.dir === 'in') {
      right = c.won === true ? `<span class="fr-chip won">${L('Beaten', 'Batido')} · ${fmt(c.reply_score, u)}</span>`
        : `<button class="big sm" data-play="${c.id}">${c.reply_score != null ? L('Retry', 'Outra vez') : L('Play', 'Jogar')}</button>`;
    } else {
      right = c.replied_at == null ? `<span class="fr-chip wait">${L('Waiting…', 'À espera…')}</span>`
        : c.won ? `<span class="fr-chip lost">${L('They won', 'Ganhou')} · ${fmt(c.reply_score, u)}</span>`
        : `<span class="fr-chip won">${L('You held', 'Aguentaste')} · ${fmt(c.reply_score, u)}</span>`;
    }
    const line = c.dir === 'in' ? L(`${esc(c.other_name)} challenged you: beat ${fmt(c.score, u)}`, `${esc(c.other_name)} desafiou-te: bate ${fmt(c.score, u)}`)
      : L(`You challenged ${esc(c.other_name)}: ${fmt(c.score, u)}`, `Desafiaste ${esc(c.other_name)}: ${fmt(c.score, u)}`);
    return `<li class="fr-row${isNew ? ' fr-new' : ''}"><span class="ge" style="--c:${esc(g.color || '#2A1B5C')}">${g.emoji}</span><span class="who"><b>${esc(g.name)}</b><small>${line} · ${ago(c.created_at).replace('online', L('just now', 'agora'))}</small></span>${right}</li>`;
  }
  function renderFriends(root) {
    const inc = friends.filter(f => f.status === 'incoming'), out = friends.filter(f => f.status === 'outgoing'), fr = friends.filter(f => f.status === 'friend');
    const chIn = inbox.filter(c => c.dir === 'in' && byId(c.game)), chOut = inbox.filter(c => c.dir === 'out' && byId(c.game));
    const val = root.querySelector('#frIn')?.value || '', msg = root.querySelector('.fr-msg')?.outerHTML || '<p class="fr-msg"></p>';
    root.innerHTML = `
      <h3 class="ah" style="margin-top:0">${L('Your friend code', 'O teu código de amigo')}</h3>
      <div class="fr-code"><span class="cd">${code ? esc(code) : '······'}</span><button class="pill" data-f="copy">📋 ${L('Copy', 'Copiar')}</button>${navigator.share ? `<button class="pill" data-f="sharecode">📤 ${L('Share', 'Partilhar')}</button>` : ''}</div>
      <h3 class="ah">${L('Add a friend', 'Adicionar amigo')}</h3>
      <form class="fr-add" data-f="add"><input id="frIn" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="${L('Their code', 'Código deles')}" aria-label="${L('Friend code', 'Código de amigo')}" value="${esc(val)}"><button class="big sm" type="submit">${L('Add', 'Adicionar')}</button></form>
      ${msg}
      ${inc.length ? `<h3 class="ah">${L('Friend requests', 'Pedidos de amizade')} <span>${inc.length}</span></h3><ul class="fr-list">${inc.map(f => `<li class="fr-row fr-new"><span class="who"><b>${esc(f.name)}${roleBadge(f)}</b><small>${L('wants to be friends', 'quer ser teu amigo')}</small></span><button class="big sm" data-acc="${esc(f.code)}">${L('Accept', 'Aceitar')}</button><button class="fr-x" data-dec="${esc(f.code)}" aria-label="${L('Decline', 'Recusar')}">✕</button></li>`).join('')}</ul>` : ''}
      <h3 class="ah">${L('Challenges', 'Desafios')} ${chIn.length + chOut.length ? `<span>${chIn.length + chOut.length}</span>` : ''}</h3>
      ${chIn.length + chOut.length ? `<ul class="fr-list">${[...chIn, ...chOut].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).map(chRow).join('')}</ul>`
        : `<p class="fr-empty">${L('No challenges yet. Finish a game and hit ⚔️ Challenge to send your score to a friend.', 'Ainda sem desafios. Acaba um jogo e carrega em ⚔️ Desafio para mandar a tua pontuação a um amigo.')}</p>`}
      <h3 class="ah">${L('Friends', 'Amigos')} <span>${fr.length}</span></h3>
      ${fr.length ? `<ul class="fr-list">${fr.map(f => { const on = (Date.now() - new Date(f.last_seen)) < 3e5; return `<li class="fr-row"><span class="who"><b>${esc(f.name)}${roleBadge(f)}</b><small>${on ? '<span class="dot"></span>' : ''}${ago(f.last_seen)} · ${esc(f.code)}</small></span><button class="fr-x" data-rm="${esc(f.code)}" aria-label="${L('Remove', 'Remover')}">✕</button></li>`; }).join('')}</ul>`
        : `<p class="fr-empty">${L('No friends yet. Send someone your code, or type theirs above.', 'Ainda sem amigos. Manda o teu código a alguém, ou escreve o deles em cima.')}</p>`}
      ${out.length ? `<p class="fr-empty" style="margin-top:10px">${L('Waiting for', 'À espera de')}: ${out.map(f => esc(f.name)).join(', ')}</p>` : ''}`;
  }
  function setMsg(root, t, ok) { const m = root.querySelector('.fr-msg'); if (m) { m.textContent = t; m.className = 'fr-msg ' + (ok ? 'ok' : 'bad'); } }
  function markSeen() {
    for (const f of friends) if (f.status === 'incoming' && !seen.req.includes(f.code)) seen.req.push(f.code);
    for (const c of inbox) { if (c.dir === 'in' && !seen.ch.includes(c.id)) seen.ch.push(c.id); if (c.dir === 'out' && c.replied_at && !seen.res.includes(c.id)) seen.res.push(c.id); }
    for (const k of ['req', 'ch', 'res']) seen[k] = seen[k].slice(-300);
    saveSeen(); badge();
  }
  function openFriends() {
    META.closeModal(); DC.audio.get();
    const w = document.createElement('div'); w.className = 'mmodal'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', L('Friends', 'Amigos'));
    w.innerHTML = `<div class="mcard wide"><button class="mx" aria-label="Close">✕</button><h2 style="margin:0 0 14px">${L('Friends', 'Amigos')}</h2><div class="fr-root"></div></div>`;
    document.body.appendChild(w); document.body.classList.add('modal-open');
    const root = w.querySelector('.fr-root');
    if (loaded) renderFriends(root); else root.innerHTML = `<p class="fr-empty">${L('Loading…', 'A carregar…')}</p>`;
    refresh(true).then(() => { renderFriends(root); setTimeout(markSeen, 1200); });
    w.addEventListener('submit', async e => {
      e.preventDefault();
      const inp = root.querySelector('#frIn'), c = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (c.length !== 6) { setMsg(root, L('Codes are 6 characters', 'Os códigos têm 6 caracteres'), false); DC.sfx.squish(.8); return; }
      try {
        const r = await rpc('drc_friend_add', { p_code: c });
        const M = {
          requested: [L('Request sent! They need to accept it.', 'Pedido enviado! Têm de aceitar.'), 1],
          friends: [L('You’re friends now!', 'Já são amigos!'), 1],
          already: [L('Already friends', 'Já são amigos'), 1],
          self: [L('That’s your own code lol', 'Esse é o teu código lol'), 0],
          notfound: [L('No player with that code', 'Nenhum jogador com esse código'), 0],
          limit: [L('Too many requests today, try tomorrow', 'Demasiados pedidos hoje, tenta amanhã'), 0],
          full: [L('Friend list is full (100)', 'Lista de amigos cheia (100)'), 0],
          nocode: [L('Play one scored game first', 'Joga primeiro um jogo com pontuação'), 0],
        }[r] || [L('Something went wrong', 'Algo correu mal'), 0];
        if (M[1]) { inp.value = ''; DC.sfx.pop(1.2); if (r === 'friends') META.confetti(60); } else DC.sfx.squish(.8);
        await refresh(true); setMsg(root, M[0], M[1]);
      } catch { setMsg(root, L('Offline? Try again', 'Sem net? Tenta outra vez'), false); }
    });
    w.addEventListener('input', e => { if (e.target.id === 'frIn') e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); });
    w.addEventListener('click', async e => {
      if (e.target === w || e.target.closest('.mx')) { DC.sfx.ui(); META.closeModal(); return; }
      const t = e.target.closest('button'); if (!t) return;
      const f = t.dataset.f;
      if (f === 'copy' && code) { navigator.clipboard?.writeText(code).catch(() => {}); META.toast('📋', L('Code copied', 'Código copiado'), code); DC.sfx.pop(1.3); return; }
      if (f === 'sharecode' && code) { navigator.share({ text: L(`Add me on drircade! My friend code: ${code}`, `Adiciona-me no drircade! O meu código: ${code}`), url: location.origin + location.pathname }).catch(() => {}); return; }
      try {
        if (t.dataset.acc) { await rpc('drc_friend_respond', { p_code: t.dataset.acc, p_accept: true }); DC.sfx.win(); META.confetti(60); await refresh(true); markSeen(); return; }
        if (t.dataset.dec) { await rpc('drc_friend_respond', { p_code: t.dataset.dec, p_accept: false }); DC.sfx.squish(1); await refresh(true); return; }
        if (t.dataset.rm) {
          if (!t.classList.contains('sure')) { t.classList.add('sure'); t.textContent = L('Remove?', 'Remover?'); setTimeout(() => { if (t.isConnected) { t.classList.remove('sure'); t.textContent = '✕'; } }, 3000); return; }
          await rpc('drc_friend_remove', { p_code: t.dataset.rm }); DC.sfx.squish(1); await refresh(true); return;
        }
      } catch { META.toast('⚠️', L('Offline?', 'Sem net?'), L('Try again in a sec', 'Tenta daqui a pouco')); }
      if (t.dataset.play) {
        const c = inbox.find(x => String(x.id) === t.dataset.play), g = c && byId(c.game); if (!g) return;
        META.closeModal(); DC.sfx.ui();
        location.hash = `#/play/${g.id}?c=${encodeURIComponent(c.score)}&n=${encodeURIComponent(c.other_name)}&cid=${c.id}`;
      }
    });
    setTimeout(() => w.querySelector('.mx').focus(), 30);
  }

  /* ---------- Challenge button after a game ---------- */
  function pick(r, shareLink) {
    const fr = friends.filter(f => f.status === 'friend');
    if (!r || !(r.score > 0) || !r.game || r.game.toy || r.game.href || r.game.noLb) return shareLink();
    META.closeModal();
    const g = r.game, w = document.createElement('div'); w.className = 'mmodal'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', L('Challenge', 'Desafio'));
    w.innerHTML = `<div class="mcard"><button class="mx" aria-label="Close">✕</button><h2 style="margin:0 0 12px">${L('Challenge', 'Desafio')}</h2>
      <div class="fr-sc"><span class="ge">${g.emoji}</span><b>${fmt(r.score, r.unit)}</b><small class="muted">${esc(g.name)}</small></div>
      ${fr.length ? `<h3 class="ah" style="margin-top:0">${L('Send to a friend', 'Mandar a um amigo')}</h3><ul class="fr-list">${fr.map(f => `<li class="fr-row"><span class="who"><b>${esc(f.name)}${roleBadge(f)}</b><small>${(Date.now() - new Date(f.last_seen)) < 3e5 ? '<span class="dot"></span>' : ''}${ago(f.last_seen)}</small></span><button class="big sm" data-send="${esc(f.code)}">${L('Send', 'Mandar')}</button></li>`).join('')}</ul>`
        : `<p class="fr-empty">${L('Add friends with their code to challenge them right here.', 'Adiciona amigos com o código deles para os desafiar aqui.')}</p><button class="pill" data-open style="margin-top:10px;width:100%">👥 ${L('Open Friends', 'Abrir Amigos')}</button>`}
      <button class="pill" data-link style="margin-top:12px;width:100%">🔗 ${L('Share a link instead', 'Partilhar link')}</button></div>`;
    document.body.appendChild(w); document.body.classList.add('modal-open');
    w.addEventListener('click', async e => {
      if (e.target === w || e.target.closest('.mx')) { DC.sfx.ui(); META.closeModal(); return; }
      if (e.target.closest('[data-open]')) { openFriends(); return; }
      if (e.target.closest('[data-link]')) { META.closeModal(); shareLink(); return; }
      const b = e.target.closest('[data-send]'); if (!b || b.disabled) return;
      b.disabled = true;
      try {
        const res = await rpc('drc_challenge_send', { p_code: b.dataset.send, p_game: g.id, p_score: r.score });
        if (res === 'sent') { b.textContent = '✓ ' + L('Sent', 'Enviado'); DC.sfx.pop(1.3); refresh(true); return; }
        b.textContent = res === 'limit' ? L('Limit today', 'Limite hoje') : L('Failed', 'Falhou');
      } catch { b.textContent = L('Offline?', 'Sem net?'); }
      setTimeout(() => { if (b.isConnected) { b.disabled = false; b.textContent = L('Send', 'Mandar'); } }, 2500);
    });
    setTimeout(() => w.querySelector('.mx').focus(), 30);
  }

  // called by the game-over screen when a friend challenge is played
  async function done(cid, score, won) {
    try { await rpc('drc_challenge_reply', { p_id: +cid, p_score: score, p_won: !!won }); refresh(true); } catch {}
  }

  badge(); refresh();
  setInterval(() => { if (!document.hidden) refresh(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  window.DRFRIENDS = { open: openFriends, pick, done, refresh, get code() { return code; } };
})();
