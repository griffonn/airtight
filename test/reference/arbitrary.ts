/** Seeded generators of module sets, configs, deals and biased action choices for differential testing. */
import { ActionKind } from '../../src/engine/types.ts';
import type { Action, Config, Contract, Deal, ModuleDef, ModuleType, Side } from '../../src/engine/types.ts';
import type { RefGame } from './index.ts';

export type Random = (n: number) => number;

/** mulberry32 */
export function rng(seed: number): Random {
  let a = seed >>> 0;
  return (n) => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n);
  };
}

const pick = <T>(random: Random, items: readonly T[]): T => items[random(items.length)]!;

function shuffle<T>(random: Random, items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [items[i], items[j]] = [items[j]!, items[i]!];
  }
  return items;
}

type Cell = [number, number];
const STEPS: readonly Cell[] = [[0, -1], [1, 0], [0, 1], [-1, 0]];

/** Awkward fixed shapes, all within 4 wide by 3 high. */
const TEMPLATES: readonly (readonly string[])[] = [
  ['X.X', 'XXX'], // U
  ['XX', 'X.', 'XX'], // U on its side
  ['XXXX'],
  ['XXX', '.X.', '.X.'],
  ['.X.', 'XXX', '.X.'],
  ['XX..', '.XXX'],
  ['XXXX', 'X..X'],
  ['XXX', 'X..', 'X..'],
  ['X..', 'XXX', '..X'],
  ['XXX', 'XXX'],
  ['XX'],
];

function randomCells(random: Random): Cell[] {
  if (random(3) === 0) {
    return pick(random, TEMPLATES).flatMap((row, y) => [...row].flatMap((c, x): Cell[] => (c === 'X' ? [[x, y]] : [])));
  }
  const size = 2 + random(random(2) === 0 ? 5 : 2);
  const cells: Cell[] = [[random(4), random(3)]];
  while (cells.length < size) {
    const [x, y] = pick(random, cells);
    const [dx, dy] = pick(random, STEPS);
    const next: Cell = [x + dx, y + dy];
    if (next[0] < 0 || next[0] > 3 || next[1] < 0 || next[1] > 2) continue;
    if (!cells.some((c) => c[0] === next[0] && c[1] === next[1])) cells.push(next);
  }
  const minX = Math.min(...cells.map((c) => c[0]));
  const minY = Math.min(...cells.map((c) => c[1]));
  return cells.map(([x, y]) => [x - minX, y - minY]);
}

export type Flavour = 'mixed' | 'sealable' | 'corridor';

export function randomModule(random: Random, type: ModuleType, flavour: Flavour): ModuleDef {
  const names = random(2) === 0 ? null : { type: random(5) as ModuleType, sign: (random(2) === 0 ? 1 : -1) as 1 | -1 };
  const base = { name: `m${random(1_000_000)}`, type, points: random(7), names };
  if (flavour === 'corridor' && random(4) !== 0) {
    const length = 3 + random(2);
    const cells: Cell[] = Array.from({ length }, (_, x) => [x, 0]);
    const hatches: [number, number, Side][] = [[0, 0, 3], [length - 1, 0, 1]];
    return { ...base, cells, hatches };
  }
  const cells = randomCells(random);
  const edges: [number, number, Side][] = cells.flatMap(([x, y]) =>
    STEPS.flatMap(([dx, dy], side): [number, number, Side][] =>
      cells.some((c) => c[0] === x + dx && c[1] === y + dy) ? [] : [[x, y, side as Side]]));
  shuffle(random, edges);
  const wanted = flavour === 'sealable' ? pick(random, [1, 1, 1, 2, 2, 3]) : 1 + random(4);
  if (wanted >= 2 && random(3) === 0) {
    // Put a second hatch on the first hatch's cell.
    const i = edges.findIndex((e, j) => j > 0 && e[0] === edges[0]![0] && e[1] === edges[0]![1]);
    if (i > 0) [edges[1], edges[i]] = [edges[i]!, edges[1]!];
  }
  return { ...base, cells, hatches: edges.slice(0, wanted) };
}

export interface Setup {
  config: Config;
  deal: Deal;
  /** How each seat likes to play. */
  styles: Style[];
}

/** 'fresh' buys only the youngest modules, so the others stay on the shelf and collect a large bounty. */
export type Style = 'uniform' | 'compact' | 'tubes' | 'wide' | 'thrifty' | 'fresh';

export function randomDeal(random: Random, config: Config): Deal {
  const size = 5 + config.deckPerPlayer * config.players;
  const unused = [0, 1, 2, 3, 4].map((type) =>
    shuffle(random, config.modules.flatMap((m, i) => (m.type === type ? [i] : []))));
  const order: number[] = [];
  while (order.length < size) {
    const types = shuffle(random, [0, 1, 2, 3, 4]).slice(0, size - order.length);
    for (const type of types) order.push(unused[type]!.pop()!);
  }
  return {
    order,
    contracts: shuffle(random, [0, 1, 2, 3, 4] as Contract[]).slice(0, 3),
    demand: shuffle(random, [0, 1, 2, 3, 4] as ModuleType[]).slice(0, 2),
    startSeat: random(config.players),
  };
}

