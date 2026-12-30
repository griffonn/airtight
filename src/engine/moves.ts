/*
 * Which actions are legal in the turn phase. Geometry says where a piece fits; this file adds what the player can pay
 * for, including the debts that a particular position would trigger.
 */
import { pieceKey, Y_SHIFT } from './actions.ts';
import { type Context, MODULE_SHAPE, TUBE_SHAPE, TUBE_SHAPES } from './context.ts';
import { SHELF } from './deal.ts';
import { lowestBit, popcount } from './geometry/bits.ts';
import { R_T } from './geometry/orientations.ts';
import { findPlacements, sealing, selfSealing } from './geometry/search.ts';
import { openHatches } from './geometry/station.ts';
import {
  debtAmount, G_ACTIONS, G_AGE, G_SEAT, G_SHELF, G_TAGS, G_TUBE_BOUGHT, P_COINS, P_DEBTS, P_FREE_TUBES, P_MODULES,
  P_OWED, P_STATION,
} from './layout.ts';
import { TAGS } from './tags.ts';
import { ActionKind, type State } from './types.ts';

/** The top rival tag on a slot and who put it: top | seat << 8. Ties go to the first seat clockwise from the buyer. */
export function topRival(ctx: Context, s: State, buyer: number, slot: number): number {
  const players = ctx.config.players;
  let top = 0;
  let owner = 0;
  for (let k = 1; k < players; k++) {
    const seat = (buyer + k) % players;
    const tag = TAGS[(s[G_TAGS + seat]! - 1) * 5 + slot]!;
    if (tag > top) {
      top = tag;
      owner = seat;
    }
  }
  return top | (owner << 8);
}

export const ownTag = (s: State, seat: number, slot: number): number => TAGS[(s[G_TAGS + seat]! - 1) * 5 + slot]!;

export const bountyOn = (ctx: Context, s: State, slot: number): number =>
  s[G_AGE + slot]! * ctx.config.bountyPerRound;

export const tubeCostNow = (ctx: Context, s: State, base: number): number =>
  s[base + P_FREE_TUBES]! > 0 ? 0 : ctx.config.tubeCost;

/** Fills ctx.rows with every legal Buy and Tube position for the player to move. */
export function findMoves(ctx: Context, s: State): void {
  const rows = ctx.rows;
  rows.length = 0;
  rows.total = 0;
  const seat = s[G_SEAT]!;
  const base = ctx.playerBase[seat]!;
  const coins = s[base + P_COINS]!;
  const owed = s[base + P_OWED]!;
  const station = base + P_STATION;
  // Positions only need checking when sealing everything that owes could be unaffordable.
  let debtors = -1;

  if (s[G_ACTIONS]! > 0) {
    for (let slot = 0; slot < SHELF; slot++) {
      const module = s[G_SHELF + slot]!;
      if (module < 0) continue;
      const bounty = bountyOn(ctx, s, slot);
      const top = topRival(ctx, s, seat, slot) & 255;
      const own = ownTag(s, seat, slot);
      // What is left for debts once the price now is paid; a bounty larger than the tags adds to it.
      const budget = coins - ctx.rule.toBank(own, top) - ctx.rule.toOwner(own, top) + bounty;
      if (budget < 0) continue;
      const debt = ctx.rule.debt(top, bounty);
      const check = owed + debt > budget;
      if (check && debtors < 0) debtors = collectDebtors(ctx, s, base);
      addPiece(ctx, s, station, MODULE_SHAPE + module, ActionKind.Buy, slot, check ? debtors : -1, budget, debt);
    }
  }

  if (s[base + P_FREE_TUBES]! > 0 || s[G_TUBE_BOUGHT] === 0) {
    const budget = coins - tubeCostNow(ctx, s, base);
    if (budget < 0) return;
    const check = owed > budget;
    if (check && debtors < 0) debtors = collectDebtors(ctx, s, base);
    for (let shape = 0; shape < TUBE_SHAPES; shape++) {
      addPiece(ctx, s, station, TUBE_SHAPE + shape, ActionKind.Tube, shape, check ? debtors : -1, budget, 0);
    }
  }
}

/** `debtors` is -1 if no position can be unaffordable, else the number collected. */
function addPiece(ctx: Context, s: State, station: number, shape: number, kind: number, index: number,
  debtors: number, budget: number, newDebt: number): void {
  const { records, offset } = ctx.orientations;
  for (let t = 0; t < 8; t++) {
    const rec = offset[shape * 8 + t]!;
    if (rec < 0) continue;
    const first = ctx.rows.length;
    findPlacements(s, station, records, rec, pieceKey(kind, index, records[rec + R_T]!), Y_SHIFT, ctx.rows);
    if (debtors >= 0) dropUnaffordable(ctx, s, station, rec, first, debtors, budget, newDebt);
  }
}

/** Gathers the player's modules that owe money and could still be sealed. */
function collectDebtors(ctx: Context, s: State, base: number): number {
  let n = 0;
  for (let word = 0; word < 2; word++) {
    for (let mask = s[base + P_MODULES + word]!; mask !== 0; mask &= mask - 1) {
      const piece = word * 32 + lowestBit(mask);
      const debt = debtAmount(s[base + P_DEBTS + piece]!);
      if (debt === 0) continue;
      const open = openHatches(s, base + P_STATION, ctx.orientations.records, piece, ctx.open[n]!);
      if (open < 0) continue;
      ctx.openCount[n] = open;
      ctx.openDebt[n] = debt;
      n++;
    }
  }
  return n;
}

/** Removes, from the rows added since `first`, the positions whose triggered debts exceed the budget. */
function dropUnaffordable(ctx: Context, s: State, station: number, rec: number, first: number, debtors: number,
  budget: number, newDebt: number): void {
  const { rows, openMask, openDebt, orientations: { records } } = ctx;
  let kept = first;
  for (let e = first; e < rows.length; e++) {
    const key = rows.keys[e]!;
    const row = (key >>> Y_SHIFT) & 31;
    const before = rows.masks[e]!;
    let mask = before;
    const self = newDebt > 0 ? selfSealing(s, station, records, rec, row) : 0;
    for (let d = 0; d < debtors; d++) openMask[d] = sealing(records, rec, row, ctx.open[d]!, ctx.openCount[d]!);
    for (let left = before; left !== 0; left &= left - 1) {
      const bit = left & -left;
      let due = self & bit ? newDebt : 0;
      for (let d = 0; d < debtors; d++) if (openMask[d]! & bit) due += openDebt[d]!;
      if (due > budget) mask &= ~bit;
    }
    rows.total -= popcount(before ^ mask);
    if (mask === 0) continue;
    rows.keys[kept] = key;
    rows.masks[kept] = mask;
    kept++;
  }
  rows.length = kept;
}
