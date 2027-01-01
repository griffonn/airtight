/** Shapes and orientations, written from docs/rules/v1.md. Slow and plain on purpose. */
import { Side, TubeShape, type Shape } from '../../src/engine/types.ts';

export type Cell = readonly [x: number, y: number];
export type Hatch = readonly [x: number, y: number, side: Side];

export const HUB: Shape = {
  cells: [[0, 0], [1, 0], [0, 1], [1, 1]],
  hatches: [[0, 0, Side.W], [1, 0, Side.N], [1, 1, Side.E], [0, 1, Side.S]],
};

export const TUBES: readonly Shape[] = [
  { cells: [[0, 0]], hatches: [[0, 0, Side.N], [0, 0, Side.E], [0, 0, Side.S], [0, 0, Side.W]] },
  { cells: [[0, 0], [1, 0], [2, 0]], hatches: [[0, 0, Side.W], [1, 0, Side.N], [2, 0, Side.E]] },
  { cells: [[0, 0], [1, 0], [0, 1]], hatches: [[1, 0, Side.E], [0, 1, Side.S]] },
];
export const TUBE_SHAPES = [TubeShape.Crossing, TubeShape.Long, TubeShape.Elbow] as const;

/** The step from a cell towards a side. y grows downward. */
export const STEP: readonly Cell[] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export const opposite = (side: Side): Side => ((side + 2) % 4) as Side;

const width = (s: Shape): number => Math.max(...s.cells.map((c) => c[0])) + 1;
const height = (s: Shape): number => Math.max(...s.cells.map((c) => c[1])) + 1;

/** The cells behind the exhaust, which must stay empty. */
export const behind = (s: Shape): Cell[] => {
  if (s.exhaust === undefined) return [];
  const [dx, dy] = STEP[s.exhaust]!;
  return s.cells.map(([x, y]) => [x + dx, y + dy] as const).filter(([x, y]) => !s.cells.some((c) => c[0] === x && c[1] === y));
};

function mirror(s: Shape): Shape {
  const w = width(s);
  const flip = (side: Side): Side => (side === Side.E ? Side.W : side === Side.W ? Side.E : side);
  return {
    ...(s.exhaust !== undefined && { exhaust: flip(s.exhaust) }),
    cells: s.cells.map(([x, y]) => [w - 1 - x, y] as const),
    hatches: s.hatches.map(([x, y, side]) => [w - 1 - x, y, flip(side)] as const),
  };
}

function rotate(s: Shape): Shape {
  const h = height(s);
  return {
    ...(s.exhaust !== undefined && { exhaust: ((s.exhaust + 1) % 4) as Side }),
    cells: s.cells.map(([x, y]) => [h - 1 - y, x] as const),
    hatches: s.hatches.map(([x, y, side]) => [h - 1 - y, x, ((side + 1) % 4) as Side] as const),
  };
}

export function orient(shape: Shape, t: number): Shape {
  let s = t >= 4 ? mirror(shape) : shape;
  for (let i = 0; i < (t & 3); i++) s = rotate(s);
  return s;
}

export interface Oriented {
  readonly t: number;
  readonly shape: Shape;
  readonly w: number;
  readonly h: number;
}

const fingerprint = (s: Shape): string =>
  `${s.cells.map((c) => c.join(',')).sort().join(';')}|${s.hatches.map((h) => h.join(',')).sort().join(';')}|${s.exhaust}`;

const cache = new WeakMap<Shape, readonly Oriented[]>();

/** The legal orientations: of those with identical cells and hatches only the lowest t. */
export function orientations(shape: Shape): readonly Oriented[] {
  let result = cache.get(shape);
  if (!result) {
    const seen = new Set<string>();
    const list: Oriented[] = [];
    for (let t = 0; t < 8; t++) {
      const o = orient(shape, t);
      const key = fingerprint(o);
      if (!seen.has(key)) list.push({ t, shape: o, w: width(o), h: height(o) });
      seen.add(key);
    }
    result = list;
    cache.set(shape, result);
  }
  return result;
}
