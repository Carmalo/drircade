// Everything that isn't a phone, as data. One unit is `k` millimetres, so a games pad and a television
// are both about 150 units wide on the bench and every tool, camera and screw works the same on them.
import type { SoftFault } from './soft.ts';

export type GadgetId = 'grip' | 'toaster' | 'kettle' | 'boom' | 'breeze' | 'pocket' | 'laptop' | 'station' | 'dryer' | 'mixer' | 'robot' | 'wave' | 'tower' | 'espresso' | 'tv';
export type Look = 'pcb' | 'fan' | 'cooler' | 'sink' | 'psu' | 'drive' | 'chip' | 'ram' | 'gpu' | 'pack' | 'motor' | 'pump' | 'coil' | 'boiler' | 'fuse' | 'cap' | 'trafo' | 'magnetron' | 'switch' | 'stick' | 'speaker' | 'blade' | 'roller' | 'wheel' | 'strip' | 'gear' | 'coin' | 'lamp' | 'shield' | 'lid' | 'grille';

export interface GPartDef {
  id: string; name: string; look: Look; w: number; l: number; h: number; x: number; y: number; z: number;
  screws: [number, number][]; len: number;
  /** Tall parts are held by tabs at their foot. */
  ears: boolean;
  /** Parts that sit on top of this one. */
  over: string[];
  plug?: { x: number; z: number };
  /** Reached without opening the lid. */
  out: boolean;
  /** What a new one costs. 0 means nobody sells it. */
  price: number;
}
export interface GSlot { id: string; part: string; x: number; y: number; z: number; len: number }
export interface Spot { id: string; name: string; what: 'dust' | 'scale' | 'crumbs' | 'syrup' | 'hair'; x: number; y: number; z: number; w: number; l: number; out: boolean; over: string[] }
export interface Joint { id: string; name: string; on: string; x: number; y: number; z: number }
export interface Check { name: string; good: string; bad: string; needs: string[] }
export type GFault = `${'dead' | 'loose' | 'dirt' | 'joint'}:${string}`;

export interface Gadget {
  id: GadgetId; brand: string; name: string; noun: string; about: string; level: number; worth: number; k: number;
  body: { w: number; l: number; h: number; r: number; lift: number; shape: 'box' | 'round' | 'grip' | 'dryer' };
  parts: Record<string, GPartDef>; kinds: string[]; slots: GSlot[]; clips: { name: string; x: number; z: number }[];
  spots: Spot[]; joints: Joint[]; checks: Check[];
  faults: Partial<Record<GFault, { price: number; say: string[] }>>;
  /** Has an operating system, so it can catch viruses and fill up. */
  soft: SoftFault[];
  /** Unplug this before anything else. */
  main?: string;
  /** Holds a charge that has to be let out first. */
  hazard?: string;
  finishes: number[]; tips: string[];
}

type Opt = Partial<Pick<GPartDef, 'screws' | 'len' | 'ears' | 'over' | 'out' | 'price'>> & { plug?: [number, number] };
type PartRow = [id: string, name: string, look: Look, size: [number, number, number], at: [number, number, number?], o?: Opt];
interface Spec {
  id: GadgetId; brand: string; name: string; noun: string; about: string; level: number; worth: number; k: number;
  w: number; l: number; h: number; r?: number; shape?: Gadget['body']['shape']; /** How far off the bench the works start, for things standing on their heads. */ lift?: number;
  lid: { name: string; look?: Look; screws: [number, number][]; len?: number; clips?: Gadget['clips']; price: number };
  parts: PartRow[]; spots?: (Omit<Spot, 'out' | 'over'> & { out?: boolean; over?: string[] })[]; joints?: Joint[]; checks: Check[]; faults: Gadget['faults']; soft?: SoftFault[]; main?: string; hazard?: string; finishes: number[]; tips: string[];
}

/** Screw sizes as people call them. The lengths are the ones in the tin. */
export const SIZE: Record<string, string> = { '1.6': 'M2', '2.2': 'M2.5', '3.0': 'M3', '4.0': 'M4' };

function gadget(s: Spec): Gadget {
  const up = s.lift ?? 0;
  const parts: Record<string, GPartDef> = {
    lid: { id: 'lid', name: s.lid.name, look: s.lid.look ?? 'lid', w: s.w - 1.2, l: s.l - 1.2, h: 2, x: 0, y: up + s.h - 0.4, z: 0, screws: s.lid.screws, len: s.lid.len ?? 4, ears: false, over: [], out: true, price: s.lid.price },
  };
  for (const [id, name, look, [w, l, h], [x, z, y], o = {}] of s.parts) parts[id] = { id, name, look, w, l, h, x, y: up + (y ?? 2.4), z, screws: [], len: 3, ears: false, over: [], out: false, price: 0, ...o, plug: o.plug ? { x: o.plug[0], z: o.plug[1] } : undefined };
  const slots = Object.values(parts).flatMap(p => p.screws.map(([x, z], i): GSlot => ({ id: `${p.id}${i + 1}`, part: p.id, x: p.x + x, y: p.y + (p.ears ? 2 : p.h) + (p.id === 'lid' ? -0.4 : 0), z: p.z + z, len: p.len })));
  return {
    id: s.id, brand: s.brand, name: s.name, noun: s.noun, about: s.about, level: s.level, worth: s.worth, k: s.k, body: { w: s.w, l: s.l, h: up + s.h, r: s.r ?? 6, lift: up, shape: s.shape ?? 'box' },
    parts, kinds: Object.keys(parts), slots, clips: s.lid.clips ?? [], spots: (s.spots ?? []).map(q => ({ out: false, over: [], ...q, y: q.y + up })), joints: (s.joints ?? []).map(j => ({ ...j, y: j.y + up })), checks: s.checks, faults: s.faults, soft: s.soft ?? [], main: s.main, hazard: s.hazard, finishes: s.finishes, tips: s.tips,
  };
}
const four = (x: number, z: number): [number, number][] => [[-x, -z], [x, -z], [-x, z], [x, z]];
const sides = (x: number, z: number) => [{ name: 'left', x: -x, z: 0 }, { name: 'back', x: 0, z: -z }, { name: 'right', x, z: 0 }, { name: 'front', x: 0, z }];

