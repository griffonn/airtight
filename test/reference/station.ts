/** Everything that follows from a list of pieces. Recomputed from that list every time. */
import { ModuleType, type ModuleDef, type Shape } from '../../src/engine/types.ts';
import { STEP, behind, opposite, type Cell, type Hatch } from './geometry.ts';

/** A piece in unbounded grid coordinates (the hub's top-left corner is at 15,15). */
export interface Piece {
  readonly kind: 'hub' | 'tube' | 'module';
  readonly def: number;
  readonly orientation: number;
  readonly x: number;
  readonly y: number;
  readonly cells: readonly Cell[];
  readonly hatches: readonly Hatch[];
  /** Cells that must stay empty. */
  readonly behind: readonly Cell[];
}

export function place(kind: Piece['kind'], def: number, orientation: number, shape: Shape, x: number, y: number): Piece {
  return {
    kind,
    def,
    orientation,
    x,
    y,
    cells: shape.cells.map(([cx, cy]) => [cx + x, cy + y] as const),
    hatches: shape.hatches.map(([cx, cy, side]) => [cx + x, cy + y, side] as const),
    behind: behind(shape).map(([cx, cy]) => [cx + x, cy + y] as const),
  };
}

export const cellKey = (x: number, y: number): number => (x + 1000) * 4096 + (y + 1000);

/** Cell -> index of the piece on it. */
export function occupancy(pieces: readonly Piece[]): Map<number, number> {
  const map = new Map<number, number>();
  pieces.forEach((p, i) => p.cells.forEach(([x, y]) => map.set(cellKey(x, y), i)));
  return map;
}

export const pieceAt = (map: Map<number, number>, x: number, y: number): number | undefined => map.get(cellKey(x, y));

export type HatchState = 'meets' | 'blocked' | 'open';

export function hatchState(pieces: readonly Piece[], map: Map<number, number>, [x, y, side]: Hatch): HatchState {
  const fx = x + STEP[side]![0];
  const fy = y + STEP[side]![1];
  const other = pieceAt(map, fx, fy);
  if (other === undefined) return 'open';
  const back = pieces[other]!.hatches.some((h) => h[0] === fx && h[1] === fy && h[2] === opposite(side));
  return back ? 'meets' : 'blocked';
}

/** Indices of the airtight modules. */
export function airtightModules(pieces: readonly Piece[]): Set<number> {
  const map = occupancy(pieces);
  const result = new Set<number>();
  pieces.forEach((p, i) => {
    if (p.kind === 'module' && p.hatches.every((h) => hatchState(pieces, map, h) === 'meets')) result.add(i);
  });
  return result;
}

/** For each piece, the other pieces sharing a cell edge with it. */
export function touching(pieces: readonly Piece[]): Set<number>[] {
  const map = occupancy(pieces);
  return pieces.map((p, i) => {
    const set = new Set<number>();
    for (const [x, y] of p.cells) {
      for (const [dx, dy] of STEP) {
        const j = pieceAt(map, x + dx, y + dy);
        if (j !== undefined && j !== i) set.add(j);
      }
    }
    return set;
  });
}

/** For each piece, the other pieces with which at least one pair of hatches meets. */
export function connections(pieces: readonly Piece[]): Set<number>[] {
  const map = occupancy(pieces);
  return pieces.map((p) => {
    const set = new Set<number>();
    for (const h of p.hatches) {
      if (hatchState(pieces, map, h) !== 'meets') continue;
      set.add(pieceAt(map, h[0] + STEP[h[2]]![0], h[1] + STEP[h[2]]![1])!);
    }
    return set;
  });
}

/**
 * The other modules the module is linked to: their hatches meet, or a chain of tubes (the hub counts as one) leads from
 * one to the other. A link never runs through a third module.
 */
export function linked(pieces: readonly Piece[], index: number): Set<number> {
  const graph = connections(pieces);
  const result = new Set<number>();
  const reached = new Set([index]);
  // A set visits the members added while it is being walked, so this is a flood fill.
  for (const i of reached) {
    for (const j of graph[i]!) {
      if (pieces[j]!.kind !== 'module') reached.add(j);
      else if (j !== index) result.add(j);
    }
  }
  return result;
}

