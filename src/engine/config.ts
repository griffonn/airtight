import type { Config, ModuleDef, Pricing } from './types.ts';

/** The v1 numbers. Everything here is up for tuning. */
export function defaultConfig(players: 2 | 3 | 4, pricing: Pricing, modules: readonly ModuleDef[]): Config {
  return {
    players,
    modules,
    pricing,
    iouUpfront: 2,
    bountyPerRound: 1,
    deckPerPlayer: 7,
    startCoins: 8,
    scavengeCoins: 5,
    tubeCost: 2,
    engineCoinsPerHatch: 2,
    neighbourPoints: 2,
    contractFirst: 5,
    contractLater: 2,
    demandPoints: 4,
    coinsPerPoint: 3,
  };
}
