// The people on the street: where they live, when they are in, and what they say when you ask for help.
import { abs, BROKE, FOODS, jobFor, pay, type FoodId, type Known, type Life } from './life.ts';
import { PEOPLE, traitOf, type TraitId } from './people.ts';

type Rnd = () => number;
/** work: out 8:30 to 18:00. late: sleeps in, works evenings. home: mostly in, early to bed. */
type Routine = 'work' | 'late' | 'home';
export const HOMES: Record<number, string[]> = { 14: ['Rui'], 10: ['Marta', 'Tiago'], 6: ['Carla'], 4: ['Beatriz', 'Hugo'], 2: ['Paulo'], 13: ['Inês', 'Nuno'], 11: ['Sofia'], 9: ['Miguel'], 7: ['Leonor', 'Alex'], 3: ['Joana', 'Vasco'] };
const ROUTINE: Record<string, Routine> = { Rui: 'home', Carla: 'home', Paulo: 'home', Sofia: 'home', Leonor: 'home', Hugo: 'late', Miguel: 'late' };
export const homeOf = (who: string) => Number(Object.keys(HOMES).find(n => HOMES[+n].includes(who)));

/** Same question, same answer: knocking twice doesn't roll the dice twice. */
function fixed(...k: (string | number)[]) {
  let h = 2166136261;
  for (const c of k.join('|')) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}
/** Nobody says "ten euros and zero cents". */
const coin = (n: number) => `€${Number.isInteger(n) ? n : n.toFixed(2)}`;
const pick = <T>(a: T[], r: Rnd) => a[Math.min(a.length - 1, Math.floor(r() * a.length))];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function whereabouts(who: string, day: number, minutes: number): 'in' | 'out' | 'asleep' {
  const m = minutes % 1440, late = minutes >= 1440, k = ROUTINE[who] ?? 'work', slot = Math.floor(minutes / 150);
  if (k === 'late') return !late && m < 11 * 60 ? 'asleep' : late || m >= 16 * 60 ? (late && m > 60 ? 'asleep' : 'out') : fixed(who, day, slot) < 0.2 ? 'out' : 'in';
  if (late || m >= (k === 'home' ? 22 : 23) * 60 || m < 7.5 * 60) return 'asleep';
  if (k === 'work' && m >= 510 && m < 1080) return fixed(who, day) < 0.12 ? 'in' : 'out'; // a day off now and then
  return fixed(who, day, slot) < (k === 'home' ? 0.18 : 0.12) ? 'out' : 'in';
}

export function known(l: Life, who: string): Known { return (l.town ??= {})[who] ??= { warmth: 0, owe: 0, due: 0 }; }
export const like = (l: Life, who: string, by: number) => { const k = known(l, who); k.warmth = clamp(k.warmth + by, -10, 10); };
const rep = (l: Life, by: number) => { l.rep.customer = clamp(l.rep.customer + by, 0, 100); };
function today(l: Life, day: number) { if (l.asks?.day !== day) l.asks = { day, n: 0, jobs: 0 }; return l.asks!; }
/** How many people you have asked today before the whole street knows. */
export const TALK_OF_THE_STREET = 8;
export const debts = (l: Life) => Object.entries(l.town ?? {}).filter(([, k]) => k.owe > 0);
const behind = (l: Life, day: number) => debts(l).some(([, k]) => day > k.due);

// --- knocking ---

