// The business and the person running it. No rendering in here, so it can be tested alone.
import { DEVICES, MODELS } from '../repair/layout.ts';
import { ALL, assemblyIssues, full, GADGET_IDS, info, isGadget, noun, partCost, repaired, thirdParty, type AnyFault, type AnyModel, type AnyState, type GadgetId } from '../repair/catalog.ts';
import { faultsOf } from '../repair/gadget.ts';
import { GADGETS, type GFault } from '../repair/gadgets.ts';
import { grudges, isSoft, type Fault, type Grade, type SpareKind } from '../repair/model.ts';
import { newSkills, type SkillId } from './skills.ts';
import { greet, PEOPLE, traitOf, TRAITS, type Look, type TraitId } from './people.ts';

// --- food ---

export type FoodId = 'bread' | 'apple' | 'nata' | 'sandwich' | 'soup' | 'noodles' | 'chocolate' | 'water' | 'juice' | 'coffee';
export interface Food { name: string; price: number; food: number; drink: number; colour: string; drinkable?: boolean }
export const FOODS: Record<FoodId, Food> = {
  bread: { name: 'Bread rolls', price: 1.1, food: 24, drink: -4, colour: '#c08a4a' },
  apple: { name: 'Apple', price: 0.6, food: 9, drink: 6, colour: '#a8392f' },
  nata: { name: 'Custard tart', price: 1.3, food: 14, drink: 0, colour: '#d9a441' },
  sandwich: { name: 'Ham sandwich', price: 3.4, food: 42, drink: 0, colour: '#8fae6a' },
  soup: { name: 'Tomato soup', price: 2.2, food: 32, drink: 14, colour: '#b5452f' },
  noodles: { name: 'Cup noodles', price: 1.6, food: 30, drink: 4, colour: '#d07a35' },
  chocolate: { name: 'Chocolate bar', price: 1.5, food: 16, drink: -6, colour: '#4a3024' },
  water: { name: 'Water, 1.5 L', price: 0.7, food: 0, drink: 60, colour: '#7fb6cf', drinkable: true },
  juice: { name: 'Orange juice', price: 1.9, food: 6, drink: 38, colour: '#e09a2d', drinkable: true },
  coffee: { name: 'Iced coffee', price: 1.4, food: 3, drink: 22, colour: '#6d4a33', drinkable: true },
};
export const FOOD_IDS = Object.keys(FOODS) as FoodId[];

// --- parts and suppliers ---

export type SupplierId = 'halden' | 'quickbin';
export const SUPPLIERS: Record<SupplierId, { name: string; about: string; grade: Grade; price: number; minutes: number; post: number; dud: number }> = {
  halden: { name: 'Halden Components', about: 'Original parts, always good. Arrives in about two hours, €3.00 postage.', grade: 'original', price: 1, minutes: 120, post: 3, dud: 0 },
  quickbin: { name: 'Quickbin', about: 'Third-party parts for half the price, in an hour. Roughly one in seven is a dud, and customers mark you down a little.', grade: 'third-party', price: 0.52, minutes: 60, post: 0, dud: 0.14 },
};
export interface Stock { model: AnyModel; kind: string; grade: Grade; n: number }
export interface Want { model: AnyModel; kind: string; n: number }

export type GearId = 'driver' | 'pads' | 'heatgun' | 'panel' | 'coffee' | 'locker' | 'plant' | 'poster' | 'rug';
export const GEAR: Record<GearId, { name: string; price: number; about: string; level: number }> = {
  driver: { name: 'Precision driver', price: 55, level: 2, about: 'Hardened tip that grips better. The bit slips far less.' },
  pads: { name: 'Plastic pry cards', price: 24, level: 1, about: 'Clips, plugs and battery glue forgive a faster hand.' },
  heatgun: { name: 'Heat gun', price: 90, level: 5, about: 'Opens sealed glass phones. Without one, Ombra owners go elsewhere.' },
  panel: { name: 'LED ceiling panel', price: 70, level: 3, about: 'A brighter workshop, and people trust a bright shop. Customer reputation +4.' },
  coffee: { name: 'Coffee machine', price: 85, level: 3, about: 'A free cup every two hours, on the shelf over the desk.' },
  locker: { name: 'Delivery locker', price: 60, level: 4, about: 'Parts from both suppliers arrive 30 minutes sooner.' },
  plant: { name: 'Rubber plant', price: 18, level: 1, about: 'For the corner by the parts cabinet.' },
  poster: { name: 'Framed print', price: 14, level: 1, about: 'Goes over the intake shelf.' },
  rug: { name: 'Workshop rug', price: 32, level: 1, about: 'Warms up a concrete floor.' },
};

export interface Tier { name: string; price: number; level: number; rep: number; rent: number; queue: number; staff: number; visits: number; about: string }
export const TIERS: Tier[] = [
  { name: 'One-room workshop', price: 0, level: 1, rep: 0, rent: 12, queue: 2, staff: 0, visits: 0, about: 'One bench, one desk, one cabinet.' },
  { name: 'Two-room shop', price: 420, level: 4, rep: 20, rent: 24, queue: 4, staff: 1, visits: 1, about: 'Knock through to the room next door. A second bench, room for one technician, and more phones waiting.' },
  { name: 'Repair centre', price: 1500, level: 9, rep: 50, rent: 45, queue: 8, staff: 3, visits: 3, about: 'The whole ground floor. Four benches, up to three technicians and a waiting area.' },
];

// --- jobs and customers ---

