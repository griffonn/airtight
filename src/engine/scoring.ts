/** The final score, in the order of the rules page. Also used mid-game: "if the game ended now". */
import { lowestBit, popCount } from './geometry/bits.ts';
import {
  blockedHatches, MAX_PIECES, linkedPieces, pieceCount, pieceShape, touchingPieces, unmetHatches,
} from './geometry/station.ts';
import {
  COINS, CONTRACT_POINTS, CONTRACTS_IN_PLAY, DEMAND, DEMANDED, OF_TYPE, playerAt, STATION, TOMATOES, TYPES, type Rules,
} from './layout.ts';
import { moduleOfShape } from './pieces.ts';
import { ModuleType } from './types.ts';

/** Indices into the array scoreStation fills, in the order of ScoreBreakdown. */
export const Part = { Printed: 0, Neighbours: 1, Blocked: 2, Quarters: 3, Gardens: 4, Contracts: 5, Demand: 6, Coins: 7 } as const;
export const PARTS = 8;

const modulesOfType = (s: Int32Array, player: number, type: number) =>
  popCount(s[player + OF_TYPE + 2 * type]!) + popCount(s[player + OF_TYPE + 2 * type + 1]!);

function demandPoints(rules: Rules, s: Int32Array, seat: number): number {
  let points = 0;
  for (let i = 0; i < DEMANDED; i++) {
    const type = s[DEMAND + i]!;
    let most = 1;
    for (let other = 0; other < rules.players; other++) most = Math.max(most, modulesOfType(s, playerAt(rules, other), type));
    if (modulesOfType(s, playerAt(rules, seat), type) === most) points += rules.config.demandPoints;
  }
  return points;
}

/**
 * Writes the set of pieces a piece is linked to: those its hatches meet, and on from tubes and the hub, not from
 * modules. The tubes on the way are in it as well.
 */
export function linkedThrough(s: Int32Array, station: number, piece: number, out: Int32Array): void {
  let low = linkedPieces(s, station, piece, 0);
  let high = linkedPieces(s, station, piece, 1);
  let todoLow = low;
  let todoHigh = high;
  while ((todoLow | todoHigh) !== 0) {
    let next: number;
    if (todoLow !== 0) {
      next = lowestBit(todoLow);
      todoLow &= todoLow - 1;
    } else {
      next = 32 + lowestBit(todoHigh);
      todoHigh &= todoHigh - 1;
    }
    if (moduleOfShape(pieceShape(s, station, next)) >= 0) continue;
    const moreLow = linkedPieces(s, station, next, 0) & ~low;
    const moreHigh = linkedPieces(s, station, next, 1) & ~high;
    low |= moreLow;
    high |= moreHigh;
    todoLow |= moreLow;
    todoHigh |= moreHigh;
  }
  // A chain of tubes can lead back.
  if (piece < 32) low &= ~(1 << piece);
  else high &= ~(1 << (piece & 31));
  out[0] = low;
  out[1] = high;
}

const linked = new Int32Array(2);

/** What a module scores for its icons. */
function iconPoints(rules: Rules, s: Int32Array, player: number, piece: number, module: number): number {
  const station = player + STATION;
  if (rules.wantsTouch[module]) {
    return countIcons(s, player, rules.touchPoints, module, touchingPieces(s, station, piece, 0), touchingPieces(s, station, piece, 1));
  }
  if (!rules.wantsLink[module]) return 0;
  linkedThrough(s, station, piece, linked);
  return countIcons(s, player, rules.linkPoints, module, linked[0]!, linked[1]!);
}

/** The points of a module's row in `table` for the modules in a set of pieces. */
export function countIcons(s: Int32Array, player: number, table: Int32Array, module: number, low: number, high: number): number {
  let points = 0;
  for (let t = 0; t < TYPES; t++) {
    const each = table[module * TYPES + t]!;
    if (each === 0) continue;
    points += each * (popCount(low & s[player + OF_TYPE + 2 * t]!) + popCount(high & s[player + OF_TYPE + 2 * t + 1]!));
  }
  return points;
}