export function randomSetup(seed: number): Setup {
  const random = rng(seed);
  const long = random(12) === 0;
  const flavour: Flavour = long ? 'corridor' : pick(random, ['mixed', 'sealable', 'sealable', 'sealable']);
  const players = long ? 2 : ((2 + random(3)) as 2 | 3 | 4);
  const deckPerPlayer = long ? 12 + random(8) : pick(random, [1, 2, 3, 5, 7, 7, 8, 10]);
  const perType = Math.ceil((5 + deckPerPlayer * players) / 5) + random(3);
  const modules = shuffle(random, [0, 1, 2, 3, 4].flatMap((type) =>
    Array.from({ length: perType }, () => randomModule(random, type as ModuleType, flavour))));
  const [contractFirst, contractLater] = pick(random, [[5, 2], [5, 2], [7, 3], [1, 0]]) as [number, number];
  const config: Config = {
    players,
    modules,
    pricing: pick(random, ['ONE_PRICE', 'STAKE', 'IOU', 'IOU']),
    iouUpfront: pick(random, [0, 1, 2, 2, 2, 4]),
    bountyPerRound: pick(random, [0, 1, 1, 1, 2, 3]),
    deckPerPlayer,
    startCoins: long ? 60 : pick(random, [0, 2, 8, 8, 8, 15, 40]),
    scavengeCoins: pick(random, [1, 3, 5, 5, 9]),
    tubeCost: long ? 0 : pick(random, [0, 1, 2, 2, 4]),
    engineCoinsPerHatch: pick(random, [0, 1, 2, 2, 5]),
    neighbourPoints: pick(random, [1, 2, 2, 3]),
    contractFirst,
    contractLater,
    demandPoints: pick(random, [0, 4, 4, 6]),
    coinsPerPoint: pick(random, [0, 1, 3, 3, 5]),
  };
  const styles = Array.from({ length: players }, (): Style =>
    long ? pick(random, ['wide', 'wide', 'wide', 'compact'])
      : pick(random, ['uniform', 'compact', 'compact', 'compact', 'tubes', 'tubes', 'thrifty', 'fresh', 'fresh']));
  // Some games are long stalls: many rounds in which little but the newest module is bought.
  if (!long && random(8) === 0) styles.fill('fresh');
  return { config, deal: randomDeal(random, config), styles };
}

/** A biased choice among the legal actions of a reference game. */
export function chooseAction(random: Random, game: RefGame, legal: readonly Action[], styles: readonly Style[]): Action {
  const view = game.view();
  if (view.phase === 0) return pick(random, legal);
  const style = styles[view.seat]!;
  if (style === 'uniform' && random(4) !== 0) return pick(random, legal);
  let buys = legal.filter((a) => (a & 7) === ActionKind.Buy);
  if (style === 'fresh') {
    const age = (a: Action): number => view.shelf[(a >>> 3) & 7]!.age;
    const youngest = Math.min(...view.shelf.flatMap((item) => (item ? [item.age] : [])));
    // Now and then cash in an old one.
    if (random(8) !== 0) buys = buys.filter((a) => age(a) === youngest);
  }
  const tubes = legal.filter((a) => (a & 7) === ActionKind.Tube);
  const scavenge = legal.includes(ActionKind.Scavenge);
  const end = legal.includes(ActionKind.EndTurn);

  const best = (actions: Action[]): Action => {
    let chosen = actions[0]!;
    let top = -Infinity;
    for (let i = 0; i < Math.min(24, actions.length); i++) {
      const a = pick(random, actions);
      const s = game.describe(a);
      const value = style === 'wide'
        ? 10 * s.widthGain - s.heightGain + random(4)
        : 6 * s.seals + 4 * s.meets + s.contacts - 2 * (s.widthGain + s.heightGain) + random(8);
      if (value > top) {
        top = value;
        chosen = a;
      }
    }
    return random(8) === 0 ? pick(random, actions) : chosen;
  };

  const tubeChance = style === 'tubes' || style === 'wide' ? 80 : style === 'thrifty' ? 10 : 30;
  if (tubes.length > 0 && random(100) < tubeChance) return best(tubes);
  const buyChance = style === 'thrifty' ? 20 : 85;
  if (buys.length > 0 && random(100) < buyChance) return best(buys);
  if (scavenge) return ActionKind.Scavenge;
  if (end) return ActionKind.EndTurn;
  return pick(random, legal);
}
