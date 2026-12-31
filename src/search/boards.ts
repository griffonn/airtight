/**
 * Every station that comes up in a search, once each, with what is known about it: the parts of the estimate, the best
 * places for a piece, and what follows from putting it there. Most simulations meet stations that are here already.
 *
 * The rules are the engine's: a placement is played by its `place` on a full state, and what it changed besides the
 * station is written down. Those effects can depend only on the station, the contracts already taken and whether a
 * reactor was used this turn.
 */
import { Open, type Estimate } from '../bots/estimate.ts';
import { popCount } from '../engine/geometry/bits.ts';
import { blockedHatches, MAX_PIECES, pieceCount, restoreStation, touchingPieces } from '../engine/geometry/station.ts';
import { ActionKind, actionSlot, type Action, type State } from '../engine/index.ts';
import {
  ACTIONS_LEFT, COMPLETED, CONTRACT, CONTRACT_TAKEN, CONTRACTS_IN_PLAY, DEMAND, DEMANDED, OF_TYPE, PLAYER_SIZE, playerAt, REACTOR_USED,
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
  /** Writes the estimate of a compact state for every seat. */
  values(s: State, out: Float64Array): void;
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

  /** More than a player can have modules of one type. */
  const COUNTS = 16;
  /** The estimate's demandWorth: [(stage * COUNTS + mine) * COUNTS + rival]. */
  const demandWorth = Float64Array.from({ length: parts.stages * COUNTS * COUNTS }, (_, i) =>
    parts.demandWorth(Math.floor(i / COUNTS) % COUNTS, i % COUNTS, Math.floor(i / (COUNTS * COUNTS))));

  let boards = 0;
  let blocks = new Int32Array(BLOCK);
  let points = new Int32Array(1);
  let open = new Int32Array(1);
  let demanded = new Int32Array(DEMANDED);
  let progress = new Float64Array(CONTRACTS_IN_PLAY);
  /** The last hatchWorth asked for, and for which stage. */
  let hatches = new Float64Array(1);
  let hatchStage = new Int32Array(1);
  /** The last sum of contractWorth asked for, and with which contracts taken. */
  let contracts = new Float64Array(1);
  let contractsTaken = new Int32Array(1);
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
      hatchStage = roomFor(hatchStage, boards);
      contracts = roomFor(contracts, boards);
      contractsTaken = roomFor(contractsTaken, boards);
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

  /** Works out the estimate's parts of a new board for the station of a full state. */
  function measure(full: State, player: number, board: number): void {
    const station = player + STATION;
    const n = pieceCount(full, station);
    const at = piecesUsed;
    piecesUsed += n;
    pieces = roomFor(pieces, piecesUsed * PARTS);
    pieceScores = roomFor(pieceScores, piecesUsed);
    points[board] = 0 - blockedHatches(full, station);
    open[board] = 0;
    for (let piece = 0; piece < n; piece++) {
      pieceScores[at + piece] = scorePiece(rules, full, player, piece);
      parts.openPiece(full, player, piece, one);
      for (let i = 0; i < PARTS; i++) pieces[(at + piece) * PARTS + i] = one[i]!;
      points[board]! += pieceScores[at + piece]!;
      open[board]! += one[Open.Hatches]!;
    }
    pieceCounts[board] = n;
    piecesAt[board] = at;
    hatchStage[board] = contractsTaken[board] = -1;
    countDemanded(full, player, board);
    for (let i = 0; i < CONTRACTS_IN_PLAY; i++) {
      const done = (full[player + COMPLETED]! >>> i) & 1;
      progress[board * CONTRACTS_IN_PLAY + i] = done ? 0 : parts.progress(full, player, full[CONTRACT + i]!);
    }
  }

  function countDemanded(full: State, player: number, board: number): void {
    for (let i = 0; i < DEMANDED; i++) {
      const type = player + OF_TYPE + 2 * full[DEMAND + i]!;
      demanded[board * DEMANDED + i] = popCount(full[type]!) + popCount(full[type + 1]!);
    }
  }

  function boardOf(full: State, player: number): number {
    const board = addBoard();
    blocks.set(full.subarray(player + BOARD, player + PLAYER_SIZE), board * BLOCK);
    measure(full, player, board);
    return board;
  }

  function findHatches(board: number, stage: number): void {
    let sealable = 0;
    for (let i = piecesAt[board]! * PARTS, end = i + pieceCounts[board]! * PARTS; i < end; i += PARTS) {
      const chance = pieces[i + Open.Chance]!;
      if (chance > 0) sealable += parts.sealWorth(chance, pieces[i + Open.Points]!, pieces[i + Open.Coins]!, stage);
    }
    hatchStage[board] = stage;
    hatches[board] = parts.hatchWorth(open[board]!, sealable, stage);
  }

  function findContracts(s: State, player: number, board: number, taken: number): void {
    contractsTaken[board] = taken;
    contracts[board] = 0;
    for (let i = 0; i < CONTRACTS_IN_PLAY; i++) {
      if ((s[player + COMPLETED]! >>> i) & 1) continue;
      contracts[board]! += parts.contractWorth(s, i, progress[board * CONTRACTS_IN_PLAY + i]!);
    }
  }

  /** What the demands are worth to `seat` if it had `board`. */
  function demandOf(s: State, seat: number, board: number, stage: number): number {
    let worth = 0;
    for (let i = 0; i < DEMANDED; i++) {
      let rival = 0;
      for (let other = 0; other < players; other++) {
        if (other === seat) continue;
        const has = demanded[s[playerAt(compact, other) + BOARD]! * DEMANDED + i]!;
        if (has > rival) rival = has;
      }
      worth += demandWorth[(stage * COUNTS + demanded[board * DEMANDED + i]!) * COUNTS + rival]!;
    }
    return worth;
  }

  const takenOf = (s: State) => s[CONTRACT_TAKEN]! | (s[CONTRACT_TAKEN + 1]! << 1) | (s[CONTRACT_TAKEN + 2]! << 2);

  function values(s: State, out: Float64Array): void {
    const stage = parts.stage(s);
    const taken = takenOf(s);
    for (let seat = 0, player = playerAt(compact, 0); seat < players; seat++, player += COMPACT_PLAYER) {
      const board = s[player + BOARD]!;
      if (hatchStage[board] !== stage) findHatches(board, stage);
      if (contractsTaken[board] !== taken) findContracts(s, player, board, taken);
      out[seat] = parts.total(
        s, player, seat, stage, points[board]!, demandOf(s, seat, board, stage), hatches[board]!, contracts[board]!);
    }
  }

  /**
   * The estimate of `after`, which is `before` (with `board`) and one more piece. Only that piece and those it touches
   * are looked at. The result is exactly that of the full estimate: sums run in the same order.
   */
  function valueAfter(board: number, seat: number, stage: number, demand: number): number {
    const station = mine + STATION;
    const old = piecesAt[board]!;
    const newest = pieceCounts[board]!;
    const low = touchingPieces(after, station, newest, 0) | (newest < 32 ? 1 << newest : 0);
    const high = touchingPieces(after, station, newest, 1) | (newest < 32 ? 0 : 1 << (newest - 32));
    let score = points[board]! + blockedHatches(before, station) - blockedHatches(after, station);
    let hatchCount = open[board]!;
    let sealable = 0;
    for (let piece = 0; piece <= newest; piece++) {
      const at = old + piece;
      let chance: number;
      let gain: number;
      let coins: number;
      if (((piece < 32 ? low : high) >>> (piece & 31)) & 1) {
        parts.openPiece(after, mine, piece, one);
        score += scorePiece(rules, after, mine, piece);
        hatchCount += one[Open.Hatches]!;
        if (piece < newest) {
          score -= pieceScores[at]!;
          hatchCount -= pieces[at * PARTS + Open.Hatches]!;
        }
        chance = one[Open.Chance]!;
        gain = one[Open.Points]!;
        coins = one[Open.Coins]!;
      } else {
        chance = pieces[at * PARTS + Open.Chance]!;
        gain = pieces[at * PARTS + Open.Points]!;
        coins = pieces[at * PARTS + Open.Coins]!;
      }
      if (chance > 0) sealable += parts.sealWorth(chance, gain, coins, stage);
    }
    let contracted = 0;
    for (let i = 0; i < CONTRACTS_IN_PLAY; i++) {
      if ((after[mine + COMPLETED]! >>> i) & 1) continue;
      const done = Math.max(progress[board * CONTRACTS_IN_PLAY + i]!, parts.progress(after, mine, after[CONTRACT + i]!, low, high));
      contracted += parts.contractWorth(after, i, done);
    }
    return parts.total(
      after, mine, seat, stage, score, demand, parts.hatchWorth(hatchCount, sealable, stage), contracted);
  }

  /** Makes `after` equal to `before` again after one placement. */
  function takeBack(): void {
    restoreStation(after, before, mine + STATION, rules.orientations);
    for (let i = 0; i < STATION; i++) after[mine + i] = before[mine + i]!;
    for (let i = 0; i < CONTRACTS_IN_PLAY; i++) after[CONTRACT_TAKEN + i] = before[CONTRACT_TAKEN + i]!;
    after[ACTIONS_LEFT] = before[ACTIONS_LEFT]!;
    after[REACTOR_USED] = before[REACTOR_USED]!;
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
    const stage = parts.stage(before);
    let n = 0;
    if (pieceCount(before, mine + STATION) < MAX_PIECES) {
      if (!tube) before[SHELF + slot] = s[SHELF + slot]!;
      findPlacements(rules, before, mine, tube ? 0 : 1 << slot, tube);
      if (!tube) before[SHELF + slot] = -1;
      n = listPlacements(legal, 0);
    }
    // The type counts after the piece are the same for all places too.
    const trial = addBoard();
    let demand = 0;
    let kept = 0;
    after.set(before);
    for (let i = 0; i < n; i++) {
      const action = legal[i]!;
      place(rules, after, mine, tube ? TUBE_SHAPES + actionSlot(action) : MODULE_SHAPES + s[SHELF + slot]!, action);
      if (i === 0) {
        countDemanded(after, mine, trial);
        demand = demandOf(s, seat, trial, stage);
      }
      const worth = valueAfter(board, seat, stage, demand);
      kept = offer(tube ? action : action & ~SLOT_BITS, worth, kept, tube ? keep.tubes : keep.modules);
      takeBack();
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

  function put(_: Rules, s: State, player: number, shape: number, action: Action): void {
    const board = s[player + BOARD]!;
    const spot = spotOf(board, shape, action);
    let next = spots[spot]!;
    const variant = takenOf(s) | (s[REACTOR_USED]! << 3);
    if (next < 0 || effectsAt[next * VARIANTS + variant] === 0) {
      expand(s, player, board);
      after.set(before);
      place(rules, after, mine, shape, action);
      if (next < 0) next = spots[spot] = boardOf(after, mine);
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
        to[small + BOARD] = boardOf(from, player);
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
    values,
  };
}
