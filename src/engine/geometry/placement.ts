/**
 * Where can a piece go? A position is legal if no cell overlaps or lies behind an exhaust, nothing lies
 * behind the piece's own exhaust, at least one hatch meets, and the station stays within
 * the maximum span. One row mask answers all 32 x positions for a given y at once.
 */
import { rotateLeft, rotateRight } from './bits.ts';
import { MAX_CELLS, MAX_HATCHES, type Orientations } from './orientations.ts';
import { CLOSED, MAX_SPAN, OCCUPIED, WANTED, WANTED_ROWS } from './station.ts';

// The unwrapped range an oriented piece's left edge (or top edge) can take: next to the station and within the span.
// It never holds more than 32 values, so a torus coordinate names at most one position in it.
const firstOrigin = (s: Int32Array, base: number, axisMin: number, size: number) =>
  Math.max(s[base + axisMin + 1]! - (MAX_SPAN - 1), s[base + axisMin]! - size);
const lastOrigin = (s: Int32Array, base: number, axisMin: number, size: number) =>
  Math.min(s[base + axisMin]! + MAX_SPAN - size, s[base + axisMin + 1]! + 1);

/** The range as a mask of torus columns (axisMin = MIN_X, size = width) or rows (MIN_Y, height). */
export function originWindow(s: Int32Array, base: number, axisMin: number, size: number): number {
  const first = firstOrigin(s, base, axisMin, size);
  const length = lastOrigin(s, base, axisMin, size) - first + 1;
  return rotateLeft(length >= 32 ? -1 : (1 << length) - 1, first & 31);
}

/** The unwrapped position a torus coordinate from the window stands for. */
export function unwrapOrigin(s: Int32Array, base: number, axisMin: number, size: number, coordinate: number): number {
  const first = firstOrigin(s, base, axisMin, size);
  return first + ((coordinate - first) & 31);
}

/** The torus rows where some hatch of the piece could meet. */
export function meetingRows(s: Int32Array, base: number, table: Orientations, record: number): number {
  let rows = 0;
  for (let i = record * MAX_HATCHES, end = i + table.hatchCount[record]!; i < end; i++) {
    rows |= rotateRight(s[base + WANTED_ROWS + table.hatchSide[i]!]!, table.hatchY[i]!);
  }
  return rows;
}

/** Bit x is set if the piece fits with its bounding box at (x, y), y a torus row, for x within `window`. */
export function legalColumns(
  s: Int32Array, base: number, table: Orientations, record: number, y: number, window: number,
): number {
  let met = 0;
  for (let i = record * MAX_HATCHES, end = i + table.hatchCount[record]!; i < end; i++) {
    const wanted = s[base + WANTED + table.hatchSide[i]! * 32 + ((y + table.hatchY[i]!) & 31)]!;
    met |= rotateRight(wanted, table.hatchX[i]!);
  }
  met &= window;
  if (met === 0) return 0;
  let overlap = 0;
  for (let i = record * MAX_CELLS, end = i + table.cellCount[record]!; i < end; i++) {
    overlap |= rotateRight(s[base + CLOSED + ((y + table.cellY[i]!) & 31)]!, table.cellX[i]!);
  }
  for (let i = record * MAX_CELLS, end = i + table.exhaustCount[record]!; i < end; i++) {
    overlap |= rotateRight(s[base + OCCUPIED + ((y + table.exhaustY[i]!) & 31)]!, table.exhaustX[i]!);
  }
  return met & ~overlap;
}