export interface Job {
  id: number; who: string; look: Look; trait: TraitId; model: AnyModel; faults: AnyFault[]; tint: number;
  text: string; pay: number; due: number;
  /** Most they would agree to. Never shown. */
  budget: number;
  warranty?: boolean;
  /** Not theirs. The receipt check on the computer shows it. */
  stolen?: boolean;
  /** Who is on it: nobody yet, 'you', or a technician's name. */
  by?: string;
}
export interface Bill { base: number; lines: [string, number][]; total: number; stars: number }
export interface Visit { at: number; kind: 'new' | 'pickup'; job: Job; bill?: Bill }
export interface Order { parts: (Want & { grade: Grade })[]; gear: GearId[]; at: number }
export interface Line { day: number; text: string; amount: number }
export interface Tech { id: number; name: string; look: Look; trait: TraitId; skill: number; wage: number; done: number; left: number; job: Job | null }

/** What someone in town remembers about you. */
export interface Known {
  /** -10 can't stand you, 10 a friend. */
  warmth: number;
  owe: number; due: number;
  /** Days: last helped you, last refused you, last greeted, last brought you a phone. */
  gave?: number; no?: number; hello?: number; job?: number;
  /** How the last repair for them went. */
  stars?: number;
}

export interface Life {
  money: number; food: number; water: number;
  /** Still owed to the bank. */
  loan?: number;
  town?: Record<string, Known>;
  asks?: { day: number; n: number; jobs: number };
  /** When you last knocked at each house number. */
  knocks?: Record<number, number>;
  /** Minutes spent with a meter at zero. */
  empty: number;
  bag: Partial<Record<FoodId, number>>;
  basket: Partial<Record<FoodId, number>>;
  xp: number; points: number; skills: Record<SkillId, number>;
  rep: { customer: number; quality: number; business: number };
  tier: number; gear: GearId[]; staff: Tech[]; applicants: Tech[];
  job: Job | null; queue: Job[]; visits: Visit[]; nextId: number;
  orders: Order[]; stock: Stock[];
  ledger: Line[]; ratings: number[]; repairs: number; coffeeAt: number;
  /** People working here today, you included. More hands, more customers. */
  crew?: number;
}

export const FAINT_BILL = 25, WRITE_OFF = 40;
export const OPEN = 8 * 60, CLOSE = 21 * 60, BED = 19 * 60, COLLAPSE = 26 * 60, WAKE = 8 * 60;
export const abs = (day: number, minutes: number) => day * 1440 + minutes;
export const euro = (n: number) => `${n < 0 ? '-' : ''}€${Math.abs(n).toFixed(2)}`;
const cents = (n: number) => Math.round(n * 100) / 100;
const clamp = (v: number) => Math.max(0, Math.min(100, v));
type Rnd = () => number;
const pick = <T>(a: T[], r: Rnd) => a[Math.floor(r() * a.length)];

// --- levels ---

export const MAX_LEVEL = 20;
/** Total XP needed to reach a level. */
export const xpFor = (level: number) => Math.round(70 * (level - 1) ** 1.55);
export function level(l: Life) { let n = 1; while (n < MAX_LEVEL && l.xp >= xpFor(n + 1)) n++; return n; }
export function levelProgress(l: Life) { const n = level(l); return n >= MAX_LEVEL ? 1 : (l.xp - xpFor(n)) / (xpFor(n + 1) - xpFor(n)); }

/** Adds XP and returns the levels gained. */
export function earn(l: Life, xp: number): number[] {
  const from = level(l), up: number[] = [];
  l.xp += Math.round(xp);
  for (let n = from + 1; n <= level(l); n++) { up.push(n); l.points++; }
  return up;
}
export function unlocks(n: number): string[] {
  return [
    ...ALL.filter(m => info(m).level === n).map(m => `${full(m)} repairs`),
    ...(Object.keys(GEAR) as GearId[]).filter(g => GEAR[g].level === n).map(g => GEAR[g].name),
    ...TIERS.filter(t => t.level === n && t.price).map(t => `${t.name} upgrade`),
  ];
}

// --- making jobs ---

