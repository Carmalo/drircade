// Every phone in the game, as data. Millimetres, face down: +x right, +z towards the player
// (charging port edge), +y up. The bench uses the same space, origin under the phone.

export type PartKind = 'cover' | 'plate' | 'speaker' | 'port' | 'battery' | 'screen' | 'camera' | 'buzzer';
export type ConnId = 'battery' | 'flex';
export type ModelId = 'x1' | 'pico' | 'mini' | 'fjell' | 'lumen' | 'vanta';

export interface Slot { id: string; part: PartKind; x: number; y: number; z: number; len: number }
export interface Geom { name: string; w: number; l: number; h: number; x: number; y: number; z: number }
export interface Clip { name: string; x: number; z: number }

export interface Device {
  id: ModelId; brand: string; name: string; about: string;
  /** Player level at which customers start bringing it in. */
  level: number;
  /** Repair prices and spares scale with this. */
  worth: number;
  body: { w: number; l: number; h: number; r: number };
  kinds: PartKind[];
  parts: Record<PartKind, Geom>;
  slots: Slot[];
  clips: Clip[];
  conns: Record<ConnId, { name: string; x: number; y: number; z: number }>;
  /** Where the spudger goes in to break the battery adhesive, if there is any. */
  glue: { x: number; y: number; z: number } | null;
  /** Glass back held by adhesive: the seam has to be warmed before it opens. */
  sealed: boolean;
  /** +1 if the port flex runs up the right side, -1 for the left. */
  side: 1 | -1;
  board: { w: number; l: number; z: number };
  cams: { x: number; z: number; r: number }[];
  bump: { x: number; z: number; w: number; l: number; r: number };
  motor: { x: number; z: number };
  /** Where the screen is glued to the frame. Only reachable with the phone turned over. */
  edges: Clip[];
  /** Where water does its damage on the board. */
  damp: { x: number; z: number }[];
  frame: number;
  finishes: number[];
}

interface Spec {
  id: ModelId; brand: string; name: string; about: string; level: number; worth: number;
  w: number; l: number; r: number; side?: 1 | -1; boardL?: number;
  screws: { cover: number; plate: number; speaker: number; port: number };
  count?: { cover?: 0 | 4 | 6; plate?: 0 | 2 | 3; speaker?: 3 | 4; port?: 2 | 3 };
  clips: 4 | 6; sealed?: boolean; looseBattery?: boolean;
  cams: 'pair' | 'one' | 'trio' | 'bar'; frame: number; finishes: number[];
}

/** A phone lying on its back sits this high, camera bump and all. */
export const FLIP_Y = 10.4;

