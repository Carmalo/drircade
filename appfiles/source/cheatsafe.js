/* ================= drircade cheatsafe: secret chest =================
   Open it with the tiny keyhole at the bottom of the hub, or by typing "cheatsafe" on the hub.
   Every cheat only touches this device's profile (XP, unlocks, looks). Leaderboard scores are never touched. */
(() => {
  const $ = s => document.querySelector(s);
  const S = DC.store;
  const P = META.P;

  // xp needed to reach a level from zero
  const xpFor = L => { let t = 0; for (let i = 1; i < L; i++) t += META.need(i); return t; };
  const backup = () => { if (!S.get('cs_backup', null)) S.set('cs_backup', structuredClone(P)); };
  let dirty = false;
  const refresh = () => { META.save(); META.checkAch(); dirty = true; };

  /* ---------- looks: rainbow + party mode (persist on this device) ---------- */
  const fx = S.get('cs_fx', { rainbow: false, party: false });
  const applyFx = () => document.body.classList.toggle('cs-rainbow', !!fx.rainbow);
  addEventListener('pointerdown', e => { if (fx.party && !e.target.closest('.cs-wrap')) META.confetti(14, e.clientX, e.clientY); }, true);
  applyFx();

  const CHEATS = [
    { id: 'xp', icon: '💰', name: 'XP Rain', desc: '+2,500 XP, right now', run() { backup(); META.addXP(2500, true); return 'XP Rain: +2,500 XP'; } },
    { id: 'max', icon: '👑', name: 'Max Level', desc: 'Jump to Level 30, unlocks every skin', run() {
      backup(); const t = xpFor(30); if (P.xp >= t) return 'Already Level 30+';
      META.addXP(t - P.xp, true); return 'Level 30 unlocked'; } },
    { id: 'ach', icon: '🏅', name: 'All Achievements', desc: 'Unlocks every badge + secret backgrounds', run() {
      backup(); let n = 0; for (const a of META.A) if (!P.ach[a[0]]) { P.ach[a[0]] = Date.now(); n++; }
      return n ? `${n} achievements unlocked` : 'You already have them all'; } },
    { id: 'spin', icon: '🎡', name: 'Spin Again', desc: 'Resets today’s daily spin', run() {
      backup(); P.spinDay = ''; return 'Daily spin is back'; } },
    { id: 'rainbow', icon: '🌈', name: 'Rainbow Mode', desc: 'The whole arcade shifts colours', toggle: 'rainbow' },
    { id: 'party', icon: '🎉', name: 'Party Mode', desc: 'Confetti on every tap', toggle: 'party' },
    { id: 'undo', icon: '↩️', name: 'Undo Cheats', desc: 'Back to how you were before your first cheat', run() {
      const b = S.get('cs_backup', null); fx.rainbow = fx.party = false; S.set('cs_fx', fx); applyFx();
      if (!b) return 'Nothing to undo';
      for (const k of Object.keys(P)) delete P[k]; Object.assign(P, b); S.set('cs_backup', null);
      return 'Profile restored'; } },
  ];

  /* ---------- the chest ---------- */
  function open() {
    if (document.querySelector('.cs-wrap')) return;
    META.closeModal(); DC.audio.get();
    const opened = S.get('cs_opened', 0), tapsNeeded = opened ? 1 : 3;
    const w = document.createElement('div');
    w.className = 'mmodal cs-wrap'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', 'cheatsafe');
    w.innerHTML = `<div class="mcard cs-card"><button class="mx" aria-label="Close">✕</button>
      <h2 class="cs-title">cheat<span>safe</span></h2>
      <p class="muted cs-sub">${tapsNeeded > 1 ? 'Tap the chest to crack it open' : 'Tap the chest to open it'}</p>
      <button class="cs-chest" aria-label="Open the chest">
        <span class="cs-rays" aria-hidden="true"></span>
        <span class="cs-lid" aria-hidden="true"><i></i></span>
        <span class="cs-body" aria-hidden="true"><span class="cs-lock"></span></span>
      </button>
      <div class="cs-loot" hidden></div>
      <p class="cs-note" hidden>Cheats only change your own profile on this device. Leaderboard scores stay legit.</p>
    </div>`;
    document.body.appendChild(w); document.body.classList.add('modal-open');
    w.addEventListener('click', e => { if (e.target === w || e.target.closest('.mx')) { DC.sfx.ui(); META.closeModal(); } });

    // re-draw the hub (level, unlocks, spin button) once the chest is closed
    const mo = new MutationObserver(() => { if (!document.body.contains(w)) { mo.disconnect(); if (dirty) { dirty = false; dispatchEvent(new HashChangeEvent('hashchange')); } } });
    mo.observe(document.body, { childList: true });

    const chest = w.querySelector('.cs-chest'); let taps = 0;
    chest.addEventListener('click', () => {
      if (chest.classList.contains('open')) return;
      taps++;
      if (taps < tapsNeeded) {
        chest.classList.remove('wob'); void chest.offsetWidth; chest.classList.add('wob');
        DC.sfx.click(.8 + taps * .15); DC.sfx.thud(1 + taps * .2);
        const r = chest.getBoundingClientRect(); META.confetti(6 * taps, r.left + r.width / 2, r.top + r.height * .6);
        return;
      }
      chest.classList.add('open'); S.set('cs_opened', 1);
      DC.sfx.squish(.7); setTimeout(() => DC.sfx.win(), 120); setTimeout(() => DC.sfx.coin(1.3), 380);
      const r = chest.getBoundingClientRect(); setTimeout(() => META.confetti(120, r.left + r.width / 2, r.top + r.height * .4), 150);
      w.querySelector('.cs-sub').textContent = 'Pick your loot';
      setTimeout(showLoot, 420);
    });
    setTimeout(() => chest.focus(), 40);

    function showLoot() {
      const box = w.querySelector('.cs-loot'); box.hidden = false; w.querySelector('.cs-note').hidden = false;
      box.innerHTML = CHEATS.map((c, i) => `<button class="cs-item${c.toggle && fx[c.toggle] ? ' on' : ''}${c.id === 'undo' ? ' undo' : ''}" data-cheat="${c.id}" style="--d:${i * 55}ms">
        <span class="ci">${c.icon}</span><span class="ct"><b>${c.name}</b><small>${c.desc}</small></span>${c.toggle ? `<span class="sw">${fx[c.toggle] ? 'ON' : 'OFF'}</span>` : ''}</button>`).join('');
      box.addEventListener('click', e => {
        const b = e.target.closest('[data-cheat]'); if (!b) return;
        const c = CHEATS.find(x => x.id === b.dataset.cheat);
        if (c.toggle) {
          fx[c.toggle] = !fx[c.toggle]; S.set('cs_fx', fx); applyFx();
          b.classList.toggle('on', fx[c.toggle]); b.querySelector('.sw').textContent = fx[c.toggle] ? 'ON' : 'OFF';
          fx[c.toggle] ? DC.sfx.pop(1.3) : DC.sfx.squish(1.2);
          return;
        }
        const msg = c.run(); refresh();
        if (c.id === 'undo') box.querySelectorAll('[data-cheat]').forEach(x => { if (x.querySelector('.sw')) { x.classList.remove('on'); x.querySelector('.sw').textContent = 'OFF'; } });
        b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit');
        DC.sfx.coin(1.1); const r = b.getBoundingClientRect(); META.confetti(30, r.left + 30, r.top + r.height / 2);
        META.toast(c.icon, 'cheatsafe', msg, false);
      });
    }
  }

  /* ---------- secret ways in ---------- */
  const foot = $('#hub .foot');
  if (foot) {
    const k = document.createElement('button');
    k.className = 'cs-key'; k.setAttribute('aria-label', 'Secret'); k.title = '';
    k.addEventListener('click', e => { e.stopPropagation(); open(); });
    foot.appendChild(k);
  }
  let typed = '';
  addEventListener('keydown', e => {
    if ($('#hub').hidden || e.target.closest?.('input,textarea') || e.key.length !== 1) return;
    typed = (typed + e.key.toLowerCase()).slice(-9);
    if (typed === 'cheatsafe') { typed = ''; open(); }
  });
  window.CHEATSAFE = { open };
})();
