/** What can be said about a deck without playing it. */
import { createEngine, defaultConfig, type Config, type ModuleDef, type Side } from '../src/engine/index.ts';

export const TYPES = ['quarters', 'garden', 'tank', 'engine', 'reactor'];

type Point = [number, number, number]; // x, y, side

/** The least of the eight rotations and mirrorings, as a string: equal for equal pieces. */
function canonical(cells: ModuleDef['cells'], hatches: ModuleDef['hatches'], sides: boolean): string {
  return Array.from({ length: 8 }, (_, t) => {
    const turn = ([x, y, s]: Point): Point => {
      if (t >= 4) [x, s] = [-x, s % 2 ? 4 - s : s];
      for (let i = 0; i < (t & 3); i++) [x, y, s] = [-y, x, (s + 1) % 4];
      return [x, y, s];
    };
    const turned = cells.map(([x, y]) => turn([x, y, 0]));
    const dx = Math.min(...turned.map((c) => c[0]));
    const dy = Math.min(...turned.map((c) => c[1]));
    const show = (list: Point[], side: boolean) =>
      [...new Set(list.map(([x, y, s]) => `${x - dx},${y - dy}${side ? `,${s}` : ''}`))].sort().join(' ');
    return `${show(turned, false)}|${show(hatches.map((h) => turn([h[0], h[1], h[2] as Side])), sides)}`;
  }).sort()[0]!;
}

export const shapeOf = (m: ModuleDef) => canonical(m.cells, [], false);

function groups<T>(items: readonly T[], key: (item: T) => string): T[][] {
  const all = new Map<string, T[]>();
  for (const item of items) all.set(key(item), [...(all.get(key(item)) ?? []), item]);
  return [...all.values()];
}

/** Why the engine rejects the deck for this many players, or null. */
export function rejection(modules: readonly ModuleDef[], players: 2 | 3 | 4, changes: Partial<Config> = {}): string | null {
  try {
    createEngine({ ...defaultConfig(players, modules), ...changes, players });
    return null;
  } catch (error) {
    return (error as Error).message;
  }
}

export interface Checks {
  /** Names of cards with the same cells and hatches, turned or mirrored. */
  readonly duplicates: string[][];
  readonly shapes: number;
  /** Cards of one shape but several types: the shape does not tell the type. */
  readonly ambiguous: ModuleDef[][];
  /** The same, when it also matters which cells have the hatches. */
  readonly ambiguousWithHatchCells: ModuleDef[][];
}

export function check(modules: readonly ModuleDef[]): Checks {
  const mixed = (key: (m: ModuleDef) => string) =>
    groups(modules, key).filter((g) => new Set(g.map((m) => m.type)).size > 1);
  return {
    duplicates: groups(modules, (m) => canonical(m.cells, m.hatches, true))
      .filter((g) => g.length > 1).map((g) => g.map((m) => m.name)),
    shapes: new Set(modules.map(shapeOf)).size,
    ambiguous: mixed(shapeOf),
    ambiguousWithHatchCells: mixed((m) => canonical(m.cells, m.hatches, false)),
  };
}

const row = (label: string, cells: readonly (string | number)[]) =>
  label.padEnd(10) + cells.map((c) => String(c).padStart(8)).join('');
const mean = (values: readonly number[]) => values.reduce((a, b) => a + b, 0) / Math.max(1, values.length);

/** The static report, as lines. */
export function report(modules: readonly ModuleDef[], changes: Partial<Config> = {}): string[] {
  const lines: string[] = [`${modules.length} modules`];
  for (const players of [2, 3, 4] as const) {
    lines.push(`engine, ${players} players: ${rejection(modules, players, changes) ?? 'accepted'}`);
  }
  const c = check(modules);
  lines.push(`duplicates (cells and hatches): ${c.duplicates.map((g) => g.join(' = ')).join('; ') || 'none'}`);
  lines.push(`distinct shapes: ${c.shapes}`);
  const kinds = (g: ModuleDef[]) => [...new Set(g.map((m) => TYPES[m.type]))].join('/');
  for (const [label, list] of [['shape alone', c.ambiguous], ['shape and hatch cells', c.ambiguousWithHatchCells]] as const) {
    lines.push(`type told by ${label}: ${list.length === 0 ? 'yes'
      : `no, ${list.length} shared (${list.map((g) => `${kinds(g)}: ${g[0]!.name}`).join('; ')})`}`);
  }

  const ofType = TYPES.map((_, t) => modules.filter((m) => m.type === t));
  const count = (list: readonly ModuleDef[], values: readonly number[], f: (m: ModuleDef) => number) =>
    values.map((v) => list.filter((m) => f(m) === v).length);
  const hatchCells = (m: ModuleDef) => new Set(m.hatches.map(([x, y]) => `${x},${y}`)).size;
  lines.push('', row('hatches', [1, 2, 3, 4, 'mean', 'shared', 'all one']));
  for (const [name, list] of [...TYPES.map((n, t) => [n, ofType[t]!] as const), ['all', modules] as const]) {
    lines.push(row(name, [
      ...count(list, [1, 2, 3, 4], (m) => m.hatches.length),
      mean(list.map((m) => m.hatches.length)).toFixed(2),
      list.filter((m) => hatchCells(m) < m.hatches.length).length,
      list.filter((m) => m.hatches.length > 1 && hatchCells(m) === 1).length,
    ]));
  }
  lines.push('shared: two hatches on one cell; all one: several hatches, all on one cell');
  lines.push('', row('cells', [2, 3, 4, 5, 6]), ...TYPES.map((n, t) => row(n, count(ofType[t]!, [2, 3, 4, 5, 6], (m) => m.cells.length))));
  lines.push('', row('printed', ['mean', 'min', 'max']), ...TYPES.map((n, t) => {
    const points = ofType[t]!.map((m) => m.points);
    return row(n, [mean(points).toFixed(2), Math.min(...points), Math.max(...points)]);
  }));
  for (const [label, by, sign] of [['links', 'link', 1], ['touch +', 'touch', 1], ['touch -', 'touch', -1]] as const) {
    lines.push('', row(label, TYPES.map((n) => n.slice(0, 7))), ...TYPES.map((n, t) =>
      row(n, TYPES.map((_, other) => ofType[t]!.filter(({ icons }) =>
        icons?.by === by && Math.sign(icons.points) === sign && icons.types.includes(other as ModuleDef['type'])).length))));
  }
  return lines;
}
