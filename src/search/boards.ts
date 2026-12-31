/**
 * Every station that comes up in a search, once each, with what is known about it: the parts of the estimate, the best
 * places for a piece, and what follows from putting it there. Most simulations meet stations that are here already.
 *
 * The rules are the engine's: a placement is played by its `place` on a full state, and what it changed besides the
 * station is written down. Those effects can depend only on the station, the contracts already taken and whether a
 * reactor was used this turn.
 */
import { Open, type Estimate } from '../bots/estimate.ts';
import { lowestBit, popCount } from '../engine/geometry/bits.ts';
import { blockedHatches, MAX_PIECES, pieceCount, touchingPieces } from '../engine/geometry/station.ts';
import { ActionKind, actionSlot, type Action, type State } from '../engine/index.ts';
import {
  COMPLETED, CONTRACT, CONTRACT_TAKEN, CONTRACTS_IN_PLAY, DEMAND, DEMANDED, OF_TYPE, PLAYER_SIZE, playerAt, REACTOR_USED,
  SEAT, SHELF, STATION, type Rules,
} from '../engine/layout.ts';
import { MODULE_SHAPES, moduleOfShape, TUBE_SHAPES } from '../engine/pieces.ts';
import { findPlacements, listPlacements } from '../engine/placements.ts';
import { scorePiece } from '../engine/scoring.ts';
import { applyTurnAction, place } from '../engine/turn.ts';
import { roomFor } from './room.ts';

/**
 * In a compact state a player's block is what comes before the module sets, then the number of a board. Everything the
 * engine does apart from placing pieces works on it unchanged.
 */
const BOARD = OF_TYPE;
export const COMPACT_PLAYER = BOARD + 1;

/** What a board stands for: the module sets and the station. */
const BLOCK = PLAYER_SIZE - OF_TYPE;
const SLOT_BITS = 7 << 3;
/** Three contracts taken or not, and a reactor used or not. */
const VARIANTS = 16;
const PARTS = 4; // of a piece, as in Open

export interface Boards {
  /** Forgets everything and makes `to` the compact form of a full state. */
  reset(from: State, to: State): void;
  /** Stands in for the engine's `place` on compact states, for the places that `best` lists. */
  readonly put: typeof place;
  /** Lists the best places for a shelf slot's module, or for a tube (slot -1), which the player to act must afford. */
  best(s: State, slot: number): number;
  /** Reading a list: its length, and the i-th action without the shelf slot. */
  length(list: number): number;
  action(list: number, i: number): Action;
  /** The estimate of a compact state; `rounds` as from the estimate's roundsLeft. */
  value(s: State, seat: number, rounds: number): number;
}

const nowhere: typeof place = () => {};

