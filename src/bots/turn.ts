/**
 * Greedy play of a turn: try each legal action on a scratch state and keep the best estimate against the best rival.
 * One step is blind to combinations (a tube that makes room for a purchase, a tube that seals what was just bought, the
 * extra action of a reactor), so the most promising actions are tried with one more action after them.
 * It cannot loop: every action uses up an action, the turn's one bought tube, or a free tube.
 */
import { actionKind, ActionKind, END_TURN, Phase, type Action, type Random, type State } from '../engine/index.ts';
import type { Context } from './bot.ts';
import type { Estimate } from './estimate.ts';

/** How many of the best buys and of the best tubes are looked at one action deeper. */
const DEEP_BUYS = 3;
const DEEP_TUBES = 6;

export interface TurnPlayer {
  choose(context: Context, seen: State, random: Random): Action;
}

export function createTurnPlayer(estimate: Estimate): TurnPlayer {
  let after: State | undefined;
  let deeper: State | undefined;
  let follow: Int32Array | undefined;
  let immediate = new Float64Array(0);

  function bestRival(context: Context, s: State, seat: number): number {
    let best = -Infinity;
    for (let other = 0; other < context.rules.players; other++) {
      if (other !== seat) best = Math.max(best, estimate.value(s, other));
    }
    return best;
  }

  /** `rival` is the best rival's value before the action; only a purchase changes it enough to ask again. */
  const worth = (context: Context, s: State, seat: number, action: Action, rival: number) =>
    estimate.value(s, seat)
    - estimate.weights.rival * (actionKind(action) === ActionKind.Buy ? bestRival(context, s, seat) : rival);

  function choose(context: Context, seen: State, random: Random): Action {
    const { engine, legal } = context;
    after ??= engine.allocState();
    deeper ??= engine.allocState();
    follow ??= new Int32Array(engine.maxActions);
    const seat = engine.seat(seen);
    const rival = bestRival(context, seen, seat);
    const stop = estimate.value(seen, seat) - estimate.weights.rival * rival;

    const n = engine.legalActions(seen, legal);
    if (immediate.length < n) immediate = new Float64Array(Math.max(n, 2 * immediate.length));
    for (let i = 0; i < n; i++) {
      const action = legal[i]!;
      if (action === END_TURN) immediate[i] = stop;
      else {
        engine.copy(after, seen);
        engine.apply(after, action);
        immediate[i] = worth(context, after, seat, action, rival);
      }
    }

    const deep = new Set<number>([
      ...best(legal, n, immediate, ActionKind.Buy, DEEP_BUYS),
      ...best(legal, n, immediate, ActionKind.Tube, DEEP_TUBES),
      ...best(legal, n, immediate, ActionKind.Scavenge, 1),
    ]);

    let choice = 0;
    let bestScore = -Infinity;
    let ties = 0;
    for (let i = 0; i < n; i++) {
      let score = immediate[i]!;
      if (deep.has(i)) score = Math.max(score, lookAhead(context, seen, seat, legal[i]!, rival));
      // Of two lines reaching the same place, the one that is already good after one step goes first.
      score += 1e-7 * immediate[i]!;
      // Ending the turn wins ties: nothing is spent for no gain.
      if (legal[i] === END_TURN) score += 1e-3;
      if (score > bestScore + 1e-9) [bestScore, ties] = [score, 0];
      if (score > bestScore - 1e-9 && random(++ties) === 0) choice = legal[i]!;
    }
    return choice;
  }

  /** The best value one further action reaches after `first`. */
  function lookAhead(context: Context, seen: State, seat: number, first: Action, rival: number): number {
    const { engine } = context;
    engine.copy(after!, seen);
    engine.apply(after!, first);
    if (engine.phase(after!) !== Phase.Turn) return -Infinity;
    const rivalNow = actionKind(first) === ActionKind.Buy ? bestRival(context, after!, seat) : rival;
    let found = -Infinity;
    for (let i = 0, n = engine.legalActions(after!, follow!); i < n; i++) {
      if (follow![i] === END_TURN) continue;
      engine.copy(deeper!, after!);
      engine.apply(deeper!, follow![i]!);
      found = Math.max(found, worth(context, deeper!, seat, follow![i]!, rivalNow));
    }
    return found;
  }

  return { choose };
}

/** Indices of the `count` best actions of a kind. */
function best(legal: Int32Array, n: number, value: Float64Array, kind: ActionKind, count: number): number[] {
  const top: number[] = [];
  for (let i = 0; i < n; i++) {
    if (actionKind(legal[i]!) !== kind) continue;
    let at = top.length;
    while (at > 0 && value[top[at - 1]!]! < value[i]!) at--;
    if (at >= count) continue;
    top.splice(at, 0, i);
    if (top.length > count) top.pop();
  }
  return top;
}