function device(s: Spec): Device {
  const m = s.side ?? 1, iw = s.w / 2 - 2.6, il = s.l / 2 - 2.6, bl = s.boardL ?? 46, n = { cover: 4, plate: 2, speaker: 3, port: 2, ...s.count };
  const edge = -il + 1.9 + bl, cz = edge - 5.5, fx = iw - 8.4;
  const bat = { x0: -iw + 1.4, x1: fx - 7, z0: edge + 4, z1: il - 30.9 };
  const spk = { x0: -iw + 6.4, x1: fx - 3, z0: il - 28.4, z1: il - 1.4 };
  const slots: Slot[] = [];
  const add = (part: PartKind, y: number, len: number, pts: [number, number][]) => pts.forEach(([x, z], i) => slots.push({ id: `${part[0] === 'p' ? (part === 'plate' ? 'p' : 'a') : part[0]}${i + 1}`, part, x: x * m, y, z, len }));
  const cx = s.w / 2 - 6, czz = s.l / 2 - 7;
  if (n.cover) add('cover', 8.6, s.screws.cover, [[-cx, -czz], [cx, -czz], [-cx, czz], [cx, czz], ...(n.cover === 6 ? [[-cx, edge + 1.2], [cx, edge + 1.2]] as [number, number][] : [])]);
  if (n.plate) add('plate', 5.8, s.screws.plate, [[fx - 33, cz], [fx - 11.5, cz], ...(n.plate === 3 ? [[fx + 5.6, cz]] as [number, number][] : [])]);
  add('speaker', 7.1, s.screws.speaker, [[spk.x0 + 4, spk.z0 + 4], [spk.x1 - 4, spk.z0 + 4], [spk.x0 + 4, spk.z1 - 4], ...(n.speaker === 4 ? [[spk.x1 - 4, spk.z1 - 4]] as [number, number][] : [])]);
  add('port', 3.6, s.screws.port, [[-16, il - 12.4], [16, il - 12.4], ...(n.port === 3 ? [[-10.5, il - 5]] as [number, number][] : [])]);
  const geom = (name: string, x0: number, x1: number, z0: number, z1: number, h: number, y: number): Geom => ({ name, w: x1 - x0, l: z1 - z0, h, x: ((x0 + x1) / 2) * m, y, z: (z0 + z1) / 2 });
  const sx = s.w / 2 - 0.4, sz = s.l / 2 - 0.4;
  const clips: Clip[] = s.clips === 4
    ? [{ name: 'left', x: -sx, z: 8 }, { name: 'top', x: 8, z: -sz }, { name: 'right', x: sx, z: 8 }, { name: 'bottom', x: -20, z: sz }]
    : [{ name: 'upper left', x: -sx, z: -s.l * 0.22 }, { name: 'lower left', x: -sx, z: s.l * 0.22 }, { name: 'top', x: 8, z: -sz }, { name: 'upper right', x: sx, z: -s.l * 0.22 }, { name: 'lower right', x: sx, z: s.l * 0.22 }, { name: 'bottom', x: -20, z: sz }];
  const cam = (-iw + 15.4) * m, top = -il;
  const cams = { pair: [{ x: cam, z: top + 11.4, r: 5.6 }, { x: cam, z: top + 23.9, r: 4.6 }], one: [{ x: cam, z: top + 12, r: 6.4 }], trio: [{ x: cam, z: top + 10.6, r: 4.9 }, { x: cam, z: top + 22, r: 4.9 }, { x: cam + 11.4 * m, z: top + 16.3, r: 4.4 }], bar: [{ x: cam, z: top + 12, r: 5 }, { x: cam + 13 * m, z: top + 12, r: 5 }] }[s.cams];
  const bump = { pair: { x: cam, z: top + 17.9, w: 17, l: 30, r: 6 }, one: { x: cam, z: top + 12, w: 18, l: 18, r: 8.9 }, trio: { x: cam + 5 * m, z: top + 16.5, w: 27, l: 27, r: 8 }, bar: { x: 0, z: top + 12, w: s.w - 12, l: 15, r: 7.4 } }[s.cams];
  const box = { x0: Math.min(...cams.map(c => c.x)) - 6.2, x1: Math.max(...cams.map(c => c.x)) + 6.2, z0: Math.min(...cams.map(c => c.z)) - 5.8, z1: Math.max(...cams.map(c => c.z)) + 5.8 }, motor = { x: (iw - 5.4) * m, z: il - 19.4 };
  return {
    id: s.id, brand: s.brand, name: s.name, about: s.about, level: s.level, worth: s.worth,
    body: { w: s.w, l: s.l, h: 8, r: s.r }, side: m, sealed: !!s.sealed, frame: s.frame, finishes: s.finishes, cams, bump,
    kinds: (['cover', 'plate', 'speaker', 'port', 'battery', 'screen', 'camera', 'buzzer'] as PartKind[]).filter(k => k !== 'plate' || n.plate > 0),
    parts: {
      cover: { name: 'Back cover', w: s.w - 1.4, l: s.l - 1.4, h: 1.2, x: 0, y: 7.8, z: 0 },
      plate: geom('Connector plate', fx - 36, fx + 7, cz - 5.5, cz + 5.5, 0.5, 5.3),
      speaker: geom('Speaker housing', spk.x0, spk.x1, spk.z0, spk.z1, 2.2, 4.9),
      port: geom('Port assembly', -20, 23, il - 18.4, il - 1.4, 1, 2.6),
      battery: geom('Battery', bat.x0, bat.x1, bat.z0, bat.z1, 4, 2.5),
      // Height with the phone turned over
      screen: { name: 'Screen', w: s.w - 1, l: s.l - 1, h: 1.25, x: 0, y: FLIP_Y - 1.3, z: 0 },
      camera: { name: 'Camera module', w: box.x1 - box.x0, l: box.z1 - box.z0, h: 4.6, x: (box.x0 + box.x1) / 2, y: 2.7, z: (box.z0 + box.z1) / 2 },
      buzzer: { name: 'Vibration motor', w: 9.4, l: 9.4, h: 2.6, x: motor.x, y: 2.5, z: motor.z },
    },
    slots, clips, board: { w: s.w - 7.5, l: bl, z: -il + 1.9 + bl / 2 },
    conns: { battery: { name: 'Battery connector', x: (fx - 22.5) * m, y: 4.4, z: cz }, flex: { name: 'Port flex connector', x: fx * m, y: 4.4, z: cz } },
    glue: s.looseBattery ? null : { x: ((bat.x0 + bat.x1) / 2) * m, y: 5, z: bat.z1 + 1 },
    motor, edges: [{ name: 'left', x: -sx, z: 0 }, { name: 'top', x: 0, z: -sz }, { name: 'right', x: sx, z: 0 }, { name: 'bottom', x: 0, z: sz }],
    damp: [{ x: (iw - 16) * m, z: -il + 11 }, { x: (iw - 25) * m, z: -il + 20 }, { x: 2 * m, z: cz - 11 }],
  };
}

