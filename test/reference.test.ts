/** The reference model against results derived by hand from docs/rules/v1.md. */
import { describe, expect, it } from 'vitest';
import { ActionKind, Phase, Side, type Action, type ModuleDef } from '../src/engine/types.ts';
import { module } from './reference/arbitrary.ts';
import { TUBES, orientations } from './reference/geometry.ts';
import { END_TURN, Reference, SCAVENGE, encodePlace, encodeTags } from './reference/index.ts';
import {
  birdsGame, crowdedGame, exhaustGame, hugGame, idleGame, lastRoundGame, loopGame, orderGame, reactorGame, shortcutGame, tieGame, tomatoGame,
  type Script,
} from './reference/scenarios.ts';
import { birds, connections, groupHug, hasLoop, oneOfEach, place, type Piece } from './reference/station.ts';

/** Plays a script up to (not including) action `until`, insisting that every action is on the legal list. */
function play(script: Script, until = script.actions.length): Reference {
  const game = new Reference(script.config, script.deal);
  script.actions.slice(0, until).forEach((action, i) => {
    expect(game.legalActions(), `action ${i}`).toContain(action);
    game.apply(action);
  });
  return game;
}

const buys = (game: Reference): number[] =>
  [...new Set(game.legalActions().filter((a) => (a & 7) === ActionKind.Buy).map((a) => (a >>> 3) & 7))];
const coins = (game: Reference) => game.players.map((p) => p.coins);
const totals = (game: Reference) => game.scores().map((s) => s.total);

describe('encoding and orientations', () => {
  it('numbers the tag permutations lexicographically', () => {
    expect(encodeTags([1, 2, 3, 4, 5])).toBe(0);
    expect(encodeTags([1, 2, 3, 5, 4])).toBe(1 << 3);
    expect(encodeTags([5, 4, 3, 2, 1])).toBe(119 << 3);
  });

  it('packs kind, slot, orientation and torus coordinates', () => {
    expect(encodePlace(1, 2, 3, 17, 16)).toBe(1 + (2 << 3) + (3 << 6) + (17 << 9) + (16 << 14));
    expect(encodePlace(2, 0, 0, -1, 33)).toBe(2 + (31 << 9) + (1 << 14));
    expect([SCAVENGE, END_TURN]).toEqual([3, 4]);
  });

  it('keeps the lowest of identical orientations', () => {
    expect(TUBES.map((t) => orientations(t).map((o) => o.t))).toEqual([[0], [0, 1, 2, 3], [0, 1, 2, 3]]);
    // A one-hatch domino has no symmetry that moves it onto itself except top-bottom.
    expect(orientations(module(0, ['##'], '00W')).map((o) => o.t)).toEqual([0, 1, 2, 3]);
  });

  it('mirrors first, then rotates clockwise', () => {
    // '#.' / '##' with a north hatch on (0,0). Mirrored: '.#' / '##', hatch N on (1,0). One turn: h = 2, (1,0) -> (1,1).
    const [t5] = orientations(module(4, ['#.', '##'], '00N')).filter((o) => o.t === 5);
    expect([...t5!.shape.hatches]).toEqual([[1, 1, Side.E]]);
    expect(t5!.shape.cells.map((c) => c.join()).sort()).toEqual(['0,0', '0,1', '1,1']);
  });
});

describe('a fresh station', () => {
  const game = play(lastRoundGame, 2);
  const legal = game.legalActions();
  const tubes = (shape: number) => legal.filter((a) => (a & 7) === ActionKind.Tube && ((a >>> 3) & 7) === shape);

  it('takes a crossing on each of the four hub hatches', () => {
    const expected = [[14, 15], [16, 14], [17, 16], [15, 17]].map(([x, y]) => encodePlace(2, 0, 0, x!, y!));
    expect(tubes(0)).toEqual(expected.sort((a, b) => a - b));
  });

  it('takes the other tubes in the number of ways their hatches allow', () => {
    expect(tubes(1)).toHaveLength(12); // each of 4 turns has 3 of the 4 sides
    expect(tubes(2)).toHaveLength(8); // each of 4 turns has 2 of the 4 sides
  });

  it('is sorted, offers scavenging and no end of turn', () => {
    expect(legal).toEqual([...legal].sort((a, b) => a - b));
    expect(legal).toContain(SCAVENGE);
    expect(legal).not.toContain(END_TURN);
  });
});

