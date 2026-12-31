/** The greedy bot: a tagging policy plus greedy turn play, both reading one position estimate. */
import { Phase, type Engine } from '../engine/index.ts';
import { contextOf, see, type Bot } from './bot.ts';
import { createEstimate, type Estimate } from './estimate.ts';
import { balancedTags } from './tags/balanced.ts';
import type { TagPolicy } from './tags/policy.ts';
import { createTurnPlayer, type TurnPlayer } from './turn.ts';
import { weightsFor, type Weights } from './weights.ts';

/** Without `weights`, those stored for the engine's player count. */
export function createGreedyBot(tags: TagPolicy = balancedTags(), weights?: Weights): Bot {
  const made = new WeakMap<Engine, { estimate: Estimate; turns: TurnPlayer }>();
  return {
    name: tags.name,
    choose(engine, state, random) {
      const context = contextOf(engine);
      let mine = made.get(engine);
      if (!mine) {
        const estimate = createEstimate(context.rules, weights ?? weightsFor(engine.config.players));
        mine = { estimate, turns: createTurnPlayer(estimate) };
        made.set(engine, mine);
      }
      const seen = see(context, state);
      return engine.phase(seen) === Phase.Tags
        ? tags.choose(context, seen, mine.estimate, random)
        : mine.turns.choose(context, seen, random);
    },
  };
}
