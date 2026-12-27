import { h, bar, coins, ICON, MODES } from './dom.js';
import { CHAPTERS, MISSIONS, goalText } from '../progress/missions.js';
import { mapInfo } from '../maps/meta.js';
import { vehicle } from '../vehicles/stats.js';

export default ui => {
  const { app, store } = ui, d = store.data, st = ui.pick;
  const next = store.nextMission() || MISSIONS[MISSIONS.length - 1];
  st.chapter ??= +next.id[0];
  const ch = CHAPTERS[st.chapter - 1];
  if (!st.mission || +st.mission[0] !== st.chapter) st.mission = (ch.missions.find(m => store.missionState(m.id) === 'open') || ch.missions[0]).id;
  ui.backdrop('none');
  const start = m => h('button.primary.go', { 'data-k': 'go:' + m.id, disabled: store.missionState(m.id) === 'locked', onclick: () => { app.sfx('ok'); app.startMission(m.id, m.vehicle || d.vehicle); } },
    store.missionState(m.id) === 'locked' ? 'Finish the one before' : store.missionState(m.id) === 'done' ? 'Drive again' : 'Start');
  const facts = m => {
    const v = vehicle(m.vehicle || d.vehicle), done = store.missionState(m.id) === 'done';
    return h('dl.facts', null, [
      ['Road', `${mapInfo(m.map).name}, ${MODES[m.mode].toLowerCase()}${m.mode === 'race' ? `, ${m.laps} ${m.laps > 1 ? 'laps' : 'lap'}` : ''}`],
      ['Car', m.vehicle && !store.owns(m.vehicle) ? `${v.name}, lent to you` : v.name],
      ['Pays', h('span.pair', null, coins(done ? Math.round(m.coins * 0.25) : m.coins), h('span', null, `${done ? Math.round(m.xp * 0.3) : m.xp} XP`))],
    ].map(([a, b]) => h('div', null, h('dt', null, a), h('dd', null, b))));
  };
  const state = m => store.missionState(m.id);
  const mark = m => state(m) === 'done' ? h('i.mark.done', { html: ICON.check, 'aria-label': 'Done' }) : state(m) === 'locked' ? h('i.mark', { html: ICON.lock, 'aria-label': 'Locked' }) : h('i.mark.open', { html: ICON.flag, 'aria-label': 'Open' });
  const boss = h('div.boss', null, h('strong', null, `Boss: ${ch.boss}`), h('span', null, ch.line));
  const tabs = h('div.tabs.scroller', { 'data-scroll': 'chapters' }, CHAPTERS.map(c => h('button', { 'data-k': 'ch:' + c.id, 'aria-pressed': String(c.id === st.chapter), onclick: () => { app.sfx('move'); st.chapter = c.id; st.mission = null; ui.render(); } },
    h('strong', null, c.name), h('span', null, `${c.missions.filter(m => d.missions[m.id]).length} of 6`))));
  const total = h('span.total', null, `${Object.keys(d.missions).length} of 30`);
  if (ui.mobile) return h('section.screen.solid.career', null, bar(ui, 'Career', total, coins(d.coins)), tabs,
    h('div.cards.scroller', { 'data-scroll': 'missions' }, ch.missions.map((m, i) => h('article.ticket', { class: (m.boss ? 'is-boss ' : '') + state(m) },
      h('header', null, h('b', null, i + 1), h('h3', null, m.name), mark(m)),
      h('p.goal', null, goalText(m.goal)), m.boss && h('p.line', null, ch.line), facts(m), start(m)))));
  const m = ch.missions.find(x => x.id === st.mission);
  return h('section.screen.solid.career', null, bar(ui, 'Career', total, coins(d.coins)), tabs,
    h('div.split', null,
      h('div.list', null, boss, ch.missions.map((x, i) => h('button.mission', { 'data-k': 'm:' + x.id, 'data-first': x.id === st.mission, 'aria-pressed': String(x.id === st.mission), class: (x.boss ? 'is-boss ' : '') + state(x), onclick: () => { app.sfx('move'); st.mission = x.id; ui.render(); } },
        h('b', null, i + 1), h('strong', null, x.name), h('span', null, goalText(x.goal)), mark(x)))),
      h('article.ticket', { class: (m.boss ? 'is-boss ' : '') + state(m) }, h('p.where', null, `Chapter ${ch.id}, ${ch.place.toLowerCase()}`), h('h3', null, m.name), h('p.goal', null, goalText(m.goal)), m.boss && h('p.line', null, ch.line), facts(m), start(m))));
};
