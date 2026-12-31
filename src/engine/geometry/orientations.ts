/** Every rotation and mirroring of every shape, precomputed as flat tables. */
import type { Shape } from '../types.ts';

export const MAX_SIZE = 6; // the longer side of any shape
export const MAX_BREADTH = 4; // its shorter side
export const MAX_CELLS = MAX_SIZE * MAX_BREADTH;
export const MAX_HATCHES = 4;
export const HALO_ROWS = MAX_SIZE + 2;

export const DX = [0, 1, 0, -1] as const; // by side N, E, S, W
export const DY = [-1, 0, 1, 0] as const;
export const opposite = (side: number) => (side + 2) & 3;

/** Indexed by record = shape * 8 + orientation. */
export interface Orientations {
  readonly width: Int32Array;
  readonly height: Int32Array;
  /** 0 if a lower orientation of the same shape looks identical. */
  readonly distinct: Int32Array;
  readonly cellCount: Int32Array;
  readonly cellX: Int32Array; // [record * MAX_CELLS + i]
  readonly cellY: Int32Array;
  readonly hatchCount: Int32Array;
  readonly hatchX: Int32Array; // [record * MAX_HATCHES + i]
  readonly hatchY: Int32Array;
  readonly hatchSide: Int32Array;
  readonly rows: Int32Array; // [record * MAX_SIZE + y]
  /** The empty cells behind the exhaust, 0 to MAX_CELLS of them; on the torus, as they can lie at -1. */
  readonly exhaustCount: Int32Array;
  readonly exhaustX: Int32Array; // [record * MAX_CELLS + i]
  readonly exhaustY: Int32Array;
  /** Cells with a hatch on a side: [(record * 4 + side) * MAX_SIZE + y]. */
  readonly hatchRows: Int32Array;
  /** Cells sharing an edge with the shape. Row 0 is y = -1 and bit 0 is x = -1: [record * HALO_ROWS + y + 1]. */
  readonly halo: Int32Array;
}

type Cell = [x: number, y: number];
type Hatch = [x: number, y: number, side: number];

interface Oriented {
  cells: Cell[];
  hatches: Hatch[];
  exhaust: number; // a side, or -1
  width: number;
  height: number;
}

/** The cells next to a shape on its exhaust side. */
export function exhaustCells(cells: readonly (readonly [x: number, y: number])[], exhaust: number): Cell[] {
  if (exhaust < 0) return [];
  const own = new Set(cells.map(String));
  return cells.map(([x, y]): Cell => [x + DX[exhaust]!, y + DY[exhaust]!]).filter((cell) => !own.has(String(cell)));
}

function orient(shape: Shape, t: number): Oriented {
  let width = 1 + Math.max(...shape.cells.map((c) => c[0]));
  let height = 1 + Math.max(...shape.cells.map((c) => c[1]));
  let cells: Cell[] = shape.cells.map(([x, y]) => [x, y]);
  let hatches: Hatch[] = shape.hatches.map(([x, y, s]) => [x, y, s]);
  let exhaust: number = shape.exhaust ?? -1;
  if (t >= 4) {
    if (exhaust >= 0 && exhaust & 1) exhaust = opposite(exhaust);
    cells = cells.map(([x, y]) => [width - 1 - x, y]);
    hatches = hatches.map(([x, y, s]) => [width - 1 - x, y, s & 1 ? opposite(s) : s]);
  }
  for (let turn = 0; turn < (t & 3); turn++) {
    const h = height;
    cells = cells.map(([x, y]) => [h - 1 - y, x]);
    hatches = hatches.map(([x, y, s]) => [h - 1 - y, x, (s + 1) & 3]);
    if (exhaust >= 0) exhaust = (exhaust + 1) & 3;
    height = width;
    width = h;
  }
  return { cells, hatches, exhaust, width, height };
}

export function buildOrientations(shapes: readonly Shape[]): Orientations {
  const n = shapes.length * 8;
  const table: Orientations = {
    width: new Int32Array(n),
    height: new Int32Array(n),
    distinct: new Int32Array(n),
    cellCount: new Int32Array(n),
    cellX: new Int32Array(n * MAX_CELLS),
    cellY: new Int32Array(n * MAX_CELLS),
    hatchCount: new Int32Array(n),
    hatchX: new Int32Array(n * MAX_HATCHES),
    hatchY: new Int32Array(n * MAX_HATCHES),
    hatchSide: new Int32Array(n * MAX_HATCHES),
    rows: new Int32Array(n * MAX_SIZE),
    exhaustCount: new Int32Array(n),
    exhaustX: new Int32Array(n * MAX_CELLS),
    exhaustY: new Int32Array(n * MAX_CELLS),
    hatchRows: new Int32Array(n * 4 * MAX_SIZE),
    halo: new Int32Array(n * HALO_ROWS),
  };
  shapes.forEach((shape, id) => {
    const looks = new Set<string>();
    for (let t = 0; t < 8; t++) {
      const record = id * 8 + t;
      const { cells, hatches, exhaust, width, height } = orient(shape, t);
      const look = `${cells.map(String).sort().join(' ')}/${hatches.map(String).sort().join(' ')}/${exhaust}`;
      table.distinct[record] = looks.has(look) ? 0 : 1;
      looks.add(look);
      table.width[record] = width;
      table.height[record] = height;
      table.cellCount[record] = cells.length;
      cells.forEach(([x, y], i) => {
        table.cellX[record * MAX_CELLS + i] = x;
        table.cellY[record * MAX_CELLS + i] = y;
        table.rows[record * MAX_SIZE + y]! |= 1 << x;
        for (let s = 0; s < 4; s++) table.halo[record * HALO_ROWS + y + 1 + DY[s]!]! |= 1 << (x + 1 + DX[s]!);
      });
      for (let y = 0; y < height; y++) table.halo[record * HALO_ROWS + y + 1]! &= ~(table.rows[record * MAX_SIZE + y]! << 1);
      const behind = exhaustCells(cells, exhaust);
      table.exhaustCount[record] = behind.length;
      behind.forEach(([x, y], i) => {
        table.exhaustX[record * MAX_CELLS + i] = x & 31;
        table.exhaustY[record * MAX_CELLS + i] = y & 31;
      });
      table.hatchCount[record] = hatches.length;
      hatches.forEach(([x, y, s], i) => {
        table.hatchX[record * MAX_HATCHES + i] = x;
        table.hatchY[record * MAX_HATCHES + i] = y;
        table.hatchSide[record * MAX_HATCHES + i] = s;
        table.hatchRows[(record * 4 + s) * MAX_SIZE + y]! |= 1 << x;
      });
    }
  });
  return table;
}
