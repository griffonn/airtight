import type { Shape, Side } from '../types.ts';

/** Step to the cell a side faces, indexed by Side. */
export const DX = [0, 1, 0, -1] as const;
export const DY = [-1, 0, 1, 0] as const;
export const opposite = (side: number): number => (side + 2) & 3;

/*
 * One record per distinct orientation of every shape, flattened so that the search never chases pointers.
 * Cells are x | y << 4, hatches x | y << 4 | side << 8, ring cells (x + 1) | (y + 1) << 4.
 */
export const R_SHAPE = 0;
export const R_T = 1;
export const R_W = 2;
export const R_H = 3;
export const R_NCELLS = 4;
export const R_NHATCHES = 5;
export const R_NRING = 6;
export const R_CELLS = 7; // 6
export const R_CELL_HATCHES = 13; // 6: bit `side` set if that cell has a hatch there
export const R_HATCHES = 19; // 4
export const R_RING = 23; // the cells sharing an edge with the piece: at most 2 * 6 + 2
export const RECORD = 37;

export const MAX_CELLS = 6;
export const MAX_HATCHES = 4;

export interface Orientations {
  readonly records: Int32Array;
  /** Record offset of shape `s` in orientation `t`, at s * 8 + t; -1 for duplicates of a lower t. */
  readonly offset: Int32Array;
}

type Cell = [number, number];
type Hatch = [number, number, Side];

function orient(shape: Shape, t: number): { cells: Cell[]; hatches: Hatch[]; w: number; h: number } {
  let cells = shape.cells.map(([x, y]): Cell => [x, y]);
  let hatches = shape.hatches.map(([x, y, s]): Hatch => [x, y, s]);
  let w = 1 + Math.max(...cells.map(([x]) => x));
  let h = 1 + Math.max(...cells.map(([, y]) => y));
  if (t >= 4) {
    cells = cells.map(([x, y]): Cell => [w - 1 - x, y]);
    hatches = hatches.map(([x, y, s]): Hatch => [w - 1 - x, y, s === 1 ? 3 : s === 3 ? 1 : s]);
  }
  for (let turn = 0; turn < (t & 3); turn++) {
    const height = h;
    cells = cells.map(([x, y]): Cell => [height - 1 - y, x]);
    hatches = hatches.map(([x, y, s]): Hatch => [height - 1 - y, x, ((s + 1) & 3) as Side]);
    [w, h] = [h, w];
  }
  return { cells, hatches, w, h };
}

export function buildOrientations(shapes: readonly Shape[]): Orientations {
  const records: number[] = [];
  const offset = new Int32Array(shapes.length * 8).fill(-1);
  shapes.forEach((shape, s) => {
    const seen = new Set<string>();
    for (let t = 0; t < 8; t++) {
      const { cells, hatches, w, h } = orient(shape, t);
      const key = `${cells.map(String).sort().join(';')}|${hatches.map(String).sort().join(';')}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const rec = new Array<number>(RECORD).fill(0);
      rec[R_SHAPE] = s;
      rec[R_T] = t;
      rec[R_W] = w;
      rec[R_H] = h;
      rec[R_NCELLS] = cells.length;
      rec[R_NHATCHES] = hatches.length;
      const inside = new Set(cells.map(([x, y]) => (x + 1) | ((y + 1) << 4)));
      const ring = new Set<number>();
      cells.forEach(([x, y], i) => {
        rec[R_CELLS + i] = x | (y << 4);
        for (const [hx, hy, side] of hatches) if (hx === x && hy === y) rec[R_CELL_HATCHES + i]! |= 1 << side;
        for (let side = 0; side < 4; side++) {
          const next = (x + 1 + DX[side]!) | ((y + 1 + DY[side]!) << 4);
          if (!inside.has(next)) ring.add(next);
        }
      });
      hatches.forEach(([x, y, side], i) => (rec[R_HATCHES + i] = x | (y << 4) | (side << 8)));
      rec[R_NRING] = ring.size;
      [...ring].forEach((c, i) => (rec[R_RING + i] = c));
      offset[s * 8 + t] = records.length;
      records.push(...rec);
    }
  });
  return { records: Int32Array.from(records), offset };
}
