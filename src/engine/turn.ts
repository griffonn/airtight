/** A turn: buy or scavenge, tubes before, between and after, then end. */
import { actionKind, actionOrientation, actionSlot, actionX, actionY, END_TURN, SCAVENGE } from './actions.ts';
import { AIRTIGHT_BONUS } from './airtight.ts';
import { checkContracts } from './contracts.ts';
import { lowestBit, nthBit, popCount } from './geometry/bits.ts';
import { legalColumns, originWindow, unwrapOrigin } from './geometry/placement.ts';
import { MAX_PIECES, MIN_X, MIN_Y, pieceCount, pieceShape, placePiece } from './geometry/station.ts';
import {
  ACTED, ACTIONS_LEFT, AGE, AIRTIGHT_MODULES, COINS, FREE_TUBES, OF_TYPE, playerAt, REACTOR_USED,
  SEAT, SHELF, SLOTS, STATION, TAGS, TUBE_BOUGHT, type Rules,
} from './layout.ts';
import { MODULE_SHAPES, moduleOfShape, TUBE_SHAPES, TUBES } from './pieces.ts';
import { findPlacements, listPlacements, PER_ROW, placements } from './placements.ts';
import type { Random } from './rng.ts';
import { ActionKind, type Action, type ModuleType } from './types.ts';

export function startTurn(s: Int32Array, seat: number): void {
  s[SEAT] = seat;
  s[ACTIONS_LEFT] = 1;
  s[ACTED] = 0;
  s[TUBE_BOUGHT] = 0;
  s[REACTOR_USED] = 0;
}

/** Runs the pricing rule, leaving every seat's gain in rules.gains, and returns the buyer's, bounty included. */
function settle(rules: Rules, s: Int32Array, slot: number): number {
  const buyer = s[SEAT]!;
  rules.pricing.settle(s, TAGS, rules.players, buyer, slot, rules.gains);
  return rules.gains[buyer]! + rules.config.bountyPerRound * s[AGE + slot]!;
}

export function mayBuy(rules: Rules, s: Int32Array, player: number, slot: number): boolean {
  return s[ACTIONS_LEFT]! > 0 && s[SHELF + slot]! >= 0 && s[player + COINS]! + settle(rules, s, slot) >= 0;
}

export function mayPlaceTube(rules: Rules, s: Int32Array, player: number): boolean {
  if (s[player + FREE_TUBES]! > 0) return true;
  const { tubeCost, tubeTakesAction } = rules.config;
  return s[TUBE_BOUGHT] === 0 && s[player + COINS]! >= tubeCost && (!tubeTakesAction || s[ACTIONS_LEFT]! > 0);
}

const hasRoom = (s: Int32Array, player: number) => pieceCount(s, player + STATION) < MAX_PIECES;

function findTurnPlacements(rules: Rules, s: Int32Array): void {
  const player = playerAt(rules, s[SEAT]!);
  let buyable = 0;
  let tubes = false;
  if (hasRoom(s, player)) {
    for (let slot = 0; slot < SLOTS; slot++) if (mayBuy(rules, s, player, slot)) buyable |= 1 << slot;
    tubes = mayPlaceTube(rules, s, player);
  }
  findPlacements(rules, s, player, buyable, tubes);
}

/** Writes the legal actions in ascending order. */
export function legalTurn(rules: Rules, s: Int32Array, out: Int32Array): number {
  findTurnPlacements(rules, s);
  let n = listPlacements(out, 0);
  // Scavenge and EndTurn are small numbers: they go before all but the few placements at x = 0, y = 0.
  if (s[ACTIONS_LEFT]! > 0) n = insert(out, n, SCAVENGE);
  if (s[ACTED]) n = insert(out, n, END_TURN);
  return n;
}

/** Inserts into the ascending list out[0..n). */
function insert(out: Int32Array, n: number, action: Action): number {
  let at = n;
  for (; at > 0 && out[at - 1]! > action; at--) out[at] = out[at - 1]!;
  out[at] = action;
  return n + 1;
}

export function sampleTurn(rules: Rules, s: Int32Array, random: Random): Action {
  findTurnPlacements(rules, s);
  const { total, rowLength, head, columns } = placements;
  const scavenge = s[ACTIONS_LEFT]! > 0 ? 1 : 0;
  let k = random(total + scavenge + s[ACTED]!);
  if (k >= total) return k === total && scavenge ? SCAVENGE : END_TURN;
  for (let rows = placements.rows; ; rows &= rows - 1) {
    const row = lowestBit(rows);
    for (let e = row * PER_ROW, end = e + rowLength[row]!; e < end; e++) {
      const count = popCount(columns[e]!);
      if (k < count) return head[e]! | (nthBit(columns[e]!, k) << 9);
      k -= count;
    }
  }
}

