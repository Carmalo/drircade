// Save game. One JSON document in localStorage ("lowsun_save"), plus one key per ghost.
// drircade's cloud save copies every localStorage key, so this follows a drircade sync code too.
import { VEHICLES, vehicle } from '../vehicles/stats.js';
import { cost, MAX, PARTS } from './upgrades.js';
import { UNLOCKS, TOP_LEVEL, xpFor } from './unlocks.js';
import { MISSIONS, mission, CHAPTERS } from './missions.js';
import { ACHIEVEMENTS, ACH_COINS, dailyFor, dayKey } from './goals.js';

const KEY = 'lowsun_save',
  GHOST = 'lowsun_ghost_';
const ls = {
  get: k => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k, v) => {
    try {
      localStorage.setItem(k, v);
      return true;
    } catch {
      return false;
    }
  },
  del: k => {
    try {
      localStorage.removeItem(k);
    } catch {}
  },
};
export const DEFAULT_KEYS = {
  gas: ['KeyW', 'ArrowUp'],
  brake: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  drift: ['Space'],
  nitro: ['ShiftLeft', 'ShiftRight'],
  camera: ['KeyC'],
  reset: ['KeyR'],
  pause: ['Escape'],
};
export const DEFAULT_PAD = { gas: 7, brake: 6, drift: 0, nitro: 2, camera: 3, reset: 8, pause: 9 }; // steering is always the left stick + d-pad
export const defaultSettings = () => ({
  mode: null, // 'computer' | 'mobile', null until chosen
  gfx: {
    computer: { auto: true, level: 'high', effects: {} },
    mobile: { auto: true, level: 'medium', effects: {} },
  }, // effects: { ao: false } overrides the level
  motionBlur: 0.6,
  shake: 0.7,
  battery: false,
  units: 'km/h',
  vol: { master: 0.8, engine: 0.7, sfx: 0.8, music: 0.5 },
  touch: {
    steer: 'buttons',
    autoGas: true,
    assist: true,
    size: 1,
    opacity: 0.55,
    pos: {},
    tiltZero: 0,
    tiltSens: 1,
    haptics: true,
  },
  keys: structuredClone(DEFAULT_KEYS),
  pad: { ...DEFAULT_PAD },
});
export const defaultLook = () => ({
  color: '#c8402a',
  finish: 'gloss',
  stripe: 'none',
  stripeColor: '#f3f3ec',
  rim: 'five',
  rimColor: '#b9bcbc',
  neon: false,
  neonColor: '#38d0c4',
  number: 7,
});
const COLORS = {
  hatch: '#e0a526',
  rally: '#2c5f9e',
  muscle: '#8f1f1b',
  pickup: '#4e6b4a',
  bike: '#d8431f',
  van: '#e8e1cf',
  super: '#d96a14',
  roadster: '#a81f1c',
  tuner: '#4a3f8f',
  brake: '#1f4a35',
  coupe: '#e0641c',
  gt: '#5a1620',
  concept: '#b3141a',
  semi: '#1f4e5f',
};
const fresh = () => ({
  v: 1,
  coins: 500,
  xp: 0,
  level: 1,
  vehicle: 'hatch',
  owned: ['hatch'],
  garage: {},
  missions: {},
  best: { computer: {}, mobile: {} },
  stats: {},
  ach: {},
  daily: null,
  settings: defaultSettings(),
});
const deep = (base, over) => {
  if (!over || typeof over !== 'object' || Array.isArray(base) !== Array.isArray(over))
    return over === undefined ? base : over;
  if (Array.isArray(base)) return over;
  const o = { ...base };
  for (const k in over)
    o[k] =
      base[k] && typeof base[k] === 'object' && over[k] && typeof over[k] === 'object'
        ? deep(base[k], over[k])
        : over[k];
  return o;
};
const sum = s => {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) >>> 0;
  return h.toString(36);
};

// Typing this as a save code gives every vehicle and coins that never run out
const CHEAT = 'DRISAVE';
export const ENDLESS = 1e9;

export class Store {
  constructor() {
    this.data = this.read();
    this.subs = new Set();
  }
  read() {
    try {
      const d = JSON.parse(ls.get(KEY));
      if (d && d.v === 1) return deep(fresh(), d);
    } catch {}
    return fresh();
  }
  save() {
    if (this.data.endless) this.data.coins = ENDLESS;
    const ok = ls.set(KEY, JSON.stringify(this.data));
    for (const f of this.subs) f(this.data);
    return ok;
  }
  onChange(f) {
    this.subs.add(f);
    return () => this.subs.delete(f);
  }
  get settings() {
    return this.data.settings;
  }
  // set('touch.size', 1.2)
  set(path, value) {
    const ks = path.split('.');
    let o = this.data.settings;
    while (ks.length > 1) o = o[ks.shift()] ??= {};
    o[ks[0]] = value;
    this.save();
  }

