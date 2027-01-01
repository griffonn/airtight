/** Seeded generators of module sets, configs, deals, and an action picker that hunts for rare states. */
import { MODULES } from '../../src/deck/station/index.ts';
import { defaultConfig } from '../../src/engine/config.ts';
import {
  ActionKind, Phase, type Action, type Config, type Contract, type Deal, type ModuleDef, type ModuleType, type Side,
} from '../../src/engine/types.ts';
import { STEP, behind } from './geometry.ts';
import { END_TURN, SCAVENGE, type Reference } from './index.ts';

export type Random = (n: number) => number;

/** mulberry32 */
export function seeded(seed: number): Random {
  let a = seed >>> 0;
  return (n) => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n);
  };
}

export function shuffled<T>(items: readonly T[], random: Random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** A module from rows of '#' and hatches written as "xy" + side, e.g. module(2, ['##'], '00W 10E'). */
export function module(
  type: ModuleType, picture: readonly string[], hatches: string, points = 0, icons: ModuleDef['icons'] = null,
): ModuleDef {
  return {
    name: `${type} ${picture.join('/')} ${hatches}`,
    type,
    points,
    icons,
    cells: picture.flatMap((line, y) => [...line].flatMap((c, x) => (c === '#' ? [[x, y] as const] : []))),
    hatches: hatches.split(' ').map((h) => [Number(h[0]), Number(h[1]), 'NESW'.indexOf(h[2]!) as Side] as const),
  };
}

export type SetStyle = 'real' | 'awkward' | 'compact' | 'long';
export type PlayStyle = 'random' | 'builder' | 'wide' | 'staller' | 'idle';

const AWKWARD: readonly string[][] = [
  ['#.#', '###'], ['##', '#.', '##'], ['#..#', '####'], ['###', '#.#'], ['.#.', '###', '.#.'], ['##.', '.#.', '.##'],
];

function randomCells(random: Random, size: number): [number, number][] {
  const cells: [number, number][] = [[random(6), random(4)]];
  while (cells.length < size) {
    const [x, y] = cells[random(cells.length)]!;
    const [dx, dy] = STEP[random(4)]!;
    const [nx, ny] = [x + dx, y + dy];
    if (nx >= 0 && nx < 6 && ny >= 0 && ny < 4 && !cells.some((c) => c[0] === nx && c[1] === ny)) cells.push([nx, ny]);
  }
  return cells;
}

function randomIcons(random: Random): ModuleDef['icons'] {
  if (random(3) === 0) return null;
  return {
    by: random(2) === 0 ? 'link' : 'touch',
    points: (random(3) + 1) * (random(2) === 0 ? -1 : 1),
    types: shuffled<ModuleType>([0, 1, 2, 3, 4], random).slice(0, 1 + random(3)),
  };
}

function randomModule(random: Random, type: ModuleType, style: SetStyle): ModuleDef {
  let cells: [number, number][];
  if (style === 'long') {
    cells = Array.from({ length: 3 + random(2) }, (_, x) => [x, 0]);
  } else if (style === 'compact') {
    cells = randomCells(random, random(4) === 0 ? 3 : 2);
  } else if (random(4) === 0) {
    const picture = AWKWARD[random(AWKWARD.length)]!;
    cells = picture.flatMap((line, y) => [...line].flatMap((c, x): [number, number][] => (c === '#' ? [[x, y]] : [])));
  } else {
    cells = randomCells(random, random(3) === 0 ? 2 + random(23) : 2 + random(5));
  }
  const minX = Math.min(...cells.map((c) => c[0]));
  const minY = Math.min(...cells.map((c) => c[1]));
  cells = cells.map(([x, y]) => [x - minX, y - minY]);
  const has = (x: number, y: number) => cells.some((c) => c[0] === x && c[1] === y);
  const edges = cells.flatMap(([x, y]) =>
    STEP.flatMap(([dx, dy], side) => (has(x + dx, y + dy) ? [] : [[x, y, side as Side] as const])),
  );
  let hatches: (readonly [number, number, Side])[];
  if (style === 'long') {
    const end = cells.length - 1;
    hatches = [[0, 0, 3], [end, 0, 1]];
    if (random(4) === 0) hatches.push([random(end + 1), 0, random(2) === 0 ? 0 : 2]);
  } else {
    const count = style === 'compact' ? 1 + random(2) + random(3) : 1 + random(4);
    hatches = shuffled(edges, random).slice(0, count);
    if (hatches.length >= 2 && random(4) === 0) {
      const [x, y] = hatches[0]!;
      const same = edges.filter((e) => e[0] === x && e[1] === y && e[2] !== hatches[0]![2]);
      if (same.length > 0) {
        const second = same[random(same.length)]!;
        hatches = [hatches[0]!, second, ...hatches.slice(2).filter((h) => h.join() !== second.join())];
      }
    }
  }
  const icons = randomIcons(random);
  const exhausts = ([0, 1, 2, 3] as const).filter((exhaust) => {
    const closed = behind({ cells, hatches, exhaust });
    return hatches.every(([x, y, side]) => side !== exhaust
      && !closed.some((c) => c[0] === x + STEP[side]![0] && c[1] === y + STEP[side]![1]));
  });
  const exhaust = random(type === 3 ? 4 : 12) > (type === 3 ? 2 : 0) || exhausts.length === 0 ? undefined : exhausts[random(exhausts.length)]!;
  return { name: `r${type}`, type, points: random(10), icons, cells, hatches, ...(exhaust !== undefined && { exhaust }) };
}

export interface Scenario {
  readonly config: Config;
  readonly deal: Deal;
  readonly style: PlayStyle;
  readonly set: SetStyle;
}

export function randomDeal(config: Config, random: Random): Deal {
  const length = 5 + config.deckPerPlayer * config.players;
  const byType = [0, 1, 2, 3, 4].map((t) =>
    shuffled(config.modules.map((m, i) => [m, i] as const).filter(([m]) => m.type === t).map(([, i]) => i), random),
  );
  const order: number[] = [];
  while (order.length < length) {
    for (const t of shuffled([0, 1, 2, 3, 4], random).slice(0, length - order.length)) {
      const next = byType[t]!.pop();
      if (next === undefined) throw new Error('not enough modules of a type');
      order.push(next);
    }
  }
  return {
    order,
    contracts: shuffled<Contract>([0, 1, 2, 3, 4], random).slice(0, 3),
    demand: shuffled<ModuleType>([0, 1, 2, 3, 4], random).slice(0, 2),
    startSeat: random(config.players),
  };
}

/** The game of a seed. The seed picks the style of the module set and of play. */
export function randomScenario(seed: number): Scenario {
  const random = seeded(seed);
  const set: SetStyle = (['real', 'awkward', 'compact', 'compact', 'real', 'awkward', 'compact', 'long'] as const)[seed % 8]!;
  const style: PlayStyle =
    set === 'long' ? 'wide'
    : (['builder', 'builder', 'staller', 'builder', 'random', 'staller', 'builder', 'builder', 'idle'] as const)[seed % 9]!;
  const players = (set === 'long' ? 2 : 2 + random(3)) as 2 | 3 | 4;
  const deckPerPlayer = set === 'long' ? 9 + random(5) : style === 'staller' ? 3 + random(5) : 1 + random(7);
  const perType = Math.ceil((5 + deckPerPlayer * players) / 5);
  const modules =
    set === 'real'
      ? MODULES
      : ([0, 1, 2, 3, 4] as const).flatMap((t) =>
          Array.from({ length: perType + random(3) }, () => randomModule(random, t, set)),
        );
  let config: Config = { ...defaultConfig(players, modules), deckPerPlayer };
  if (random(4) !== 0) {
    config = {
      ...config,
      bountyPerRound: random(4),
      startCoins: random(3) === 0 ? random(5) : 4 + random(17),
      scavengeCoins: 1 + random(8),
      tubeCost: random(5),
      engineCoinsPerExhaustCell: random(5),
      contractFirst: random(8),
      contractLater: random(4),
      demandPoints: random(6),
      coinsPerPoint: random(5),
      tubeTakesAction: random(3) !== 0,
    };
  }
  if (set === 'long') config = { ...config, startCoins: 20, scavengeCoins: 9, tubeCost: random(2) };
  return { config, deal: randomDeal(config, random), style, set };
}

/** How many placements the picker weighs up before choosing. */
const LOOKS = 24;

function bestPlacement(game: Reference, candidates: readonly Action[], style: PlayStyle, random: Random): Action {
  const bySlot = new Map<number, ReturnType<Reference['placements']>>();
  let best = candidates[0]!;
  let bestScore = -Infinity;
  for (const action of shuffled(candidates, random).slice(0, style === 'wide' ? 4 * LOOKS : LOOKS)) {
    const id = action & 63; // kind and slot or shape
    let list = bySlot.get(id);
    if (!list) bySlot.set(id, (list = game.placements((action & 7) as 1 | 2, (action >>> 3) & 7)));
    const d = game.describe(list.find((p) => p.action === action)!.piece);
    const score =
      style === 'wide' ? 10 * Math.max(d.spanX, d.spanY) + d.meets + random(5)
      : 12 * d.seals + 5 * d.meets + d.touches - (d.spanX + d.spanY) / 4 + random(8);
    if (score > bestScore) [best, bestScore] = [action, score];
  }
  return best;
}

/** Picks among the legal actions of `game` according to a play style. */
export function pick(game: Reference, legal: readonly Action[], style: PlayStyle, random: Random): Action {
  if (game.phase === Phase.Tags) return legal[random(legal.length)]!;
  const buys = legal.filter((a) => (a & 7) === ActionKind.Buy);
  const tubes = legal.filter((a) => (a & 7) === ActionKind.Tube);
  const scavenge = legal.includes(SCAVENGE);
  const end = legal.includes(END_TURN);

  if (style === 'random') {
    const groups = [buys, buys, tubes, scavenge ? [SCAVENGE] : [], end ? [END_TURN] : []].filter((g) => g.length > 0);
    const group = groups[random(groups.length)]!;
    return group[random(group.length)]!;
  }

  if (tubes.length > 0) {
    const free = game.current().freeTubes > 0;
    const eager = style === 'wide' ? 90 : style === 'idle' ? 15 : free ? 75 : 30;
    if (random(100) < eager) return bestPlacement(game, tubes, style, random);
  }
  // Declining an extra action must happen now and then.
  if (end && (game.actionsLeft === 0 || random(8) === 0)) return END_TURN;

  // A staller lets one module a round be sold, so that the rest of the shelf ages. Idlers sell next to nothing for
  // seven rounds, then buy for three; some deals' idlers give up buying altogether, so ages and coins grow to the cap.
  const holdBack =
    (style === 'staller' && game.boughtThisRound && random(10) !== 0) || (style === 'idle' && random(50) !== 0 &&
      (game.deal.demand[0] === 0 ? game.round >= 2 : game.round % 10 < 7));
  if (buys.length > 0 && (!holdBack || !scavenge) && random(20) !== 0) {
    const slots = [...new Set(buys.map((a) => (a >>> 3) & 7))];
    const age = (s: number) => game.shelf[s]!.age;
    let slot = slots[random(slots.length)]!;
    if (style === 'staller' && random(3) !== 0) slot = slots.reduce((a, b) => (age(b) < age(a) ? b : a));
    return bestPlacement(game, buys.filter((a) => ((a >>> 3) & 7) === slot), style, random);
  }
  if (scavenge) return SCAVENGE;
  return end ? END_TURN : legal[random(legal.length)]!;
}
