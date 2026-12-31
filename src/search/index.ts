/** The strong player: a tree search guided by the bots' estimate. How it works: docs/search.md. */
import { contextOf, type Bot } from '../bots/bot.ts';
import { createEstimate } from '../bots/estimate.ts';
import { weightsFor } from '../bots/weights.ts';
import { Phase, type Action, type Engine, type State } from '../engine/index.ts';
import { SEAT, SLOTS, TAGS } from '../engine/layout.ts';
import { createAirtight, type Guide } from './game.ts';
import { createTree, type Policy, type SearchOptions } from './tree.ts';

export { createAirtight, type Guide } from './game.ts';
export { createTree, type Policy, type SearchGame, type SearchOptions, type Tree } from './tree.ts';

export const GUIDE: Guide = { keep: 2, tubes: 3, rounds: 1, finish: true, scale: 15 };
export const C = 0.2;

export interface Budget {
  /** Simulations per action of a turn, and per order of tags. */
  turns: number;
  tags: number;
}
export const BUDGET: Budget = { turns: 600, tags: 2400 };

/** Half for winning, half for the margin, so that there is something to aim for when far ahead or behind. */
export const reward = (mine: number, best: number) => 0.5 * Math.sign(mine - best) + 0.5 * Math.tanh((mine - best) / 15);

export interface Searcher {
  /** The moves of the seat to act, most visited first. Reads neither the deck nor the tags others have chosen. */
  think(state: State, options: SearchOptions): Policy;
}

export function createSearcher(engine: Engine, guide = GUIDE): Searcher {
  const { rules } = contextOf(engine);
  const game = createAirtight(rules, createEstimate(rules, weightsFor(rules.players)), guide, reward);
  const tree = createTree(game);
  const root = engine.allocState();
  return {
    think(state, options) {
      const seat = engine.seat(state);
      engine.copy(root, state);
      if (engine.phase(state) === Phase.Tags) {
        // As it was before anyone tagged.
        root.fill(0, TAGS, TAGS + 4 * SLOTS);
        root[SEAT] = 0;
      }
      game.start(root, seat);
      return tree.search(options);
    },
  };
}

export function createSearchBot(budget = BUDGET, guide = GUIDE): Bot {
  const searchers = new WeakMap<Engine, Searcher>();
  return {
    name: 'search',
    choose(engine, state, random): Action {
      let searcher = searchers.get(engine);
      if (!searcher) searchers.set(engine, (searcher = createSearcher(engine, guide)));
      const simulations = engine.phase(state) === Phase.Tags ? budget.tags : budget.turns;
      return searcher.think(state, { simulations, c: C, seed: random(1 << 30) })[0]!.action;
    },
  };
}