/** `rules` are for full states, `compact` for compact ones. */
export function createBoards(
  rules: Rules, compact: Rules, estimate: Estimate, keep: { readonly modules: number; readonly tubes: number },
): Boards {
  const { parts } = estimate;
  const { players } = rules;
  const TUBES = rules.config.modules.length;
  const KINDS = TUBES + 1;

  let boards = 0;
  let blocks = new Int32Array(BLOCK);
  let points = new Int32Array(1);
  let open = new Int32Array(1);
  let demanded = new Int32Array(DEMANDED);
  let progress = new Float64Array(CONTRACTS_IN_PLAY);
  /** The last hatchWorth asked for, and for how many rounds. */
  let hatches = new Float64Array(1);
  let hatchRounds = new Float64Array(1);
  let pieceCounts = new Int32Array(1);
  let piecesAt = new Int32Array(1);
  /** [board * KINDS + module or TUBES]: a list in `spots`, 0 if not asked yet. */
  let listAt = new Int32Array(KINDS);
  /** [board * VARIANTS + variant]: what placing its last piece did, in `effects`, 0 if not known yet. */
  let effectsAt = new Int32Array(VARIANTS);

  let piecesUsed = 0;
  let pieces = new Float64Array(PARTS);
  let pieceScores = new Int32Array(1);
  /** n, then per place the action and the board it leads to, or -1. */
  let spots = new Int32Array(1 << 12);
  let spotsUsed = 1;
  /** n, then pairs of an offset in the player's block, or ~offset in the header, and the change. */
  let effects = new Int32Array(1 << 12);
  let effectsUsed = 1;

  /** Full states with the block of only one player, whoever it is. */
  const mine = playerAt(rules, 0);
  const before = new Int32Array(mine + PLAYER_SIZE);
  const after = new Int32Array(mine + PLAYER_SIZE);
  const paid = new Int32Array(compact.stateSize);
  const legal = new Int32Array(8 * 8 * 32 * 32);
  const one = new Float64Array(PARTS);
  const topAction = new Int32Array(Math.max(keep.modules, keep.tubes));
  const topWorth = new Float64Array(topAction.length);

  function addBoard(): number {
    const board = boards++;
    if (boards > points.length) {
      blocks = roomFor(blocks, boards * BLOCK);
      points = roomFor(points, boards);
      open = roomFor(open, boards);
      demanded = roomFor(demanded, boards * DEMANDED);
      progress = roomFor(progress, boards * CONTRACTS_IN_PLAY);
      hatches = roomFor(hatches, boards);
      hatchRounds = roomFor(hatchRounds, boards);
      pieceCounts = roomFor(pieceCounts, boards);
      piecesAt = roomFor(piecesAt, boards);
      listAt = roomFor(listAt, boards * KINDS);
      effectsAt = roomFor(effectsAt, boards * VARIANTS);
    }
    listAt.fill(0, board * KINDS, boards * KINDS);
    effectsAt.fill(0, board * VARIANTS, boards * VARIANTS);
    return board;
  }

  /** Fills `before` from a compact state and a board. */
  function expand(s: State, player: number, board: number): void {
    for (let i = 0; i < mine; i++) before[i] = s[i]!;
    for (let i = 0; i < BOARD; i++) before[mine + i] = s[player + i]!;
    before.set(blocks.subarray(board * BLOCK, (board + 1) * BLOCK), mine + BOARD);
  }

  /**
   * Works out the estimate's parts of `board` for the station of a full state. If that is the station of `from` with one
   * more piece, only the new piece and those touching it are looked at.
   */
  function measure(full: State, player: number, board: number, from: number): void {
    const station = player + STATION;
    const n = pieceCount(full, station);
    const at = piecesUsed;
    pieces = roomFor(pieces, (at + n) * PARTS);
    pieceScores = roomFor(pieceScores, at + n);
    let low = -1;
    let high = -1;
    if (from >= 0) {
      const old = piecesAt[from]!;
      const newest = n - 1;
      for (let i = 0; i < newest; i++) pieceScores[at + i] = pieceScores[old + i]!;
      for (let i = 0; i < newest * PARTS; i++) pieces[at * PARTS + i] = pieces[old * PARTS + i]!;
      low = touchingPieces(full, station, newest, 0) | (newest < 32 ? 1 << newest : 0);
      high = touchingPieces(full, station, newest, 1) | (newest < 32 ? 0 : 1 << (newest - 32));
    }
    for (let word = 0; word < 2; word++) {
      for (let set = word === 0 ? low : high; set !== 0; set &= set - 1) {
        const piece = 32 * word + lowestBit(set);
        if (piece >= n) break;
        pieceScores[at + piece] = scorePiece(rules, full, player, piece);
        parts.openPiece(full, player, piece, one);
        for (let i = 0; i < PARTS; i++) pieces[(at + piece) * PARTS + i] = one[i]!;
      }
    }
    let score = 0 - blockedHatches(full, station);
    let hatchCount = 0;
    for (let piece = 0; piece < n; piece++) {
      score += pieceScores[at + piece]!;
      hatchCount += pieces[(at + piece) * PARTS + Open.Hatches]!;
    }
    points[board] = score;
    open[board] = hatchCount;
    hatchRounds[board] = -1;
    pieceCounts[board] = n;
    piecesAt[board] = at;
    for (let i = 0; i < DEMANDED; i++) {
      const type = player + OF_TYPE + 2 * full[DEMAND + i]!;
      demanded[board * DEMANDED + i] = popCount(full[type]!) + popCount(full[type + 1]!);
    }
    for (let i = 0; i < CONTRACTS_IN_PLAY; i++) {
      const done = (full[player + COMPLETED]! >>> i) & 1;
      progress[board * CONTRACTS_IN_PLAY + i] = done ? 0 : parts.progress(full, player, full[CONTRACT + i]!);
    }
  }

  function boardOf(full: State, player: number, from: number): number {
    const board = addBoard();
    blocks.set(full.subarray(player + BOARD, player + PLAYER_SIZE), board * BLOCK);
    measure(full, player, board, from);
    piecesUsed += pieceCounts[board]!;
    return board;
  }

  function hatchesOf(board: number, rounds: number): number {
    if (hatchRounds[board] === rounds) return hatches[board]!;
    let sealable = 0;
    for (let i = piecesAt[board]! * PARTS, end = i + pieceCounts[board]! * PARTS; i < end; i += PARTS) {
      const chance = pieces[i + Open.Chance]!;
      if (chance > 0) sealable += parts.sealWorth(chance, pieces[i + Open.Points]!, pieces[i + Open.Coins]!, rounds);
    }
    hatchRounds[board] = rounds;
    return (hatches[board] = parts.hatchWorth(open[board]!, sealable, rounds));
  }

  /** The estimate for `seat` if it had `board`: header and small block from `s`, the rivals from `all`. */
  function valueOf(s: State, player: number, seat: number, board: number, rounds: number, all: State): number {
    let demand = 0;
    for (let i = 0; i < DEMANDED; i++) {
      let rival = 0;
      for (let other = 0; other < players; other++) {
        if (other !== seat) rival = Math.max(rival, demanded[all[playerAt(compact, other) + BOARD]! * DEMANDED + i]!);
      }
      demand += parts.demandWorth(demanded[board * DEMANDED + i]!, rival, rounds);
    }
    if (rounds === 0) return parts.total(s, player, seat, 0, points[board]!, demand, 0, 0);
    let contracts = 0;
    for (let i = 0; i < CONTRACTS_IN_PLAY; i++) {
      if ((s[player + COMPLETED]! >>> i) & 1) continue;
      contracts += parts.contractWorth(s, i, progress[board * CONTRACTS_IN_PLAY + i]!);
    }
    return parts.total(s, player, seat, rounds, points[board]!, demand, hatchesOf(board, rounds), contracts);
  }

  /** Keeps the `count` best of the places offered, the first of equals first. */
  function offer(action: Action, worth: number, kept: number, count: number): number {
    let at = kept;
    while (at > 0 && topWorth[at - 1]! < worth) at--;
    if (at >= count) return kept;
    if (kept < count) kept++;
    for (let i = kept - 1; i > at; i--) {
      topAction[i] = topAction[i - 1]!;
      topWorth[i] = topWorth[i - 1]!;
    }
    topAction[at] = action;
    topWorth[at] = worth;
    return kept;
  }

  function findBest(s: State, slot: number): number {
    const seat = s[SEAT]!;
    const player = playerAt(compact, seat);
    const board = s[player + BOARD]!;
    const tube = slot < 0;
    // The price is the same for all places.
    paid.set(s);
    applyTurnAction(compact, paid, tube ? ActionKind.Tube : ActionKind.Buy | (slot << 3), nowhere);
    expand(paid, player, board);
    const rounds = parts.roundsLeft(before);
    let n = 0;
    if (pieceCount(before, mine + STATION) < MAX_PIECES) {
      if (!tube) before[SHELF + slot] = s[SHELF + slot]!;
      findPlacements(rules, before, mine, tube ? 0 : 1 << slot, tube);
      if (!tube) before[SHELF + slot] = -1;
      n = listPlacements(legal, 0);
    }
    const trial = addBoard();
    let kept = 0;
    for (let i = 0; i < n; i++) {
      const action = legal[i]!;
      after.set(before);
      place(rules, after, mine, tube ? TUBE_SHAPES + actionSlot(action) : MODULE_SHAPES + s[SHELF + slot]!, action);
      measure(after, mine, trial, board);
      const worth = valueOf(after, mine, seat, trial, rounds, s);
      kept = offer(tube ? action : action & ~SLOT_BITS, worth, kept, tube ? keep.tubes : keep.modules);
    }
    boards--;
    return addList(kept);
  }

  function addList(kept: number): number {
    const at = spotsUsed;
    spotsUsed += 1 + 2 * kept;
    spots = roomFor(spots, spotsUsed);
    spots[at] = kept;
    for (let i = 0; i < kept; i++) {
      spots[at + 1 + 2 * i] = topAction[i]!;
      spots[at + 2 + 2 * i] = -1;
    }
    return at;
  }

  /** Writes down what differs between `before` and `after`, stations left aside. */
  function addEffects(): number {
    const at = effectsUsed++;
    effects = roomFor(effects, at + 1 + 2 * (mine + BOARD));
    for (let i = 0; i < mine + BOARD; i++) {
      if (after[i] === before[i]) continue;
      effects[effectsUsed++] = i < mine ? ~i : i - mine;
      effects[effectsUsed++] = after[i]! - before[i]!;
    }
    effects[at] = (effectsUsed - at - 1) >> 1;
    return at;
  }

  /** Where the board after this placement is noted in `spots`. */
  function spotOf(board: number, shape: number, action: Action): number {
    const module = moduleOfShape(shape);
    const list = listAt[board * KINDS + (module < 0 ? TUBES : module)]!;
    const wanted = module < 0 ? action : action & ~SLOT_BITS;
    for (let i = list + 1, end = i + 2 * spots[list]!; i < end; i += 2) if (spots[i] === wanted) return i + 1;
    throw new Error('Only places listed by best can be used');
  }

  const variantOf = (s: State) =>
    (s[CONTRACT_TAKEN]! | (s[CONTRACT_TAKEN + 1]! << 1) | (s[CONTRACT_TAKEN + 2]! << 2)) | (s[REACTOR_USED]! << 3);

  function put(_: Rules, s: State, player: number, shape: number, action: Action): void {
    const board = s[player + BOARD]!;
    const spot = spotOf(board, shape, action);
    let next = spots[spot]!;
    const variant = variantOf(s);
    if (next < 0 || effectsAt[next * VARIANTS + variant] === 0) {
      expand(s, player, board);
      after.set(before);
      place(rules, after, mine, shape, action);
      if (next < 0) next = spots[spot] = boardOf(after, mine, board);
      effectsAt[next * VARIANTS + variant] = addEffects();
    }
    const at = effectsAt[next * VARIANTS + variant]!;
    for (let i = at + 1, end = i + 2 * effects[at]!; i < end; i += 2) {
      const offset = effects[i]!;
      s[offset < 0 ? ~offset : player + offset]! += effects[i + 1]!;
    }
    s[player + BOARD] = next;
  }

  return {
    reset(from, to) {
      boards = piecesUsed = 0;
      spotsUsed = effectsUsed = 1; // 0 stands for unknown
      for (let i = 0; i < mine; i++) to[i] = from[i]!;
      for (let seat = 0; seat < players; seat++) {
        const player = playerAt(rules, seat);
        const small = playerAt(compact, seat);
        for (let i = 0; i < BOARD; i++) to[small + i] = from[player + i]!;
        to[small + BOARD] = boardOf(from, player, -1);
      }
    },
    put,
    best(s, slot) {
      const board = s[playerAt(compact, s[SEAT]!) + BOARD]!;
      const at = board * KINDS + (slot < 0 ? TUBES : s[SHELF + slot]!);
      if (listAt[at] === 0) {
        const list = findBest(s, slot); // may replace listAt by a larger array
        listAt[at] = list;
      }
      return listAt[at]!;
    },
    length: (list) => spots[list]!,
    action: (list, i) => spots[list + 1 + 2 * i]!,
    value: (s, seat, rounds) => {
      const player = playerAt(compact, seat);
      return valueOf(s, player, seat, s[player + BOARD]!, rounds, s);
    },
  };
}
