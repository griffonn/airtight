/** The random part of the setup, and re-drawing the part of it nobody has seen. */
import { DECK, DECK_POSITION, SLOTS, type Rules } from './layout.ts';
import { createRandom, type Random } from './rng.ts';
import type { Config, Contract, DealFromSeed, ModuleType } from './types.ts';

const TYPES: readonly ModuleType[] = [0, 1, 2, 3, 4];

function shuffle<T>(items: T[], random: Random): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [items[i], items[j]] = [items[j]!, items[i]!];
  }
  return items;
}

/**
 * Fills order[at + from .. at + size) from the modules not among the first `from`, one of each type per block of five.
 */
function drawDeck(config: Config, order: Int32Array | number[], at: number, from: number, size: number, random: Random): void {
  const used = new Set<number>();
  for (let i = 0; i < from; i++) used.add(order[at + i]!);
  const pools = TYPES.map((type) =>
    config.modules.flatMap((m, index) => (m.type === type && !used.has(index) ? [index] : [])));
  let types: ModuleType[] = [];
  for (let i = from; i < size; i++) {
    if (i === from || i % 5 === 0) {
      const inBlock = new Set<ModuleType>();
      for (let j = i - (i % 5); j < i; j++) inBlock.add(config.modules[order[at + j]!]!.type);
      types = shuffle(TYPES.filter((type) => !inBlock.has(type)), random);
    }
    const pool = pools[types.pop()!]!;
    const pick = random(pool.length);
    order[at + i] = pool[pick]!;
    pool[pick] = pool[pool.length - 1]!;
    pool.pop();
  }
}

export const dealFromSeed: DealFromSeed = (config, seed) => {
  const size = SLOTS + config.deckPerPlayer * config.players;
  const order = new Array<number>(size);
  drawDeck(config, order, 0, 0, size, createRandom(seed, 0));
  return {
    order,
    contracts: shuffle<Contract>([0, 1, 2, 3, 4], createRandom(seed, 1)).slice(0, 3),
    demand: shuffle([...TYPES], createRandom(seed, 2)).slice(0, 2),
    startSeat: createRandom(seed, 3)(config.players),
  };
};

/** The unseen cards are drawn again from every module not seen yet, so nothing about the real ones leaks. */
export function reshuffleUnseenDeck(rules: Rules, s: Int32Array, random: Random): void {
  drawDeck(rules.config, s, DECK, s[DECK_POSITION]!, rules.deckSize, random);
}
