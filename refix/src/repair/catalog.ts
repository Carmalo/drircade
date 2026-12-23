// Phones and everything else, seen from the shop: names, levels, spares, and the same questions asked of either.
import { DEVICES, MODELS, type ModelId } from './layout.ts';
import * as M from './model.ts';
import * as G from './gadget.ts';
import { GADGET_IDS, GADGETS, isGadget, type GadgetId, type GFault } from './gadgets.ts';

export type AnyModel = ModelId | GadgetId;
export type AnyFault = M.Fault | GFault;
export type AnyState = M.PhoneState | G.GadgetState;
export const ALL: AnyModel[] = [...MODELS, ...GADGET_IDS];
export { GADGET_IDS, isGadget };
export type { GadgetId };

export interface Info { brand: string; name: string; about: string; level: number; worth: number; noun: string; sealed: boolean }
const phone = (id: ModelId): Info => ({ ...DEVICES[id], noun: 'phone' });
const INFO = Object.fromEntries(ALL.map(id => [id, isGadget(id) ? { ...GADGETS[id], sealed: false } : phone(id)])) as Record<AnyModel, Info>;
export const info = (id: AnyModel) => INFO[id];
export const full = (id: AnyModel) => `${INFO[id].brand} ${INFO[id].name}`;
/** What to call it in a sentence. */
export const noun = (id: AnyModel) => INFO[id].noun;

const PHONE_PARTS: Record<M.SpareKind, [name: string, price: number]> = { port: ['Port assembly', 14], battery: ['Battery', 19], cover: ['Back cover', 16], speaker: ['Speaker housing', 11], screen: ['Screen', 34], camera: ['Camera module', 21], buzzer: ['Vibration motor', 7] };
/** Everything a supplier sells for it. */
export const sparesFor = (id: AnyModel): string[] => isGadget(id) ? GADGETS[id].kinds.filter(k => GADGETS[id].parts[k].price > 0) : M.SPARE_KINDS;
export const partName = (id: AnyModel, kind: string) => isGadget(id) ? GADGETS[id].parts[kind]?.name ?? kind : PHONE_PARTS[kind as M.SpareKind]?.[0] ?? kind;
export const partCost = (id: AnyModel, kind: string) => isGadget(id) ? GADGETS[id].parts[kind].price : PHONE_PARTS[kind as M.SpareKind][1] * (0.6 + DEVICES[id].worth * 0.4);

export const isGadgetState = (s: AnyState): s is G.GadgetState => 'gadget' in s;
export const newState = (faults: AnyFault[], model: AnyModel, stolen = false): AnyState => isGadget(model) ? G.newGadget(faults, model) : M.newPhone(faults as M.Fault[], model, stolen);
export const repaired = (s: AnyState) => isGadgetState(s) ? G.repaired(s) : M.repaired(s);
export const assemblyIssues = (s: AnyState) => isGadgetState(s) ? G.assemblyIssues(s) : M.assemblyIssues(s);
export const thirdParty = (s: AnyState) => isGadgetState(s) ? G.thirdParty(s) : M.thirdParty(s);
export const canCarry = (s: AnyState) => isGadgetState(s) ? G.canCarry(s) : M.canCarry(s);
export const nextHint = (s: AnyState, tested: boolean) => isGadgetState(s) ? G.nextHint(s, tested) : M.nextHint(s, tested);
export const suspects = (s: AnyState) => isGadgetState(s) ? G.suspects(s) : M.suspects(s);
export const settled = (s: AnyState): AnyState => isGadgetState(s) ? G.settle(s) : M.settle(s);