const COMPLAINT: Record<Fault, string[]> = {
  port: ['It only charges if I hold the cable at an angle. New cable, same thing.', 'Charging cuts in and out all night. I wake up to 30 percent.', 'Sometimes it charges, sometimes it doesn\'t. I\'ve tried different cables.'],
  battery: ['It dies at 40 percent, every single day.', 'It lasts about two hours now. It used to do a whole weekend.', 'The battery drops while I\'m looking at it.'],
  cover: ['I dropped it on the stairs. The screen is fine but the back is in pieces.', 'My kid sat on it. The back is cracked right across.'],
  speaker: ['There\'s no sound. Calls, music, nothing.', 'I keep missing calls because it never rings any more.'],
  'loose-battery': ['It just won\'t turn on. No lights, no buzz.', 'It went black out of nowhere and that was it.'],
  'loose-flex': ['It turns on, but plugging it in does nothing at all.', 'Zero charging. Not even slow.'],
  screen: ['The screen is smashed and half of it ignores my finger.', 'It fell face down. I keep cutting my thumb on the glass.'],
  camera: ['The camera is just black. Every app says the same.', 'I open the camera and nothing. My sister\'s wedding is on Saturday.'],
  buzzer: ['It doesn\'t vibrate any more. I miss everything in meetings.', 'No buzz at all, not for calls, not for alarms.'],
  lint: ['The cable falls out if I look at it. It never clicks in.', 'Charging comes and goes, and the plug feels loose.'],
  water: ['It went in the sink. I dried it in rice, and now it restarts all the time.', 'I got caught in the rain. It turns itself off every few minutes.'],
  virus: ['It keeps shouting that I\'ve won a toaster. I haven\'t entered anything.', 'Adverts on top of everything, even the calculator.'],
  full: ['It takes a minute to open a message, and it won\'t save photos any more.', 'It says the storage is full. I deleted three whole pictures.'],
  drain: ['The battery is empty by lunch. It started last week, out of nowhere.', 'It gets warm in my pocket and dies early. It\'s not even an old phone.'],
  bootloop: ['It shows the logo, goes black, shows the logo again. All day long.', 'I pulled the plug during an update. Now it never finishes starting.'],
  outdated: ['My bank app says the phone is too old. The phone is fine!', 'None of my apps will open. They all want some update.'],
  locked: ['I changed the passcode last night and now I can\'t remember it.', 'My kid played with it and now the code is wrong. I\'ve tried everything.'],
  silent: ['It never rings. I think the speaker is broken.', 'No sound since yesterday. My mother thinks I\'m ignoring her.'],
  airplane: ['No signal anywhere, not even at home. I think the antenna is gone.', 'Nobody can reach me, and I get no internet at all.'],
  dim: ['The screen has gone nearly black. I think it\'s dying.', 'I can only see it in a dark cupboard.'],
  jailbreak: ['I want to change the icons and the colours, and it won\'t let me. Can you jailbreak it?', 'Can you jailbreak this? I want my own apps on it. I know the risks.'],
};
const PHONE_PRICE: Record<Fault, number> = { port: 46, battery: 48, cover: 40, speaker: 42, 'loose-battery': 36, 'loose-flex': 36, screen: 82, camera: 56, buzzer: 38, lint: 20, water: 64, virus: 38, full: 24, drain: 28, bootloop: 46, outdated: 22, locked: 38, silent: 12, airplane: 12, dim: 12, jailbreak: 58 };
/** Software trouble on something that isn't a phone. */
const SOFT_SAY: Partial<Record<Fault, string[]>> = {
  virus: ['It opens windows by itself. Forty of them, all about winning a car.', 'My homework is gone and a skull wants money.'], full: ['It says there\'s no space left. I have eleven games and I need all of them.', 'Every time I save something it complains that the disk is full.'],
  outdated: ['It wants an update to start anything, and the update never works.', 'Nothing opens any more. It says the system is too old.'], bootloop: ['It shows the logo, restarts, shows the logo. I\'ve been watching it for an hour.', 'The power went out during an update. Now it never finishes starting.'],
  jailbreak: ['I want to run my own games on it. Can you jailbreak it? I know the risks.', 'Can you unlock it so I can change how everything looks?'],
};
const isPhoneFault = (f: AnyFault): f is Fault => !f.includes(':');
const complaints = (m: AnyModel, f: AnyFault) => !isPhoneFault(f) ? GADGETS[m as GadgetId].faults[f]?.say ?? ['It stopped working again.'] : isGadget(m) && SOFT_SAY[f] || COMPLAINT[f];
/** A fair price for one fault, before haggling. */
const priceOf = (m: AnyModel, f: AnyFault) => isPhoneFault(f) ? PHONE_PRICE[f] * (isGadget(m) ? 1 : info(m).worth) : GADGETS[m as GadgetId].faults[f]?.price ?? 20;
export const COMBOS: Fault[][] = [['port', 'battery'], ['cover', 'loose-battery'], ['speaker', 'battery'], ['port', 'speaker'], ['cover', 'battery'], ['screen', 'cover'], ['screen', 'camera'], ['water', 'speaker'], ['lint', 'full'], ['virus', 'full'], ['virus', 'drain'], ['outdated', 'full'], ['buzzer', 'silent'], ['battery', 'drain'], ['bootloop', 'port']];
const EASY: Fault[] = ['loose-battery', 'loose-flex'];
/** Nothing to buy for these. */
const NO_PART: Fault[] = [...EASY, 'lint', 'virus', 'full', 'drain', 'silent', 'airplane', 'dim'];
/** A flick of a switch, once you know which one. */
const TRIVIAL: Fault[] = ['silent', 'airplane', 'dim'];
/** Everything that can come through the door at a level. */
export function pool(lv: number): Fault[] {
  return ['port', 'port', 'battery', 'battery', 'cover', 'speaker', 'screen', 'screen', 'camera', 'buzzer', ...NO_PART, ...(lv >= 2 ? ['bootloop', 'outdated', 'locked', 'jailbreak', 'jailbreak', 'water'] as Fault[] : [])] as Fault[];
}

