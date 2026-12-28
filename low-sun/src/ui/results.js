import { h, strip, num, time, ord, MODES, roundel } from './dom.js';
import { MAP_INFO, mapInfo } from '../maps/meta.js';
import { MISSIONS, mission, goalText } from '../progress/missions.js';
import { FINISHES, STRIPES, RIMS } from '../progress/unlocks.js';
import { ACH_COINS } from '../progress/goals.js';
import { vehicle } from '../vehicles/stats.js';

export const unlockText = u => {
  if (u.type === 'map') return `${mapInfo(u.id).name} is open`;
  if (u.type === 'vehicle') return `The ${vehicle(u.id).name} is yours`;
  if (u.type === 'neon') return 'Neon underneath, in the garage';
  const x = [...FINISHES, ...STRIPES, ...RIMS].find(x => x.id === u.id)?.name || u.id;
  return `${x} ${{ rim: 'wheels', stripe: 'stripes', finish: 'paint' }[u.type]}, in the garage`;
};

export default (ui, r) => {
  const { app, store } = ui,
    a = r.award || { coins: 0, xp: 0, levels: [], unlocks: [], daily: [], ach: [] },
    mode = r.cfg.mode,
    ranked = (mode === 'race' || mode === 'elimination') && r.field > 1,
    failed = r.missionOk === false,
    m = r.cfg.missionId && mission(r.cfg.missionId);
  const big = m
    ? failed
      ? 'Not this time'
      : m.boss
        ? `You beat ${m.name}`
        : 'Done'
    : !r.finished && mode !== 'traffic' && mode !== 'free'
      ? "You're out"
      : ranked
        ? ord(r.place)
        : mode === 'traffic'
          ? num(r.score)
          : time(r.time);

  let next = null;
  if (m) {
    const n = MISSIONS[MISSIONS.indexOf(m) + 1];
    if (n && !failed) next = ['Next mission', () => app.startMission(n.id, n.vehicle || store.data.vehicle)];
  } else {
    const open = MAP_INFO.filter(x => store.unlocked('map', x.id)),
      n = open[(open.findIndex(x => x.id === r.cfg.map) + 1) % open.length];
    if (n.id !== r.cfg.map) next = [`${n.name} next`, () => app.startRace({ ...r.cfg, map: n.id })];
  }
  const btn = (key, text, fn, main) =>
    h(
      main ? 'button.go' : 'button.btn',
      {
        'data-k': key,
        'data-first': main,
        onclick: () => {
          app.sfx('ok');
          fn();
        },
      },
      text,
    );
  const facts = [
    r.time != null && r.finished && ['Time', time(r.time)],
    r.bestLap != null && ['Best lap', time(r.bestLap)],
    r.drift > 0 && ['Drift', num(r.drift)],
    (mode === 'traffic' || r.near > 0) && ['Close passes', num(r.near)],
    ['Hits', num(r.hits || 0)],
    r.cleanLaps > 0 && ['Clean laps', r.cleanLaps],
  ].filter(Boolean);
  const paid = (text, n) => h('li', null, h('span', null, text), n && h('b', null, '+' + num(n)));

  const el = h(
    'section.screen.results',
    null,
    strip(null, `${MODES[mode]}, ${mapInfo(r.cfg.map).name}`),
    h(
      'div.sheet',
      { 'data-scroll': 'results' },
      h(
        'div.how',
        null,
        h('h2', null, big),
        m && h('p', null, goalText(m.goal)),
        r.newBest && h('p.best', null, 'Your best yet on this road'),
        h(
          'dl',
          null,
          facts.map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, v))),
        ),
        r.standings?.length > 1 &&
          h(
            'ol',
            null,
            r.standings.map((s, i) =>
              h(
                'li',
                { class: s.you ? 'you' : '' },
                h('b', null, i + 1),
                roundel(s.number, s.paint),
                h('span', null, s.you ? 'You' : s.name),
                h('span', null, vehicle(s.vehicle).name),
                h('span', null, s.out ? 'out' : s.time != null ? time(s.time) : 'still driving'),
              ),
            ),
          ),
      ),
      h(
        'div.pay',
        null,
        h('p.sum', null, h('b', { 'data-count': a.coins }, '0'), ' coins'),
        h('p.sum', null, h('b', { 'data-count': a.xp }, '0'), ' XP'),
        h(
          'ul',
          null,
          a.mission && paid(a.mission.first ? a.mission.name : `${a.mission.name}, again`, a.mission.coins),
          a.chapterDone && paid(`${a.chapterDone.name} finished`),
          a.daily.map(d => paid(d.text, d.coins)),
          a.ach.map(x => paid(x.name, ACH_COINS)),
          a.levels.length > 0 && paid(h('b', null, `You're level ${a.levels.at(-1)} now`)),
          a.unlocks.map(u => paid(unlockText(u))),
        ),
        h(
          'div.pair',
          null,
          next && btn('next', next[0], () => ui.leave(next[1], 'hud'), true),
          btn('retry', 'Again', () => ui.leave(() => app.restart(), 'hud'), !next),
          btn('menu', 'Menu', () => ui.quit()),
        ),
      ),
    ),
  );
  const nodes = [...el.querySelectorAll('[data-count]')],
    t0 = performance.now(),
    dur = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 900;
  const tick = now => {
    const k = Math.min(1, (now - t0) / dur);
    for (const n of nodes) n.textContent = num(n.dataset.count * k * (2 - k));
    if (k < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  if (a.levels.length) app.sfx('unlock');
  return el;
};
