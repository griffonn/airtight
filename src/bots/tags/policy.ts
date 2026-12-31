/** How a bot puts its tags. Policies are interchangeable: they see the same things and return five tags. */
import { tagsAction, type Action, type Random, type State } from '../../engine/index.ts';
import type { Context } from '../bot.ts';
import type { Estimate } from '../estimate.ts';

export interface TagPolicy {
  readonly name: string;
  /** `seen` has the hidden parts blanked; the seat to act is engine.seat(seen). */
  choose(context: Context, seen: State, estimate: Estimate, random: Random): Action;
}

/** The action for tags 1-5 given per slot: the index among the permutations in lexicographic order. */
export function actionOfTags(tags: ArrayLike<number>): Action {
  let index = 0;
  for (let slot = 0; slot < 5; slot++) {
    let smaller = 0;
    for (let later = slot + 1; later < 5; later++) if (tags[later]! < tags[slot]!) smaller++;
    index = index * (5 - slot) + smaller;
  }
  return tagsAction(index);
}

/** Tags that rise with the key: the highest key gets 5. Equal keys are ordered at random. */
export function tagsByKey(key: ArrayLike<number>, random: Random): number[] {
  const tie = Array.from({ length: 5 }, () => random(1 << 30));
  const order = [0, 1, 2, 3, 4].sort((a, b) => (key[a]! === key[b]! ? tie[a]! - tie[b]! : key[a]! - key[b]!));
  const tags = [0, 0, 0, 0, 0];
  order.forEach((slot, rank) => (tags[slot] = rank + 1));
  return tags;
}
