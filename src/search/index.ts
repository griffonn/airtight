/** The strong player: a tree search guided by the bots' estimate. How it works: trials/openspiel-wasm/README.md. */
import { contextOf, type Bot } from '../bots/bot.ts';
import { createEstimate } from '../bots/estimate.ts';
import { weightsFor } from '../bots/weights.ts';
import { END_TURN, Phase, type Action, type Engine, type State } from '../engine/index.ts';
import { DECK, DECK_POSITION, SEAT, SLOTS, TAGS } from '../engine/layout.ts';
import { createAirtight, type Guide } from './game.ts';
import { createTree, type Policy, type SearchOptions } from './tree.ts';

export { createAirtight, type Guide } from './game.ts';
export { mergePolicies } from './merge.ts';
export { createTree, type Policy, type SearchGame, type SearchOptions } from './tree.ts';

export const GUIDE: Guide = { keep: 2, tubes: 3, rounds: 1, finish: true, scale: 15 };
export const C = 0.2;

type Settings = Pick<SearchOptions, 'simulations' | 'ms' | 'root'>;

/** Without `root` and with 600 for turns, these are the settings the trial with OpenSpiel found. */
export const SETTINGS: { readonly turns: Settings; readonly tags: Settings } = {
  turns: { simulations: 200, root: 'halving' },
  tags: { simulations: 2400 },
};

/** Half for winning, half for the margin, so that there is something to aim for when far ahead or behind. */
export const reward = (mine: number, best: number) => 0.5 * Math.sign(mine - best) + 0.5 * Math.tanh((mine - best) / 15);

export interface Thought extends Pick<SearchOptions, 'simulations' | 'seed' | 'ms' | 'root'> {
  /** Stop once the most visited move is certain. On by default; off gives the exact shares of a full search. */
  decide?: boolean;
  /** Go on with the tree of this searcher's last call if this is the same turn, one of its own best moves later. */
  reuse?: boolean;
  c?: number;
}

export interface Searcher {
  /** The moves of the seat to act, the best first. Reads neither the deck nor the tags others have chosen. */
  think(state: State, thought: Thought): Policy;
}

/** The same calls in the same order give the same answers, unless a time limit is set. */
export function createSearcher(engine: Engine, guide = GUIDE): Searcher {
  const { rules } = contextOf(engine);
  const game = createAirtight(rules, createEstimate(rules, weightsFor(rules.players)), guide, reward);
  const tree = createTree(game);
  const root = engine.allocState();
  /** The position after the last answer was played, if that leaves it the same seat's turn. */
  const next = engine.allocState();
  let expected: Action = END_TURN;

  /** Whether `state` is `next`, as far as anybody can see. */
  function goesOn(state: State): boolean {
    if (expected === END_TURN) return false;
    const seen = DECK + state[DECK_POSITION]!;
    for (let i = 0; i < state.length; i++) if (state[i] !== next[i] && (i < seen || i >= rules.playersAt)) return false;
    return true;
  }

  return {
    think(state, { decide = true, reuse = true, c = C, ...rest }) {
      const seat = engine.seat(state);
      const tags = engine.phase(state) === Phase.Tags;
      const follows = reuse && goesOn(state);
      if (follows) game.advance(expected);
      else {
        engine.copy(root, state);
        if (tags) {
          // As it was before anyone tagged.
          root.fill(0, TAGS, TAGS + 4 * SLOTS);
          root[SEAT] = 0;
        }
        game.start(root, seat);
      }
      const policy = tree.search({ ...rest, c, decide, reuse: follows });
      expected = tags ? END_TURN : policy[0]!.action;
      if (expected !== END_TURN) {
        engine.copy(next, state);
        engine.apply(next, expected);
      }
      return policy;
    },
  };
}

export interface BotOptions extends Partial<Pick<Thought, 'decide' | 'reuse'>> {
  readonly turns?: Settings;
  readonly tags?: Settings;
}

export function createSearchBot({ turns = SETTINGS.turns, tags = SETTINGS.tags, ...options }: BotOptions = {}): Bot {
  const searchers = new WeakMap<Engine, Searcher>();
  return {
    name: 'search',
    choose(engine, state, random): Action {
      let searcher = searchers.get(engine);
      if (!searcher) searchers.set(engine, (searcher = createSearcher(engine)));
      const settings = engine.phase(state) === Phase.Tags ? tags : turns;
      return searcher.think(state, { ...options, ...settings, seed: random(1 << 30) })[0]!.action;
    },
  };
}
