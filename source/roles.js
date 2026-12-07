/* ================= drircade roles (GOAT, NONSTOP, ...) =================
   Roles live on the server: drc_role_defs holds each role's theme (name, icon, colours, avatars,
   skins), drc_roles maps a leaderboard player id to a role. Read via RPC drc_role_of, so only the
   owner can hand roles out, and they follow a cloud save to any device. Every role gets the same
   perks: 1000 XP guaranteed on every daily spin, 2x XP on every run, a badge on every live
   leaderboard, and exclusive avatars, skins, profile backgrounds, website backgrounds and effects. */
(() => {
  const $ = s => document.querySelector(s);
  const S = DC.store, P = META.P, pt = DC.lang === 'pt', L = (en, p) => pt ? p : en;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const API = 'https://nuddbldodhammkjwtsyo.supabase.co/rest/v1', KEY = 'sb_publishable_MZ-br375lNHLO0xjQw1hfg_omU0CZG_';
  const HEX = /^#[0-9a-f]{6}$/i, hex = (v, d) => HEX.test(v || '') ? v : d;
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(',');
  const cssOk = c => typeof c === 'string' && c.length < 2500 && /^[#a-zA-Z0-9(),.%\s\/+-]+$/.test(c);

  // cached so the look appears instantly, then re-checked with the server
  let R = S.get('roleinfo', null); // { role, theme }
  if (S.get('role', null) === 'goat' && !R) R = { role: 'goat', theme: null }; // from the first GOAT version
  const has = () => !!(R && R.role && R.theme);
  const O = Object.assign({ site: 'summit', trail: true, aura: true, double: true }, S.get('role_opts', S.get('goat_opts', {})));
  const saveO = () => S.set('role_opts', O);

  let T = null; // resolved theme
  function resolve() {
    if (!has()) { T = null; return; }
    const t = R.theme;
    if (t.badge_only) { T = null; return; } // e.g. ADMIN: leaderboard badge only, no perks or effects
    T = {
      id: R.role, label: String(t.label || R.role).slice(0, 16), icon: t.icon || '⭐',
      c1: hex(t.c1, '#FFD34D'), c2: hex(t.c2, '#FFF2A8'), deep: hex(t.deep, '#2A1B5C'),
      crown: L(t.crown_en, t.crown_pt) || L(`YOU ARE ${String(t.label || R.role).toUpperCase()}`, `TU ÉS ${String(t.label || R.role).toUpperCase()}`),
      avatars: Array.isArray(t.avatars) && t.avatars.length ? t.avatars.slice(0, 24) : [t.icon || '⭐'],
      rain: Array.isArray(t.rain) && t.rain.length ? t.rain : [t.icon || '⭐'],
      skins: Array.isArray(t.skins) ? t.skins.slice(0, 8) : [], extra: t.extra || '',
      spinXp: Math.round(DC.clamp(+t.spin_xp || 1000, 1, 100000)), mult: DC.clamp(+t.xp_mult || 2, 1, 10),
      // custom backgrounds straight from the role's theme (CSS background values, no urls)
      sites: (Array.isArray(t.sites) ? t.sites : []).filter(x => x && cssOk(x.css)).slice(0, 6).map((x, i) => ({ id: 'c' + i, n: String(x.n || 'Custom').slice(0, 24), icon: x.icon || '🌌', css: x.css, anim: x.anim === 'drift' })),
      bgs: (Array.isArray(t.bgs) ? t.bgs : []).filter(x => x && cssOk(x.css)).slice(0, 8).map(x => ({ n: String(x.n || 'Custom').slice(0, 24), css: x.css })),
      defSite: typeof t.default_site === 'string' ? t.default_site : '',
    };
  }

  /* ---------- exclusive stuff, built from the role's theme ---------- */
  let R_SKINS = [], R_BGS = [], ACH = null;
  function build() {
    if (!T) { R_SKINS = []; R_BGS = []; ACH = null; return; }
    const { label, icon, c1, c2, deep } = T;
    R_SKINS = (T.skins.length ? T.skins : [{ n: label, hat: icon, col: c1 }]).map((k, i) => ({ id: 'role-sk' + i, n: String(k.n || label).slice(0, 18), col: hex(k.col, c1), hat: k.hat || icon, lvl: 1, role: 1 }));
    R_BGS = [
      { id: 'role-summit', n: `${label} Summit`, css: `linear-gradient(to top right,${deep} 49.5%,transparent 50%) 0 100%/62% 62% no-repeat,linear-gradient(to top left,color-mix(in srgb,${deep} 70%,${c1}) 49.5%,transparent 50%) 100% 100%/72% 78% no-repeat,radial-gradient(circle at 72% 24%,${c2} 0 9%,transparent 10%),linear-gradient(180deg,${c1},${c2})` },
      { id: 'role-legends', n: 'Hall of Legends', css: `radial-gradient(ellipse at 50% 0%,${c1}aa,transparent 60%),repeating-linear-gradient(90deg,#2A1B5C 0 22px,#1A1030 22px 26px),#140E28` },
      { id: 'role-prism', n: `${label} Prism`, css: `conic-gradient(from 45deg,${c1},${c2},#FFFFFF,${c1},${deep},${c2},${c1})` },
      { id: 'role-velvet', n: 'Royal Velvet', css: `radial-gradient(${c1}66 1.5px,transparent 2px) 0 0/18px 18px,linear-gradient(135deg,${deep},#140E28)` },
      { id: 'role-trophy', n: 'Trophy Room', css: `radial-gradient(circle at 50% 40%,${c2},${c1} 25%,color-mix(in srgb,${c1} 55%,${deep}) 45%,${deep} 75%)` },
      { id: 'role-rush', n: `${label} Rush`, css: `repeating-linear-gradient(-20deg,${c1}55 0 3px,transparent 3px 26px),linear-gradient(135deg,#140E28,${deep})` },
    ];
    T.bgs.forEach((x, i) => R_BGS.push({ id: 'role-c' + i, n: x.n, css: x.css }));
    if (T.extra === 'kebab') R_BGS.push({ id: 'role-kebab', n: 'Kebab Kingdom', css: 'repeating-linear-gradient(0deg,#C9772F 0 10px,#8A4A1C 10px 14px,#E8A26A 14px 22px,#5EE07A 22px 25px,#E8524A 25px 28px)' });
    R_BGS.forEach(b => { b.lvl = 1; b.role = 1; });
    ACH = ['role-' + T.id, icon, label, `Get the ${label} role from the owner`, () => has()];
  }
  const SITES = () => [
    ['summit', '🏔️', L('Summit', 'Cume')],
    ['legends', '🏛️', L('Hall of Legends', 'Salão das Lendas')],
    ['stars', '🌠', L('Galaxy', 'Galáxia')],
    ['rush', '💨', L('Rush', 'Velocidade')],
    ...(T?.sites || []).map(x => [x.id, x.icon, x.n]),
    ...(T?.extra === 'kebab' ? [['kebab', '🥙', L('Kebab Kingdom', 'Reino dos Kebabs')]] : []),
    ['off', '🚫', L('Normal', 'Normal')],
  ];
  const ALL_SITES = ['summit', 'legends', 'stars', 'rush', 'kebab'];

  function syncLists() {
    const strip = arr => { for (let i = arr.length - 1; i >= 0; i--) if (arr[i].role) arr.splice(i, 1); };
    strip(META.SKINS); strip(META.BGS);
    for (let i = META.A.length - 1; i >= 0; i--) if (String(META.A[i][0]).startsWith('role-')) META.A.splice(i, 1);
    if (T) { META.SKINS.push(...R_SKINS); META.BGS.push(...R_BGS); META.A.push(ACH); }
  }

  /* ---------- styles (colours come from CSS variables set per role) ---------- */
  const st = document.createElement('style');
  st.textContent = `
body.rsite-summit{background:radial-gradient(ellipse 90% 55% at 50% -5%,rgba(var(--r1),.26),transparent 70%),linear-gradient(to top right,color-mix(in srgb,var(--rdeep) 45%,#0B0716) 49.7%,transparent 50%) 0 100%/58vw 34vh no-repeat,linear-gradient(to top left,color-mix(in srgb,var(--rdeep) 32%,#0B0716) 49.7%,transparent 50%) 100% 100%/68vw 42vh no-repeat,linear-gradient(180deg,#1A1030,#0B0716);background-attachment:fixed}
body.rsite-legends{background:radial-gradient(ellipse 70% 45% at 50% -8%,rgba(var(--r1),.3),transparent 70%),repeating-linear-gradient(90deg,rgba(var(--r1),.045) 0 46px,transparent 46px 120px),linear-gradient(180deg,#160D2C,#0B0716);background-attachment:fixed}
body.rsite-stars{background:radial-gradient(rgba(var(--r2),.9) 1px,transparent 1.6px) 0 0/90px 90px,radial-gradient(rgba(var(--r1),.55) 1px,transparent 1.4px) 45px 30px/60px 60px,radial-gradient(ellipse 80% 60% at 80% 10%,rgba(185,140,255,.18),transparent 70%),linear-gradient(180deg,#0E0822,#06040F);background-attachment:fixed;animation:role-stars 40s linear infinite}
@keyframes role-stars{to{background-position:0 90px,45px 90px,0 0,0 0}}
body.rsite-rush{background:repeating-linear-gradient(-20deg,rgba(var(--r1),.07) 0 2px,transparent 2px 64px),radial-gradient(ellipse 80% 50% at 50% -5%,rgba(var(--r1),.22),transparent 70%),linear-gradient(180deg,#120B26,#08051A);background-size:400px 400px,100% 100%,100% 100%;background-attachment:fixed;animation:role-rush 6s linear infinite}
@keyframes role-rush{to{background-position:400px 0,0 0,0 0}}
@keyframes role-drift{to{background-position-y:-1200px}}
body.rsite-kebab{background:radial-gradient(ellipse 90% 50% at 50% 115%,rgba(255,138,76,.32),transparent 65%),repeating-linear-gradient(-12deg,rgba(201,119,47,.07) 0 14px,transparent 14px 40px),linear-gradient(180deg,#1E1022,#120A14);background-attachment:fixed}
body.hasrole #hub{position:relative;z-index:1}
body.hasrole .ppill{box-shadow:0 4px 0 #0D0820,0 0 0 2px var(--rc1),0 0 18px rgba(var(--r1),.45)}
body.hasrole .ppill .pinfo b::after{content:' ' var(--ricon);font-size:12px}
.role-tag{display:inline-block;align-self:flex-start;margin:6px 0 0 8px;font:700 13px/1 Fredoka,system-ui,sans-serif;letter-spacing:.12em;color:#1A1030;background:linear-gradient(90deg,var(--rc1),var(--rc2),var(--rc1));background-size:200% 100%;border-radius:8px;padding:4px 8px;animation:role-sheen 3s linear infinite;vertical-align:top}
@keyframes role-sheen{to{background-position:-200% 0}}
.role-hb{box-shadow:0 4px 0 #0D0820,0 0 0 2px var(--rc1)!important;animation:role-bob 2.6s ease-in-out infinite}
@keyframes role-bob{50%{transform:translateY(-3px) rotate(-6deg)}}
.role-chip{display:inline-block;font-size:12px;font-weight:700;letter-spacing:.06em;color:#1A1030;background:linear-gradient(90deg,var(--rc1),var(--rc2));border-radius:999px;padding:2px 8px;vertical-align:2px}
.role-sep{grid-column:1/-1;font-size:12px;font-weight:700;letter-spacing:.08em;color:var(--rc1);margin-top:6px}
.avpick .role-av{box-shadow:inset 0 0 0 2px var(--rc1)}
body.hasrole .spinbtn{background:linear-gradient(90deg,var(--rc1),var(--rc2),var(--rc1))!important;background-size:200% 100%!important;color:#1A1030!important;animation:role-sheen 3s linear infinite,wig 2.4s ease-in-out infinite!important}
.role-aura{position:fixed;inset:0;pointer-events:none;z-index:0;overflow:hidden}
.role-aura span{position:absolute;bottom:-60px;font-size:var(--s);opacity:.13;animation:role-float var(--d) linear infinite;animation-delay:var(--w)}
@keyframes role-float{to{transform:translateY(-120vh) rotate(var(--r))}}
.role-trail{position:fixed;inset:0;pointer-events:none;z-index:2147482990}
.role-rain{position:fixed;inset:0;pointer-events:none;z-index:2147482995;overflow:hidden}
.role-rain span{position:absolute;top:-60px;animation:role-fall var(--d) cubic-bezier(.4,.1,.7,1) forwards;animation-delay:var(--w)}
@keyframes role-fall{to{transform:translateY(115vh) rotate(var(--r))}}
.role-crown{position:fixed;inset:0;z-index:2147483001;display:grid;place-items:center;background:radial-gradient(circle,color-mix(in srgb,var(--rdeep) 90%,transparent),rgba(11,7,22,.96) 70%);padding:20px;animation:role-in .4s ease-out}
.role-crown.out{opacity:0;transition:opacity .4s}
@keyframes role-in{from{opacity:0}}
.role-ccard{text-align:center;max-width:420px;color:#F4EEFF}
.role-big{font-size:120px;line-height:1;animation:role-land .9s cubic-bezier(.3,1.8,.5,1) both;filter:drop-shadow(0 10px 0 rgba(0,0,0,.35))}
@keyframes role-land{from{transform:translateY(-60vh) rotate(-40deg) scale(.4)}}
.role-ccard h2{margin:16px 0 4px;font-size:clamp(28px,7vw,40px);letter-spacing:.06em;background:linear-gradient(90deg,var(--rc1),var(--rc2),var(--rc1));background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:role-sheen 3s linear infinite}
.role-ccard ul{list-style:none;padding:0;margin:16px 0 18px;display:grid;gap:6px;text-align:left}
.role-ccard li{background:rgba(var(--r1),.1);border-radius:12px;padding:8px 12px;font-weight:600;font-size:15px}
.role-card{background:linear-gradient(180deg,color-mix(in srgb,var(--rdeep) 70%,#1F1640),#1F1640 40%)!important;box-shadow:0 8px 0 #0D0820,0 0 0 2px var(--rc1)!important}
.role-head{display:flex;gap:14px;align-items:center;margin-bottom:12px}
.role-head .gl{font-size:54px;line-height:1;filter:drop-shadow(0 4px 0 rgba(0,0,0,.35))}
.role-head h2{margin:0;font-size:28px;color:var(--rc1)}
.role-head p{margin:2px 0 0}
.role-perks{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin:0 0 14px}
.role-perks div{background:rgba(var(--r1),.09);border-radius:14px;padding:10px 12px}
.role-perks b{display:block;font-size:22px}
.role-perks small{color:#E4DDF2;font-size:13px}
.role-sites,.role-tg{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 14px}
.role-sites button,.role-tg button{font:inherit;font-weight:600;font-size:14px;color:#F4EEFF;background:rgba(255,255,255,.06);border:2px solid color-mix(in srgb,var(--rc1) 30%,#1F1640);border-radius:14px;padding:8px 12px;cursor:pointer}
.role-sites button.on,.role-tg button.on{border-color:var(--rc1);background:rgba(var(--r1),.18)}
.role-spin{display:flex;align-items:center;gap:10px;flex-wrap:wrap;background:rgba(var(--r1),.12);border-radius:16px;padding:12px 14px;margin:0 0 14px;font-weight:600}
.role-spin .big{margin:0}
@media (max-width:560px){body.hasrole .tright .ibtn[data-ui=records]{display:none}body.hasrole .tright{gap:6px}body.hasrole .ppill{max-width:40vw}body.hasrole .tright .ibtn{width:40px;height:40px;font-size:17px}body.hasrole .tright .langbtn{width:auto;padding:0 8px;font-size:13px}.role-perks{grid-template-columns:1fr 1fr}}
@media (prefers-reduced-motion:reduce){body.rsite-custom,body.rsite-stars,body.rsite-rush,.role-tag,.role-hb,.role-aura span,.role-big,.role-ccard h2{animation:none!important}}`;
  document.head.appendChild(st);

  /* ---------- sounds ---------- */
  function baa() { // little synth goat "baa"
    const a = DC.audio.get(); if (!a) return;
    const t = a.currentTime, o = a.createOscillator(), g = a.createGain(), f = a.createBiquadFilter(), lfo = a.createOscillator(), lg = a.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(420, t); o.frequency.linearRampToValueAtTime(380, t + .55);
    lfo.frequency.value = 24; lg.gain.value = 26; lfo.connect(lg).connect(o.frequency);
    f.type = 'bandpass'; f.frequency.value = 1300; f.Q.value = 2.2;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.35, t + .04); g.gain.setValueAtTime(.3, t + .4); g.gain.exponentialRampToValueAtTime(.0001, t + .65);
    o.connect(f).connect(g).connect(DC.audio.master); o.start(t); lfo.start(t); o.stop(t + .7); lfo.stop(t + .7);
  }
  function zap() { // electric rising zap
    const a = DC.audio.get(); if (!a) return;
    const t = a.currentTime;
    for (let i = 0; i < 3; i++) {
      const o = a.createOscillator(), g = a.createGain(); o.type = i ? 'square' : 'sawtooth';
      o.frequency.setValueAtTime(180 * (i + 1), t + i * .06); o.frequency.exponentialRampToValueAtTime(1600 * (i + 1), t + i * .06 + .28);
      g.gain.setValueAtTime(.0001, t + i * .06); g.gain.exponentialRampToValueAtTime(.12, t + i * .06 + .02); g.gain.exponentialRampToValueAtTime(.0001, t + i * .06 + .32);
      o.connect(g).connect(DC.audio.master); o.start(t + i * .06); o.stop(t + i * .06 + .35);
    }
  }
  const voice = () => (T?.id === 'goat' ? baa() : zap());

  /* ---------- effects ---------- */
  function rain(n = 60, set) {
    set = set || T?.rain || ['⭐'];
    const r = document.createElement('div'); r.className = 'role-rain';
    r.innerHTML = Array.from({ length: n }, () => `<span style="left:${(Math.random() * 100).toFixed(1)}vw;font-size:${Math.round(22 + Math.random() * 34)}px;--d:${(1.8 + Math.random() * 1.8).toFixed(2)}s;--w:${(Math.random() * 1.2).toFixed(2)}s;--r:${Math.round(Math.random() * 720 - 360)}deg">${DC.pick(set)}</span>`).join('');
    document.body.appendChild(r); setTimeout(() => r.remove(), 4500);
  }
  let aura = null, auraFor = '', trailCv = null, trailRaf = 0, dots = [];
  function applyLook() {
    const on = !!T, b = document.body, root = document.documentElement.style;
    b.classList.toggle('hasrole', on);
    if (on) {
      root.setProperty('--rc1', T.c1); root.setProperty('--rc2', T.c2); root.setProperty('--rdeep', T.deep);
      root.setProperty('--r1', rgb(T.c1)); root.setProperty('--r2', rgb(T.c2)); root.setProperty('--ricon', JSON.stringify(T.icon));
    }
    const sites = SITES().map(s => s[0]); if (on && !sites.includes(O.site)) O.site = sites.includes(T.defSite) ? T.defSite : 'summit';
    for (const id of ALL_SITES) b.classList.toggle('rsite-' + id, on && O.site === id);
    const cs = on && T.sites.find(x => x.id === O.site);
    let cst = $('#roleSiteCss'); if (!cst) { cst = document.createElement('style'); cst.id = 'roleSiteCss'; document.head.appendChild(cst); }
    cst.textContent = cs ? `body.rsite-custom{background:${cs.css};background-attachment:fixed${cs.anim ? ';animation:role-drift 90s linear infinite' : ''}}` : '';
    b.classList.toggle('rsite-custom', !!cs);
    if (b.classList.contains('adm-bg')) for (const id of [...ALL_SITES, 'custom']) b.classList.remove('rsite-' + id); // admin background wins
    const hb = $('#roleBtn'); hb.hidden = !on; if (on) { hb.textContent = T.icon; hb.title = `${T.label} Lounge`; hb.setAttribute('aria-label', `${T.label} Lounge`); }
    let tag = $('.role-tag'); if (on && !tag) { tag = document.createElement('span'); tag.className = 'role-tag'; $('.logo')?.after(tag); } else if (!on && tag) tag.remove();
    if (on && tag) tag.textContent = `${T.icon} ${T.label}`;
    if (aura && (!on || !O.aura || auraFor !== T?.id)) { aura.remove(); aura = null; }
    if (on && O.aura && !aura && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      aura = document.createElement('div'); aura.className = 'role-aura'; auraFor = T.id;
      aura.innerHTML = Array.from({ length: 14 }, (_, i) => `<span style="left:${(i * 7.3 + Math.random() * 4).toFixed(1)}vw;--s:${Math.round(20 + Math.random() * 26)}px;--d:${Math.round(18 + Math.random() * 16)}s;--w:-${Math.round(Math.random() * 30)}s;--r:${Math.round(Math.random() * 360 - 180)}deg">${DC.pick(T.rain)}</span>`).join('');
      document.body.prepend(aura);
    }
    if (on && O.trail && !trailCv && matchMedia('(pointer:fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      trailCv = document.createElement('canvas'); trailCv.className = 'role-trail'; document.body.appendChild(trailCv);
    } else if ((!on || !O.trail) && trailCv) { trailCv.remove(); trailCv = null; dots = []; }
  }
  addEventListener('pointermove', e => {
    if (!trailCv || !T) return;
    dots.push({ x: e.clientX, y: e.clientY, l: 1, r: DC.rand(2, 5), h: Math.random() < .5 ? T.c1 : T.c2 }); if (dots.length > 70) dots.shift();
    if (!trailRaf) trailRaf = requestAnimationFrame(drawTrail);
  }, { passive: true });
  function drawTrail() {
    trailRaf = 0; if (!trailCv) return;
    const d = Math.min(2, devicePixelRatio || 1); if (trailCv.width !== innerWidth * d) { trailCv.width = innerWidth * d; trailCv.height = innerHeight * d; }
    const x = trailCv.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of dots) { p.l -= .04; p.y -= .5; }
    dots = dots.filter(p => p.l > 0);
    for (const p of dots) {
      x.globalAlpha = p.l; x.fillStyle = p.h; x.save(); x.translate(p.x, p.y); x.rotate(p.l * 3);
      const s = p.r * p.l * 1.6; x.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? s * .4 : s; x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } x.closePath(); x.fill(); x.restore();
    }
    x.globalAlpha = 1; if (dots.length) trailRaf = requestAnimationFrame(drawTrail);
  }

  /* ---------- 2x XP on every run ---------- */
  const baseEnd = META.onEnd;
  META.onEnd = (g, o) => {
    const res = baseEnd(g, o);
    if (T && O.double && res && res.total > 0) {
      const bonus = Math.round(res.total * (T.mult - 1)); if (!(bonus > 0)) return res; META.addXP(bonus, true);
      res.parts.push([L(`${T.icon} ${T.label} bonus (${T.mult}x XP)`, `${T.icon} Bónus ${T.label} (${T.mult}x XP)`), bonus]); res.total += bonus; res.after = META.levelOf(P.xp);
    }
    return res;
  };

  /* ---------- profile window extras ---------- */
  new MutationObserver(() => {
    const m = document.querySelector('.mmodal .profm');
    if (!T || !m || m.dataset.role) return; m.dataset.role = 1;
    m.querySelector('.plv')?.insertAdjacentHTML('beforeend', ` <span class="role-chip">${esc(T.icon + ' ' + T.label)}</span>`);
    m.querySelector('.avpick')?.insertAdjacentHTML('beforeend', `<span class="role-sep">${esc(L(`${T.label} only`, `Só para ${T.label}`))}</span>${T.avatars.map(a => `<button data-av="${esc(a)}" class="role-av${a === P.avatar ? ' on' : ''}">${esc(a)}</button>`).join('')}`);
  }).observe(document.body, { childList: true });

  /* ---------- the big reveal ---------- */
  function crown() {
    if (!T) return;
    const name = window.DRLB ? DRLB.name : 'Player';
    const g = document.createElement('div'); g.className = 'role-crown'; g.setAttribute('role', 'dialog'); g.setAttribute('aria-modal', 'true');
    g.innerHTML = `<div class="role-ccard"><div class="role-big">${esc(T.icon)}</div><h2>${esc(T.crown)}</h2>
      <p>${L(`<b>${esc(name)}</b> just got the <b>${esc(T.label)}</b> role on drircade.`, `<b>${esc(name)}</b> acabou de receber o cargo <b>${esc(T.label)}</b> no drircade.`)}</p>
      <ul>
        <li>🎡 ${L(`${T.spinXp} XP guaranteed on every daily spin`, `${T.spinXp} XP garantidos em cada roda diária`)}</li>
        ${T.mult > 1 ? `<li>⚡ ${L(`${T.mult}x XP on every run`, `${T.mult}x XP em cada jogo`)}</li>` : ''}
        <li>🏆 ${L(`${esc(T.label)} badge on every live leaderboard`, `Crachá ${esc(T.label)} em todos os rankings ao vivo`)}</li>
        <li>🌌 ${L(`${SITES().length - 1} website backgrounds + ${R_BGS.length} profile backgrounds`, `${SITES().length - 1} fundos do site + ${R_BGS.length} fundos de perfil`)}</li>
        <li>${esc(T.avatars[0])} ${L(`${T.avatars.length} exclusive avatars + ${R_SKINS.length} skins`, `${T.avatars.length} avatares exclusivos + ${R_SKINS.length} skins`)}</li>
        <li>✨ ${L('Aura, sparkle trail and emoji rain', 'Aura, rasto de brilhos e chuva de emojis')}</li>
      </ul><button class="big">${L('Let’s go', 'Bora')} ${esc(T.icon)}</button></div>`;
    document.body.appendChild(g);
    DC.audio.get(); DC.sfx.level(); setTimeout(() => { voice(); META.confetti(180); rain(50); }, 500);
    g.querySelector('button').onclick = () => { DC.sfx.ui(); g.classList.add('out'); setTimeout(() => { g.remove(); openLounge(); }, 400); };
  }

  /* ---------- the role's lounge ---------- */
  function openLounge() {
    if (!T) return;
    META.closeModal(); DC.audio.get();
    const name = window.DRLB ? DRLB.name : 'Player', spun = P.spinDay === META.today();
    const now = new Date(), mid = new Date(now); mid.setHours(24, 0, 0, 0);
    const left = mid - now, hh = Math.floor(left / 36e5), mm = Math.floor(left % 36e5 / 6e4);
    const w = document.createElement('div'); w.className = 'mmodal'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', `${T.label} Lounge`);
    w.innerHTML = `<div class="mcard wide role-card"><button class="mx" aria-label="Close">✕</button>
      <div class="role-head"><span class="gl">${esc(T.icon)}</span><div><h2>${esc(T.label)} Lounge</h2><p class="muted">${L(`Only ${esc(T.label)} gets in.`, `Só ${esc(T.label)} entra aqui.`)} <b>${esc(name)}</b> · ${esc(P.avatar)}</p></div></div>
      <div class="role-spin">${spun
        ? `<span>🎡 ${L(`Daily spin claimed. Next ${T.spinXp} XP in ${hh}h ${mm}m`, `Roda diária usada. Próximos ${T.spinXp} XP em ${hh}h ${mm}m`)}</span>`
        : `<span>🎡 ${L(`Your ${T.spinXp} XP daily spin is ready`, `A tua roda de ${T.spinXp} XP está pronta`)}</span><button class="big sm" data-a="spin">${L('Spin now', 'Rodar já')}</button>`}</div>
      <div class="role-perks">
        <div><b>${T.spinXp}</b><small>${L('XP every daily spin', 'XP em cada roda diária')}</small></div>
        <div><b>${T.mult}x</b><small>${L('XP on every run', 'XP em cada jogo')}</small></div>
        <div><b>${esc(T.icon)}</b><small>${L('badge on every leaderboard', 'crachá em todos os rankings')}</small></div>
        <div><b>${T.avatars.length}</b><small>${L('exclusive avatars', 'avatares exclusivos')}</small></div>
        <div><b>${R_SKINS.length}</b><small>${L('exclusive skins', 'skins exclusivas')}</small></div>
        <div><b>${R_BGS.length}</b><small>${L('profile backgrounds', 'fundos de perfil')}</small></div>
      </div>
      <h3 class="ah">${L('Website background', 'Fundo do site')}</h3>
      <div class="role-sites">${SITES().map(([id, ic, n]) => `<button data-s="${id}" class="${O.site === id ? 'on' : ''}">${ic} ${esc(n)}</button>`).join('')}</div>
      <h3 class="ah">${L('Effects', 'Efeitos')}</h3>
      <div class="role-tg">
        <button data-o="aura" class="${O.aura ? 'on' : ''}">👑 ${L('Floating aura', 'Aura a flutuar')}</button>
        <button data-o="trail" class="${O.trail ? 'on' : ''}">✨ ${L('Sparkle trail', 'Rasto de brilhos')}</button>
        ${T.mult > 1 ? `<button data-o="double" class="${O.double ? 'on' : ''}">⚡ ${T.mult}x XP</button>` : ''}
        <button data-a="rain">${esc(T.icon)} ${L(`${T.label} rain`, `Chuva ${T.label}`)}</button>
        ${T.extra === 'kebab' ? `<button data-a="kebab">🥙 ${L('Kebab rain', 'Chuva de kebabs')}</button>` : ''}
        <button data-a="voice">🔊 ${T.id === 'goat' ? L('Baa', 'Béé') : L('Zap', 'Zap')}</button>
      </div>
      <p class="muted" style="font-size:13px;margin:0">${L(`${esc(T.label)} avatars, skins and backgrounds are unlocked in your profile. Your role is saved online, so it comes with your cloud save to any device.`, `Os avatares, skins e fundos ${esc(T.label)} estão desbloqueados no teu perfil. O teu cargo está guardado online, por isso vem com o teu save na nuvem para qualquer dispositivo.`)}</p>
    </div>`;
    document.body.appendChild(w); document.body.classList.add('modal-open');
    w.addEventListener('click', e => {
      if (e.target === w || e.target.closest('.mx')) { DC.sfx.ui(); META.closeModal(); return; }
      const s = e.target.closest('[data-s]');
      if (s) { O.site = s.dataset.s; saveO(); applyLook(); w.querySelectorAll('[data-s]').forEach(x => x.classList.toggle('on', x === s)); DC.sfx.pop(1.2); return; }
      const o = e.target.closest('[data-o]');
      if (o) { O[o.dataset.o] = !O[o.dataset.o]; saveO(); applyLook(); o.classList.toggle('on', O[o.dataset.o]); O[o.dataset.o] ? DC.sfx.pop(1.3) : DC.sfx.squish(1.2); return; }
      const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
      if (a === 'spin') { META.closeModal(); window.DRSPIN?.(); }
      if (a === 'rain') { rain(70); voice(); }
      if (a === 'kebab') { rain(70, ['🥙', '🌯', '🍟', '🥤']); DC.sfx.pop(.9); }
      if (a === 'voice') voice();
    });
    setTimeout(() => w.querySelector('.mx').focus(), 30);
  }

  /* ---------- header button + startup ---------- */
  const hb = document.createElement('button');
  hb.className = 'ibtn role-hb'; hb.id = 'roleBtn'; hb.hidden = true;
  hb.addEventListener('click', () => { DC.sfx.ui(); voice(); openLounge(); });
  document.querySelector('.tright')?.prepend(hb);

  function setRole(info) {
    const was = has() ? R.role + JSON.stringify(R.theme) : '';
    R = info && info.role && info.theme ? info : null; S.set('roleinfo', R); S.set('role', R ? R.role : null);
    resolve(); build();
    if (T && (!was || !was.startsWith(T.id)) && T.defSite) { O.site = T.defSite; saveO(); } // new role: start on its own background
    syncLists(); applyLook();
    const now = has() ? R.role + JSON.stringify(R.theme) : '';
    if (was !== now) { META.save(); META.checkAch(); dispatchEvent(new HashChangeEvent('hashchange')); }
    const seen = S.get('role_seen', S.get('goat_crowned', false) ? 'goat' : '');
    if (T && seen !== T.id) { S.set('role_seen', T.id); setTimeout(crown, 600); }
  }
  async function refresh() {
    if (!window.DRLB) return;
    try {
      const r = await fetch(`${API}/rpc/drc_role_of`, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_player: DRLB.player }) });
      if (!r.ok) return; setRole(await r.json());
    } catch {}
  }
  resolve(); build(); syncLists(); applyLook(); refresh();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  window.DRROLE = { get on() { return !!T; }, get role() { return T && T.id; }, get theme() { return T; }, open: openLounge, voice, rain, refresh };
  window.DRGOAT = { get on() { return !!T; }, baa: voice, rain, open: openLounge }; // old name, kept so nothing breaks
})();
