/* ===== 63 Chip Casino: slots, blackjack, roulette, video poker. Fake chips only ===== */
(() => {
  const pt = () => DC.lang === 'pt', L = (en, p) => pt() ? p : en;
  const SUITS = ['♠', '♥', '♦', '♣'], RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  const red = s => s === '♥' || s === '♦';
  const fmt = n => Math.round(n).toLocaleString();
  const css = `
.cz{--felt:#0F5E3A;--felt2:#0A3F27;width:100%;height:100%;overflow:auto;display:flex;flex-direction:column;gap:10px;color:#F4EEFF;font-family:Fredoka,system-ui,sans-serif;padding:4px 2px 12px;box-sizing:border-box}
.cz-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.cz-bal{font:700 26px/1 Fredoka,system-ui,sans-serif;color:#FFD34D;background:#1A1030;border-radius:14px;padding:8px 14px;box-shadow:0 4px 0 #0D0820;min-width:120px;text-align:center;transition:transform .15s}
.cz-bal.up{transform:scale(1.12);color:#5EE07A}.cz-bal.down{transform:scale(.94);color:#FF8A8A}
.cz-tabs{display:flex;gap:6px;flex-wrap:wrap;flex:1}
.cz-tabs button,.cz-bets button,.cz-act button{font:inherit;font-weight:700;border:0;border-radius:12px;padding:9px 13px;cursor:pointer;color:#F4EEFF;background:#2A1B5C;box-shadow:0 3px 0 #0D0820}
.cz-tabs button.on{background:#FFD34D;color:#1A1030}
.cz-tabs button:active,.cz-bets button:active,.cz-act button:active{transform:translateY(2px);box-shadow:0 1px 0 #0D0820}
.cz-side{display:flex;gap:6px}
.cz-side button{font:inherit;font-size:13px;font-weight:700;border:0;border-radius:10px;padding:7px 10px;cursor:pointer;color:#1A1030;background:#5EE07A}
.cz-side button.out{background:#FF6FA3}
.cz-side button:disabled{opacity:.4;cursor:default}
.cz-table{flex:1;min-height:300px;border-radius:22px;background:radial-gradient(ellipse at 50% 30%,var(--felt),var(--felt2));box-shadow:inset 0 0 0 6px #5A3A1A,inset 0 0 0 9px #C99A55,0 6px 0 #0D0820;padding:18px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;position:relative}
.cz-msg{min-height:30px;font-weight:700;font-size:19px;text-align:center;text-shadow:0 2px 0 rgba(0,0,0,.35)}
.cz-msg.win{color:#FFD34D}.cz-msg.lose{color:#FF8A8A}
.cz-bets{display:flex;gap:6px;flex-wrap:wrap;justify-content:center;align-items:center}
.cz-bets span{font-size:13px;color:#C9BFE6;margin-right:4px}
.cz-bets button{border-radius:50%;width:52px;height:52px;padding:0;font-size:14px;border:3px dashed rgba(255,255,255,.55)}
.cz-bets button[data-b="10"]{background:#5CC8FF}.cz-bets button[data-b="25"]{background:#5EE07A}.cz-bets button[data-b="50"]{background:#FF6FA3}.cz-bets button[data-b="100"]{background:#1A1030}.cz-bets button[data-b="250"]{background:#B98CFF}.cz-bets button[data-b="500"]{background:#FF8A4C}
.cz-bets button.on{outline:3px solid #FFD34D;outline-offset:2px}
.cz-bets button:disabled{opacity:.3}
.cz-act{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
.cz-act button{font-size:17px;padding:11px 20px;background:#FFD34D;color:#1A1030}
.cz-act button.alt{background:#2A1B5C;color:#F4EEFF}
.cz-act button:disabled{opacity:.4;cursor:default}
.cz-note{font-size:12px;color:#A99CD6;text-align:center;margin:0}
/* slots */
.cz-mach{background:linear-gradient(180deg,#E8524A,#8F1F3A);border-radius:22px;padding:14px 14px 10px;box-shadow:0 6px 0 #4A0B1E,inset 0 0 0 4px #FFD34D}
.cz-mach h4{margin:0 0 8px;text-align:center;font-size:14px;letter-spacing:.2em;color:#FFF2A8}
.cz-reels{display:flex;gap:8px;background:#1A1030;padding:8px;border-radius:14px}
.cz-reel{width:84px;height:96px;border-radius:10px;background:linear-gradient(180deg,#ddd,#fff 30%,#fff 70%,#ccc);display:grid;place-items:center;font-size:52px;overflow:hidden}
.cz-reel.spin span{animation:cz-blur .09s linear infinite}
@keyframes cz-blur{0%{transform:translateY(-30%);filter:blur(1px)}100%{transform:translateY(30%);filter:blur(1px)}}
.cz-reel.hit{box-shadow:inset 0 0 0 4px #FFD34D;animation:cz-pulse .5s 3}
@keyframes cz-pulse{50%{transform:scale(1.06)}}
.cz-pay{display:grid;grid-template-columns:repeat(4,auto);gap:4px 14px;font-size:13px;color:#DFF5E7;background:rgba(0,0,0,.25);border-radius:12px;padding:8px 12px}
/* cards */
.cz-hand{display:flex;gap:8px;min-height:104px;flex-wrap:wrap;justify-content:center}
.cz-lbl{font-size:13px;font-weight:700;color:#DFF5E7;letter-spacing:.08em}
.cz-card{width:66px;height:96px;border-radius:9px;background:#fff;color:#1A1030;box-shadow:0 4px 0 rgba(0,0,0,.3);display:flex;flex-direction:column;justify-content:space-between;padding:5px 7px;box-sizing:border-box;font-weight:700;animation:cz-deal .3s cubic-bezier(.3,1.4,.5,1) both;position:relative;cursor:default;user-select:none}
.cz-card.r{color:#D6283A}
.cz-card .t{font-size:18px;line-height:1}.cz-card .m{font-size:30px;text-align:center;line-height:1}.cz-card .b{font-size:18px;line-height:1;align-self:flex-end;transform:rotate(180deg)}
.cz-card.back{background:repeating-linear-gradient(45deg,#6B4BD6 0 6px,#4A2FB0 6px 12px);box-shadow:inset 0 0 0 4px #fff,0 4px 0 rgba(0,0,0,.3)}
.cz-card.back *{visibility:hidden}
.cz-card.held{transform:translateY(-12px);box-shadow:0 0 0 3px #FFD34D,0 8px 0 rgba(0,0,0,.3)}
.cz-card.held::after{content:'HOLD';position:absolute;left:0;right:0;bottom:-24px;text-align:center;font-size:12px;color:#FFD34D}
.cz-card.pick{cursor:pointer}
@keyframes cz-deal{from{transform:translateY(-40px) rotate(-8deg);opacity:0}}
.cz-tot{font-size:14px;font-weight:700;background:rgba(0,0,0,.3);border-radius:8px;padding:2px 8px;margin-left:6px}
/* roulette */
.cz-rl{display:flex;gap:16px;align-items:center;flex-wrap:wrap;justify-content:center}
.cz-wheel{width:150px;height:150px;border-radius:50%;position:relative;box-shadow:0 0 0 6px #5A3A1A,0 0 0 9px #C99A55,0 6px 0 9px #0D0820;transition:transform 4s cubic-bezier(.15,.85,.2,1)}
.cz-wheel::after{content:'';position:absolute;inset:38%;border-radius:50%;background:radial-gradient(circle,#C99A55,#5A3A1A)}
.cz-ptr{position:absolute;top:-14px;left:50%;transform:translateX(-50%);width:0;height:0;border:9px solid transparent;border-top:16px solid #FFD34D;z-index:2}
.cz-ball{font:700 34px/1 Fredoka,system-ui,sans-serif;width:64px;height:64px;border-radius:50%;display:grid;place-items:center;background:#1A1030;box-shadow:0 0 0 4px #FFD34D}
.cz-board{display:grid;grid-template-columns:repeat(13,1fr);gap:3px;width:min(560px,100%)}
.cz-board button{font:inherit;font-weight:700;font-size:13px;border:0;border-radius:6px;padding:8px 0;color:#fff;cursor:pointer;position:relative}
.cz-board .n0{grid-row:span 3;background:#1E9E55}
.cz-board .rd{background:#D6283A}.cz-board .bk{background:#1A1030}
.cz-board .out{background:rgba(0,0,0,.35);grid-column:span 2}
.cz-board .out.w{grid-column:span 4}
.cz-board i{position:absolute;top:-6px;right:-4px;font-style:normal;font-size:10px;background:#FFD34D;color:#1A1030;border-radius:999px;padding:1px 5px;box-shadow:0 1px 0 #0D0820}
.cz-board button.won{outline:3px solid #FFD34D}
/* poker */
.cz-pt{display:grid;grid-template-columns:auto auto;gap:2px 18px;font-size:13px;background:rgba(0,0,0,.25);border-radius:12px;padding:8px 12px}
.cz-pt .hit{color:#FFD34D;font-weight:700}
@media (max-width:560px){.cz-reel{width:68px;height:80px;font-size:42px}.cz-card{width:52px;height:78px;padding:4px 5px}.cz-card .m{font-size:22px}.cz-card .t,.cz-card .b{font-size:14px}.cz-bets button{width:44px;height:44px;font-size:12px}.cz-wheel{width:110px;height:110px}.cz-board button{font-size:11px;padding:7px 0}.cz-bal{font-size:20px}}`;

  // secret game: not in the game list. Hold the Surprise me button ~1.5s to open it. No leaderboard.
  const CASINO = {
    id: 'chipcasino', cat: 'arcade', noLb: true, secret: true, name: 'Chip Casino', emoji: '🎰', color: '#E8524A', tag: 'Slots, blackjack, roulette, poker',
    how: 'Play with fake chips only: no real money, nothing to buy. Pick a table, choose your bet, play. Cash out when you are done. Broke? Grab a free refill.',
    create(api) {
      if (!document.getElementById('cz-css')) { const s = document.createElement('style'); s.id = 'cz-css'; s.textContent = css; document.head.appendChild(s); }
      const S = DC.store, today = new Date().toISOString().slice(0, 10);
      const st = Object.assign({ chips: 1000, day: '', peak: 1000, rl: 0 }, S.get('casino', {}));
      if (st.rl > 0) { st.chips += st.rl; st.rl = 0; } // roulette chips left on the board last time come back
      const save = () => S.set('casino', st);
      let bet = 25, tab = 'slots', busy = false;
      const root = document.createElement('div'); root.className = 'cz'; api.stage.appendChild(root);
      api.stage.style.alignItems = 'stretch';

      function setChips(d) {
        st.chips = Math.max(0, Math.round(st.chips + d)); if (st.chips > st.peak) st.peak = st.chips;
        save(); api.score(st.chips);
        const b = root.querySelector('.cz-bal'); if (b) { b.textContent = '🪙 ' + fmt(st.chips); b.classList.remove('up', 'down'); void b.offsetWidth; if (d) b.classList.add(d > 0 ? 'up' : 'down'); setTimeout(() => b.classList.remove('up', 'down'), 300); }
        paintSide();
      }
      function paintSide() {
        const dB = root.querySelector('[data-x=daily]'), rB = root.querySelector('[data-x=refill]');
        if (dB) dB.disabled = st.day === today; if (rB) rB.hidden = st.chips >= 10;
        root.querySelectorAll('.cz-bets button').forEach(b => b.disabled = +b.dataset.b > st.chips);
        if (bet > st.chips) { bet = [500, 250, 100, 50, 25, 10].find(v => v <= st.chips) || 10; root.querySelectorAll('.cz-bets button').forEach(b => b.classList.toggle('on', +b.dataset.b === bet)); }
      }
      const betsBar = () => `<div class="cz-bets"><span>${L('Bet', 'Aposta')}</span>${[10, 25, 50, 100, 250, 500].map(v => `<button data-b="${v}" class="${v === bet ? 'on' : ''}">${v}</button>`).join('')}</div>`;
      const msg = (t, cls = '') => { const m = root.querySelector('.cz-msg'); if (m) { m.textContent = t; m.className = 'cz-msg ' + cls; } };
      function frame(inner) {
        root.innerHTML = `
          <div class="cz-top"><div class="cz-bal">🪙 ${fmt(st.chips)}</div>
            <div class="cz-tabs">${[['slots', '🎰 Slots'], ['bj', '🃏 Blackjack'], ['roul', '🎡 ' + L('Roulette', 'Roleta')], ['poker', '♠️ Poker']].map(([k, n]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}</div>
            <div class="cz-side"><button data-x="daily">🎁 +500 ${L('daily', 'diário')}</button><button data-x="refill" hidden>💸 ${L('Free refill', 'Recarga grátis')}</button><button data-x="out" class="out">🏁 ${L('Cash out', 'Sair')}</button></div></div>
          <div class="cz-table">${inner}</div>
          <p class="cz-note">${L('Fake chips only. No real money, nothing to buy, nothing to win. Just for fun.', 'Fichas a fingir. Sem dinheiro real, nada para comprar, nada para ganhar. Só para diversão.')}</p>`;
        paintSide(); api.score(st.chips);
      }
      api.on(root, 'click', e => {
        const t = e.target.closest('button'); if (!t || t.disabled) return;
        if (t.dataset.tab && !busy) { tab = t.dataset.tab; DC.sfx.ui(); show(); return; }
        if (t.dataset.b && !busy) { bet = +t.dataset.b; DC.sfx.tick(1.2); root.querySelectorAll('.cz-bets button').forEach(b => b.classList.toggle('on', b === t)); return; }
        if (t.dataset.x === 'daily' && st.day !== today) { st.day = today; DC.sfx.coin(); setChips(500); msg(L('+500 daily chips!', '+500 fichas diárias!'), 'win'); return; }
        if (t.dataset.x === 'refill' && st.chips < 10) { DC.sfx.coin(); setChips(500 - st.chips); msg(L('Refilled to 500. Fresh start!', 'Recarregado para 500. Recomeça!'), 'win'); return; }
        if (t.dataset.x === 'out' && !busy) { api.end(st.chips, { title: st.chips >= 1000 ? L('Big winner!', 'Grande vencedor!') : L('Cashed out', 'Saíste'), msg: L(`Best stack ever: ${fmt(st.peak)} chips`, `Melhor de sempre: ${fmt(st.peak)} fichas`) }); return; }
        handlers[tab]?.(t);
      });
      const handlers = {};
      function take(n) { if (n > st.chips) { msg(L('Not enough chips', 'Fichas insuficientes'), 'lose'); DC.sfx.buzz(); return false; } setChips(-n); return true; }

      /* ---------- slots ---------- */
      const SYM = ['🍒', '🍋', '🔔', '⭐', '💎', '7️⃣'], SW = [30, 24, 18, 12, 7, 4], PAY3 = [6, 10, 16, 30, 70, 200];
      const roll = () => { let r = Math.random() * 95; for (let i = 0; i < 6; i++) { r -= SW[i]; if (r < 0) return i; } return 0; };
      function slots() {
        frame(`<div class="cz-mach"><h4>LUCKY 7</h4><div class="cz-reels">${[0, 1, 2].map(i => `<div class="cz-reel"><span>${SYM[[5, 4, 3][i]]}</span></div>`).join('')}</div></div>
          <div class="cz-msg">${L('Pull the lever!', 'Puxa a alavanca!')}</div>
          ${betsBar()}<div class="cz-act"><button data-a="spin">🎰 ${L('SPIN', 'RODAR')}</button></div>
          <div class="cz-pay">${SYM.map((s, i) => `<span>${s}${s}${s}</span><b>×${PAY3[i]}</b>`).join('')}<span>🍒🍒</span><b>×2</b></div>`);
      }
      handlers.slots = t => {
        if (t.dataset.a !== 'spin' || busy || !take(bet)) return;
        busy = true; msg('');
        const res = [roll(), roll(), roll()], reels = [...root.querySelectorAll('.cz-reel')];
        reels.forEach(r => { r.classList.remove('hit'); r.classList.add('spin'); });
        const iv = setInterval(() => !root.isConnected ? clearInterval(iv) : reels.forEach(r => { if (r.classList.contains('spin')) r.firstChild.textContent = DC.pick(SYM); }), 70);
        reels.forEach((r, i) => api.after(700 + i * 450, () => { r.classList.remove('spin'); r.firstChild.textContent = SYM[res[i]]; DC.sfx.thud(1 + i * .1); DC.sfx.click(1.2); }));
        api.after(700 + 2 * 450 + 150, () => {
          clearInterval(iv);
          let win = 0;
          if (res[0] === res[1] && res[1] === res[2]) win = bet * PAY3[res[0]];
          else if (res.filter(x => x === 0).length === 2) win = bet * 2;
          if (win) {
            setChips(win); reels.forEach((r, i) => { if (res[i] === res[0] || res[i] === 0) r.classList.add('hit'); });
            msg((res[0] === 5 && res[1] === 5 ? '🎉 JACKPOT! ' : '') + `+${fmt(win)}`, 'win');
            if (win >= bet * 30) { DC.sfx.win(); META.confetti(160); api.shake(8); } else DC.sfx.coin(1.1);
          } else { msg(L('No luck. Spin again?', 'Sem sorte. Outra vez?'), 'lose'); }
          busy = false;
        });
      };

      /* ---------- cards ---------- */
      function shoe(n = 1) { const d = []; for (let k = 0; k < n; k++) for (const s of SUITS) for (const r of RANKS) d.push({ r, s }); for (let i = d.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [d[i], d[j]] = [d[j], d[i]]; } return d; }
      const cardHtml = (c, i = 0, cls = '') => c.hide ? `<div class="cz-card back" style="animation-delay:${i * 90}ms"><span class="t">?</span></div>` : `<div class="cz-card${red(c.s) ? ' r' : ''}${cls}" data-i="${i}" style="animation-delay:${i * 90}ms"><span class="t">${c.r}${c.s}</span><span class="m">${c.s}</span><span class="b">${c.r}${c.s}</span></div>`;

      /* ---------- blackjack ---------- */
      let bj = null;
      const bjVal = h => { let v = 0, a = 0; for (const c of h) { if (c.hide) continue; if (c.r === 'A') { a++; v += 11; } else v += ['J', 'Q', 'K'].includes(c.r) ? 10 : +c.r; } while (v > 21 && a) { v -= 10; a--; } return v; };
      function bjDraw() {
        const playing = bj && bj.state === 'play';
        frame(`<div class="cz-lbl">${L('DEALER', 'BANCA')}${bj ? `<span class="cz-tot">${bjVal(bj.d)}</span>` : ''}</div><div class="cz-hand">${bj ? bj.d.map((c, i) => cardHtml(c, i)).join('') : ''}</div>
          <div class="cz-msg">${bj?.msg || L('Blackjack pays 3 to 2. Dealer stands on 17.', 'Blackjack paga 3 para 2. A banca fica nos 17.')}</div>
          <div class="cz-hand">${bj ? bj.p.map((c, i) => cardHtml(c, i)).join('') : ''}</div><div class="cz-lbl">${L('YOU', 'TU')}${bj ? `<span class="cz-tot">${bjVal(bj.p)}</span>` : ''}${bj?.dbl ? ' · ×2' : ''}</div>
          ${playing ? '' : betsBar()}
          <div class="cz-act">${playing ? `<button data-a="hit">${L('Hit', 'Pedir')}</button><button data-a="stand" class="alt">${L('Stand', 'Ficar')}</button>${bj.p.length === 2 && st.chips >= bj.bet ? `<button data-a="double" class="alt">${L('Double', 'Dobrar')}</button>` : ''}` : `<button data-a="deal">🃏 ${L('DEAL', 'DAR')}</button>`}</div>`);
        if (bj?.cls) msg(bj.msg, bj.cls);
      }
      function bjEnd(outcome) {
        const b = bj.bet; let w = 0, t, cls;
        if (outcome === 'bj') { w = b + Math.floor(b * 1.5); t = 'BLACKJACK! +' + fmt(w - b); cls = 'win'; }
        else if (outcome === 'win') { w = b * 2; t = L('You win! +', 'Ganhaste! +') + fmt(b); cls = 'win'; }
        else if (outcome === 'push') { w = b; t = L('Push. Bet returned', 'Empate. Aposta devolvida'); }
        else { t = outcome === 'bust' ? L('Bust!', 'Rebentaste!') : L('Dealer wins', 'A banca ganha'); cls = 'lose'; }
        bj.state = 'done'; bj.msg = t; bj.cls = cls || ''; bj.d.forEach(c => c.hide = false);
        if (w) setChips(w);
        cls === 'win' ? (outcome === 'bj' ? (DC.sfx.win(), META.confetti(90)) : DC.sfx.coin(1.1)) : cls === 'lose' ? DC.sfx.squish(.8) : DC.sfx.tick();
        bjDraw();
      }
      function bjDealer() {
        bj.d.forEach(c => c.hide = false); bj.state = 'dealer'; busy = true; bjDraw();
        const stepD = () => {
          if (bjVal(bj.d) < 17) { bj.d.push(bj.deck.pop()); DC.sfx.slice(1.4); bjDraw(); api.after(550, stepD); return; }
          busy = false; const p = bjVal(bj.p), d = bjVal(bj.d);
          bjEnd(d > 21 || p > d ? 'win' : p === d ? 'push' : 'lose');
        };
        api.after(500, stepD);
      }
      handlers.bj = t => {
        const a = t.dataset.a; if (!a || busy) return;
        if (a === 'deal') {
          if (!take(bet)) return;
          const deck = shoe(4); bj = { deck, bet, p: [deck.pop(), deck.pop()], d: [deck.pop(), Object.assign(deck.pop(), { hide: true })], state: 'play', msg: '', cls: '' };
          DC.sfx.slice(1.2);
          const p = bjVal(bj.p), dFull = bjVal(bj.d.map(c => ({ ...c, hide: false })));
          if (p === 21) { bjDraw(); api.after(500, () => bjEnd(dFull === 21 ? 'push' : 'bj')); return; }
          bjDraw(); return;
        }
        if (bj?.state !== 'play') return;
        if (a === 'hit') { bj.p.push(bj.deck.pop()); DC.sfx.slice(1.3); if (bjVal(bj.p) > 21) { bjDraw(); api.after(350, () => bjEnd('bust')); } else if (bjVal(bj.p) === 21) bjDealer(); else bjDraw(); }
        if (a === 'stand') bjDealer();
        if (a === 'double' && take(bj.bet)) { bj.bet *= 2; bj.dbl = true; bj.p.push(bj.deck.pop()); DC.sfx.slice(1.3); if (bjVal(bj.p) > 21) { bjDraw(); api.after(350, () => bjEnd('bust')); } else bjDealer(); }
      };

      /* ---------- roulette (European, single zero) ---------- */
      const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
      const ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
      let rlBets = {}, rlLast = null, rlRot = 0;
      const wheelCss = () => { const seg = 360 / 37; return 'conic-gradient(' + ORDER.map((n, i) => `${n === 0 ? '#1E9E55' : REDS.has(n) ? '#D6283A' : '#1A1030'} ${(i * seg).toFixed(2)}deg ${((i + 1) * seg).toFixed(2)}deg`).join(',') + ')'; };
      const rlWins = (k, n) => {
        if (k.startsWith('n')) return +k.slice(1) === n ? 36 : 0;
        if (n === 0) return 0;
        return ({ red: REDS.has(n), black: !REDS.has(n), odd: n % 2 === 1, even: n % 2 === 0, low: n <= 18, high: n >= 19, d1: n <= 12, d2: n > 12 && n <= 24, d3: n > 24 }[k]) ? (k[0] === 'd' ? 3 : 2) : 0;
      };
      function roul() {
        const chip = k => rlBets[k] ? `<i>${rlBets[k]}</i>` : '';
        const nums = []; for (let row = 0; row < 3; row++) for (let col = 0; col < 12; col++) nums.push(col * 3 + (3 - row));
        const total = Object.values(rlBets).reduce((a, b) => a + b, 0);
        frame(`<div class="cz-rl"><div style="position:relative"><div class="cz-ptr"></div><div class="cz-wheel" style="background:${wheelCss()};transform:rotate(${rlRot}deg)"></div></div>
            <div class="cz-ball" style="background:${rlLast == null ? '#1A1030' : rlLast === 0 ? '#1E9E55' : REDS.has(rlLast) ? '#D6283A' : '#1A1030'}">${rlLast ?? '?'}</div></div>
          <div class="cz-msg">${L('Tap the board to place chips', 'Toca no tabuleiro para apostar')}</div>
          <div class="cz-board"><button class="n0" data-k="n0">0${chip('n0')}</button>${nums.map(n => `<button class="${REDS.has(n) ? 'rd' : 'bk'}${n === rlLast ? ' won' : ''}" data-k="n${n}">${n}${chip('n' + n)}</button>`).join('')}
            <span></span><button class="out w" data-k="d1">1-12${chip('d1')}</button><button class="out w" data-k="d2">13-24${chip('d2')}</button><button class="out w" data-k="d3">25-36${chip('d3')}</button>
            <span></span><button class="out" data-k="low">1-18${chip('low')}</button><button class="out" data-k="even">${L('Even', 'Par')}${chip('even')}</button><button class="out rd" data-k="red">${L('Red', 'Verm.')}${chip('red')}</button><button class="out bk" data-k="black">${L('Black', 'Preto')}${chip('black')}</button><button class="out" data-k="odd">${L('Odd', 'Ímpar')}${chip('odd')}</button><button class="out" data-k="high">19-36${chip('high')}</button></div>
          ${betsBar()}<div class="cz-act"><button data-a="spin">🎡 ${L('SPIN', 'RODAR')}${total ? ' · ' + fmt(total) : ''}</button><button data-a="clear" class="alt">${L('Clear', 'Limpar')}</button></div>`);
      }
      handlers.roul = t => {
        if (busy) return;
        if (t.dataset.k) { if (!take(bet)) return; rlBets[t.dataset.k] = (rlBets[t.dataset.k] || 0) + bet; st.rl += bet; save(); DC.sfx.click(1.3); roul(); return; }
        if (t.dataset.a === 'clear') { const back = Object.values(rlBets).reduce((a, b) => a + b, 0); rlBets = {}; st.rl = 0; if (back) setChips(back); roul(); return; }
        if (t.dataset.a === 'spin') {
          if (!Object.keys(rlBets).length) { msg(L('Place a bet first', 'Aposta primeiro'), 'lose'); DC.sfx.buzz(); return; }
          busy = true; const n = Math.floor(Math.random() * 37), idx = ORDER.indexOf(n), seg = 360 / 37;
          rlRot = rlRot - (rlRot % 360) + 360 * 5 + (360 - (idx * seg + seg / 2));
          const w = root.querySelector('.cz-wheel'); w.style.transform = `rotate(${rlRot}deg)`; DC.sfx.whoosh(.6);
          let ticks = 0; const tk = setInterval(() => { if (!root.isConnected) return clearInterval(tk); DC.sfx.tick(1 + Math.random() * .4); if (++ticks > 26) clearInterval(tk); }, 140);
          api.after(4100, () => {
            clearInterval(tk); rlLast = n; let win = 0;
            for (const [k, v] of Object.entries(rlBets)) win += v * rlWins(k, n);
            rlBets = {}; st.rl = 0; save(); if (win) setChips(win); busy = false; roul();
            msg(`${n} ${n === 0 ? L('green', 'verde') : REDS.has(n) ? L('red', 'vermelho') : L('black', 'preto')}${win ? ' · +' + fmt(win) : ''}`, win ? 'win' : 'lose');
            win ? (win >= 360 ? (DC.sfx.win(), META.confetti(120)) : DC.sfx.coin(1.1)) : DC.sfx.squish(.8);
          });
        }
      };

      /* ---------- video poker (Jacks or Better) ---------- */
      const PT = [['Royal Flush', 250], ['Straight Flush', 50], ['Four of a Kind', 25], ['Full House', 9], ['Flush', 6], ['Straight', 4], ['Three of a Kind', 3], ['Two Pair', 2], ['Jacks or Better', 1]];
      const PT_PT = { 'Royal Flush': 'Royal Flush', 'Straight Flush': 'Straight Flush', 'Four of a Kind': 'Póquer', 'Full House': 'Full House', 'Flush': 'Cor', 'Straight': 'Sequência', 'Three of a Kind': 'Trio', 'Two Pair': 'Dois Pares', 'Jacks or Better': 'Valetes ou Melhor' };
      let pk = null;
      function rankHand(h) {
        const v = h.map(c => RANKS.indexOf(c.r)).sort((a, b) => a - b), cnt = {}; v.forEach(x => cnt[x] = (cnt[x] || 0) + 1);
        const groups = Object.entries(cnt).sort((a, b) => b[1] - a[1] || b[0] - a[0]), flush = h.every(c => c.s === h[0].s);
        const uniq = [...new Set(v)], straight = uniq.length === 5 && (v[4] - v[0] === 4 || v.join() === '0,1,2,3,12');
        if (straight && flush) return v[0] === 8 ? 0 : 1;
        if (groups[0][1] === 4) return 2;
        if (groups[0][1] === 3 && groups[1][1] === 2) return 3;
        if (flush) return 4; if (straight) return 5;
        if (groups[0][1] === 3) return 6;
        if (groups[0][1] === 2 && groups[1][1] === 2) return 7;
        if (groups[0][1] === 2 && +groups[0][0] >= 9) return 8;
        return -1;
      }
      function poker() {
        const r = pk && pk.state === 'done' ? rankHand(pk.h) : -1;
        frame(`<div class="cz-pt">${PT.map(([n, m], i) => `<span class="${i === r ? 'hit' : ''}">${pt() ? PT_PT[n] : n}</span><span class="${i === r ? 'hit' : ''}">×${m}</span>`).join('')}</div>
          <div class="cz-hand" style="margin-bottom:18px">${pk ? pk.h.map((c, i) => cardHtml(c, i, (pk.state === 'hold' ? ' pick' : '') + (pk.hold[i] ? ' held' : ''))).join('') : [0, 1, 2, 3, 4].map(i => cardHtml({ hide: true }, i)).join('')}</div>
          <div class="cz-msg">${pk?.msg || (pk?.state === 'hold' ? L('Tap cards to hold, then draw', 'Toca nas cartas para guardar e depois troca') : L('Jacks or Better video poker', 'Vídeo póquer Valetes ou Melhor'))}</div>
          ${pk?.state === 'hold' ? '' : betsBar()}
          <div class="cz-act">${pk?.state === 'hold' ? `<button data-a="draw">${L('DRAW', 'TROCAR')}</button>` : `<button data-a="deal">♠️ ${L('DEAL', 'DAR')}</button>`}</div>`);
        if (pk?.cls) msg(pk.msg, pk.cls);
      }
      handlers.poker = t => {
        if (busy) return;
        const card = t.closest?.('.cz-card');
        if (t.dataset.a === 'deal') { if (!take(bet)) return; const deck = shoe(1); pk = { deck, bet, h: [0, 1, 2, 3, 4].map(() => deck.pop()), hold: [false, false, false, false, false], state: 'hold', msg: '', cls: '' }; DC.sfx.slice(1.2); poker(); return; }
        if (t.dataset.a === 'draw' && pk?.state === 'hold') {
          pk.h = pk.h.map((c, i) => pk.hold[i] ? c : pk.deck.pop()); pk.state = 'done';
          const r = rankHand(pk.h);
          if (r >= 0) { const w = pk.bet * PT[r][1]; setChips(w); pk.msg = `${pt() ? PT_PT[PT[r][0]] : PT[r][0]}! +${fmt(w)}`; pk.cls = 'win'; r <= 3 ? (DC.sfx.win(), META.confetti(120)) : DC.sfx.coin(1.1); }
          else { pk.msg = L('Nothing this time', 'Nada desta vez'); pk.cls = 'lose'; DC.sfx.squish(.8); }
          poker();
        }
      };
      api.on(root, 'click', e => {
        const c = e.target.closest('.cz-card.pick'); if (!c || tab !== 'poker' || pk?.state !== 'hold') return;
        const i = +c.dataset.i; pk.hold[i] = !pk.hold[i]; DC.sfx.tick(pk.hold[i] ? 1.4 : 1); c.classList.toggle('held', pk.hold[i]);
      });

      function show() { busy = false; ({ slots, bj: () => { bj = bj?.state === 'play' ? bj : null; bjDraw(); }, roul, poker })[tab](); }
      api.info(`<span>${L('Fake chips only · no real money', 'Fichas a fingir · sem dinheiro real')}</span>`);
      show();
    },
  };
  const inList = () => DC.games.includes(CASINO);
  const leave = () => { if (inList() && !/^#\/play\/chipcasino/.test(location.hash)) DC.games.splice(DC.games.indexOf(CASINO), 1); };
  addEventListener('hashchange', leave); // runs before the hub re-renders, so it never shows up in the list
  function open() { if (!inList()) DC.games.push(CASINO); DC.sfx.coin(); location.hash = '#/play/chipcasino'; }
  // the secret button: press and hold "Surprise me"
  let holdT = 0, fired = false;
  const btn = () => document.querySelector('[data-ui="surprise"]');
  addEventListener('pointerdown', e => { if (!e.target.closest('[data-ui="surprise"]')) return; fired = false; clearTimeout(holdT); holdT = setTimeout(() => { fired = true; open(); }, 1500); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => addEventListener(ev, () => clearTimeout(holdT), true));
  addEventListener('click', e => { if (fired && e.target.closest('[data-ui="surprise"]')) { e.stopImmediatePropagation(); e.preventDefault(); fired = false; } }, true);
  addEventListener('contextmenu', e => { if (e.target.closest('[data-ui="surprise"]')) e.preventDefault(); });
  window.DRCASINO = { open };
})();
