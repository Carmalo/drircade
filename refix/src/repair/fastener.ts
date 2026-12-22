import type { Slot } from './layout.ts';

export interface Screw {
  id: number;
  len: number;
  /** 0 = clean head, 1 = stripped. */
  wear: number;
  /** Clamping torque once seated. About 0.5 to 1 is snug. */
  torque: number;
  /** 0 = fully seated, 1 = free of the thread. */
  depth: number;
  at: { k: 'slot'; id: string } | { k: 'mat'; x: number; z: number } | { k: 'bit' } | { k: 'gone' };
}

export type TurnEvent = 'turn' | 'idle' | 'slip' | 'stripped' | 'out' | 'snug' | 'board';

export const TURNS = 3.2;
export const SNUG = 0.5;
const BREAK = 1.35;

/** How far a too-long screw stands proud of its hole. */
export const floorDepth = (sc: Screw, slot: Slot) =>
  slot.part === 'plate' ? 0 : Math.max(0, 1 - slot.len / sc.len);

export const isProud = (sc: Screw) => sc.depth > 0.12;

export interface TurnInput {
  /** Signed turns this tick, positive tightens. */
  turns: number;
  dt: number;
  /** Downforce 0..1. */
  pressure: number;
  /** How far off centre the bit sits, 0..1. */
  offset: number;
  /** Torque-limiting clutch from the assist setting. */
  clutch: boolean;
  /** Extra pressure needed: shaky hands raise it, a better driver lowers it. */
  extra?: number;
}

export function neededPressure(sc: Screw, tightening: boolean, offset: number) {
  const stuck = !tightening && sc.torque > 0.05;
  return (stuck ? 0.6 : 0.2) + 0.35 * offset;
}

export function turnScrew(sc: Screw, slot: Slot, i: TurnInput): TurnEvent {
  if (!i.turns) return 'idle';
  if (sc.wear >= 1) return 'slip';
  const tight = i.turns > 0;
  const speed = Math.abs(i.turns) / Math.max(i.dt, 1e-3);
  if (i.pressure < Math.min(0.97, neededPressure(sc, tight, i.offset) + (i.extra ?? 0)) || speed > 7) {
    sc.wear = Math.min(1, sc.wear + (sc.torque > 0.05 ? 0.3 : 0.1));
    return sc.wear >= 1 ? 'stripped' : 'slip';
  }
  let n = Math.abs(i.turns);
  if (!tight) {
    if (sc.torque > 0) {
      const used = Math.min(n, sc.torque / 2.5);
      sc.torque = Math.max(0, sc.torque - used * 2.5);
      if (sc.torque < 1e-6) sc.torque = 0;
      n -= used;
    }
    sc.depth = Math.min(1, sc.depth + n / TURNS);
    return sc.depth >= 1 ? 'out' : 'turn';
  }
  const floor = floorDepth(sc, slot);
  const before = sc.depth;
  const travel = Math.min(n, (sc.depth - floor) * TURNS);
  sc.depth = Math.max(floor, sc.depth - travel / TURNS);
  n -= travel;
  // A long screw in a connector plate hole bottoms out in the main board.
  if (slot.part === 'plate' && sc.len > slot.len + 0.3) {
    const hit = 1 - slot.len / sc.len;
    if (before > hit && sc.depth <= hit) return 'board';
  }
  if (n > 1e-9) {
    const was = sc.torque;
    sc.torque += n * 1.6;
    if (i.clutch) sc.torque = Math.min(sc.torque, 0.85);
    if (sc.torque > BREAK) { sc.wear = 1; return 'stripped'; }
    if (was < SNUG && sc.torque >= SNUG) return 'snug';
  }
  return 'turn';
}