  // ---- vehicles
  owns(id) {
    return !!this.data.endless || this.data.owned.includes(id);
  }
  buyVehicle(id) {
    const v = vehicle(id);
    if (this.owns(id) || this.data.coins < v.price) return false;
    this.data.coins -= v.price;
    this.data.owned.push(id);
    this.save();
    return true;
  }
  selectVehicle(id) {
    if (this.owns(id)) {
      this.data.vehicle = id;
      this.save();
    }
  }
  bay(id) {
    const b = (this.data.garage[id] ??= {
      ups: {},
      look: { ...defaultLook(), color: COLORS[id] || '#c8402a' },
    });
    b.look = { ...defaultLook(), ...b.look };
    return b;
  }
  look(id) {
    return this.bay(id).look;
  }
  setLook(id, patch) {
    Object.assign(this.bay(id).look, patch);
    this.save();
  }
  upgrades(id) {
    return this.bay(id).ups;
  }
  upgradeCost(id, part) {
    const n = this.upgrades(id)[part] || 0;
    return n >= MAX ? null : cost(vehicle(id), n);
  }
  buyUpgrade(id, part) {
    const c = this.upgradeCost(id, part);
    if (c == null || this.data.coins < c || !this.owns(id)) return false;
    this.data.coins -= c;
    const u = this.upgrades(id);
    u[part] = (u[part] || 0) + 1;
    if (PARTS.every(p => u[p.id] >= MAX)) this.data.stats.maxed = 1;
    this.save();
    return true;
  }
  // ---- unlocks. type: map | stripe | rim | finish | neon | vehicle
  unlocked(type, id) {
    if (type === 'vehicle') return this.owns(id);
    const u = UNLOCKS.find(u => u.type === type && u.id === id);
    return !u || this.data.level >= u.level;
  }
  unlockLevel(type, id) {
    return UNLOCKS.find(u => u.type === type && u.id === id)?.level || 1;
  }
  nextUnlocks() {
    const u = UNLOCKS.find(u => u.level > this.data.level);
    return u ? UNLOCKS.filter(x => x.level === u.level) : [];
  }
  // What it costs to go from the level before to `level`. Vehicles you don't have yet add half their price,
  // so buying levels is never a cheap way round the garage.
  levelPrice(level) {
    if (level > TOP_LEVEL) return null;
    const cars = UNLOCKS.filter(u => u.level === level && u.type === 'vehicle' && !this.owns(u.id));
    return Math.round((1000 + level * 200 + cars.reduce((t, u) => t + vehicle(u.id).price / 2, 0)) / 50) * 50;
  }
  // Buys the next level. Returns what came with it, or null. XP already earned stays.
  buyLevel() {
    const c = this.levelPrice(this.data.level + 1);
    if (c == null || this.data.coins < c) return null;
    this.data.coins -= c;
    const got = this.levelUp();
    this.save();
    return got;
  }
  levelUp() {
    const got = [];
    this.data.level++;
    for (const u of UNLOCKS)
      if (u.level === this.data.level) {
        if (u.type === 'vehicle') {
          if (this.owns(u.id)) continue;
          this.data.owned.push(u.id);
        }
        got.push(u);
      }
    return got;
  }
  levelInfo() {
    return { level: this.data.level, xp: this.data.xp, need: xpFor(this.data.level) };
  }
  // ---- career
  missionState(id) {
    const m = mission(id),
      i = MISSIONS.findIndex(x => x.id === id);
    return this.data.missions[id]
      ? 'done'
      : i === 0 || this.data.missions[MISSIONS[i - 1].id]
        ? 'open'
        : 'locked';
  }
  nextMission() {
    return MISSIONS.find(m => !this.data.missions[m.id]) || null;
  }
  // ---- best times, kept apart for each mode
  best(map, kind = 'lap') {
    return this.data.best[this.settings.mode || 'computer'][`${map}_${kind}`] ?? null;
  }
  setBest(map, kind, v, higher = false) {
    const b = this.data.best[this.settings.mode || 'computer'],
      k = `${map}_${kind}`;
    if (b[k] == null || (higher ? v > b[k] : v < b[k])) {
      b[k] = v;
      return true;
    }
    return false;
  }
  ghost(map) {
    try {
      return JSON.parse(ls.get(GHOST + (this.settings.mode || 'computer') + '_' + map));
    } catch {
      return null;
    }
  }
  setGhost(map, g) {
    ls.set(GHOST + (this.settings.mode || 'computer') + '_' + map, JSON.stringify(g));
  }
  // ---- daily
  daily() {
    const key = dayKey();
    if (this.data.daily?.key !== key) {
      this.data.daily = { key, start: { ...this.data.stats }, paid: [] };
      this.save();
    }
    return dailyFor(key).map(d => {
      const have = Math.max(0, (this.data.stats[d.stat] || 0) - (this.data.daily.start[d.stat] || 0));
      return { ...d, have: Math.min(d.target, have), done: this.data.daily.paid.includes(d.id) };
    });
  }
  achievements() {
    return ACHIEVEMENTS.map(a => ({
      ...a,
      have: Math.min(a.n, this.data.stats[a.stat] || 0),
      done: !!this.data.ach[a.id],
    }));
  }
  bump(stat, n = 1) {
    this.data.stats[stat] = (this.data.stats[stat] || 0) + n;
  }
  // Adds coins/XP/stats, pays dailies + achievements, returns everything the results screen should announce.
  award({ coins = 0, xp = 0, stats = {}, missionId = null }) {
    this.daily();
    const out = { coins, xp, levels: [], unlocks: [], daily: [], ach: [], mission: null, chapterDone: null };
    for (const k in stats) this.bump(k, stats[k]);
    if (missionId) {
      const m = mission(missionId),
        first = !this.data.missions[missionId];
      const c = first ? m.coins : Math.round(m.coins * 0.25),
        x = first ? m.xp : Math.round(m.xp * 0.3);
      this.data.missions[missionId] = 1;
      out.mission = { id: missionId, name: m.name, coins: c, xp: x, first };
      out.coins += c;
      out.xp += x;
      if (first && m.boss) {
        this.bump('bosses');
        out.chapterDone = CHAPTERS.find(c => c.id === m.chapter);
      }
    }
    for (const d of this.daily())
      if (!d.done && d.have >= d.target) {
        this.data.daily.paid.push(d.id);
        out.daily.push(d);
        out.coins += d.coins;
        out.xp += d.xp;
      }
    for (const a of ACHIEVEMENTS)
      if (!this.data.ach[a.id] && (this.data.stats[a.stat] || 0) >= a.n) {
        this.data.ach[a.id] = Date.now();
        out.ach.push(a);
        out.coins += ACH_COINS;
      }
    this.data.coins += out.coins;
    this.data.xp += out.xp;
    while (this.data.xp >= xpFor(this.data.level)) {
      this.data.xp -= xpFor(this.data.level);
      out.unlocks.push(...this.levelUp());
      out.levels.push(this.data.level);
    }
    this.save();
    return out;
  }
  // ---- moving saves between devices
  exportCode() {
    const { settings, ...d } = this.data;
    const s = JSON.stringify(d);
    return 'LS1.' + btoa(unescape(encodeURIComponent(s))).replace(/=+$/, '') + '.' + sum(s);
  }
  importCode(code) {
    if (String(code).trim().toUpperCase() === CHEAT) {
      this.data.endless = true;
      this.save();
      return null;
    }
    const m = String(code)
      .replace(/\s+/g, '')
      .match(/^LS1\.([A-Za-z0-9+/]+)\.([a-z0-9]+)$/);
    if (!m) return 'That is not a Low Sun save code.';
    try {
      const s = decodeURIComponent(escape(atob(m[1])));
      if (sum(s) !== m[2]) return 'The code is incomplete. Copy all of it and try again.';
      const d = JSON.parse(s);
      if (d.v !== 1) return 'This code comes from a newer version.';
      this.data = { ...deep(fresh(), d), settings: this.data.settings };
      this.save();
      return null;
    } catch {
      return 'The code is damaged. Copy it again.';
    }
  }
  reset() {
    const s = this.data.settings;
    for (const mode of ['computer', 'mobile'])
      for (const m of ['coast', 'city', 'desert', 'snow', 'forest', 'docks']) ls.del(`${GHOST}${mode}_${m}`);
    this.data = { ...fresh(), settings: s };
    this.save();
  }
}
export { VEHICLES };
