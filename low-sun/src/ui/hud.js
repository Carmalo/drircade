// What you see while driving. update() runs every frame, so it only touches the page when a value changes.
import { h, ICON, time, num } from './dom.js';
import { fit } from './route.js';

const SWEEP = 250; // degrees the needle travels
const rad = deg => ((deg - 90) * Math.PI) / 180;
const polar = (r, deg) =>
  [50 + r * Math.cos(rad(deg)), 50 + r * Math.sin(rad(deg))].map(n => n.toFixed(2)).join(' ');

function dial(max) {
  const angle = v => -SWEEP / 2 + (v / max) * SWEEP;
  let marks = '';
  for (let v = 0; v <= max; v += 10) {
    const big = v % 40 === 0;
    marks += `<path d="M${polar(47, angle(v))}L${polar(big ? 40 : v % 20 ? 45 : 42.5, angle(v))}" stroke-width="${big ? 1.6 : 0.8}"/>`;
    if (big) {
      const [x, y] = polar(32.5, angle(v)).split(' ');
      marks += `<text x="${x}" y="${y}">${v}</text>`;
    }
  }
  return `<svg viewBox="0 0 100 100" aria-hidden="true">
<circle class="face" cx="50" cy="50" r="49"/><g class="marks">${marks}</g>
<path class="tank" d="M${polar(43, 218)}A43 43 0 0 0 ${polar(43, 142)}" pathLength="100"/>
<path class="nos" d="M${polar(43, 218)}A43 43 0 0 0 ${polar(43, 142)}" pathLength="100"/>
<g class="needle"><path d="M48.700 58 49.300 8h1.400l.6 50z"/></g><circle class="hub" cx="50" cy="50" r="4.500"/></svg>`;
}

