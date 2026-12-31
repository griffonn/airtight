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

const BLOCK = TYPES.length;
/** Scratch: the modules not used yet, those of each type together. */
const pool: number[] = [];
const poolStart = new Int32Array(BLOCK);
const poolSize = new Int32Array(BLOCK);
const types: number[] = [];

function fillPool({ modules }: Config, order: ArrayLike<number>, at: number, from: number): void {
  const used = new Uint8Array(modules.length);
  for (let i = 0; i < from; i++) used[order[at + i]!] = 1;
  poolSize.fill(0);
  let n = 0;
  for (let type = 0; type < BLOCK; type++) {
    poolStart[type] = n;
    for (let m = 0; m < modules.length; m++) if (modules[m]!.type === type && !used[m]) pool[n++] = m;
    poolSize[type] = n - poolStart[type]!;
  }
}

/**
 * Fills order[at + from .. at + size) from the modules not among the first `from`, one of each type per block of five.
 */
function drawDeck(config: Config, order: Int32Array | number[], at: number, from: number, size: number, random: Random): void {
  fillPool(config, order, at, from);
  let left = 0;
  for (let i = from; i < size; i++) {
    if (i === from || i % BLOCK === 0) {
      let inBlock = 0;
      for (let j = i - (i % BLOCK); j < i; j++) inBlock |= 1 << config.modules[order[at + j]!]!.type;
      types.length = 0;
      for (let type = 0; type < BLOCK; type++) if (!((inBlock >>> type) & 1)) types.push(type);
      left = shuffle(types, random).length;
    }
    const type = types[--left]!;
    const start = poolStart[type]!;
    const pick = start + random(poolSize[type]!);
    order[at + i] = pool[pick]!;
    pool[pick] = pool[start + --poolSize[type]!]!;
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