describe(lastRoundGame.name, () => {
  it('pays the top rival tag to the rival and the own tag to the bank', () => {
    const game = play(lastRoundGame, 3);
    // Slot 2: rival tag 3, own tag 3.
    expect(coins(game)).toEqual([4, 13]);
    expect(game.view().players[0]).toMatchObject({ freeTubes: 1, coins: 4 });
    expect(game.view().players[0]!.pieces[1]).toEqual({ kind: 'module', def: 2, orientation: 0, x: 17, y: 16, airtight: true });
    // Tank 5 points + demand for tanks 4; coins 4 and 13 score 1 and 4.
    expect(totals(game)).toEqual([10, 4]);
  });

  it('uses a free tube before buying one, and buys one per turn', () => {
    const game = play(lastRoundGame, 4);
    expect(coins(game)).toEqual([4, 13]);
    expect(game.view()).toMatchObject({ actionsLeft: 0, mayEndTurn: true, tubeBought: false });
    const legal = game.legalActions();
    expect(legal).not.toContain(SCAVENGE);
    expect(buys(game)).toEqual([]);
    expect(legal.some((a) => (a & 7) === ActionKind.Tube)).toBe(true); // 2 of the 4 coins buy one
    game.apply(legal.find((a) => (a & 7) === ActionKind.Tube)!);
    expect(game.view()).toMatchObject({ tubeBought: true });
    expect(coins(game)).toEqual([2, 13]);
    expect(game.legalActions()).toEqual([END_TURN]);
  });

  it('refills, gives the later of two equals the start and ages the shelf', () => {
    const game = play(lastRoundGame, 7);
    expect(game.view()).toMatchObject({
      phase: Phase.Tags, round: 1, order: [1, 0], startSeat: 1, seat: 0, lastRound: true, deckLeft: 0,
      shelf: [{ module: 6, age: 0 }, { module: 1, age: 1 }, { module: 8, age: 0 }, { module: 3, age: 1 }, { module: 4, age: 1 }],
      tags: [null, null],
    });
    expect(coins(game)).toEqual([5, 7]);
    expect(totals(game)).toEqual([10, 10]); // 5+4+1 and 4+4+2; quarters at the hub score nothing
  });

  it('counts the bounty towards what a buyer can afford', () => {
    const game = play(lastRoundGame, 9);
    expect(game.seat()).toBe(1);
    // Coins 7, bounty 1 on slots 1, 3, 4. Prices (rival + own): 2+1, 1+2, 5+3, 3+5, 4+4.
    expect(buys(game).sort()).toEqual([0, 1, 3, 4]);
  });

  it('scores a garden that hates quarters it does not touch', () => {
    const game = play(lastRoundGame, 11);
    // Printed 4+3, quarters at the hub 0, one tomato, demand 4, coins 5 -> 1.
    expect(game.scores()[1]).toEqual({
      printed: 7, neighbours: 0, blocked: 0, quarters: 0, gardens: 1, contracts: 0, demand: 4, coins: 1, total: 13,
    });
    expect(coins(game)).toEqual([6, 5]);
  });

  it('ends after the last round', () => {
    const game = play(lastRoundGame);
    expect(game.view()).toMatchObject({
      phase: Phase.Over, round: 1, order: [1, 0], startSeat: 1, seat: -1, lastRound: true, actionsLeft: 0, mayEndTurn: false,
      tubeBought: false, tags: [null, null],
      shelf: [{ module: 6, age: 1 }, null, { module: 8, age: 1 }, { module: 3, age: 2 }, { module: 4, age: 2 }],
    });
    expect(game.legalActions()).toEqual([]);
    expect(coins(game)).toEqual([9, 5]);
    expect(totals(game)).toEqual([12, 14]);
    expect(game.events).toContain('deck-out ending');
  });
});

