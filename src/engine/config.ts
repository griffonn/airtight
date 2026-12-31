import type { Config, ModuleDef } from './types.ts';

/** The numbers of docs/rules/v1.md. Everything here is up for tuning. */
export function defaultConfig(players: 2 | 3 | 4, modules: readonly ModuleDef[]): Config {
  return {
    players,
    modules,
    mode: 'stake',
    bountyPerRound: 1,
    deckPerPlayer: 7,
    startCoins: 10,
    scavengeCoins: 5,
    tubeCost: 2,
    tubeTakesAction: false,
    engineCoinsPerHatch: 2,
    neighbourPoints: 2,
    contractFirst: 5,
    contractLater: 2,
    demandPoints: 4,
    coinsPerPoint: 3,
  };
}
