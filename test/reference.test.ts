/** Hand-worked examples from docs/rules/v1.md checked against the naive reference model, plus its rare-state coverage. */
import { describe, expect, it } from 'vitest';
import { defaultConfig } from '../src/engine/config.ts';
import type { Config, Contract, Deal, ModuleDef, ModuleType, Pricing, Side } from '../src/engine/types.ts';
import { chooseAction, randomSetup, rng } from './reference/arbitrary.ts';
import { Coverage } from './reference/coverage.ts';
import {
  contractMet, distinctOrientations, encodeBuy, encodeTags, encodeTube, END_TURN, hasLoop, type Piece, RefGame,
  SCAVENGE, TAG_PERMUTATIONS, TUBES,
} from './reference/index.ts';

const domino = (type: ModuleType, hatches: [number, number, Side][], extra: Partial<ModuleDef> = {}): ModuleDef => ({
  name: 'd', type, points: 1, names: null, cells: [[0, 0], [1, 0]], hatches, ...extra,
});
const W: [number, number, Side] = [0, 0, 3];
const E: [number, number, Side] = [1, 0, 1];
/** A module open at both ends, so it chains eastwards from the hub. */
const link = (type: ModuleType = 0): ModuleDef => domino(type, [W, E]);

function start(
  modules: ModuleDef[], pricing: Pricing, x: number, changes: Partial<Config> = {}, players: 2 | 3 = 2,
  deal: Partial<Deal> = {},
): RefGame {
  const config = { ...defaultConfig(players, pricing, modules), deckPerPlayer: x, ...changes };
  return new RefGame(config, {
    order: Array.from({ length: 5 + x * players }, (_, i) => i),
    contracts: [0, 1, 2] as Contract[],
    demand: [0, 1] as ModuleType[],
    startSeat: 0,
    ...deal,
  });
}

function play(game: RefGame, ...actions: number[]): void {
  for (const action of actions) {
    expect(game.legalActions(), `action ${action}`).toContain(action);
    game.apply(action);
  }
}
const tags = (game: RefGame, ...bySeat: number[][]): void => play(game, ...bySeat.map(encodeTags));
const coins = (game: RefGame): number[] => game.view().players.map((p) => p.coins);
const UP = [1, 2, 3, 4, 5];

describe('encoding and orientation', () => {
  it('orders tag permutations lexicographically', () => {
    expect(TAG_PERMUTATIONS).toHaveLength(120);
    expect(TAG_PERMUTATIONS[0]).toEqual(UP);
    expect(TAG_PERMUTATIONS[1]).toEqual([1, 2, 3, 5, 4]);
    expect(TAG_PERMUTATIONS[119]).toEqual([5, 4, 3, 2, 1]);
  });

  it('keeps only the lowest of identical orientations', () => {
    expect(distinctOrientations(TUBES[0]!).map((o) => o.t)).toEqual([0]);
    expect(distinctOrientations(TUBES[1]!).map((o) => o.t)).toEqual([0, 1, 2, 3]);
    expect(distinctOrientations(TUBES[2]!).map((o) => o.t)).toEqual([0, 1, 2, 3]);
  });

  it('puts the hub at torus (15, 15)', () => {
    const game = start(Array.from({ length: 7 }, () => link()), 'ONE_PRICE', 1);
    expect(game.view().players[0]!.pieces[0]).toMatchObject({ kind: 'hub', x: 15, y: 15, airtight: false });
    expect(encodeBuy(0, 0, 2, 1)).toBe((1 | (17 << 9) | (16 << 14)) >>> 0);
  });
});

