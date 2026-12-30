import { pieceKey, tagsAction, X_SHIFT } from './actions.ts';
import { createContext, type Context } from './context.ts';
import { lowestBit, popcount } from './geometry/bits.ts';
import { G_ACTED, G_ACTIONS, G_PHASE, G_SEAT } from './layout.ts';
import { findMoves } from './moves.ts';
import { scores, totals } from './scoring.ts';
import { newGame } from './setup.ts';
import { PERMUTATIONS } from './tags.ts';
import { apply } from './turn.ts';
import { ActionKind, Phase, type Action, type Config, type CreateEngine, type State } from './types.ts';
import { reshuffleUnseen } from './unseen.ts';
import { validateConfig } from './validate.ts';
import { view } from './view.ts';

const SCAVENGE: Action = pieceKey(ActionKind.Scavenge, 0, 0);
const END_TURN: Action = pieceKey(ActionKind.EndTurn, 0, 0);

/** Eight things to place, eight orientations, at most 1024 positions each, plus Scavenge and EndTurn. */
const MAX_ACTIONS = 8 * 8 * 1024 + 2;

/** Two-pass radix sort: actions have 19 bits, and rows come out of the search in no useful order. */
function createSorter(): (src: Int32Array, n: number, out: Int32Array) => void {
  const spare = new Int32Array(MAX_ACTIONS);
  const low = new Int32Array(1024);
  const high = new Int32Array(512);
  const starts = (counts: Int32Array): void => {
    let sum = 0;
    for (let i = 0; i < counts.length; i++) {
      const c = counts[i]!;
      counts[i] = sum;
      sum += c;
    }
  };
  return (src, n, out) => {
    low.fill(0);
    high.fill(0);
    for (let i = 0; i < n; i++) {
      const a = src[i]!;
      low[a & 1023] = low[a & 1023]! + 1;
      high[a >>> 10] = high[a >>> 10]! + 1;
    }
    starts(low);
    starts(high);
    for (let i = 0; i < n; i++) {
      const a = src[i]!;
      spare[low[a & 1023]!] = a;
      low[a & 1023] = low[a & 1023]! + 1;
    }
    for (let i = 0; i < n; i++) {
      const a = spare[i]!;
      out[high[a >>> 10]!] = a;
      high[a >>> 10] = high[a >>> 10]! + 1;
    }
  };
}

function writeLegal(ctx: Context, s: State, out: Int32Array): number {
  findMoves(ctx, s);
  const { keys, masks, length } = ctx.rows;
  let n = 0;
  if (s[G_ACTIONS]! > 0) out[n++] = SCAVENGE;
  if (s[G_ACTED] !== 0) out[n++] = END_TURN;
  for (let e = 0; e < length; e++) {
    const key = keys[e]!;
    for (let m = masks[e]!; m !== 0; m &= m - 1) out[n++] = key | (lowestBit(m) << X_SHIFT);
  }
  return n;
}

export const createEngine: CreateEngine = (config: Config) => {
  validateConfig(config);
  const ctx = createContext(config);
  const unsorted = new Int32Array(MAX_ACTIONS);
  const sort = createSorter();

  const legalActions = (s: State, out: Int32Array): number => {
    switch (s[G_PHASE]) {
      case Phase.Tags:
        for (let p = 0; p < PERMUTATIONS; p++) out[p] = tagsAction(p);
        return PERMUTATIONS;
      case Phase.Turn: {
        const n = writeLegal(ctx, s, unsorted);
        sort(unsorted, n, out);
        return n;
      }
      default:
        return 0;
    }
  };

  const sampleAction = (s: State, random: (n: number) => number): Action => {
    if (s[G_PHASE] === Phase.Tags) return tagsAction(random(PERMUTATIONS));
    if (s[G_PHASE] !== Phase.Turn) throw new Error('The game is over');
    findMoves(ctx, s);
    const { keys, masks, total } = ctx.rows;
    const scavenge = s[G_ACTIONS]! > 0 ? 1 : 0;
    const end = s[G_ACTED] !== 0 ? 1 : 0;
    let k = random(total + scavenge + end);
    if (k >= total) return k === total && scavenge ? SCAVENGE : END_TURN;
    let e = 0;
    for (let c = popcount(masks[0]!); k >= c; c = popcount(masks[++e]!)) k -= c;
    let m = masks[e]!;
    while (k-- > 0) m &= m - 1;
    return keys[e]! | (lowestBit(m) << X_SHIFT);
  };

  const isLegal = (s: State, action: Action): boolean => {
    if (s[G_PHASE] === Phase.Tags) {
      const p = action >>> 3;
      return p < PERMUTATIONS && action === tagsAction(p);
    }
    if (s[G_PHASE] !== Phase.Turn) return false;
    if (action === SCAVENGE) return s[G_ACTIONS]! > 0;
    if (action === END_TURN) return s[G_ACTED] !== 0;
    findMoves(ctx, s);
    const key = action & ~(31 << X_SHIFT);
    const x = (action >>> X_SHIFT) & 31;
    const { keys, masks, length } = ctx.rows;
    for (let e = 0; e < length; e++) if (keys[e] === key) return ((masks[e]! >>> x) & 1) !== 0;
    return false;
  };

  return {
    config: ctx.config,
    maxActions: MAX_ACTIONS,
    allocState: () => new Int32Array(ctx.stateWords),
    newGame: (s, deal) => newGame(ctx, s, deal),
    phase: (s) => s[G_PHASE] as Phase,
    seat: (s) => s[G_SEAT]!,
    legalActions,
    sampleAction,
    apply: (s, action) => apply(ctx, s, action),
    isLegal,
    copy: (target, source) => target.set(source),
    totals: (s, out) => totals(ctx, s, out),
    scores: (s) => scores(ctx, s),
    view: (s) => view(ctx, s, -1),
    observe: (s, seat) => view(ctx, s, seat),
    reshuffleUnseen: (s, random) => reshuffleUnseen(ctx, s, random),
  };
};
