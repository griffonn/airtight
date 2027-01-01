/** The search as a bot, so that it can be matched against the greedy ones with their match code. */
import { createBot, type Bot } from '../../src/bots/index.ts';
import { Phase, type Engine, type State } from '../../src/engine/index.ts';
import { SEAT, SLOTS, TAGS } from '../../src/engine/layout.ts';
import { airtight } from './games.ts';
import { createGuide, type GuideOptions } from './guide.ts';
import type { Search } from './search.ts';
import { value } from './setup.ts';

export interface Thought extends GuideOptions {
  simulations: number;
  c: number;
  /** Take the most visited move, or draw one with probability proportional to its visit share to this power (0: most). */
  draw: number;
}

export interface Settings {
  /** A search, or the name of the greedy bot that decides instead. */
  turns: Thought | string;
  tags: Thought | string;
}

export const BEST_TURNS: Thought = {
  simulations: 600, c: 0.2, draw: 0, keep: 2, tubes: 3, tags: 'all', rootTags: 'all', leaf: 'round', rounds: 1,
  finish: true, scale: 15,
};
export const BEST_TAGS: Thought = { ...BEST_TURNS, simulations: 2400 };

export interface Tally {
  decisions: { turns: number; tags: number };
  ms: { turns: number; tags: number };
  /** Called with every tag decision of the search: the real state, the seat and the action. */
  onTags?: (state: State, seat: number, action: number) => void;
}

export function createSearchBot(search: Search, settings: Settings, tally?: Tally): Bot {
  const sides = new Map<string, { engine: Engine; decide: (state: State, random: (n: number) => number) => number }>();

  function side(engine: Engine, kind: 'turns' | 'tags') {
    const how = settings[kind];
    if (typeof how === 'string') {
      const bot = createBot(how);
      return { engine, decide: (state: State, random: (n: number) => number) => bot.choose(engine, state, random) };
    }
    const game = airtight(engine, value, createGuide(engine, how));
    const before = engine.allocState();
    return {
      engine,
      decide(state: State, random: (n: number) => number) {
        const seat = engine.seat(state);
        engine.copy(before, state);
        if (kind === 'tags') {
          // As it was before anyone tagged: the search must not see the others' choices.
          before.fill(0, TAGS, TAGS + 4 * SLOTS);
          before[SEAT] = 0;
        }
        const policy = search(game, game.start(before, seat), { simulations: how.simulations, c: how.c, seed: random(1 << 30) });
        if (how.draw > 0) {
          const total = policy.reduce((sum, p) => sum + p.share ** how.draw, 0);
          let r = (random(1_000_000) / 1_000_000) * total;
          for (const p of policy) if ((r -= p.share ** how.draw) < 0) return p.action;
        }
        return policy[0]!.action;
      },
    };
  }

  return {
    name: 'search',
    choose(engine, state, random) {
      const kind = engine.phase(state) === Phase.Tags ? 'tags' : 'turns';
      let mine = sides.get(kind);
      if (!mine || mine.engine !== engine) sides.set(kind, (mine = side(engine, kind)));
      const start = performance.now();
      const action = mine.decide(state, random);
      if (tally) {
        tally.ms[kind] += performance.now() - start;
        tally.decisions[kind]++;
        if (kind === 'tags') tally.onTags?.(state, engine.seat(state), action);
      }
      return action;
    },
  };
}

