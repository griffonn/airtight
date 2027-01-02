/** Reading a station on the plane: which hatches meet, what is linked or touching. No DOM. */
import type { ModuleDef, Side } from '../../engine/types.ts';
import type { Layout, Placed } from '../core/geometry.ts';

const DX = [0, 1, 0, -1] as const; // by side N, E, S, W
const DY = [-1, 0, 1, 0] as const;

export const cellKey = (x: number, y: number) => `${x},${y}`;

/** met: joined to a hatch. open: faces empty. dead: faces an exhaust cell, can never meet. blocked: faces a wall. */
export type HatchState = 'met' | 'open' | 'dead' | 'blocked';

export interface HatchInfo {
  readonly x: number;
  readonly y: number;
  readonly side: Side;
  readonly state: HatchState;
  /** Piece on the other side, or -1. */
  readonly other: number;
}

export interface Station {
  /** Cell -> piece index. */
  readonly occupied: ReadonlyMap<string, number>;
  /** Cells that stay empty for good. */
  readonly exhaust: ReadonlyMap<string, readonly [number, number]>;
  /** Per piece. */
  readonly hatches: readonly (readonly HatchInfo[])[];
}

export function analyse(pieces: readonly Placed[]): Station {
  const occupied = new Map<string, number>();
  const exhaust = new Map<string, readonly [number, number]>();
  const hatchAt = new Set<string>();
  pieces.forEach(({ x, y, look }, i) => {
    for (const [cx, cy] of look.cells) occupied.set(cellKey(x + cx, y + cy), i);
    for (const [cx, cy] of look.exhaust) exhaust.set(cellKey(x + cx, y + cy), [x + cx, y + cy]);
    for (const [cx, cy, side] of look.hatches) hatchAt.add(`${x + cx},${y + cy},${side}`);
  });
  const hatches = pieces.map(({ x, y, look }) => look.hatches.map(([cx, cy, side]): HatchInfo => {
    const hx = x + cx;
    const hy = y + cy;
    const fx = hx + DX[side]!;
    const fy = hy + DY[side]!;
    const other = occupied.get(cellKey(fx, fy)) ?? -1;
    const state: HatchState = hatchAt.has(`${fx},${fy},${(side + 2) & 3}`) ? 'met'
      : other >= 0 ? 'blocked' : exhaust.has(cellKey(fx, fy)) ? 'dead' : 'open';
    return { x: hx, y: hy, side, state, other };
  }));
  return { occupied, exhaust, hatches };
}

export const moduleOf = (p: Placed, modules: readonly ModuleDef[]) => (p.piece.kind === 'module' ? modules[p.piece.def]! : null);

const metNeighbours = (s: Station, i: number) => s.hatches[i]!.filter((h) => h.state === 'met').map((h) => h.other);

/** Pieces reached by hatches, directly or through corridors and the hub. */
export function linkedTo(s: Station, pieces: readonly Placed[], from: number): Set<number> {
  const found = new Set<number>(metNeighbours(s, from));
  for (const i of found) {
    if (pieces[i]!.piece.kind !== 'module') for (const j of metNeighbours(s, i)) found.add(j);
  }
  found.delete(from);
  return found;
}

export function touching(s: Station, pieces: readonly Placed[], from: number): Set<number> {
  const found = new Set<number>();
  const { x, y, look } = pieces[from]!;
  for (const [cx, cy] of look.cells) {
    for (let side = 0; side < 4; side++) {
      const other = s.occupied.get(cellKey(x + cx + DX[side]!, y + cy + DY[side]!));
      if (other !== undefined && other !== from) found.add(other);
    }
  }
  return found;
}

/** Modules one must walk through from a piece to the hub (itself not counted); null if there is no way. */
export function roomsToHub(s: Station, pieces: readonly Placed[], target: number): number | null {
  const seen = new Set([0]);
  let level = [0];
  for (let rooms = 0; level.length; rooms++) {
    const behind: number[] = [];
    for (let k = 0; k < level.length; k++) {
      const i = level[k]!;
      if (i === target) return rooms;
      const isRoom = pieces[i]!.piece.kind === 'module';
      for (const j of metNeighbours(s, i)) {
        if (seen.has(j)) continue;
        if (isRoom) behind.push(j);
        else {
          seen.add(j);
          level.push(j);
        }
      }
    }
    level = behind.filter((j) => !seen.has(j) && seen.add(j));
  }
  return null;
}

export const withPiece = (station: Layout, placed: Placed): readonly Placed[] => [...station.pieces, placed];