describe(tieGame.name, () => {
  it('gives a tie to the nearest rival clockwise from the buyer', () => {
    // Seat 1 buys slot 0; seats 0 and 2 both tagged it 5. Seat 2 comes first clockwise.
    expect(coins(play(tieGame, 4))).toEqual([10, 4, 15]);
    // Seat 2 buys slot 1; seats 0 and 1 both tagged it 1; seat 0 comes first. Price 2, bounty 3: a net gain of 1.
    const game = play(tieGame, 15);
    expect(coins(game)).toEqual([21, 4, 21]);
    expect(game.events).toContain('purchase with net gain');
  });

  it('pays a bounty per round of age', () => {
    // Slot 2 has age 2: seat 0 pays 5 + 5 and gets 6.
    expect(coins(play(tieGame, 22))).toEqual([17, 14, 21]);
  });

  it('ends when the last round is played out', () => {
    const game = play(tieGame);
    expect(game.view()).toMatchObject({ phase: Phase.Over, round: 3, order: [2, 1, 0], startSeat: 2, deckLeft: 0 });
    // Nobody buys in the last round either.
    expect(game.events).toContain('deck-out ending');
  });
});

describe(orderGame.name, () => {
  /** The view at the tag phase of each round; a round is 4 tags and 8 turn actions, plus the tube in round 3. */
  const starts = [0, 12, 24, 36, 49];
  const expected = [[2, 3, 0, 1], [1, 3, 0, 2], [3, 1, 2, 0], [1, 0, 2, 3], [1, 3, 2, 0]];

  it('puts fewest modules first and reverses equals from round to round', () => {
    starts.forEach((at, round) => {
      expect(play(orderGame, at).view(), `round ${round}`).toMatchObject({
        phase: Phase.Tags, round, order: expected[round], startSeat: expected[round]![0], seat: 0,
      });
    });
  });

  it('plays each round in that order, fixed even when the counts change during it', () => {
    const game = new Reference(orderGame.config, orderGame.deal);
    const turns: number[][] = [[], [], [], []];
    for (const action of orderGame.actions) {
      if (game.phase === Phase.Turn) {
        expect(game.view().order).toEqual(expected[game.round]);
        if (action === END_TURN) turns[game.round]!.push(game.seat());
      }
      game.apply(action);
    }
    expect(turns).toEqual(expected.slice(0, 4));
  });

  it('does not count tubes or the hub', () => {
    const game = play(orderGame);
    expect(game.players.map((p) => p.pieces.map((q) => q.kind))).toEqual([
      ['hub', 'module'], ['hub', 'tube'], ['hub', 'module'], ['hub', 'module'],
    ]);
    expect(game.view().order).toEqual([1, 3, 2, 0]);
  });
});

describe(reactorGame.name, () => {
  it('gives an extra action for each', () => {
    const game = play(reactorGame, 11);
    expect(game.view()).toMatchObject({ seat: 0, actionsLeft: 1, mayEndTurn: true }); // the west reactor is airtight
    game.apply(reactorGame.actions[11]!);
    expect(game.view().players[0]!.pieces.map((p) => p.airtight)).toEqual([false, true, true, false]);
    expect(game.view().actionsLeft).toBe(2);
    expect(game.events).toContain('second reactor in a turn');
    game.apply(SCAVENGE);
    game.apply(SCAVENGE);
    expect(game.view().actionsLeft).toBe(0);
    expect(coins(game)[0]).toBe(17);
  });
});

