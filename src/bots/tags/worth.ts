/** What each room on the shelf is worth to each player, price left aside: the best placement's gain in the estimate. */
import { actionKind, ActionKind, actionSlot, Phase, type State } from '../../engine/index.ts';
import {
  ACTED, ACTIONS_LEFT, AGE, PHASE, REACTOR_USED, SEAT, SLOTS, TAGS, TUBE_BOUGHT,
} from '../../engine/layout.ts';
import type { Context } from '../bot.ts';
import type { Estimate } from '../estimate.ts';

interface Scratch {
  turn: State;
  after: State;
  legal: Int32Array;
  /** The last position asked about: every seat asks about the same one while tagging. */
  asked: State;
  estimate: Estimate | undefined;
  worth: Float64Array;
}
const scratches = new WeakMap<Context, Scratch>();

/** worth[seat * 5 + slot]; -Infinity for an empty slot or a room that fits nowhere. */
export function roomWorth(context: Context, seen: State, estimate: Estimate): Float64Array {
  const { engine, rules } = context;
  let scratch = scratches.get(context);
  if (!scratch) {
    scratch = {
      turn: engine.allocState(), after: engine.allocState(), legal: new Int32Array(engine.maxActions),
      asked: engine.allocState(), estimate: undefined, worth: new Float64Array(rules.players * SLOTS),
    };
    scratches.set(context, scratch);
  }
  const { turn, after, legal } = scratch;
  if (scratch.estimate === estimate && samePosition(scratch.asked, seen)) return scratch.worth;
  scratch.estimate = estimate;
  engine.copy(scratch.asked, seen);
  const worth = scratch.worth.fill(-Infinity);
  for (let seat = 0; seat < rules.players; seat++) {
    // Pretend it is this seat's turn, with every room free of charge.
    engine.copy(turn, seen);
    turn[PHASE] = Phase.Turn;
    turn[SEAT] = seat;
    turn[ACTIONS_LEFT] = 1;
    turn[ACTED] = turn[TUBE_BOUGHT] = turn[REACTOR_USED] = 0;
    turn.fill(0, AGE, AGE + SLOTS);
    turn.fill(0, TAGS, TAGS + 4 * SLOTS);
    const before = estimate.value(turn, seat);
    for (let i = 0, n = engine.legalActions(turn, legal); i < n; i++) {
      if (actionKind(legal[i]!) !== ActionKind.Buy) continue;
      engine.copy(after, turn);
      engine.apply(after, legal[i]!);
      const at = seat * SLOTS + actionSlot(legal[i]!);
      worth[at] = Math.max(worth[at]!, estimate.value(after, seat) - before);
    }
  }
  return worth;
}

/** Equal but for whose decision it is. */
function samePosition(a: State, b: State): boolean {
  for (let i = 0; i < a.length; i++) if (i !== SEAT && a[i] !== b[i]) return false;
  return true;
}
