/*
 * Redraws the face-down part of the deal. The public knowledge is which modules have appeared and that each block of
 * five holds one of each type; which of the other modules are in the deck at all is unknown, so they are drawn from
 * every module not yet seen. Assumes a deal with that block structure, as dealFromSeed makes.
 */
import type { Context } from './context.ts';
import { TYPES } from './deal.ts';
import { G_DECK_POS, G_ORDER } from './layout.ts';
import type { State } from './types.ts';

export function reshuffleUnseen(ctx: Context, s: State, random: (n: number) => number): void {
  const dealt = s[G_DECK_POS]!;
  const seen = new Set(s.subarray(G_ORDER, G_ORDER + dealt));
  const piles = Array.from({ length: TYPES }, (): number[] => []);
  ctx.config.modules.forEach((m, i) => {
    if (!seen.has(i)) piles[m.type]!.push(i);
  });
  const take = (list: number[]): number => {
    const i = random(list.length);
    const picked = list[i]!;
    list[i] = list[list.length - 1]!;
    list.pop();
    return picked;
  };

  let types: number[] = [];
  for (let at = dealt; at < ctx.deckSize; at++) {
    if (at === dealt || at % TYPES === 0) {
      const revealed = new Set<number>();
      for (let i = at - (at % TYPES); i < at; i++) revealed.add(ctx.moduleType[s[G_ORDER + i]!]!);
      types = [0, 1, 2, 3, 4].filter((type) => !revealed.has(type));
    }
    s[G_ORDER + at] = take(piles[take(types)]!);
  }
}
