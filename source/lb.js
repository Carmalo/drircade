/* ================= drircade live leaderboards =================
   Shared by the hub and every standalone game page.
   Backend: Supabase table drc_scores (read-only to the public) + RPC drc_submit / drc_rename.
   Only the publishable key lives here. */
(() => {
  if (window.DRLB) return;
  // emoji show as drircade stickers when the main site's sticker runtime is there; standalone game pages drop them
  const EM = /\p{RI}\p{RI}|(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F)[\u{1F3FB}-\u{1F3FF}]?(?:\u200D\p{Extended_Pictographic}\uFE0F?)*/gu;
  const clean = t => window.DCI ? t : String(t).replace(EM, '').replace(/\s{2,}/g, ' ').trim();
  const TROPHY = '<svg width="1.2em" height="1.2em" style="vertical-align:-.22em" xmlns="http://www.w3.org/2000/svg" viewBox="-3 -3 54 54"><defs><filter id="dcEdgeLb" x="-20%" y="-20%" width="140%" height="140%"><feMorphology in="SourceAlpha" operator="dilate" radius="1.8" result="d"/><feFlood flood-color="#fff"/><feComposite in2="d" operator="in"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><g filter="url(#dcEdgeLb)" stroke="#1A1030" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"><path d="M15 8h18v10c0 6-4 10-9 10s-9-4-9-10Z" fill="#FFC83D"/><path d="M15 11H9c0 6 3 9 7 9M33 11h6c0 6-3 9-7 9" fill="none"/><rect x="20" y="28" width="8" height="6" rx="1" fill="#FFC83D"/><rect x="14" y="34" width="20" height="7" rx="2" fill="#7A4A26"/><ellipse cx="20" cy="13" rx="2.5" ry="4" fill="#fff" opacity=".55" stroke="none"/></g></svg>';
  const URL = 'https://nuddbldodhammkjwtsyo.supabase.co/rest/v1';
  const KEY = 'sb_publishable_MZ-br375lNHLO0xjQw1hfg_omU0CZG_';
  const H = { apikey: KEY, 'Content-Type': 'application/json' };
  const ROBOT = navigator.webdriver || /bot|crawl|spider|slurp|headless|lighthouse|inspectiontool|preview/i.test(navigator.userAgent); // crawlers and automated test browsers never create players
  const LOWER = new Set(['blobpop', 'minepop', 'hush']);
  const NAME_OK = /^[\p{L}\p{N} _.!?-]{1,16}$/u;
  const BAD = /(n[i1]gg|f[a@]gg|retard|nazi|hitler|kys|cabr[a@]o|caralh|fod[a-z]*-?se|puta|merda|https?|www\.)/i;

  const ls = {
    get(k, d) { try { const v = localStorage.getItem('drlb_' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem('drlb_' + k, JSON.stringify(v)); } catch {} }
  };
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));
  let player = ls.get('player', null); if (!player) { player = uuid(); ls.set('player', player); }
  let name = ls.get('name', null); if (!name) { name = 'Player' + Math.floor(1000 + Math.random() * 9000); ls.set('name', name); }
  const mine = ls.get('mine', {}); // board -> my best on the server, to highlight my row

  // Blocked players (table drc_blocks, read via RPC drc_blocked) get a plain "system error" screen
  // over everything. Cached so it shows instantly, then re-checked with the server.
  let blkEl = null;
  const stopKeys = e => { if (blkEl) { e.stopImmediatePropagation(); e.preventDefault(); } };
  function showBlock() {
    if (blkEl) return;
    const pt = /^pt/i.test(document.documentElement.lang || navigator.language || '');
    const code = 'ERR_' + (0x5000 + parseInt(player.slice(0, 3), 16)).toString(16).toUpperCase();
    blkEl = document.createElement('div');
    blkEl.setAttribute('style', 'position:fixed;inset:0;z-index:2147483647;background:#f2f2f2;color:#202124;display:flex;align-items:center;justify-content:center;padding:24px;font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;text-align:left');
    blkEl.innerHTML = `<div style="max-width:520px;width:100%"><svg width="48" height="48" viewBox="0 0 48 48"><circle cx="24" cy="24" r="21" fill="none" stroke="#5f6368" stroke-width="3"/><path d="M24 13v14" stroke="#5f6368" stroke-width="3.5" stroke-linecap="round"/><circle cx="24" cy="34" r="2.3" fill="#5f6368"/></svg>
      <h1 style="font-size:24px;font-weight:500;margin:18px 0 10px">${pt ? 'Erro do sistema' : 'System error'}</h1>
      <p style="margin:0 0 8px;color:#5f6368">${pt ? 'Ocorreu um erro inesperado e não foi possível carregar o jogo neste dispositivo.' : 'An unexpected error occurred and the game could not be loaded on this device.'}</p>
      <p style="margin:0 0 22px;color:#5f6368">${pt ? 'Tenta novamente mais tarde.' : 'Please try again later.'}</p>
      <p style="margin:0 0 22px;font:12px monospace;color:#80868b">${code}</p>
      <button type="button" style="background:#1a73e8;color:#fff;border:0;border-radius:4px;padding:9px 22px;font:500 14px inherit;cursor:pointer">${pt ? 'Recarregar' : 'Reload'}</button></div>`;
    blkEl.querySelector('button').onclick = () => location.reload();
    const put = () => { document.body.appendChild(blkEl); document.body.style.overflow = 'hidden'; };
    document.body ? put() : document.addEventListener('DOMContentLoaded', put);
    addEventListener('keydown', stopKeys, true); addEventListener('keyup', stopKeys, true);
    try { const A = window.AudioContext && window.AudioContext.prototype; if (A && !A.__blk) { A.__blk = 1; A.resume = function () { this.suspend(); return Promise.resolve(); }; } } catch {}
    document.querySelectorAll('audio,video').forEach(m => m.pause());
  }
  function hideBlock() {
    if (!blkEl) return;
    blkEl.remove(); blkEl = null; document.body.style.overflow = '';
    removeEventListener('keydown', stopKeys, true); removeEventListener('keyup', stopKeys, true);
    location.reload();
  }
  async function checkBlock() {
    if (ROBOT) return;
    try {
      const r = await fetch(`${URL}/rpc/drc_blocked`, { method: 'POST', headers: H, body: JSON.stringify({ p_player: player }) });
      if (!r.ok) return;
      const b = await r.json() === true; ls.set('blk', b);
      b ? showBlock() : hideBlock();
    } catch {}
  }
  if (ls.get('blk', false)) showBlock();
  checkBlock();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkBlock(); });

  // events for the hub's profile/XP system (standalone pages can't run it themselves)
  const qpush = e => { try { const q = JSON.parse(localStorage.getItem('drc_q') || '[]'); q.push(e); localStorage.setItem('drc_q', JSON.stringify(q.slice(-50))); } catch {} };
  const isLower = board => LOWER.has(String(board).split(':')[0]);
  const cleanName = n => String(n || '').trim().replace(/\s+/g, ' ').slice(0, 16);
  const nameOk = n => NAME_OK.test(n) && !BAD.test(n);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function fmt(v, unit) {
    if (v == null || isNaN(v)) return '–';
    if (unit === 's') return (+v).toFixed(2) + 's';
    if (unit === '%') return (+v).toFixed(1) + '%';
    if (unit === 'time') { const t = Math.round(v); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); }
    if (unit === '$') return '$' + Math.round(v).toLocaleString();
    if (unit === 'm') return Math.round(v).toLocaleString() + 'm';
    if (unit === 'floor') return 'Floor ' + Math.round(v);
    return Math.round(v).toLocaleString();
  }

  // role badges (GOAT, NONSTOP, ...): names, icons and colours come from the server
  let roleDefs = ls.get('roledefs', {}), roleAt = 0;
  async function loadRoles() {
    if (Date.now() - roleAt < 60000) return; roleAt = Date.now();
    try { const r = await fetch(`${URL}/rpc/drc_role_defs_list`, { method: 'POST', headers: H, body: '{}' }); if (r.ok) { roleDefs = {}; for (const d of await r.json()) roleDefs[d.id] = d; ls.set('roledefs', roleDefs); } } catch {}
  }
  const HEXOK = /^#[0-9a-f]{6}$/i;
  const roleLabel = id => (roleDefs[id]?.label || id).toUpperCase();
  const roleBadge = id => `${roleDefs[id]?.icon || '⭐'} ${roleLabel(id)}`;
  const roleStyle = id => { const d = roleDefs[id] || {}; return `--rc:${HEXOK.test(d.c1 || '') ? d.c1 : '#FFD34D'};--rc2:${HEXOK.test(d.c2 || '') ? d.c2 : '#FFF2A8'}`; };

  async function submit(board, score) {
    score = +score;
    if (!isFinite(score) || score <= 0 || ROBOT) return null;
    try {
      const r = await fetch(`${URL}/rpc/drc_submit`, { method: 'POST', headers: H, body: JSON.stringify({ p_board: board, p_player: player, p_name: name, p_score: score }) });
      if (!r.ok) return null;
      const row = (await r.json())[0]; if (!row) return null;
      mine[board] = row.best; ls.set('mine', mine);
      if (!window.META) qpush({ t: 'rank', rank: +row.rank, total: +row.total, board }); else META.onRank({ rank: +row.rank, total: +row.total });
      return { rank: +row.rank, total: +row.total, best: row.best };
    } catch { return null; }
  }
  async function top(board, limit = 10) {
    const dir = isLower(board) ? 'asc' : 'desc';
    const r = await fetch(`${URL}/drc_scores?select=name,score&board=eq.${encodeURIComponent(board)}&order=score.${dir},updated_at.asc&limit=${limit}`, { headers: { ...H, Prefer: 'count=exact' } });
    if (!r.ok) throw new Error(r.status);
    const cr = r.headers.get('content-range'); const rows = await r.json();
    return { rows, total: cr && cr.includes('/') ? +cr.split('/')[1] : rows.length };
  }
  async function topPeriod(board, period, limit = 10) {
    const r = await fetch(`${URL}/rpc/drc_top`, { method: 'POST', headers: H, body: JSON.stringify({ p_board: board, p_period: period, p_player: player, p_limit: limit }) });
    if (!r.ok) throw new Error(r.status);
    const rows = await r.json();
    return { rows, total: rows.length ? +rows[0].total : 0 };
  }
  async function myRank(board) {
    const b = mine[board]; if (b == null) return null;
    const op = isLower(board) ? 'lt' : 'gt';
    const r = await fetch(`${URL}/drc_scores?select=score&board=eq.${encodeURIComponent(board)}&score=${op}.${b}`, { headers: { ...H, Prefer: 'count=exact', Range: '0-0' } });
    if (!r.ok) return null; const cr = r.headers.get('content-range');
    return cr && cr.includes('/') ? +cr.split('/')[1] + 1 : null;
  }
  async function rename(n) {
    n = cleanName(n); if (!nameOk(n)) return false;
    name = n; ls.set('name', n);
    try { await fetch(`${URL}/rpc/drc_rename`, { method: 'POST', headers: H, body: JSON.stringify({ p_player: player, p_name: n }) }); } catch {}
    return true;
  }

  /* ---------- styles ---------- */
  const css = `
.drlb{font-family:Fredoka,system-ui,sans-serif;color:#F4EEFF;text-align:left}
.drlb *{box-sizing:border-box}
.drlb-h{display:flex;align-items:center;gap:8px;font-weight:700;font-size:15px;margin:0 0 8px;color:#FFD34D}
.drlb-live{display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:600;letter-spacing:.06em;color:#5EE07A;background:rgba(94,224,122,.12);border-radius:999px;padding:2px 8px;margin-left:auto}
.drlb-live i{width:7px;height:7px;border-radius:50%;background:#5EE07A;animation:drlbp 1.4s infinite}
.drlb-live.off{color:#A99CD6;background:rgba(169,156,214,.12)}.drlb-live.off i{background:#A99CD6;animation:none}
@keyframes drlbp{50%{opacity:.25}}
.drlb ol{list-style:none;margin:0;padding:0;display:grid;gap:4px}
.drlb li{display:grid;grid-template-columns:30px 1fr auto;align-items:center;gap:8px;background:rgba(255,255,255,.05);border-radius:10px;padding:6px 10px;font-size:15px;transition:background .3s}
.drlb li b{font-variant-numeric:tabular-nums}
.drlb li .n{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.drlb li .r{color:#A99CD6;font-weight:700;font-variant-numeric:tabular-nums}
.drlb li.g1 .r{color:#FFD34D}.drlb li.g2 .r{color:#D9DEEA}.drlb li.g3 .r{color:#E8A26A}
.drlb li .n.rl{color:var(--rc,#FFD34D);font-weight:700;text-shadow:0 0 10px color-mix(in srgb,var(--rc,#FFD34D) 45%,transparent)}
.drlb-role{font-style:normal;font-size:10.5px;font-weight:700;letter-spacing:.06em;color:#1A1030;background:linear-gradient(90deg,var(--rc,#FFD34D),var(--rc2,#FFF2A8));border-radius:999px;padding:1px 6px;margin-left:4px;vertical-align:1px;text-shadow:none}
.drlb li.me{background:rgba(255,111,163,.22);box-shadow:inset 0 0 0 2px #FF6FA3}
.drlb li.new{animation:drlbn .9s}
@keyframes drlbn{from{background:rgba(255,211,77,.45)}}
.drlb .drlb-you{margin-top:8px;font-size:14px;color:#A99CD6;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.drlb .drlb-you b{color:#F4EEFF}
.drlb .drlb-empty{color:#A99CD6;font-size:14px;padding:8px 2px}
.drlb-name{display:flex;gap:6px;margin-top:10px}
.drlb-name input{flex:1;min-width:0;font:inherit;font-size:15px;color:#F4EEFF;background:#140E28;border:2px solid #33276A;border-radius:10px;padding:7px 10px;outline:none}
.drlb-name input:focus{border-color:#FF6FA3}
.drlb-name button,.drlb-x{font:inherit;font-weight:700;border:0;border-radius:10px;padding:7px 12px;background:#FF6FA3;color:#fff;cursor:pointer}
.drlb-name .err{color:#FF8A8A;font-size:13px}
.drlb-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 10px}
.drlb-tabs button{font:inherit;font-size:13px;font-weight:600;border:2px solid #33276A;background:transparent;color:#F4EEFF;border-radius:999px;padding:4px 10px;cursor:pointer}
.drlb-tabs button.on{background:#FF6FA3;border-color:#FF6FA3}
.drlb-modal{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;background:rgba(20,14,40,.78);backdrop-filter:blur(4px);padding:18px}
.drlb-card{background:#1F1640;border-radius:22px;padding:18px 18px 16px;width:min(400px,100%);max-height:92vh;overflow:auto;box-shadow:0 8px 0 #0D0820;animation:drlbpop .35s cubic-bezier(.3,1.6,.5,1)}
@keyframes drlbpop{from{transform:scale(.85);opacity:0}}
.drlb-card .drlb-h{font-size:20px}
.drlb-x{background:#33276A;margin-left:6px;padding:5px 11px}
.drlb-toast{position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:2147482999;font-family:Fredoka,system-ui,sans-serif;font-weight:600;font-size:15px;background:#FFD34D;color:#3B2400;border:0;border-radius:999px;padding:10px 18px;box-shadow:0 5px 0 #B5842E;cursor:pointer;animation:drlbpop .35s cubic-bezier(.3,1.6,.5,1);white-space:nowrap;max-width:94vw;overflow:hidden;text-overflow:ellipsis}
.drlb-fab{position:fixed;z-index:2147482998;width:46px;height:46px;border-radius:14px;border:0;background:#1F1640;color:#FFD34D;font-size:21px;box-shadow:0 4px 0 #0D0820;cursor:pointer;display:grid;place-items:center}
.drlb-fab:active{transform:translateY(3px);box-shadow:0 1px 0 #0D0820}
@media (prefers-reduced-motion:reduce){.drlb-card,.drlb-toast,.drlb li.new{animation:none}}`;
  let styled = false;
  const style = () => { if (styled) return; styled = true; const s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); };

  /* ---------- live board widget ---------- */
  // Renders a live leaderboard into el and keeps it fresh. Returns { stop, refresh, setBoard }.
  function mount(el, board, o = {}) {
    style(); el.classList.add('drlb');
    const limit = o.limit || 10; let period = o.period || ls.get('period', 'all'); if (o.noPeriods) period = 'all'; let timer = 0, alive = true, prev = new Set(), last = null;
    el.innerHTML = `<div class="drlb-h">${o.title ? esc(clean(o.title)) : 'Live leaderboard'}<span class="drlb-live off"><i></i>LIVE</span></div>
      <div class="drlb-tabsbox"></div><div class="drlb-tabs drlb-per">${[['all', 'All-time'], ['week', 'This week'], ['day', 'Today']].map(([k, l]) => `<button type="button" data-p="${k}" class="${k === period ? 'on' : ''}">${l}</button>`).join('')}</div><ol></ol><div class="drlb-you"></div>
      ${o.nameEdit === false ? '' : `<form class="drlb-name"><input maxlength="16" aria-label="Your leaderboard name" value="${esc(name)}"><button>Save</button></form><div class="err" style="color:#FF8A8A;font-size:13px"></div>`}`;
    const per = el.querySelector('.drlb-per'); if (o.noPeriods) per.remove();
    else per.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b) return; period = b.dataset.p; ls.set('period', period); per.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); prev = new Set(); last = null; list.innerHTML = ''; refresh(); });
    const list = el.querySelector('ol'), you = el.querySelector('.drlb-you'), live = el.querySelector('.drlb-live');
    if (o.tabs) {
      const box = el.querySelector('.drlb-tabsbox'); box.className = 'drlb-tabs';
      box.innerHTML = o.tabs.map(t => `<button type="button" data-b="${esc(t.board)}" class="${t.board === board ? 'on' : ''}">${esc(t.label)}</button>`).join('');
      box.addEventListener('click', e => { const b = e.target.closest('[data-b]'); if (!b) return; box.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); api.setBoard(b.dataset.b); });
    }
    const form = el.querySelector('.drlb-name');
    if (form) form.addEventListener('submit', async e => {
      e.preventDefault(); const inp = form.querySelector('input'), err = el.querySelector('.err'), n = cleanName(inp.value);
      if (!nameOk(n)) { err.textContent = 'Letters, numbers, spaces and _ . ! ? - only (max 16).'; return; }
      err.textContent = ''; form.querySelector('button').textContent = '…';
      await rename(n); form.querySelector('button').textContent = 'Saved'; setTimeout(() => form.querySelector('button') && (form.querySelector('button').textContent = 'Save'), 1200);
      refresh();
    });
    async function refresh() {
      clearTimeout(timer); if (!alive) return;
      try {
        if (o.pending) { await o.pending; o.pending = null; }
        await loadRoles();
        const { rows, total } = await topPeriod(board, period, limit);
        const meRow = rows.find(r => r.is_me), shown = rows.filter(r => r.rank <= limit);
        const html = shown.map(r => {
          const me = r.is_me, key = r.name + '|' + r.score, fresh = last && !prev.has(key);
          return `<li class="g${r.rank}${me ? ' me' : ''}${fresh ? ' new' : ''}"><span class="r">#${r.rank}</span><span class="n${r.role ? ' rl' : ''}"${r.role ? ` style="${roleStyle(r.role)}"` : ''}>${esc(r.name)}${r.role ? ` <i class="drlb-role" title="${esc(roleLabel(r.role))}">${esc(roleBadge(r.role))}</i>` : ''}${me ? ' (you)' : ''}</span><b>${fmt(r.score, o.unit)}</b></li>`;
        }).join('');
        prev = new Set(shown.map(r => r.name + '|' + r.score)); last = Date.now();
        const label = { all: '', week: ' this week', day: ' today' }[period];
        list.innerHTML = html || `<li style="grid-template-columns:1fr" class="drlb-empty">No scores${label} yet. Be the first!</li>`;
        if (meRow && meRow.rank > limit) you.innerHTML = `You: <b>#${meRow.rank}</b> of ${total} with <b>${fmt(meRow.score, o.unit)}</b>`;
        else you.innerHTML = total ? `${total} player${total === 1 ? '' : 's'}${label}` : '';
        live.classList.remove('off');
      } catch { live.classList.add('off'); you.textContent = 'Offline, leaderboard will come back when you reconnect.'; }
      if (alive) timer = setTimeout(refresh, document.hidden ? 15000 : 4000);
    }
    const api = {
      stop() { alive = false; clearTimeout(timer); },
      refresh,
      setBoard(b) { board = b; prev = new Set(); last = null; list.innerHTML = ''; refresh(); },
    };
    refresh();
    return api;
  }

  /* ---------- modal ---------- */
  let modal = null;
  function open(board, o = {}) {
    style(); close();
    const wrap = document.createElement('div'); wrap.className = 'drlb-modal'; wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true');
    wrap.innerHTML = `<div class="drlb-card"><div style="display:flex;align-items:center;margin-bottom:4px"><span style="flex:1;color:#A99CD6;font-size:14px">${esc(clean(o.game || ''))}</span><button class="drlb-x" aria-label="Close">✕</button></div><div class="drlb-body"></div></div>`;
    document.body.appendChild(wrap);
    const w = mount(wrap.querySelector('.drlb-body'), board, { ...o, limit: o.limit || 15 });
    modal = { wrap, w, onKey: e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } } };
    wrap.addEventListener('click', e => { if (e.target === wrap || e.target.closest('.drlb-x')) close(); });
    wrap.addEventListener('pointerdown', e => e.stopPropagation()); wrap.addEventListener('keydown', e => e.stopPropagation());
    addEventListener('keydown', modal.onKey, true);
    if (document.pointerLockElement) document.exitPointerLock?.();
    return modal;
  }
  function close() { if (!modal) return; modal.w.stop(); modal.wrap.remove(); removeEventListener('keydown', modal.onKey, true); modal = null; }

  /* ---------- toast + floating button (standalone pages) ---------- */
  let toastEl = null, toastT = 0;
  function toast(text, onClick) {
    style(); toastEl?.remove(); clearTimeout(toastT);
    const b = document.createElement('button'); b.className = 'drlb-toast'; b.textContent = text; b.onclick = e => { e.stopPropagation(); b.remove(); onClick && onClick(); };
    b.addEventListener('pointerdown', e => e.stopPropagation());
    document.body.appendChild(b); toastEl = b; toastT = setTimeout(() => b.remove(), 6000);
  }
  // Submit a score and tell the player where they landed.
  async function report(board, score, o = {}) {
    qpush({ t: 'run', board });
    const res = await submit(board, score);
    if (res && o.toast !== false) toast(clean(`🏆 #${res.rank} of ${res.total} on the live leaderboard · tap to see`), () => open(board, o));
    return res;
  }
  function fab(board, o = {}) {
    style(); const b = document.createElement('button'); b.className = 'drlb-fab'; if (window.DCI) b.textContent = '🏆'; else b.innerHTML = TROPHY; b.title = 'Live leaderboard'; b.setAttribute('aria-label', 'Live leaderboard');
    Object.assign(b.style, o.pos || { right: '12px', top: '12px' });
    b.addEventListener('pointerdown', e => e.stopPropagation()); b.addEventListener('mousedown', e => e.stopPropagation());
    b.onclick = e => { e.stopPropagation(); const id = typeof board === 'function' ? board() : board; if (id) open(id, o); };
    document.body.appendChild(b); return b;
  }

  window.DRLB = { submit, top, topPeriod, get player() { return player; }, setIdentity(p, n) { if (p) { player = p; ls.set('player', p); checkBlock(); } if (n) { name = n; ls.set('name', n); } }, rename, mount, open, close, report, toast, fab, fmt, isLower, get name() { return name; } };
})();
