import { createRng, splitmix32, type Rng } from './rng.ts';
import type { Config, Contract, Deal, ModuleType } from './types.ts';

export const SHELF = 5;
export const TYPES = 5;
export const CONTRACTS = 5;
export const CONTRACTS_IN_PLAY = 3;
export const DEMANDS = 2;

export const deckSize = (config: Config): number => SHELF + config.deckPerPlayer * config.players;

function shuffled(n: number, rng: Rng): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = rng.below(i + 1);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/**
 * The setup of a game. Deck, contracts, demand and start player each have their own random stream, so nothing about
 * how a game is played (pricing rule, bots) can change what is dealt.
 */
export function dealFromSeed(config: Config, seed: number): Deal {
  const derive = splitmix32(seed);
  const deck = createRng(derive());
  const contracts = createRng(derive());
  const demand = createRng(derive());
  const start = createRng(derive());

  const piles: number[][] = [];
  for (let type = 0; type < TYPES; type++) {
    const ofType = config.modules.flatMap((m, i) => (m.type === type ? [i] : []));
    piles.push(shuffled(ofType.length, deck).map((i) => ofType[i]!));
  }
  const order: number[] = [];
  for (let left = deckSize(config); left > 0; left -= TYPES) {
    for (const type of shuffled(TYPES, deck).slice(0, left)) order.push(piles[type]!.pop()!);
  }

  return {
    order,
    contracts: shuffled(CONTRACTS, contracts).slice(0, CONTRACTS_IN_PLAY) as Contract[],
    demand: shuffled(TYPES, demand).slice(0, DEMANDS) as ModuleType[],
    startSeat: start.below(config.players),
  };
}
