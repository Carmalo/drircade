// In-race display. update() runs every frame, so it only touches the DOM when a shown value changes.
import { h, ICON, time, num, ord } from './dom.js';
import { fit } from './art.js';

export function createHud(ui) {
  const n = {};
  const el = (key, tag, ...kids) => n[key] = h(tag, null, ...kids);
  const root = h('div.hud', { hidden: true },
    el('posBox', 'div.pos', el('place', 'b'), el('field', 'span')),
    el('lapBox', 'div.lap', el('lap', 'span')),
    el('clock', 'div.clock', el('time', 'b'), el('sub', 'span', el('best', 'span'), el('delta', 'em'))),
    el('mapBox', 'div.minimap', n.map = h('canvas', { 'aria-label': 'Track map', role: 'img' })),
    el('goal', 'div.hudgoal', el('goalText', 'strong'), el('goalNow', 'span')),
    el('speedo', 'div.speedo',
      h('div.kmh', null, el('speed', 'b'), h('span', null, el('unit', 'span'), el('gear', 'em'))),
      h('i.rpm', null, el('rpm', 'i')),
      el('nitro', 'div.nitro', h('span', null, 'Nitro'), h('i', null, el('fill', 'i')))),
    el('drift', 'div.drift', el('driftPts', 'b'), el('mult', 'em'), h('span', null, 'Drift')),
    el('draft', 'div.draft', h('span', null, 'Slipstream'), h('i', null, el('draftFill', 'i'))),
    el('elim', 'div.elim', h('span', null, 'Last place out in'), el('elimN', 'b')),
    el('wrong', 'div.wrong', 'Wrong way'),
    el('total', 'div.total'),
    el('btns', 'div.hudbtns',
      h('button.icon', { 'aria-label': 'Change camera', html: ICON.camera, onclick: () => ui.app.input.press('camera') }),
      h('button.icon', { 'aria-label': 'Pause', html: ICON.pause, onclick: () => ui.pause() })));
  root.querySelectorAll('.drift,.draft,.elim,.wrong,.hudgoal,.total').forEach(x => x.hidden = true);

  let last = {}, route = null, base = null, proj = null, drawn = 0, size = 0;
  const put = (k, v, fn) => { if (last[k] !== v) { last[k] = v; fn(v); } };
  const text = (k, v) => put(k, v, x => n[k].textContent = x);
  const vis = (k, on) => put('v_' + k, !!on, x => n[k].hidden = !x);

  function draw(s) {
    const c = n.map, px = Math.round(c.clientWidth * Math.min(2, devicePixelRatio || 1));
    if (!route || !px) return;
    if (px !== size || !base) {
      size = c.width = c.height = px;
      base = document.createElement('canvas'); base.width = base.height = px;
      proj = fit(route, px, px, px * 0.08);
      const g = base.getContext('2d'), path = (pts, w, col, close) => { g.beginPath(); pts.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](...proj(x, z))); if (close) g.closePath(); g.lineWidth = w * px; g.strokeStyle = col; g.lineJoin = 'round'; g.stroke(); };
      path(route.pts, 0.075, '#171a19', true); path(route.pts, 0.032, '#efe6d2', true);
      if (route.cut?.length) path(route.cut, 0.018, '#f2b632');
      const [sx, sy] = proj(...route.start); g.fillStyle = '#c8402a'; g.fillRect(sx - px * 0.03, sy - px * 0.03, px * 0.06, px * 0.06);
    }
    const g = c.getContext('2d');
    g.clearRect(0, 0, px, px); g.drawImage(base, 0, 0);
    for (const car of s.cars || []) {
      if (car.you || car.out) continue;
      const [x, y] = proj(car.x, car.z);
      g.beginPath(); g.arc(x, y, px * (car.boss ? 0.05 : 0.034), 0, 7); g.fillStyle = car.boss ? '#c8402a' : '#2f9a9f'; g.fill(); g.lineWidth = px * 0.012; g.strokeStyle = '#171a19'; g.stroke();
    }
    const [x, y] = proj(s.x, s.z), r = px * 0.085;
    g.save(); g.translate(x, y); g.rotate(Math.atan2(-Math.sin(s.heading), Math.cos(s.heading)));
    g.beginPath(); g.moveTo(0, -r); g.lineTo(r * 0.7, r * 0.7); g.lineTo(0, r * 0.3); g.lineTo(-r * 0.7, r * 0.7); g.closePath();
    g.fillStyle = '#f2b632'; g.lineWidth = px * 0.018; g.strokeStyle = '#171a19'; g.stroke(); g.fill(); g.restore();
  }

  return {
    root,
    track(r) { route = r; base = null; drawn = 0; },
    reset() { last = {}; base = null; drawn = 0; root.querySelectorAll('.drift,.draft,.elim,.wrong,.hudgoal,.total').forEach(x => x.hidden = true); },
    update(s) {
      const mph = ui.store.settings.units === 'mph';
      text('speed', Math.round(Math.abs(s.kmh) * (mph ? 0.621371 : 1)));
      text('unit', mph ? 'mph' : 'km/h');
      text('gear', s.gear === 0 ? 'N' : s.gear < 0 ? 'R' : 'Gear ' + s.gear);
      put('rpm', Math.round(s.rpm * 40), v => n.rpm.style.transform = `scaleX(${v / 40})`);
      put('nit', Math.round(s.nitro * 100), v => n.fill.style.transform = `scaleX(${v / 100})`);
      put('tank', Math.round((s.tank || 1) * 100), v => n.nitro.style.setProperty('--tank', Math.min(1.6, v / 100)));
      put('on', !!s.nitroOn, v => n.nitro.classList.toggle('on', v));
      const ranked = s.field > 1;
      vis('posBox', ranked);
      if (ranked) { text('place', s.place); put('field', s.field, v => n.field.textContent = '/' + v); }
      vis('lapBox', s.laps > 0 && s.mode !== 'free' && s.mode !== 'traffic');
      put('lapv', `${Math.min(s.lap, s.laps)}/${s.laps}`, v => n.lap.textContent = 'Lap ' + v);
      const count = s.timeLeft != null;
      vis('clock', s.mode !== 'free');
      text('time', count ? time(Math.max(0, s.timeLeft), 1) : time(s.time));
      put('low', count && s.timeLeft < 10, v => n.clock.classList.toggle('low', v));
      put('bestv', s.mode === 'traffic' ? `${num(s.score)} pts` : s.best != null ? 'Best ' + time(s.best) : '', v => n.best.textContent = v);
      put('deltav', s.delta == null ? '' : (s.delta < 0 ? '−' : '+') + Math.abs(s.delta).toFixed(2), v => { n.delta.textContent = v; n.delta.className = v[0] === '+' ? 'slow' : 'fast'; });
      vis('goal', s.goal);
      if (s.goal) { text('goalText', s.goal); text('goalNow', s.goalNow || ''); }
      vis('drift', s.drift > 0);
      if (s.drift > 0) { put('dp', Math.round(s.drift), v => n.driftPts.textContent = num(v)); put('mu', s.mult, v => n.mult.textContent = v > 1 ? '×' + (+v).toFixed(v % 1 ? 1 : 0) : ''); }
      vis('total', s.driftTotal > 0 && s.mode !== 'traffic');
      put('tot', Math.round(s.driftTotal || 0), v => n.total.textContent = 'Drift ' + num(v));
      vis('draft', s.draft > 0.05);
      put('dr', Math.round((s.draft || 0) * 20), v => n.draftFill.style.transform = `scaleX(${v / 20})`);
      vis('elim', s.elimIn != null);
      if (s.elimIn != null) put('el', Math.ceil(s.elimIn), v => { n.elimN.textContent = v; n.elim.classList.toggle('danger', v <= 5 && s.place === s.field); });
      vis('wrong', s.wrongWay);
      const now = performance.now();
      if (now - drawn >= 50) { drawn = now; draw(s); }
    },
  };
}
