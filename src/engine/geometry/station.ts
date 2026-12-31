/**
 * One player's board: a region of the state array starting at `base`. Pieces are numbered in placement order and known
 * only by shape and orientation. Coordinates live on a 32x32 torus; the bounding box is kept unwrapped, and because a
 * station spans at most 31 cells, neighbours on the torus are always neighbours on the plane.
 */
import { lowestBit, popCount, rotateLeft } from './bits.ts';
import { DX, DY, HALO_ROWS, MAX_CELLS, MAX_HATCHES, MAX_SIZE, opposite, type Orientations } from './orientations.ts';

export const MAX_PIECES = 64;
export const MAX_SPAN = 31;

const COUNT = 0;
const BLOCKED = 1;
export const MIN_X = 2; // each minimum is followed by its maximum
export const MIN_Y = 4;
/** Occupied cells, one row mask per y. */
export const OCCUPIED = 6;
/** [side * 32 + y]: empty cells where a new hatch facing `side` would meet a hatch already there. */
export const WANTED = OCCUPIED + 32;
/** [side]: the rows y with a wanted cell. */
export const WANTED_ROWS = WANTED + 4 * 32;
const PIECE_AT = WANTED_ROWS + 4; // one byte per cell
const PIECE = PIECE_AT + 256; // shape | orientation << 16 | x << 19 | y << 24
const UNMET = PIECE + MAX_PIECES;
const LINKS = UNMET + MAX_PIECES; // two words per piece: pieces joined by meeting hatches
const TOUCH = LINKS + 2 * MAX_PIECES; // two words per piece: pieces sharing a cell edge
export const STATION_SIZE = TOUCH + 2 * MAX_PIECES;

export const pieceCount = (s: Int32Array, base: number) => s[base + COUNT]!;
export const blockedHatches = (s: Int32Array, base: number) => s[base + BLOCKED]!;
export const pieceShape = (s: Int32Array, base: number, piece: number) => s[base + PIECE + piece]! & 0xffff;
export const pieceOrientation = (s: Int32Array, base: number, piece: number) => (s[base + PIECE + piece]! >>> 16) & 7;
export const pieceX = (s: Int32Array, base: number, piece: number) => (s[base + PIECE + piece]! >>> 19) & 31;
export const pieceY = (s: Int32Array, base: number, piece: number) => (s[base + PIECE + piece]! >>> 24) & 31;
/** Hatches of the piece that do not meet another hatch yet. */
export const unmetHatches = (s: Int32Array, base: number, piece: number) => s[base + UNMET + piece]!;
/** Word 0 holds pieces 0-31, word 1 pieces 32-63. */
export const linkedPieces = (s: Int32Array, base: number, piece: number, word: number) => s[base + LINKS + 2 * piece + word]!;
export const touchingPieces = (s: Int32Array, base: number, piece: number, word: number) => s[base + TOUCH + 2 * piece + word]!;

function pieceAt(s: Int32Array, base: number, x: number, y: number): number {
  const cell = (y << 5) | x;
  return (s[base + PIECE_AT + (cell >> 2)]! >>> ((cell & 3) << 3)) & 255;
}

function join(s: Int32Array, masks: number, a: number, b: number): void {
  s[masks + 2 * a + (b >> 5)]! |= 1 << (b & 31);
  s[masks + 2 * b + (a >> 5)]! |= 1 << (a & 31);
}

export function emptyStation(s: Int32Array, base: number): void {
  s.fill(0, base, base + STATION_SIZE);
  s[base + MIN_X] = s[base + MIN_Y] = 1000;
  s[base + MIN_X + 1] = s[base + MIN_Y + 1] = -1000;
}

function grow(s: Int32Array, axisMin: number, from: number, to: number): void {
  if (from < s[axisMin]!) s[axisMin] = from;
  if (to > s[axisMin + 1]!) s[axisMin + 1] = to;
}

/**
 * Puts a shape with its bounding box at (ox, oy), unwrapped. The position must be free. Writes into `completed` the
 * pieces whose last unmet hatch was met by this placement (the new one included) and returns how many.
 */
