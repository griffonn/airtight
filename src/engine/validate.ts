import { deckSize, TYPES } from './deal.ts';
import { DX, DY, MAX_CELLS, MAX_HATCHES } from './geometry/orientations.ts';
import type { Config, ModuleDef } from './types.ts';

const MIN_CELLS = 2;

function fail(message: string): never {
  throw new Error(`Invalid config: ${message}`);
}

function validateModule(m: ModuleDef, i: number): void {
  const name = `module ${i} (${m.name})`;
  if (!Number.isInteger(m.type) || m.type < 0 || m.type >= TYPES) fail(`${name} has unknown type ${m.type}`);
  if (!Number.isInteger(m.points)) fail(`${name} has non-integer points`);
  if (m.names && (!Number.isInteger(m.names.type) || m.names.type < 0 || m.names.type >= TYPES)) {
    fail(`${name} names unknown type ${m.names.type}`);
  }
  if (m.names && m.names.sign !== 1 && m.names.sign !== -1) fail(`${name} has a sign other than 1 or -1`);

  if (m.cells.length < MIN_CELLS || m.cells.length > MAX_CELLS) {
    fail(`${name} has ${m.cells.length} cells; need ${MIN_CELLS} to ${MAX_CELLS}`);
  }
  if (m.cells.some(([x, y]) => !Number.isInteger(x) || !Number.isInteger(y))) fail(`${name} has non-integer cells`);
  const xs = m.cells.map(([x]) => x);
  const ys = m.cells.map(([, y]) => y);
  if (Math.min(...xs) !== 0 || Math.min(...ys) !== 0) fail(`${name} is not normalised to start at x = 0, y = 0`);
  const w = 1 + Math.max(...xs);
  const h = 1 + Math.max(...ys);
  if (Math.max(w, h) > 4 || Math.min(w, h) > 3) fail(`${name} does not fit in 4x3`);

  const cells = new Set(m.cells.map(([x, y]) => `${x},${y}`));
  if (cells.size !== m.cells.length) fail(`${name} has duplicate cells`);
  const reached = new Set([`${m.cells[0]![0]},${m.cells[0]![1]}`]);
  for (const key of reached) {
    const [x, y] = key.split(',').map(Number) as [number, number];
    for (let side = 0; side < 4; side++) {
      const next = `${x + DX[side]!},${y + DY[side]!}`;
      if (cells.has(next)) reached.add(next);
    }
  }
  if (reached.size !== cells.size) fail(`${name} is not connected`);

  if (m.hatches.length < 1 || m.hatches.length > MAX_HATCHES) {
    fail(`${name} has ${m.hatches.length} hatches; need 1 to ${MAX_HATCHES}`);
  }
  for (const [x, y, side] of m.hatches) {
    if (!cells.has(`${x},${y}`)) fail(`${name} has a hatch outside its cells`);
    if (![0, 1, 2, 3].includes(side)) fail(`${name} has a hatch on unknown side ${side}`);
    if (cells.has(`${x + DX[side]!},${y + DY[side]!}`)) fail(`${name} has a hatch that is not on an outer edge`);
  }
  if (new Set(m.hatches.map(String)).size !== m.hatches.length) fail(`${name} has duplicate hatches`);
}

export function validateConfig(config: Config): void {
  if (![2, 3, 4].includes(config.players)) fail(`players must be 2, 3 or 4, not ${config.players}`);
  if (!['ONE_PRICE', 'STAKE', 'IOU'].includes(config.pricing)) fail(`unknown pricing ${config.pricing}`);
  const counts = ['iouUpfront', 'bountyPerRound', 'deckPerPlayer', 'startCoins', 'scavengeCoins', 'tubeCost', 'engineCoinsPerHatch',
    'neighbourPoints', 'contractFirst', 'contractLater', 'demandPoints', 'coinsPerPoint'] as const;
  for (const key of counts) {
    if (!Number.isInteger(config[key]) || config[key] < 0) fail(`${key} must be a whole number >= 0`);
  }
  config.modules.forEach(validateModule);
  const needed = Math.ceil(deckSize(config) / TYPES);
  for (let type = 0; type < TYPES; type++) {
    const have = config.modules.filter((m) => m.type === type).length;
    if (have < needed) fail(`type ${type} has ${have} modules, but the deck can need ${needed}`);
  }
}
