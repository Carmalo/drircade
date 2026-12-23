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

/* ---------- the line between two online players ----------
   A Supabase Realtime broadcast room named after the code, spoken to directly. Nothing is stored.
   The address and public key are read from lb.js, so they stay written down in one place. */
async function chessLine(code, hear, state) {
  const src = await (await fetch('lb.js')).text(), url = src.match(/https:\/\/[a-z0-9]+\.supabase\.co/)?.[0], key = src.match(/sb_publishable_[\w-]+/)?.[0];
  if (!url || !key) throw new Error('no address');
  const topic = 'realtime:drircade-chess-' + code;
  let ws, ref = 0, up = false, shut = false, beat = 0, waiting = 0, tries = 0;
  const push = (event, payload, at = topic) => { if (ws.readyState === 1) ws.send(JSON.stringify({ topic: at, event, payload, ref: String(++ref), join_ref: '1' })); };
  const dial = first => {
    ws = new WebSocket(`${url.replace('https', 'wss')}/realtime/v1/websocket?apikey=${key}&vsn=1.0.0`);
    ws.onopen = () => {
      push('phx_join', { config: { broadcast: { ack: false, self: false }, presence: { key: '' }, postgres_changes: [], private: false } });
      clearInterval(beat); waiting = 0;
      beat = setInterval(() => { if (waiting++ > 1) return ws.close(); push('heartbeat', {}, 'phoenix'); }, 20000);
    };
    ws.onmessage = e => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.topic === 'phoenix') waiting = 0;
      if (m.event === 'broadcast' && m.payload?.event === 'm') hear(m.payload.payload);
      else if (m.event === 'phx_reply' && m.topic === topic && !up) { if (m.payload?.status !== 'ok') return ws.close(); up = true; tries = 0; first?.(); first = null; state(true); }
    };
    ws.onclose = () => { const was = up; up = false; clearInterval(beat); if (shut) return; if (was) state(false); setTimeout(() => { if (!shut) dial(first); }, Math.min(8000, 500 * 2 ** tries++)); };
  };
  const line = { send: m => { if (up) push('broadcast', { type: 'broadcast', event: 'm', payload: m }); }, close: () => { shut = true; setTimeout(() => { clearInterval(beat); ws.close(); }, 150); } };
  await new Promise((ok, no) => { const t = setTimeout(() => { line.close(); no(new Error('slow')); }, 9000); dial(() => { clearTimeout(t); ok(); }); });
  return line;
}

