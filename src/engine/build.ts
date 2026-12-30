/** Resolving a placement, in the order the rules give: pay, seal, contracts. */
import { claimContracts, moduleAt } from './contracts.ts';
import type { Context } from './context.ts';
import { lowestBit } from './geometry/bits.ts';
import { R_W, R_H } from './geometry/orientations.ts';
import {
  P_TOUCH, pieceWord, placePiece, S_MAXX, S_MAXY, S_MINX, S_MINY, windowStart,
} from './geometry/station.ts';
import {
  debtAmount, debtCreditor, G_ACTIONS, G_REACTOR_USED, P_AIRTIGHT, P_COINS, P_DEBTS, P_FREE_TUBES, P_MODULES,
  P_NEIGHBOURS, P_OWED, P_PRINTED, P_STATION, P_TYPE_COUNT,
} from './layout.ts';
import { ModuleType, type State } from './types.ts';

/** Places the oriented piece at torus position (tx, ty) and returns its index. Sealed pieces end up in ctx.sealed. */
export function place(ctx: Context, s: State, base: number, rec: number, tx: number, ty: number): number {
  const records = ctx.orientations.records;
  const station = base + P_STATION;
  // Only one unwrapped position in the window has these torus coordinates.
  const left = windowStart(s[station + S_MINX]!, s[station + S_MAXX]!, records[rec + R_W]!);
  const top = windowStart(s[station + S_MINY]!, s[station + S_MAXY]!, records[rec + R_H]!);
  return placePiece(s, station, records, rec, left + ((tx - left) & 31), top + ((ty - top) & 31), ctx.sealed);
}

/** Bookkeeping for a newly placed module: ownership, printed points and neighbour points. */
export function addModule(ctx: Context, s: State, base: number, piece: number, module: number): void {
  const type = ctx.moduleType[module]!;
  s[base + P_MODULES + (piece >> 5)] = s[base + P_MODULES + (piece >> 5)]! | (1 << (piece & 31));
  s[base + P_TYPE_COUNT + type] = s[base + P_TYPE_COUNT + type]! + 1;
  s[base + P_PRINTED] = s[base + P_PRINTED]! + ctx.modulePoints[module]!;
  const touch = pieceWord(base + P_STATION, piece) + P_TOUCH;
  let points = 0;
  for (let half = 0; half < 2; half++) {
    for (let m = s[touch + half]! & s[base + P_MODULES + half]!; m !== 0; m &= m - 1) {
      const other = moduleAt(ctx, s, base, half * 32 + lowestBit(m));
      if (ctx.moduleType[other] === ctx.namedType[module]) points += ctx.namedScore[module]!;
      if (ctx.namedType[other] === type) points += ctx.namedScore[other]!;
    }
  }
  s[base + P_NEIGHBOURS] = s[base + P_NEIGHBOURS]! + points;
}

/** Pays the debts and rewards of everything just sealed, then checks contracts. The price is already paid. */
export function settle(ctx: Context, s: State, base: number, piece: number): void {
  const sealed = ctx.sealed;
  const n = sealed[0]!;
  // All debts are paid before any reward, so that engine coins can't fund them.
  for (let i = 1; i <= n; i++) {
    const at = base + P_DEBTS + sealed[i]!;
    const word = s[at]!;
    if (word === 0) continue;
    const amount = debtAmount(word);
    s[base + P_COINS] = s[base + P_COINS]! - amount;
    s[base + P_OWED] = s[base + P_OWED]! - amount;
    const creditor = ctx.playerBase[debtCreditor(word)]!;
    s[creditor + P_COINS] = s[creditor + P_COINS]! + amount;
    s[at] = 0;
  }
  for (let i = 1; i <= n; i++) {
    const at = sealed[i]!;
    const half = base + P_MODULES + (at >> 5);
    if ((s[half]! & (1 << (at & 31))) === 0) continue; // hub or tube
    s[base + P_AIRTIGHT + (at >> 5)] = s[base + P_AIRTIGHT + (at >> 5)]! | (1 << (at & 31));
    const module = moduleAt(ctx, s, base, at);
    switch (ctx.moduleType[module]) {
      case ModuleType.Tank:
        s[base + P_FREE_TUBES] = s[base + P_FREE_TUBES]! + 1;
        break;
      case ModuleType.Engine:
        s[base + P_COINS] = s[base + P_COINS]! + ctx.config.engineCoinsPerHatch * ctx.moduleHatches[module]!;
        break;
      case ModuleType.Reactor:
        if (s[G_REACTOR_USED] === 0) {
          s[G_REACTOR_USED] = 1;
          s[G_ACTIONS] = s[G_ACTIONS]! + 1;
        }
        break;
    }
  }
  claimContracts(ctx, s, base, piece);
}
