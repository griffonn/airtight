/** What a bot is, and the per-engine scratch space all bots share. */
import { createRules, DECK, DECK_POSITION, TAGS, type Rules } from '../engine/layout.ts';
import { Phase, stake, type Action, type Engine, type Random, type State } from '../engine/index.ts';

export interface Bot {
  readonly name: string;
  /** An action for engine.seat(state). The same state and random stream give the same action. */
  choose(engine: Engine, state: State, random: Random): Action;
}

export interface Context {
  readonly engine: Engine;
  /** The engine's lookup tables, for reading states directly. */
  readonly rules: Rules;
  /** What the seat to act may see of the state. Bots read this, never the real one. */
  readonly seen: State;
  readonly legal: Int32Array;
}

const contexts = new WeakMap<Engine, Context>();

export function contextOf(engine: Engine): Context {
  let context = contexts.get(engine);
  if (!context) {
    context = {
      engine,
      rules: createRules(engine.config, stake), // only the tables are used, not the pricing
      seen: engine.allocState(),
      legal: new Int32Array(engine.maxActions),
    };
    contexts.set(engine, context);
  }
  return context;
}

/**
 * Copies the state and blanks everything hidden: the cards still in the deck, and during tagging the tags already chosen.
 * A blanked state must never be taken past the end of a round, so bots never apply EndTurn.
 */
export function see(context: Context, state: State): State {
  const { engine, rules, seen } = context;
  engine.copy(seen, state);
  seen.fill(0, DECK + seen[DECK_POSITION]!, DECK + rules.deckSize);
  if (engine.phase(seen) === Phase.Tags) seen.fill(0, TAGS, TAGS + 4 * 5);
  return seen;
}
