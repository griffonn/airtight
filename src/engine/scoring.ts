/** The final score, in the order of the rules page. Also used mid-game: "if the game ended now". */
import { popCount } from './geometry/bits.ts';
import {
  blockedHatches, emptyNeighbourCells, pieceCount, pieceShape, touchingPieces, unmetHatches,
} from './geometry/station.ts';
import {
  COINS, CONTRACT_POINTS, CONTRACTS_IN_PLAY, DEMAND, DEMANDED, OF_TYPE, playerAt, STATION, type Rules,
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

/** What a module scores for the neighbours it names. */
function neighbourPoints(rules: Rules, s: Int32Array, player: number, piece: number, module: number): number {
  const sign = rules.namedSign[module]!;
  if (sign === 0) return 0;
  const named = player + OF_TYPE + 2 * rules.namedType[module]!;
  const touching = popCount(touchingPieces(s, player + STATION, piece, 0) & s[named]!)
    + popCount(touchingPieces(s, player + STATION, piece, 1) & s[named + 1]!);
  return sign * rules.config.neighbourPoints * touching;
}

/** What the airtight bonus of quarters and gardens counts: neighbours, or empty cells next to it. 0 for other types. */
export function countAround(rules: Rules, s: Int32Array, station: number, piece: number, type: number): number {
  if (type === ModuleType.Garden) return emptyNeighbourCells(s, station, rules.orientations, piece);
  if (type !== ModuleType.Quarters) return 0;
  return popCount(touchingPieces(s, station, piece, 0)) + popCount(touchingPieces(s, station, piece, 1));
}

export const airtightPoints = (unmet: number, around: number) => (unmet === 0 ? Math.min(4, around) : 0);

/** What `scoreStation` counts for one piece: it can change only when another piece touches it. */
export function scorePiece(rules: Rules, s: Int32Array, player: number, piece: number): number {
  const station = player + STATION;
  const module = moduleOfShape(pieceShape(s, station, piece));
  if (module < 0) return 0;
  const points = rules.modulePoints[module]! + neighbourPoints(rules, s, player, piece, module);
  if (unmetHatches(s, station, piece) !== 0) return points;
  return points + airtightPoints(0, countAround(rules, s, station, piece, rules.moduleType[module]!));
}

export function scoreStation(rules: Rules, s: Int32Array, seat: number, out: Int32Array): void {
  const player = playerAt(rules, seat);
  const station = player + STATION;
  let printed = 0;
  let neighbours = 0;
  let quarters = 0;
  let gardens = 0;
  for (let piece = 1, count = pieceCount(s, station); piece < count; piece++) {
    const module = moduleOfShape(pieceShape(s, station, piece));
    if (module < 0) continue;
    printed += rules.modulePoints[module]!;
    const sign = rules.namedSign[module]!;
    if (sign !== 0) {
      const named = player + OF_TYPE + 2 * rules.namedType[module]!;
      const touching = popCount(touchingPieces(s, station, piece, 0) & s[named]!)
        + popCount(touchingPieces(s, station, piece, 1) & s[named + 1]!);
      neighbours += sign * rules.config.neighbourPoints * touching;
    }
    if (unmetHatches(s, station, piece) !== 0) continue;
    const type = rules.moduleType[module]!;
    if (type === ModuleType.Quarters) {
      const touching = popCount(touchingPieces(s, station, piece, 0)) + popCount(touchingPieces(s, station, piece, 1));
      quarters += Math.min(touching, 4);
    } else if (type === ModuleType.Garden) {
      gardens += Math.min(emptyNeighbourCells(s, station, rules.orientations, piece), 4);
    }
  }
  let contracts = 0;
  for (let i = 0; i < CONTRACTS_IN_PLAY; i++) contracts += s[player + CONTRACT_POINTS + i]!;
  const { coinsPerPoint } = rules.config;
  out[Part.Printed] = printed;
  out[Part.Neighbours] = neighbours;
  out[Part.Blocked] = 0 - blockedHatches(s, station);
  out[Part.Quarters] = quarters;
  out[Part.Gardens] = gardens;
  out[Part.Contracts] = contracts;
  out[Part.Demand] = demandPoints(rules, s, seat);
  out[Part.Coins] = coinsPerPoint > 0 ? Math.floor(s[player + COINS]! / coinsPerPoint) : 0;
}