describe('a whole two-round game worked by hand', () => {
  const modules: ModuleDef[] = [
    domino(0, [W], { points: 2, names: { type: 1, sign: 1 } }), // quarters
    { name: 'g', type: 1, points: 3, names: null, cells: [[0, 0], [0, 1]], hatches: [[0, 0, 0]] }, // garden
    domino(2, [E]), // tank
    link(3), link(4), link(3), link(4),
  ];
  const game = start(modules, 'ONE_PRICE', 1);

  it('prices, ages, ends and scores', () => {
    tags(game, UP, [3, 1, 5, 2, 4]);
    play(game, encodeBuy(0, 0, 2, 1)); // T 3 >= own 1: 3 to seat 1
    expect(coins(game)).toEqual([5, 11]);
    play(game, END_TURN);
    play(game, encodeBuy(2, 0, -2, 0)); // own 5 > T 3: 5 to the bank; the tank seals
    expect(coins(game)).toEqual([5, 6]);
    expect(game.view().players[1]!.freeTubes).toBe(1);
    play(game, END_TURN);
    expect(game.view()).toMatchObject({ round: 1, lastRound: true, startSeat: 1, seat: 0, deckLeft: 0 });
    expect(game.view().shelf.map((s) => s!.age)).toEqual([0, 1, 0, 1, 1]);
    tags(game, UP, [1, 4, 2, 3, 5]);
    expect(game.view().seat).toBe(1);
    play(game, encodeBuy(1, 0, 0, 2)); // own 4 > T 2, age 1: 3 to the bank
    expect(coins(game)).toEqual([5, 3]);
    play(game, encodeTube(0, 0, 2, 1), END_TURN);
    play(game, SCAVENGE, END_TURN);
    expect(game.view()).toMatchObject({ phase: 2, seat: -1, tags: [null, null], actionsLeft: 0, mayEndTurn: false });
    expect(game.scores()).toEqual([
      { printed: 2, neighbours: 0, blocked: 0, quarters: 1, gardens: 0, contracts: 0, demand: 4, coins: 3, total: 10 },
      // the garden has five empty neighbouring cells, capped at four
      { printed: 4, neighbours: 0, blocked: 0, quarters: 0, gardens: 4, contracts: 0, demand: 4, coins: 1, total: 13 },
    ]);
  });
});

/** Two rounds that leave slots 1-4 two rounds old, with seat 0 about to tag for round three. */
function twoRounds(pricing: Pricing, changes: Partial<Config> = {}): RefGame {
  const game = start(Array.from({ length: 11 }, () => link()), pricing, 3, changes);
  tags(game, UP, [2, 1, 5, 3, 4]);
  play(game, encodeBuy(0, 0, 2, 1), END_TURN, SCAVENGE, END_TURN);
  tags(game, UP, UP);
  play(game, encodeBuy(0, 0, 2, 1), END_TURN, SCAVENGE, END_TURN);
  return game;
}
/** Seat 0 buys slot 1 (age 2) with own tag `own` against a rival tag of 5. */
function thirdRound(game: RefGame, own: 1 | 5): void {
  tags(game, own === 1 ? [2, 1, 3, 4, 5] : [1, 5, 2, 3, 4], [1, 5, 2, 3, 4]);
  play(game, encodeBuy(1, 0, 4, 1));
}