/**
 * Writes for every piece how many modules lie between it and the hub on the way with the fewest, walking from piece to
 * piece where hatches meet.
 */
export function walkToHub(s: Int32Array, station: number, out: Int32Array): void {
  let seenLow = 1; // the hub
  let seenHigh = 0;
  let todoLow = 1;
  let todoHigh = 0;
  for (let rooms = 0; (todoLow | todoHigh) !== 0; rooms++) {
    let behindLow = 0; // reached only through a module
    let behindHigh = 0;
    while ((todoLow | todoHigh) !== 0) {
      let piece: number;
      if (todoLow !== 0) {
        piece = lowestBit(todoLow);
        todoLow &= todoLow - 1;
      } else {
        piece = 32 + lowestBit(todoHigh);
        todoHigh &= todoHigh - 1;
      }
      out[piece] = rooms;
      const nextLow = linkedPieces(s, station, piece, 0) & ~seenLow;
      const nextHigh = linkedPieces(s, station, piece, 1) & ~seenHigh;
      if (moduleOfShape(pieceShape(s, station, piece)) >= 0) {
        behindLow |= nextLow;
        behindHigh |= nextHigh;
      } else {
        seenLow |= nextLow;
        seenHigh |= nextHigh;
        todoLow |= nextLow;
        todoHigh |= nextHigh;
      }
    }
    todoLow = behindLow & ~seenLow;
    todoHigh = behindHigh & ~seenHigh;
    seenLow |= todoLow;
    seenHigh |= todoHigh;
  }
}

/** What airtight quarters score with this many modules between them and the hub. */
export const quietPoints = (rooms: number) => Math.min(6, 2 * rooms);

const walks = new Int32Array(MAX_PIECES);

/** What quarters score once airtight; 0 for other types. */
export function quartersPoints(s: Int32Array, station: number, piece: number, type: number): number {
  if (type !== ModuleType.Quarters) return 0;
  walkToHub(s, station, walks);
  return quietPoints(walks[piece]!);
}

/**
 * What `scoreStation` counts for one piece: it can change when another piece
 * touches it, links it to something or shortens its way to the hub.
 */
export function scorePiece(rules: Rules, s: Int32Array, player: number, piece: number): number {
  const station = player + STATION;
  const module = moduleOfShape(pieceShape(s, station, piece));
  if (module < 0) return 0;
  const points = rules.modulePoints[module]! + iconPoints(rules, s, player, piece, module);
  if (unmetHatches(s, station, piece) !== 0) return points;
  return points + quartersPoints(s, station, piece, rules.moduleType[module]!);
}

export function scoreStation(rules: Rules, s: Int32Array, seat: number, out: Int32Array): void {
  const player = playerAt(rules, seat);
  const station = player + STATION;
  let printed = 0;
  let neighbours = 0;
  let quarters = 0;
  for (let piece = 1, count = pieceCount(s, station); piece < count; piece++) {
    const module = moduleOfShape(pieceShape(s, station, piece));
    if (module < 0) continue;
    printed += rules.modulePoints[module]!;
    neighbours += iconPoints(rules, s, player, piece, module);
    if (unmetHatches(s, station, piece) === 0) quarters += quartersPoints(s, station, piece, rules.moduleType[module]!);
  }
  let contracts = 0;
  for (let i = 0; i < CONTRACTS_IN_PLAY; i++) contracts += s[player + CONTRACT_POINTS + i]!;
  const { coinsPerPoint } = rules.config;
  out[Part.Printed] = printed;
  out[Part.Neighbours] = neighbours;
  out[Part.Blocked] = 0 - blockedHatches(s, station);
  out[Part.Quarters] = quarters;
  out[Part.Gardens] = s[player + TOMATOES]!;
  out[Part.Contracts] = contracts;
  out[Part.Demand] = demandPoints(rules, s, seat);
  out[Part.Coins] = coinsPerPoint > 0 ? Math.floor(s[player + COINS]! / coinsPerPoint) : 0;
}