export const GADGETS: Record<GadgetId, Gadget> = {
  grip: gadget({
    id: 'grip', brand: 'Nimbo', name: 'Grip', noun: 'games pad', about: 'Wireless pad for the Station. Four screws, then it opens like a clam.', level: 1, worth: 0.75, k: 1.15, w: 132, l: 88, h: 17, shape: 'grip',
    lid: { name: 'Back shell', screws: [[-46, 2], [46, 2], [-30, -34], [30, -34]], len: 3, price: 9 },
    parts: [
      ['board', 'Main board', 'pcb', [92, 40, 1.4], [0, -10], { price: 24, over: ['pack'], screws: [[-40, -14], [40, -14]], len: 1.6 }],
      ['stickL', 'Left stick', 'stick', [17, 17, 9], [-27, -8, 3.8], { price: 6, screws: [[-11, 0]], ears: true, len: 1.6 }],
      ['stickR', 'Right stick', 'stick', [17, 17, 9], [27, -8, 3.8], { price: 6, screws: [[11, 0]], ears: true, len: 1.6 }],
      ['pack', 'Battery', 'pack', [26, 34, 6], [0, -8, 5], { price: 11, plug: [0, 14] }],
      ['rumble', 'Rumble motor', 'motor', [15, 15, 10], [-46, 18], { price: 7, plug: [-32, 13] }],
    ],
    spots: [{ id: 'pads', name: 'Dried cola under the buttons', what: 'syrup', x: 46, y: 3, z: 17, w: 16, l: 14 }],
    checks: [{ name: 'Power', good: 'Lights up and pairs', bad: 'No light at all', needs: ['pack', 'board'] }, { name: 'Left stick', good: 'Rests in the middle', bad: 'Drifts to the left', needs: ['stickL'] }, { name: 'Right stick', good: 'Rests in the middle', bad: 'Drifts upwards', needs: ['stickR'] }, { name: 'Buttons', good: 'All of them click', bad: 'Two of them stick', needs: ['dirt:pads'] }, { name: 'Rumble', good: 'Shakes', bad: 'Nothing', needs: ['rumble'] }],
    faults: {
      'dead:stickL': { price: 26, say: ['My character walks left on his own. Off a cliff, mostly.', 'The left stick drifts. I lost a final because of it.'] }, 'dead:stickR': { price: 26, say: ['The camera keeps looking at the sky by itself.'] },
      'dead:pack': { price: 28, say: ['It\'s flat ten minutes after I take it off the cable.'] }, 'loose:rumble': { price: 18, say: ['It stopped shaking. Explosions feel like nothing now.'] }, 'dirt:pads': { price: 20, say: ['My brother spilled cola on it. Two buttons stay down.'] },
    },
    main: 'pack', finishes: [0xc4c1b6, 0x2a2e33, 0x9a3b34, 0x35607a, 0x5f7a4e], tips: ['Unplug the battery before the other plug.', 'The battery sits on the board. It comes out first.'],
  }),
  toaster: gadget({
    id: 'toaster', brand: 'Solva', name: 'Duo', noun: 'toaster', about: 'Two slots, two heating elements. It opens from the bottom, so it lies upside down on the bench.', level: 1, worth: 0.7, k: 1.95, w: 136, l: 84, h: 50, r: 16,
    lid: { name: 'Base plate', screws: four(60, 36), price: 8 },
    parts: [
      ['coilA', 'Front element', 'coil', [84, 5, 34], [-12, 16, 8], { price: 9, screws: [[-46, 0], [46, 0]], ears: true, plug: [40, 28] }],
      ['coilB', 'Rear element', 'coil', [84, 5, 34], [-12, -16, 8], { price: 9, screws: [[-46, 0], [46, 0]], ears: true, plug: [40, -28] }],
      ['magnet', 'Lever magnet', 'trafo', [18, 18, 18], [54, 0, 4], { price: 10, screws: [[0, 13]], ears: true, plug: [50, 22] }],
      ['timer', 'Timer board', 'pcb', [16, 26, 2], [54, -20, 30], { price: 13, plug: [40, -7] }],
      ['fuse', 'Thermal fuse', 'fuse', [14, 5, 5], [-58, 0, 26], { price: 3, plug: [-58, 12] }],
    ],
    spots: [{ id: 'crumbs', name: 'Burnt crumbs', what: 'crumbs', x: -12, y: 14, z: 0, w: 60, l: 16 }],
    checks: [{ name: 'Power', good: 'Light comes on', bad: 'Dead', needs: ['fuse'] }, { name: 'Front slot', good: 'Glows evenly', bad: 'Stays cold on one side', needs: ['coilA'] }, { name: 'Rear slot', good: 'Glows evenly', bad: 'Stays cold on one side', needs: ['coilB'] }, { name: 'Lever', good: 'Stays down', bad: 'Pops straight back up', needs: ['magnet'] }, { name: 'Timer', good: 'Pops when it should', bad: 'Never stops', needs: ['timer'] }, { name: 'Smoke', good: 'None', bad: 'Quite a lot', needs: ['dirt:crumbs'] }],
    faults: {
      'dead:coilA': { price: 24, say: ['Toast comes out brown on one side and white on the other.'] }, 'dead:coilB': { price: 24, say: ['The back slot doesn\'t heat. We are four people and one slot.'] }, 'dead:magnet': { price: 26, say: ['The lever won\'t stay down. I have to stand there and hold it.'] },
      'dead:timer': { price: 28, say: ['It never pops. Yesterday it made charcoal.'] }, 'dead:fuse': { price: 20, say: ['It went out in the middle of breakfast. Nothing since.'] }, 'dirt:crumbs': { price: 16, say: ['It smokes. The alarm goes off every single morning.'] },
    },
    finishes: [0xb9bfc0, 0xb5533f, 0xb8ae94, 0x3c4a4c, 0x7f9a8c], tips: ['The elements are held by a tab at each end.', 'A blown thermal fuse looks fine. Check it with the multimeter.'],
  }),
  kettle: gadget({
    id: 'kettle', brand: 'Solva', name: 'Rapid', noun: 'kettle', about: 'Three screws under the base. Everything electric is down there, away from the water.', level: 1, worth: 0.65, k: 1.5, w: 104, l: 104, h: 26, lift: 44, shape: 'round',
    lid: { name: 'Base', screws: [[0, -42], [-36, 22], [36, 22]], len: 3, price: 7 },
    parts: [
      ['coil', 'Heating element', 'boiler', [58, 58, 6], [0, -4], { price: 12, over: ['stat'], screws: [[-33, 0], [33, 0]], ears: true }],
      ['stat', 'Thermostat', 'switch', [16, 16, 7], [0, -4, 8.6], { price: 6, screws: [[0, 11]], ears: true, len: 2.2 }],
      ['fuse', 'Thermal fuse', 'fuse', [14, 5, 5], [-24, 34], { price: 3, plug: [-6, 34] }],
      ['switch', 'On switch', 'switch', [15, 12, 9], [26, 34], { price: 5, plug: [10, 38] }],
    ],
    spots: [{ id: 'scale', name: 'Limescale', what: 'scale', x: 0, y: 8.6, z: -26, w: 36, l: 13 }],
    checks: [{ name: 'Power', good: 'Switch lights up', bad: 'Nothing happens', needs: ['fuse', 'switch'] }, { name: 'Heat', good: 'Boils in three minutes', bad: 'Stays cold', needs: ['coil'] }, { name: 'Cut-off', good: 'Clicks off at the boil', bad: 'Boils until you stop it', needs: ['stat'] }, { name: 'Noise', good: 'Quiet', bad: 'Roars like a plane', needs: ['dirt:scale'] }],
    faults: {
      'dead:coil': { price: 26, say: ['It clicks and lights up, and the water stays cold.'] }, 'dead:stat': { price: 22, say: ['It doesn\'t switch itself off any more. The kitchen was a sauna.'] }, 'dead:fuse': { price: 18, say: ['I turned it on with no water. Once. Now it\'s dead.'] },
      'dead:switch': { price: 20, say: ['The switch feels loose and it won\'t turn on.'] }, 'dirt:scale': { price: 16, say: ['It\'s so loud I can\'t hear the radio, and there are white bits in my tea.'] },
    },
    finishes: [0xc4c9c9, 0x23282b, 0x9c4a3a, 0xb9b3a2, 0x4d6a70], tips: ['The thermostat sits on the element.', 'Fuse or switch? The multimeter tells you which.'],
  }),
  boom: gadget({
    id: 'boom', brand: 'Faro', name: 'Boom', noun: 'speaker', about: 'Portable speaker with two drivers and a battery that hates the beach.', level: 1, worth: 0.85, k: 1.7, w: 146, l: 62, h: 30, r: 22,
    lid: { name: 'Back panel', screws: [[-22.5, 26], [22.5, 26], [-68, 0], [68, 0]], len: 3, price: 9 },
    parts: [
      ['left', 'Left driver', 'speaker', [38, 38, 16], [-46, 0], { price: 12, screws: [[-15, -15], [15, 15]], ears: true, plug: [-24, -20] }],
      ['right', 'Right driver', 'speaker', [38, 38, 16], [46, 0], { price: 12, screws: [[-15, 15], [15, -15]], ears: true, plug: [24, -20] }],
      ['board', 'Amplifier board', 'pcb', [36, 44, 2], [0, 0], { price: 20, over: ['pack'], screws: [[-14, 18], [14, 18]], len: 2.2 }],
      ['pack', 'Battery', 'pack', [32, 24, 9], [0, -2, 6], { price: 14, plug: [0, 15] }],
    ],
    spots: [{ id: 'sand', name: 'Sand in the vents', what: 'crumbs', x: 46, y: 18.6, z: 0, w: 22, l: 20, over: [] }],
    joints: [{ id: 'jack', name: 'Charging socket joint', on: 'board', x: 12, y: 4.8, z: -18 }],
    checks: [{ name: 'Power', good: 'Chimes', bad: 'Silent, no light', needs: ['pack', 'board'] }, { name: 'Charging', good: 'Steady', bad: 'Only if you hold the plug', needs: ['joint:jack'] }, { name: 'Left side', good: 'Clear', bad: 'Nothing', needs: ['left'] }, { name: 'Right side', good: 'Clear', bad: 'Nothing', needs: ['right'] }, { name: 'Bass', good: 'Tight', bad: 'Rattles', needs: ['dirt:sand'] }],
    faults: {
      'dead:left': { price: 30, say: ['Half of every song is missing.'] }, 'loose:right': { price: 20, say: ['It fell off a table and now only one side plays.'] }, 'dead:pack': { price: 32, say: ['Twenty minutes and it dies. It used to do a whole party.'] },
      'joint:jack': { price: 34, say: ['It charges only if I hold the plug sideways. I\'ve been holding it for a week.'] }, 'dirt:sand': { price: 18, say: ['It buzzes on every low note since the beach.'] },
    },
    main: 'pack', finishes: [0x2f5c63, 0x25282b, 0xb7653d, 0x7a8456, 0x8a8f93], tips: ['The battery is strapped to the amplifier board.', 'The charging socket is soldered on. A cracked joint only needs the iron.'],
  }),
  breeze: gadget({
    id: 'breeze', brand: 'Aragem', name: 'Breeze 30', noun: 'fan', about: 'Desk fan. The front grille clips off, then the blade, then the motor.', level: 1, worth: 0.7, k: 2.3, w: 132, l: 132, h: 24, shape: 'round',
    lid: { name: 'Front grille', look: 'grille', screws: [], clips: sides(64, 64), price: 8 },
    parts: [
      ['blade', 'Blade', 'blade', [104, 104, 6], [0, 0, 15], { price: 8, screws: [[0, 0]] }],
      ['motor', 'Motor', 'motor', [34, 34, 11], [0, 0, 3], { price: 19, over: ['blade'], screws: [[-22, 0], [22, 0]], ears: true, plug: [0, 34] }],
      ['cap', 'Start capacitor', 'cap', [18, 11, 9], [-34, 30], { price: 6, over: ['blade'], plug: [-14, 38] }],
      ['switch', 'Speed switch', 'switch', [18, 12, 9], [34, 30], { price: 6, over: ['blade'], plug: [15, 42] }],
    ],
    spots: [{ id: 'fluff', name: 'Fluff on the motor', what: 'dust', x: 0, y: 14, z: -24, w: 30, l: 14, over: ['blade'] }],
    checks: [{ name: 'Power', good: 'Hums', bad: 'Nothing', needs: ['switch'] }, { name: 'Start', good: 'Spins up by itself', bad: 'Only if you push it', needs: ['cap'] }, { name: 'Air', good: 'Strong', bad: 'Barely turns', needs: ['motor'] }, { name: 'Shake', good: 'Smooth', bad: 'Wobbles', needs: ['blade'] }, { name: 'Smell', good: 'None', bad: 'Hot dust', needs: ['dirt:fluff'] }],
    faults: {
      'dead:cap': { price: 22, say: ['It hums and does nothing until I push the blade with a pencil.'] }, 'dead:motor': { price: 34, say: ['It turns so slowly I can count the blades.'] }, 'dead:switch': { price: 22, say: ['None of the buttons do anything any more.'] },
      'dead:blade': { price: 20, say: ['It walks across the desk when it\'s on. It nearly got out of the door.'] }, 'dirt:fluff': { price: 16, say: ['It smells like it\'s burning after five minutes.'] },
    },
    finishes: [0xb9b6aa, 0x33393c, 0x8fb0ad, 0xa65a45, 0x5a6b7d], tips: ['No screws in the grille, only four clips.', 'A fan that starts when you push it needs a capacitor, not a motor.'],
  }),
  pocket: gadget({
    id: 'pocket', brand: 'Nimbo', name: 'Pocket', noun: 'handheld console', about: 'Everybody\'s favourite train companion. A metal shield covers the fan and the board.', level: 1, worth: 1.05, k: 1.6, w: 152, l: 68, h: 13, r: 12,
    lid: { name: 'Back cover', screws: four(68, 26), len: 2.2, clips: sides(74, 32), price: 12 },
    parts: [
      ['board', 'Main board', 'pcb', [78, 48, 1.4], [14, 0], { price: 46, over: ['shield', 'pack'], screws: [[-34, -20], [34, 20]], len: 1.6 }],
      ['fan', 'Fan', 'fan', [22, 22, 4.5], [36, -8, 4], { price: 12, over: ['shield'], screws: [[-9, 9]], len: 1.6, plug: [36, 12] }],
      ['shield', 'Shield', 'shield', [42, 50, 0.7], [36, 0, 9], { price: 0, screws: [[-18, -21], [18, -21], [18, 21]], len: 1.6 }],
      ['pack', 'Battery', 'pack', [36, 44, 5], [-10, 0, 4], { price: 16, plug: [12, 16] }],
      ['stick', 'Left stick', 'stick', [15, 15, 7], [-60, -14], { price: 7, screws: [[0, 11]], ears: true, len: 1.6, plug: [-44, -14] }],
      ['reader', 'Cartridge reader', 'chip', [20, 14, 3], [-54, 18], { price: 13, screws: [[-7, 0]], len: 1.6, plug: [-38, 20] }],
    ],
    spots: [{ id: 'vent', name: 'Fluff in the fan', what: 'dust', x: 36, y: 9, z: -8, w: 17, l: 15, over: ['shield'] }],
    joints: [{ id: 'usb', name: 'Charging port joint', on: 'board', x: 14, y: 4.3, z: 21 }],
    checks: [{ name: 'Power', good: 'Boots', bad: 'Black', needs: ['pack', 'board'] }, { name: 'Charging', good: 'Steady', bad: 'Comes and goes', needs: ['joint:usb'] }, { name: 'Left stick', good: 'Rests in the middle', bad: 'Drifts', needs: ['stick'] }, { name: 'Cartridges', good: 'Read first time', bad: 'Not recognised', needs: ['reader'] }, { name: 'Heat', good: 'Cool and quiet', bad: 'Overheats and shuts down', needs: ['fan', 'dirt:vent'] }],
    faults: {
      'dead:stick': { price: 34, say: ['The left stick has a mind of its own. It wants to go left.'] }, 'dead:pack': { price: 42, say: ['It doesn\'t last the bus ride any more.'] }, 'dead:fan': { price: 40, say: ['It gets really hot and then shuts down in the middle of a boss.'] },
      'dead:reader': { price: 42, say: ['It says there\'s no game in it. There is a game in it.'] }, 'dirt:vent': { price: 24, say: ['The fan screams and it still overheats.'] }, 'joint:usb': { price: 48, say: ['The charging port is wobbly. It charges when it feels like it.'] },
    },
    soft: ['full', 'outdated', 'bootloop', 'jailbreak'], main: 'pack', finishes: [0x2d3236, 0x9c3f3a, 0x3e6f86, 0xb8b4a8, 0x6a5a86], tips: ['Under the shield: the fan and half the board.', 'Unplug the battery first.'],
  }),
  laptop: gadget({
    id: 'laptop', brand: 'Halvor', name: 'Note 14', noun: 'laptop', about: 'Six screws and four clips hold the bottom cover. Memory, storage and fan are all within reach.', level: 2, worth: 1.4, k: 2.1, w: 154, l: 110, h: 12, r: 7,
    lid: { name: 'Bottom cover', screws: [[-70, -48], [0, -48], [70, -48], [-70, 48], [0, 48], [70, 48]], len: 2.2, clips: sides(75, 53), price: 18 },
    parts: [
      ['board', 'Main board', 'pcb', [140, 44, 1.4], [0, -24], { price: 78, over: ['fan', 'ram', 'ssd', 'wifi'], screws: [[-66, 18], [66, 18], [20, -17]], len: 1.6 }],
      ['fan', 'Fan', 'fan', [32, 30, 5], [-50, -28, 4], { price: 17, screws: [[-13, 12], [13, -12]], len: 2.2, plug: [-26, -14] }],
      ['ram', 'Memory', 'ram', [40, 14, 1.6], [6, -34, 4.6], { price: 24 }],
      ['ssd', 'Storage drive', 'chip', [44, 13, 1.8], [46, -14, 4.6], { price: 32, screws: [[19, 0]], len: 1.6 }],
      ['wifi', 'Wi-Fi card', 'chip', [15, 13, 1.6], [6, -12, 4.6], { price: 11, plug: [18, -18] }],
      ['pack', 'Battery', 'pack', [124, 36, 5], [0, 24], { price: 34, screws: [[-58, 14], [58, 14]], len: 2.2, plug: [-6, 2] }],
    ],
    spots: [{ id: 'dust', name: 'Dust in the fan', what: 'dust', x: -50, y: 9.4, z: -28, w: 24, l: 20 }],
    joints: [{ id: 'jack', name: 'Power jack joint', on: 'board', x: 63, y: 4.6, z: -38 }],
    checks: [{ name: 'Power', good: 'Boots', bad: 'Beeps, black screen', needs: ['ram', 'board'] }, { name: 'Battery', good: 'Holds its charge', bad: 'Dies off the cable', needs: ['pack'] }, { name: 'Charging', good: 'Steady', bad: 'Cuts out when the cable moves', needs: ['joint:jack'] }, { name: 'Storage', good: 'Healthy', bad: 'Clicks and freezes', needs: ['ssd'] }, { name: 'Wi-Fi', good: 'Full signal', bad: 'No networks found', needs: ['wifi'] }, { name: 'Heat', good: 'Cool and quiet', bad: 'Hot and loud', needs: ['fan', 'dirt:dust'] }],
    faults: {
      'dead:ram': { price: 44, say: ['It beeps three times and the screen stays black.'] }, 'dead:ssd': { price: 66, say: ['It freezes for a minute every time I open anything. It makes a noise, too.'] }, 'dead:pack': { price: 62, say: ['It turns off the second I pull the cable out.'] }, 'dead:fan': { price: 42, say: ['It got silent, and very, very hot.'] },
      'loose:wifi': { price: 28, say: ['It can\'t see any Wi-Fi. My phone sees eleven.'] }, 'dirt:dust': { price: 30, say: ['It sounds like it\'s about to take off, and it burns my knees.'] }, 'joint:jack': { price: 56, say: ['I tripped over the cable. Now it only charges at one exact angle.'] },
    },
    soft: ['virus', 'full', 'outdated', 'bootloop'], main: 'pack', finishes: [0x9aa0a3, 0x2b2f33, 0x5b6a78, 0xb7a68c, 0x3f4c48], tips: ['Unplug the battery before you touch anything else.', 'Everything small sits on the board. The board only comes out bare.'],
  }),
  station: gadget({
    id: 'station', brand: 'Nimbo', name: 'Station', noun: 'games console', about: 'The one under every television. Disc drive on the left, power supply at the back.', level: 2, worth: 1.5, k: 2.05, w: 150, l: 128, h: 32, r: 8,
    lid: { name: 'Top cover', screws: four(66, 56), clips: [{ name: 'left', x: -74, z: 0 }, { name: 'right', x: 74, z: 0 }], price: 19 },
    parts: [
      ['board', 'Main board', 'pcb', [136, 112, 1.6], [0, 0], { price: 88, over: ['psu', 'drive', 'fan', 'ssd'], screws: [[62, 50], [62, -10], [-4, 50]], len: 2.2 }],
      ['psu', 'Power supply', 'psu', [92, 34, 20], [18, -36, 5], { price: 38, screws: [[-50, 0], [50, 0]], ears: true, plug: [-34, -14] }],
      ['drive', 'Disc drive', 'drive', [60, 60, 16], [-34, 22, 5], { price: 42, screws: [[-24, 34], [24, 34]], ears: true, plug: [4, 30] }],
      ['fan', 'Fan', 'fan', [46, 46, 14], [38, 14, 5], { price: 21, screws: [[-20, 20], [20, 20]], plug: [38, 44] }],
      ['ssd', 'Storage drive', 'chip', [24, 11, 1.8], [14, 47, 5], { price: 34, screws: [[-10, 0]], len: 1.6 }],
    ],
    spots: [{ id: 'dust', name: 'Years of dust', what: 'dust', x: 38, y: 19.4, z: 14, w: 34, l: 32 }],
    joints: [{ id: 'hdmi', name: 'Video socket joint', on: 'board', x: -48, y: 4.8, z: -44 }],
    checks: [{ name: 'Power', good: 'Boots', bad: 'Clicks and dies', needs: ['psu', 'board'] }, { name: 'Picture', good: 'Sharp', bad: 'Flickers, then nothing', needs: ['joint:hdmi'] }, { name: 'Discs', good: 'Reads them', bad: 'Spits them back out', needs: ['drive'] }, { name: 'Storage', good: 'Healthy', bad: 'Not found', needs: ['ssd'] }, { name: 'Heat', good: 'Cool and quiet', bad: 'Overheats', needs: ['fan', 'dirt:dust'] }],
    faults: {
      'dead:psu': { price: 72, say: ['One click and then nothing. The light doesn\'t even come on.'] }, 'dead:drive': { price: 74, say: ['It eats the disc, thinks about it, and spits it out.'] }, 'dead:fan': { price: 52, say: ['It says it\'s too hot and turns itself off after ten minutes.'] }, 'dead:ssd': { price: 68, say: ['It starts, and then it says it can\'t find any storage.'] },
      'joint:hdmi': { price: 64, say: ['No picture. My son pulled the cable out sideways, running.'] }, 'dirt:dust': { price: 34, say: ['It\'s louder than the game.'] }, 'loose:drive': { price: 34, say: ['I moved house and now it doesn\'t see the disc drive.'] },
    },
    soft: ['full', 'outdated', 'bootloop', 'jailbreak'], finishes: [0x24282b, 0xb9b7ae, 0x3d5966, 0x5d3f46, 0x6c7170], tips: ['Drive, power supply, fan and storage all sit on the main board.', 'A picture that comes and goes is usually the socket joint.'],
  }),
  dryer: gadget({
    id: 'dryer', brand: 'Brisa', name: 'Air', noun: 'hairdryer', about: 'Two halves and three screws. The hot part and the spinning part share one tube.', level: 2, worth: 0.8, k: 1.5, w: 138, l: 120, h: 28, shape: 'dryer',
    lid: { name: 'Side shell', screws: [[-56, -50], [10, -52], [26, 52]], len: 3, price: 8 },
    parts: [
      ['coil', 'Heating element', 'coil', [44, 30, 18], [-28, -26, 4], { price: 11, screws: [[0, 19]], ears: true, plug: [2, -10] }],
      ['motor', 'Motor and fan', 'fan', [32, 32, 18], [38, -26, 4], { price: 14, screws: [[0, 19]], ears: true, plug: [20, -4] }],
      ['switch', 'Switch', 'switch', [16, 22, 10], [26, 30, 4], { price: 6, plug: [26, 12] }],
      ['fuse', 'Thermal fuse', 'fuse', [14, 5, 5], [5, -34, 6], { price: 3, plug: [6, -22] }],
    ],
    spots: [{ id: 'hair', name: 'Hair round the fan', what: 'hair', x: 38, y: 22.6, z: -26, w: 24, l: 22 }],
    checks: [{ name: 'Power', good: 'Runs', bad: 'Dead', needs: ['switch', 'fuse'] }, { name: 'Air', good: 'Strong', bad: 'A sigh', needs: ['motor'] }, { name: 'Heat', good: 'Warm', bad: 'Cold air only', needs: ['coil'] }, { name: 'Smell', good: 'None', bad: 'Burnt hair', needs: ['dirt:hair'] }],
    faults: { 'dead:coil': { price: 28, say: ['It only blows cold air. In December.'] }, 'dead:motor': { price: 32, say: ['It gets hot but hardly blows. It glows orange inside.'] }, 'dead:switch': { price: 22, say: ['The switch goes click, and that\'s all it does.'] }, 'dead:fuse': { price: 20, say: ['It stopped with a wet head under it. Mine.'] }, 'dirt:hair': { price: 18, say: ['It smells of burnt hair. It isn\'t mine, I swear.'] } },
    finishes: [0x2a2d31, 0xb9848c, 0xb8b4ab, 0x4e6f72, 0x7c5a3c], tips: ['The motor cools the element. No air means the fuse goes next.'],
  }),
  mixer: gadget({
    id: 'mixer', brand: 'Solva', name: 'Mix', noun: 'blender', about: 'The motor base, upside down. A nylon gear takes the punishment so the motor doesn\'t have to.', level: 2, worth: 0.85, k: 1.7, w: 108, l: 108, h: 40, r: 24,
    lid: { name: 'Base plate', screws: four(43, 43), price: 8 },
    parts: [
      ['motor', 'Motor', 'motor', [44, 44, 26], [-8, -8, 3], { price: 22, over: ['gear'], screws: [[-26, 0], [26, 0]], ears: true, plug: [-10, 26] }],
      ['gear', 'Drive gear', 'gear', [30, 30, 5], [-8, -8, 29.4], { price: 5, screws: [[0, 0]], len: 2.2 }],
      ['board', 'Speed board', 'pcb', [24, 40, 2], [34, -14, 4], { price: 16, screws: [[0, -16]], len: 2.2, plug: [32, 14] }],
      ['switch', 'Safety switch', 'switch', [16, 12, 9], [30, 34, 3], { price: 6, plug: [12, 38] }],
    ],
    spots: [{ id: 'soup', name: 'Old smoothie', what: 'syrup', x: -30, y: 4, z: 34, w: 20, l: 14 }],
    checks: [{ name: 'Power', good: 'Ready', bad: 'Nothing', needs: ['switch'] }, { name: 'Motor', good: 'Spins', bad: 'Hums and stops', needs: ['motor'] }, { name: 'Blade drive', good: 'Bites', bad: 'Spins without turning the blade', needs: ['gear'] }, { name: 'Speeds', good: 'All five', bad: 'Only full speed', needs: ['board'] }, { name: 'Smell', good: 'None', bad: 'Sour', needs: ['dirt:soup'] }],
    faults: { 'dead:gear': { price: 24, say: ['It makes all the noise and the blade doesn\'t move. I put a whole coconut in it.'] }, 'dead:motor': { price: 38, say: ['It hums and smells hot, and that\'s it.'] }, 'dead:board': { price: 32, say: ['It has one speed now, and that speed is ceiling.'] }, 'dead:switch': { price: 22, say: ['It won\'t start, even with the jug locked in.'] }, 'dirt:soup': { price: 16, say: ['Something leaked inside. In August. I can smell it from the hall.'] } },
    finishes: [0xb8b5ab, 0x2b2f31, 0xa04a38, 0x6b8a7a, 0x7d8488], tips: ['The gear screws straight onto the motor shaft.', 'Plenty of noise and no blade: it\'s the gear.'],
  }),
  robot: gadget({
    id: 'robot', brand: 'Dusto', name: 'R2', noun: 'robot vacuum', about: 'On its back like a beetle. The roller comes out without a screwdriver.', level: 3, worth: 1.3, k: 2.2, w: 146, l: 146, h: 27, shape: 'round',
    lid: { name: 'Bottom plate', screws: [[-52, -30], [52, -30], [-34, 50], [34, 50]], price: 14 },
    parts: [
      ['roller', 'Roller brush', 'roller', [76, 15, 9], [0, -34, 25], { price: 10, out: true }],
      ['pack', 'Battery', 'pack', [48, 26, 12], [0, 34, 3], { price: 27, plug: [0, 14] }],
      ['wheelL', 'Left wheel', 'wheel', [18, 38, 20], [-48, 4, 3], { price: 16, screws: [[13, 12]], ears: true, plug: [-26, -4] }],
      ['wheelR', 'Right wheel', 'wheel', [18, 38, 20], [48, 4, 3], { price: 16, screws: [[-13, 12]], ears: true, plug: [26, -4] }],
      ['motor', 'Suction fan', 'fan', [32, 32, 15], [0, -8, 3], { price: 22, screws: [[-14, -14], [14, -14]], plug: [-22, -19] }],
      ['eye', 'Bumper sensor', 'chip', [30, 9, 4], [0, 60, 3], { price: 14, plug: [24, 52] }],
    ],
    spots: [{ id: 'hair', name: 'Hair wound round the roller', what: 'hair', x: -20, y: 34.4, z: -34, w: 26, l: 13, out: true }],
    checks: [{ name: 'Power', good: 'Says hello', bad: 'Nothing', needs: ['pack'] }, { name: 'Driving', good: 'Straight line', bad: 'Goes round in circles', needs: ['wheelL', 'wheelR'] }, { name: 'Roller', good: 'Turns freely', bad: 'Jammed', needs: ['roller', 'dirt:hair'] }, { name: 'Suction', good: 'Strong', bad: 'Pushes the dust about', needs: ['motor'] }, { name: 'Sensors', good: 'Stops at the wall', bad: 'Hits everything', needs: ['eye'] }],
    faults: {
      'dead:wheelL': { price: 44, say: ['It goes round in circles until it gets dizzy and stops.'] }, 'dead:wheelR': { price: 44, say: ['It only turns right. It\'s been cleaning the same corner for a month.'] }, 'dead:pack': { price: 54, say: ['It gives up halfway across the living room.'] }, 'dead:motor': { price: 48, say: ['It drives over the crumbs and leaves them where they are.'] },
      'loose:eye': { price: 34, say: ['It runs into the walls. And the cat.'] }, 'dirt:hair': { price: 24, say: ['It says the brush is stuck. We have three dogs.'] },
    },
    main: 'pack', finishes: [0x24282a, 0xb9b7af, 0x5b6a70, 0x6d4f3b, 0x3f5a55], tips: ['The roller lifts out with the bottom plate still on.', 'Unplug the battery before the wheels.'],
  }),
  wave: gadget({
    id: 'wave', brand: 'Solva', name: 'Wave 20', noun: 'microwave', about: 'Twenty litres of leftovers. The capacitor on the right keeps a dangerous charge after it is unplugged.', level: 3, worth: 1.35, k: 2.7, w: 156, l: 116, h: 62, r: 3,
    lid: { name: 'Casing', screws: four(70, 50), price: 16 },
    parts: [
      ['cap', 'High-voltage capacitor', 'cap', [22, 15, 26], [58, 40, 4], { price: 12, screws: [[0, -12]], ears: true, plug: [38, 48] }],
      ['trafo', 'Transformer', 'trafo', [32, 28, 28], [55, 8, 3], { price: 34, screws: [[-20, 8], [-20, -8]], ears: true, plug: [36, 26] }],
      ['tube', 'Magnetron', 'magnetron', [30, 26, 26], [54, -26, 14], { price: 38, screws: [[-19, 0], [0, 17]], ears: true, plug: [36, -10] }],
      ['fuse', 'Main fuse', 'fuse', [16, 6, 6], [54, -48, 44], { price: 3, plug: [36, -50] }],
      ['stir', 'Stirrer motor', 'motor', [22, 22, 8], [-26, 0, 50], { price: 13, screws: [[-15, 0], [15, 0]], ears: true, plug: [-2, 12] }],
      ['door', 'Door switch', 'switch', [12, 16, 11], [30, 46, 46], { price: 5, plug: [18, 32] }],
      ['lamp', 'Lamp', 'lamp', [14, 14, 12], [-2, -38, 50], { price: 5, plug: [16, -30] }],
    ],
    checks: [{ name: 'Power', good: 'Clock comes on', bad: 'Dead', needs: ['fuse'] }, { name: 'Door', good: 'Starts when shut', bad: 'Thinks the door is open', needs: ['door'] }, { name: 'Heat', good: 'Water boils in a minute', bad: 'Water stays cold', needs: ['tube', 'cap', 'trafo'] }, { name: 'Even heat', good: 'Warm all over', bad: 'Hot spots and ice', needs: ['stir'] }, { name: 'Light', good: 'On', bad: 'Dark inside', needs: ['lamp'] }],
    faults: {
      'dead:tube': { price: 74, say: ['It hums, it lights up, and the soup is stone cold.'] }, 'dead:cap': { price: 48, say: ['A loud buzz, and nothing gets warm.'] }, 'dead:trafo': { price: 68, say: ['It smelled of hot varnish and stopped heating.'] }, 'dead:fuse': { price: 26, say: ['I left a spoon in it. There was a bang.', 'It died with my lunch inside. It\'s still in there.'] },
      'dead:stir': { price: 36, say: ['Lava on one side, ice on the other.'] }, 'dead:door': { price: 28, say: ['I close the door and it doesn\'t believe me.'] }, 'dead:lamp': { price: 20, say: ['It works, but it\'s dark in there. I can\'t see my pizza.'] },
    },
    hazard: 'cap', finishes: [0xb7b6af, 0x2a2d2f, 0x9aa0a1, 0x8c4038, 0x5b7a7a], tips: ['Bridge the capacitor with the driver before you touch anything in there.', 'In real life that charge can kill. Leave a real microwave to a trained technician.'],
  }),
  tower: gadget({
    id: 'tower', brand: 'Brisa', name: 'Tower', noun: 'computer', about: 'Lies on its side. Two screws and the side panel is off.', level: 3, worth: 1.7, k: 2.75, w: 156, l: 136, h: 50, r: 3,
    lid: { name: 'Side panel', screws: [[-74, -58], [-74, 20]], clips: [{ name: 'front top', x: 76, z: -34 }, { name: 'front bottom', x: 76, z: 34 }], price: 15 },
    parts: [
      ['board', 'Main board', 'pcb', [92, 88, 1.8], [-24, -18], { price: 74, over: ['gpu', 'cooler', 'ram', 'ssd', 'coin'], screws: [[-42, -40], [42, -40], [-42, 40], [42, 40]], len: 2.2 }],
      ['cooler', 'Processor cooler', 'cooler', [32, 32, 30], [-30, -32, 5], { price: 26, screws: [[-20, 0], [20, 0]], ears: true, plug: [-6, -52] }],
      ['ram', 'Memory', 'ram', [6, 50, 16], [4, -32, 5], { price: 27 }],
      ['gpu', 'Graphics card', 'gpu', [82, 14, 32], [-26, 6, 5], { price: 92, screws: [[-45, 0]], ears: true, plug: [22, 6] }],
      ['ssd', 'Storage drive', 'chip', [30, 11, 2], [-8, 22, 5], { price: 34, screws: [[13, 0]], len: 1.6 }],
      ['coin', 'Clock battery', 'coin', [10, 10, 3], [-48, 20, 5], { price: 2 }],
      ['psu', 'Power supply', 'psu', [56, 36, 34], [-42, 46, 3], { price: 44, screws: [[32, 0]], ears: true, plug: [16, 38] }],
      ['fan', 'Case fan', 'fan', [14, 44, 36], [64, -24, 4], { price: 13, plug: [46, -46] }],
    ],
    spots: [{ id: 'dust', name: 'A carpet of dust', what: 'dust', x: -30, y: 35.6, z: -32, w: 26, l: 24 }],
    checks: [{ name: 'Power', good: 'Fans spin up', bad: 'Dead', needs: ['psu', 'board'] }, { name: 'Start-up', good: 'One beep', bad: 'Beeps and restarts', needs: ['ram'] }, { name: 'Picture', good: 'Sharp', bad: 'No signal', needs: ['gpu'] }, { name: 'Storage', good: 'Healthy', bad: 'No drive found', needs: ['ssd'] }, { name: 'Clock', good: 'Keeps time', bad: 'Thinks it\'s 2009', needs: ['coin'] }, { name: 'Heat', good: 'Cool and quiet', bad: 'Shuts down hot', needs: ['cooler', 'fan', 'dirt:dust'] }],
    faults: {
      'dead:psu': { price: 78, say: ['A pop, a bit of smoke, and now it won\'t turn on.'] }, 'dead:ram': { price: 50, say: ['It beeps and restarts, beeps and restarts.'] }, 'dead:gpu': { price: 128, say: ['Purple stripes first. Now the monitor says no signal.'] }, 'loose:gpu': { price: 34, say: ['I carried it to a friend\'s house and now there\'s no picture.'] }, 'dead:ssd': { price: 68, say: ['It says there\'s no system to start. It had one yesterday.'] },
      'dead:cooler': { price: 56, say: ['It shuts itself off after five minutes. The box is hot like an oven.'] }, 'dead:coin': { price: 18, say: ['It forgets the date every night. My homework is from 2009.'] }, 'dirt:dust': { price: 34, say: ['I haven\'t opened it since I bought it. It sounds like a hoover.'] }, 'dead:fan': { price: 34, say: ['There\'s a rattle, and then it gets hot.'] },
    },
    soft: ['virus', 'virus', 'full', 'outdated', 'bootloop'], finishes: [0x202427, 0xb6b6b1, 0x43525a, 0x6b3436, 0x59624c], tips: ['Everything on the main board has to come off before the board does.', 'No picture can be a dead card, or just its power plug.'],
  }),
  espresso: gadget({
    id: 'espresso', brand: 'Bruma', name: 'Espresso', noun: 'coffee machine', about: 'On its back with the rear panel up. Pump, boiler, grinder and a lot of tubing.', level: 4, worth: 1.6, k: 2.5, w: 124, l: 136, h: 48, r: 8,
    lid: { name: 'Rear panel', screws: four(52, 58), price: 17 },
    parts: [
      ['pump', 'Pump', 'pump', [22, 44, 20], [-40, 30, 3], { price: 24, screws: [[14, 14], [14, -14]], ears: true, plug: [-14, 48] }],
      ['boiler', 'Boiler', 'boiler', [40, 40, 26], [-28, -32, 3], { price: 40, screws: [[-14, 25], [14, 25]], ears: true, plug: [2, -14] }],
      ['valve', 'Steam valve', 'pump', [16, 26, 14], [10, 34, 3], { price: 18, screws: [[0, 17]], ears: true, plug: [10, 10] }],
      ['grinder', 'Grinder motor', 'motor', [34, 34, 28], [36, -36, 3], { price: 30, screws: [[0, 21], [0, -21]], ears: true, plug: [16, -50] }],
      ['board', 'Control board', 'pcb', [30, 50, 2], [42, 26, 5], { price: 42, screws: [[0, -21], [0, 21]], len: 2.2 }],
    ],
    spots: [{ id: 'scale', name: 'Limescale', what: 'scale', x: -28, y: 29.6, z: -32, w: 26, l: 24 }, { id: 'grounds', name: 'Old coffee grounds', what: 'crumbs', x: 36, y: 31.6, z: -36, w: 22, l: 20 }],
    checks: [{ name: 'Power', good: 'Lights up', bad: 'Dead', needs: ['board'] }, { name: 'Water', good: 'Pumps at full pressure', bad: 'Drips', needs: ['pump', 'dirt:scale'] }, { name: 'Heat', good: '93 degrees', bad: 'Lukewarm', needs: ['boiler'] }, { name: 'Grinder', good: 'Fine and even', bad: 'Jams', needs: ['grinder', 'dirt:grounds'] }, { name: 'Steam', good: 'Plenty', bad: 'None', needs: ['valve'] }],
    faults: {
      'dead:pump': { price: 60, say: ['It makes the noise, and then three drops come out.'] }, 'dead:boiler': { price: 78, say: ['The coffee comes out lukewarm. That\'s not coffee.'] }, 'dead:valve': { price: 50, say: ['No steam. I\'ve been drinking flat milk for a week.'] }, 'dead:grinder': { price: 66, say: ['The grinder groans and stops.'] }, 'dead:board': { price: 80, say: ['No lights, no coffee, no reason to get up.'] },
      'dirt:scale': { price: 32, say: ['It takes five minutes to fill a tiny cup. The water here is very hard.'] }, 'dirt:grounds': { price: 28, say: ['It grinds for a second and then jams.'] },
    },
    finishes: [0x26292a, 0xb0b5b5, 0x8a3a30, 0xb6b0a0, 0x3c5450], tips: ['A drip can be a dead pump, or a boiler full of limescale. Look before you order.'],
  }),
  tv: gadget({
    id: 'tv', brand: 'Faro', name: 'Vista 19', noun: 'television', about: 'Face down on a cloth. Six screws and four clips, and everything is flat behind the panel.', level: 5, worth: 1.8, k: 3.05, w: 158, l: 94, h: 12, r: 3,
    lid: { name: 'Back cover', screws: [[-70, -38], [0, -42.4], [70, -38], [-70, 38], [0, 40], [70, 38]], len: 3, clips: sides(77, 45), price: 21 },
    parts: [
      ['stripA', 'Upper light strip', 'strip', [128, 5, 1.6], [0, -36], { price: 19, plug: [46, -28] }],
      ['stripB', 'Lower light strip', 'strip', [128, 5, 1.6], [0, 32], { price: 19, plug: [46, 24] }],
      ['psu', 'Power board', 'psu', [44, 38, 7], [-36, -4], { price: 36, screws: [[-25, -14], [25, 14]], ears: true, len: 2.2, plug: [-4, -10] }],
      ['board', 'Main board', 'pcb', [44, 38, 2], [32, -4], { price: 58, screws: [[-19, -16], [19, 16]], len: 2.2, plug: [2, 12] }],
      ['sound', 'Speaker', 'speaker', [18, 14, 7], [66, 14], { price: 10, plug: [56, 2] }],
      ['ribbon', 'Panel ribbon', 'chip', [26, 8, 1.4], [0, 22], { price: 13, plug: [0, 28] }],
    ],
    joints: [{ id: 'aerial', name: 'Aerial socket joint', on: 'board', x: 46, y: 5, z: -16 }],
    checks: [{ name: 'Power', good: 'Standby light, then on', bad: 'Blinks twice and gives up', needs: ['psu'] }, { name: 'Picture', good: 'Sharp', bad: 'Scrambled colours', needs: ['ribbon', 'board'] }, { name: 'Backlight', good: 'Even', bad: 'Half the screen is dark', needs: ['stripA', 'stripB'] }, { name: 'Sound', good: 'Clear', bad: 'None', needs: ['sound'] }, { name: 'Channels', good: 'All of them', bad: 'No signal', needs: ['joint:aerial'] }],
    faults: {
      'dead:psu': { price: 72, say: ['The red light blinks twice and that\'s the whole show.'] }, 'dead:board': { price: 98, say: ['The picture is all lines and wrong colours.'] }, 'loose:ribbon': { price: 38, say: ['We hung it on the wall and now the news is green.'] }, 'dead:stripA': { price: 54, say: ['The top half is nearly black. Everybody has dark hair now.'] }, 'dead:stripB': { price: 54, say: ['The bottom of the screen is dark. I miss all the subtitles.'] },
      'dead:sound': { price: 36, say: ['There\'s a picture and no sound. I\'m learning to read lips.'] }, 'joint:aerial': { price: 48, say: ['No channels. The aerial plug got a knock when we moved it.'] },
    },
    finishes: [0x1d2022, 0x2f3437, 0xa9aaa5, 0x3b3330, 0x4a5256], tips: ['Dark in one half: one of the two light strips.', 'Odd colours: check the panel ribbon before you order a board.'],
  }),
};
export const GADGET_IDS = Object.keys(GADGETS) as GadgetId[];
export const isGadget = (id: string): id is GadgetId => id in GADGETS;