/* ===== 64 Chess: vs computer (3 levels), online with a room code, or 2 players on one device ===== */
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
.chx-menu input{flex:1;min-width:0;font:inherit;font-weight:700;font-size:20px;letter-spacing:.2em;text-transform:uppercase;text-align:center;border:2px solid #4A3F86;background:#140E28;color:#F4EEFF;border-radius:12px;padding:8px}
.chx-menu .code{font-size:52px;line-height:1.1;letter-spacing:.2em;margin-right:-.2em;color:#FFD34D;font-weight:700}
.chx-menu .err{color:#FF8A8A;min-height:20px}
.chx-ask{display:flex;gap:8px;margin-top:10px}
.chx-ask button{font:inherit;font-weight:700;border:0;border-radius:12px;padding:9px 12px;cursor:pointer;color:#1A1030;background:#5EE07A;box-shadow:0 3px 0 #0D0820;flex:1}
.chx-btns button.warn{background:#FF4F6E;color:#1A1030}
.chx-promo{position:absolute;inset:0;z-index:5;background:rgba(13,8,32,.72);display:grid;place-items:center}
.chx-promo div{display:flex;gap:8px;background:#1F1640;padding:12px;border-radius:16px;box-shadow:0 0 0 3px #FFD34D}
.chx-promo button{width:64px;height:64px;border-radius:12px;border:0;background:#EDE3FF;cursor:pointer;display:grid;place-items:center}
.chx-promo .chx-pc{font-size:46px}
.chx-think{display:inline-block;animation:chx-th 1s ease-in-out infinite}
@keyframes chx-th{50%{opacity:.35}}
@media (max-width:760px){.chx{gap:10px;align-content:flex-start}.chx-board{width:min(100%,calc(100vh - 330px))}.chx-pc{font-size:min(10.5vw,calc((100vh - 330px) / 8 * .78))}.chx-side{width:100%}.chx-moves{display:none}}`;

  DC.register({
    id: 'chess', cat: 'puzzle', isNew: true, name: 'Chess', emoji: '♟️', color: '#8B6FD6', tag: 'Classic chess vs the computer, or online with a friend',
    how: 'Tap a piece, then where it goes. Beat the computer for points, or play a friend online with a code.',
    create(api) {
      if (!document.getElementById('chx-css')) { const s = document.createElement('style'); s.id = 'chx-css'; s.textContent = css; document.head.appendChild(s); }
      const S = DC.store, pref = Object.assign({ mode: 'cpu', lvl: 'medium', col: 'w' }, S.get('chess_pref', {}));
      const root = document.createElement('div'); root.className = 'chx'; api.stage.appendChild(root);
      let st, hist, keys, moves, sel = -1, legalNow = [], flip = false, me = 'w', mode = 'cpu', lvl = 'medium', over = false, thinking = false, last = null, hint = null, promoAsk = null, caps = { w: [], b: [] }, started = false;
      let net = null, end = null, view = '', err = '', sure = false, tryN = 0;
      const mine = () => window.DRLB ? DRLB.name : L('You', 'Tu');
      const name = c => mode === 'online' ? (c === me ? mine() : net.peer) : mode === 'cpu' ? (c === me ? (window.DRLB ? DRLB.name : L('You', 'Tu')) : `${LEVELS[lvl].e} CPU ${LEVELS[lvl].n()}`) : (c === 'w' ? L('White', 'Brancas') : L('Black', 'Pretas'));
      const pc = (p, extra = '') => `<span class="chx-pc ${C.isW(p) ? 'w' : 'b'}${extra}">${GLYPH[p.toLowerCase()]}︎</span>`;

      /* ---------- menu ---------- */
      function menu() {
        if (view) {
          root.innerHTML = view === 'wait' ? `<div class="chx-menu"><h2>${L('Room open', 'Sala aberta')}</h2><p>${L('Your friend opens Chess, picks Online and types', 'O teu amigo abre o Xadrez, escolhe Online e escreve')}</p><div class="code">${net.code}</div>
            <p><span class="chx-think">${L('Waiting for a player…', 'À espera de um jogador…')}</span></p><button class="go" data-n="link">🔗 ${L('Copy invite link', 'Copiar link de convite')}</button><button data-n="cancel">${L('Cancel', 'Cancelar')}</button></div>`
            : `<div class="chx-menu"><h2>♟️ ${L('Chess', 'Xadrez')}</h2><p><span class="chx-think">${view === 'open' ? L('Opening room…', 'A abrir a sala…') : L('Joining…', 'A entrar…')}</span></p><button data-n="cancel">${L('Cancel', 'Cancelar')}</button></div>`;
          return api.info('');
        }
        const colours = `<div class="row">${[['w', '⚪ ' + L('White', 'Brancas')], ['b', '⚫ ' + L('Black', 'Pretas')], ['r', '🎲 ' + L('Random', 'Aleatório')]].map(([k, n]) => `<button data-c="${k}" class="${pref.col === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
        root.innerHTML = `<div class="chx-menu"><h2>♟️ ${L('Chess', 'Xadrez')}</h2><p>${L('Pick how you want to play', 'Escolhe como queres jogar')}</p>
          <div class="row"><button data-m="cpu" class="${pref.mode === 'cpu' ? 'on' : ''}">🤖 ${L('Computer', 'Computador')}</button><button data-m="online" class="${pref.mode === 'online' ? 'on' : ''}">🌐 Online</button><button data-m="pvp" class="${pref.mode === 'pvp' ? 'on' : ''}">👥 ${L('2 players', '2 jogadores')}</button></div>
          ${pref.mode === 'cpu' ? `<div class="row">${Object.entries(LEVELS).map(([k, v]) => `<button class="lvl ${pref.lvl === k ? 'on' : ''}" data-l="${k}"><b>${v.e}</b>${v.n()}<small>${v.pts} pts</small></button>`).join('')}</div>
          ${colours}` : pref.mode === 'online' ? `${colours}<button class="go" data-n="host">🌐 ${L('Create room', 'Criar sala')}</button><div class="row"><input maxlength="4" placeholder="${L('CODE', 'CÓDIGO')}" aria-label="${L('Room code', 'Código da sala')}" autocomplete="off"><button data-n="join" style="flex:none;padding:10px 22px">${L('Join', 'Entrar')}</button></div><p class="err">${err}</p>` : `<p>${L('Pass the device after each move. No score in 2-player games.', 'Passa o dispositivo depois de cada jogada. Sem pontos em jogos a 2.')}</p>`}
          ${pref.mode === 'online' ? '' : `<button class="go" data-go>▶ ${L('Start', 'Começar')}</button>`}</div>`;
        api.info('');
      }

      /* ---------- game ---------- */
      function start() {
        mode = pref.mode; lvl = pref.lvl; me = mode === 'online' ? (net.hw === net.host ? 'w' : 'b') : mode === 'cpu' ? (pref.col === 'r' ? DC.pick(['w', 'b']) : pref.col) : 'w';
        flip = mode !== 'pvp' && me === 'b'; end = null; sure = false; thinking = false; promoAsk = null; legalNow = [];
        st = C.fromFEN(C.START); hist = []; keys = [C.key(st)]; moves = []; sel = -1; over = false; last = null; hint = null; caps = { w: [], b: [] }; started = true;
        api.info(mode === 'online' ? `🌐 ${L('Room', 'Sala')} <b>${net.code}</b>` : mode === 'cpu' ? `${LEVELS[lvl].e} <b>${LEVELS[lvl].n()}</b> · ${LEVELS[lvl].pts} pts` : `👥 ${L('2 players', '2 jogadores')}`);
        api.score(0); draw(); DC.sfx.level();
        if (mode === 'cpu' && st.t !== me) cpu();
      }
      function statusText() {
        const s = C.status(st, keys);
        if (end && !s.over) {
          const won = end.result === me, p = esc(net.peer);
          return [{ resign: won ? L(`${p} resigned. You win!`, `${p} desistiu. Ganhaste!`) : L('You resigned', 'Desististe'), agreed: L('Draw agreed', 'Empate por acordo'), left: end.result ? L(`${p} left. You win!`, `${p} saiu. Ganhaste!`) : L(`${p} left`, `${p} saiu`), gone: won ? L(`${p} lost connection. You win`, `${p} ficou sem ligação. Ganhaste`) : L('You were gone too long. You lose', 'Estiveste fora demasiado tempo. Perdeste') }[end.why], won ? 'good' : end.result && end.result !== 'draw' ? 'warn' : ''];
        }
        if (s.over) {
          const why = { mate: L('Checkmate!', 'Xeque-mate!'), stalemate: L('Stalemate. Draw', 'Rei afogado. Empate'), material: L('Draw. Not enough pieces', 'Empate. Peças insuficientes'), fifty: L('Draw. 50 moves rule', 'Empate. Regra dos 50 lances'), repetition: L('Draw. Same position 3 times', 'Empate. Mesma posição 3 vezes') }[s.why];
          return [why, s.result === 'draw' ? '' : (mode !== 'pvp' ? (s.result === me ? 'good' : 'warn') : 'good')];
        }
        if (thinking) return [`<span class="chx-think">🤔 ${L('Thinking…', 'A pensar…')}</span>`, ''];
        if (s.check) return [mode === 'online' && st.t !== me ? L('Check!', 'Xeque!') : L('Check!', 'Xeque!') + (mode === 'online' ? ' ' + L('Your move', 'A tua vez') : ''), 'warn'];
        if (mode === 'online' && st.t !== me) return [L(`${esc(net.peer)}'s move`, `Joga ${esc(net.peer)}`), ''];
        return [mode !== 'pvp' ? (st.t === me ? L('Your move', 'A tua vez') : '') : (st.t === 'w' ? L('White to move', 'Jogam as brancas') : L('Black to move', 'Jogam as pretas')), ''];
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
        const who = c => `<div class="chx-card chx-who${st.t === c && !s.over && !end ? ' turn' : ''}"><span class="av">${c === 'w' ? '⚪' : '⚫'}</span><div style="flex:1;min-width:0"><div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(name(c))}</div><div class="chx-cap">${caps[c].map(p => GLYPH[p.toLowerCase()] + '︎').join('')}</div></div></div>`;
        const rows = []; for (let k = 0; k < moves.length; k += 2) rows.push(`<span>${k / 2 + 1}.</span><span>${moves[k]}</span><span>${moves[k + 1] || ''}</span>`);
        const canUndo = !thinking && hist.length >= (mode === 'cpu' ? (st.t === me ? 2 : 1) : 1) && !over;
        root.innerHTML = `<div class="chx-board">${sq}${promoAsk ? `<div class="chx-promo"><div>${'qrbn'.split('').map(q => `<button data-promo="${q}">${pc(st.t === 'w' ? q.toUpperCase() : q)}</button>`).join('')}</div></div>` : ''}</div>
          <div class="chx-side">${who(top)}
            <div class="chx-card"><div class="chx-st ${cls}">${txt}</div>${moves.length ? `<div class="chx-moves" style="margin-top:8px">${rows.join('')}</div>` : ''}${mode === 'online' ? asks() : ''}</div>
            ${who(bot)}
            ${mode === 'online' ? onlineBtns() : `<div class="chx-btns"><button data-b="undo" ${canUndo ? '' : 'disabled'}>↶ ${L('Undo', 'Desfazer')}</button>${mode === 'cpu' ? `<button data-b="hint" ${!over && !thinking && st.t === me ? '' : 'disabled'}>💡 ${L('Hint', 'Dica')}</button>` : ''}<button data-b="flip">🔄</button><button data-b="${over ? 'new' : 'resign'}">${over ? '▶ ' + L('New', 'Novo') : '🏳️ ' + L('Resign', 'Desistir')}</button></div>`}</div>`;
        const mvList = root.querySelector('.chx-moves'); if (mvList) mvList.scrollTop = mvList.scrollHeight;
      }
      const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

      /* ---------- online ----------
         Both sides keep sending their whole game, moves included, and take whatever the other has that they don't.
         A lost message or a dropped line mends itself with the next one. The host starts games and picks colours. */
      const uci = m => C.NAME(m.f) + C.NAME(m.t) + (m.promo ? m.promo.toLowerCase() : '');
      const say = (t = 'st') => net?.line?.send({ t, id: net.id, host: net.host, n: mine(), g: net.g, hw: net.hw, gst: net.gst, m: net.list, rs: net.rs, dr: net.dr, cl: net.cl, re: net.re });
      const live = () => mode === 'online' && started && !end && !over;
      const offered = () => net.pdr >= 0 && net.pdr !== net.dr && net.list.length <= net.pdr + 1;
      function deal(g, hw) { Object.assign(net, { g, hw, list: [], rs: false, dr: -1, pdr: -1, cl: false, re: false, pre: false, gone: false, fresh: true }); view = ''; start(); }
      function stopWith(e) { if (end || over) return; end = e; over = true; promoAsk = null; sel = -1; legalNow = []; cheer(e.result); draw(); }
      const cheer = r => { if (r === me) { DC.sfx.win(); META.confetti(160); } else if (r && r !== 'draw') DC.sfx.lose(); };
      function hear(m) {
        if (!net || !m || m.id === net.id || m.host === net.host) return;
        if (net.host) {
          if (net.gst && m.id !== net.gst && !net.gone) { if (m.t === 'hi') net.line.send({ t: 'full', to: m.id, host: true }); return; }
          if (m.t === 'hi') { net.heard = Date.now(); net.peer = tidy(m.n); const back = net.gst === m.id && !net.gone; net.gst = m.id; if (!back) deal(net.g + 1, net.g ? !net.hw : pref.col === 'r' ? Math.random() < .5 : pref.col === 'w'); return say(); }
        } else {
          if (m.t === 'full') { if (m.to === net.id) fail(L('That room already has two players', 'Essa sala já tem dois jogadores')); return; }
          if (m.t === 'st' && m.gst !== net.id) return;
        }
        if (m.t === 'bye') { if (net.g !== m.g || !started) return; net.gone = true; if (live()) stopWith({ result: net.list.length > 1 ? me : '', why: 'left' }); else draw(); return; }
        if (m.t !== 'st' || !Array.isArray(m.m)) return;
        const quiet = Date.now() - net.heard > 12000; net.heard = Date.now(); net.peer = tidy(m.n); net.gone = false;
        if (!net.host && m.g > net.g) deal(m.g, !!m.hw);
        if (m.g !== net.g) return;
        const was = JSON.stringify([net.pdr, net.pre]); net.pdr = Number.isInteger(m.dr) ? m.dr : -1; net.pre = !!m.re;
        let news = false;
        if (!over && m.m.length > net.list.length && net.list.every((x, i) => x === m.m[i])) for (const u of m.m.slice(net.list.length)) {
          if (st.t === me && !net.fresh) break; // only the other player's moves, unless this is a catch-up after coming back
          const mv = C.legal(st).find(x => uci(x) === u); if (!mv) break;
          news = true; play(mv); if (over) break;
        }
        net.fresh = false;
        if (live()) {
          if (m.rs) stopWith({ result: me, why: 'resign' });
          else if (m.cl) stopWith({ result: me === 'w' ? 'b' : 'w', why: 'gone' });
          else if (net.dr >= 0 && net.dr === net.pdr) stopWith({ result: 'draw', why: 'agreed' });
        }
        if (net.host && net.re && net.pre) { deal(net.g + 1, !net.hw); return say(); }
        if (m.m.length < net.list.length) say();
        if (!news && (quiet || was !== JSON.stringify([net.pdr, net.pre]))) { if (offered() && live()) DC.sfx.ding(.9); draw(); }
      }
      const tidy = n => String(n || L('Player', 'Jogador')).slice(0, 20);
      async function connect(code, host) {
        const n = ++tryN; err = ''; view = host ? 'open' : 'join'; menu();
        let id = ''; try { id = sessionStorage.getItem('chx_id') || ''; if (!id) sessionStorage.setItem('chx_id', id = Math.random().toString(36).slice(2, 12)); } catch { id = Math.random().toString(36).slice(2, 12); }
        net = { code, host, id: id + (host ? 'h' : 'g'), g: 0, hw: true, gst: '', list: [], peer: '…', heard: Date.now(), up: true, line: null };
        const mineNet = net;
        let line; try { line = await chessLine(code, m => { if (net === mineNet) hear(m); }, up => { if (net !== mineNet) return; net.up = up; if (up) say(net.host || net.g ? 'st' : 'hi'); if (started) draw(); }); } catch { if (n === tryN) fail(L('Could not connect. Check your internet and try again', 'Sem ligação. Vê a internet e tenta outra vez')); return; }
        if (n !== tryN || net !== mineNet) return line.close();
        net.line = line; net.heard = Date.now();
        if (host) { view = 'wait'; menu(); } else { address(code); say('hi'); }
      }
      /** The guest's address holds the room, so a refresh walks back into the game. */
      const address = code => { if (/^#\/play\/chess/.test(location.hash)) history.replaceState(null, '', '#/play/chess' + (code ? '?room=' + code : '')); };
      function hangUp() { tryN++; if (net) { address(''); say('bye'); net.line?.close(); } net = null; view = ''; }
      function fail(why) { hangUp(); err = why; started = false; pref.mode = 'online'; menu(); }
      const invite = () => `${location.origin}${location.pathname}#/play/chess?room=${net.code}`;
      async function copyLink() { try { await navigator.clipboard.writeText(invite()); META.toast('🔗', L('Link copied', 'Link copiado'), L('Send it to your friend', 'Envia ao teu amigo')); } catch { prompt(L('Copy this link', 'Copia este link'), invite()); } }
      const silent = () => net.up ? Date.now() - net.heard : 0;
      function asks() {
        if (over) return net.pre && !net.re && !net.gone ? `<div class="chx-st" style="font-size:14px;margin-top:8px">${L(`${esc(net.peer)} wants a rematch`, `${esc(net.peer)} quer a desforra`)}</div>` : '';
        const line = t => `<div class="chx-st" style="font-size:14px;margin-top:8px">${t}</div>`;
        if (!net.up) return line(L('You are offline. Reconnecting…', 'Estás sem ligação. A ligar…'));
        if (silent() > 90000) return line(L(`${esc(net.peer)} has been gone a while`, `${esc(net.peer)} saiu há algum tempo`)) + `<div class="chx-ask"><button data-n="claim">${L('Claim the win', 'Ficar com a vitória')}</button></div>`;
        if (silent() > 12000) return line(L(`${esc(net.peer)} is away or reconnecting…`, `${esc(net.peer)} está ausente ou a ligar…`));
        if (offered()) return line(L(`${esc(net.peer)} offers a draw`, `${esc(net.peer)} propõe empate`)) + `<div class="chx-ask"><button data-n="draw">${L('Accept', 'Aceitar')}</button></div>`;
        if (net.dr >= 0 && net.list.length <= net.dr + 1) return line(L('Draw offered', 'Empate proposto'));
        return '';
      }
      const onlineBtns = () => over
        ? `<div class="chx-btns"><button data-n="again" ${net.gone || net.re ? 'disabled' : ''}>▶ ${net.re && !net.gone ? L('Waiting…', 'À espera…') : L('Rematch', 'Desforra')}</button><button data-b="flip" aria-label="${L('Turn the board', 'Rodar o tabuleiro')}">🔄</button><button data-n="leave">${L('Leave', 'Sair')}</button></div>`
        : `<div class="chx-btns"><button data-n="draw" ${net.list.length < 2 || (net.dr >= 0 && net.list.length <= net.dr + 1) ? 'disabled' : ''}>½ ${L('Draw', 'Empate')}</button><button data-b="flip" aria-label="${L('Turn the board', 'Rodar o tabuleiro')}">🔄</button><button data-n="resign" class="${sure ? 'warn' : ''}">🏳️ ${sure ? L('Sure?', 'De certeza?') : L('Resign', 'Desistir')}</button></div>`;
      function netClick(b) {
        DC.sfx.ui();
        if (b === 'host') return connect(Array.from({ length: 4 }, () => DC.pick([...'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'])).join(''), true);
        if (b === 'join') { const code = root.querySelector('input').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length !== 4) { err = L('Room codes have 4 letters or numbers', 'Os códigos têm 4 letras ou números'); return menu(); } return connect(code, false); }
        if (b === 'link') return copyLink();
        if (b === 'cancel' || b === 'leave') { hangUp(); started = false; err = ''; return menu(); }
        if (b === 'draw' && live()) { net.dr = offered() ? net.pdr : net.list.length; say(); if (net.dr === net.pdr) return stopWith({ result: 'draw', why: 'agreed' }); return draw(); }
        if (b === 'resign' && live()) { if (!sure) { sure = true; draw(); return api.after(3000, () => { if (sure) { sure = false; if (live()) draw(); } }); } net.rs = true; say(); return stopWith({ result: me === 'w' ? 'b' : 'w', why: 'resign' }); }
        if (b === 'claim' && live() && silent() > 90000) { net.cl = true; say(); return stopWith({ result: me, why: 'gone' }); }
        if (b === 'again' && over) { net.re = true; if (net.host && net.pre) deal(net.g + 1, !net.hw); else draw(); say(); }
      }
      let lull = 0;
      api.every(3000, () => {
        if (!net?.line) return;
        if (!net.host && !net.g) { if (Date.now() - net.heard > 7000) return fail(L('No room with that code. Check it with your friend', 'Não há sala com esse código. Confirma com o teu amigo')); return say('hi'); }
        if (!started) return;
        say(); const q = live() ? (silent() > 90000 ? 2 : silent() > 12000 ? 1 : 0) : 0; if (q !== lull) { lull = q; draw(); }
      });
      api.on(window, 'pagehide', () => { if (net && !started) hangUp(); });
      const stop = api.stop; api.stop = () => { hangUp(); stop(); };
      api.on(root, 'keydown', e => { if (e.target.tagName === 'INPUT') { e.stopPropagation(); if (e.key === 'Enter') root.querySelector('[data-n=join]').click(); } });

      function play(m) {
        const notation = C.san(st, m);
        hist.push({ st, last, caps: { w: caps.w.slice(), b: caps.b.slice() } });
        if (m.c) caps[st.t].push(m.c);
        st = C.make(st, m); keys.push(C.key(st)); moves.push(notation); if (mode === 'online') { net.list.push(uci(m)); sure = false; }
        last = { f: m.f, t: m.t, anim: true }; sel = -1; legalNow = []; hint = null;
        const s = C.status(st, keys);
        if (s.over) { if (mode === 'online') { over = true; cheer(s.result); } else DC.sfx.win(); } else if (s.check) { DC.sfx.ding(1.1); api.shake(3); } else if (m.c) { DC.sfx.thud(1.1); DC.sfx.pop(.9); } else DC.sfx.click(m.castle ? .9 : 1.1);
        draw();
        if (mode === 'online') return st.t !== me ? say() : undefined; // the side that just moved tells the other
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
          if (t.dataset.n) return netClick(t.dataset.n);
          if (t.dataset.m) { err = ''; pref.mode = t.dataset.m; S.set('chess_pref', pref); DC.sfx.tick(1.2); return menu(); }
          if (t.dataset.l) { pref.lvl = t.dataset.l; S.set('chess_pref', pref); DC.sfx.tick(1.2); return menu(); }
          if (t.dataset.c) { pref.col = t.dataset.c; S.set('chess_pref', pref); DC.sfx.tick(1.2); return menu(); }
          if ('go' in t.dataset) return start();
          return;
        }
        if (t?.dataset.promo) { const m = promoAsk.find(x => x.promo.toLowerCase() === t.dataset.promo); promoAsk = null; return play(m); }
        if (t?.dataset.n) return netClick(t.dataset.n);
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
        if (mode !== 'pvp' && st.t !== me) return;
        const i = +sqEl.dataset.i, p = st.b[i];
        const go = legalNow.filter(m => m.t === i);
        if (sel >= 0 && go.length) { if (go.length > 1) { promoAsk = go; return draw(); } return play(go[0]); }
        if (p && (C.isW(p) ? 'w' : 'b') === st.t) { sel = i; legalNow = C.legal(st).filter(m => m.f === i); DC.sfx.tick(1.4); if (!legalNow.length) DC.sfx.squish(1.3); }
        else { sel = -1; legalNow = []; }
        draw();
      });
      menu();
      const inv = new URLSearchParams(location.hash.split('?')[1] || '').get('room');
      if (inv && /^[A-Z0-9]{4}$/i.test(inv)) { pref.mode = 'online'; connect(inv.toUpperCase(), false); }
    },
  });
})();
