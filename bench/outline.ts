/** Which of the basic outlines a room has, or null if it has none of them. */
import type { ModuleDef } from '../src/engine/types.ts';

export type Outline = 'rectangle' | 'circle' | 'triangle' | 'half-ring';

/**
 * - rectangle: every cell of its box; squares too.
 * - circle: its box, at least 4x4, without exactly the four corner cells. Smaller ones would be crosses.
 * - triangle: starts with 1 or 2 cells and grows evenly by 2 about the middle (1, 3, 5 or 2, 4, 6), or by 1 against a
 *   right angle (1, 2, 3).
 * - half-ring: its box with one opening, a rectangle at least 2 wide in the middle of one side.
 */
export function outlineOf({ cells }: Pick<ModuleDef, 'cells'>): Outline | null {
  const w = 1 + Math.max(...cells.map((c) => c[0]));
  const h = 1 + Math.max(...cells.map((c) => c[1]));
  const rows = Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => cells.some((c) => c[0] === x && c[1] === y)));
  if (cells.length === w * h) return 'rectangle';
  if (isCircle(rows)) return 'circle';
  const turned = [rows, transpose(rows)].flatMap((r) => [r, [...r].reverse()]);
  if (turned.some(isTriangle)) return 'triangle';
  return turned.some(isHalfRing) ? 'half-ring' : null;
}

type Rows = readonly (readonly boolean[])[];

const transpose = (rows: Rows): Rows => rows[0]!.map((_, x) => rows.map((row) => row[x]!));

function isCircle(rows: Rows): boolean {
  const [w, h] = [rows[0]!.length, rows.length];
  const corner = (x: number, y: number) => (x === 0 || x === w - 1) && (y === 0 || y === h - 1);
  return Math.min(w, h) >= 4 && rows.every((row, y) => row.every((filled, x) => filled !== corner(x, y)));
}

/** Growing downwards. */
function isTriangle(rows: Rows): boolean {
  const width = rows[0]!.length;
  const runs = rows.map((row) => ({ from: row.indexOf(true), to: row.lastIndexOf(true), count: row.filter(Boolean).length }));
  if (rows.length < 2 || runs.some((r) => r.to - r.from + 1 !== r.count)) return false;
  const grows = (step: number) => runs.every((r, i) => i === 0 || r.count === runs[i - 1]!.count + step);
  const middle = runs.every((r) => r.from + r.to === width - 1);
  const right = runs.every((r) => r.from === 0) || runs.every((r) => r.to === width - 1);
  return (runs[0]!.count <= 2 && grows(2) && middle) || (runs[0]!.count === 1 && grows(1) && right);
}

/** Open at the top. */
function isHalfRing(rows: Rows): boolean {
  const gap = rows[0]!.map((filled) => !filled);
  const depth = rows.filter((row) => row.includes(false)).length;
  const [from, to] = [gap.indexOf(true), gap.lastIndexOf(true)];
  return depth < rows.length && from > 0 && from + to === gap.length - 1 && to > from
    && rows.every((row, y) => row.every((filled, x) => filled === !(y < depth && x >= from && x <= to)));
}
