import { type Context, MODULE_SHAPE } from './context.ts';
import { CONTRACTS_IN_PLAY, TYPES } from './deal.ts';
import { lowestBit, popcount } from './geometry/bits.ts';
import { P_JOIN, P_POSE, P_TOUCH, pieceWord, poseRecord } from './geometry/station.ts';
import { R_SHAPE } from './geometry/orientations.ts';
import {
  G_CLAIMED, G_CONTRACTS, P_AIRTIGHT, P_CONTRACT_POINTS, P_DONE, P_MODULES, P_STATION, P_TYPE_COUNT,
} from './layout.ts';
import { Contract, type State } from './types.ts';

const BIRDS = 3;
const BREATHS = 6;
const LOOP_MODULES = 3;
const HUG = 4;

export function moduleAt(ctx: Context, s: State, base: number, piece: number): number {
  const pose = s[pieceWord(base + P_STATION, piece) + P_POSE]!;
  return ctx.orientations.records[poseRecord(pose) + R_SHAPE]! - MODULE_SHAPE;
}

/** Awards the contracts that the newest piece has just completed for this player. */
export function claimContracts(ctx: Context, s: State, base: number, piece: number): void {
  for (let i = 0; i < CONTRACTS_IN_PLAY; i++) {
    const bit = 1 << i;
    if (s[base + P_DONE]! & bit) continue;
    if (!completed(ctx, s, base, s[G_CONTRACTS + i] as Contract, piece)) continue;
    s[base + P_DONE] = s[base + P_DONE]! | bit;
    s[base + P_CONTRACT_POINTS + i] = s[G_CLAIMED]! & bit ? ctx.config.contractLater : ctx.config.contractFirst;
    s[G_CLAIMED] = s[G_CLAIMED]! | bit;
  }
}

/** Stations only grow, so anything newly completed involves the newest piece (or what it sealed). */
function completed(ctx: Context, s: State, base: number, contract: Contract, piece: number): boolean {
  switch (contract) {
    case Contract.OneOfEach:
      for (let type = 0; type < TYPES; type++) if (s[base + P_TYPE_COUNT + type] === 0) return false;
      return true;
    case Contract.Birds:
      return isModule(s, base, piece) && flock(ctx, s, base, piece) >= BIRDS;
    case Contract.HoldYourBreath:
      return popcount(s[base + P_AIRTIGHT]!) + popcount(s[base + P_AIRTIGHT + 1]!) >= BREATHS;
    case Contract.Circles:
      return closesLoop(s, base, piece);
    case Contract.GroupHug:
      return isHugged(s, base, piece);
  }
}

const isModule = (s: State, base: number, piece: number): boolean =>
  ((s[base + P_MODULES + (piece >> 5)]! >>> (piece & 31)) & 1) !== 0;

/** How many modules of the piece's type are connected to it by touching modules of that type. */
function flock(ctx: Context, s: State, base: number, piece: number): number {
  const type = ctx.moduleType[moduleAt(ctx, s, base, piece)]!;
  let seenLo = piece < 32 ? 1 << piece : 0;
  let seenHi = piece < 32 ? 0 : 1 << (piece - 32);
  let todoLo = seenLo;
  let todoHi = seenHi;
  let size = 1;
  while ((todoLo | todoHi) !== 0 && size < BIRDS) {
    let at: number;
    if (todoLo !== 0) {
      at = lowestBit(todoLo);
      todoLo &= todoLo - 1;
    } else {
      at = 32 + lowestBit(todoHi);
      todoHi &= todoHi - 1;
    }
    const word = pieceWord(base + P_STATION, at) + P_TOUCH;
    for (let half = 0; half < 2; half++) {
      const seen = half === 0 ? seenLo : seenHi;
      for (let m = s[word + half]! & s[base + P_MODULES + half]! & ~seen; m !== 0; m &= m - 1) {
        const next = half * 32 + lowestBit(m);
        if (ctx.moduleType[moduleAt(ctx, s, base, next)] !== type) continue;
        const bit = m & -m;
        if (half === 0) {
          seenLo |= bit;
          todoLo |= bit;
        } else {
          seenHi |= bit;
          todoHi |= bit;
        }
        size++;
      }
    }
  }
  return size;
}

function touchingModules(s: State, base: number, piece: number): number {
  const word = pieceWord(base + P_STATION, piece) + P_TOUCH;
  return popcount(s[word]! & s[base + P_MODULES]!) + popcount(s[word + 1]! & s[base + P_MODULES + 1]!);
}

/** Does the newest piece, or a module it touches, now touch four modules? */
function isHugged(s: State, base: number, piece: number): boolean {
  if (isModule(s, base, piece) && touchingModules(s, base, piece) >= HUG) return true;
  const word = pieceWord(base + P_STATION, piece) + P_TOUCH;
  for (let half = 0; half < 2; half++) {
    for (let m = s[word + half]! & s[base + P_MODULES + half]!; m !== 0; m &= m - 1) {
      if (touchingModules(s, base, half * 32 + lowestBit(m)) >= HUG) return true;
    }
  }
  return false;
}

/*
 * A simple cycle through the newest piece with at least three modules on it: a depth-first search over simple paths in
 * the hatch graph. Stations are small and sparse, so exhaustive search is cheap. Merely sharing a 2-connected part of
 * the graph would not be enough: three modules on three parallel paths lie on no common cycle.
 */
function closesLoop(s: State, base: number, root: number): boolean {
  const join = pieceWord(base + P_STATION, root) + P_JOIN;
  if (popcount(s[join]!) + popcount(s[join + 1]!) < 2) return false;
  const modules = popcount(s[base + P_MODULES]!) + popcount(s[base + P_MODULES + 1]!);
  if (modules < LOOP_MODULES) return false;
  return walk(s, base, root, root, 0, 0, 0, isModule(s, base, root) ? 1 : 0);
}

function walk(s: State, base: number, root: number, at: number, depth: number, visitedLo: number, visitedHi: number,
  modules: number): boolean {
  const word = pieceWord(base + P_STATION, at) + P_JOIN;
  for (let half = 0; half < 2; half++) {
    for (let m = s[word + half]!; m !== 0; m &= m - 1) {
      const next = half * 32 + lowestBit(m);
      if (next === root) {
        // Back at the start by a route of at least two other pieces, not by retracing the first step.
        if (depth >= 2 && modules >= LOOP_MODULES) return true;
        continue;
      }
      const bit = m & -m;
      if ((half === 0 ? visitedLo : visitedHi) & bit) continue;
      const found = walk(s, base, root, next, depth + 1, half === 0 ? visitedLo | bit : visitedLo,
        half === 0 ? visitedHi : visitedHi | bit, modules + (isModule(s, base, next) ? 1 : 0));
      if (found) return true;
    }
  }
  return false;
}
