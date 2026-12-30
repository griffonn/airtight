/*
 * One station inside a flat Int32Array, on a 32x32 torus. Piece coordinates are kept unwrapped (they can be negative);
 * only the grids are indexed mod 32. A station never spans more than MAX_SPAN cells, so one row and one column of the
 * torus stay empty and nothing is ever adjacent across the seam.
 */
import { DX, DY, opposite, R_CELL_HATCHES, R_CELLS, R_H, R_HATCHES, R_NCELLS, R_NHATCHES, R_NRING, R_RING, R_W }
  from './orientations.ts';

export const MAX_SPAN = 31;
export const MAX_PIECES = 64;

export const S_COUNT = 0;
export const S_MINX = 1;
export const S_MAXX = 2;
export const S_MINY = 3;
export const S_MAXY = 4;
/** Hatches facing a cell whose occupant has no hatch back. */
export const S_BLOCKED = 5;
/** 32 row masks of occupied cells. */
export const S_OCC = 6;
/** 4 x 32 row masks: empty cells where a new hatch on side `s` would meet one of the station's, at s * 32 + y. */
export const S_TARGET = S_OCC + 32;
/** Piece index per cell, four bytes to a word; only meaningful for occupied cells. */
export const S_CELLS = S_TARGET + 128;
export const S_PIECES = S_CELLS + 256;

export const P_POSE = 0; // record offset | (x & 255) << 16 | y << 24
export const P_UNMET = 1; // hatches not yet meeting a hatch
export const P_TOUCH = 2; // 2 words: pieces sharing a cell edge
export const P_JOIN = 4; // 2 words: pieces with at least one pair of hatches meeting
export const PIECE_WORDS = 6;

export const STATION_WORDS = S_PIECES + MAX_PIECES * PIECE_WORDS;

export const pieceWord = (base: number, piece: number): number => base + S_PIECES + piece * PIECE_WORDS;
export const poseRecord = (pose: number): number => pose & 0xffff;
export const poseX = (pose: number): number => (pose << 8) >> 24;
export const poseY = (pose: number): number => pose >> 24;

export const isOccupied = (s: Int32Array, base: number, x: number, y: number): boolean =>
  ((s[base + S_OCC + (y & 31)]! >>> (x & 31)) & 1) !== 0;

export function pieceAt(s: Int32Array, base: number, x: number, y: number): number {
  const cell = ((y & 31) << 5) | (x & 31);
  return (s[base + S_CELLS + (cell >> 2)]! >>> ((cell & 3) << 3)) & 255;
}

/** Leftmost (topmost) coordinate at which a piece this wide can still touch the station without overspanning. */
export const windowStart = (min: number, max: number, size: number): number => Math.max(max - MAX_SPAN + 1, min - size);
export const windowEnd = (min: number, max: number, size: number): number => Math.min(min + MAX_SPAN - size, max + 1);

/** Empties the station and puts the first piece at (x, y). */
export function resetStation(s: Int32Array, base: number, records: Int32Array, rec: number, x: number, y: number): void {
  s.fill(0, base, base + STATION_WORDS);
  s[base + S_MINX] = x;
  s[base + S_MAXX] = x;
  s[base + S_MINY] = y;
  s[base + S_MAXY] = y;
  placePiece(s, base, records, rec, x, y);
}

/**
 * Adds a piece that is already known to fit and returns its index. Indices of older pieces that this piece made
 * airtight, plus its own if it is airtight, are written to `sealed`; sealed[0] holds how many.
 */