export function createHud(ui) {
  const n = {};
  const el = (key, tag, ...kids) => (n[key] = h(tag, null, ...kids));
  const root = h(
    'div.hud',
    { hidden: true },
    h(
      'div.strip',
      null,
      el('posBox', 'p.pos', el('place', 'b'), el('field', 'span')),
      el('lapBox', 'p.lap', el('lap', 'span')),
      el('clock', 'p.clock', el('time', 'b'), el('best', 'span'), el('delta', 'em')),
      h(
        'div.right',
        null,
        h('button.icon', {
          'aria-label': 'Change camera',
          html: ICON.camera,
          onclick: () => ui.app.input.press('camera'),
        }),
        h('button.icon', { 'aria-label': 'Pause', html: ICON.pause, onclick: () => ui.pause() }),
      ),
    ),
    el('goal', 'p.task', el('goalText', 'span'), el('goalNow', 'b')),
    el('map', 'canvas.minimap'),
    el('dial', 'div.dial', el('face', 'div'), el('speed', 'b'), el('unit', 'span'), el('gear', 'em')),
    el('drift', 'p.drift', el('driftPts', 'b'), el('mult', 'em')),
    el('draft', 'p.small', 'Slipstream'),
    el('elim', 'p.elim', 'Last car out in ', el('elimN', 'b')),
    el('wrong', 'p.wrong', h('i'), 'Wrong way'),
  );
  n.map.setAttribute('role', 'img');
  n.map.setAttribute('aria-label', 'Map of the road');
  const extras = ['drift', 'draft', 'elim', 'wrong', 'goal'];

  let last = {},
    route = null,
    base = null,
    proj = null,
    drawn = 0,
    size = 0,
    needle = null,
    nos = null,
    max = 0;
  const put = (k, v, fn) => {
    if (last[k] !== v) {
      last[k] = v;
      fn(v);
    }
  };
  const text = (k, v) => put(k, v, x => (n[k].textContent = x));
  const vis = (k, on) => put('v_' + k, !!on, x => (n[k].hidden = !x));

  function draw(s) {
    const c = n.map,
      px = Math.round(c.clientWidth * Math.min(2, devicePixelRatio || 1));
    if (!route || !px) return;
    if (px !== size || !base) {
      size = c.width = c.height = px;
      base = document.createElement('canvas');
      base.width = base.height = px;
      proj = fit(route, px, px, px * 0.08);
      const g = base.getContext('2d'),
        path = (pts, w, col, close) => {
          g.beginPath();
          pts.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](...proj(x, z)));
          if (close) g.closePath();
          g.lineWidth = w * px;
          g.strokeStyle = col;
          g.lineJoin = 'round';
          g.stroke();
        };
      if (route.cut?.length) {
        g.setLineDash([px * 0.03, px * 0.024]);
        path(route.cut, 0.02, '#ffffff');
        g.setLineDash([]);
      }
      path(route.pts, 0.066, 'rgba(20,33,58,.55)', true);
      path(route.pts, 0.04, '#ffffff', true);
      const [sx, sy] = proj(...route.start);
      g.fillStyle = '#14213a';
      g.fillRect(sx - px * 0.026, sy - px * 0.026, px * 0.052, px * 0.052);
    }
    const g = c.getContext('2d');
    g.clearRect(0, 0, px, px);
    g.drawImage(base, 0, 0);
    const spot = (x, z, r, col) => {
      g.beginPath();
      g.arc(...proj(x, z), px * r, 0, 7);
      g.fillStyle = col;
      g.fill();
      g.lineWidth = px * 0.014;
      g.strokeStyle = '#14213a';
      g.stroke();
    };
    for (const car of s.cars || [])
      if (!car.you && !car.out && !car.traffic)
        spot(car.x, car.z, car.boss ? 0.046 : 0.032, car.boss ? '#c2402a' : '#8fb0e0');
    spot(s.x, s.z, 0.05, '#f4b41a');
  }

  const hideExtras = () => extras.forEach(k => (n[k].hidden = true));
  hideExtras();
  return {
    root,
    track(r) {
      route = r;
      base = null;
      drawn = 0;
    },
    reset() {
      last = {};
      base = null;
      drawn = 0;
      max = 0;
      hideExtras();
    },
    update(s) {
      const mph = ui.store.settings.units === 'mph',
        speed = Math.abs(s.kmh) * (mph ? 0.621371 : 1),
        top = mph ? 200 : 320;
      if (top !== max) {
        max = top;
        n.face.innerHTML = dial(top);
        needle = n.face.querySelector('.needle');
        nos = n.face.querySelector('.nos');
      }
      text('speed', Math.round(speed));
      text('unit', mph ? 'mph' : 'km/h');
      text('gear', s.gear === 0 ? 'N' : s.gear);
      put('ndl', Math.round((Math.min(1.02, speed / top) - 0.5) * SWEEP * 4) / 4, v =>
        needle.setAttribute('transform', `rotate(${v} 50 50)`),
      );
      put('nit', Math.round(s.nitro * 50), v => {
        nos.style.strokeDasharray = `${v * 2} 200`;
        document.body.style.setProperty('--nitro', v / 50);
      });
      put('on', !!s.nitroOn, v => n.dial.classList.toggle('on', v));

      vis('posBox', s.field > 1);
      if (s.field > 1) {
        text('place', s.place);
        put('field', s.field, v => (n.field.textContent = 'of ' + v));
      }
      vis('lapBox', s.laps > 0 && s.mode !== 'free' && s.mode !== 'traffic');
      put('lapv', `Lap ${Math.min(s.lap, s.laps)} of ${s.laps}`, v => (n.lap.textContent = v));
      const count = s.timeLeft != null;
      vis('clock', s.mode !== 'free');
      text('time', count ? time(Math.max(0, s.timeLeft), 1) : time(s.time));
      put('low', count && s.timeLeft < 10, v => n.clock.classList.toggle('low', v));
      put(
        'bestv',
        s.mode === 'traffic'
          ? `${num(s.score)} points`
          : s.best != null && s.delta == null
            ? 'best ' + time(s.best)
            : '',
        v => (n.best.textContent = v),
      );
      put('deltav', s.delta == null ? '' : (s.delta < 0 ? '−' : '+') + Math.abs(s.delta).toFixed(2), v => {
        n.delta.textContent = v;
        n.delta.className = v[0] === '+' ? 'slow' : 'fast';
      });

      vis('goal', s.goal);
      if (s.goal) {
        text('goalText', s.goal);
        text('goalNow', s.goalNow || '');
      }
      vis('drift', s.drift > 0);
      if (s.drift > 0) {
        put('dp', Math.round(s.drift), v => (n.driftPts.textContent = num(v)));
        put('mu', s.mult, v => (n.mult.textContent = v > 1 ? '×' + (+v).toFixed(v % 1 ? 1 : 0) : ''));
      }
      vis('draft', s.draft > 0.3 && !(s.drift > 0));
      vis('elim', s.elimIn != null);
      if (s.elimIn != null)
        put('el', Math.ceil(s.elimIn), v => {
          n.elimN.textContent = v;
          n.elim.classList.toggle('danger', v <= 5 && s.place === s.field);
        });
      vis('wrong', s.wrongWay);
      const now = performance.now();
      if (now - drawn >= 50) {
        drawn = now;
        draw(s);
      }
    },
  };
}
