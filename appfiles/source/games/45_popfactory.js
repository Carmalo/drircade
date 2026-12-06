/* ===== 45 Pop Factory (inspired by idle clicker games) ===== */
DC.register({
  id: 'popfactory', cat: 'chill', isNew: true, name: 'Pop Factory', emoji: '🏭', color: '#5CC8FF', unit: '', tag: 'Click, build, pop millions',
  how: 'Tap the giant bubble to pop it. Spend pops on machines that pop for you, even while you\'re away. Your all-time pops go on the leaderboard.',
  create(api) {
    const S = DC.sfx, st = api.stage; st.style.padding = '6px';
    const B = [
      { id: 'wand', n: 'Bubble Wand', i: '🪄', base: 15, pps: .2 },
      { id: 'kid', n: 'Bubble Kid', i: '🧒', base: 100, pps: 1.2 },
      { id: 'bot', n: 'Pop Bot', i: '🤖', base: 1100, pps: 8 },
      { id: 'farm', n: 'Foam Farm', i: '🧼', base: 12000, pps: 47 },
      { id: 'factory', n: 'Fizz Factory', i: '🏭', base: 130000, pps: 260 },
      { id: 'mine', n: 'Soap Mine', i: '⛏️', base: 1.4e6, pps: 1400 },
      { id: 'lab', n: 'Bubble Lab', i: '🧪', base: 2e7, pps: 7800 },
      { id: 'portal', n: 'Foam Portal', i: '🌀', base: 3.3e8, pps: 44000 },
      { id: 'galaxy', n: 'Suds Galaxy', i: '🌌', base: 5.1e9, pps: 260000 },
    ];
    const UP = [
      { id: 'c1', n: 'Pointy Finger', i: '👉', cost: 100, d: 'Clicks pop 2×', f: s => s.click *= 2 },
      { id: 'c2', n: 'Double Tap', i: '✌️', cost: 5000, d: 'Clicks pop 2×', f: s => s.click *= 2 },
      { id: 'c3', n: 'Pop Gloves', i: '🧤', cost: 5e5, d: 'Clicks also get 1% of your pops/sec', f: s => s.clickPct += .01 },
      { id: 'w2', n: 'Long Wands', i: '🪄', cost: 500, d: 'Wands 2×', f: s => s.mul.wand *= 2, need: ['wand', 1] },
      { id: 'k2', n: 'Juice Boxes', i: '🧃', cost: 2000, d: 'Kids 2×', f: s => s.mul.kid *= 2, need: ['kid', 1] },
      { id: 'b2', n: 'Turbo Bots', i: '🔋', cost: 25000, d: 'Bots 2×', f: s => s.mul.bot *= 2, need: ['bot', 1] },
      { id: 'f2', n: 'Rainy Season', i: '🌧️', cost: 3e5, d: 'Farms 2×', f: s => s.mul.farm *= 2, need: ['farm', 1] },
      { id: 'x2', n: 'Night Shift', i: '🌙', cost: 3e6, d: 'Factories 2×', f: s => s.mul.factory *= 2, need: ['factory', 1] },
      { id: 'all', n: 'Golden Soap', i: '🧈', cost: 5e7, d: 'Everything 1.5×', f: s => s.all *= 1.5 },
      { id: 'all2', n: 'Bubble Physics', i: '⚛️', cost: 2e9, d: 'Everything 2×', f: s => s.all *= 2 },
    ];
    const def = () => ({ pops: 0, total: 0, own: {}, ups: [], click: 1, clickPct: 0, mul: Object.fromEntries(B.map(b => [b.id, 1])), all: 1, last: Date.now(), clicks: 0 });
    let s = Object.assign(def(), DC.store.get('popfactory', {}));
    for (const u of s.ups) { const up = UP.find(x => x.id === u); } // multipliers are stored directly
    s.mul = Object.assign(Object.fromEntries(B.map(b => [b.id, 1])), s.mul);
    const cost = b => Math.ceil(b.base * Math.pow(1.15, s.own[b.id] || 0));
    const pps = () => B.reduce((a, b) => a + (s.own[b.id] || 0) * b.pps * s.mul[b.id], 0) * s.all;
    const fmt = n => { if (n < 1000) return (Math.round(n * 10) / 10).toLocaleString(); const u = ['K', 'M', 'B', 'T', 'Qa', 'Qi']; let i = -1; while (n >= 1000 && i < u.length - 1) { n /= 1000; i++; } return n.toFixed(n < 10 ? 2 : n < 100 ? 1 : 0) + u[i]; };
    // offline earnings (max 8 hours, half speed)
    const away = Math.min(8 * 3600, (Date.now() - s.last) / 1000), earned = away > 30 ? pps() * away * .5 : 0;
    if (earned > 0) { s.pops += earned; s.total += earned; }
    const root = document.createElement('div'); root.className = 'pf';
    root.innerHTML = `<style>
      .pf{width:100%;max-width:980px;height:100%;display:grid;grid-template-columns:1fr 1fr;gap:14px;min-height:0;user-select:none;-webkit-user-select:none}
      @media (max-width:700px){.pf{grid-template-columns:1fr;grid-template-rows:auto 1fr}}
      .pf .l{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;position:relative;min-height:0}
      .pf .cnt{font-size:clamp(30px,6vw,48px);font-weight:700;line-height:1}
      .pf .pps{color:var(--muted);font-weight:600}
      .pf .bub{width:min(260px,52vw);aspect-ratio:1;border-radius:50%;border:0;cursor:pointer;position:relative;margin:10px 0;
        background:radial-gradient(circle at 32% 28%,#fff 0 7%,rgba(255,255,255,.5) 8% 14%,transparent 15%),radial-gradient(circle at 50% 50%,rgba(170,225,255,.25),rgba(92,200,255,.55) 70%,rgba(185,140,255,.8));
        box-shadow:inset 0 0 0 4px rgba(230,248,255,.7),0 20px 50px -10px rgba(92,200,255,.6);transition:transform .08s;animation:pfb 3s ease-in-out infinite}
      @keyframes pfb{50%{transform:scale(1.03) rotate(2deg)}}
      .pf .bub:active{transform:scale(.92)!important;animation:none}
      .pf .fly{position:absolute;pointer-events:none;font-weight:700;color:#FFD34D;font-size:22px;animation:pff .9s forwards;text-shadow:0 2px 0 #3a2a00}
      @keyframes pff{to{transform:translateY(-80px);opacity:0}}
      .pf .r{background:var(--panel);border-radius:20px;padding:12px;overflow:auto;min-height:0}
      .pf h3{margin:4px 4px 8px;font-size:16px;color:var(--yellow)}
      .pf .ups{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}
      .pf .up{width:46px;height:46px;border-radius:12px;border:2px solid var(--line);background:var(--bg);font-size:22px;position:relative}
      .pf .up:disabled{opacity:.35}
      .pf .it{display:grid;grid-template-columns:44px 1fr auto;gap:10px;align-items:center;width:100%;text-align:left;border:0;border-radius:14px;background:var(--bg);padding:8px 12px 8px 8px;margin-bottom:6px;color:var(--ink)}
      .pf .it:disabled{opacity:.4}
      .pf .it:not(:disabled):hover{background:var(--line)}
      .pf .it .e{font-size:30px;text-align:center}
      .pf .it b{display:block;font-size:15px}.pf .it small{color:var(--muted);font-size:12px}
      .pf .it .o{font-size:22px;font-weight:700;color:var(--muted)}
      .pf .tip{position:fixed;left:50%;top:80px;transform:translateX(-50%);background:var(--yellow);color:#3B2400;font-weight:600;padding:8px 14px;border-radius:12px;z-index:6}
    </style>
    <div class="l"><div class="cnt">0</div><div class="pps">0 per second</div><button class="bub" aria-label="Pop the bubble"></button><div class="pps tot"></div></div>
    <div class="r"><h3>Upgrades</h3><div class="ups"></div><h3>Machines</h3><div class="shop"></div></div>`;
    st.appendChild(root);
    const $ = q => root.querySelector(q), bub = $('.bub'), shop = $('.shop'), ups = $('.ups');
    if (earned > 0) { const tip = document.createElement('div'); tip.className = 'tip'; tip.textContent = `While you were away: +${fmt(earned)} pops`; root.appendChild(tip); api.after(3500, () => tip.remove()); S.coin(1); }
    shop.innerHTML = B.map(b => `<button class="it" data-b="${b.id}"><span class="e">${b.i}</span><span><b>${b.n}</b><small class="c"></small></span><span class="o">0</span></button>`).join('');
    function render() {
      $('.cnt').textContent = fmt(Math.floor(s.pops)); $('.pps').textContent = `${fmt(pps())} per second`; $('.tot').textContent = `All-time: ${fmt(s.total)} pops`;
      B.forEach((b, i) => {
        const el = shop.querySelector(`[data-b=${b.id}]`), c = cost(b), seen = i === 0 || (s.own[B[i - 1].id] || 0) > 0 || s.total >= b.base * .5;
        el.hidden = !seen; el.disabled = s.pops < c;
        el.querySelector('.c').textContent = `🫧 ${fmt(c)} · +${fmt(b.pps * s.mul[b.id] * s.all)}/s`; el.querySelector('.o').textContent = s.own[b.id] || 0;
      });
      const avail = UP.filter(u => !s.ups.includes(u.id) && (!u.need || (s.own[u.need[0]] || 0) >= u.need[1]) && s.total >= u.cost * .3);
      const key = avail.map(u => u.id).join();
      if (ups.dataset.k !== key) { ups.dataset.k = key; ups.innerHTML = avail.map(u => `<button class="up" data-u="${u.id}" title="${u.n}: ${u.d} (🫧 ${fmt(u.cost)})">${u.i}</button>`).join('') || '<small style="color:var(--muted)">Keep popping to unlock upgrades</small>'; }
      ups.querySelectorAll('[data-u]').forEach(b => b.disabled = s.pops < UP.find(u => u.id === b.dataset.u).cost);
    }
    function save() { s.last = Date.now(); DC.store.set('popfactory', s); }
    let lastRec = 0;
    function rec() { const v = Math.floor(s.total); if (v > lastRec * 1.05 + 10) { lastRec = v; api.record(v); } api.score(Math.floor(s.total)); }
    api.on(bub, 'pointerdown', e => {
      e.preventDefault(); const v = s.click + pps() * s.clickPct; s.pops += v; s.total += v; s.clicks++;
      S.pop(.9 + Math.random() * .5); if (s.clicks % 25 === 0) S.bigpop(1.2);
      const r = root.getBoundingClientRect(), f = document.createElement('div'); f.className = 'fly'; f.textContent = '+' + fmt(v);
      f.style.left = (e.clientX - r.left - 20) + 'px'; f.style.top = (e.clientY - r.top - 30) + 'px'; root.appendChild(f); setTimeout(() => f.remove(), 900);
      render();
    });
    api.on(shop, 'click', e => { const el = e.target.closest('[data-b]'); if (!el || el.disabled) return; const b = B.find(x => x.id === el.dataset.b), c = cost(b); if (s.pops < c) return; s.pops -= c; s.own[b.id] = (s.own[b.id] || 0) + 1; S.coin(1 + (s.own[b.id] % 10) * .05); el.animate([{ transform: 'scale(.95)' }, { transform: 'scale(1)' }], 200); render(); save(); });
    api.on(ups, 'click', e => { const el = e.target.closest('[data-u]'); if (!el || el.disabled) return; const u = UP.find(x => x.id === el.dataset.u); if (s.pops < u.cost) return; s.pops -= u.cost; s.ups.push(u.id); u.f(s); S.win(); render(); save(); });
    api.every(100, () => { const g = pps() / 10; s.pops += g; s.total += g; render(); });
    api.every(5000, () => { save(); rec(); });
    api.on(window, 'pagehide', save);
    const oldStop = api.stop; api.stop = () => { save(); rec(); oldStop(); };
    api.info('Your factory saves on this device and keeps popping (at half speed) while you\'re away.');
    render(); rec();
  }
});