export type Question = 'when' | 'drop' | 'tried';
export const QUESTIONS: Record<Question, string> = { when: 'When did it start?', drop: 'Has it been dropped or opened before?', tried: 'What have you tried so far?' };
/** What the customer says when asked. A good question narrows it down, it never names the fault. */
export function answer(j: Job, q: Question, sharp: boolean): string {
  if (isGadget(j.model) && j.faults.some(f => !isPhoneFault(f))) return gadgetAnswer(j, q, sharp);
  const f = j.faults as Fault[], loose = f.some(x => x.startsWith('loose'));
  const has = (...x: Fault[]) => x.some(y => f.includes(y));
  if (has('screen')) return q === 'when' ? 'Exactly when it hit the floor.' : q === 'drop' ? 'Face down, on the only stone in the park.' : 'I put a plaster on it.';
  if (has('water')) return q === 'when' ? 'Right after it got wet.' : q === 'drop' ? 'Not dropped. Dropped in something, more like.' : 'Two days in a bag of rice. I also ate the rice.';
  if (has('locked')) return q === 'when' ? 'Since last night.' : q === 'drop' ? 'No, never.' : 'My birthday, my cat\'s birthday, 1234.';
  if (has('jailbreak')) return q === 'when' ? 'I\'ve wanted it since I bought it.' : q === 'drop' ? 'It\'s in perfect shape.' : 'I watched a video. Then I got scared.';
  if (has('bootloop')) return q === 'when' ? 'During an update.' : q === 'drop' ? 'No. It just sat there on the charger.' : 'I held every button there is.';
  if (has('virus')) return q === 'when' ? sharp ? 'Since I got a free game from a website.' : 'A few days.' : q === 'drop' ? 'No.' : 'I closed the adverts. They have brothers.';
  if (has('drain') && !has('battery')) return q === 'when' ? sharp ? 'Last Tuesday. I installed something that day, now that you ask.' : 'All of a sudden, last week.' : q === 'drop' ? 'No, it\'s been fine.' : 'I turned it off and on again.';
  if (has('full')) return q === 'when' ? 'It got slower and slower.' : q === 'drop' ? 'No.' : 'I deleted three photos. It didn\'t notice.';
  if (has('outdated')) return q === 'when' ? 'One app after another, this month.' : q === 'drop' ? 'No, I look after it.' : 'I press "later" on the update. Every day.';
  if (has('silent', 'airplane', 'dim')) return q === 'when' ? sharp ? 'After my nephew played with it.' : 'Yesterday.' : q === 'drop' ? 'No.' : 'I turned it off and on again.';
  if (has('camera', 'buzzer') && f.length === 1) return q === 'when' ? 'From one day to the next.' : q === 'drop' ? 'It has had a few falls, yes.' : 'I restarted it. Twice.';
  if (has('lint')) return q === 'when' ? 'Slowly, over the summer.' : q === 'drop' ? 'No. It lives in my pocket with everything else.' : 'I pushed the cable in harder.';
  if (q === 'when') return f.includes('battery') ? 'It got worse bit by bit, over months.' : f.includes('port') ? 'A few weeks. Every day it gets fussier about the cable.' : loose || f.includes('cover') ? 'All at once. One moment fine, the next not.' : 'It went quiet a few days ago.';
  if (q === 'drop') return f.includes('cover') ? 'Yes. Hard. You can see where.' : loose ? sharp ? 'It started right after another shop had it open. They were very quick about it.' : 'It might have had a knock, yes.' : f.includes('port') ? sharp ? 'No, but I charge it in the car and yank the cable a lot.' : 'Not really, no.' : 'No, it lives on my desk.';
  if (f.includes('port')) return 'Three cables and two chargers. If I press on the plug it wakes up.';
  if (f.includes('battery')) return sharp ? 'I turned everything off. It still gets warm and drains, and the back feels a bit swollen.' : 'I turned everything off and it still drains.';
  if (f.includes('speaker')) return 'The volume is all the way up. I restarted it twice.';
  if (f.includes('loose-battery')) return 'I left it on the charger overnight. Not a flicker.';
  if (f.includes('loose-flex')) return 'Every cable in the house. It doesn\'t even notice.';
  return 'Tape. It didn\'t help.';
}

function gadgetAnswer(j: Job, q: Question, sharp: boolean): string {
  const kind = j.faults[0].split(':')[0], one = (a: string[]) => a[j.id % a.length], n = noun(j.model);
  if (q === 'when') return kind === 'dirt' ? one(['It crept up on me. It was fine in spring.', 'Slowly. I got used to it, and then my neighbour asked.']) : kind === 'loose' ? sharp ? 'Right after I moved it. I may have dropped it a little.' : 'After I moved it.' : kind === 'joint' ? 'After somebody tripped over the cable.' : kind === 'dead' ? one(['From one day to the next.', 'On Sunday. Everything breaks on a Sunday.', 'Last week, in the middle of using it.']) : one(['A few days ago.', 'Since the last update, I think.']);
  if (q === 'drop') return kind === 'loose' ? one(['It had a bump on the stairs.', 'The car stopped quite suddenly, and it didn\'t.']) : kind === 'joint' ? 'It got pulled off the table by its own cable.' : kind === 'dirt' ? sharp ? 'Never opened. I didn\'t know you were supposed to clean them.' : 'No, never.' : one(['No. It just stands there.', `I look after my ${n}.`, 'My cousin had a look at it. He\'s a plumber.']);
  return kind === 'dead' ? one(['I hit it on the side. That works on the other one.', 'I tried another socket. Same thing.', 'I left it unplugged overnight.']) : kind === 'dirt' ? 'I blew into it. Really hard.' : kind === 'loose' ? 'I shook it. Something in there moves.' : kind === 'joint' ? sharp ? 'Tape, a clothes peg and a lot of patience. If I bend the plug, it works.' : 'Another cable. Twice.' : one(['I turned it off and on again.', 'I held every button there is.']);
}

function jobFrom(l: Life, model: AnyModel, faults: AnyFault[], day: number, r: Rnd, p = pick(PEOPLE, r)): Job {
  const trait = traitOf(p.name);
  const base = faults.reduce((a, f, i) => a + priceOf(model, f) * (i ? 0.75 : 1), 0) * (0.82 + l.rep.quality / 220) * (1 + l.skills.sales * 0.08);
  const stolen = faults.includes('locked') && r() < 0.22;
  return { id: l.nextId++, who: p.name, look: p.look, trait, model, faults, ...(stolen ? { stolen } : {}), tint: Math.floor(r() * 5), text: `${greet(trait, r)} ${faults.map(f => pick(complaints(model, f), r)).join(' ')}`, pay: Math.round(base), budget: Math.round(base * TRAITS[trait].budget * (0.94 + r() * 0.2)), due: day + (r() > 0.4 ? 1 : 2) };
}
export const models = (l: Life) => { const n = level(l); return MODELS.filter(m => DEVICES[m].level <= n && (!DEVICES[m].sealed || l.gear.includes('heatgun'))); };

