import { h, coins, num, time, ord, ICON, MODES, SIL } from './dom.js';
import { MAP_INFO, mapInfo } from '../maps/meta.js';
import { MISSIONS, mission, goalText } from '../progress/missions.js';
import { FINISHES, STRIPES, RIMS } from '../progress/unlocks.js';
import { vehicle } from '../vehicles/stats.js';

const unlockName = u => u.type === 'map' ? [mapInfo(u.id).name, 'New road'] : u.type === 'vehicle' ? [vehicle(u.id).name, 'New vehicle, free'] : u.type === 'neon' ? ['Underglow neon', 'Garage'] : [[...FINISHES, ...STRIPES, ...RIMS].find(x => x.id === u.id)?.name || u.id, u.type === 'rim' ? 'New rims' : u.type === 'stripe' ? 'New stripe' : 'New finish'];

export default (ui, r) => {
  const { app, store } = ui, a = r.award || { coins: 0, xp: 0, levels: [], unlocks: [], daily: [], ach: [] };
  const mode = r.cfg.mode, ranked = (mode === 'race' || mode === 'elimination') && r.field > 1;
  const failed = r.missionOk === false;
  const big = r.cfg.missionId ? (r.missionOk ? 'Mission done' : 'Not this time') : !r.finished && mode !== 'traffic' && mode !== 'free' ? 'Out' : ranked ? ord(r.place) : mode === 'traffic' ? num(r.score) : time(r.time);
  const counter = (label, to, suffix) => h('div', null, h('span', null, label), h('b', { 'data-count': to }, '0'), suffix);
  // Next: the next career mission, or the same kind of race on the next open road.
  let next = null;
  if (r.cfg.missionId) {
    const m = MISSIONS[MISSIONS.findIndex(x => x.id === r.cfg.missionId) + 1];
    if (m && !failed) next = ['Next mission', () => app.startMission(m.id, m.vehicle || store.data.vehicle)];
  } else {
    const open = MAP_INFO.filter(x => store.unlocked('map', x.id)), m = open[(open.findIndex(x => x.id === r.cfg.map) + 1) % open.length];
    if (m && m.id !== r.cfg.map) next = [`Next: ${m.name}`, () => app.startRace({ ...r.cfg, map: m.id })];
  }
  const btn = (key, text, fn, primary) => h('button.btn', { 'data-k': key, 'data-first': primary, class: primary ? 'primary' : '', onclick: () => { app.sfx('ok'); fn(); } }, text);
  const times = [r.time != null && r.finished && ['Time', time(r.time)], r.bestLap != null && ['Best lap', time(r.bestLap)], mode === 'traffic' && ['Near misses', num(r.near)], r.drift > 0 && ['Drift', num(r.drift)], mode !== 'traffic' && r.near > 0 && ['Near misses', num(r.near)], ['Hits', num(r.hits || 0)], r.cleanLaps > 0 && ['Clean laps', r.cleanLaps]].filter(Boolean);
  const el = h('section.screen.solid.results', null,
    h('div.card', null,
      h('header', null, h('h2', null, big), h("p", null, `${MODES[mode]} at ${mapInfo(r.cfg.map).name}`, r.newBest && h('em', null, 'New best'))),
      r.cfg.missionId && h('p.goal', null, goalText(mission(r.cfg.missionId).goal)),
      h('dl.times', null, times.map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, v)))),
      r.standings?.length > 1 && h('ol.standings', null, r.standings.map((s, i) => h('li', { class: s.you ? 'you' : '' }, h('b', null, i + 1), h('i', { html: SIL[s.vehicle] || '' }), h('span', null, s.you ? 'You' : s.name), h('span', null, s.out ? 'Out' : s.time != null ? time(s.time) : 'Still out')))),
    ),
    h('div.side', null,
      h('div.pay', null, counter('Coins', a.coins, h('i', { html: ICON.coin })), counter('XP', a.xp)),
      a.levels.length > 0 && h('div.levelup', null, h('strong', null, `Driver level ${a.levels.at(-1)}`), h('ul', null, a.unlocks.map((u, i) => { const [n, k] = unlockName(u); return h('li', { style: `animation-delay:${0.9 + i * 0.25}s` }, h('b', null, n), h('span', null, k)); }))),
      h('ul.lines', null,
        a.mission && h('li', null, h('span', null, a.mission.first ? `Mission: ${a.mission.name}` : `Repeat: ${a.mission.name}`), coins(a.mission.coins)),
        a.chapterDone && h('li', null, h('span', null, `Chapter cleared: ${a.chapterDone.name}. ${a.chapterDone.boss} is beaten.`)),
        a.daily.map(d => h('li', null, h('span', null, `Daily: ${d.text}`), coins(d.coins))),
        a.ach.map(x => h('li', null, h('span', null, `Achievement: ${x.name}`), coins(500)))),
      h('div.actions', null, next && btn('next', next[0], () => ui.leave(next[1], 'hud'), true), btn('retry', 'Retry', () => ui.leave(() => app.restart(), 'hud'), !next), btn('menu', 'Menu', () => ui.quit()))));
  // count coins and XP up
  const nodes = [...el.querySelectorAll('[data-count]')], t0 = performance.now(), dur = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 1100;
  const tick = now => { const k = Math.min(1, (now - t0) / dur); for (const n of nodes) n.textContent = num(n.dataset.count * k * (2 - k)); if (k < 1) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  if (a.levels.length) app.sfx('unlock');
  return el;
};
