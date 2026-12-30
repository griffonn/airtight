/*
 * Word-parallel placement search. Each result is a row of the torus and a 32-bit mask of the x positions there; bit x
 * means "top-left corner of the bounding box at (x, row)".
 */
import { popcount, rotl, rotr } from './bits.ts';
import { R_CELLS, R_H, R_HATCHES, R_NCELLS, R_NHATCHES, R_W } from './orientations.ts';
import { MAX_PIECES, S_COUNT, S_MAXX, S_MAXY, S_MINX, S_MINY, S_OCC, S_TARGET, windowEnd, windowStart }
  from './station.ts';

/** A list of (key, mask) rows. The row number is or-ed into the key at `rowShift`. */
export interface Rows {
  readonly keys: Int32Array;
  readonly masks: Int32Array;
  length: number;
  /** Set bits over all masks. */
  total: number;
}

export function createRows(capacity: number): Rows {
  return { keys: new Int32Array(capacity), masks: new Int32Array(capacity), length: 0, total: 0 };
}

/** Appends every legal position of one oriented piece: no overlap, a hatch meeting a hatch, span within bounds. */
export function findPlacements(s: Int32Array, base: number, records: Int32Array, rec: number, key: number,
  rowShift: number, out: Rows): void {
  if (s[base + S_COUNT]! >= MAX_PIECES) return;
  const w = records[rec + R_W]!;
  const h = records[rec + R_H]!;
  const minx = s[base + S_MINX]!;
  const maxx = s[base + S_MAXX]!;
  const lo = windowStart(minx, maxx, w);
  const length = windowEnd(minx, maxx, w) - lo + 1;
  if (length <= 0) return;
  const window = length >= 32 ? -1 : rotl((1 << length) - 1, lo & 31);
  const miny = s[base + S_MINY]!;
  const maxy = s[base + S_MAXY]!;
  const y1 = windowEnd(miny, maxy, h);
  const nCells = records[rec + R_NCELLS]!;
  const nHatches = records[rec + R_NHATCHES]!;
  let { length: n, total } = out;

  for (let y = windowStart(miny, maxy, h); y <= y1; y++) {
    let met = 0;
    for (let i = 0; i < nHatches; i++) {
      const hatch = records[rec + R_HATCHES + i]!;
      met |= rotr(s[base + S_TARGET + (hatch >> 8) * 32 + ((y + ((hatch >> 4) & 15)) & 31)]!, hatch & 15);
    }
    met &= window;
    if (met === 0) continue;
    for (let i = 0; i < nCells; i++) {
      const c = records[rec + R_CELLS + i]!;
      met &= ~rotr(s[base + S_OCC + ((y + (c >> 4)) & 31)]!, c & 15);
    }
    if (met === 0) continue;
    out.keys[n] = key | ((y & 31) << rowShift);
    out.masks[n] = met;
    total += popcount(met);
    n++;
  }
  out.length = n;
  out.total = total;
}

/** Among the positions in one row, those where every hatch of the piece meets a station hatch. */
export function selfSealing(s: Int32Array, base: number, records: Int32Array, rec: number, row: number): number {
  let all = -1;
  for (let i = records[rec + R_NHATCHES]! - 1; i >= 0; i--) {
    const hatch = records[rec + R_HATCHES + i]!;
    all &= rotr(s[base + S_TARGET + (hatch >> 8) * 32 + ((row + ((hatch >> 4) & 15)) & 31)]!, hatch & 15);
  }
  return all;
}

/** Among the positions in one row, those where the piece puts a matching hatch on all the listed open cells. */
export function sealing(records: Int32Array, rec: number, row: number, open: Int32Array, nOpen: number): number {
  let all = -1;
  const nHatches = records[rec + R_NHATCHES]!;
  for (let k = 0; k < nOpen; k++) {
    const cell = open[k]!;
    let any = 0;
    for (let i = 0; i < nHatches; i++) {
      const hatch = records[rec + R_HATCHES + i]!;
      if (hatch >> 8 === cell >> 10 && ((row + ((hatch >> 4) & 15)) & 31) === ((cell >> 5) & 31)) {
        any |= 1 << ((cell - (hatch & 15)) & 31);
      }
    }
    all &= any;
  }
  return all;
}
