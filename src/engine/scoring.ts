/** The final score, one function per line of the rules' list. Printed and neighbour points are kept as pieces land. */
import { moduleAt } from './contracts.ts';
import type { Context } from './context.ts';
import { CONTRACTS_IN_PLAY, DEMANDS } from './deal.ts';
import { lowestBit, popcount } from './geometry/bits.ts';
import { emptyNeighbours, P_TOUCH, pieceWord, S_BLOCKED } from './geometry/station.ts';
import {
  G_DEMAND, P_AIRTIGHT, P_COINS, P_CONTRACT_POINTS, P_NEIGHBOURS, P_PRINTED, P_STATION, P_TYPE_COUNT,
} from './layout.ts';
import { ModuleType, type ScoreBreakdown, type State } from './types.ts';

const SURROUND_CAP = 4;

/** Points of airtight modules of one type: quarters count touching pieces, gardens count empty cells around them. */
function surroundings(ctx: Context, s: State, base: number, type: ModuleType): number {
  let points = 0;
  for (let half = 0; half < 2; half++) {
    for (let m = s[base + P_AIRTIGHT + half]!; m !== 0; m &= m - 1) {
      const piece = half * 32 + lowestBit(m);
      if (ctx.moduleType[moduleAt(ctx, s, base, piece)] !== type) continue;
      let n: number;
      if (type === ModuleType.Quarters) {
        const touch = pieceWord(base + P_STATION, piece) + P_TOUCH;
        n = popcount(s[touch]!) + popcount(s[touch + 1]!);
      } else {
        n = emptyNeighbours(s, base + P_STATION, ctx.orientations.records, piece);
      }
      points += Math.min(SURROUND_CAP, n);
    }
  }
  return points;
}

const blocked = (ctx: Context, s: State, seat: number): number =>
  -s[ctx.playerBase[seat]! + P_STATION + S_BLOCKED]! | 0;

function contracts(ctx: Context, s: State, seat: number): number {
  let points = 0;
  for (let i = 0; i < CONTRACTS_IN_PLAY; i++) points += s[ctx.playerBase[seat]! + P_CONTRACT_POINTS + i]!;
  return points;
}

function demand(ctx: Context, s: State, seat: number): number {
  let points = 0;
  for (let i = 0; i < DEMANDS; i++) {
    const at = P_TYPE_COUNT + s[G_DEMAND + i]!;
    const mine = s[ctx.playerBase[seat]! + at]!;
    if (mine === 0) continue;
    let most = true;
    for (let p = 0; p < ctx.config.players; p++) if (s[ctx.playerBase[p]! + at]! > mine) most = false;
    if (most) points += ctx.config.demandPoints;
  }
  return points;
}

function coins(ctx: Context, s: State, seat: number): number {
  const per = ctx.config.coinsPerPoint;
  return per === 0 ? 0 : (s[ctx.playerBase[seat]! + P_COINS]! / per) | 0;
}

export function totals(ctx: Context, s: State, out: Int32Array): void {
  for (let seat = 0; seat < ctx.config.players; seat++) {
    const base = ctx.playerBase[seat]!;
    out[seat] = s[base + P_PRINTED]! + s[base + P_NEIGHBOURS]! + blocked(ctx, s, seat)
      + surroundings(ctx, s, base, ModuleType.Quarters) + surroundings(ctx, s, base, ModuleType.Garden)
      + contracts(ctx, s, seat) + demand(ctx, s, seat) + coins(ctx, s, seat);
  }
}

export function scores(ctx: Context, s: State): ScoreBreakdown[] {
  return ctx.playerBase.map((base, seat) => {
    const parts = {
      printed: s[base + P_PRINTED]!,
      neighbours: s[base + P_NEIGHBOURS]!,
      blocked: blocked(ctx, s, seat),
      quarters: surroundings(ctx, s, base, ModuleType.Quarters),
      gardens: surroundings(ctx, s, base, ModuleType.Garden),
      contracts: contracts(ctx, s, seat),
      demand: demand(ctx, s, seat),
      coins: coins(ctx, s, seat),
    };
    return { ...parts, total: Object.values(parts).reduce((a, b) => a + b, 0) };
  });
}
