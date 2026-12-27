// Touch -> shared actions. Real multi-touch: every finger is tracked on its own, so steering, drift and nitro work together.
// Steering: two buttons, a sliding thumb wheel, or tilt. Buttons can be resized, faded and dragged anywhere.
import { clamp } from '../world/noise.js';
const arrow = d => `<svg viewBox="0 0 48 48"><path d="${d}"/></svg>`;
const FACE = {
  left: arrow('M31 9 13 24l18 15z'),
  right: arrow('M17 9l18 15-18 15z'),
  wheel: `<i>${arrow('M10 24l8-7v4h12v-4l8 7-8 7v-4H18v4z')}</i>`,
  gas: 'Gas',
  brake: 'Brake',
  drift: 'Drift',
  nitro: '<span>Nitro</span>',
};
const CSS = `
#touch{position:fixed;inset:0;z-index:2;display:none;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;color:#14213a;font:750 17px 'LS Wide',sans-serif;font-stretch:80%}
#touch.on{display:block}
#touch .b{position:absolute;display:grid;place-items:center;overflow:hidden;box-sizing:border-box;border-radius:50%;background:rgba(246,246,240,.86);border:2px solid #14213a}
#touch .b svg{width:54%;fill:#14213a;pointer-events:none}
#touch .b.d{background:#f4b41a}
#touch .t-gas,#touch .t-brake{border-radius:16px}
#touch .t-nitro::before{content:"";position:absolute;inset:0;background:#7fa6e3;transform-origin:bottom;transform:scaleY(var(--nitro,0))}
#touch .t-nitro span{position:relative}
#touch .t-nitro.d::before{background:#f4b41a}
#touch .t-wheel{border-radius:16px}
#touch .t-wheel i{position:absolute;top:6px;bottom:6px;width:34%;left:33%;border-radius:11px;background:#1b4c9c;display:grid;place-items:center}
#touch .t-wheel i svg{width:60%;fill:#fff}
#touch.edit{background:rgba(20,33,58,.6);z-index:30}
#touch.edit .b{opacity:1!important;border-style:dashed}
#touch .bar{display:none;position:absolute;left:50%;top:max(12px,env(safe-area-inset-top));transform:translateX(-50%);gap:8px;align-items:center;padding:8px 8px 8px 16px;background:#f6f6f0;border-radius:4px;font:600 15px 'LS Text',sans-serif;white-space:nowrap}
#touch.edit .bar{display:flex}
#touch .bar button{min-height:48px;padding:0 18px;border:2px solid #14213a;border-radius:4px;background:none;font:inherit;color:inherit}
#touch .bar button.ok{border-color:#f4b41a;background:#f4b41a}`;
export class Touch {
  constructor(input) {
    this.input = input;
    this.state = { steer: 0, gas: 0, brake: 0, drift: false, nitro: false };
    this.f = new Map();
    this.wheel = 0;
    this.tilt = 0;
    this.raw = 0;
    const st = document.createElement('style');
    st.textContent = CSS;
    document.head.append(st);
    const el = (this.el = document.createElement('div'));
    el.id = 'touch';
    el.setAttribute('aria-hidden', 'true');
    document.body.append(el);
    el.addEventListener('pointerdown', e => {
      if (e.target.closest('.bar')) return;
      e.preventDefault();
      el.setPointerCapture?.(e.pointerId);
      const b = this.hit(e.clientX, e.clientY);
      if (this.editing) {
        if (b)
          this.drag = {
            b,
            id: e.pointerId,
            x: e.clientX,
            y: e.clientY,
            p: [...(this.set().pos[b.k] || [0, 0])],
          };
        return;
      }
      this.f.set(e.pointerId, { k: b?.k, x: e.clientX, y: e.clientY, x0: e.clientX });
      this.input.source = 'touch';
      if (b && this.set().haptics)
        try {
          navigator.vibrate?.(8);
        } catch {}
      this.sync();
    });
    el.addEventListener('pointermove', e => {
      if (this.drag?.id === e.pointerId) {
        const d = this.drag;
        this.set().pos[d.b.k] = [
          d.p[0] + (e.clientX - d.x) / innerWidth,
          d.p[1] + (e.clientY - d.y) / innerHeight,
        ];
        this.place();
        return;
      }
      const f = this.f.get(e.pointerId);
      if (!f) return;
      f.x = e.clientX;
      f.y = e.clientY;
      if (f.k === 'left' || f.k === 'right') {
        const b = this.hit(f.x, f.y);
        if (b && (b.k === 'left' || b.k === 'right')) f.k = b.k;
      } else if (f.k !== 'wheel') {
        const b = this.hit(f.x, f.y);
        if (b && !['left', 'right', 'wheel'].includes(b.k)) f.k = b.k;
      }
      this.sync();
    });
    const up = e => {
      if (this.drag?.id === e.pointerId) {
        this.drag = null;
        this.input.save();
      }
      this.f.delete(e.pointerId);
      this.sync();
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    addEventListener('blur', () => {
      this.f.clear();
      this.sync();
    });
    for (const t of ['touchstart', 'touchmove', 'touchend'])
      el.addEventListener(
        t,
        e => {
          if (!e.target.closest?.('.bar')) e.preventDefault();
        },
        { passive: false },
      );
    el.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('resize', () => this.place());
    this.onMotion = e => this.motion(e);
  }
  set() {
    return this.input.settings().touch;
  }
  // sizes are for a 390px tall screen; never below 48px
  layout() {
    const t = this.set(),
      u = clamp(innerHeight / 390, 0.85, 1.5) * t.size,
      S = n => Math.max(48, n * u),
      L = {},
      m = 22 * u,
      W = innerWidth,
      H = innerHeight,
      cs = getComputedStyle(document.documentElement),
      ins = k => parseFloat(cs.getPropertyValue('--s' + k)) || 0,
      l = Math.max(m, ins('l') + 8),
      r = Math.max(m, ins('r') + 8),
      b = Math.max(18, ins('b') + 8);
    if (t.steer === 'buttons') {
      const s = S(92);
      L.left = [l, H - b - s, s, s];
      L.right = [l + s + 12 * u, H - b - s, s, s];
    } else if (t.steer === 'wheel') {
      const w = S(250),
        h = S(92);
      L.wheel = [l, H - b - h, w, h];
    }
    const a = S(100),
      n = S(84),
      c = S(76),
      g = 12 * u;
    if (t.autoGas) {
      L.drift = [W - r - a, H - b - a, a, a];
      L.nitro = [W - r - n, H - b - a - g - n, n, n];
      L.brake = [W - r - a - g - c, H - b - c, c, c];
    } else {
      L.gas = [W - r - a, H - b - a, a, a];
      L.drift = [W - r - a - g - n, H - b - n, n, n];
      L.nitro = [W - r - n, H - b - a - g - n, n, n];
      L.brake = [W - r - a - g - n - g - c, H - b - c, c, c];
    }
    for (const k in L) {
      const p = t.pos[k];
      if (p) {
        L[k][0] += p[0] * W;
        L[k][1] += p[1] * H;
      }
      L[k][0] = clamp(L[k][0], 4, W - L[k][2] - 4);
      L[k][1] = clamp(L[k][1], 4, H - L[k][3] - 4);
    }
    return L;
  }
  build() {
    const t = this.set(),
      L = this.layout();
    this.el.innerHTML =
      Object.keys(L)
        .map(k => `<div class="b t-${k}" data-k="${k}">${FACE[k]}</div>`)
        .join('') +
      '<div class="bar">Drag them where you want <button data-a="reset">Put back</button><button class="ok" data-a="done">Done</button></div>';
    this.els = {};
    this.el.querySelectorAll('.b').forEach(e => (this.els[e.dataset.k] = e));
    this.el.querySelector('[data-a=reset]').onclick = () => {
      this.set().pos = {};
      this.input.save();
      this.place();
    };
    this.el.querySelector('[data-a=done]').onclick = () => this.edit(false);
    this.place();
    if (t.steer === 'tilt') this.listen();
    else removeEventListener('devicemotion', this.onMotion);
  }
  place() {
    if (!this.els) return;
    this.rects = this.layout();
    const o = this.set().opacity;
    for (const k in this.rects) {
      const e = this.els[k];
      if (!e) return this.build();
      const [x, y, w, h] = this.rects[k];
      e.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px;opacity:${clamp(o + 0.2, 0.2, 1)}`;
    }
  }
  hit(x, y) {
    let best = null,
      bd = 26;
    for (const k in this.rects) {
      const [a, b, w, h] = this.rects[k],
        d = Math.hypot(Math.max(a - x, 0, x - a - w), Math.max(b - y, 0, y - b - h));
      if (d < bd) {
        bd = d;
        best = k;
      }
    }
    return best && { k: best };
  } // 26px of forgiveness around every button
  show(on) {
    if (on) this.build();
    else {
      this.f.clear();
      this.sync();
    }
    this.el.classList.toggle('on', on || !!this.editing);
  }
  edit(on, done) {
    if (on) {
      this.done = done;
      this.build();
    }
    this.editing = on;
    this.el.classList.toggle('edit', on);
    this.el.classList.toggle('on', on);
    if (!on) this.done?.();
  }
  sync() {
    if (!this.els) return;
    const held = new Set(),
      s = this.state;
    let wh = null;
    for (const f of this.f.values())
      if (f.k) {
        held.add(f.k);
        if (f.k === 'wheel') wh = f;
      }
    for (const k in this.els) this.els[k].classList.toggle('d', held.has(k) && k !== 'wheel');
    if (this.els.wheel) {
      const r = this.rects.wheel;
      this.wheel = wh ? clamp((wh.x - r[0] - r[2] / 2) / (r[2] * 0.36), -1, 1) : 0;
      this.els.wheel.firstElementChild.style.transform = `translateX(${this.wheel * 90}%)`;
    }
    s.brake = held.has('brake') ? 1 : 0;
    s.drift = held.has('drift');
    s.nitro = held.has('nitro');
    this.gas = held.has('gas');
    this.dir = (held.has('left') ? 1 : 0) - (held.has('right') ? 1 : 0);
  }
  poll() {
    const t = this.set(),
      s = this.state;
    s.steer =
      t.steer === 'buttons'
        ? this.dir || 0
        : t.steer === 'wheel'
          ? -Math.sign(this.wheel) * Math.pow(Math.abs(this.wheel), 1.25)
          : -this.tilt;
    s.gas = t.autoGas ? (s.brake ? 0 : 1) : this.gas ? 1 : 0;
    return s;
  }
  // ---- tilt
  listen() {
    removeEventListener('devicemotion', this.onMotion);
    addEventListener('devicemotion', this.onMotion);
  }
  motion(e) {
    const g = e.accelerationIncludingGravity;
    if (!g || g.x == null) return;
    this.seen = true;
    const a = screen.orientation?.angle ?? window.orientation ?? 90,
      ios =
        /iP(hone|ad|od)/.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
          ? -1
          : 1;
    const v = ios * (a === 90 ? g.y : a === 270 || a === -90 ? -g.y : a === 180 ? g.x : -g.x);
    this.raw += (Math.asin(clamp(v / 9.81, -1, 1)) * 57.3 - this.raw) * 0.35;
    const t = this.set(),
      d = this.raw - t.tiltZero,
      z = 1.8;
    this.tilt = Math.abs(d) < z ? 0 : clamp((d - Math.sign(d) * z) / (24 / t.tiltSens), -1, 1);
  }
  async request() {
    try {
      if (typeof DeviceMotionEvent === 'undefined') return false;
      if (DeviceMotionEvent.requestPermission && (await DeviceMotionEvent.requestPermission()) !== 'granted')
        return false;
      this.seen = false;
      this.listen();
      await new Promise(r => setTimeout(r, 700));
      if (!this.seen) return false;
      this.calibrate();
      return true;
    } catch {
      return false;
    }
  }
  // iOS forgets the motion permission with every page load, so ask again from the tap that starts or resumes a race. No motion after that: back to buttons.
  wake(lost) {
    if (this.set().steer !== 'tilt') return;
    const drop = () => {
      if (this.set().steer !== 'tilt') return;
      this.set().steer = 'buttons';
      this.input.save();
      if (this.input.touchOn) this.build();
      lost();
    };
    this.seen = false;
    let ask = null;
    try {
      ask = window.DeviceMotionEvent?.requestPermission?.();
    } catch {}
    (ask || Promise.resolve('granted')).then(r => {
      if (r !== 'granted') return drop();
      this.listen();
      setTimeout(() => {
        if (!this.seen && !document.hidden) drop();
      }, 3000);
    }, drop);
  }
  calibrate() {
    this.set().tiltZero = Math.round(this.raw * 10) / 10;
    this.input.save();
  }
}
export function lockPage() {
  // no zoom, scroll, text selection or long-press menus while playing
  for (const t of ['gesturestart', 'gesturechange', 'dblclick'])
    document.addEventListener(t, e => e.preventDefault(), { passive: false });
  document.addEventListener('contextmenu', e => {
    if (!/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) e.preventDefault();
  });
  document.addEventListener(
    'touchmove',
    e => {
      if (e.touches.length > 1) e.preventDefault();
    },
    { passive: false },
  );
}
