/**
 * One predicate per contract, asked right after a player places a piece. A contract not completed before can only be
 * completed through the newest piece, so the predicates may look just there.
 */
import { lowestBit, popCount } from './geometry/bits.ts';
import { linkedPieces, pieceCount, pieceShape, touchingPieces } from './geometry/station.ts';
import {
  AIRTIGHT_MODULES, COMPLETED, CONTRACT, CONTRACT_POINTS, CONTRACT_TAKEN, CONTRACTS_IN_PLAY, OF_TYPE, STATION, TYPES,
  type Rules,
} from './layout.ts';
import { moduleOfShape } from './pieces.ts';
import { Contract } from './types.ts';

type IsComplete = (rules: Rules, s: Int32Array, player: number, newest: number) => boolean;

const oneOfEach: IsComplete = (_rules, s, player) => {
  for (let t = 0; t < TYPES; t++) {
    if ((s[player + OF_TYPE + 2 * t]! | s[player + OF_TYPE + 2 * t + 1]!) === 0) return false;
  }
  return true;
};

const birdsOfAFeather: IsComplete = (rules, s, player, newest) => {
  const module = moduleOfShape(pieceShape(s, player + STATION, newest));
  if (module < 0) return false;
  const type = player + OF_TYPE + 2 * rules.moduleType[module]!;
  // Flood from the new module through touching modules of its type.
  let low = newest < 32 ? 1 << newest : 0;
  let high = newest < 32 ? 0 : 1 << (newest - 32);
  let todoLow = low;
  let todoHigh = high;
  while ((todoLow | todoHigh) !== 0) {
    const piece = todoLow !== 0 ? lowestBit(todoLow) : 32 + lowestBit(todoHigh);
    if (todoLow !== 0) todoLow &= todoLow - 1;
    else todoHigh &= todoHigh - 1;
    const foundLow = touchingPieces(s, player + STATION, piece, 0) & s[type]! & ~low;
    const foundHigh = touchingPieces(s, player + STATION, piece, 1) & s[type + 1]! & ~high;
    low |= foundLow;
    high |= foundHigh;
    todoLow |= foundLow;
    todoHigh |= foundHigh;
  }
  return popCount(low) + popCount(high) >= 3;
};

/** Airtight modules for Hold Your Breath. */
export const BREATH = 7;
const holdYourBreath: IsComplete = (_rules, s, player) => s[player + AIRTIGHT_MODULES]! >= BREATH;

// Scratch for the loop search. A set of pieces is two 32-bit words.
const free = new Int32Array(2); // pieces that may still join the path
const modules = new Int32Array(2);
const path = new Int32Array(64);
const untried = new Int32Array(128);

const has = (set: Int32Array, piece: number) => (set[piece >> 5]! >>> (piece & 31)) & 1;

/** Drops pieces with fewer than two neighbours until none is left: a loop uses only what remains. */
function findCore(s: Int32Array, station: number): void {
  const count = pieceCount(s, station);
  free[0] = count >= 32 ? -1 : (1 << count) - 1;
  free[1] = count <= 32 ? 0 : count >= 64 ? -1 : (1 << (count - 32)) - 1;
  for (let changed = true; changed; ) {
    changed = false;
    for (let piece = 0; piece < count; piece++) {
      if (!has(free, piece)) continue;
      const links = popCount(linkedPieces(s, station, piece, 0) & free[0]!)
        + popCount(linkedPieces(s, station, piece, 1) & free[1]!);
      if (links < 2) {
        free[piece >> 5]! &= ~(1 << (piece & 31));
        changed = true;
      }
    }
  }
}

/** A simple cycle through the newest piece with at least three modules on it, by depth-first search over paths. */
const goingInCircles: IsComplete = (_rules, s, player, newest) => {
  const station = player + STATION;
  if (popCount(linkedPieces(s, station, newest, 0)) + popCount(linkedPieces(s, station, newest, 1)) < 2) return false;
  findCore(s, station);
  if (!has(free, newest)) return false;
  modules[0] = modules[1] = 0;
  for (let t = 0; t < TYPES; t++) {
    modules[0] |= s[player + OF_TYPE + 2 * t]! & free[0]!;
    modules[1] |= s[player + OF_TYPE + 2 * t + 1]! & free[1]!;
  }
  if (popCount(modules[0]!) + popCount(modules[1]!) < 3) return false;

  let depth = 0;
  let onPath = has(modules, newest);
  path[0] = newest;
  free[newest >> 5]! &= ~(1 << (newest & 31));
  untried[0] = linkedPieces(s, station, newest, 0) & free[0]!;
  untried[1] = linkedPieces(s, station, newest, 1) & free[1]!;
  while (depth >= 0) {
    const word = untried[2 * depth] !== 0 ? 0 : 1;
    const set = untried[2 * depth + word]!;
    if (set === 0) {
      const left = path[depth--]!;
      free[left >> 5]! |= 1 << (left & 31);
      onPath -= has(modules, left);
      continue;
    }
    untried[2 * depth + word] = set & (set - 1);
    const next = 32 * word + lowestBit(set);
    path[++depth] = next;
    free[next >> 5]! &= ~(1 << (next & 31));
    onPath += has(modules, next);
    // Three modules on the path also make the cycle long enough to be a real one.
    if (onPath >= 3 && (linkedPieces(s, station, next, newest >> 5) >>> (newest & 31)) & 1) return true;
    untried[2 * depth] = linkedPieces(s, station, next, 0) & free[0]!;
    untried[2 * depth + 1] = linkedPieces(s, station, next, 1) & free[1]!;
  }
  return false;
};

function isHugged(s: Int32Array, player: number, piece: number): boolean {
  let low = 0;
  let high = 0;
  for (let t = 0; t < TYPES; t++) {
    low |= s[player + OF_TYPE + 2 * t]!;
    high |= s[player + OF_TYPE + 2 * t + 1]!;
  }
  if (!(((piece < 32 ? low : high) >>> (piece & 31)) & 1)) return false;
  return popCount(touchingPieces(s, player + STATION, piece, 0) & low)
    + popCount(touchingPieces(s, player + STATION, piece, 1) & high) >= 4;
}

const groupHug: IsComplete = (_rules, s, player, newest) => {
  if (moduleOfShape(pieceShape(s, player + STATION, newest)) < 0) return false;
  if (isHugged(s, player, newest)) return true;
  for (let word = 0; word < 2; word++) {
    for (let set = touchingPieces(s, player + STATION, newest, word); set !== 0; set &= set - 1) {
      if (isHugged(s, player, 32 * word + lowestBit(set))) return true;
    }
  }
  return false;
};

export const CONTRACTS: Readonly<Record<Contract, IsComplete>> = {
  [Contract.OneOfEach]: oneOfEach,
  [Contract.Birds]: birdsOfAFeather,
  [Contract.HoldYourBreath]: holdYourBreath,
  [Contract.Circles]: goingInCircles,
  [Contract.GroupHug]: groupHug,
};

/** Awards the contracts the newest piece completed. */
export function checkContracts(rules: Rules, s: Int32Array, player: number, newest: number): void {
  for (let i = 0; i < CONTRACTS_IN_PLAY; i++) {
    if ((s[player + COMPLETED]! >>> i) & 1) continue;
    if (!CONTRACTS[s[CONTRACT + i] as Contract](rules, s, player, newest)) continue;
    s[player + COMPLETED]! |= 1 << i;
    s[player + CONTRACT_POINTS + i] = s[CONTRACT_TAKEN + i] ? rules.config.contractLater : rules.config.contractFirst;
    s[CONTRACT_TAKEN + i] = 1;
  }
}
