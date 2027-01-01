/** The hub and the tubes, and how every piece is numbered for the geometry: hub 0, tubes 1-3, then the modules. */
import { Side, type Shape } from './types.ts';

const { N, E, S, W } = Side;

export const HUB: Shape = {
  cells: [[0, 0], [1, 0], [0, 1], [1, 1]],
  hatches: [[0, 0, W], [1, 0, N], [1, 1, E], [0, 1, S]],
};

/** In TubeShape order: crossing, long, elbow. */
export const TUBES: readonly Shape[] = [
  { cells: [[0, 0]], hatches: [[0, 0, N], [0, 0, E], [0, 0, S], [0, 0, W]] },
  { cells: [[0, 0], [1, 0], [2, 0]], hatches: [[0, 0, W], [1, 0, N], [2, 0, E]] },
  { cells: [[0, 0], [1, 0], [0, 1]], hatches: [[1, 0, E], [0, 1, S]] },
];

export const HUB_SHAPE = 0;
export const TUBE_SHAPES = 1;
export const MODULE_SHAPES = TUBE_SHAPES + TUBES.length;
export const HUB_AT = 15;

/** The module index of a shape; negative for the hub and tubes. */
export const moduleOfShape = (shape: number) => shape - MODULE_SHAPES;
