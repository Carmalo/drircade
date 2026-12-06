/* ===== 61 Number Nine (inspired by classic number-place puzzles) ===== */
DC.register({
  id: 'numbernine', cat: 'puzzle', isNew: true, name: 'Number Nine', emoji: '🔢', color: '#B98CFF', tag: 'Fill the 9×9 grid',
  how: 'Every row, column and 3×3 box needs 1–9 once. Tap a cell, then a number (or type it). ✏️ toggles notes. 3 mistakes and it\'s over. Faster solves score more.',
  create(api) {
    const S = DC.sfx, st = api.stage; st.style.padding = '6px';
    const diff = DC.store.get('n9_diff', 'easy'), HOLES = { easy: 38, medium: 47, hard: 53 }[diff];
    // generate a full solution then remove cells
    const sol = Array(81).fill(0);
    const ok = (g, i, n) => { const r = Math.floor(i / 9), c = i % 9, br = r - r % 3, bc = c - c % 3; for (let k = 0; k < 9; k++) if (g[r * 9 + k] === n || g[k * 9 + c] === n || g[(br + Math.floor(k / 3)) * 9 + bc + k % 3] === n) return false; return true; };
    (function fill(i) { if (i === 81) return true; const ns = [1, 2, 3, 4, 5, 6, 7, 8, 9].sort(() => Math.random() - .5); for (const n of ns) if (ok(sol, i, n)) { sol[i] = n; if (fill(i + 1)) return true; sol[i] = 0; } return false; })(0);
    const giv = sol.slice(); [...Array(81).keys()].sort(() => Math.random() - .5).slice(0, HOLES).forEach(i => giv[i] = 0);
    const cur = giv.slice(), notes = Array.from({ length: 81 }, () => new Set());
    let sel = giv.findIndex(v => !v), noteMode = false, mistakes = 0, t0 = performance.now(), done = false;
    const root = document.createElement('div'); root.className = 'n9';
    root.innerHTML = `<style>
      .n9{width:min(460px,100%);height:100%;display:flex;flex-direction:column;align-items:center;gap:10px;user-select:none;-webkit-user-select:none}
      .n9 .top{display:flex;gap:8px;align-items:center;width:100%;justify-content:space-between;font-weight:600;color:var(--muted)}
      .n9 .top button{border:2px solid var(--line);background:transparent;color:var(--ink);border-radius:999px;padding:4px 10px;font-weight:600;font-size:13px}
      .n9 .top button.on{background:var(--yellow);color:#2B1A00;border-color:var(--yellow)}
      .n9 .g{display:grid;grid-template-columns:repeat(9,1fr);width:100%;aspect-ratio:1;max-height:calc(100% - 150px);background:#4A3F86;border:3px solid #4A3F86;border-radius:14px;overflow:hidden;gap:1px}
      .n9 .c{background:var(--panel);display:grid;place-items:center;font-size:clamp(16px,5vw,26px);font-weight:700;position:relative;cursor:pointer}
      .n9 .c.bx{border-right:2px solid #4A3F86}.n9 .c.by{border-bottom:2px solid #4A3F86}
      .n9 .c.gv{color:#C9BEF0}.n9 .c.us{color:#5CE1FF}.n9 .c.bad{color:#FF5D73;animation:n9s .3s}
      .n9 .c.hl{background:#2A2254}.n9 .c.same{background:#3B2F78}.n9 .c.sel{background:#5B48A8}
      .n9 .c .nt{position:absolute;inset:2px;display:grid;grid-template-columns:repeat(3,1fr);font-size:clamp(7px,2vw,10px);color:#A99CD6;font-weight:600;line-height:1}
      .n9 .c .nt i{font-style:normal;display:grid;place-items:center}
      @keyframes n9s{25%{transform:translateX(-3px)}75%{transform:translateX(3px)}}
      .n9 .pad{display:grid;grid-template-columns:repeat(9,1fr);gap:5px;width:100%}
      .n9 .pad button{height:52px;border:0;border-radius:12px;background:#4A3F86;color:#fff;font-weight:700;font-size:22px;box-shadow:0 3px 0 #251C52}
      .n9 .pad button:active{transform:translateY(2px);box-shadow:0 1px 0 #251C52}
      .n9 .pad button.gone{opacity:.25}
      .n9 .row2{display:flex;gap:6px;width:100%}.n9 .row2 button{flex:1;height:42px;border:2px solid var(--line);border-radius:12px;background:transparent;color:var(--ink);font-weight:700}
      .n9 .row2 button.on{background:var(--pink);border-color:var(--pink)}
    </style>
    <div class="top"><span class="tm">0:00</span><span>${['easy', 'medium', 'hard'].map(d => `<button data-d="${d}" class="${d === diff ? 'on' : ''}">${d[0].toUpperCase() + d.slice(1)}</button>`).join(' ')}</span><span class="mk">❌ 0/3</span></div>
    <div class="g"></div><div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-n="${n}">${n}</button>`).join('')}</div>
    <div class="row2"><button data-a="note">✏️ Notes</button><button data-a="erase">⌫ Erase</button><button data-a="hint">💡 Hint</button></div>`;
    st.appendChild(root);
    const g = root.querySelector('.g');
    g.innerHTML = Array.from({ length: 81 }, (_, i) => `<div class="c${i % 9 === 2 || i % 9 === 5 ? ' bx' : ''}${Math.floor(i / 9) === 2 || Math.floor(i / 9) === 5 ? ' by' : ''}" data-i="${i}"></div>`).join('');
    const cells = [...g.children];
    function render() {
      const sr = Math.floor(sel / 9), sc = sel % 9, sv = cur[sel];
      cells.forEach((el, i) => {
        const r = Math.floor(i / 9), c = i % 9, v = cur[i];
        el.classList.toggle('gv', !!giv[i]); el.classList.toggle('us', !giv[i] && !!v);
        el.classList.toggle('sel', i === sel); el.classList.toggle('hl', i !== sel && (r === sr || c === sc || (Math.floor(r / 3) === Math.floor(sr / 3) && Math.floor(c / 3) === Math.floor(sc / 3))));
        el.classList.toggle('same', i !== sel && sv && v === sv);
        el.innerHTML = v ? v : notes[i].size ? `<span class="nt">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<i>${notes[i].has(n) ? n : ''}</i>`).join('')}</span>` : '';
      });
      root.querySelectorAll('.pad [data-n]').forEach(b => b.classList.toggle('gone', cur.filter(v => v === +b.dataset.n).length >= 9));
      root.querySelector('.mk').textContent = `❌ ${mistakes}/3`;
      root.querySelector('[data-a=note]').classList.toggle('on', noteMode);
    }
    function input(n) {
      if (done || sel < 0 || giv[sel]) return;
      if (noteMode) { notes[sel].has(n) ? notes[sel].delete(n) : notes[sel].add(n); S.tick(1.3); render(); return; }
      if (sol[sel] === n) {
        cur[sel] = n; notes[sel].clear(); S.pop(1 + n * .05);
        const r = Math.floor(sel / 9), c = sel % 9; for (let k = 0; k < 9; k++) { notes[r * 9 + k].delete(n); notes[k * 9 + c].delete(n); }
        const lines = [[...Array(9)].map((_, k) => r * 9 + k), [...Array(9)].map((_, k) => k * 9 + c)];
        if (lines.some(l => l.every(i => cur[i]))) S.ding(1.4);
        if (cur.every((v, i) => v === sol[i])) win();
      } else { mistakes++; S.buzz(); const el = cells[sel]; el.textContent = n; el.classList.add('bad'); setTimeout(() => { el.classList.remove('bad'); render(); }, 450); if (mistakes >= 3) { done = true; api.after(600, () => api.end(0, { title: 'Too many mistakes', msg: 'Try again, you got this' })); } return; }
      render();
    }
    function win() { done = true; const secs = (performance.now() - t0) / 1000, mult = { easy: 1, medium: 2, hard: 3 }[diff]; const sc = Math.max(50, Math.round((1800 - Math.min(1700, secs)) * mult / 2) - mistakes * 50); S.win(); api.after(500, () => api.end(sc, { title: 'Solved! 🎉', msg: `${diff} in ${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, '0')} · ${mistakes} mistake${mistakes === 1 ? '' : 's'}` })); }
    api.on(g, 'pointerdown', e => { const c = e.target.closest('[data-i]'); if (!c) return; sel = +c.dataset.i; S.tick(1.6); render(); });
    api.on(root.querySelector('.pad'), 'pointerdown', e => { const b = e.target.closest('[data-n]'); if (b) { e.preventDefault(); input(+b.dataset.n); } });
    api.on(root.querySelector('.row2'), 'pointerdown', e => {
      const b = e.target.closest('[data-a]'); if (!b) return; e.preventDefault();
      if (b.dataset.a === 'note') { noteMode = !noteMode; S.click(1.2); }
      if (b.dataset.a === 'erase' && !giv[sel] && cur[sel] !== sol[sel]) { notes[sel].clear(); }
      if (b.dataset.a === 'hint' && !done) { const empty = cur.map((v, i) => v ? -1 : i).filter(i => i >= 0); const i = !cur[sel] && !giv[sel] ? sel : DC.pick(empty); if (i != null && i >= 0) { sel = i; cur[i] = sol[i]; notes[i].clear(); mistakes = Math.min(2, mistakes); t0 -= 30000; S.ding(1.2); if (cur.every((v, k) => v === sol[k])) win(); } }
      render();
    });
    api.on(root.querySelector('.top'), 'click', e => { const b = e.target.closest('[data-d]'); if (!b || b.dataset.d === diff) return; DC.store.set('n9_diff', b.dataset.d); S.click(1); location.hash = '#/'; setTimeout(() => location.hash = '#/play/numbernine', 30); });
    api.on(window, 'keydown', e => {
      if (/^[1-9]$/.test(e.key)) input(+e.key);
      else if (e.key === 'Backspace' || e.key === 'Delete') { notes[sel].clear(); render(); }
      else if (e.key.startsWith('Arrow')) { e.preventDefault(); const d = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 }[e.key]; sel = (sel + d + 81) % 81; render(); }
      else if (e.key === 'n' || e.key === 'N') { noteMode = !noteMode; render(); }
    });
    api.every(1000, () => { if (done) return; const s = Math.floor((performance.now() - t0) / 1000); root.querySelector('.tm').textContent = `⏱ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; });
    render();
  }
});
