/** What a room of the station deck must look like: docs/rules/deck.md. */
import { outlineOf } from './outline.ts';
import { DX, DY, exhaustCells, MAX_BREADTH, MAX_CELLS, MAX_SIZE } from '../src/engine/geometry/orientations.ts';
import { ModuleType, type ModuleDef } from '../src/engine/types.ts';

type Hatch = readonly [number, number, number];
export interface Look { cells: (readonly [number, number])[]; hatches: Hatch[]; w: number; h: number }
export const lookOf = (m: ModuleDef): Look => ({
  cells: [...m.cells], hatches: [...m.hatches],
  w: 1 + Math.max(...m.cells.map((c) => c[0])), h: 1 + Math.max(...m.cells.map((c) => c[1])),
});
const key = ({ cells, hatches }: Look) => `${cells.map(String).sort().join(' ')}/${hatches.map(String).sort().join(' ')}`;
const mirror = ({ cells, hatches, w, h }: Look): Look => ({
  cells: cells.map(([x, y]) => [w - 1 - x, y]), hatches: hatches.map(([x, y, s]) => [w - 1 - x, y, s & 1 ? s ^ 2 : s]), w, h,
});
const turn = ({ cells, hatches, w, h }: Look): Look => ({
  cells: cells.map(([x, y]) => [h - 1 - y, x]), hatches: hatches.map(([x, y, s]) => [h - 1 - y, x, (s + 1) & 3]), w: h, h: w,
});
/** Swaps rows and columns: the mirror along a diagonal. */
const flip = ({ cells, hatches, w, h }: Look): Look => ({
  cells: cells.map(([x, y]) => [y, x]), hatches: hatches.map(([x, y, s]) => [y, x, 3 - s]), w: h, h: w,
});
export const design = (look: Look) => {
  const keys: string[] = [];
  for (let i = 0; i < 4; i++) {
    keys.push(key(look), key(mirror(look)));
    look = turn(look);
  }
  return keys.sort()[0]!;
};

/** Whether a hatch looks into the opening of a half-ring, that is, into its own box. */
function looksInside(m: ModuleDef, [x, y, s]: Hatch): boolean {
  const { w, h } = lookOf(m);
  const [cx, cy] = [x + DX[s]!, y + DY[s]!];
  return cx >= 0 && cy >= 0 && cx < w && cy < h;
}

function problemsOf(m: ModuleDef): string[] {
  const found: string[] = [];
  const look = lookOf(m);
  const cells = new Set(m.cells.map(String));
  if (m.cells.length < 2 || m.cells.length > MAX_CELLS || Math.max(look.w, look.h) > MAX_SIZE || Math.min(look.w, look.h) > MAX_BREADTH) found.push('size');
  const reached = new Set([String(m.cells[0])]);
  for (const cell of reached) {
    const [x, y] = cell.split(',').map(Number) as [number, number];
    for (let s = 0; s < 4; s++) if (cells.has(`${x + DX[s]!},${y + DY[s]!}`)) reached.add(`${x + DX[s]!},${y + DY[s]!}`);
  }
  if (reached.size !== cells.size) found.push('not in one piece');
  for (const [x, y, s] of m.hatches) {
    if (!(s >= 0) || !cells.has(`${x},${y}`) || cells.has(`${x + DX[s]!},${y + DY[s]!}`)) found.push(`hatch ${x}${y}${'NESW'[s]}`);
  }
  if (new Set(m.hatches.map(String)).size !== m.hatches.length || m.hatches.length < 1 || m.hatches.length > 4) found.push('hatches');
  const turned = turn(look);
  const same = (a: Look, b: Look) => key(a) === key(b);
  if (!same(look, mirror(look)) && !same(turned, mirror(turned)) && !same(look, flip(look)) && !same(turned, flip(turned))) {
    found.push('not symmetrical');
  }
  if (outlineOf(m) === null) found.push('irregular outline');
  if (outlineOf(m) === 'half-ring' && !m.hatches.some((h) => looksInside(m, h))) found.push('half-ring without an inner hatch');
  if (m.type === ModuleType.Engine) {
    const faced = new Set(m.hatches.map((h) => h[2] as number));
    if (![0, 1, 2, 3].some((s) => !faced.has(s) && faced.has(s ^ 2))) found.push('no exhaust side');
    const behind = new Set(exhaustCells(m.cells, m.exhaust ?? -1).map(String));
    if (m.hatches.some(([x, y, s]) => behind.has(`${x + DX[s]!},${y + DY[s]!}`))) found.push('hatch faces its own exhaust space');
  }
  if (m.icons) {
    const { points, by } = m.icons;
    if (by === 'link' && points < 0) found.push('a link that costs points');
    if (Math.abs(points) > 3) found.push('icons worth more than 3');
    if (by === 'link' && m.hatches.length < 2 && m.icons.types.length > 1) found.push('one hatch for several links');
    if (m.cells.length >= 12 && points > 2) found.push('a large room with a large bonus');
  }
  return found;
}

const iconsOf = ({ icons }: ModuleDef) => (icons ? [icons.by, icons.points, ...[...icons.types].sort()].join(' ') : null);

/** What is wrong with each room, alone or next to the others; rooms without problems are left out. */
export function problems(rooms: readonly ModuleDef[]): { readonly room: ModuleDef; readonly list: readonly string[] }[] {
  const seen = new Map<string, string>();
  const names = new Set<string>();
  return rooms.flatMap((m) => {
    const list = problemsOf(m);
    const id = `${m.type} ${design(lookOf(m))}`;
    if (seen.has(id)) list.push(`same design as ${seen.get(id)}`);
    if (names.has(m.name)) list.push('name used twice');
    const twin = rooms.find((o) => o !== m && o.type === m.type && iconsOf(o) !== null && iconsOf(o) === iconsOf(m));
    if (twin) list.push(`same icons as ${twin.name}`);
    seen.set(id, m.name);
    names.add(m.name);
    return list.length > 0 ? [{ room: m, list }] : [];
  });
}