describe(idleGame.name, () => {
  it('does not let engine coins pay for the engine', () => {
    // Coins 5. Slot 3 (engine) costs 4+4, the engine would bring 3.
    expect(buys(play(idleGame, 2))).toEqual([0, 1]);
  });

  it('goes on through rounds without a purchase, ageing the shelf', () => {
    const game = play(idleGame, 18);
    expect(game.view()).toMatchObject({ phase: Phase.Tags, round: 3, startSeat: 0, lastRound: false, deckLeft: 2 });
    expect(game.view().shelf.map((s) => s!.age)).toEqual([3, 3, 3, 3, 3]);
    expect(coins(game)).toEqual([20, 20]);
    expect(game.events).toContain('round without a purchase');
  });

  it('sells the aged modules and ends after the last round', () => {
    // Slot 0 costs 1+1 and brings 3.
    expect(coins(play(idleGame, 21))).toEqual([21, 21]);
    const game = play(idleGame);
    expect(game.view()).toMatchObject({ phase: Phase.Over, round: 4, startSeat: 1, lastRound: true, deckLeft: 0 });
    expect(game.view().shelf.map((s) => s?.age ?? null)).toEqual([1, 1, null, 5, 5]);
    expect(coins(game)).toEqual([31, 18]);
    // Demand 4 each; quarters by the hub 0, a garden with its 2 tomatoes; coins 10 and 6.
    expect(totals(game)).toEqual([14, 12]);
    expect(game.events).toContain('deck-out ending');
  });
});

describe(tomatoGame.name, () => {
  it('stops at one more than the hatches', () => {
    const after = (actions: number) => play(tomatoGame, actions).view().players[0]!.tomatoes;
    expect([4, 7, 13, 19].map(after)).toEqual([1, 2, 3, 3]);
    expect(play(tomatoGame).scores()[0]!.gardens).toBe(3);
  });
});

describe(exhaustGame.name, () => {
  it('pays per cell behind the exhaust, and nothing without one', () => {
    expect(coins(play(exhaustGame, 3))).toEqual([8, 14]);
    expect(coins(play(exhaustGame))).toEqual([17, 11]);
  });
});

/** Unit pieces away from the hub: a module on one cell with the given hatches. */
const unit = (def: number, x: number, y: number, sides: string, kind: Piece['kind'] = 'module'): Piece =>
  place(kind, def, 0, { cells: [[0, 0]], hatches: [...sides].map((s) => [0, 0, 'NESW'.indexOf(s) as Side] as const) }, x, y);

describe('contracts and station facts', () => {
  const square = (kinds: Piece['kind'][]) =>
    [[0, 0, 'ES'], [1, 0, 'SW'], [1, 1, 'NW'], [0, 1, 'NE']].map(([x, y, sides], i) =>
      unit(0, x as number, y as number, sides as string, kinds[i]),
    );

  it('wants three modules on a loop', () => {
    expect(hasLoop(square(['module', 'module', 'module', 'tube']))).toBe(true);
    expect(hasLoop(square(['module', 'module', 'tube', 'tube']))).toBe(false);
    expect(hasLoop(square(['module', 'module', 'module', 'module']).slice(0, 3))).toBe(false);
  });

  it('does not call two doubly joined pieces a loop', () => {
    const u = place('module', 0, 0, module(0, ['##'], '00S 10S'), 0, 0);
    const v = place('module', 0, 0, module(0, ['##'], '00N 10N'), 0, 1);
    expect(connections([u, v])[0]!.size).toBe(1);
    expect(hasLoop([u, v])).toBe(false);
  });

  const types = [0, 1, 2, 3, 4].map((t) => module(t as 0, ['##'], '00N'));

  it('links birds only through their own type', () => {
    expect(birds([unit(0, 0, 0, 'N'), unit(0, 1, 0, 'N'), unit(0, 2, 0, 'N')], types)).toBe(true);
    expect(birds([unit(0, 0, 0, 'N'), unit(1, 1, 0, 'N'), unit(0, 2, 0, 'N'), unit(0, 3, 0, 'N')], types)).toBe(false);
  });

  it('wants four other modules around one module for a group hug', () => {
    const around = [[1, 0], [0, 1], [2, 1], [1, 2]].map(([x, y]) => unit(0, x!, y!, 'N'));
    expect(groupHug([unit(0, 1, 1, 'N'), ...around])).toBe(true);
    expect(groupHug([unit(0, 1, 1, 'N'), ...around.slice(1), unit(0, 1, 0, 'N', 'tube')])).toBe(false);
  });

  it('wants all five types', () => {
    const all = [0, 1, 2, 3, 4].map((d) => unit(d, d, 0, 'N'));
    expect(oneOfEach(all, types)).toBe(true);
    expect(oneOfEach(all.slice(1), types)).toBe(false);
  });
});

