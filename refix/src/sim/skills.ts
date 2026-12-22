export type SkillId = 'steady' | 'pry' | 'clean' | 'reader' | 'finder' | 'ask' | 'sales' | 'terms' | 'word' | 'schedule' | 'training' | 'payroll' | 'unpack' | 'express' | 'restock';
export interface Skill { name: string; about: string; max: number; level: number; needs?: SkillId }

export const SKILLS: Record<SkillId, Skill> = {
  steady: { name: 'Steady hands', about: 'The bit needs less pressure before it grips.', max: 3, level: 1 },
  pry: { name: 'Light touch', about: 'Clips, plugs and glue forgive a faster pull.', max: 3, level: 2, needs: 'steady' },
  clean: { name: 'Clean work', about: 'Tips for flawless repairs go up 5% of the bill.', max: 3, level: 4, needs: 'pry' },
  reader: { name: 'Fast reader', about: 'Bench tests finish quicker.', max: 2, level: 1 },
  finder: { name: 'Fault finder', about: 'Bench tests list what could cause the reading.', max: 1, level: 3, needs: 'reader' },
  ask: { name: 'Good questions', about: 'Customers give sharper answers, and asking earns double XP.', max: 1, level: 2 },
  sales: { name: 'Salesmanship', about: 'Repairs are worth 8% more.', max: 3, level: 2 },
  terms: { name: 'Supplier terms', about: 'Parts cost 6% less.', max: 3, level: 3 },
  word: { name: 'Word of mouth', about: 'One more customer a day.', max: 2, level: 5, needs: 'sales' },
  schedule: { name: 'Scheduling', about: 'Technicians finish 12% sooner.', max: 3, level: 4 },
  training: { name: 'Training', about: 'Technicians make fewer mistakes.', max: 3, level: 5, needs: 'schedule' },
  payroll: { name: 'Payroll', about: 'Wages cost 8% less.', max: 2, level: 6, needs: 'schedule' },
  unpack: { name: 'Goods-in', about: 'Deliveries go straight into the cabinet.', max: 1, level: 3 },
  express: { name: 'Express account', about: 'Parts arrive 15 minutes sooner.', max: 3, level: 4, needs: 'unpack' },
  restock: { name: 'Auto restock', about: 'Taking the last of a part orders another from the same supplier.', max: 1, level: 6, needs: 'unpack' },
};
export const TREES: { name: string; skills: SkillId[] }[] = [
  { name: 'Repair', skills: ['steady', 'pry', 'clean'] },
  { name: 'Diagnostics', skills: ['reader', 'finder', 'ask'] },
  { name: 'Business', skills: ['sales', 'terms', 'word'] },
  { name: 'Management', skills: ['schedule', 'training', 'payroll'] },
  { name: 'Automation', skills: ['unpack', 'express', 'restock'] },
];
export const newSkills = () => Object.fromEntries(Object.keys(SKILLS).map(k => [k, 0])) as Record<SkillId, number>;

/** Why a skill can't be learned right now, or null if it can. */
export function learnBlock(own: Record<SkillId, number>, points: number, level: number, id: SkillId): string | null {
  const s = SKILLS[id];
  if (own[id] >= s.max) return 'Learned';
  if (level < s.level) return `Level ${s.level}`;
  if (s.needs && !own[s.needs]) return `Needs ${SKILLS[s.needs].name}`;
  return points < 1 ? 'No points' : null;
}
