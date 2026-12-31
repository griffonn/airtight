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
import { blockedHatches, MAX_PIECES, pieceCount } from '../engine/geometry/station.ts';
import { ActionKind, actionSlot, type Action, type State } from '../engine/index.ts';
import {
  COMPLETED, CONTRACT, CONTRACT_TAKEN, CONTRACTS_IN_PLAY, DEMAND, DEMANDED, OF_TYPE, PLAYER_SIZE, playerAt, REACTOR_USED,
  SEAT, SHELF, STATION, type Rules,
} from '../engine/layout.ts';
import { MODULE_SHAPES, moduleOfShape, TUBE_SHAPES } from '../engine/pieces.ts';
import { findPlacements, listPlacements } from '../engine/placements.ts';
import { scorePiece } from '../engine/scoring.ts';
import { applyTurnAction, place } from '../engine/turn.ts';
import { createProbe } from './probe.ts';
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
/** Three contracts taken or not; the same and a reactor used or not. */
const TAKEN = 8;
const VARIANTS = 2 * TAKEN;
const UNKNOWN = Infinity;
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
  const { stages } = parts;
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
  /** The estimate's hatchWorth, [board * stages + stage], and its sum of contractWorth, [board * TAKEN + taken]. */
  let hatches = new Float64Array(parts.stages);
  let contracts = new Float64Array(TAKEN);
  let pieceCounts = new Int32Array(1);
  let piecesAt = new Int32Array(1);
  /** [board * KINDS + module or TUBES]: a list in `spots`, 0 if not asked yet. */
  let listAt = new Int32Array(KINDS);
  /** [board * VARIANTS + variant]: what placing its last piece did, in `effects`, 0 if not known yet. */
  let effectsAt = new Int32Array(VARIANTS);

  let piecesUsed = 0;
  let pieces = new Float64Array(PARTS);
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
  const probe = createProbe(rules, estimate, mine, before.length);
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
      hatches = roomFor(hatches, boards * stages);
      contracts = roomFor(contracts, boards * TAKEN);
      pieceCounts = roomFor(pieceCounts, boards);
      piecesAt = roomFor(piecesAt, boards);
      listAt = roomFor(listAt, boards * KINDS);
      effectsAt = roomFor(effectsAt, boards * VARIANTS);
    }
    hatches.fill(UNKNOWN, board * stages, boards * stages);
    contracts.fill(UNKNOWN, board * TAKEN, boards * TAKEN);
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
    points[board] = 0 - blockedHatches(full, station);
    open[board] = 0;
    for (let piece = 0; piece < n; piece++) {
      parts.openPiece(full, player, piece, one);
      for (let i = 0; i < PARTS; i++) pieces[(at + piece) * PARTS + i] = one[i]!;
      points[board]! += scorePiece(rules, full, player, piece);
      open[board]! += one[Open.Hatches]!;
    }
    pieceCounts[board] = n;
    piecesAt[board] = at;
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

  function findHatches(board: number, stage: number): number {
    let sealable = 0;
    for (let i = piecesAt[board]! * PARTS, end = i + pieceCounts[board]! * PARTS; i < end; i += PARTS) {
      const chance = pieces[i + Open.Chance]!;
      if (chance > 0) sealable += parts.sealWorth(chance, pieces[i + Open.Points]!, pieces[i + Open.Coins]!, stage);
    }
    return parts.hatchWorth(open[board]!, sealable, stage);
  }

  function findContracts(s: State, player: number, board: number): number {
    let sum = 0;
    for (let i = 0; i < CONTRACTS_IN_PLAY; i++) {
      if (!((s[player + COMPLETED]! >>> i) & 1)) sum += parts.contractWorth(s, i, progress[board * CONTRACTS_IN_PLAY + i]!);
    }
    return sum;
  }

  /** What the demands are worth to `seat` if it had `board` and one more module of the type `more`. */
  function demandAfter(s: State, seat: number, board: number, more: number, stage: number): number {
    let worth = 0;
    for (let i = 0; i < DEMANDED; i++) {
      let rival = 0;
      for (let other = 0; other < players; other++) {
        if (other === seat) continue;
        const theirs = demanded[s[playerAt(compact, other) + BOARD]! * DEMANDED + i]!;
        if (theirs > rival) rival = theirs;
      }
      const has = demanded[board * DEMANDED + i]! + (s[DEMAND + i] === more ? 1 : 0);
      worth += demandWorth[(stage * COUNTS + has) * COUNTS + rival]!;
    }
    return worth;
  }

  const takenOf = (s: State) => s[CONTRACT_TAKEN]! | (s[CONTRACT_TAKEN + 1]! << 1) | (s[CONTRACT_TAKEN + 2]! << 2);

  /** Per demanded type: the most modules of it that a seat has, that seat, and the most another one has. */
  const most = new Int32Array(DEMANDED);
  const leader = new Int32Array(DEMANDED);
  const second = new Int32Array(DEMANDED);

  function findLeaders(s: State): void {
    for (let i = 0; i < DEMANDED; i++) {
      let top = -1;
      let next = 0;
      for (let seat = 0, at = playerAt(compact, 0) + BOARD; seat < players; seat++, at += COMPACT_PLAYER) {
        const has = demanded[s[at]! * DEMANDED + i]!;
        if (has > top) {
          if (top > 0) next = top;
          top = has;
          leader[i] = seat;
        } else if (has > next) next = has;
      }
      most[i] = top;
      second[i] = next;
    }
  }

  function values(s: State, out: Float64Array): void {
    const stage = parts.stage(s);
    const taken = takenOf(s);
    findLeaders(s);
    for (let seat = 0, player = playerAt(compact, 0); seat < players; seat++, player += COMPACT_PLAYER) {
      const board = s[player + BOARD]!;
      let hatched = hatches[board * stages + stage]!;
      if (hatched === UNKNOWN) hatched = hatches[board * stages + stage] = findHatches(board, stage);
      let contracted = contracts[board * TAKEN + taken]!;
      if (contracted === UNKNOWN) contracted = contracts[board * TAKEN + taken] = findContracts(s, player, board);
      let demand = 0;
      for (let i = 0; i < DEMANDED; i++) {
        const rival = leader[i] === seat ? second[i]! : most[i]!;
        demand += demandWorth[(stage * COUNTS + demanded[board * DEMANDED + i]!) * COUNTS + rival]!;
      }
      out[seat] = parts.total(s, player, seat, stage, points[board]!, demand, hatched, contracted);
    }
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
    let n = 0;
    if (pieceCount(before, mine + STATION) < MAX_PIECES) {
      if (!tube) before[SHELF + slot] = s[SHELF + slot]!;
      findPlacements(rules, before, mine, tube ? 0 : 1 << slot, tube);
      if (!tube) before[SHELF + slot] = -1;
      n = listPlacements(legal, 0);
    }
    let kept = 0;
    if (n > 0) {
      const demand = demandAfter(s, seat, board, tube ? -1 : rules.moduleType[s[SHELF + slot]!]!, parts.stage(before));
      probe.aim(before, seat);
      for (let i = 0; i < n; i++) {
        const action = legal[i]!;
        const shape = tube ? TUBE_SHAPES + actionSlot(action) : MODULE_SHAPES + s[SHELF + slot]!;
        const worth = probe.worth(shape, action, demand);
        kept = offer(tube ? action : action & ~SLOT_BITS, worth, kept, tube ? keep.tubes : keep.modules);
      }
    }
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