/** Everything that isn't a phone and that people trust you with by now. */
export const gadgets = (l: Life) => { const n = level(l); return GADGET_IDS.filter(g => GADGETS[g].level <= n); };
/** Something to be wrong with it. `free` ones need no part. */
function gadgetFaults(l: Life, id: GadgetId, r: Rnd, free = false): AnyFault[] {
  const hard = faultsOf(id), easy = hard.filter(f => !f.startsWith('dead:')), g = GADGETS[id];
  if (free && easy.length) return [pick(easy, r)];
  const first: AnyFault = g.soft.length && r() < 0.24 ? pick(g.soft, r) : pick(hard, r), lv = level(l);
  if (r() >= Math.min(0.4, (lv - 1) * 0.06)) return [first];
  const second = pick(hard, r), same = (f: AnyFault) => f.split(':')[1];
  return second === first || same(second) === same(first) ? [first] : [first, second];
}

/** Someone you talked into bringing their phone round. */
export const jobFor = (l: Life, who: string, day: number, r: Rnd) => jobFrom(l, pick(models(l), r), [pick(pool(1), r)], day, r, PEOPLE.find(p => p.name === who));
function remember(l: Life, who: string, stars: number) { const k = (l.town ??= {})[who] ??= { warmth: 0, owe: 0, due: 0 }; k.stars = stars; k.warmth = Math.max(-10, Math.min(10, k.warmth + (stars - 3))); }

/** The day's customers, spread over opening hours. */
export function planDay(l: Life, day: number, r: Rnd = Math.random) {
  const n = Math.min(9, 3 + TIERS[l.tier].visits + l.skills.word + Math.floor(l.rep.customer / 34)) + ((l.crew ?? 1) - 1) * 2, can = models(l), lv = level(l);
  for (let i = 0; i < n; i++) {
    // The first one of the day never needs a part, so an empty wallet is not a dead end.
    const other = pick(gadgets(l), r);
    if (r() < 0.55) { l.visits.push({ at: abs(day, 495 + ((i + r() * 0.7) * 540) / n), kind: 'new', job: jobFrom(l, other, gadgetFaults(l, other, r, i === 0), day, r) }); continue; }
    const faults = i === 0 ? [pick(NO_PART, r)] : r() < Math.min(0.45, (lv - 1) * 0.07) ? pick(COMBOS, r) : [pick(pool(lv), r)];
    // Newer models turn up more often than the ones you have been fixing for weeks.
    const model = r() < 0.45 ? can[can.length - 1] : pick(can, r);
    l.visits.push({ at: abs(day, 495 + ((i + r() * 0.7) * 540) / n), kind: 'new', job: jobFrom(l, model, faults, day, r) });
  }
  l.visits.sort((a, b) => a.at - b.at);
  l.applicants = l.tier ? [0, 1, 2].map(() => technician(l, r)) : [];
}
function technician(l: Life, r: Rnd): Tech {
  const taken = new Set([...l.staff, ...l.applicants].map(t => t.name)), p = pick(PEOPLE.filter(q => !taken.has(q.name) && q.name !== 'Alex'), r), skill = Math.min(0.96, 0.5 + r() * 0.25 + level(l) * 0.012);
  return { id: l.nextId++, name: p.name, look: { ...p.look, top: 0x3f6d6a }, trait: traitOf(p.name), skill, wage: Math.round(12 + skill * 34), done: 0, left: 0, job: null };
}

export const alex = (id: number, day: number): Job => ({
  id, who: 'Alex', look: PEOPLE[0].look, trait: 'easy', model: 'x1', faults: ['port'], tint: 0, pay: 52, budget: 64, due: day + 1,
  text: 'Hi. My phone won\'t charge properly. Sometimes it charges, sometimes it doesn\'t. I\'ve tried different cables.',
});

export function newLife(): Life {
  const l: Life = {
    money: 40, food: 80, water: 75, empty: 0, bag: { water: 1, bread: 1 }, basket: {}, xp: 0, points: 0, skills: newSkills(),
    rep: { customer: 20, quality: 20, business: 10 }, tier: 0, gear: [], staff: [], applicants: [], job: null, queue: [], visits: [], nextId: 2,
    orders: [], stock: [{ model: 'x1', kind: 'port', grade: 'original', n: 1 }], ledger: [], ratings: [], repairs: 0, coffeeAt: 0,
  };
  planDay(l, 1);
  l.visits = l.visits.filter(v => v.at > abs(1, 560));
  l.visits.unshift({ at: abs(1, 481), kind: 'new', job: alex(1, 1) });
  return l;
}

// --- money ---

export function pay(l: Life, day: number, text: string, amount: number) {
  l.money = cents(l.money + amount);
  l.ledger.push({ day, text, amount: cents(amount) });
  if (l.ledger.length > 90) l.ledger.shift();
}
export const BROKE = 15, LOAN_TO = 50, LOAN_CUT = 0.3;
/** A free loan whenever the wallet can't cover a part and a meal, so there is always a way back. */
export const canBorrow = (l: Life) => l.money < BROKE;
export function borrow(l: Life, day: number) {
  if (!canBorrow(l)) return 0;
  const n = cents(LOAN_TO - l.money);
  pay(l, day, 'Bank loan', n); l.loan = cents((l.loan ?? 0) + n);
  return n;
}
export const rent = (l: Life) => TIERS[l.tier].rent;
export const wages = (l: Life) => Math.round(l.staff.reduce((a, t) => a + t.wage, 0) * (1 - l.skills.payroll * 0.08));
export const rating = (l: Life) => l.ratings.length ? l.ratings.reduce((a, b) => a + b, 0) / l.ratings.length : 0;

// --- staying alive ---

/** Returns true when the player passes out. */
export function live(l: Life, minutes: number) {
  l.food = Math.max(0, l.food - (minutes * 100) / 900);
  l.water = Math.max(0, l.water - (minutes * 100) / 660);
  l.empty = l.food <= 0 || l.water <= 0 ? l.empty + minutes : 0;
  return l.empty > 90;
}
/** 0 steady, 1 badly shaking. */
export const shake = (l: Life) => Math.max(0, Math.min(1, (25 - Math.min(l.food, l.water)) / 25));