/** A game in the turn phase whose current station is replaced by hand. */
function withStation(modules: readonly ModuleDef[], pieces: Piece[]): Reference {
  const game = play({ ...lastRoundGame, config: { ...lastRoundGame.config, modules: [...modules, ...modules, ...modules] } }, 2);
  game.current().pieces.splice(1, Infinity, ...pieces);
  return game;
}

describe('limits', () => {
  const dominoes = lastRoundGame.config.modules.slice(0, 5);
  const xs = (actions: Action[]) => actions.map((a) => (a >>> 9) & 31);

  it('stops the station at 31 cells and lets coordinates wrap', () => {
    // Long tubes from x = 17 to x = 43; with the hub from 15 the station is 29 wide.
    const row = Array.from({ length: 9 }, (_, i) => place('tube', 1, 0, TUBES[1]!, 17 + 3 * i, 16));
    const game = withStation(dominoes, row);
    const atTheEnd = (shape: number) => game.placements(2, shape).filter((p) => p.piece.cells.some((c) => c[0] > 43));
    // Two more cells are allowed: the crossing (one cell) still fits at the east end, a straight long tube does not.
    expect(atTheEnd(0).map((p) => p.piece.x)).toEqual([44]);
    expect(atTheEnd(1).filter((p) => p.piece.orientation === 0)).toEqual([]);
    expect(game.events).toContain('span limit binding');
    expect(xs(atTheEnd(0).map((p) => p.action))).toEqual([12]);
  });

  it('refuses a 65th piece', () => {
    const many = Array.from({ length: 63 }, (_, i) => place('tube', 0, 0, TUBES[0]!, 17 + (i % 20), 16 + Math.floor(i / 20)));
    expect(withStation(dominoes, many).legalActions().filter((a) => (a & 7) === ActionKind.Tube)).toEqual([]);
    expect(withStation(dominoes, many.slice(1)).placements(2, 0).length).toBeGreaterThan(0);
  });
});

describe('planned games', () => {
  it.each([
    [birdsGame, 'contract 1'],
    [loopGame, 'contract 3'],
    [hugGame, 'contract 4'],
  ])('score the first 5 and the second 2 (%#)', (make, contract) => {
    const script = make();
    const game = play(script);
    // All three contracts are distinct, and the one aimed at comes first in each deal.
    expect(game.players.map((p) => p.contracts[0]).sort()).toEqual([2, 5]);
    expect(game.events).toContain(`${contract} first`);
    expect(game.events).toContain(`${contract} later`);
  });

  it('score quarters by the shorter way once a loop of tubes offers one', () => {
    const script = shortcutGame();
    const most = [0, 1].map(() => 0);
    const game = new Reference(script.config, script.deal);
    for (const action of script.actions) {
      game.apply(action);
      game.scores().forEach((score, seat) => (most[seat] = Math.max(most[seat]!, score.quarters)));
    }
    const last = game.scores().map((score) => score.quarters);
    expect([Math.max(...most), last[most.indexOf(Math.max(...most))]]).toEqual([6, 2]);
  });

  it('reach 64 pieces', () => {
    const script = crowdedGame();
    const game = new Reference(script.config, script.deal);
    for (const action of script.actions) game.apply(action);
    expect(game.players.map((p) => p.pieces.length)).toContain(64);
  });
});
