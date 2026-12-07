/* chess engine: full rules (castling, en passant, promotion, check/mate/stalemate, draws) + alpha-beta AI */
const CHESS = (() => {
  const KN = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
  const KG = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const RO = [[1, 0], [-1, 0], [0, 1], [0, -1]], BI = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const isW = p => p !== '' && p === p.toUpperCase();
  const side = p => p === '' ? '' : isW(p) ? 'w' : 'b';
  const X = i => i & 7, Y = i => i >> 3, at = (x, y) => x >= 0 && x < 8 && y >= 0 && y < 8 ? y * 8 + x : -1;
  const NAME = i => 'abcdefgh'[X(i)] + (8 - Y(i));
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  function fromFEN(f) {
    const [pl, t, c, ep, h, fm] = f.split(' '), b = [];
    for (const ch of pl.replace(/\//g, '')) { if (/\d/.test(ch)) for (let k = 0; k < +ch; k++) b.push(''); else b.push(ch); }
    return { b, t, c: c === '-' ? '' : c, ep: ep === '-' ? -1 : (8 - +ep[1]) * 8 + 'abcdefgh'.indexOf(ep[0]), h: +h || 0, fm: +fm || 1 };
  }
  const key = s => s.b.map(p => p || '.').join('') + s.t + s.c + s.ep;

  function attacked(b, sq, by) { // is sq attacked by side `by` ('w'|'b')
    const x = X(sq), y = Y(sq);
    const pd = by === 'w' ? 1 : -1, pawn = by === 'w' ? 'P' : 'p';
    for (const dx of [-1, 1]) { const i = at(x + dx, y + pd); if (i >= 0 && b[i] === pawn) return true; }
    const kn = by === 'w' ? 'N' : 'n', kg = by === 'w' ? 'K' : 'k';
    for (const [dx, dy] of KN) { const i = at(x + dx, y + dy); if (i >= 0 && b[i] === kn) return true; }
    for (const [dx, dy] of KG) { const i = at(x + dx, y + dy); if (i >= 0 && b[i] === kg) return true; }
    const rq = by === 'w' ? 'RQ' : 'rq', bq = by === 'w' ? 'BQ' : 'bq';
    for (const [dirs, set] of [[RO, rq], [BI, bq]]) for (const [dx, dy] of dirs) {
      let cx = x + dx, cy = y + dy;
      while (true) { const i = at(cx, cy); if (i < 0) break; const p = b[i]; if (p) { if (set.includes(p)) return true; break; } cx += dx; cy += dy; }
    }
    return false;
  }
  const kingSq = (b, t) => b.indexOf(t === 'w' ? 'K' : 'k');
  const inCheck = s => attacked(s.b, kingSq(s.b, s.t), s.t === 'w' ? 'b' : 'w');

  function pseudo(s, capsOnly) {
    const b = s.b, t = s.t, out = [], opp = t === 'w' ? 'b' : 'w';
    const add = (f, to, extra) => out.push(Object.assign({ f, t: to, p: b[f], c: b[to] }, extra));
    for (let i = 0; i < 64; i++) {
      const p = b[i]; if (!p || side(p) !== t) continue;
      const x = X(i), y = Y(i), lp = p.toLowerCase();
      if (lp === 'p') {
        const d = t === 'w' ? -1 : 1, last = t === 'w' ? 0 : 7, home = t === 'w' ? 6 : 1;
        const one = at(x, y + d);
        const push = (to, ex) => { if (Y(to) === last) for (const q of 'qrbn') add(i, to, Object.assign({ promo: t === 'w' ? q.toUpperCase() : q }, ex)); else add(i, to, ex); };
        if (!capsOnly && one >= 0 && !b[one]) { push(one); const two = at(x, y + 2 * d); if (y === home && !b[two]) add(i, two, { dbl: true }); }
        if (capsOnly && one >= 0 && !b[one] && Y(one) === last) push(one);
        for (const dx of [-1, 1]) { const to = at(x + dx, y + d); if (to < 0) continue; if (b[to] && side(b[to]) === opp) push(to); else if (to === s.ep) add(i, to, { ep: true, c: t === 'w' ? 'p' : 'P' }); }
      } else if (lp === 'n' || lp === 'k') {
        for (const [dx, dy] of lp === 'n' ? KN : KG) { const to = at(x + dx, y + dy); if (to < 0) continue; if (!b[to] ? !capsOnly : side(b[to]) === opp) add(i, to); }
        if (lp === 'k' && !capsOnly) {
          const home = t === 'w' ? 60 : 4, K = t === 'w' ? 'K' : 'k', Q = t === 'w' ? 'Q' : 'q';
          if (i === home && !attacked(b, i, opp)) {
            if (s.c.includes(K) && !b[i + 1] && !b[i + 2] && !attacked(b, i + 1, opp) && !attacked(b, i + 2, opp)) add(i, i + 2, { castle: 'K' });
            if (s.c.includes(Q) && !b[i - 1] && !b[i - 2] && !b[i - 3] && !attacked(b, i - 1, opp) && !attacked(b, i - 2, opp)) add(i, i - 2, { castle: 'Q' });
          }
        }
      } else {
        const dirs = lp === 'r' ? RO : lp === 'b' ? BI : KG;
        for (const [dx, dy] of dirs) { let cx = x + dx, cy = y + dy; while (true) { const to = at(cx, cy); if (to < 0) break; if (!b[to]) { if (!capsOnly) add(i, to); } else { if (side(b[to]) === opp) add(i, to); break; } cx += dx; cy += dy; } }
      }
    }
    return out;
  }
  function make(s, m) {
    const b = s.b.slice(), t = s.t;
    b[m.t] = m.promo || m.p; b[m.f] = '';
    if (m.ep) b[m.t + (t === 'w' ? 8 : -8)] = '';
    if (m.castle) { const r = m.castle === 'K' ? [m.f + 3, m.f + 1] : [m.f - 4, m.f - 1]; b[r[1]] = b[r[0]]; b[r[0]] = ''; }
    let c = s.c;
    if (m.p === 'K') c = c.replace(/[KQ]/g, ''); if (m.p === 'k') c = c.replace(/[kq]/g, '');
    for (const [sq, r] of [[63, 'K'], [56, 'Q'], [7, 'k'], [0, 'q']]) if (m.f === sq || m.t === sq) c = c.replace(r, '');
    return { b, t: t === 'w' ? 'b' : 'w', c, ep: m.dbl ? (m.f + m.t) / 2 : -1, h: (m.p.toLowerCase() === 'p' || m.c) ? 0 : s.h + 1, fm: s.fm + (t === 'b' ? 1 : 0) };
  }
  function legal(s, capsOnly) {
    return pseudo(s, capsOnly).filter(m => { const n = make(s, m); return !attacked(n.b, kingSq(n.b, s.t), n.t); });
  }
  function insufficient(b) {
    const ps = b.filter(p => p && p.toLowerCase() !== 'k');
    if (!ps.length) return true;
    if (ps.length === 1 && 'nNbB'.includes(ps[0])) return true;
    return false;
  }
  function status(s, history) {
    const moves = legal(s), chk = inCheck(s);
    if (!moves.length) return chk ? { over: true, result: s.t === 'w' ? 'b' : 'w', why: 'mate' } : { over: true, result: 'draw', why: 'stalemate' };
    if (insufficient(s.b)) return { over: true, result: 'draw', why: 'material' };
    if (s.h >= 100) return { over: true, result: 'draw', why: 'fifty' };
    if (history) { const k = key(s); if (history.filter(x => x === k).length >= 3) return { over: true, result: 'draw', why: 'repetition' }; }
    return { over: false, check: chk, moves };
  }
  function san(s, m) {
    if (m.castle) return m.castle === 'K' ? 'O-O' : 'O-O-O';
    const lp = m.p.toLowerCase(); let out = '';
    if (lp === 'p') { if (m.c) out = 'abcdefgh'[X(m.f)] + 'x'; out += NAME(m.t); if (m.promo) out += '=' + m.promo.toUpperCase(); }
    else {
      out = m.p.toUpperCase();
      const twins = legal(s).filter(o => o.p === m.p && o.t === m.t && o.f !== m.f);
      if (twins.length) out += twins.some(o => X(o.f) === X(m.f)) ? (twins.some(o => Y(o.f) === Y(m.f)) ? NAME(m.f) : String(8 - Y(m.f))) : 'abcdefgh'[X(m.f)];
      if (m.c) out += 'x'; out += NAME(m.t);
    }
    const n = make(s, m), st = status(n);
    return out + (st.over && st.why === 'mate' ? '#' : inCheck(n) ? '+' : '');
  }

  /* ---------- AI ---------- */
  const VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
  const PST = {
    p: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
    n: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
    b: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
    r: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
    q: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
    k: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
    ke: [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50],
  };
  function evaluate(s) { // from side-to-move's view
    let sc = 0, mat = 0;
    for (const p of s.b) if (p && p.toLowerCase() !== 'p' && p.toLowerCase() !== 'k') mat += VAL[p.toLowerCase()];
    const end = mat <= 2600;
    for (let i = 0; i < 64; i++) {
      const p = s.b[i]; if (!p) continue;
      const lp = p.toLowerCase(), w = isW(p), idx = w ? i : (i ^ 56);
      const v = VAL[lp] + (lp === 'k' ? PST[end ? 'ke' : 'k'][idx] : PST[lp][idx]);
      sc += w ? v : -v;
    }
    return s.t === 'w' ? sc : -sc;
  }
  const order = m => (m.c ? 10 * VAL[m.c.toLowerCase()] - VAL[m.p.toLowerCase()] / 10 + 1000 : 0) + (m.promo ? 800 : 0);
  function search(s, depth, opts = {}) {
    const deadline = performance.now() + (opts.ms || 1500), noise = opts.noise || 0;
    let nodes = 0, stop = false;
    function quies(st, a, bta, qd) {
      const stand = evaluate(st); if (qd <= 0) return stand;
      if (stand >= bta) return stand; if (stand > a) a = stand;
      const ms = legal(st, true).sort((m1, m2) => order(m2) - order(m1));
      for (const m of ms) { const v = -quies(make(st, m), -bta, -a, qd - 1); if (v >= bta) return v; if (v > a) a = v; }
      return a;
    }
    function nega(st, d, a, bta, ply) {
      if ((++nodes & 1023) === 0 && performance.now() > deadline) stop = true;
      if (stop) return 0;
      const ms = legal(st);
      if (!ms.length) return inCheck(st) ? -100000 + ply : 0;
      if (st.h >= 100) return 0;
      if (d <= 0) return opts.quies ? quies(st, a, bta, 4) : evaluate(st);
      ms.sort((m1, m2) => order(m2) - order(m1));
      let best = -Infinity;
      for (const m of ms) {
        const v = -nega(make(st, m), d - 1, -bta, -a, ply + 1);
        if (v > best) best = v; if (v > a) a = v; if (a >= bta) break;
      }
      return best;
    }
    const root = legal(s); if (!root.length) return null;
    let bestMove = root[0], prevBest = null;
    for (let d = 1; d <= depth; d++) {
      let ms = root.slice().sort((m1, m2) => order(m2) - order(m1));
      if (prevBest) ms = [prevBest, ...ms.filter(m => m !== prevBest)];
      let a = -Infinity, cand = null, scored = [];
      for (const m of ms) {
        const v = -nega(make(s, m), d - 1, -Infinity, -a, 1) + (noise ? (Math.random() - .5) * noise : 0);
        if (stop) break;
        scored.push([m, v]); if (v > a) { a = v; cand = m; }
      }
      if (stop && d > 1) break;
      if (cand) { bestMove = cand; prevBest = cand; }
      if (stop) break;
    }
    return bestMove;
  }
  return { START, fromFEN, legal, make, status, san, inCheck, key, search, NAME, X, Y, isW };
})();

/* ===== 64 Chess: vs computer (3 levels) or 2 players on one device ===== */
(() => {
  const C = CHESS;
  const pt = () => DC.lang === 'pt', L = (en, p) => pt() ? p : en;
  const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
  const LEVELS = { easy: { d: 1, noise: 320, pts: 100, n: () => L('Easy', 'Fácil'), e: '🙂' }, medium: { d: 3, noise: 40, quies: true, ms: 900, pts: 300, n: () => L('Medium', 'Médio'), e: '😎' }, hard: { d: 6, quies: true, ms: 1600, pts: 1000, n: () => L('Hard', 'Difícil'), e: '🧠' } };
  const css = `
.chx{width:100%;height:100%;display:flex;gap:16px;align-items:center;justify-content:center;flex-wrap:wrap;color:#F4EEFF;font-family:Fredoka,system-ui,sans-serif;box-sizing:border-box;padding:4px;overflow:auto}
.chx-board{position:relative;width:min(100%,calc(100vh - 210px),600px);aspect-ratio:1;display:grid;grid-template-columns:repeat(8,1fr);grid-template-rows:repeat(8,1fr);border-radius:12px;overflow:hidden;box-shadow:0 0 0 6px #3A2B5C,0 10px 0 6px #0D0820;flex:none;touch-action:none;user-select:none}
.chx-sq{position:relative;display:grid;place-items:center;cursor:pointer;min-width:0;min-height:0;overflow:hidden}
.chx-sq.l{background:#EDE3FF}.chx-sq.d{background:#8B6FD6}
.chx-sq.last.l{background:#F7E98F}.chx-sq.last.d{background:#D9B94E}
.chx-sq.sel{box-shadow:inset 0 0 0 4px #FFD34D}
.chx-sq.chk{background:radial-gradient(circle,#FF4F6E 0 35%,rgba(255,79,110,.4) 60%,transparent 80%),var(--b)}
.chx-sq.chk.l{--b:#EDE3FF}.chx-sq.chk.d{--b:#8B6FD6}
.chx-sq.hint{box-shadow:inset 0 0 0 4px #5EE07A}
.chx-sq .dot{position:absolute;width:30%;height:30%;border-radius:50%;background:rgba(26,16,48,.28)}
.chx-sq .ring{position:absolute;inset:6%;border-radius:50%;box-shadow:inset 0 0 0 5px rgba(26,16,48,.28)}
.chx-sq .co{position:absolute;left:4%;bottom:2%;font-size:clamp(8px,1.4vw,12px);font-weight:700;opacity:.55;color:#1A1030}
.chx-sq .ro{position:absolute;right:4%;top:2%;font-size:clamp(8px,1.4vw,12px);font-weight:700;opacity:.55;color:#1A1030}
.chx-pc{font-size:min(9vw,calc((100vh - 210px) / 8 * .78),60px);line-height:1;font-family:'Segoe UI Symbol','Apple Symbols','Noto Sans Symbols2','DejaVu Sans',serif;z-index:1;pointer-events:none;transition:transform .12s}
.chx-pc.w{color:#FFFFFF;-webkit-text-stroke:1.6px #1A1030;text-shadow:0 3px 0 rgba(26,16,48,.35)}
.chx-pc.b{color:#1A1030;-webkit-text-stroke:1px #1A1030;text-shadow:0 3px 0 rgba(26,16,48,.3)}
.chx-pc.mv{animation:chx-mv .22s cubic-bezier(.3,.9,.4,1)}
@keyframes chx-mv{from{transform:translate(calc(var(--fx) * 100%),calc(var(--fy) * 100%))}}
.chx-sq.sel .chx-pc{transform:scale(1.12) translateY(-3%)}
.chx-side{width:min(300px,100%);display:flex;flex-direction:column;gap:10px}
.chx-card{background:#1F1640;border-radius:16px;padding:12px 14px;box-shadow:0 4px 0 #0D0820}
.chx-who{display:flex;align-items:center;gap:10px;font-weight:700}
.chx-who .av{font-size:26px}
.chx-who.turn{box-shadow:0 4px 0 #0D0820,inset 0 0 0 2px #FFD34D}
.chx-cap{font-size:18px;min-height:22px;letter-spacing:-2px;font-family:'Segoe UI Symbol','Apple Symbols','Noto Sans Symbols2',serif;color:#C9BFE6}
.chx-st{font-size:17px;font-weight:700;text-align:center;min-height:24px}
.chx-st.warn{color:#FF8A8A}.chx-st.good{color:#5EE07A}
.chx-moves{max-height:150px;overflow:auto;font-size:13.5px;display:grid;grid-template-columns:28px 1fr 1fr;gap:2px 6px;font-variant-numeric:tabular-nums}
.chx-moves span:nth-child(3n+1){color:#8F84B8}
.chx-btns{display:flex;gap:8px;flex-wrap:wrap}
.chx-btns button,.chx-menu button{font:inherit;font-weight:700;border:0;border-radius:12px;padding:10px 12px;cursor:pointer;color:#F4EEFF;background:#2A1B5C;box-shadow:0 3px 0 #0D0820;flex:1}
.chx-btns button:disabled{opacity:.4;cursor:default}
.chx-btns button:active,.chx-menu button:active{transform:translateY(2px);box-shadow:0 1px 0 #0D0820}
.chx-menu{width:min(440px,100%);display:flex;flex-direction:column;gap:12px;text-align:center}
.chx-menu h2{margin:0;font-size:40px}
.chx-menu p{margin:0;color:#C9BFE6}
.chx-menu .row{display:flex;gap:8px}
.chx-menu .lvl{display:flex;flex-direction:column;gap:2px;padding:14px 8px;font-size:16px;background:#2A1B5C}
.chx-menu .lvl small{font-size:12px;color:#C9BFE6;font-weight:600}
.chx-menu .lvl b{font-size:28px}
.chx-menu .on{background:#FFD34D;color:#1A1030}.chx-menu .on small{color:#3A2B5C}
.chx-menu .go{background:#5EE07A;color:#1A1030;font-size:19px;padding:14px}
.chx-promo{position:absolute;inset:0;z-index:5;background:rgba(13,8,32,.72);display:grid;place-items:center}
.chx-promo div{display:flex;gap:8px;background:#1F1640;padding:12px;border-radius:16px;box-shadow:0 0 0 3px #FFD34D}
.chx-promo button{width:64px;height:64px;border-radius:12px;border:0;background:#EDE3FF;cursor:pointer;display:grid;place-items:center}
.chx-promo .chx-pc{font-size:46px}
.chx-think{display:inline-block;animation:chx-th 1s ease-in-out infinite}
@keyframes chx-th{50%{opacity:.35}}
@media (max-width:760px){.chx{gap:10px;align-content:flex-start}.chx-board{width:min(100%,calc(100vh - 330px))}.chx-pc{font-size:min(10.5vw,calc((100vh - 330px) / 8 * .78))}.chx-side{width:100%}.chx-moves{display:none}}`;

  DC.register({
    id: 'chess', cat: 'puzzle', isNew: true, name: 'Chess', emoji: '♟️', color: '#8B6FD6', tag: 'Classic chess vs the computer or a friend',
    how: 'Tap a piece, then tap where it should go. Beat the computer to score: Easy 100, Medium 300, Hard 1000 (plus a bonus for winning fast). Or play a friend on the same device.',
    create(api) {
      if (!document.getElementById('chx-css')) { const s = document.createElement('style'); s.id = 'chx-css'; s.textContent = css; document.head.appendChild(s); }
      const S = DC.store, pref = Object.assign({ mode: 'cpu', lvl: 'medium', col: 'w' }, S.get('chess_pref', {}));
      const root = document.createElement('div'); root.className = 'chx'; api.stage.appendChild(root);
      let st, hist, keys, moves, sel = -1, legalNow = [], flip = false, me = 'w', mode = 'cpu', lvl = 'medium', over = false, thinking = false, last = null, hint = null, promoAsk = null, caps = { w: [], b: [] }, started = false;
      const name = c => mode === 'cpu' ? (c === me ? (window.DRLB ? DRLB.name : L('You', 'Tu')) : `${LEVELS[lvl].e} CPU ${LEVELS[lvl].n()}`) : (c === 'w' ? L('White', 'Brancas') : L('Black', 'Pretas'));
      const pc = (p, extra = '') => `<span class="chx-pc ${C.isW(p) ? 'w' : 'b'}${extra}">${GLYPH[p.toLowerCase()]}︎</span>`;

      /* ---------- menu ---------- */
      function menu() {
        root.innerHTML = `<div class="chx-menu"><h2>♟️ ${L('Chess', 'Xadrez')}</h2><p>${L('Pick how you want to play', 'Escolhe como queres jogar')}</p>
          <div class="row"><button data-m="cpu" class="${pref.mode === 'cpu' ? 'on' : ''}">🤖 ${L('vs Computer', 'vs Computador')}</button><button data-m="pvp" class="${pref.mode === 'pvp' ? 'on' : ''}">👥 ${L('2 players', '2 jogadores')}</button></div>
          ${pref.mode === 'cpu' ? `<div class="row">${Object.entries(LEVELS).map(([k, v]) => `<button class="lvl ${pref.lvl === k ? 'on' : ''}" data-l="${k}"><b>${v.e}</b>${v.n()}<small>${v.pts} pts</small></button>`).join('')}</div>
          <div class="row">${[['w', '⚪ ' + L('White', 'Brancas')], ['b', '⚫ ' + L('Black', 'Pretas')], ['r', '🎲 ' + L('Random', 'Aleatório')]].map(([k, n]) => `<button data-c="${k}" class="${pref.col === k ? 'on' : ''}">${n}</button>`).join('')}</div>` : `<p>${L('Pass the device after each move. No score in 2-player games.', 'Passa o dispositivo depois de cada jogada. Sem pontos em jogos a 2.')}</p>`}
          <button class="go" data-go>▶ ${L('Start', 'Começar')}</button></div>`;
        api.info('');
      }

      /* ---------- game ---------- */
      function start() {
        mode = pref.mode; lvl = pref.lvl; me = mode === 'cpu' ? (pref.col === 'r' ? DC.pick(['w', 'b']) : pref.col) : 'w';
        flip = mode === 'cpu' && me === 'b';
        st = C.fromFEN(C.START); hist = []; keys = [C.key(st)]; moves = []; sel = -1; over = false; last = null; hint = null; caps = { w: [], b: [] }; started = true;
        api.info(mode === 'cpu' ? `${LEVELS[lvl].e} <b>${LEVELS[lvl].n()}</b> · ${LEVELS[lvl].pts} pts` : `👥 ${L('2 players', '2 jogadores')}`);
        api.score(0); draw(); DC.sfx.level();
        if (mode === 'cpu' && st.t !== me) cpu();
      }
      function statusText() {
        const s = C.status(st, keys);
        if (s.over) {
          const why = { mate: L('Checkmate!', 'Xeque-mate!'), stalemate: L('Stalemate. Draw', 'Rei afogado. Empate'), material: L('Draw. Not enough pieces', 'Empate. Peças insuficientes'), fifty: L('Draw. 50 moves rule', 'Empate. Regra dos 50 lances'), repetition: L('Draw. Same position 3 times', 'Empate. Mesma posição 3 vezes') }[s.why];
          return [why, s.result === 'draw' ? '' : (mode === 'cpu' ? (s.result === me ? 'good' : 'warn') : 'good')];
        }
        if (thinking) return [`<span class="chx-think">🤔 ${L('Thinking…', 'A pensar…')}</span>`, ''];
        if (s.check) return [L('Check!', 'Xeque!'), 'warn'];
        return [mode === 'cpu' ? (st.t === me ? L('Your move', 'A tua vez') : '') : (st.t === 'w' ? L('White to move', 'Jogam as brancas') : L('Black to move', 'Jogam as pretas')), ''];
      }
      function draw() {
        const s = C.status(st, keys), chkSq = (!s.over && s.check) || s.why === 'mate' ? st.b.indexOf(st.t === 'w' ? 'K' : 'k') : -1;
        const targets = new Map(legalNow.map(m => [m.t, m]));
        let sq = '';
        for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
          const i = flip ? 63 - (r * 8 + c) : r * 8 + c, p = st.b[i], light = (C.X(i) + C.Y(i)) % 2 === 0;
          const isLast = last && (last.f === i || last.t === i), tg = targets.get(i);
          let mv = '';
          if (last && last.t === i && last.anim) { const dx = C.X(last.f) - C.X(i), dy = C.Y(last.f) - C.Y(i); mv = ` mv" style="--fx:${flip ? -dx : dx};--fy:${flip ? -dy : dy}`; }
          sq += `<div class="chx-sq ${light ? 'l' : 'd'}${isLast ? ' last' : ''}${i === sel ? ' sel' : ''}${i === chkSq ? ' chk' : ''}${hint && (hint.f === i || hint.t === i) ? ' hint' : ''}" data-i="${i}">
            ${c === 0 ? `<span class="ro">${8 - C.Y(i)}</span>` : ''}${r === 7 ? `<span class="co">${'abcdefgh'[C.X(i)]}</span>` : ''}
            ${p ? pc(p, mv) : ''}${tg ? (p || tg.ep ? '<span class="ring"></span>' : '<span class="dot"></span>') : ''}</div>`;
        }
        if (last) last.anim = false;
        const [txt, cls] = statusText();
        const top = flip ? 'w' : 'b', bot = flip ? 'b' : 'w';
        const who = c => `<div class="chx-card chx-who${st.t === c && !s.over ? ' turn' : ''}"><span class="av">${c === 'w' ? '⚪' : '⚫'}</span><div style="flex:1;min-width:0"><div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(name(c))}</div><div class="chx-cap">${caps[c].map(p => GLYPH[p.toLowerCase()] + '︎').join('')}</div></div></div>`;
        const rows = []; for (let k = 0; k < moves.length; k += 2) rows.push(`<span>${k / 2 + 1}.</span><span>${moves[k]}</span><span>${moves[k + 1] || ''}</span>`);
        const canUndo = !thinking && hist.length >= (mode === 'cpu' ? (st.t === me ? 2 : 1) : 1) && !over;
        root.innerHTML = `<div class="chx-board">${sq}${promoAsk ? `<div class="chx-promo"><div>${'qrbn'.split('').map(q => `<button data-promo="${q}">${pc(st.t === 'w' ? q.toUpperCase() : q)}</button>`).join('')}</div></div>` : ''}</div>
          <div class="chx-side">${who(top)}
            <div class="chx-card"><div class="chx-st ${cls}">${txt}</div>${moves.length ? `<div class="chx-moves" style="margin-top:8px">${rows.join('')}</div>` : ''}</div>
            ${who(bot)}
            <div class="chx-btns"><button data-b="undo" ${canUndo ? '' : 'disabled'}>↶ ${L('Undo', 'Desfazer')}</button>${mode === 'cpu' ? `<button data-b="hint" ${!over && !thinking && st.t === me ? '' : 'disabled'}>💡 ${L('Hint', 'Dica')}</button>` : ''}<button data-b="flip">🔄</button><button data-b="${over ? 'new' : 'resign'}">${over ? '▶ ' + L('New', 'Novo') : '🏳️ ' + L('Resign', 'Desistir')}</button></div></div>`;
        const mvList = root.querySelector('.chx-moves'); if (mvList) mvList.scrollTop = mvList.scrollHeight;
      }
      const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

      function play(m) {
        const notation = C.san(st, m);
        hist.push({ st, last, caps: { w: caps.w.slice(), b: caps.b.slice() } });
        if (m.c) caps[st.t].push(m.c);
        st = C.make(st, m); keys.push(C.key(st)); moves.push(notation);
        last = { f: m.f, t: m.t, anim: true }; sel = -1; legalNow = []; hint = null;
        const s = C.status(st, keys);
        if (s.over) DC.sfx.win(); else if (s.check) { DC.sfx.ding(1.1); api.shake(3); } else if (m.c) { DC.sfx.thud(1.1); DC.sfx.pop(.9); } else DC.sfx.click(m.castle ? .9 : 1.1);
        draw();
        if (s.over) return finish(s);
        if (mode === 'cpu' && st.t !== me) cpu();
      }
      function cpu() {
        thinking = true; draw();
        api.after(380, () => {
          const t0 = performance.now(), L2 = LEVELS[lvl];
          const m = C.search(st, L2.d, { noise: L2.noise, quies: L2.quies, ms: L2.ms || 400 });
          const wait = Math.max(0, 350 - (performance.now() - t0));
          api.after(wait, () => { thinking = false; if (m && !over) play(m); else draw(); });
        });
      }
      function finish(s) {
        over = true; draw();
        let score = 0, title, msg;
        if (mode === 'cpu') {
          if (s.result === me) { const myMoves = Math.ceil(moves.length / 2); score = LEVELS[lvl].pts + Math.max(0, 200 - myMoves * 4); title = L('You win! 🏆', 'Ganhaste! 🏆'); META.confetti(160); }
          else if (s.result === 'draw') { title = L('Draw', 'Empate'); }
          else title = L('Checkmated', 'Levaste xeque-mate');
          msg = `${LEVELS[lvl].n()} · ${Math.ceil(moves.length / 2)} ${L('moves', 'jogadas')}`;
        } else { title = s.result === 'draw' ? L('Draw', 'Empate') : s.result === 'w' ? L('White wins!', 'Ganham as brancas!') : L('Black wins!', 'Ganham as pretas!'); msg = `${Math.ceil(moves.length / 2)} ${L('moves', 'jogadas')}`; }
        api.score(score);
        api.after(1600, () => api.end(score, { title, msg }));
      }

      /* ---------- input ---------- */
      api.on(root, 'click', e => {
        const t = e.target.closest('button');
        if (!started) {
          if (!t) return;
          if (t.dataset.m) { pref.mode = t.dataset.m; S.set('chess_pref', pref); DC.sfx.tick(1.2); return menu(); }
          if (t.dataset.l) { pref.lvl = t.dataset.l; S.set('chess_pref', pref); DC.sfx.tick(1.2); return menu(); }
          if (t.dataset.c) { pref.col = t.dataset.c; S.set('chess_pref', pref); DC.sfx.tick(1.2); return menu(); }
          if ('go' in t.dataset) return start();
          return;
        }
        if (t?.dataset.promo) { const m = promoAsk.find(x => x.promo.toLowerCase() === t.dataset.promo); promoAsk = null; return play(m); }
        if (t?.dataset.b) {
          const b = t.dataset.b; DC.sfx.ui();
          if (b === 'flip') { flip = !flip; return draw(); }
          if (b === 'new') { started = false; return menu(); }
          if (b === 'resign' && !over) { over = true; return finish(mode === 'cpu' ? { result: me === 'w' ? 'b' : 'w' } : { result: st.t === 'w' ? 'b' : 'w' }); }
          if (b === 'undo' && !thinking) { const n = mode === 'cpu' ? (st.t === me ? 2 : 1) : 1; for (let k = 0; k < n && hist.length; k++) { const h = hist.pop(); st = h.st; last = h.last; caps = h.caps; keys.pop(); moves.pop(); } sel = -1; legalNow = []; hint = null; return draw(); }
          if (b === 'hint' && !thinking && st.t === me) { hint = C.search(st, 3, { quies: true, ms: 600 }); sel = -1; legalNow = []; return draw(); }
          return;
        }
        const sqEl = e.target.closest('.chx-sq'); if (!sqEl || over || thinking || promoAsk) return;
        if (mode === 'cpu' && st.t !== me) return;
        const i = +sqEl.dataset.i, p = st.b[i];
        const go = legalNow.filter(m => m.t === i);
        if (sel >= 0 && go.length) { if (go.length > 1) { promoAsk = go; return draw(); } return play(go[0]); }
        if (p && (C.isW(p) ? 'w' : 'b') === st.t) { sel = i; legalNow = C.legal(st).filter(m => m.f === i); DC.sfx.tick(1.4); if (!legalNow.length) DC.sfx.squish(1.3); }
        else { sel = -1; legalNow = []; }
        draw();
      });
      menu();
    },
  });
})();