/**
 * The fewest modules one has to walk through from the piece to the hub (pieces[0]), going from piece to piece where
 * hatches meet. The piece itself and tubes do not count.
 */
export function modulesToHub(pieces: readonly Piece[], index: number): number {
  const graph = connections(pieces);
  const fewest = pieces.map((_, i) => (i === index ? 0 : Infinity));
  // Improve the counts along every meeting of hatches until nothing changes.
  for (let changed = true; changed; ) {
    changed = false;
    graph.forEach((links, i) => {
      for (const j of links) {
        const through = fewest[i]! + (pieces[j]!.kind === 'module' && j !== index ? 1 : 0);
        if (through < fewest[j]!) {
          fewest[j] = through;
          changed = true;
        }
      }
    });
  }
  return fewest[0]!;
}

export function blockedHatches(pieces: readonly Piece[]): number {
  const map = occupancy(pieces);
  let n = 0;
  for (const p of pieces) for (const h of p.hatches) if (hatchState(pieces, map, h) === 'blocked') n++;
  return n;
}

export function bounds(pieces: readonly Piece[]): { minX: number; maxX: number; minY: number; maxY: number } {
  const xs = pieces.flatMap((p) => p.cells.map((c) => c[0]));
  const ys = pieces.flatMap((p) => p.cells.map((c) => c[1]));
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}

export function oneOfEach(pieces: readonly Piece[], modules: readonly ModuleDef[]): boolean {
  const types = new Set(pieces.filter((p) => p.kind === 'module').map((p) => modules[p.def]!.type));
  return Object.values(ModuleType).every((t) => types.has(t));
}

/** Three modules of one type connected by touching, linked only by modules of that type. */
export function birds(pieces: readonly Piece[], modules: readonly ModuleDef[]): boolean {
  const touch = touching(pieces);
  const typeOf = (i: number) => (pieces[i]!.kind === 'module' ? modules[pieces[i]!.def]!.type : null);
  return pieces.some((_, start) => {
    const type = typeOf(start);
    if (type === null) return false;
    const group = new Set([start]);
    // A set visits the members added while it is being walked, so this is a flood fill.
    for (const i of group) for (const j of touch[i]!) if (typeOf(j) === type) group.add(j);
    return group.size >= 3;
  });
}

/** A simple cycle of three or more distinct pieces, at least three of them modules. */
export function hasLoop(pieces: readonly Piece[]): boolean {
  const graph = connections(pieces);
  // Pieces with fewer than two links can't be on a cycle; strip them until none is left.
  for (let changed = true; changed; ) {
    changed = false;
    graph.forEach((links, i) => {
      if (links.size !== 1) return;
      for (const j of links) graph[j]!.delete(i);
      links.clear();
      changed = true;
    });
  }
  const isModule = (i: number) => pieces[i]!.kind === 'module';
  const onPath = new Set<number>();
  // Walk every simple path from `start`, the lowest-numbered module of the cycle looked for.
  const walk = (start: number, at: number, found: number): boolean => {
    for (const next of graph[at]!) {
      if (next === start && onPath.size >= 3 && found >= 3) return true;
      if (onPath.has(next) || (isModule(next) && next < start)) continue;
      onPath.add(next);
      const done = walk(start, next, found + (isModule(next) ? 1 : 0));
      onPath.delete(next);
      if (done) return true;
    }
    return false;
  };
  return pieces.some((_, start) => {
    if (!isModule(start) || graph[start]!.size < 2) return false;
    onPath.clear();
    onPath.add(start);
    return walk(start, start, 1);
  });
}

export function groupHug(pieces: readonly Piece[]): boolean {
  const touch = touching(pieces);
  return pieces.some((p, i) => p.kind === 'module' && [...touch[i]!].filter((j) => pieces[j]!.kind === 'module').length >= 4);
}
