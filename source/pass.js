/* ================= drircade Arcade Pass (free, 50 levels) =================
   Pass XP = all the XP a player has earned (runs, daily challenges, spins, achievements), so it
   fills up just by playing. Every pass level has a reward to claim: avatars, profile backgrounds,
   skins, titles, a pixel frame, and at level 50 the Neon Arcade website background + Vault Bandit.
   Progress lives in the profile (META.P.pass), so it rides along with cloud saves. */
(() => {
  const $ = s => document.querySelector(s);
  const S = DC.store, P = META.P, pt = DC.lang === 'pt', L = (en, p) => pt ? p : en;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MAX = 50, cost = t => 150 + 6 * t; // XP to go from pass level t to t+1 (14,700 XP for all 50)
  P.pass = Object.assign({ claimed: [], seen: 0, title: '', frame: false, site: false }, P.pass || {});

  function levelOf(xp) { let t = 1, x = Math.max(0, xp); while (t < MAX && x >= cost(t)) { x -= cost(t); t++; } return { t, into: x, need: t < MAX ? cost(t) : 0, pct: t < MAX ? x / cost(t) : 1 }; }
  const lvl = () => levelOf(P.xp).t;

  /* ---------- the 50 rewards ---------- */
  const R = [
    [1, 'av', '🕹️'], [2, 'ti', 'Coin Muncher'],
    [3, 'bg', 'Token Teal', 'radial-gradient(circle at 30% 35%,#FFD34D 0 7%,#C99A1F 7.5% 9%,transparent 9.5%),radial-gradient(circle at 72% 62%,#FFD34D 0 9%,#C99A1F 9.5% 11%,transparent 11.5%),linear-gradient(135deg,#1FB5A8,#0B5D6E)'],
    [4, 'sk', 'Joystick', '#E8524A', '🕹️'], [5, 'av', '🪙'], [6, 'ti', 'Button Basher'],
    [7, 'bg', 'Pixel Grid', 'linear-gradient(#ffffff22 2px,transparent 2px) 0 0/16px 16px,linear-gradient(90deg,#ffffff22 2px,transparent 2px) 0 0/16px 16px,linear-gradient(135deg,#3A2BB8,#140E28)'],
    [8, 'av', '🎰'], [9, 'sk', 'Cassette', '#5CC8FF', '📼'],
    [10, 'bg', 'Neon Sign', 'radial-gradient(ellipse 40% 18% at 50% 50%,transparent 60%,#FF4FD8 64% 70%,transparent 74%),radial-gradient(ellipse 60% 40% at 50% 50%,#FF4FD844,transparent 70%),#12061E'],
    [11, 'av', '🎯'], [12, 'ti', 'Combo King'], [13, 'sk', 'Ticket Stub', '#FFD34D', '🎟️'], [14, 'av', '🧩'],
    [15, 'bg', 'CRT Glow', 'repeating-linear-gradient(0deg,#0006 0 2px,transparent 2px 4px),radial-gradient(ellipse at 50% 50%,#5EE07A,#0E4A24 70%,#03140A)'],
    [16, 'ti', 'High Roller'], [17, 'av', '🎲'], [18, 'sk', 'Pixel Hero', '#7BE08A', '👾'],
    [19, 'bg', 'Ticket Rain', 'repeating-linear-gradient(60deg,#FFD34D 0 10px,transparent 10px 34px),repeating-linear-gradient(-60deg,#FF6FA3 0 6px,transparent 6px 40px),#2A1B5C'],
    [20, 'av', '🃏'], [21, 'ti', 'Quarter Hero'], [22, 'sk', 'Racer', '#F4F4F4', '🏁'],
    [23, 'bg', 'Game Over', 'repeating-linear-gradient(0deg,#0005 0 2px,transparent 2px 4px),radial-gradient(circle at 50% 50%,#FF3B3B,#5A0010 75%)'],
    [24, 'av', '💾'], [25, 'fx', 'Pixel Frame'], [26, 'ti', 'Insert Coin'],
    [27, 'bg', 'Prize Wall', 'radial-gradient(circle,#FF8FD0 0 30%,transparent 32%) 0 0/24px 24px,radial-gradient(circle,#5CC8FF 0 30%,transparent 32%) 12px 12px/24px 24px,#FFF2A8'],
    [28, 'av', '📟'], [29, 'sk', 'Prize Bear', '#FF8FD0', '🧸'], [30, 'ti', 'Final Boss'],
    [31, 'bg', 'Bit Sunset', 'linear-gradient(180deg,#2A0B4E 0 20%,#6B1F7A 20% 35%,#C2307A 35% 50%,#FF6F59 50% 62%,#FFB547 62% 72%,#1A1030 72%)'],
    [32, 'av', '📼'], [33, 'sk', 'Disco Ball', '#B98CFF', '🪩'], [34, 'ti', 'Speedrunner'],
    [35, 'bg', 'Chip Board', 'linear-gradient(90deg,transparent 46%,#B7FFB766 46% 54%,transparent 54%) 0 0/40px 40px,linear-gradient(transparent 46%,#B7FFB744 46% 54%,transparent 54%) 0 0/40px 40px,radial-gradient(circle,#FFD34D 0 3px,transparent 4px) 0 0/40px 40px,#0C4D2A'],
    [36, 'av', '💿'], [37, 'sk', 'Ghost Hunter', '#A9D8FF', '👻'], [38, 'ti', 'Pixel Perfect'],
    [39, 'bg', 'Laser Maze', 'repeating-linear-gradient(45deg,transparent 0 22px,#FF3B6B 22px 24px),repeating-linear-gradient(-45deg,transparent 0 22px,#3BD2FF 22px 24px),#0A0618'],
    [40, 'av', '🔋'], [41, 'sk', 'Robot', '#9AA4B8', '🤖'], [42, 'ti', 'Arcade Royalty'],
    [43, 'bg', 'Hyper Drive', 'repeating-conic-gradient(from 0deg at 50% 50%,#fff2 0 2deg,transparent 2deg 12deg),radial-gradient(circle,#B98CFF,#1A0B3A 70%)'],
    [44, 'av', '🎮'], [45, 'sk', 'Gold Joystick', '#FFC81F', '🏆'], [46, 'ti', 'Legend of the Arcade'],
    [47, 'bg', 'Platinum', 'linear-gradient(120deg,#5E6472,#E9EEF5 30%,#AEB6C4 45%,#FFFFFF 55%,#8A93A3 75%,#E9EEF5)'],
    [48, 'av', '🏆'], [49, 'ti', 'Last Credit'], [50, 'end', 'Neon Arcade + Vault Bandit'],
  ].map(([n, type, a, b, c]) => ({ n, type, a, b, c }));
  const at = n => R[n - 1];
  const has = n => P.pass.claimed.includes(n);
  const TYPE = { av: L('Avatar', 'Avatar'), ti: L('Title', 'Título'), bg: L('Profile background', 'Fundo de perfil'), sk: L('Skin', 'Skin'), fx: L('Profile frame', 'Moldura de perfil'), end: L('Grand prize', 'Prémio final') };
  const TI_PT = { 'Coin Muncher': 'Come-Moedas', 'Button Basher': 'Esmaga-Botões', 'Combo King': 'Rei do Combo', 'High Roller': 'Apostador', 'Quarter Hero': 'Herói da Moeda', 'Insert Coin': 'Insere Moeda', 'Final Boss': 'Boss Final', 'Speedrunner': 'Speedrunner', 'Pixel Perfect': 'Pixel Perfeito', 'Arcade Royalty': 'Realeza Arcade', 'Legend of the Arcade': 'Lenda do Arcade', 'Last Credit': 'Último Crédito' };
  const tiName = t => pt ? (TI_PT[t] || t) : t;
  const titles = () => R.filter(r => r.type === 'ti' && has(r.n)).map(r => r.a);

  /* ---------- hook rewards into the profile ---------- */
  const P_SKINS = R.filter(r => r.type === 'sk').map(r => ({ id: 'pass-' + r.n, n: r.a, col: r.b, hat: r.c, lvl: 1, pass: r.n }));
  const P_BGS = R.filter(r => r.type === 'bg').map(r => ({ id: 'pass-' + r.n, n: r.a, css: r.b, lvl: 1, pass: r.n }));
  META.SKINS.push(...P_SKINS); META.BGS.push(...P_BGS);
  const P_AV = R.filter(r => r.type === 'av');
  new MutationObserver(() => {
    const m = document.querySelector('.mmodal .profm');
    if (!m || m.dataset.pass) return; m.dataset.pass = 1;
    const own = P_AV.filter(r => has(r.n));
    m.querySelector('.avpick')?.insertAdjacentHTML('beforeend', `<span class="pass-sep">🎟️ ${L('Arcade Pass', 'Arcade Pass')} · ${own.length}/${P_AV.length}</span>${P_AV.map(r => has(r.n) ? `<button data-av="${r.a}" class="pass-av${r.a === P.avatar ? ' on' : ''}">${r.a}</button>` : `<button disabled class="pass-av locked" title="${L('Pass level', 'Nível do passe')} ${r.n}">🔒</button>`).join('')}`);
  }).observe(document.body, { childList: true });

  /* ---------- the level 50 game ---------- */
  const unlocked = () => has(50) || !!S.get('adm_on', false);
  function syncGame() {
    const i = DC.games.indexOf(window.DRVAULT);
    if (unlocked() && i < 0 && window.DRVAULT) DC.games.push(window.DRVAULT);
    if (!unlocked() && i >= 0) DC.games.splice(i, 1);
  }

  /* ---------- styles ---------- */
  const st = document.createElement('style');
  st.textContent = `
.passbtn{position:relative;border-color:#FF4FD8!important}
.passbtn small{font-size:12px;font-weight:700;color:#FF4FD8;margin-left:4px}
.passbtn .fbadge{background:#FF4FD8}
.pass-sep{grid-column:1/-1;font-size:12px;font-weight:700;letter-spacing:.06em;color:#FF4FD8;margin-top:6px}
.avpick .pass-av.locked{opacity:.4;font-size:14px}
.pass-card{background:linear-gradient(180deg,#2A0B3E,#1F1640 30%)!important;box-shadow:0 8px 0 #0D0820,0 0 0 2px #FF4FD8!important}
.pass-top{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin:0 0 12px;padding-right:46px}
.pass-top h2{margin:0;font-size:26px;font-family:ui-monospace,Menlo,Consolas,monospace;letter-spacing:.04em;color:#FF4FD8;text-shadow:2px 2px 0 #1A1030}
.pass-free{font-size:11px;font-weight:700;letter-spacing:.1em;color:#1A1030;background:#5EE07A;border-radius:6px;padding:3px 7px}
.pass-lv{margin-left:auto;text-align:right}
.pass-lv b{display:block;font:700 30px/1 ui-monospace,Menlo,Consolas,monospace;color:#FFD34D}
.pass-lv small{color:var(--muted);font-size:12px}
.pass-bar{height:14px;border-radius:4px;background:rgba(0,0,0,.35);overflow:hidden;box-shadow:inset 0 0 0 2px #3A1B5C;margin:0 0 4px}
.pass-bar i{display:block;height:100%;background:repeating-linear-gradient(90deg,#FF4FD8 0 10px,#FF8FE8 10px 12px);transition:width .6s}
.pass-xp{display:flex;justify-content:space-between;font-size:13px;color:var(--muted);margin:0 0 12px}
.pass-track{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;padding:6px 2px 14px;margin:0 -4px;scrollbar-width:thin}
.pass-t{flex:none;width:118px;scroll-snap-align:center;border-radius:16px;background:rgba(255,255,255,.05);padding:10px;display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;position:relative;box-shadow:inset 0 0 0 2px rgba(255,255,255,.06)}
.pass-t .n{font:700 12px ui-monospace,Menlo,Consolas,monospace;color:var(--muted)}
.pass-t .pv{width:72px;height:72px;border-radius:14px;display:grid;place-items:center;font-size:38px;background:#140E28;overflow:hidden}
.pass-t .pv.ti{font-size:12px;font-weight:700;padding:6px;line-height:1.2;color:#FFD34D;background:#1A1030;box-shadow:inset 0 0 0 2px #FFD34D}
.pass-t .pv.sk i{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;font-size:22px;font-style:normal;box-shadow:inset 0 -5px 0 rgba(0,0,0,.18)}
.pass-t .pv.fx{background:#140E28;box-shadow:inset 0 0 0 3px #FFD34D,inset 0 0 0 6px #1A1030,inset 0 0 0 9px #FF4FD8;font-size:30px}
.pass-t b{font-size:12.5px;line-height:1.2;min-height:30px;display:grid;place-items:center}
.pass-t small{font-size:11px;color:var(--muted);margin-top:-4px}
.pass-t.lock{opacity:.55}
.pass-t.lock .pv{filter:grayscale(.7) brightness(.7)}
.pass-t.cur{box-shadow:inset 0 0 0 2px #FFD34D}
.pass-t.ready{box-shadow:inset 0 0 0 2px #FF4FD8;animation:pass-glow 1.6s ease-in-out infinite}
@keyframes pass-glow{50%{box-shadow:inset 0 0 0 2px #FF4FD8,0 0 18px rgba(255,79,216,.5)}}
.pass-t .big{margin:0;padding:6px 10px;font-size:13px;width:100%}
.pass-t .own{font-size:12px;font-weight:700;color:#5EE07A}
.pass-t .lk{font-size:12px;color:var(--muted)}
.pass-t.end{width:180px;background:linear-gradient(180deg,#3A0B4E,#140E28)}
.pass-t.end .pv{width:150px;background:radial-gradient(circle at 50% 120%,#FF4FD8 0 30%,transparent 32%),repeating-linear-gradient(0deg,#4FD8FF55 0 1px,transparent 1px 10px),linear-gradient(180deg,#05030F,#2A0B4E);font-size:40px}
.pass-own{display:grid;gap:10px;margin-top:4px}
.pass-chips{display:flex;flex-wrap:wrap;gap:8px}
.pass-chips button{font:inherit;font-size:13px;font-weight:600;color:#F4EEFF;background:rgba(255,255,255,.06);border:2px solid #3A1B5C;border-radius:12px;padding:6px 10px;cursor:pointer}
.pass-chips button.on{border-color:#FF4FD8;background:rgba(255,79,216,.18)}
.pass-chips button:disabled{opacity:.45;cursor:default}
body.pass-frame .ppill{box-shadow:0 0 0 3px #FFD34D,0 0 0 6px #1A1030,0 0 0 9px #FF4FD8,0 6px 0 9px #0D0820}
body.pass-frame .profm .pav{box-shadow:0 0 0 3px #FFD34D,0 0 0 6px #1A1030,0 0 0 9px #FF4FD8}
html body.pass-site{background:radial-gradient(circle at 50% 58%,#FFD34D 0 7vh,#FF8A4C 7vh 9vh,#FF4FD8 9vh 12vh,transparent 12.2vh),radial-gradient(rgba(255,255,255,.8) 1px,transparent 1.6px) 0 0/110px 110px,radial-gradient(rgba(79,216,255,.6) 1px,transparent 1.5px) 55px 35px/70px 70px,linear-gradient(180deg,#05030F 0%,#1A0630 45%,#3A0B4E 62%,#05030F 62.2%);background-attachment:fixed}
html body.pass-site::before{content:'';position:fixed;left:-60%;right:-60%;bottom:0;height:38vh;z-index:-1;pointer-events:none;background:linear-gradient(90deg,rgba(255,79,216,.7) 2px,transparent 2px) 0 0/60px 60px,linear-gradient(rgba(255,79,216,.7) 2px,transparent 2px) 0 0/60px 60px,linear-gradient(180deg,#1A0630,#05030F);transform:perspective(260px) rotateX(62deg);transform-origin:50% 100%;animation:pass-grid 1.6s linear infinite}
html body.pass-site::after{content:'';position:fixed;left:0;right:0;top:62%;height:3px;z-index:-1;pointer-events:none;background:#FF4FD8;box-shadow:0 0 18px 4px rgba(255,79,216,.6)}
@keyframes pass-grid{to{background-position:0 60px,0 60px,0 0}}
html body.pass-site #hub{position:relative;z-index:1}
@media (max-width:560px){.pass-top{flex-wrap:nowrap;gap:8px}.pass-top h2{font-size:19px}.pass-free{font-size:10px}.pass-t{width:104px}.pass-t .pv{width:62px;height:62px;font-size:32px}.pass-lv b{font-size:24px}}
@media (prefers-reduced-motion:reduce){html body.pass-site::before,.pass-t.ready{animation:none}}`;
  document.head.appendChild(st);

  function applyLook() {
    document.body.classList.toggle('pass-frame', !!(P.pass.frame && has(25)));
    document.body.classList.toggle('pass-site', !!(P.pass.site && has(50)));
  }

  /* ---------- hero button ---------- */
  const hb = document.createElement('button');
  hb.className = 'pill hb passbtn'; hb.id = 'passBtn';
  hb.addEventListener('click', () => { DC.sfx.ui(); openPass(); });
  (document.querySelector('#friendsBtn') || document.querySelector('[data-ui="records"].hb'))?.after(hb);
  const ready = () => R.filter(r => r.n <= lvl() && !has(r.n)).map(r => r.n);
  function paintBtn() {
    const n = ready().length;
    hb.innerHTML = `🎟️ ${L('Arcade Pass', 'Arcade Pass')}<small>${lvl()}/${MAX}</small>${n ? `<span class="fbadge">${n > 9 ? '9+' : n}</span>` : ''}`;
  }

  /* ---------- the pass window ---------- */
  function preview(r) {
    if (r.type === 'av') return `<div class="pv">${r.a}</div>`;
    if (r.type === 'ti') return `<div class="pv ti">${esc(tiName(r.a))}</div>`;
    if (r.type === 'bg') return `<div class="pv" style="background:${r.b}"></div>`;
    if (r.type === 'sk') return `<div class="pv sk"><i style="background:${r.b}">${r.c}</i></div>`;
    if (r.type === 'fx') return `<div class="pv fx">${P.avatar}</div>`;
    return `<div class="pv">💰</div>`;
  }
  function name(r) { return r.type === 'av' ? L('Avatar', 'Avatar') + ' ' + r.a : r.type === 'ti' ? '“' + esc(tiName(r.a)) + '”' : r.type === 'end' ? L('Neon Arcade + Vault Bandit', 'Neon Arcade + Vault Bandit') : esc(r.a); }
  function tile(r, cur) {
    const own = has(r.n), reach = r.n <= cur, isReady = reach && !own;
    const state = own ? `<span class="own">✓ ${L('Owned', 'Teu')}</span>` : isReady ? `<button class="big" data-claim="${r.n}">${L('Claim', 'Resgatar')}</button>` : `<span class="lk">🔒 ${L('Level', 'Nível')} ${r.n}</span>`;
    return `<div class="pass-t${reach ? '' : ' lock'}${isReady ? ' ready' : ''}${r.n === cur ? ' cur' : ''}${r.type === 'end' ? ' end' : ''}" data-n="${r.n}"><span class="n">LV ${r.n}</span>${preview(r)}<b>${name(r)}</b><small>${TYPE[r.type]}</small>${state}</div>`;
  }
  function body(w) {
    const lv = levelOf(P.xp), cur = lv.t, rd = ready(), tl = titles();
    w.querySelector('.pass-body').innerHTML = `
      <div class="pass-top"><h2>ARCADE PASS</h2><span class="pass-free">FREE</span>
        <div class="pass-lv"><b>${cur}<span style="font-size:16px;color:var(--muted)">/${MAX}</span></b><small>${L('pass level', 'nível do passe')}</small></div></div>
      <div class="pass-bar"><i style="width:${(lv.pct * 100).toFixed(1)}%"></i></div>
      <div class="pass-xp"><span>${cur < MAX ? L(`${lv.into} / ${lv.need} XP to level ${cur + 1}`, `${lv.into} / ${lv.need} XP para o nível ${cur + 1}`) : L('Pass complete! 🏆', 'Passe completo! 🏆')}</span><span>${L('Every XP you earn counts', 'Todo o XP que ganhas conta')}</span></div>
      ${rd.length > 1 ? `<button class="big sm" data-claimall style="margin:0 0 10px">${L(`Claim all (${rd.length})`, `Resgatar tudo (${rd.length})`)}</button>` : ''}
      <div class="pass-track">${R.map(r => tile(r, cur)).join('')}</div>
      <div class="pass-own">
        <h3 class="ah" style="margin:6px 0 0">${L('Your title', 'O teu título')} <span>${tl.length}/${R.filter(r => r.type === 'ti').length}</span></h3>
        <div class="pass-chips">${tl.length ? [`<button data-ti="" class="${P.pass.title ? '' : 'on'}">${L('Level title', 'Título de nível')}</button>`, ...tl.map(t => `<button data-ti="${esc(t)}" class="${P.pass.title === t ? 'on' : ''}">${esc(tiName(t))}</button>`)].join('') : `<span class="muted" style="font-size:13px">${L('Claim a title reward to show it on your profile.', 'Resgata um título para o mostrares no perfil.')}</span>`}</div>
        <h3 class="ah" style="margin:6px 0 0">${L('Extras', 'Extras')}</h3>
        <div class="pass-chips">
          <button data-tg="frame" class="${P.pass.frame && has(25) ? 'on' : ''}" ${has(25) ? '' : 'disabled'}>🖼️ ${L('Pixel Frame', 'Moldura Pixel')}${has(25) ? '' : ' · LV 25'}</button>
          <button data-tg="site" class="${P.pass.site && has(50) ? 'on' : ''}" ${has(50) ? '' : 'disabled'}>🌆 ${L('Neon Arcade background', 'Fundo Neon Arcade')}${has(50) ? '' : ' · LV 50'}</button>
          <button data-play ${unlocked() ? '' : 'disabled'}>💰 ${L('Play Vault Bandit', 'Jogar Vault Bandit')}${unlocked() ? '' : ' · LV 50'}</button>
        </div>
        <p class="muted" style="font-size:12.5px;margin:2px 0 0">${L('Avatars, skins and backgrounds you claim show up in your profile.', 'Avatares, skins e fundos que resgatas aparecem no teu perfil.')}</p>
      </div>`;
  }
  function claim(n, quiet) {
    if (has(n) || n > lvl()) return;
    P.pass.claimed.push(n); META.save();
    const r = at(n);
    if (r.type === 'end') { syncGame(); P.pass.site = true; META.save(); applyLook(); dispatchEvent(new HashChangeEvent('hashchange')); }
    if (r.type === 'fx') { P.pass.frame = true; META.save(); applyLook(); }
    if (!quiet) {
      DC.sfx.win(); META.confetti(r.type === 'end' ? 260 : 90);
      if (r.type === 'end') META.toast('🏆', L('ARCADE PASS COMPLETE', 'ARCADE PASS COMPLETO'), L('Neon Arcade background + Vault Bandit unlocked!', 'Fundo Neon Arcade + Vault Bandit desbloqueados!'), true);
    }
  }
  function openPass() {
    META.closeModal(); DC.audio.get();
    const w = document.createElement('div'); w.className = 'mmodal'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', 'Arcade Pass');
    w.innerHTML = `<div class="mcard wide pass-card"><button class="mx" aria-label="Close">✕</button><div class="pass-body"></div></div>`;
    document.body.appendChild(w); document.body.classList.add('modal-open');
    body(w);
    const scrollToCur = (smooth) => { const el = w.querySelector(`.pass-t[data-n="${Math.min(MAX, (ready()[0] || lvl()))}"]`), tr = w.querySelector('.pass-track'); if (el && tr) tr.scrollTo({ left: el.offsetLeft - tr.clientWidth / 2 + el.clientWidth / 2, behavior: smooth ? 'smooth' : 'auto' }); };
    requestAnimationFrame(() => scrollToCur(false));
    w.addEventListener('click', e => {
      if (e.target === w || e.target.closest('.mx')) { DC.sfx.ui(); META.closeModal(); return; }
      const t = e.target.closest('button'); if (!t || t.disabled) return;
      const keep = w.querySelector('.pass-track').scrollLeft;
      if (t.dataset.claim) { claim(+t.dataset.claim); }
      else if ('claimall' in t.dataset) { const list = ready(); list.forEach(n => claim(n, true)); DC.sfx.win(); META.confetti(160); if (list.includes(50)) META.toast('🏆', L('ARCADE PASS COMPLETE', 'ARCADE PASS COMPLETO'), L('Neon Arcade background + Vault Bandit unlocked!', 'Fundo Neon Arcade + Vault Bandit desbloqueados!'), true); }
      else if ('ti' in t.dataset) { P.pass.title = t.dataset.ti; META.save(); DC.sfx.pop(1.2); dispatchEvent(new HashChangeEvent('hashchange')); }
      else if (t.dataset.tg) { P.pass[t.dataset.tg] = !P.pass[t.dataset.tg]; META.save(); applyLook(); DC.sfx.pop(1.2); }
      else if ('play' in t.dataset) { META.closeModal(); location.hash = '#/play/vaultbandit'; return; }
      else return;
      body(w); paintBtn(); w.querySelector('.pass-track').scrollLeft = keep;
    });
    setTimeout(() => w.querySelector('.mx').focus(), 30);
  }

  /* ---------- level-up pings ---------- */
  function tick() {
    const n = lvl();
    if (n > P.pass.seen) {
      if (P.pass.seen > 0) { META.toast('🎟️', L(`Arcade Pass level ${n}!`, `Arcade Pass nível ${n}!`), L(`New reward: ${name(at(n)).replace(/<[^>]+>/g, '')}`, `Nova recompensa: ${name(at(n)).replace(/<[^>]+>/g, '')}`)); DC.sfx.level(); }
      P.pass.seen = n; META.save();
    }
    paintBtn();
  }
  setInterval(tick, 2000);
  addEventListener('hashchange', () => setTimeout(tick, 50));

  syncGame(); applyLook(); tick();
  window.DRPASS = { open: openPass, has, level: lvl, titleOk: t => titles().includes(t), title: () => P.pass.title && titles().includes(P.pass.title) ? tiName(P.pass.title) : '', levelOf, rewards: R };
})();
