/** Which kind of regular outline a room has, or null if it is irregular. */
import type { ModuleDef } from '../src/engine/types.ts';

export type Outline = 'rectangle' | 'frame' | 'round' | 'triangle';

/**
 * - rectangle: every cell of its box.
 * - frame: all four corners of its box, with holes and notches that are rectangles themselves. A hole may have a doorway.
 * - round: its box, at least 3x3, without exactly the four corner cells; it may have one hole.
 * - triangle: rows that all grow by the same step, about the middle (1, 3, 5 or 2, 4) or against a right angle (1, 2, 3).
 */
export function outlineOf({ cells }: Pick<ModuleDef, 'cells'>): Outline | null {
  const w = 1 + Math.max(...cells.map((c) => c[0]));
  const h = 1 + Math.max(...cells.map((c) => c[1]));
  const filled = new Set(cells.map(([x, y]) => y * w + x));
  if (filled.size === w * h) return 'rectangle';

  const gaps = gapsOf(filled, w, h);
  const corners = [0, w - 1, (h - 1) * w, h * w - 1];
  const onEdge = (cell: number) => cell % w === 0 || cell % w === w - 1 || cell < w || cell >= (h - 1) * w;
  if (corners.every((c) => filled.has(c))) {
    return gaps.every((gap) => isBox(gap, w) || isBox(gap.filter((c) => !onEdge(c)), w)) ? 'frame' : null;
  }
  const holes = gaps.filter((gap) => !gap.some(onEdge));
  const outside = gaps.filter((gap) => gap.some(onEdge));
  if (w > 2 && h > 2 && holes.length < 2 && outside.length === 4 && outside.every((g) => g.length === 1 && corners.includes(g[0]!))) {
    return 'round';
  }
  return isTriangle(filled, w, h) ? 'triangle' : null;
}

/** The empty cells of the box, grouped into connected areas. */
function gapsOf(filled: ReadonlySet<number>, w: number, h: number): number[][] {
  const seen = new Set(filled);
  const gaps: number[][] = [];
  for (let start = 0; start < w * h; start++) {
    if (seen.has(start)) continue;
    const gap = [start];
    seen.add(start);
    for (const c of gap) {
      const next = [c >= w ? c - w : -1, c % w < w - 1 ? c + 1 : -1, c + w < w * h ? c + w : -1, c % w > 0 ? c - 1 : -1];
      for (const n of next) {
        if (n < 0 || seen.has(n)) continue;
        seen.add(n);
        gap.push(n);
      }
    }
    gaps.push(gap);
  }
  return gaps;
}

function isBox(cells: readonly number[], w: number): boolean {
  const xs = cells.map((c) => c % w);
  const ys = cells.map((c) => Math.floor(c / w));
  return cells.length > 0 && (Math.max(...xs) - Math.min(...xs) + 1) * (Math.max(...ys) - Math.min(...ys) + 1) === cells.length;
}

function isTriangle(filled: ReadonlySet<number>, w: number, h: number): boolean {
  const row = (y: number) => Array.from({ length: w }, (_, x) => x).filter((x) => filled.has(y * w + x));
  const column = (x: number) => Array.from({ length: h }, (_, y) => y).filter((y) => filled.has(y * w + x));
  const rows = Array.from({ length: h }, (_, y) => row(y));
  const columns = Array.from({ length: w }, (_, x) => column(x));
  return [[rows, w], [[...rows].reverse(), w], [columns, h], [[...columns].reverse(), h]].some(([lines, size]) => {
    const runs = lines as number[][];
    const step = runs[1] === undefined ? 0 : runs[1].length - runs[0]!.length;
    const solid = runs.every((r) => r.at(-1)! - r[0]! + 1 === r.length);
    const grows = (step === 1 || step === 2) && runs.every((r, i) => i === 0 || r.length - runs[i - 1]!.length === step);
    const middle = runs.every((r) => r[0]! + r.at(-1)! === (size as number) - 1);
    const right = runs.every((r) => r[0] === 0) || runs.every((r) => r.at(-1) === (size as number) - 1);
    return solid && grows && (step === 2 ? middle : right);
  });
}
