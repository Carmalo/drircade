// Daily challenges (3 a day, picked from the date) and achievements. Both read running totals in save.stats.
const DAILY = [
  { id: 'drift', stat: 'drift', text: n => `Bank ${n.toLocaleString('en')} drift points`, n: [6000, 10000, 15000] },
  { id: 'near', stat: 'near', text: n => `${n} near misses`, n: [15, 25, 40] },
  { id: 'races', stat: 'races', text: n => `Finish ${n} events`, n: [2, 3, 4] },
  { id: 'wins', stat: 'wins', text: n => n > 1 ? `Win ${n} races` : 'Win a race', n: [1, 2, 3] },
  { id: 'clean', stat: 'cleanLaps', text: n => `Drive ${n} clean laps`, n: [2, 3, 5] },
  { id: 'km', stat: 'km', text: n => `Drive ${n} km`, n: [8, 12, 20] },
  { id: 'nitro', stat: 'nitro', text: n => `Burn nitro for ${n} seconds`, n: [30, 50, 80] },
  { id: 'draft', stat: 'draft', text: n => `Slipstream for ${n} seconds`, n: [12, 20, 30] },
];
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
export function dailyFor(key = dayKey()) {
  let h = 2166136261; for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const rnd = () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) + 1013) >>> 0) / 4294967296;
  const pool = [...DAILY], out = [];
  for (let i = 0; i < 3; i++) { const d = pool.splice(Math.floor(rnd() * pool.length), 1)[0]; out.push({ id: d.id, stat: d.stat, target: d.n[i], text: d.text(d.n[i]), coins: [400, 650, 1000][i], xp: [120, 200, 300][i] }); }
  return out;
}
export const ACHIEVEMENTS = [
  { id: 'first', name: 'Keys in Hand', text: 'Finish your first event', stat: 'races', n: 1 },
  { id: 'win1', name: 'Top Step', text: 'Win a race', stat: 'wins', n: 1 },
  { id: 'win25', name: 'Regular', text: 'Win 25 races', stat: 'wins', n: 25 },
  { id: 'drift50', name: 'Loose Rear', text: 'Bank 50,000 drift points', stat: 'drift', n: 50000 },
  { id: 'drift500', name: 'Tyre Bill', text: 'Bank 500,000 drift points', stat: 'drift', n: 500000 },
  { id: 'near100', name: 'Paint Exchange', text: '100 near misses', stat: 'near', n: 100 },
  { id: 'near1000', name: 'Thin Air', text: '1,000 near misses', stat: 'near', n: 1000 },
  { id: 'clean20', name: 'White Gloves', text: '20 clean laps', stat: 'cleanLaps', n: 20 },
  { id: 'km100', name: 'Sunday Driver', text: 'Drive 100 km', stat: 'km', n: 100 },
  { id: 'km1000', name: 'Odometer', text: 'Drive 1,000 km', stat: 'km', n: 1000 },
  { id: 'nitro600', name: 'Blue Flame', text: 'Burn nitro for 10 minutes', stat: 'nitro', n: 600 },
  { id: 'draft300', name: 'Tow Rope', text: 'Slipstream for 5 minutes', stat: 'draft', n: 300 },
  { id: 'boss1', name: 'Off the Cliff Road', text: 'Beat Marisol Vane', stat: 'bosses', n: 1 },
  { id: 'boss5', name: 'Low Sun', text: 'Beat all five bosses', stat: 'bosses', n: 5 },
  { id: 'maxed', name: 'Nothing Left to Bolt On', text: 'Max out every part on one vehicle', stat: 'maxed', n: 1 },
  { id: 'photo', name: 'Golden Hour', text: 'Save a photo', stat: 'photos', n: 1 },
  { id: 'cuts', name: 'Local Knowledge', text: 'Take every map shortcut', stat: 'cuts', n: 6 },
  { id: 'ghost', name: 'Chasing Yourself', text: 'Beat your own ghost', stat: 'ghosts', n: 1 },
];
export const ACH_COINS = 500;