export interface Knock { who: string | null; text: string; cross?: boolean }
/** Who comes to the door, if anyone. `outside` are the people you could see in the street right now. */
export function knock(l: Life, door: number, day: number, minutes: number, outside: Set<string>, r: Rnd = Math.random): Knock {
  const all = HOMES[door], now = abs(day, minutes), state = all.map(w => outside.has(w) ? 'out' : whereabouts(w, day, minutes));
  const home = all.filter((_, i) => state[i] === 'in'), log = (l.knocks ??= {}), last = log[door] ?? -1e9, again = now - last < 45;
  log[door] = now;
  if (!home.length) {
    const i = state.indexOf('asleep'), night = minutes >= 21.5 * 60;
    if (i < 0) return { who: null, text: again ? 'Still nobody home.' : pick(['Nobody answers. The lights are off.', 'A dog barks inside. Nobody comes.', 'No answer. There\'s post sticking out of the letterbox.', 'You wait a bit. Nobody\'s home.'], r) };
    if (!night) return { who: null, text: 'The shutters are down. Whoever lives here works nights and is asleep.' };
    like(l, all[i], again ? -3 : -1.5); rep(l, -0.4);
    return { who: null, cross: true, text: again ? 'A window flies open. "Knock once more and I\'m calling the police!"' : pick(['A light goes on upstairs. "Do you know what time it is?"', 'Someone shouts through the door. "We\'re asleep! Come back tomorrow!"'], r) };
  }
  // Whoever you owe money to is always glad to see you.
  const lender = home.find(w => known(l, w).owe > 0), who = lender ?? home[Math.floor(fixed(door, day, Math.floor(minutes / 60)) * home.length)], k = known(l, who);
  if (lender) return { who, text: '' };
  const hiding = k.warmth <= -4 || k.no === day || today(l, day).n >= TALK_OF_THE_STREET;
  if (hiding) {
    if (again) { like(l, who, -1); return { who: null, cross: true, text: pick(['"I saw you the first time. Please stop knocking."', 'A voice behind the door. "Not today. Go away."'], r) }; }
    return { who: null, text: today(l, day).n >= TALK_OF_THE_STREET ? 'You hear the TV go quiet. Word has got round that you\'re asking at every door.' : 'A curtain moves. They\'ve seen you, and nobody comes to the door.' };
  }
  if (!again && r() < 0.1) return { who: null, text: 'You hear a shower running. Maybe try again in a minute.' };
  return { who, text: '' };
}

// --- talking ---

export type Ask = 'money' | 'hungry' | 'borrow' | 'work' | 'story' | 'hello' | 'repay';
export type Place = 'door' | 'street';
export interface Reply {
  text: string; mood: number;
  /** What can be said next: thank or push, thank or grumble, carry on talking, or nothing. */
  then: 'refused' | 'given' | 'more' | 'over';
  money?: number; food?: FoodId;
}
export interface Now { day: number; minutes: number; place: Place }

const KIND: Record<TraitId, number> = { generous: 0.72, easy: 0.5, careful: 0.38, rushed: 0.3, tight: 0.14, grumpy: 0.12 };

/** Some people never break their stride. Null means they stop for you. */
export function brushOff(l: Life, who: string, n: Now, r: Rnd = Math.random): string | null {
  const k = known(l, who), t = traitOf(who);
  if (k.owe) return null;
  if (today(l, n.day).n >= TALK_OF_THE_STREET) return pick(['They see you coming and cross over.', '"You\'ve asked half the street. No."'], r);
  if (k.warmth <= -4) return '"Not you again." They walk on.';
  if (n.minutes >= 22.5 * 60 && k.warmth < 3) return 'It\'s late and dark. They keep their distance and walk faster.';
  if (k.warmth < 2 && r() < ({ rushed: 0.55, grumpy: 0.3, tight: 0.15 } as Partial<Record<TraitId, number>>)[t]!) return pick(['"Sorry, can\'t stop, I\'m late."', 'They shake their head without slowing down.', '"No, thanks." They think you\'re selling something.'], r);
  return null;
}

export function greeting(l: Life, who: string, n: Now, r: Rnd = Math.random): string {
  const k = known(l, who), t = traitOf(who);
  if (k.owe && n.day > k.due) return `You said day ${k.due}. Where's my ${coin(k.owe)}?`;
  if (k.owe) return `Hi. Is this about the ${coin(k.owe)}?`;
  if (n.place === 'door' && n.minutes >= 21 * 60) return pick(['It\'s a bit late, isn\'t it? What is it?', 'Has something happened? It\'s nearly bedtime.'], r);
  if (k.stars != null && k.stars <= 2) return 'You. My phone was never right after you had it.';
  if (k.warmth <= -2) return 'What now?';
  if (k.gave != null && n.day - k.gave <= 3) return 'Hello again. Are you managing all right?';
  if (k.stars != null && k.stars >= 4.5) return pick(['Ah, it\'s you! The phone still works like new.', 'My favourite repair person. What can I do for you?'], r);
  if (k.warmth >= 3) return pick(['Good to see you! Everything all right?', 'Hey, neighbour. Come to chat?'], r);
  return ({
    easy: ['Hi there. What\'s up?', 'Hello. Can I help?'], rushed: ['Yes? I\'ve got about a minute.', 'Hi, quick, I was on my way out.'], careful: ['Good day. Do I know you?', 'Yes? Who is it?'],
    tight: ['If you\'re selling something, I\'m not buying.', 'Yes?'], generous: ['Hello, dear. Are you all right?', 'Hi! You run the repair shop, don\'t you?'], grumpy: ['What?', 'If it\'s about the bins, talk to number 3.'],
  } as Record<TraitId, string[]>)[t][Math.floor(r() * 2)];
}

