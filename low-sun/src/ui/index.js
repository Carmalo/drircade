// Menus and HUD: plain DOM over the canvas. createUI(app) -> ui (see docs/CONTRACT.md).
import { injectFonts } from './fonts.js';
import { h } from './dom.js';
import { mission } from '../progress/missions.js';
import { MAP_INFO } from '../maps/meta.js';
import { VEHICLES } from '../vehicles/stats.js';
import { createHud } from './hud.js';
import mode from './mode.js';
import home from './home.js';
import garage from './garage.js';
import maps from './maps.js';
import career from './career.js';
import goals from './goals.js';
import levels from './levels.js';
import settings from './settings.js';
import pause from './pause.js';
import results from './results.js';
import photo from './photo.js';

const SCREENS = { mode, home, garage, maps, career, goals, levels, settings, pause, results, photo };
const FOCUSABLE = 'button:not(:disabled), input, textarea, [tabindex="0"]';

export function createUI(app) {
  injectFonts();
  const root = document.getElementById('ui'),
    store = app.store;
  const stage = h('div.screens'),
    toasts = h('div.toasts', { role: 'status', 'aria-live': 'polite' }),
    countEl = h('div.count', { hidden: true, 'aria-live': 'assertive' });
  const loadBar = h('i'),
    loadText = h('p'),
    loadEl = h('div.loading', { hidden: true }, h('div.bar', null, loadText, h('i.meter', null, loadBar)));
  const rotEl = h(
    'div.rotate',
    { hidden: true, role: 'alert' },
    h('i'),
    h('h2', null, 'Turn your phone sideways'),
    h('p', null, 'It only fits that way round.'),
  );
  let screen = null,
    data = null,
    parent = 'home',
    adjusting = null;

  const ui = {
    app,
    store,
    root,
    mobile: false,
    inRace: false,
    cfg: null,
    pick: { map: 'coast', mode: 'race', laps: 2, diff: 0 }, // menu choices that survive re-renders
    speed: kmh =>
      store.settings.units === 'mph' ? `${Math.round(kmh * 0.621371)} mph` : `${Math.round(kmh)} km/h`,
    get screen() {
      return screen;
    },
    backdrop: (name, opts) => app.backdrop(name, opts),

    show(name, d) {
      if (name !== screen) {
        if (name === 'settings') parent = screen === 'pause' ? 'pause' : 'home';
        if (name === 'levels') parent = screen === 'maps' ? 'maps' : 'home';
        if (name === 'garage') {
          parent = screen === 'maps' ? 'maps' : 'home';
          ui.pick.view = store.data.vehicle;
        }
        ui.pick.hidden = false;
      }
      if (name === 'hud') ui.inRace = true;
      else if (['home', 'maps', 'career', 'goals', 'levels', 'garage', 'mode'].includes(name))
        ui.inRace = false;
      if (name === 'pause') app.input.cancelCapture?.();
      const fresh = name !== screen;
      screen = name;
      data = d ?? (fresh ? null : data);
      adjusting = null;
      document.body.dataset.screen = name;
      hud.root.hidden = name !== 'hud';
      if (name === 'hud') {
        stage.replaceChildren();
        document.activeElement?.blur?.();
        return;
      }
      countEl.hidden = true;
      toasts.replaceChildren();
      ui.render(fresh);
    },
    render(fresh) {
      if (screen === 'hud' || !screen) return;
      const key = !fresh && document.activeElement?.dataset?.k,
        scrolls = {};
      if (!fresh)
        stage
          .querySelectorAll('[data-scroll]')
          .forEach(e => (scrolls[e.dataset.scroll] = [e.scrollLeft, e.scrollTop]));
      const el = SCREENS[screen](ui, data);
      el.classList.toggle('enter', !!fresh);
      stage.replaceChildren(el);
      if (fresh)
        el.querySelectorAll(
          '.film [aria-pressed=true], .fleet [aria-pressed=true], .chapters [aria-pressed=true]',
        ).forEach(e => e.scrollIntoView({ inline: 'nearest', block: 'nearest' }));
      else
        el.querySelectorAll('[data-scroll]').forEach(e => {
          const s = scrolls[e.dataset.scroll];
          if (s) [e.scrollLeft, e.scrollTop] = s;
        });
      if (key) ui.focus(key);
      else if (!ui.mobile)
        (el.querySelector('[data-first]') || el.querySelector(FOCUSABLE))?.focus({ preventScroll: true });
    },
    focus(key) {
      stage.querySelector(`[data-k="${CSS.escape(key)}"]`)?.focus({ preventScroll: true });
    },

    // Run an app action that should change the screen; fall back if the app did not switch it.
    leave(fn, to) {
      const was = screen;
      fn();
      if (screen === was) ui.show(to);
    },
    quit() {
      ui.inRace = false;
      ui.leave(() => app.quit(), 'home');
    },
    pause() {
      app.pause();
      if (screen === 'hud') ui.show('pause');
    },
    chooseMode(m, stay) {
      app.setMode(m);
      if (store.settings.mode !== m) store.set('mode', m);
      ui.setMode(m);
      app.sfx('ok');
      if (!stay) ui.show('home');
      else app.applySettings();
    },
    back() {
      app.sfx('back');
      if (screen === 'pause') return ui.leave(() => app.resume(), 'hud');
      if (screen === 'photo') {
        app.photo.exit();
        return ui.show('pause');
      }
      if (screen === 'settings') {
        if (ui.pick.wait) app.input.cancelCapture();
        ui.pick.wait = null;
        ui.pick.sure = false;
        ui.pick.msg = null;
        return ui.show(parent);
      }
      if (screen === 'results') return ui.quit();
      if (screen === 'garage' || screen === 'levels') return ui.show(parent);
      if (screen !== 'home' && screen !== 'mode') ui.show('home');
    },

    nav(dir) {
      if (screen === 'hud' || !loadEl.hidden || ui.pick.wait) return;
      document.body.classList.add('kb');
      if (screen === 'photo' && ui.pick.hidden) {
        ui.pick.hidden = false;
        return ui.render();
      }
      let at = document.activeElement;
      const live = at && at !== document.body && (stage.contains(at) || !!at.closest('.corner'));
      if (adjusting && adjusting === at) {
        if (dir === 'ok' || dir === 'back') {
          at.classList.remove('adjusting');
          adjusting = null;
          app.sfx('ok');
        } else at.nudge(dir);
        return;
      }
      if (dir === 'back') return ui.back();
      if (dir === 'ok') {
        if (!live) return first();
        if (at.nudge) {
          adjusting = at;
          at.classList.add('adjusting');
          return app.sfx('ok');
        }
        if (at.matches('button, a')) at.click();
        return;
      }
      if (!live) return first();
      const side = dir === 'left' || dir === 'right';
      if (side && at.type === 'range') {
        at[dir === 'left' ? 'stepDown' : 'stepUp']();
        at.dispatchEvent(new Event('input', { bubbles: true }));
        return;
      }
      const a = at.getBoundingClientRect(),
        sign = dir === 'right' || dir === 'down' ? 1 : -1;
      let best = null,
        score = Infinity;
      for (const e of candidates()) {
        if (e === at) continue;
        const b = e.getBoundingClientRect();
        // distance ahead between facing edges, plus sideways gap (overlapping rows/columns count as aligned)
        const dc =
          (sign * (side ? b.left + b.right - a.left - a.right : b.top + b.bottom - a.top - a.bottom)) / 2;
        if (dc <= 1) continue;
        const gap = Math.max(
          0,
          side ? Math.max(b.top - a.bottom, a.top - b.bottom) : Math.max(b.left - a.right, a.left - b.right),
        );
        const off =
          Math.abs(side ? b.top + b.bottom - a.top - a.bottom : b.left + b.right - a.left - a.right) / 2;
        const sc = dc + gap * 4 + off * 0.3 + (side && gap > 0 ? 4000 : 0);
        if (sc < score) {
          score = sc;
          best = e;
        }
      }
      if (best) {
        best.focus({ preventScroll: true });
        best.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        app.sfx('move');
      }
    },

    hud: s => hud.update(s),
    track: r => hud.track(r),
    count(v) {
      countEl.hidden = v == null;
      if (v == null) return;
      countEl.textContent = v === 0 ? 'Go' : v;
      countEl.classList.toggle('go', v === 0);
      countEl.style.animation = 'none';
      void countEl.offsetWidth;
      countEl.style.animation = '';
    },
    toast(text, kind = 'info') {
      const t = h('div.toast.' + kind, null, text);
      toasts.append(t);
      while (toasts.children.length > 3) toasts.firstChild.remove();
      setTimeout(() => t.remove(), kind === 'info' ? 2200 : 1400);
    },
    setMode(m) {
      ui.mobile = m === 'mobile';
      root.classList.toggle('m', ui.mobile);
      root.classList.toggle('c', !ui.mobile);
      document.body.classList.toggle('mobile', ui.mobile);
      hud.reset();
      ui.render();
    },
    loading(text, p = 0) {
      loadEl.hidden = text == null;
      cover();
      if (text == null) return;
      loadText.textContent = text;
      loadEl.style.backgroundImage = ui.cfg ? `url(roads/${ui.cfg.map}.webp)` : '';
      loadBar.style.width = p * 100 + '%';
    },
    rotate(on) {
      rotEl.hidden = !on;
      cover();
    },
  };

  const cover = () => document.body.classList.toggle('covered', !loadEl.hidden || !rotEl.hidden);
  const candidates = () =>
    [
      ...stage.querySelectorAll(FOCUSABLE),
      ...(screen === 'home' ? document.querySelectorAll('.corner > *') : []),
    ].filter(e => e && e.offsetParent !== null);
  const first = () => (stage.querySelector('[data-first]') || candidates()[0])?.focus();

  const hud = createHud(ui);
  root.append(hud.root, stage, countEl, toasts, loadEl, rotEl);
  // the race being driven, for the pause card
  for (const k of ['startRace', 'startMission']) {
    const orig = app[k];
    if (typeof orig !== 'function') continue;
    app[k] = (...a) => {
      ui.cfg = k === 'startRace' ? a[0] : mission(a[0]);
      hud.reset();
      return orig.apply(app, a);
    };
  }
  addEventListener('pointerdown', () => document.body.classList.remove('kb'), true);
  // app.input turns arrows and Enter into ui.nav; stop the browser acting on them a second time.
  root.addEventListener('keydown', e => {
    const t = e.target;
    if (e.key === 'Tab') document.body.classList.add('kb');
    if (t.matches('textarea, input[type=text]')) return;
    if (e.key.startsWith('Arrow') || (e.key === 'Enter' && t.matches('button, a'))) e.preventDefault();
  });
  ui.setMode(store.settings.mode || app.detected);
  // fetch the menu pictures while the player is still looking at the first screen
  setTimeout(() => {
    for (const m of MAP_INFO) new Image().src = `roads/${m.id}.webp`;
    for (const v of VEHICLES) new Image().src = `cars/${v.id}.webp`;
  }, 1500);
  return ui;
}
