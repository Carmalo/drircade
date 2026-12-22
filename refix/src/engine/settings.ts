export type Quality = 'low' | 'medium' | 'high';
export type Assist = 'guided' | 'standard' | 'manual';

export interface Settings {
  quality: Quality;
  scale: number;
  shadows: boolean;
  fov: number;
  sensitivity: number;
  invertY: boolean;
  headBob: boolean;
  assist: Assist;
  hints: boolean;
  hands: boolean;
  master: number; effects: number; ambience: number; ui: number;
}

export const DEFAULTS: Settings = {
  quality: 'medium', scale: 1, shadows: true, fov: 68, sensitivity: 1, invertY: false, headBob: true,
  assist: 'standard', hints: true, hands: true, master: 0.8, effects: 0.9, ambience: 0.5, ui: 0.6,
};

const KEY = 'refix:settings';

/** Phones start on Low and with a steady hand. */
export const PHONE: Partial<Settings> = { quality: 'low', assist: 'guided', headBob: false };
export const isPhone = () => typeof matchMedia !== 'undefined' && (matchMedia('(pointer: coarse)').matches || /iPhone|iPod|Android.+Mobile/.test(navigator.userAgent));
export const defaults = (): Settings => ({ ...DEFAULTS, ...(isPhone() ? PHONE : {}) });

export function loadSettings(): Settings {
  try { return { ...defaults(), ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return defaults(); }
}
export function storeSettings(s: Settings) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage blocked, keep them for this visit */ }
}