describe('pricing', () => {
  it('ONE_PRICE: the tag is paid in full and the bank pays the bounty', () => {
    // Round 1: seat 0 pays 2 to seat 1. Round 2: seat 1 starts and pays 1 (a tie, so to seat 0).
    const rival = twoRounds('ONE_PRICE');
    expect(coins(rival)).toEqual([12, 14]);
    thirdRound(rival, 1); // T 5 to seat 1, bounty 2
    expect(coins(rival)).toEqual([9, 19]);
    const bank = twoRounds('ONE_PRICE', { bountyPerRound: 3 });
    tags(bank, [1, 5, 2, 3, 4], [5, 1, 2, 3, 4]);
    play(bank, encodeBuy(1, 0, 4, 1)); // own 5 > T 1: 5 to the bank, bounty 6, a gain of 1
    expect(coins(bank)).toEqual([13, 14]);
  });

  it('STAKE: both tags are paid and the bank pays the bounty', () => {
    const game = twoRounds('STAKE');
    expect(coins(game)).toEqual([11, 13]); // 8-1-2+1+5, 8+2+5-1-1
    thirdRound(game, 1); // T 5 to seat 1, own 1 to the bank, bounty 2
    expect(coins(game)).toEqual([7, 18]);
  });

  it('IOU: the bounty is added to the debt, without limit, and old debts are paid on sealing', () => {
    const game = twoRounds('IOU');
    // Round 1: seat 0 paid 2 and owes 2. Round 2: seat 1 paid 2 (no bounty, age 0) and owes 1.
    expect(coins(game)).toEqual([11, 11]);
    expect(game.view().players[0]!.pieces[1]).toMatchObject({ debt: 2, debtTo: 1, airtight: false });
    thirdRound(game, 1); // 2 - 2 = 0 now, owes 5 + 2; seals the first module, paying 2
    expect(coins(game)).toEqual([9, 13]);
    expect(game.view().players[0]!.pieces.map((p) => p.debt)).toEqual([0, 0, 7]);
    const rich = twoRounds('IOU', { bountyPerRound: 3 });
    thirdRound(rich, 1); // 2 - 6: gains 4, owes 11; pays the old 2
    expect(coins(rich)).toEqual([13, 13]);
    expect(rich.view().players[0]!.pieces[2]!.debt).toBe(11);
    expect(rich.events['purchase with a net gain']).toBe(1);
  });

  it('IOU: a placement whose debts cannot be paid is illegal', () => {
    const game = start(Array.from({ length: 7 }, () => link()), 'IOU', 1, { startCoins: 4 });
    tags(game, UP, [5, 4, 3, 2, 1]);
    play(game, encodeBuy(0, 0, 2, 1)); // 2 now, owes 5, keeps 2
    const legal = game.legalActions();
    expect(legal).toContain(encodeTube(0, 0, 1, -1)); // cost 2, seals nothing
    expect(legal).not.toContain(encodeTube(0, 0, 4, 1)); // cost 2 + debt 5
    expect(game.events['unaffordable debt makes a placement illegal']).toBeGreaterThan(0);
  });

  it('ties go to the tied player nearest clockwise from the buyer', () => {
    const game = start(Array.from({ length: 8 }, () => link()), 'ONE_PRICE', 1, {}, 3, { startSeat: 1 });
    tags(game, [4, 1, 2, 3, 5], UP, [4, 1, 2, 3, 5]);
    play(game, encodeBuy(0, 0, 2, 1));
    expect(coins(game)).toEqual([8, 4, 12]);
  });
});

describe('turns and reactors', () => {
  it('a second reactor in a turn gives nothing', () => {
    const reactors = [domino(4, [E]), { ...domino(4, []), cells: [[0, 0], [0, 1]], hatches: [[0, 1, 2]] } as ModuleDef];
    const game = start([...reactors, link(), link(), link(), link(), link()], 'ONE_PRICE', 1, { startCoins: 40 });
    tags(game, UP, UP);
    play(game, encodeBuy(0, 0, -2, 0));
    expect(game.view()).toMatchObject({ actionsLeft: 1, mayEndTurn: true });
    play(game, encodeBuy(1, 0, 1, -2));
    expect(game.view()).toMatchObject({ actionsLeft: 0, mayEndTurn: true });
    expect(game.events['second reactor in a turn']).toBe(1);
  });

  it('one bought tube per turn, free tubes first, and no end before the action', () => {
    const game = start(Array.from({ length: 7 }, () => link()), 'ONE_PRICE', 1);
    tags(game, UP, UP);
    expect(game.legalActions()).not.toContain(END_TURN);
    play(game, encodeTube(0, 0, 2, 1));
    expect(coins(game)).toEqual([6, 8]);
    expect(game.legalActions().filter((a) => (a & 7) === 2)).toEqual([]);
    game.setPlayer(0, { freeTubes: 1 });
    play(game, encodeTube(0, 0, 3, 1));
    expect(coins(game)).toEqual([6, 8]);
    play(game, SCAVENGE, END_TURN, SCAVENGE, END_TURN);
    expect(game.view().phase).toBe(2); // nobody bought
    expect(game.events['game ends because nobody bought']).toBe(1);
  });
});

describe('span', () => {
  it('rejects anything wider than 31 cells, on both sides', () => {
    const game = start(Array.from({ length: 7 }, () => link()), 'ONE_PRICE', 1);
    tags(game, UP, UP);
    game.setPlayer(0, { freeTubes: 20 });
    for (let i = 0; i < 9; i++) play(game, encodeTube(1, 0, 2 + 3 * i, 1)); // now x = 0..28
    let legal = game.legalActions();
    expect(legal).not.toContain(encodeTube(1, 0, 29, 1));
    expect(legal).not.toContain(encodeTube(1, 0, -3, 0));
    expect(legal).toContain(encodeTube(0, 0, -1, 0));
    play(game, encodeTube(0, 0, 29, 1), encodeTube(0, 0, 30, 1));
    legal = game.legalActions();
    expect(legal).not.toContain(encodeTube(0, 0, 31, 1));
    expect(legal).not.toContain(encodeTube(0, 0, -1, 0));
    expect(game.view().players[0]!.pieces.at(-1)).toMatchObject({ x: (30 + 15) % 32, y: 16 });
  });
});