export function eat(l: Life, id: FoodId) {
  if (!l.bag[id]) return false;
  if (!--l.bag[id]!) delete l.bag[id];
  const f = FOODS[id];
  l.food = Math.min(100, l.food + f.food); l.water = clamp(l.water + f.drink); l.empty = 0;
  return true;
}
export const count = (b: Partial<Record<string, number>>) => Object.values(b).reduce<number>((a, n) => a + (n ?? 0), 0);
export const basketTotal = (l: Life) => cents(FOOD_IDS.reduce((a, id) => a + (l.basket[id] ?? 0) * FOODS[id].price, 0));
export function checkout(l: Life, day: number): string | null {
  const t = basketTotal(l);
  if (!count(l.basket)) return 'Your basket is empty.';
  if (t > l.money) return `That's ${euro(t)} and you have ${euro(l.money)}. Put something back.`;
  pay(l, day, 'Groceries', -t);
  for (const id of FOOD_IDS) if (l.basket[id]) l.bag[id] = (l.bag[id] ?? 0) + l.basket[id]!;
  l.basket = {};
  return null;
}

// --- stock and orders ---

export function partPrice(l: Life, w: { model: AnyModel; kind: string }, s: SupplierId) {
  return Math.round(partCost(w.model, w.kind) * SUPPLIERS[s].price * (1 - l.skills.terms * 0.06) * 10) / 10;
}
export function orderCost(l: Life, wants: Want[], s: SupplierId) {
  return wants.length ? cents(wants.reduce((a, w) => a + partPrice(l, w, s) * w.n, 0) + SUPPLIERS[s].post) : 0;
}
const arrive = (day: number, minutes: number, wait: number) => minutes + wait > 20 * 60 ? abs(day + 1, 8 * 60 + 20) : abs(day, minutes + wait);
export function orderParts(l: Life, day: number, minutes: number, wants: Want[], s: SupplierId): string | null {
  const cost = orderCost(l, wants, s), sup = SUPPLIERS[s];
  if (!wants.length) return 'Nothing in the order.';
  if (cost > l.money) return `That's ${euro(cost)} and you have ${euro(l.money)}.`;
  pay(l, day, `Parts, ${sup.name}`, -cost);
  const wait = Math.max(15, sup.minutes - (l.gear.includes('locker') ? 30 : 0) - l.skills.express * 15);
  l.orders.push({ parts: wants.map(w => ({ ...w, grade: sup.grade })), gear: [], at: arrive(day, minutes, wait) });
  return null;
}
export function buyGear(l: Life, day: number, minutes: number, id: GearId): string | null {
  const g = GEAR[id];
  if (level(l) < g.level) return `Needs level ${g.level}.`;
  if (g.price > l.money) return `That's ${euro(g.price)} and you have ${euro(l.money)}.`;
  pay(l, day, g.name, -g.price);
  l.orders.push({ parts: [], gear: [id], at: arrive(day, minutes, 90) });
  return null;
}
export function arrivals(l: Life, day: number, minutes: number) {
  const now = abs(day, minutes), here = l.orders.filter(o => o.at <= now);
  l.orders = l.orders.filter(o => o.at > now);
  return here;
}
export function addStock(l: Life, model: AnyModel, kind: string, grade: Grade, n: number) {
  const s = l.stock.find(q => q.model === model && q.kind === kind && q.grade === grade);
  if (s) s.n += n; else l.stock.push({ model, kind, grade, n });
  l.stock = l.stock.filter(q => q.n > 0);
}
export const inStock = (l: Life, model: AnyModel, kind: string) => l.stock.filter(s => s.model === model && s.kind === kind).reduce((a, s) => a + s.n, 0);
export const kindTotal = (l: Life, kind: string) => l.stock.filter(s => s.kind === kind).reduce((a, s) => a + s.n, 0);
export function unpack(l: Life, o: Order) {
  for (const p of o.parts) addStock(l, p.model, p.kind, p.grade, p.n);
  for (const g of o.gear) if (!l.gear.includes(g)) { l.gear.push(g); if (g === 'panel') l.rep.customer = clamp(l.rep.customer + 4); }
}
export const isDud = (grade: Grade, r: Rnd = Math.random) => grade === 'third-party' && r() < SUPPLIERS.quickbin.dud;

// --- taking and finishing work ---

export type Quote = 'low' | 'fair' | 'high';
export const quotes = (j: Job): Record<Quote, number> => ({ low: Math.round(j.pay * 0.82), fair: j.pay, high: Math.round(j.pay * 1.22) });
/** Null means they accept. Otherwise their counter-offer, or 0 if they walk out. */
export function haggle(j: Job, ask: number): number | null {
  if (ask <= j.budget) return null;
  return ask <= j.budget * TRAITS[j.trait].patience ? j.budget : 0;
}
export const room = (l: Life) => l.queue.length + (l.job ? 1 : 0) < TIERS[l.tier].queue;
export function accept(l: Life, j: Job, price: number) {
  j.pay = price;
  if (!l.job) { l.job = j; j.by = 'you'; } else l.queue.push(j);
  l.rep.customer = clamp(l.rep.customer + 0.4);
}
export function turnAway(l: Life, waited = false) { l.rep.customer = clamp(l.rep.customer - (waited ? 1.6 : 0.5)); }
export function nextJob(l: Life, id?: number): Job | null {
  if (l.job) return null;
  const i = id == null ? 0 : l.queue.findIndex(j => j.id === id), j = l.queue[i];
  if (!j) return null;
  l.queue.splice(i, 1); l.job = j; j.by = 'you';
  return j;
}