export function choices(l: Life, who: string, day: number): [Ask, string][] {
  const k = known(l, who), out: [Ask, string][] = [];
  if (k.owe) out.push(['repay', `Pay back ${coin(k.owe)}`]);
  out.push(['money', 'Ask for a few euros'], ['hungry', 'Say you\'re hungry']);
  if (!k.owe) out.push(['borrow', `Ask to borrow ${coin(lendable(l, who))}`]);
  out.push(['work', 'Offer to fix something'], ['story', 'Make up a story']);
  if (k.hello !== day) out.push(['hello', 'Just say hello']);
  return out;
}
const lendable = (l: Life, who: string) => { const k = known(l, who); return k.warmth >= 5 || (k.stars ?? 0) >= 4.5 ? 20 : 10; };

const NO: Record<TraitId, string[]> = {
  easy: ['Sorry, I\'ve got nothing on me.', 'Ah, not this time. It\'s the end of the month for me too.'],
  rushed: ['Sorry, I only carry a card.', 'Can\'t help, I really have to go.'],
  careful: ['I\'d rather not. I don\'t really know you.', 'I give to the food bank. They could help you too.'],
  tight: ['Do you know what my rent is?', 'Money? I was going to ask you.'],
  generous: ['Oh, I\'m sorry. I gave my last coins away this morning.', 'I wish I could, dear. Come by another day.'],
  grumpy: ['No.', 'I work for my money. Try it.'],
};
const YES: Record<TraitId, string[]> = {
  easy: ['Sure, here. We\'ve all had weeks like that.', 'I\'ve got a bit of change. Take it.'],
  rushed: ['Here, take this. I have to run.', 'Fine, it\'s all I\'ve got in my pocket.'],
  careful: ['All right. But spend it on something sensible.', 'I\'ll help this once.'],
  tight: ['Here. Don\'t tell anyone I did this.', 'It\'s not much. Coins are coins.'],
  generous: ['Of course. Please, take it, and look after yourself.', 'Here you go, dear. I mean it, eat something warm.'],
  grumpy: ['Take it and let me have some peace.', 'Hm. Here. Once.'],
};
const FED: FoodId[] = ['soup', 'sandwich', 'bread', 'apple', 'nata'];

/** Everything people weigh up before opening their wallet, apart from what you say. */
export function goodwill(l: Life, who: string, n: Now) {
  const k = known(l, who), a = today(l, n.day), odd = n.place === 'door' ? n.minutes < 9 * 60 || n.minutes >= 21 * 60 : n.minutes >= 21.5 * 60;
  return KIND[traitOf(who)] + k.warmth * 0.05 + (k.stars == null ? 0 : k.stars >= 4.5 ? 0.2 : k.stars <= 2.5 ? -0.35 : 0.05) - Math.max(0, a.n - 3) * 0.05 - (odd ? 0.25 : 0) + (l.rep.customer - 20) / 400;
}
function gift(l: Life, who: string, n: Now, r: Rnd) {
  const t = traitOf(who), k = known(l, who), size = (n.place === 'door' ? 3 + r() * 6 : 1 + r() * 3) * (t === 'generous' ? 1.6 : t === 'tight' || t === 'grumpy' ? 0.4 : 1) * (1 + Math.max(0, k.warmth) * 0.08);
  return Math.max(0.5, Math.round(size * 2) / 2);
}

