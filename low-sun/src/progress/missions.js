// 30 career missions, 5 chapters of 6. The last of each chapter is a boss race.
// goal types: win · place (finish in the top `value`) · time (finish under `value` s) · drift (drift points) · clean (win or finish with at most `value` hits, `place` optional)
//             near (close passes) · score (Traffic Run points) · survive (Elimination, be in the last `value`)
// vehicle: fixed vehicle, lent to you if you don't own it. diff 0 easy, 1 medium, 2 hard.
const M = (id, name, map, mode, goal, o = {}) => ({
  id,
  name,
  map,
  mode,
  goal,
  laps: 2,
  diff: 0,
  coins: 700,
  xp: 350,
  ...o,
});
export const CHAPTERS = [
  {
    id: 1,
    name: 'Cabo Torto',
    boss: 'Dona Rosa',
    line: 'Drives this road to the fish market every morning.',
    look: { color: '#d9708c', stripe: 'side', stripeColor: '#f3f3ec', number: 22 },
    missions: [
      M('1-1', 'First race', 'coast', 'race', { type: 'place', value: 5 }, { laps: 1 }),
      M('1-2', 'Go sideways', 'coast', 'solo', { type: 'drift', value: 2500 }, { laps: 2 }),
      M('1-3', 'Against the clock', 'coast', 'solo', { type: 'time', value: 0 }, { laps: 1 }),
      M('1-4', 'Sunday traffic', 'coast', 'traffic', { type: 'near', value: 8 }),
      M('1-5', 'Borrowed rally car', 'coast', 'race', { type: 'place', value: 3 }, { vehicle: 'rally' }),
      M(
        '1-6',
        'Dona Rosa',
        'coast',
        'race',
        { type: 'win' },
        { boss: 'rally', diff: 0, laps: 2, coins: 1800, xp: 700 },
      ),
    ],
  },
  {
    id: 2,
    name: 'Red Flats',
    boss: 'Quim Gás',
    line: "Doesn't brake much.",
    look: { color: '#d9701f', stripe: 'twin', stripeColor: '#20242b', number: 44 },
    missions: [
      M('2-1', 'Sand on the road', 'desert', 'race', { type: 'place', value: 3 }, { coins: 850 }),
      M('2-2', "Don't touch anything", 'desert', 'solo', { type: 'clean', value: 0 }, { coins: 850 }),
      M(
        '2-3',
        'Big car, sideways',
        'desert',
        'solo',
        { type: 'drift', value: 4500 },
        { vehicle: 'muscle', coins: 900 },
      ),
      M('2-4', 'Last one is out', 'desert', 'elimination', { type: 'survive', value: 3 }, { coins: 950 }),
      M('2-5', 'Overtaking', 'desert', 'traffic', { type: 'score', value: 5000 }, { coins: 950 }),
      M(
        '2-6',
        'Quim Gás',
        'desert',
        'race',
        { type: 'win' },
        { boss: 'muscle', diff: 1, laps: 2, coins: 2400, xp: 800 },
      ),
    ],
  },
  {
    id: 3,
    name: 'Serra do Lobo',
    boss: 'O Lobo',
    line: 'Knows every tree on this stage.',
    look: { color: '#6d7376', finish: 'matte', stripe: 'offset', stripeColor: '#f3f3ec', number: 13 },
    missions: [
      M('3-1', 'Mud', 'forest', 'race', { type: 'place', value: 3 }, { diff: 1, coins: 1100 }),
      M('3-2', 'Stage time', 'forest', 'solo', { type: 'time', value: 0 }, { coins: 1100 }),
      M(
        '3-3',
        'Take the pickup',
        'forest',
        'race',
        { type: 'place', value: 3 },
        { vehicle: 'pickup', diff: 1, coins: 1200 },
      ),
      M('3-4', 'Sideways in the woods', 'forest', 'solo', { type: 'drift', value: 7000 }, { coins: 1200 }),
      M(
        '3-5',
        'Bring it back clean',
        'forest',
        'race',
        { type: 'clean', value: 6, place: 5 },
        { diff: 0, coins: 1300 },
      ),
      M('3-6', 'O Lobo', 'forest', 'race', { type: 'win' }, { boss: 'rally', diff: 1, coins: 3000, xp: 900 }),
    ],
  },
  {
    id: 4,
    name: 'Baixa and Doca 11',
    boss: 'O Carteiro',
    line: 'Postman. The van is his own.',
    look: { color: '#b52a22', stripe: 'side', stripeColor: '#f3f3ec', number: 28 },
    missions: [
      M('4-1', 'Night race', 'city', 'race', { type: 'win' }, { diff: 1, coins: 1500 }),
      M(
        '4-2',
        'Between the cars',
        'city',
        'traffic',
        { type: 'near', value: 18 },
        { vehicle: 'bike', coins: 1500 },
      ),
      M('4-3', 'Lap of the port', 'docks', 'solo', { type: 'time', value: 0 }, { coins: 1500 }),
      M(
        '4-4',
        'Last one is out, again',
        'city',
        'elimination',
        { type: 'survive', value: 2 },
        { diff: 1, coins: 1600 },
      ),
      M(
        '4-5',
        'Parcel run',
        'docks',
        'race',
        { type: 'place', value: 3 },
        { vehicle: 'van', diff: 1, coins: 1700 },
      ),
      M(
        '4-6',
        'O Carteiro',
        'docks',
        'race',
        { type: 'win' },
        { boss: 'van', diff: 1, coins: 3800, xp: 1000 },
      ),
    ],
  },
  {
    id: 5,
    name: 'Alto da Neve',
    boss: 'Tio Zé',
    line: 'Says he won this in 1994. There is no photo.',
    look: { color: '#f0efe8', stripe: 'twin', stripeColor: '#2f6b3f', number: 94 },
    missions: [
      M('5-1', 'Cold tyres', 'snow', 'race', { type: 'win' }, { diff: 1, coins: 1900 }),
      M('5-2', 'Truck on ice', 'snow', 'solo', { type: 'time', value: 0 }, { vehicle: 'semi', coins: 2000 }),
      M('5-3', 'Snow drift', 'snow', 'solo', { type: 'drift', value: 8000 }, { coins: 2000 }),
      M(
        '5-4',
        'Only one left',
        'snow',
        'elimination',
        { type: 'survive', value: 1 },
        { diff: 1, coins: 2200 },
      ),
      M(
        '5-5',
        'Back to the coast',
        'coast',
        'race',
        { type: 'win' },
        { vehicle: 'super', diff: 2, laps: 3, coins: 2400 },
      ),
      M(
        '5-6',
        'Tio Zé',
        'snow',
        'race',
        { type: 'win' },
        { boss: 'super', diff: 2, laps: 3, coins: 6000, xp: 1500 },
      ),
    ],
  },
];
export const MISSIONS = CHAPTERS.flatMap(c => c.missions.map((m, i) => ({ ...m, chapter: c.id, n: i + 1 })));
export const bossLook = chapter => CHAPTERS[chapter - 1].look;
export const mission = id => MISSIONS.find(m => m.id === id);
// Time targets live here so they are easy to tune: measured with the test driver in test/, plus slack.
export const TIME_TARGETS = { '1-3': 82, '3-2': 148, '4-3': 134, '5-2': 205 };
for (const m of MISSIONS) if (m.goal.type === 'time') m.goal.value = TIME_TARGETS[m.id];
export function goalText(g) {
  const t = s => Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0');
  switch (g.type) {
    case 'win':
      return 'Finish first';
    case 'place':
      return `Finish in the top ${g.value}`;
    case 'time':
      return `Finish under ${t(g.value)}`;
    case 'drift':
      return `Score ${g.value.toLocaleString('en')} drift points`;
    case 'clean':
      return (
        (g.value ? `${g.value} hits at most` : 'Finish without hitting anything') +
        (g.place ? `, top ${g.place}` : '')
      );
    case 'near':
      return `${g.value} close passes`;
    case 'score':
      return `Score ${g.value.toLocaleString('en')}`;
    case 'survive':
      return g.value === 1 ? 'Be the last car left' : `Still be in when ${g.value} are left`;
  }
}
// r = race result summary from game/session.js
export function goalMet(g, r) {
  switch (g.type) {
    case 'win':
      return r.finished && r.place === 1;
    case 'place':
      return r.finished && r.place <= g.value;
    case 'time':
      return r.finished && r.time <= g.value;
    case 'drift':
      return r.drift >= g.value;
    case 'clean':
      return r.finished && r.hits <= g.value && (!g.place || r.place <= g.place);
    case 'near':
      return r.near >= g.value;
    case 'score':
      return r.score >= g.value;
    case 'survive':
      return r.place <= g.value;
  }
}
