// ORION X1 geometry, in millimetres. The phone lies face down: +x right, +z towards the
// player (charging port edge), +y up. The bench uses the same space, origin under the phone.

export type PartKind = 'cover' | 'plate' | 'speaker' | 'port';
export type ConnId = 'battery' | 'flex';

export interface Slot { id: string; part: PartKind; x: number; y: number; z: number; len: number }

export const BODY = { w: 74, l: 156, h: 8 };

/** Footprint (w, l), height of the underside when fitted, thickness, centre. */
export const PARTS: Record<PartKind, { name: string; w: number; l: number; h: number; x: number; y: number; z: number }> = {
  cover: { name: 'Back cover', w: 72.6, l: 154.6, h: 1.2, x: 0, y: 7.8, z: 0 },
  plate: { name: 'Connector plate', w: 43, l: 11, h: 0.5, x: 11.5, y: 5.3, z: -33 },
  speaker: { name: 'Speaker housing', w: 51, l: 27, h: 2.2, x: -2.5, y: 4.9, z: 60.5 },
  port: { name: 'Port assembly', w: 43, l: 17, h: 1, x: 1.5, y: 2.6, z: 65.5 },
};

const slot = (id: string, part: PartKind, x: number, y: number, z: number, len: number): Slot => ({ id, part, x, y, z, len });
export const SLOTS: Slot[] = [
  slot('c1', 'cover', -31, 8.6, -71, 4), slot('c2', 'cover', 31, 8.6, -71, 4),
  slot('c3', 'cover', -31, 8.6, 71, 4), slot('c4', 'cover', 31, 8.6, 71, 4),
  slot('p1', 'plate', -7, 5.8, -33, 1.6), slot('p2', 'plate', 14.5, 5.8, -33, 1.6),
  slot('s1', 'speaker', -24, 7.1, 51, 3), slot('s2', 'speaker', 19, 7.1, 51, 3), slot('s3', 'speaker', -24, 7.1, 70, 3),
  slot('a1', 'port', -16, 3.6, 63, 2.2), slot('a2', 'port', 16, 3.6, 63, 2.2),
];
export const slotById = (id: string) => SLOTS.find(s => s.id === id)!;
export const SCREW_LENGTHS = [1.6, 2.2, 3, 4];

/** Cover clips along the seam. */
export const CLIPS = [
  { name: 'left', x: -36.6, z: 8 }, { name: 'top', x: 8, z: -77.6 },
  { name: 'right', x: 36.6, z: 8 }, { name: 'bottom', x: -20, z: 77.6 },
];

export const CONNS: Record<ConnId, { name: string; x: number; y: number; z: number }> = {
  battery: { name: 'Battery connector', x: 3.5, y: 4.4, z: -33 },
  flex: { name: 'Port flex connector', x: 26, y: 4.4, z: -33 },
};

export const MAT = { x: 122, z: 28, w: 110, l: 100 };
export const TIN = { x: 122, z: -62, w: 96, l: 34 };
export const BENCH = { x0: -330, x1: 330, z0: -190, z1: 150 };