export function placePiece(s: Int32Array, base: number, records: Int32Array, rec: number, x: number, y: number,
  sealed?: Int32Array): number {
  const piece = s[base + S_COUNT]!;
  const word = pieceWord(base, piece);
  s[word + P_POSE] = rec | ((x & 255) << 16) | (y << 24);
  let unmet = records[rec + R_NHATCHES]!;
  let nSealed = 0;
  const nCells = records[rec + R_NCELLS]!;

  for (let i = 0; i < nCells; i++) {
    const c = records[rec + R_CELLS + i]!;
    const hatches = records[rec + R_CELL_HATCHES + i]!;
    const cx = x + (c & 15);
    const cy = y + (c >> 4);
    const bit = 1 << (cx & 31);
    for (let side = 0; side < 4; side++) {
      const nx = cx + DX[side]!;
      const ny = cy + DY[side]!;
      const target = base + S_TARGET + side * 32 + (cy & 31);
      const wanted = (s[target]! & bit) !== 0;
      const has = (hatches & (1 << side)) !== 0;
      // The new piece's own cells are not in the occupancy grid yet, so this sees older pieces only.
      const occupied = isOccupied(s, base, nx, ny);
      if (occupied) {
        const other = pieceAt(s, base, nx, ny);
        const otherWord = pieceWord(base, other);
        link(s, word + P_TOUCH, other);
        link(s, otherWord + P_TOUCH, piece);
        if (wanted && has) {
          link(s, word + P_JOIN, other);
          link(s, otherWord + P_JOIN, piece);
          unmet--;
          const left = s[otherWord + P_UNMET]! - 1;
          s[otherWord + P_UNMET] = left;
          if (left === 0 && sealed) sealed[++nSealed] = other;
        } else if (wanted || has) {
          s[base + S_BLOCKED] = s[base + S_BLOCKED]! + 1;
        }
      } else if (has) { // hatches are on outer edges, so the facing cell is never the piece's own
        const facing = base + S_TARGET + opposite(side) * 32 + (ny & 31);
        s[facing] = s[facing]! | (1 << (nx & 31));
      }
      s[target] = s[target]! & ~bit;
    }
  }

  for (let i = 0; i < nCells; i++) {
    const c = records[rec + R_CELLS + i]!;
    const cx = (x + (c & 15)) & 31;
    const cy = (y + (c >> 4)) & 31;
    const occ = base + S_OCC + cy;
    s[occ] = s[occ]! | (1 << cx);
    const cell = (cy << 5) | cx;
    const at = base + S_CELLS + (cell >> 2);
    const shift = (cell & 3) << 3;
    s[at] = (s[at]! & ~(255 << shift)) | (piece << shift);
  }

  s[word + P_UNMET] = unmet;
  if (sealed) {
    if (unmet === 0) sealed[++nSealed] = piece;
    sealed[0] = nSealed;
  }
  s[base + S_COUNT] = piece + 1;
  if (x < s[base + S_MINX]!) s[base + S_MINX] = x;
  if (y < s[base + S_MINY]!) s[base + S_MINY] = y;
  const right = x + records[rec + R_W]! - 1;
  const bottom = y + records[rec + R_H]! - 1;
  if (right > s[base + S_MAXX]!) s[base + S_MAXX] = right;
  if (bottom > s[base + S_MAXY]!) s[base + S_MAXY] = bottom;
  return piece;
}

function link(s: Int32Array, mask: number, piece: number): void {
  s[mask + (piece >> 5)] = s[mask + (piece >> 5)]! | (1 << (piece & 31));
}

/** How many empty cells share an edge with the piece. */
export function emptyNeighbours(s: Int32Array, base: number, records: Int32Array, piece: number): number {
  const pose = s[pieceWord(base, piece) + P_POSE]!;
  const rec = poseRecord(pose);
  const x = poseX(pose) - 1;
  const y = poseY(pose) - 1;
  let empty = 0;
  for (let i = records[rec + R_NRING]! - 1; i >= 0; i--) {
    const c = records[rec + R_RING + i]!;
    if (!isOccupied(s, base, x + (c & 15), y + (c >> 4))) empty++;
  }
  return empty;
}

/**
 * The empty cells that a piece's unmet hatches face, written to `out` as x | y << 5 | side-needed << 10.
 * Returns their number, or -1 if a blocked hatch means the piece can never be airtight.
 */
export function openHatches(s: Int32Array, base: number, records: Int32Array, piece: number, out: Int32Array): number {
  const word = pieceWord(base, piece);
  const pose = s[word + P_POSE]!;
  const rec = poseRecord(pose);
  const x = poseX(pose);
  const y = poseY(pose);
  let open = 0;
  for (let i = records[rec + R_NHATCHES]! - 1; i >= 0; i--) {
    const h = records[rec + R_HATCHES + i]!;
    const side = h >> 8;
    const fx = x + (h & 15) + DX[side]!;
    const fy = y + ((h >> 4) & 15) + DY[side]!;
    if (!isOccupied(s, base, fx, fy)) out[open++] = (fx & 31) | ((fy & 31) << 5) | (opposite(side) << 10);
  }
  return open === s[word + P_UNMET] ? open : -1;
}