function finishBill(base: number, lines: [string, number][], stars: number): Bill {
  return { base, lines, total: base ? Math.max(5, base + lines.reduce((a, x) => a + x[1], 0)) : 0, stars: Math.max(1, Math.min(5, Math.round(stars * 2) / 2)) };
}
/** What the customer owes for the phone as it is, or null if it isn't fixed. */
export function bill(l: Life, j: Job, s: AnyState, day: number): Bill | null {
  if (!repaired(s)) return null;
  const lines: [string, number][] = [], issues = assemblyIssues(s), base = j.pay, third = thirdParty(s);
  let stars = 5 + TRAITS[j.trait].stars;
  for (const i of issues) { lines.push([i, -Math.round(base * 0.08)]); stars -= 0.7; }
  if (third) { lines.push(['Third-party part', -Math.round(base * 0.05)]); stars -= 0.4; }
  if (day > j.due) { lines.push(['Late', -Math.round(base * 0.2)]); stars -= 1; }
  const sore = grudges(s.soft);
  for (const [t, share, n] of sore) { lines.push([t, -Math.round(base * share)]); stars -= n; }
  if (j.faults.includes('virus') && s.soft.shield) { lines.push(['Left with an antivirus', Math.round(base * 0.1)]); stars += 0.5; }
  if (!issues.length && !sore.length && !s.mistakes.length && base) lines.push(['Tip for clean work', Math.round(base * (0.1 + l.skills.clean * 0.05))]);
  return finishBill(base, lines, stars);
}
/** The phone is done and the customer has been told. They turn up shortly. */
export function ready(l: Life, j: Job, b: Bill, now: number, r: Rnd = Math.random) {
  l.visits.push({ at: now + 3 + r() * 5, kind: 'pickup', job: j, bill: b });
  l.visits.sort((a, c) => a.at - c.at);
}
/** What rattles loose after a sloppy repair. */
function comeback(m: AnyModel, r: Rnd): AnyFault[] {
  if (!isGadget(m)) return [pick(EASY, r)];
  const g = GADGETS[m], own = g.kinds.filter(k => g.parts[k].plug && g.checks.some(c => c.needs.includes(k)));
  return [`loose:${pick(own, r)}` as GFault];
}
export interface Paid { xp: number; parts: [string, number][] }
export function settle(l: Life, j: Job, b: Bill, day: number, r: Rnd = Math.random): Paid {
  if (b.total) pay(l, day, `${full(j.model)} for ${j.who}`, b.total);
  if (l.loan && b.total) { const back = Math.min(l.loan, cents(b.total * LOAN_CUT)); pay(l, day, 'Loan repayment', -back); l.loan = cents(l.loan - back); }
  l.ratings.push(b.stars); if (l.ratings.length > 20) l.ratings.shift();
  l.repairs++; remember(l, j.who, b.stars);
  const up = b.stars - 3, marked = b.lines.some(x => x[1] < 0), mine = !j.by || j.by === 'you';
  l.rep.customer = clamp(l.rep.customer + up * 1.6); l.rep.quality = clamp(l.rep.quality + (up - (marked ? 0.6 : 0)) * 1.5); l.rep.business = clamp(l.rep.business + 1.1 + (j.warranty ? 1 : 0));
  // Sloppy work comes back.
  if (!j.warranty && b.lines.some(x => /loose|missing|gap|clip/.test(x[0])) && r() < 0.55) l.visits.push({ at: abs(day + 2, 520 + r() * 400), kind: 'new', job: { ...j, id: l.nextId++, faults: comeback(j.model, r), pay: 0, budget: 0, due: day + 3, warranty: true, by: undefined, text: 'I was here two days ago. It rattled, and now it has stopped again. This should be covered.' } });
  const parts: [string, number][] = [['Repair done', (24 + j.faults.length * 10) * info(j.model).worth * (j.faults.every(f => TRIVIAL.includes(f as Fault)) ? 0.4 : j.faults.every(f => isSoft(f as Fault)) ? 0.75 : 1)], [`Rated ${b.stars.toFixed(1)}`, b.stars * 4]];
  if (!marked) parts.push(['Clean work', 12]);
  if (j.warranty) parts.push(['Warranty honoured', 10]);
  for (const p of parts) p[1] = Math.round(p[1] * (mine ? 1 : 0.4));
  return { xp: parts.reduce((a, p) => a + p[1], 0), parts };
}
/** A stolen phone goes back to its real owner. Honest work pays a little, and people hear about it. */
export const REWARD = 25;
export function handIn(l: Life, day: number) {
  const j = l.job; if (!j?.stolen) return false;
  pay(l, day, 'Finder\'s reward, stolen phone', REWARD); l.rep.business = clamp(l.rep.business + 6); l.rep.customer = clamp(l.rep.customer + 3);
  const k = (l.town ??= {})[j.who] ??= { warmth: 0, owe: 0, due: 0 }; k.warmth = Math.max(-10, k.warmth - 4);
  l.job = null; return true;
}
export function writeOff(l: Life, day: number) {
  pay(l, day, `Compensation to ${l.job!.who}`, -Math.round(WRITE_OFF * info(l.job!.model).worth));
  remember(l, l.job!.who, 1); l.ratings.push(1); l.rep.customer = clamp(l.rep.customer - 5); l.rep.quality = clamp(l.rep.quality - 5); l.job = null;
}

// --- shop and staff ---