export const DEVICES: Record<ModelId, Device> = {
  x1: device({ id: 'x1', brand: 'Veltron', name: 'Orion X1', about: 'The phone everyone has. Four cover screws, four clips.', level: 1, worth: 1, w: 74, l: 156, r: 11, screws: { cover: 4, plate: 1.6, speaker: 3, port: 2.2 }, clips: 4, cams: 'pair', frame: 0x70787b, finishes: [0x1f2527, 0x5d6b62, 0x8b5a48, 0xa8a294, 0x3d4a5e] }),
  pico: device({ id: 'pico', brand: 'Kelvo', name: 'Pico 5', about: 'Budget phone. Snap-on back with six clips, no connector plate, and a battery that just lifts out.', level: 1, worth: 0.7, w: 76, l: 160, r: 7, boardL: 48, screws: { cover: 4, plate: 1.6, speaker: 2.2, port: 1.6 }, count: { cover: 0, plate: 0, speaker: 4 }, clips: 6, looseBattery: true, cams: 'one', frame: 0x33383a, finishes: [0x2f5d7c, 0xb4483c, 0xd8d5cc, 0x3b3f41, 0x6f8f57] }),
  mini: device({ id: 'mini', brand: 'Veltron', name: 'Orion S', about: 'Small and mirrored inside: the port flex runs up the left.', level: 2, worth: 1.15, w: 68, l: 142, r: 12, side: -1, boardL: 45, screws: { cover: 3, plate: 1.6, speaker: 2.2, port: 1.6 }, clips: 4, cams: 'pair', frame: 0x9a9c98, finishes: [0xc7c1b4, 0x4c5a55, 0x7d5262, 0x22282b, 0x8493a0] }),
  fjell: device({ id: 'fjell', brand: 'Nordfell', name: 'Fjell 3', about: 'Rugged. Six cover screws, a three-screw plate and an extra screw everywhere else.', level: 4, worth: 1.45, w: 82, l: 168, r: 14, boardL: 50, screws: { cover: 4, plate: 2.2, speaker: 3, port: 3 }, count: { cover: 6, plate: 3, speaker: 4, port: 3 }, clips: 6, cams: 'bar', frame: 0x2a2d2c, finishes: [0x3a4238, 0x9a5a2a, 0x26292a, 0x54606a, 0x6d6858] }),
  lumen: device({ id: 'lumen', brand: 'Ombra', name: 'Lumen 9', about: 'Glass back, no screws, sealed with adhesive. Needs a heat gun.', level: 6, worth: 1.9, w: 72, l: 153, r: 10, sealed: true, screws: { cover: 4, plate: 1.6, speaker: 2.2, port: 2.2 }, count: { cover: 0, plate: 3 }, clips: 6, cams: 'trio', frame: 0xb0a48c, finishes: [0x0f1b2a, 0x3b2d46, 0xd9d6cf, 0x1d3a33, 0x5b2026] }),
  vanta: device({ id: 'vanta', brand: 'Ombra', name: 'Vanta', about: 'The expensive one. Sealed glass, mirrored layout, three-screw plate and four in the speaker.', level: 9, worth: 2.6, w: 78, l: 164, r: 9, side: -1, sealed: true, boardL: 50, screws: { cover: 4, plate: 1.6, speaker: 3, port: 1.6 }, count: { cover: 0, plate: 3, speaker: 4, port: 3 }, clips: 6, cams: 'bar', frame: 0x1c1d20, finishes: [0x08090b, 0x34363b, 0x6d5a3c, 0x20303a, 0x402428] }),
};
export const MODELS = Object.keys(DEVICES) as ModelId[];
export const full = (id: ModelId) => `${DEVICES[id].brand} ${DEVICES[id].name}`;
export const slotOf = (d: Device, id: string) => d.slots.find(s => s.id === id)!;
export const SCREW_LENGTHS = [1.6, 2.2, 3, 4];

export const MAT = { x: 122, z: 28, w: 110, l: 100 };
export const TIN = { x: 122, z: -62, w: 96, l: 34 };
export const BENCH = { x0: -330, x1: 330, z0: -190, z1: 150 };
