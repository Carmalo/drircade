// What each level gives you. A level takes 2 or 3 races.
import { VEHICLES } from '../vehicles/stats.js';
export const FINISHES = [
  { id: 'gloss', name: 'Gloss' },
  { id: 'matte', name: 'Matte' },
  { id: 'metallic', name: 'Metallic' },
];
export const STRIPES = [
  { id: 'none', name: 'None' },
  { id: 'twin', name: 'Twin' },
  { id: 'offset', name: 'Offset' },
  { id: 'side', name: 'Side' },
  { id: 'hoop', name: 'Bonnet band' },
];
export const RIMS = [
  { id: 'five', name: 'Five spoke' },
  { id: 'mesh', name: 'Mesh' },
  { id: 'dish', name: 'Deep dish' },
  { id: 'turbine', name: 'Turbine' },
  { id: 'steel', name: 'Steelie' },
];
export const UNLOCKS = [
  { level: 2, type: 'map', id: 'desert' },
  { level: 2, type: 'stripe', id: 'twin' },
  { level: 4, type: 'map', id: 'forest' },
  { level: 4, type: 'finish', id: 'matte' },
  { level: 6, type: 'map', id: 'city' },
  { level: 6, type: 'rim', id: 'mesh' },
  { level: 8, type: 'finish', id: 'metallic' },
  { level: 8, type: 'neon', id: 'neon' },
  { level: 10, type: 'map', id: 'docks' },
  { level: 11, type: 'rim', id: 'dish' },
  { level: 13, type: 'map', id: 'snow' },
  { level: 14, type: 'stripe', id: 'offset' },
  { level: 16, type: 'rim', id: 'turbine' },
  { level: 17, type: 'stripe', id: 'side' },
  { level: 19, type: 'rim', id: 'steel' },
  { level: 20, type: 'stripe', id: 'hoop' },
  ...VEHICLES.filter(v => v.level > 1).map(v => ({ level: v.level, type: 'vehicle', id: v.id })),
].sort((a, b) => a.level - b.level);
export const TOP_LEVEL = UNLOCKS.at(-1).level; // nothing new comes after this one
export const xpFor = level => 700 + (level - 1) * 45; // XP needed to leave `level`
