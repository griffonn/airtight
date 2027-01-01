/** Pieces on a plane for drawing: the engine's torus coordinates unwrapped, with the hub's corner at (0, 0). */
import { buildOrientations, type Orientations } from '../../engine/geometry/orientations.ts';
import { HUB, HUB_AT, TUBES } from '../../engine/pieces.ts';
import type { ModuleDef, PieceView, Shape, Side } from '../../engine/types.ts';

export type Cell = readonly [x: number, y: number];
export type Hatch = readonly [x: number, y: number, side: Side];

export interface Oriented {
  readonly width: number;
  readonly height: number;
  /** Relative to the top-left corner of the bounding box. */
  readonly cells: readonly Cell[];
  readonly hatches: readonly Hatch[];
  /** Cells behind the exhaust that stay empty; may lie outside the bounding box. */
  readonly exhaust: readonly Cell[];
}

const cache = new WeakMap<Shape, { table: Orientations; looks: Oriented[] }>();

function looksOf(shape: Shape) {
  let entry = cache.get(shape);
  if (!entry) {
    const table = buildOrientations([shape]);
    const looks = Array.from({ length: 8 }, (_, t): Oriented => {
      const cells = Array.from({ length: table.cellCount[t]! }, (_, i): Cell => [table.cellX[t * 24 + i]!, table.cellY[t * 24 + i]!]);
      const hatches = Array.from({ length: table.hatchCount[t]! }, (_, i): Hatch =>
        [table.hatchX[t * 4 + i]!, table.hatchY[t * 4 + i]!, table.hatchSide[t * 4 + i]! as Side]);
      // The table keeps exhaust cells on the torus.
      const signed = (v: number) => (v > 15 ? v - 32 : v);
      const exhaust = Array.from({ length: table.exhaustCount[t]! }, (_, i): Cell =>
        [signed(table.exhaustX[t * 24 + i]!), signed(table.exhaustY[t * 24 + i]!)]);
      return { width: table.width[t]!, height: table.height[t]!, cells, hatches, exhaust };
    });
    cache.set(shape, (entry = { table, looks }));
  }
  return entry;
}

export const oriented = (shape: Shape, orientation: number): Oriented => looksOf(shape).looks[orientation]!;

/** The lowest orientation that looks the same: the only one the engine's legal actions use. */
export function canonical(shape: Shape, orientation: number): number {
  const key = (o: Oriented) => `${[...o.cells].map(String).sort()}/${[...o.hatches].map(String).sort()}/${[...o.exhaust].map(String).sort()}`;
  const { looks } = looksOf(shape);
  const wanted = key(looks[orientation]!);
  return looks.findIndex((o) => key(o) === wanted);
}

export function shapeOf(piece: Pick<PieceView, 'kind' | 'def'>, modules: readonly ModuleDef[]): Shape {
  return piece.kind === 'hub' ? HUB : piece.kind === 'tube' ? TUBES[piece.def]! : modules[piece.def]!;
}

export interface Placed {
  readonly piece: PieceView;
  /** Plane coordinates of the bounding box corner. */
  readonly x: number;
  readonly y: number;
  readonly look: Oriented;
}

export interface Layout {
  readonly pieces: readonly Placed[];
  /** Of the occupied cells; max is inclusive. */
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

/** The value congruent to `torus - HUB_AT` (mod 32) nearest to `near`. */
export function unwrap(torus: number, near: number): number {
  const base = torus - HUB_AT;
  return base + 32 * Math.round((near - base) / 32);
}

export function layout(pieces: readonly PieceView[], modules: readonly ModuleDef[]): Layout {
  let minX = 0, minY = 0, maxX = 1, maxY = 1;
  const placed = pieces.map((piece): Placed => {
    const look = oriented(shapeOf(piece, modules), piece.orientation);
    // Pieces are in placement order and each joins the ones before, so the nearest representative is the right one.
    const x = unwrap(piece.x, (minX + maxX + 1 - look.width) / 2);
    const y = unwrap(piece.y, (minY + maxY + 1 - look.height) / 2);
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x + look.width - 1);
    maxY = Math.max(maxY, y + look.height - 1);
    return { piece, x, y, look };
  });
  return { pieces: placed, minX, minY, maxX, maxY };
}

/** The plane position of a buy or tube action's x, y for a station. */
export function originOf(station: Layout, look: Oriented, torusX: number, torusY: number): Cell {
  return [
    unwrap(torusX, (station.minX + station.maxX + 1 - look.width) / 2),
    unwrap(torusY, (station.minY + station.maxY + 1 - look.height) / 2),
  ];
}
