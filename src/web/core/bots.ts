/** One bot decision. Runs in a worker in the browser, directly in tests. */
import { createBot } from '../../bots/index.ts';
import { createEngine, createRandom, defaultConfig, type Action, type State } from '../../engine/index.ts';
import { MODULES } from '../../deck/station/index.ts';
import { createSearchBot } from '../../search/index.ts';
import type { SeatKind } from './types.ts';

export interface BotRequest {
  readonly players: 2 | 3 | 4;
  readonly state: State;
  readonly kind: Exclude<SeatKind, 'human'>;
  readonly seed: number;
  readonly stream: number;
}

export type BotRunner = (request: BotRequest) => Promise<Action>;

export function createBotChooser(): (request: BotRequest) => Action {
  const engines = new Map<number, ReturnType<typeof make>>();
  const make = (players: 2 | 3 | 4) => ({
    engine: createEngine(defaultConfig(players, MODULES)),
    bots: {
      // Easy tags at random; its turns are the greedy ones.
      easy: createBot('random'),
      normal: createBot('balanced'),
      // With a time limit the search runs that long whatever the count. A turn takes several decisions, so keep each short.
      hard: createSearchBot({ turns: { simulations: 600, ms: 1500 }, tags: { simulations: 2400, ms: 2000 } }),
    },
  });
  return ({ players, state, kind, seed, stream }) => {
    let entry = engines.get(players);
    if (!entry) engines.set(players, (entry = make(players)));
    return entry.bots[kind].choose(entry.engine, state, createRandom(seed, stream));
  };
}
