/** Rejects configurations the engine or the rules cannot handle. */
import { DX, DY, exhaustCells, MAX_BREADTH, MAX_CELLS, MAX_HATCHES, MAX_SIZE } from './geometry/orientations.ts';
import type { Config, ModuleDef, PricingRule } from './types.ts';

const TYPE_NAMES = ['quarters', 'garden', 'tank', 'engine', 'reactor'];

const isCount = (n: number) => Number.isInteger(n) && n >= 0;

function moduleProblem(m: ModuleDef): string | null {
  const key = (x: number, y: number) => `${x},${y}`;
  const cells = new Set(m.cells.map(([x, y]) => key(x, y)));
  if (m.cells.length < 2 || m.cells.length > MAX_CELLS) return `needs 2 to ${MAX_CELLS} cells`;
  if (cells.size !== m.cells.length) return 'repeats a cell';
  if (!m.cells.every(([x, y]) => isCount(x) && isCount(y))) return 'has a cell that is negative or not whole';
  const xs = m.cells.map((c) => c[0]);
  const ys = m.cells.map((c) => c[1]);
  if (Math.min(...xs) !== 0 || Math.min(...ys) !== 0) return 'is not moved to x = 0, y = 0';
  const width = Math.max(...xs) + 1;
  const height = Math.max(...ys) + 1;
  if (Math.max(width, height) > MAX_SIZE || Math.min(width, height) > MAX_BREADTH) return `does not fit in ${MAX_BREADTH}x${MAX_SIZE}`;
  const reached = new Set([key(...m.cells[0]!)]);
  for (const cell of reached) {
    const [x, y] = cell.split(',').map(Number) as [number, number];
    for (let side = 0; side < 4; side++) {
      const next = key(x + DX[side]!, y + DY[side]!);
      if (cells.has(next)) reached.add(next);
    }
  }
  if (reached.size !== cells.size) return 'is not in one piece';
  if (m.hatches.length < 1 || m.hatches.length > MAX_HATCHES) return `needs 1 to ${MAX_HATCHES} hatches`;
  if (new Set(m.hatches.map(String)).size !== m.hatches.length) return 'repeats a hatch';
  for (const [x, y, side] of m.hatches) {
    if (![0, 1, 2, 3].includes(side)) return 'has a hatch with an unknown side';
    if (!cells.has(key(x, y))) return 'has a hatch off its cells';
    if (cells.has(key(x + DX[side]!, y + DY[side]!))) return 'has a hatch on an inner edge';
  }
  if (m.exhaust !== undefined) {
    if (![0, 1, 2, 3].includes(m.exhaust)) return 'has an exhaust on an unknown side';
    if (m.hatches.some((h) => h[2] === m.exhaust)) return 'has a hatch on its exhaust side';
    const behind = new Set(exhaustCells(m.cells, m.exhaust).map(String));
    if (m.hatches.some(([x, y, side]) => behind.has(key(x + DX[side]!, y + DY[side]!)))) return 'has a hatch facing the space behind its exhaust';
  }
  if (!TYPE_NAMES[m.type]) return 'has an unknown type';
  if (!Number.isInteger(m.points)) return 'has points that are not whole';
  if (m.icons) {
    const { points, by, types } = m.icons;
    if (by !== 'link' && by !== 'touch') return 'has icons that count something unknown';
    if (!Number.isInteger(points) || points === 0) return 'has icons without a whole value';
    if (types.length < 1 || types.length > 3 || new Set(types).size !== types.length) return 'needs icons for 1 to 3 different types';
    if (types.some((t) => !TYPE_NAMES[t])) return 'has an icon for an unknown type';
  }
  return null;
}

export function validate(config: Config, pricing: PricingRule): void {
  const fail = (message: string): never => {
    throw new Error(`Invalid config: ${message}`);
  };
  if (![2, 3, 4].includes(config.players)) fail(`players must be 2, 3 or 4, not ${config.players}`);
  if (config.mode !== pricing.id) fail(`mode "${config.mode}" does not match the pricing rule "${pricing.id}"`);
  const numbers = [
    'bountyPerRound', 'deckPerPlayer', 'startCoins', 'scavengeCoins', 'tubeCost', 'engineCoinsPerExhaustCell',
    'contractFirst', 'contractLater', 'demandPoints', 'coinsPerPoint',
  ] as const;
  for (const name of numbers) if (!isCount(config[name])) fail(`${name} must be a whole number of at least 0, not ${config[name]}`);
  if (typeof config.tubeTakesAction !== 'boolean') fail('tubeTakesAction must be true or false');
  if (config.deckPerPlayer < 1) fail('deckPerPlayer must be at least 1');
  config.modules.forEach((m, i) => {
    const problem = moduleProblem(m);
    if (problem) fail(`module ${i} "${m.name}" ${problem}`);
  });
  // Every type appears once per full block, and any type may be in the last partial one.
  const size = 5 + config.deckPerPlayer * config.players;
  const needed = Math.ceil(size / 5);
  TYPE_NAMES.forEach((name, type) => {
    const have = config.modules.filter((m) => m.type === type).length;
    if (have < needed) fail(`a deck of ${size} needs ${needed} ${name} modules, got ${have}`);
  });
}
