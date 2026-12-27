import { h, strip, num, coins, MODES, roadPic, carPic, roundel } from './dom.js';
import { CHAPTERS, MISSIONS, goalText } from '../progress/missions.js';
import { mapInfo } from '../maps/meta.js';
import { vehicle } from '../vehicles/stats.js';

export default ui => {
  const { app, store } = ui,
    d = store.data,
    st = ui.pick,
    state = m => store.missionState(m.id);
  ui.backdrop('none');
  st.chapter ??= (store.nextMission() || MISSIONS.at(-1)).chapter;
  const ch = CHAPTERS[st.chapter - 1];
  if (!ch.missions.some(m => m.id === st.mission))
    st.mission = (ch.missions.find(m => state(m) === 'open') || ch.missions[0]).id;
  const m = ch.missions.find(x => x.id === st.mission),
    v = vehicle(m.vehicle || d.vehicle),
    done = state(m) === 'done',
    locked = state(m) === 'locked';

  const chapters = h(
    'div.chapters',
    { 'data-scroll': 'chapters', role: 'group', 'aria-label': 'Chapter' },
    CHAPTERS.map(c =>
      h(
        'button',
        {
          'data-k': 'ch:' + c.id,
          'aria-pressed': String(c === ch),
          onclick: () => {
            app.sfx('move');
            st.chapter = c.id;
            ui.render();
          },
        },
        h('b', null, c.name),
        h('span', null, `${c.missions.filter(x => d.missions[x.id]).length}/6`),
      ),
    ),
  );
  const list = h(
    'ol.missions',
    { 'data-scroll': 'missions' },
    ch.missions.map((x, i) =>
      h(
        'li',
        null,
        h(
          'button',
          {
            'data-k': 'm:' + x.id,
            'data-first': x === m,
            'aria-pressed': String(x === m),
            class: state(x),
            onclick: () => {
              app.sfx('move');
              st.mission = x.id;
              ui.render();
            },
          },
          h('i', null, i + 1),
          h('b', null, x.boss ? `Race ${x.name}` : x.name),
          h('span', null, goalText(x.goal)),
          h('em', null, { done: 'done', open: '', locked: 'locked' }[state(x)]),
        ),
      ),
    ),
  );
  const pay = done ? [Math.round(m.coins * 0.25), Math.round(m.xp * 0.3)] : [m.coins, m.xp];
  return h(
    'section.screen.page.career',
    null,
    strip(ui, 'Career', coins(d.coins)),
    chapters,
    h(
      'div.two',
      null,
      list,
      h(
        'article.detail',
        { 'data-scroll': 'detail' },
        h(
          'div.pic',
          null,
          roadPic(m.map),
          m.boss &&
            h(
              'div.versus',
              null,
              roundel(ch.look.number, ch.look.color),
              carPic(m.boss),
              h('span', null, ch.line),
            ),
        ),
        h('h2', null, goalText(m.goal)),
        h(
          'p',
          null,
          `${MODES[m.mode]} in ${mapInfo(m.map).name}${m.mode === 'race' ? `, ${m.laps} ${m.laps > 1 ? 'laps' : 'lap'}` : ''}. `,
          m.vehicle && !store.owns(m.vehicle) ? `We lend you the ${v.name}.` : `You drive the ${v.name}.`,
        ),
        h(
          'div.start',
          null,
          h(
            'button.go',
            {
              'data-k': 'go',
              disabled: locked,
              onclick: () => {
                app.sfx('ok');
                app.startMission(m.id, m.vehicle || d.vehicle);
              },
            },
            locked ? 'Locked' : done ? 'Drive it again' : 'Drive',
          ),
          h(
            'p',
            null,
            locked ? 'Do the one before it first' : [h('b', null, num(pay[0]), ' coins'), `${pay[1]} XP`],
          ),
        ),
      ),
    ),
  );
};