export function ask(l: Life, who: string, what: Ask, n: Now, r: Rnd = Math.random): Reply {
  const k = known(l, who), t = traitOf(who), a = today(l, n.day), { day } = n;
  const no = (text: string, warm = 0, then: Reply['then'] = 'refused'): Reply => { k.no = day; like(l, who, warm); rep(l, -0.2); return { text, mood: warm < -1 ? -0.8 : -0.15, then }; };
  const yes = (text: string, money: number): Reply => { k.gave = day; pay(l, day, `From ${who}`, money); return { text, mood: 0.6, money, then: 'given' }; };

  if (what === 'hello') {
    k.hello = day; like(l, who, 1);
    return { text: ({ easy: 'Not bad, not bad. Nice of you to ask.', rushed: 'Good, busy, you know how it is. Got to go!', careful: 'Well, good day to you too. That\'s kind.', tight: 'Hello. That was free, right?', generous: 'Aren\'t you sweet. Pop by whenever you like.', grumpy: 'Hm. Hello.' } as Record<TraitId, string>)[t], mood: 0.5, then: 'more' };
  }
  if (what === 'repay') {
    if (l.money < k.owe) { like(l, who, day > k.due ? -1 : 0); return { text: day > k.due ? 'With what? You haven\'t got it. This is getting embarrassing.' : 'You don\'t have it yet, do you? You\'ve still got time.', mood: day > k.due ? -0.6 : 0, then: 'more' }; }
    const late = day > k.due; pay(l, day, `Paid back ${who}`, -k.owe); k.owe = 0; like(l, who, late ? 1 : 3); rep(l, late ? 0.5 : 1.5);
    return { text: late ? 'Finally. Thank you.' : 'On time, too! You can always come to me.', mood: late ? 0.2 : 0.9, then: 'more' };
  }

  a.n++;
  if (what === 'work') {
    if (a.jobs < 2 && (k.job == null || day - k.job >= 5) && k.warmth > -3 && (k.stars ?? 3) > 2 && fixed('phone', who, Math.floor(day / 3)) < 0.38 + l.rep.quality / 400) {
      a.jobs++; k.job = day; like(l, who, 1);
      const now = abs(day, n.minutes), soon = n.minutes < 17.5 * 60 && n.minutes >= 8 * 60, at = soon ? now + 20 + r() * 35 : abs(n.minutes < 8 * 60 ? day : day + 1, 510 + r() * 60);
      l.visits.push({ at, kind: 'new', job: jobFor(l, who, day, r) }); l.visits.sort((x, y) => x.at - y.at);
      return { text: soon ? 'Actually, yes! My phone\'s been playing up. I\'ll bring it to the shop in a bit, and I\'ll pay like anyone else.' : 'Actually, yes! My phone\'s been playing up. I\'ll bring it round in the morning.', mood: 0.8, then: 'over' };
    }
    like(l, who, 0.5); rep(l, 0.2);
    return { text: k.stars != null && k.stars <= 2 ? 'Let you near my phone again? No, thank you.' : pick(['Everything works right now, but I like that you asked. I\'ll remember it.', 'Nothing broken here. I\'ll send people your way though.'], r), mood: 0.3, then: 'more' };
  }

  // Things anyone would remember
  if (k.gave != null && day - k.gave < 4) return no(k.gave === day ? 'I already helped you today. That was it.' : `I helped you ${day - k.gave === 1 ? 'yesterday' : 'the other day'}. I can't keep doing this.`, -1.5, 'over');
  if (k.no === day) return no('I said no. Asking again won\'t change it.', -2, 'over');
  if (k.owe) return no(`You still owe me ${coin(k.owe)} and you want more?`, -2, 'over');
  if (k.stars != null && k.stars <= 2) return no('After what you did to my phone? You should be paying me.', -0.5, 'over');

  const luck = r(), will = goodwill(l, who, n), rich = l.money > 80 || l.tier > 0;
  if (what === 'borrow') {
    const sum = lendable(l, who);
    if (debts(l).length > 1) return no(`You already owe ${debts(l).map(([w]) => w).join(' and ')}. People talk, you know.`, -0.5);
    if (behind(l, day)) return no('I heard you still haven\'t paid someone back. So, no.', -0.5);
    if (luck >= will - 0.12 + (l.money < BROKE ? 0.08 : 0)) return no(pick(k.warmth < 1 && k.stars == null ? ['Lend money to someone I barely know? Sorry.', 'I don\'t lend to people I\'ve just met.'] : ['I don\'t like mixing money and neighbours.', 'I would, but I\'d need it back tomorrow myself.'], r));
    k.owe = sum; k.due = day + 3; pay(l, day, `Borrowed from ${who}`, sum);
    return { text: `All right, ${coin(sum)}. I want it back by day ${k.due}. ${n.place === 'door' ? 'You know where I live.' : `I'm at number ${homeOf(who)}.`}`, mood: 0.3, money: sum, then: 'given' };
  }
  if (what === 'story') {
    const caught = ({ careful: 0.75, grumpy: 0.7, tight: 0.65, rushed: 0.3, easy: 0.4, generous: 0.3 } as Record<TraitId, number>)[t] + (rich ? 0.25 : 0) + a.n * 0.02;
    if (r() < caught) { rep(l, -1); return no(pick(['Your wallet was stolen? You\'re holding it.', 'That\'s the same story someone told me last week. Goodbye.', 'The bus home? You live at number 12.'], r), -3, 'over'); }
    return luck < will + 0.25 ? yes(pick(['That\'s awful. Here, take this.', 'Oh no. Here, I hope it helps.'], r), Math.round(gift(l, who, n, r) * 1.5 * 2) / 2) : no(pick(['That sounds rough. I can\'t help though, sorry.', 'Have you told the police? They\'d know what to do.'], r));
  }
  if (what === 'hungry') {
    if (l.food > 60) return no(pick(['Hungry? You\'ve got crumbs on your shirt.', 'You look well fed to me.'], r), -1);
    if (luck >= will + (l.food < 30 ? 0.32 : 0.15)) return no(pick(['There\'s a food bank by the church. They\'re open tomorrow.', 'Sorry, I was about to go shopping myself.'], r));
    if (n.place === 'door' || r() < 0.35) {
      const id = pick(n.place === 'door' ? FED : ['apple', 'sandwich', 'nata'] as FoodId[], r); l.bag[id] = (l.bag[id] ?? 0) + 1; k.gave = day;
      return { text: n.place === 'door' ? `${l.food < 30 ? 'You do look pale. ' : ''}Wait there. Here, ${FOODS[id].name.toLowerCase()}. I don't give money, but nobody goes hungry on my street.` : `I was saving this for later, but you need it more. ${FOODS[id].name}, take it.`, mood: 0.7, food: id, then: 'given' };
    }
    return yes(l.food < 30 ? 'You do look pale. Go and get something to eat, now.' : 'Here. Get yourself something to eat.', gift(l, who, n, r) + 0.5);
  }
  // Asking straight out
  if (rich && luck > 0.08) return no(l.tier ? 'You own a whole repair shop with staff. Why are you asking me?' : 'Your shop\'s busy every time I walk past. You\'re doing better than me.', -1);
  return luck < will + (l.money < BROKE ? 0.08 : 0) ? yes(pick(YES[t], r), gift(l, who, n, r)) : no(pick(NO[t], r));
}

/** Good manners cost nothing. */
export function thank(l: Life, who: string, given: boolean) { like(l, who, given ? 1 : 0.5); }

/** Not taking no for an answer. */
export function push(l: Life, who: string, n: Now, r: Rnd = Math.random): Reply {
  const t = traitOf(who), k = known(l, who); today(l, n.day).n++;
  if (r() < ({ generous: 0.4, easy: 0.2, careful: 0.1, rushed: 0.25, tight: 0.04, grumpy: 0.02 } as Record<TraitId, number>)[t]) { k.gave = n.day; k.no = undefined; like(l, who, -1); pay(l, n.day, `From ${who}`, 1); return { text: t === 'rushed' ? 'Fine, a euro, just let me go.' : 'All right, all right. One euro.', mood: -0.1, money: 1, then: 'over' }; }
  like(l, who, -2.5); rep(l, -0.6);
  return { text: ({ generous: 'Please don\'t. You\'re making this hard for both of us.', easy: 'Mate. I said no.', careful: 'I\'d like you to leave now.', rushed: 'No! I\'m late because of you.', tight: 'Which part of no costs extra?', grumpy: n.place === 'door' ? 'Off my doorstep. Now.' : 'Get out of my way.' } as Record<TraitId, string>)[t], mood: -0.9, then: 'over' };
}

/** Complaining about what you were just given. */
export function grumble(l: Life, who: string, r: Reply, day: number): Reply {
  const t = traitOf(who), back = r.money && known(l, who).owe === 0 && t !== 'generous' && t !== 'easy' ? r.money : 0;
  like(l, who, -4); rep(l, -1);
  if (back) pay(l, day, `Given back to ${who}`, -back);
  return { text: back ? 'Not enough? Then give it back.' : 'Wow. You\'re welcome.', mood: -0.9, then: 'over' };
}

/** Overnight, people who are owed money lose patience and tell their friends. Returns who. */
export function overdue(l: Life, day: number): string[] {
  const late = debts(l).filter(([, k]) => day > k.due);
  for (const [who] of late) { like(l, who, -1.5); rep(l, -1.2); }
  // Everyone else slowly forgets
  for (const k of Object.values(l.town ?? {})) if (k.warmth < 0 && !k.owe) k.warmth = Math.min(0, k.warmth + 0.4);
  return late.map(([who]) => who);
}
export const everyone = PEOPLE.map(p => p.name);
