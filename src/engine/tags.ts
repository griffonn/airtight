/** The phase before the turns: in seat order, everyone secretly puts tags 1-5 on the five slots. */
import { actionKind, actionPermutation, tagsAction } from './actions.ts';
import { SEAT, SLOTS, TAGS, type Rules } from './layout.ts';
import type { Random } from './rng.ts';
import { ActionKind, type Action } from './types.ts';

/** All 120 permutations of 1-5 in lexicographic order, five numbers each. */
const PERMUTATIONS: Int32Array = (() => {
  const all: number[] = [];
  const extend = (prefix: number[]) => {
    if (prefix.length === SLOTS) all.push(...prefix);
    else for (let tag = 1; tag <= SLOTS; tag++) if (!prefix.includes(tag)) extend([...prefix, tag]);
  };
  extend([]);
  return Int32Array.from(all);
})();
const CHOICES = PERMUTATIONS.length / SLOTS;

export function startTagging(s: Int32Array): void {
  clearTags(s);
  s[SEAT] = 0;
}

export function clearTags(s: Int32Array): void {
  s.fill(0, TAGS, TAGS + 4 * SLOTS);
}

export function legalTags(out: Int32Array): number {
  for (let i = 0; i < CHOICES; i++) out[i] = tagsAction(i);
  return CHOICES;
}

export const sampleTags = (random: Random): Action => tagsAction(random(CHOICES));

export const isLegalTags = (action: Action) =>
  actionKind(action) === ActionKind.Tags && actionPermutation(action) < CHOICES
  && action === tagsAction(actionPermutation(action));

/** Returns true when everyone has tagged and the turns can start. */
export function applyTags(rules: Rules, s: Int32Array, action: Action): boolean {
  const seat = s[SEAT]!;
  const from = actionPermutation(action) * SLOTS;
  for (let slot = 0; slot < SLOTS; slot++) s[TAGS + seat * SLOTS + slot] = PERMUTATIONS[from + slot]!;
  s[SEAT] = seat + 1;
  return seat + 1 === rules.players;
}