export function upgradeBlock(l: Life): string | null {
  const t = TIERS[l.tier + 1];
  if (!t) return 'This is as big as the building gets.';
  if (level(l) < t.level) return `Needs level ${t.level}. You are level ${level(l)}.`;
  if (l.rep.business < t.rep) return `The landlord wants a business reputation of ${t.rep}. Yours is ${Math.round(l.rep.business)}.`;
  if (l.money < t.price) return `Costs ${euro(t.price)}. You have ${euro(l.money)}.`;
  return null;
}
export function upgrade(l: Life, day: number, r: Rnd = Math.random) {
  if (upgradeBlock(l)) return false;
  l.tier++; pay(l, day, TIERS[l.tier].name, -TIERS[l.tier].price); l.rep.business = clamp(l.rep.business + 6);
  l.applicants = []; for (let i = 0; i < 3; i++) l.applicants.push(technician(l, r));
  return true;
}
export function hire(l: Life, id: number): string | null {
  if (l.staff.length >= TIERS[l.tier].staff) return 'No free bench. Upgrade the shop first.';
  const t = l.applicants.find(a => a.id === id);
  if (!t) return 'They took another job.';
  l.applicants = l.applicants.filter(a => a !== t); l.staff.push(t); l.rep.business = clamp(l.rep.business + 2);
  return null;
}
export function dismiss(l: Life, id: number) {
  const t = l.staff.find(s => s.id === id);
  if (!t) return;
  if (t.job) { t.job.by = undefined; l.queue.unshift(t.job); }
  l.staff = l.staff.filter(s => s !== t);
}

const PHONE_SPARE: Partial<Record<Fault, SpareKind>> = { port: 'port', battery: 'battery', cover: 'cover', speaker: 'speaker', screen: 'screen', camera: 'camera', buzzer: 'buzzer' };
const spareFor = (f: AnyFault): string | undefined => isPhoneFault(f) ? PHONE_SPARE[f] : f.startsWith('dead:') ? f.slice(5) : undefined;
/** Technicians work through the queue from 8:30 to 18:00. Returns what they finished. */
export function work(l: Life, day: number, minutes: number, dt: number, r: Rnd = Math.random) {
  const out: { tech: Tech; job: Job; bill: Bill }[] = [];
  if (minutes < 510 || minutes > 1080) return out;
  for (const t of l.staff) {
    if (!t.job) {
      const n = l.queue.findIndex(q => !q.stolen); // they leave the odd ones for you to look at
      if (n < 0) continue;
      const j = l.queue.splice(n, 1)[0];
      j.by = t.name; t.job = j;
      t.left = (95 + 55 * j.faults.length) * (0.7 + info(j.model).worth * 0.3) * (1.5 - t.skill * 0.7) * (1 - l.skills.schedule * 0.12) * TRAITS[t.trait].pace;
      for (const f of j.faults) { // parts come off your shelf, or get bought in at a premium
        const kind = spareFor(f);
        if (!kind) continue;
        const s = l.stock.find(q => q.model === j.model && q.kind === kind);
        if (s) addStock(l, s.model, s.kind, s.grade, -1); else pay(l, day, `Rush part, ${full(j.model)}`, -Math.round(partPrice(l, { model: j.model, kind }, 'halden') * 1.3));
      }
    }
    t.left -= dt;
    if (t.left > 0) continue;
    const j = t.job, good = Math.min(0.99, t.skill + l.skills.training * 0.05), lines: [string, number][] = [];
    let stars = 5 + TRAITS[j.trait].stars;
    if (r() > good) { lines.push(['1 screw loose', -Math.round(j.pay * 0.08)]); stars -= 0.8; }
    if (r() > good) stars -= 0.6;
    if (day > j.due) { lines.push(['Late', -Math.round(j.pay * 0.2)]); stars -= 1; }
    t.job = null; t.done++; t.skill = Math.min(0.98, t.skill + 0.008);
    out.push({ tech: t, job: j, bill: finishBill(j.pay, lines, stars) });
  }
  return out;
}

/** A night's sleep, or a night at the clinic. */
export function rest(l: Life, fainted: boolean) {
  l.basket = {};
  if (fainted) { l.food = 45; l.water = 50; } else { l.food = Math.max(12, l.food - 16); l.water = Math.max(12, l.water - 18); }
  l.empty = 0;
}
/** A friend turned up to help: word gets round, and two more people look in today. */
export function extraHands(l: Life, day: number, minutes: number, r: Rnd = Math.random) {
  if (minutes > 16 * 60) return;
  for (let i = 0; i < 2; i++) { const id = r() < 0.6 ? pick(gadgets(l), r) : pick(models(l), r); l.visits.push({ at: abs(day, minutes + 8 + i * 25 + r() * 60), kind: 'new', job: jobFrom(l, id, isGadget(id) ? gadgetFaults(l, id, r, !i) : [pick(pool(level(l)), r)], day, r) }); }
  l.visits.sort((a, b) => a.at - b.at);
}

/** Bed or collapse. Returns the day's money lines, rent and wages included. */
export function endDay(l: Life, day: number, fainted: boolean, r: Rnd = Math.random): Line[] {
  const clinic = Math.min(FAINT_BILL, Math.max(0, l.money)); // they never charge what you haven't got
  if (fainted && clinic) pay(l, day, 'Clinic visit', -clinic);
  pay(l, day, 'Rent and power', -rent(l));
  if (l.staff.length) pay(l, day, 'Wages', -wages(l));
  // Anyone you never served gave up. Finished phones get collected in the morning.
  const lost = l.visits.filter(v => v.kind === 'new' && v.at < abs(day + 1, 0));
  for (const v of lost) turnAway(l, !!v);
  l.visits = l.visits.filter(v => !lost.includes(v));
  for (const v of l.visits) if (v.kind === 'pickup' && v.at < abs(day + 1, 490)) v.at = abs(day + 1, 490 + r() * 60);
  const lines = l.ledger.filter(x => x.day === day);
  rest(l, fainted); l.coffeeAt = 0;
  planDay(l, day + 1, r);
  return lines;
}