export function placePiece(
  s: Int32Array, base: number, table: Orientations, shape: number, orientation: number, ox: number, oy: number,
  completed: Int32Array,
): number {
  const record = shape * 8 + orientation;
  const piece = s[base + COUNT]!++;
  const x = ox & 31;
  const height = table.height[record]!;
  const hatches = table.hatchCount[record]!;
  let done = 0;
  let unmet = 0;

  // Everything that looks at the neighbours runs before the piece is written to the board.
  for (let i = record * MAX_HATCHES, end = i + hatches; i < end; i++) {
    const side = table.hatchSide[i]!;
    const cx = (x + table.hatchX[i]!) & 31;
    const cy = (oy + table.hatchY[i]!) & 31;
    const fx = (cx + DX[side]!) & 31;
    const fy = (cy + DY[side]!) & 31;
    if ((s[base + WANTED + side * 32 + cy]! >>> cx) & 1) {
      const other = pieceAt(s, base, fx, fy);
      if (--s[base + UNMET + other]! === 0) completed[done++] = other;
      join(s, base + LINKS, piece, other);
    } else {
      unmet++;
      if ((s[base + OCCUPIED + fy]! >>> fx) & 1) s[base + BLOCKED]!++;
    }
  }
  s[base + UNMET + piece] = unmet;
  if (unmet === 0) completed[done++] = piece;

  // The new cells stop being wanted; where the piece has no hatch back, the hatch that wanted them is now blocked.
  for (let r = 0; r < height; r++) {
    const row = (oy + r) & 31;
    const cells = rotateLeft(table.rows[record * MAX_SIZE + r]!, x);
    for (let side = 0; side < 4; side++) {
      const wanted = s[base + WANTED + side * 32 + row]!;
      if ((wanted & cells) === 0) continue;
      const answered = rotateLeft(table.hatchRows[(record * 4 + side) * MAX_SIZE + r]!, x);
      s[base + BLOCKED]! += popCount(wanted & cells & ~answered);
      s[base + WANTED + side * 32 + row] = wanted & ~cells;
      if ((wanted & ~cells) === 0) s[base + WANTED_ROWS + side]! &= ~(1 << row);
    }
  }

  for (let r = 0; r < height + 2; r++) {
    const row = (oy - 1 + r) & 31;
    let near = rotateLeft(table.halo[record * HALO_ROWS + r]!, (x - 1) & 31) & s[base + OCCUPIED + row]!;
    for (; near !== 0; near &= near - 1) join(s, base + TOUCH, piece, pieceAt(s, base, lowestBit(near), row));
  }

  for (let i = record * MAX_CELLS, end = i + table.cellCount[record]!; i < end; i++) {
    const cx = (x + table.cellX[i]!) & 31;
    const cy = (oy + table.cellY[i]!) & 31;
    s[base + OCCUPIED + cy]! |= 1 << cx;
    const cell = (cy << 5) | cx;
    s[base + PIECE_AT + (cell >> 2)]! |= piece << ((cell & 3) << 3);
  }
  for (let i = record * MAX_HATCHES, end = i + hatches; i < end; i++) {
    const side = table.hatchSide[i]!;
    const fx = (x + table.hatchX[i]! + DX[side]!) & 31;
    const fy = (oy + table.hatchY[i]! + DY[side]!) & 31;
    if ((s[base + OCCUPIED + fy]! >>> fx) & 1) continue;
    s[base + WANTED + opposite(side) * 32 + fy]! |= 1 << fx;
    s[base + WANTED_ROWS + opposite(side)]! |= 1 << fy;
  }

  s[base + PIECE + piece] = shape | (orientation << 16) | (x << 19) | ((oy & 31) << 24);
  grow(s, base + MIN_X, ox, ox + table.width[record]! - 1);
  grow(s, base + MIN_Y, oy, oy + height - 1);
  return done;
}

/**
 * Takes the newest piece off again: copies from `before`, the state without it, all that placePiece may have changed.
 * Much cheaper than copying a station when many places are tried.
 */
export function restoreStation(s: Int32Array, before: Int32Array, base: number, table: Orientations): void {
  const piece = s[base + COUNT]! - 1;
  const record = pieceShape(s, base, piece) * 8 + pieceOrientation(s, base, piece);
  const x = pieceX(s, base, piece);
  const y = pieceY(s, base, piece);
  for (let word = 0; word < 2; word++) {
    for (let set = touchingPieces(s, base, piece, word); set !== 0; set &= set - 1) {
      const other = 32 * word + lowestBit(set);
      s[base + UNMET + other] = before[base + UNMET + other]!;
      restorePair(s, before, base + LINKS + 2 * other);
      restorePair(s, before, base + TOUCH + 2 * other);
    }
  }
  s[base + PIECE + piece] = s[base + UNMET + piece] = 0;
  restorePair(s, before, base + LINKS + 2 * piece);
  restorePair(s, before, base + TOUCH + 2 * piece);
  for (let i = record * MAX_CELLS, end = i + table.cellCount[record]!; i < end; i++) {
    const word = base + PIECE_AT + ((((y + table.cellY[i]!) & 31) << 5 | ((x + table.cellX[i]!) & 31)) >> 2);
    s[word] = before[word]!;
  }
  for (let r = -1; r <= table.height[record]!; r++) {
    const row = base + ((y + r) & 31);
    s[row + OCCUPIED] = before[row + OCCUPIED]!;
    for (let side = 0; side < 4; side++) s[row + WANTED + side * 32] = before[row + WANTED + side * 32]!;
  }
  for (let i = 0; i < OCCUPIED; i++) s[base + i] = before[base + i]!;
  for (let side = 0; side < 4; side++) s[base + WANTED_ROWS + side] = before[base + WANTED_ROWS + side]!;
}

function restorePair(s: Int32Array, before: Int32Array, at: number): void {
  s[at] = before[at]!;
  s[at + 1] = before[at + 1]!;
}

/** Distinct empty cells sharing an edge with a piece. */
export function emptyNeighbourCells(s: Int32Array, base: number, table: Orientations, piece: number): number {
  const record = pieceShape(s, base, piece) * 8 + pieceOrientation(s, base, piece);
  const x = pieceX(s, base, piece);
  const y = pieceY(s, base, piece);
  let cells = 0;
  for (let r = 0, end = table.height[record]! + 2; r < end; r++) {
    const halo = rotateLeft(table.halo[record * HALO_ROWS + r]!, (x - 1) & 31);
    cells += popCount(halo & ~s[base + OCCUPIED + ((y - 1 + r) & 31)]!);
  }
  return cells;
}
