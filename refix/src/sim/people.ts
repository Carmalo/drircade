export type Hair = 'short' | 'long' | 'bun' | 'bald' | 'curly';
export interface Look { skin: number; hair: number; style: Hair; top: number; legs: number; height: number; broad: number }
export type TraitId = 'easy' | 'rushed' | 'careful' | 'tight' | 'generous' | 'grumpy';
/** budget: how far above a fair price they go. patience: how far above that they still talk. */
export const TRAITS: Record<TraitId, { name: string; budget: number; patience: number; stars: number; pace: number }> = {
  easy: { name: 'Easygoing', budget: 1.12, patience: 1.25, stars: 0, pace: 1 },
  rushed: { name: 'In a hurry', budget: 1.24, patience: 1.08, stars: 0, pace: 0.85 },
  careful: { name: 'Careful', budget: 1.04, patience: 1.2, stars: -0.2, pace: 1.15 },
  tight: { name: 'Counting coins', budget: 0.92, patience: 1.45, stars: 0, pace: 1 },
  generous: { name: 'Generous', budget: 1.35, patience: 1.3, stars: 0.4, pace: 1 },
  grumpy: { name: 'Grumpy', budget: 1.02, patience: 1.06, stars: -0.5, pace: 1.05 },
};
const HELLO: Record<TraitId, string[]> = {
  easy: ['Hey, got a minute?', 'Hi there.'], rushed: ['Quick one, I\'m late.', 'Hi, I have five minutes.'], careful: ['Good day. I\'d like to be sure this is done properly.', 'Hello. I looked you up first.'],
  tight: ['Hi. Before anything, how much is this going to be?', 'Hello. Money\'s a bit short this month.'], generous: ['Hi! Everyone says you\'re the one to see.', 'Hello! I just want it working, whatever it takes.'], grumpy: ['Finally, a shop that\'s open.', 'Right. This thing again.'],
};
export const greet = (t: TraitId, r: () => number) => HELLO[t][Math.floor(r() * HELLO[t].length)];

const p = (name: string, skin: number, hair: number, style: Hair, top: number, legs: number, height: number, broad: number) => ({ name, look: { skin, hair, style, top, legs, height, broad } });
export const PEOPLE: { name: string; look: Look }[] = [
  p('Alex', 0xc99a78, 0x3a2a1e, 'short', 0x5b6f86, 0x2c3138, 1.76, 1), p('Marta', 0xd9ae8c, 0x5a3320, 'long', 0x8f4a3c, 0x2a2d33, 1.65, 0.88), p('Tiago', 0xb98662, 0x17120f, 'curly', 0x3d5a45, 0x4b4438, 1.8, 1.05),
  p('Inês', 0xe2bd9e, 0x1d1613, 'bun', 0xc7a14c, 0x33404e, 1.62, 0.86), p('Rui', 0xc59571, 0x6d6a66, 'short', 0x40464b, 0x25282b, 1.72, 1.12), p('Beatriz', 0x8a5a3c, 0x0f0c0b, 'curly', 0x7a8fa0, 0x2b2f3a, 1.68, 0.92),
  p('Nuno', 0xd2a27e, 0x2b1d14, 'bald', 0x6a5548, 0x32353a, 1.83, 1.1), p('Sofia', 0xdcb394, 0x8a5a2e, 'long', 0x4c7a78, 0x4a4f57, 1.7, 0.88), p('Hugo', 0x6f4630, 0x0d0b0a, 'short', 0xa8a294, 0x2a2d30, 1.85, 1.04),
  p('Carla', 0xcfa07d, 0x9a958f, 'bun', 0x5d4a66, 0x2e2f36, 1.6, 0.95), p('Miguel', 0xd7a988, 0x4a2f1c, 'curly', 0x2f4a66, 0x59503f, 1.77, 0.98), p('Leonor', 0xe5c2a6, 0xa8672f, 'long', 0xd0cdc4, 0x374452, 1.67, 0.85),
  p('Paulo', 0xbe8c68, 0x8b8781, 'bald', 0x505b4a, 0x2b2b2e, 1.7, 1.18), p('Joana', 0xa97450, 0x1a1210, 'bun', 0xb25f4a, 0x2d3440, 1.66, 0.9), p('Vasco', 0xd0a07c, 0x201812, 'short', 0x7f8a55, 0x3a3d42, 1.79, 1),
];
/** What each of them is like. The same person is the same at your counter and on their doorstep. */
const NATURE: Record<string, TraitId> = { Alex: 'easy', Marta: 'generous', Tiago: 'easy', Inês: 'careful', Rui: 'grumpy', Beatriz: 'rushed', Nuno: 'tight', Sofia: 'generous', Hugo: 'easy', Carla: 'careful', Miguel: 'rushed', Leonor: 'easy', Paulo: 'tight', Joana: 'generous', Vasco: 'grumpy' };
export const traitOf = (who: string): TraitId => NATURE[who] ?? 'easy';
