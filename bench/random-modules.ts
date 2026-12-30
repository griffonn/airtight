/** Random valid modules, standing in for the real deck in benchmarks and tests. */
import { createRng, type ModuleDef, type ModuleType, type Side } from '../src/engine/index.ts';

const STEPS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;

export function randomModules(seed: number, perType = 12): ModuleDef[] {
  const rng = createRng(seed);
  return Array.from({ length: 5 * perType }, (_, i) => {
    const size = 2 + rng.below(5);
    const cells = new Set(['0,0']);
    const at = (key: string): [number, number] => key.split(',').map(Number) as [number, number];
    while (cells.size < size) {
      const [x, y] = at([...cells][rng.below(cells.size)]!);
      const [dx, dy] = STEPS[rng.below(4)]!;
      const all = [...cells, `${x + dx},${y + dy}`].map(at);
      const spread = (axis: 0 | 1): number =>
        Math.max(...all.map((c) => c[axis])) - Math.min(...all.map((c) => c[axis])) + 1;
      if (spread(0) <= 4 && spread(1) <= 3) cells.add(`${x + dx},${y + dy}`);
    }
    const raw = [...cells].map(at);
    const minX = Math.min(...raw.map(([x]) => x));
    const minY = Math.min(...raw.map(([, y]) => y));
    const shape = raw.map(([x, y]): [number, number] => [x - minX, y - minY]);
    const inside = new Set(shape.map(([x, y]) => `${x},${y}`));
    const edges = shape.flatMap(([x, y]) =>
      STEPS.flatMap(([dx, dy], side) =>
        inside.has(`${x + dx},${y + dy}`) ? [] : [[x, y, side as Side] as [number, number, Side]]));
    const hatches = Array.from({ length: 1 + rng.below(4) }, () => edges.splice(rng.below(edges.length), 1)[0]!);
    const type = (i % 5) as ModuleType;
    const names = rng.below(3) === 0
      ? null
      : { type: rng.below(5) as ModuleType, sign: (rng.below(2) === 0 ? 1 : -1) as 1 | -1 };
    return { name: `random ${i}`, type, points: 1 + rng.below(5), names, cells: shape, hatches };
  });
}