describe('contracts', () => {
  const at = (kind: Piece['kind'], x: number, y: number, def = 0): Piece => ({
    kind, def, orientation: 0, x, y, cells: [[x, y]], debt: 0, debtTo: -1,
    hatches: [[x, y, 0], [x, y, 1], [x, y, 2], [x, y, 3]],
  });
  const defs = [link(0), link(1), link(2), link(3), link(4)];

  it('a loop needs three modules on one simple cycle', () => {
    const square = (kinds: Piece['kind'][]): Piece[] =>
      [at(kinds[0]!, 0, 0), at(kinds[1]!, 1, 0), at(kinds[2]!, 1, 1), at(kinds[3]!, 0, 1)];
    expect(hasLoop(square(['module', 'module', 'module', 'tube']))).toBe(true);
    expect(hasLoop(square(['module', 'tube', 'module', 'tube']))).toBe(false);
    expect(hasLoop(square(['module', 'module', 'module', 'module']).slice(0, 3))).toBe(false);
    // Two squares joined at one piece: two modules in one square and one in the other make no single loop.
    const eight = [
      at('module', 0, 0), at('tube', 1, 0), at('tube', 1, 1), at('module', 0, 1),
      at('module', 2, 1), at('tube', 2, 2), at('tube', 1, 2),
    ];
    expect(hasLoop(eight)).toBe(false);
  });

  it('birds, one of each and group hug', () => {
    expect(contractMet(1, [at('module', 0, 0, 2), at('module', 1, 0, 2), at('module', 2, 0, 2)], defs)).toBe(true);
    expect(contractMet(1, [at('module', 0, 0, 2), at('module', 1, 0, 1), at('module', 2, 0, 2)], defs)).toBe(false);
    expect(contractMet(0, [0, 1, 2, 3, 4].map((d) => at('module', 2 * d, 0, d)), defs)).toBe(true);
    const plus = [at('module', 0, 0), at('module', 1, 0), at('module', -1, 0), at('module', 0, 1), at('module', 0, -1)];
    expect(contractMet(4, plus, defs)).toBe(true);
    expect(contractMet(4, plus.slice(0, 4), defs)).toBe(false);
  });

  it('scores first 5 and later 2', () => {
    const modules = Array.from({ length: 11 }, () => link(2));
    const game = start(modules, 'ONE_PRICE', 3, { startCoins: 100 }, 2, { contracts: [1, 0, 2] });
    for (let round = 0; round < 3; round++) {
      tags(game, UP, UP);
      const mine = encodeBuy(round, 0, 2 + 2 * round, 1);
      // start seat alternates; both seats build the same chain
      play(game, mine, END_TURN, encodeBuy(round === 0 ? 1 : round === 1 ? 3 : 4, 0, 2 + 2 * round, 1), END_TURN);
    }
    expect(game.view().players.map((p) => p.contractPoints[0])).toEqual([5, 2]);
  });
});

describe('rare states reached by the random games', () => {
  it('reports coverage of the generator on the reference model alone', { timeout: 600_000 }, () => {
    const coverage = new Coverage();
    const games = Number(process.env['AIRTIGHT_COVERAGE_GAMES'] ?? 250);
    for (let seed = 1; seed <= games; seed++) {
      const { config, deal, styles } = randomSetup(seed);
      const game = new RefGame(config, deal);
      const random = rng(seed * 7919);
      for (let steps = 0; game.view().phase !== 2; steps++) {
        expect(steps).toBeLessThan(5000);
        game.apply(chooseAction(random, game, game.legalActions(), styles));
      }
      coverage.add(game.events);
    }
    console.log(coverage.report(`${games} reference-only games`));
    for (const contract of [0, 1, 2, 3, 4]) expect(coverage.total[`contract ${contract} completed`]).toBeGreaterThan(0);
  });
});
