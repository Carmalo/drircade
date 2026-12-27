// Five parts, five levels each. `apply` changes the physics numbers.
export const PARTS = [
  {
    id: 'engine',
    name: 'Engine',
    does: 'More speed, more pull',
    apply: (p, n) => {
      p.top *= 1 + 0.026 * n;
      p.accel *= 1 + 0.06 * n;
    },
  },
  {
    id: 'tyres',
    name: 'Tyres',
    does: 'More grip',
    apply: (p, n) => {
      p.grip *= 1 + 0.045 * n;
      p.turn *= 1 + 0.02 * n;
      p.wet = 0.05 * n;
    },
  },
  {
    id: 'brakes',
    name: 'Brakes',
    does: 'Stops sooner',
    apply: (p, n) => {
      p.brake *= 1 + 0.12 * n;
    },
  },
  {
    id: 'nitro',
    name: 'Nitro',
    does: 'Bigger tank, fills faster',
    apply: (p, n) => {
      p.nitro *= 1 + 0.08 * n;
      p.tank *= 1 + 0.12 * n;
      p.charge *= 1 + 0.1 * n;
    },
  },
  {
    id: 'weight',
    name: 'Weight',
    does: 'Turns quicker, but easier to push',
    apply: (p, n) => {
      p.mass *= 1 - 0.045 * n;
      p.accel *= 1 + 0.025 * n;
      p.turn *= 1 + 0.03 * n;
    },
  },
];
export const MAX = 5;
export const cost = (vehicle, level) =>
  Math.round(((400 + vehicle.price * 0.045) * (1 + level * 0.75)) / 50) * 50; // price of going from `level` to `level + 1`
export function tuned(vehicle, ups = {}) {
  const p = { brake: 30, charge: 1, wet: 0, loose: 0, ...vehicle.phys };
  for (const u of PARTS) u.apply(p, ups[u.id] || 0);
  return p;
}
