/** Which picture each piece of a station gets (design/rooms/README.md, "Using them on the board"). No DOM. */
import { HUB, TUBES } from '../../engine/pieces.ts';
import type { ModuleDef, PieceView } from '../../engine/types.ts';
import { canonical, shapeOf, type Cell, type Placed } from '../core/geometry.ts';
import sprites from '../../../design/rooms/sprites.json' with { type: 'json' };

export interface Picture {
  readonly width: number;
  readonly height: number;
  /** The pixel of the piece's top-left corner on the floor. */
  readonly originX: number;
  readonly originY: number;
  /** Free cells that a round or slanted wall bulges into; without them the `-fit` picture is used. */
  readonly needs?: readonly Cell[];
}

/** Pixels per cell in the pictures. */
export const PICTURE_CELL = sprites.cell;
const PICTURES = sprites.pictures as unknown as Readonly<Record<string, Picture>>;
const CORRIDORS = ['corridor-crossing', 'corridor-long', 'corridor-elbow'] as const; // in the order of TUBES

/** What lies through a hatch, by side N, E, S, W. */
const STEP: readonly Cell[] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/** The same ids as design/rooms/export.ts writes. */
const idOf = (piece: Pick<PieceView, 'kind' | 'def'>, modules: readonly ModuleDef[]) =>
  piece.kind === 'hub' ? 'hub' : piece.kind === 'tube' ? CORRIDORS[piece.def]!
    : modules[piece.def]!.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

export const pictureOf = (key: string): Picture | undefined => PICTURES[key];

/** The relaxed picture of a piece. */
export function pictureKey(piece: Pick<PieceView, 'kind' | 'def' | 'orientation'>, modules: readonly ModuleDef[]): string {
  const shape = piece.kind === 'hub' ? HUB : piece.kind === 'tube' ? TUBES[piece.def]! : shapeOf(piece, modules);
  return `${idOf(piece, modules)}-${canonical(shape, piece.orientation)}`;
}

/** Per piece the relaxed picture where nobody else uses the cells it needs, else the one that follows its cells exactly. */
export function chooseKeys(pieces: readonly Placed[], modules: readonly ModuleDef[]): string[] {
  const users = new Map<string, Set<number>>();
  const use = (x: number, y: number, i: number) => {
    const key = `${x},${y}`;
    if (!users.has(key)) users.set(key, new Set());
    users.get(key)!.add(i);
  };
  pieces.forEach(({ x, y, look }, i) => {
    for (const [cx, cy] of look.cells) use(x + cx, y + cy, i);
    for (const [cx, cy] of look.exhaust) use(x + cx, y + cy, i);
    for (const [cx, cy, side] of look.hatches) use(x + cx + STEP[side]![0], y + cy + STEP[side]![1], i);
  });
  return pieces.map(({ piece, x, y }, i) => {
    const key = pictureKey(piece, modules);
    const needs = pictureOf(key)?.needs ?? [];
    const taken = needs.some(([cx, cy]) => [...users.get(`${x + cx},${y + cy}`) ?? []].some((j) => j !== i));
    if (taken) return `${key}-fit`;
    for (const [cx, cy] of needs) use(x + cx, y + cy, i);
    return key;
  });
}
