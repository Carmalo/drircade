// 30 career missions, 5 chapters of 6. The last of each chapter is a boss race.
// goal types: win · place (finish in the top `value`) · time (finish under `value` s) · drift (drift points) · clean (win or finish with at most `value` hits, `place` optional)
//             near (near misses) · score (Traffic Run points) · survive (Elimination, be in the last `value`)
// vehicle: fixed vehicle, lent to you if you don't own it. diff 0 easy, 1 medium, 2 hard.
const M = (id, name, map, mode, goal, o = {}) => ({ id, name, map, mode, goal, laps: 2, diff: 0, coins: 700, xp: 350, ...o });
export const CHAPTERS = [
  { id: 1, name: 'Salt Road', place: 'Coastal road', boss: 'Marisol Vane', line: 'She has driven this cliff every evening for eleven years.', missions: [
    M('1-1', 'First Light', 'coast', 'race', { type: 'place', value: 5 }, { laps: 1 }),
    M('1-2', 'Hold the Slide', 'coast', 'solo', { type: 'drift', value: 2500 }, { laps: 2 }),
    M('1-3', 'Beat the Tide', 'coast', 'solo', { type: 'time', value: 0 }, { laps: 1 }),
    M('1-4', 'Rush Hour', 'coast', 'traffic', { type: 'near', value: 8 }),
    M('1-5', 'Borrowed Rally', 'coast', 'race', { type: 'place', value: 3 }, { vehicle: 'rally' }),
    M('1-6', 'Marisol Vane', 'coast', 'race', { type: 'win' }, { boss: 'rally', diff: 0, laps: 2, coins: 1800, xp: 700 }) ] },
  { id: 2, name: 'Heat Haze', place: 'Desert highway', boss: 'Dutch Orrin', line: 'Never lifts. Never has.', missions: [
    M('2-1', 'Long Shadows', 'desert', 'race', { type: 'place', value: 3 }, { coins: 850 }),
    M('2-2', 'Not a Scratch', 'desert', 'solo', { type: 'clean', value: 0 }, { coins: 850 }),
    M('2-3', 'Brannock Sunday', 'desert', 'solo', { type: 'drift', value: 4500 }, { vehicle: 'muscle', coins: 900 }),
    M('2-4', 'Last One Standing', 'desert', 'elimination', { type: 'survive', value: 3 }, { coins: 950 }),
    M('2-5', 'Wrong Side', 'desert', 'traffic', { type: 'score', value: 5000 }, { coins: 950 }),
    M('2-6', 'Dutch Orrin', 'desert', 'race', { type: 'win' }, { boss: 'muscle', diff: 1, laps: 2, coins: 2400, xp: 800 }) ] },
  { id: 3, name: 'Wet Bark', place: 'Forest rally', boss: 'Ines Halloran', line: 'Reads mud like other people read maps.', missions: [
    M('3-1', 'Mud Season', 'forest', 'race', { type: 'place', value: 3 }, { diff: 1, coins: 1100 }),
    M('3-2', 'Timber Stage', 'forest', 'solo', { type: 'time', value: 0 }, { coins: 1100 }),
    M('3-3', 'Farm Truck', 'forest', 'race', { type: 'place', value: 3 }, { vehicle: 'pickup', diff: 1, coins: 1200 }),
    M('3-4', 'Sideways Home', 'forest', 'solo', { type: 'drift', value: 7000 }, { coins: 1200 }),
    M('3-5', 'Tidy Work', 'forest', 'race', { type: 'clean', value: 6, place: 5 }, { diff: 0, coins: 1300 }),
    M('3-6', 'Ines Halloran', 'forest', 'race', { type: 'win' }, { boss: 'rally', diff: 1, coins: 3000, xp: 900 }) ] },
  { id: 4, name: 'Shift Change', place: 'City and docks', boss: 'The Dispatcher', line: 'Nobody has seen inside the van.', missions: [
    M('4-1', 'Neon on Wet', 'city', 'race', { type: 'win' }, { diff: 1, coins: 1500 }),
    M('4-2', 'Lane Splitter', 'city', 'traffic', { type: 'near', value: 18 }, { vehicle: 'bike', coins: 1500 }),
    M('4-3', 'Container Maze', 'docks', 'solo', { type: 'time', value: 0 }, { coins: 1500 }),
    M('4-4', 'Night Cull', 'city', 'elimination', { type: 'survive', value: 2 }, { diff: 1, coins: 1600 }),
    M('4-5', 'Special Delivery', 'docks', 'race', { type: 'place', value: 3 }, { vehicle: 'van', diff: 1, coins: 1700 }),
    M('4-6', 'The Dispatcher', 'docks', 'race', { type: 'win' }, { boss: 'van', diff: 1, coins: 3800, xp: 1000 }) ] },
  { id: 5, name: 'Last Light', place: 'Snowy mountain', boss: 'Kasimir Low', line: 'The sun is named after him, or so he says.', missions: [
    M('5-1', 'First Frost', 'snow', 'race', { type: 'win' }, { diff: 1, coins: 1900 }),
    M('5-2', 'Eighteen Wheels Down', 'snow', 'solo', { type: 'time', value: 0 }, { vehicle: 'semi', coins: 2000 }),
    M('5-3', 'Snow Angel', 'snow', 'solo', { type: 'drift', value: 8000 }, { coins: 2000 }),
    M('5-4', 'White Knuckle', 'snow', 'elimination', { type: 'survive', value: 1 }, { diff: 1, coins: 2200 }),
    M('5-5', 'Vesper Hour', 'coast', 'race', { type: 'win' }, { vehicle: 'super', diff: 2, laps: 3, coins: 2400 }),
    M('5-6', 'Kasimir Low', 'snow', 'race', { type: 'win' }, { boss: 'super', diff: 2, laps: 3, coins: 6000, xp: 1500 }) ] },
];
export const MISSIONS = CHAPTERS.flatMap(c => c.missions.map((m, i) => ({ ...m, chapter: c.id, n: i + 1 })));
export const mission = id => MISSIONS.find(m => m.id === id);
// Time targets live here so they are easy to tune: measured with the test driver in test/, plus slack.
export const TIME_TARGETS = { '1-3': 82, '3-2': 148, '4-3': 134, '5-2': 205 };
for (const m of MISSIONS) if (m.goal.type === 'time') m.goal.value = TIME_TARGETS[m.id];
export function goalText(g) {
  const t = s => Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0');
  switch (g.type) {
    case 'win': return 'Finish first';
    case 'place': return `Finish in the top ${g.value}`;
    case 'time': return `Finish under ${t(g.value)}`;
    case 'drift': return `Score ${g.value.toLocaleString('en')} drift points`;
    case 'clean': return (g.value ? `No more than ${g.value} hits` : 'No crashes') + (g.place ? `, top ${g.place}` : ', reach the line');
    case 'near': return `${g.value} near misses`;
    case 'score': return `Score ${g.value.toLocaleString('en')} in traffic`;
    case 'survive': return g.value === 1 ? 'Be the last one running' : `Survive to the final ${g.value}`;
  }
}
// r = race result summary from game/session.js
export function goalMet(g, r) {
  switch (g.type) {
    case 'win': return r.finished && r.place === 1;
    case 'place': return r.finished && r.place <= g.value;
    case 'time': return r.finished && r.time <= g.value;
    case 'drift': return r.drift >= g.value;
    case 'clean': return r.finished && r.hits <= g.value && (!g.place || r.place <= g.place);
    case 'near': return r.near >= g.value;
    case 'score': return r.score >= g.value;
    case 'survive': return r.place <= g.value;
  }
}