export function isLegalTurn(rules: Rules, s: Int32Array, action: Action): boolean {
  if (action === SCAVENGE) return s[ACTIONS_LEFT]! > 0;
  if (action === END_TURN) return s[ACTED] === 1;
  const kind = actionKind(action);
  if ((kind !== ActionKind.Buy && kind !== ActionKind.Tube) || action >>> 19 !== 0) return false;
  const player = playerAt(rules, s[SEAT]!);
  const station = player + STATION;
  if (!hasRoom(s, player)) return false;
  const index = actionSlot(action);
  let shape: number;
  if (kind === ActionKind.Buy) {
    if (index >= SLOTS || !mayBuy(rules, s, player, index)) return false;
    shape = MODULE_SHAPES + s[SHELF + index]!;
  } else {
    if (index >= TUBES.length || !mayPlaceTube(rules, s, player)) return false;
    shape = TUBE_SHAPES + index;
  }
  const table = rules.orientations;
  const record = shape * 8 + actionOrientation(action);
  if (!table.distinct[record]) return false;
  const y = actionY(action);
  if (((originWindow(s, station, MIN_Y, table.height[record]!) >>> y) & 1) === 0) return false;
  const window = originWindow(s, station, MIN_X, table.width[record]!);
  return ((legalColumns(s, station, table, record, y, window) >>> actionX(action)) & 1) === 1;
}

/** A piece of this shape has just become airtight. */
export function seal(rules: Rules, s: Int32Array, player: number, shape: number): void {
  const module = moduleOfShape(shape);
  if (module < 0) return;
  s[player + AIRTIGHT_MODULES]!++;
  AIRTIGHT_BONUS[rules.moduleType[module] as ModuleType](rules, s, player, rules.orientations.hatchCount[shape * 8]!);
}

/** Places a piece of a player and resolves it: airtight bonuses, then contracts. */
export function place(rules: Rules, s: Int32Array, player: number, shape: number, action: Action): void {
  const station = player + STATION;
  const table = rules.orientations;
  const orientation = actionOrientation(action);
  const record = shape * 8 + orientation;
  const ox = unwrapOrigin(s, station, MIN_X, table.width[record]!, actionX(action));
  const oy = unwrapOrigin(s, station, MIN_Y, table.height[record]!, actionY(action));
  const newest = pieceCount(s, station);
  const sealed = placePiece(s, station, table, shape, orientation, ox, oy, rules.sealed);

  const module = moduleOfShape(shape);
  if (module >= 0) s[player + OF_TYPE + 2 * rules.moduleType[module]! + (newest >> 5)]! |= 1 << (newest & 31);
  for (let i = 0; i < sealed; i++) seal(rules, s, player, pieceShape(s, station, rules.sealed[i]!));
  checkContracts(rules, s, player, newest);
}

/** Applies a buy, tube or scavenge. EndTurn belongs to the round. The search passes a `put` that remembers results. */
export function applyTurnAction(rules: Rules, s: Int32Array, action: Action, put = place): void {
  const player = playerAt(rules, s[SEAT]!);
  const kind = actionKind(action);
  if (kind === ActionKind.Tube) {
    if (s[player + FREE_TUBES]! > 0) s[player + FREE_TUBES]!--;
    else {
      s[player + COINS]! -= rules.config.tubeCost;
      s[TUBE_BOUGHT] = 1;
      if (rules.config.tubeTakesAction) {
        s[ACTIONS_LEFT]!--;
        s[ACTED] = 1;
      }
    }
    put(rules, s, player, TUBE_SHAPES + actionSlot(action), action);
    return;
  }
  s[ACTIONS_LEFT]!--;
  s[ACTED] = 1;
  if (kind === ActionKind.Scavenge) {
    s[player + COINS]! += rules.config.scavengeCoins;
    return;
  }
  const slot = actionSlot(action);
  const module = s[SHELF + slot]!;
  settle(rules, s, slot);
  for (let seat = 0; seat < rules.players; seat++) s[playerAt(rules, seat) + COINS]! += rules.gains[seat]!;
  s[player + COINS]! += rules.config.bountyPerRound * s[AGE + slot]!;
  s[SHELF + slot] = -1;
  s[AGE + slot] = 0;
  put(rules, s, player, MODULE_SHAPES + module, action);
}
