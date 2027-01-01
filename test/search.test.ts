import { describe, expect, it } from 'vitest';
import { createBot } from '../src/bots/index.ts';
import { contextOf } from '../src/bots/bot.ts';
import { createEstimate } from '../src/bots/estimate.ts';
import { weightsFor } from '../src/bots/weights.ts';
import { MODULES } from '../src/deck/modules.ts';
import { MODULES as STATION_DECK } from '../src/deck/station/index.ts';
import {
  actionKind, ActionKind, actionSlot, createEngine, createRandom, dealFromSeed, defaultConfig, END_TURN, Phase,
  type Engine, type ModuleDef, type ModuleType, type State,
} from '../src/engine/index.ts';
import { DX, DY, exhaustCells } from '../src/engine/geometry/orientations.ts';
import { ACTED, ACTIONS_LEFT, COINS, FREE_TUBES, PLAYER_SIZE, playerAt, SEAT, SHELF, SLOTS, STATION, TAGS } from '../src/engine/layout.ts';
import { pieceCount } from '../src/engine/geometry/station.ts';
import { Part, PARTS, scorePiece, scoreStation } from '../src/engine/scoring.ts';
import { MODULE_SHAPES, TUBE_SHAPES } from '../src/engine/pieces.ts';
import { C, createSearchBot, createSearcher, createTree, reward } from '../src/search/index.ts';
import { createProbe } from '../src/search/probe.ts';
import { airtight, forTree, matrixGame } from '../trials/openspiel-wasm/games.ts';
import { createGuide } from '../trials/openspiel-wasm/guide.ts';

/** Of rock, paper and scissors below, 1,000 and 100,000 simulations, c = 1, seeds 1 to 3; from OpenSpiel 2.0.2. */
const OPENSPIEL_VISITS = [[191, 640, 168], [224, 560, 215], [133, 674, 192]];
const OPENSPIEL_VISITS_LONG = [[18409, 59359, 22231], [13788, 64074, 22137], [13748, 55810, 30441]];

/** The deck with an exhaust on every room that can have one. */
const EXHAUSTS = MODULES.map((m) => {
  for (const exhaust of [0, 1, 2, 3] as const) {
    const behind = new Set(exhaustCells(m.cells, exhaust).map(String));
    const free = m.hatches.every(([x, y, side]) => side !== exhaust && !behind.has(`${x + DX[side]!},${y + DY[side]!}`));
    if (free) return { ...m, exhaust };
  }
  return m;
});

/** Link icons on every room, so that every tube between two rooms counts. */
const LINKS = MODULES.map((m, i) => ({
  ...m, icons: { points: 1 + (i % 3), by: 'link', types: [0, 1, 2].map((t) => (t + i) % 5 as ModuleType) },
} as const));

const engineFor = (players: number, modules: readonly ModuleDef[] = MODULES) =>
  createEngine(defaultConfig(players as 2 | 3 | 4, modules));

/** Every `step`-th position of a greedy game. */
function positions(engine: Engine, seed: number, step: number): State[] {
  const bot = createBot('deny');
  const state = engine.allocState();
  const random = createRandom(seed);
  const found: State[] = [];
  engine.newGame(state, dealFromSeed(engine.config, seed));
  for (let i = 0; engine.phase(state) !== Phase.Over; i++) {
    if (i % step === 0) found.push(state.slice());
    engine.apply(state, bot.choose(engine, state, random));
  }
  return found;
}

describe('the tree', () => {
  // Rock-paper-scissors where rock beating scissors counts double. Best play: 1/4 rock, 1/2 paper, 1/4 scissors.
  const payoff = [[0, -0.5, 1], [0.5, 0, -0.5], [-1, 0.5, 0]];
  const play = (simulations: number, seed: number) => {
    const game = matrixGame(payoff);
    const policy = createTree(forTree(game, game.start(), 3)).search({ simulations, c: 1, seed });
    return [0, 1, 2].map((action) => policy.find((p) => p.action === action)!.visits);
  };

  it('counts visits as OpenSpiel does', () => {
    OPENSPIEL_VISITS.forEach((visits, i) => expect(play(1000, i + 1)).toEqual(visits));
    OPENSPIEL_VISITS_LONG.forEach((visits, i) => expect(play(100_000, i + 1)).toEqual(visits));
  });

  it('comes near the mixed equilibrium of a matrix game', () => {
    // Not nearer: this search does not converge on simultaneous choices, OpenSpiel's neither.
    for (const seed of [1, 2, 3]) {
      const shares = play(100_000, seed).map((visits) => visits / 100_000);
      [0.25, 0.5, 0.25].forEach((best, i) => expect(Math.abs(shares[i]! - best)).toBeLessThan(0.15));
    }
  });
});

describe('the compact game', () => {
  for (const players of [2, 3, 4]) {
    it(`gives the same search as the plain one for ${players} players`, () => {
      const engine = engineFor(players, players === 3 ? MODULES : STATION_DECK);
      const guide = createGuide(engine, {
        simulations: 0, c: C, draw: 0, keep: 2, tubes: 3, tags: 'all', rootTags: 'all', leaf: 'round', rounds: 1, finish: true,
        scale: 15,
      } as never);
      const plain = airtight(engine, reward, guide);
      const searcher = createSearcher(engine);
      for (const state of positions(engine, 50_100_000 + players, 5)) {
        const options = { simulations: 150, seed: 7 };
        const seat = engine.seat(state);
        const root = state.slice();
        if (engine.phase(state) === Phase.Tags) {
          root.fill(0, TAGS, TAGS + 4 * SLOTS);
          root[SEAT] = 0;
        }
        const wanted = createTree(forTree(plain, plain.start(root, seat), engine.maxActions)).search({ ...options, c: C });
        expect(searcher.think(state, { ...options, decide: false, reuse: false })).toEqual(wanted);
      }
    }, 60_000);
  }

  it('scores piece by piece what the engine scores for the station', () => {
    const engine = engineFor(4, STATION_DECK);
    const { rules } = contextOf(engine);
    const out = new Int32Array(PARTS);
    for (const state of positions(engine, 50_180_000, 3)) {
      for (let seat = 0; seat < 4; seat++) {
        const player = playerAt(rules, seat);
        let sum = 0;
        for (let piece = 1; piece < pieceCount(state, player + STATION); piece++) sum += scorePiece(rules, state, player, piece);
        scoreStation(rules, state, seat, out);
        expect(sum).toBe(out[Part.Printed]! + out[Part.Neighbours]! + out[Part.Quarters]! + out[Part.Gardens]!);
      }
    }
  });

  it('values placements exactly as the estimate does once they are made', () => {
    for (const [players, modules] of [[2, MODULES], [4, MODULES], [2, EXHAUSTS], [3, EXHAUSTS], [2, STATION_DECK], [4, STATION_DECK], [2, LINKS], [3, LINKS]] as const) {
      const engine = engineFor(players, modules);
      const { rules } = contextOf(engine);
      const estimate = createEstimate(rules, weightsFor(players));
      const legal = new Int32Array(engine.maxActions);
      const after = engine.allocState();
      let tried = 0;
      for (let seed = 0; seed < 4; seed++) {
        for (const state of positions(engine, 50_110_000 + seed, 4)) {
          if (engine.phase(state) !== Phase.Turn) continue;
          const seat = engine.seat(state);
          const player = playerAt(rules, seat);
          const probe = createProbe(rules, estimate, player, player + PLAYER_SIZE);
          for (let i = 0, n = engine.legalActions(state, legal); i < n; i++) {
            const action = legal[i]!;
            const kind = actionKind(action);
            // A tube paid for changes the coins only, so any purchase can be prepared by hand for tubes alone.
            if (kind !== ActionKind.Tube || state[player + FREE_TUBES] !== 0) continue;
            const paid = state.slice(0, player + PLAYER_SIZE);
            paid[player + COINS]! -= engine.config.tubeCost;
            engine.copy(after, state);
            engine.apply(after, action);
            probe.aim(paid, seat);
            const demand = estimate.parts.valueWith(after, player, seat, 1) - estimate.parts.valueWith(after, player, seat, 0);
            expect(demand).toBeCloseTo(1);
            expect(probe.worth(TUBE_SHAPES + actionSlot(action), action, 0)).toBe(estimate.parts.valueWith(after, player, seat, 0));
            tried++;
          }
          for (let module = 0; module < modules.length; module += 7) {
            const free = state.slice();
            free[SHELF] = module;
            const paid = free.slice(0, player + PLAYER_SIZE);
            free[TAGS + seat * SLOTS] = 0;
            for (let other = 0; other < players; other++) free[TAGS + other * SLOTS] = 0;
            free[SHELF + SLOTS] = 0;
            paid[SHELF] = -1;
            paid[ACTIONS_LEFT]!--;
            paid[ACTED] = 1;
            for (let i = 0, n = engine.legalActions(free, legal); i < n; i++) {
              const action = legal[i]!;
              if (actionKind(action) !== ActionKind.Buy || actionSlot(action) !== 0) continue;
              engine.copy(after, free);
              engine.apply(after, action);
              probe.aim(paid, seat);
              expect(probe.worth(MODULE_SHAPES + module, action, 0)).toBe(estimate.parts.valueWith(after, player, seat, 0));
              tried++;
            }
          }
        }
      }
      expect(tried).toBeGreaterThan(1000);
    }
  }, 240_000);
});

describe('the search bot', () => {
  const engine = engineFor(2);

  /** A turn from its first action to its end, with what is hidden drawn again before every decision if `other`. */
  function playTurn(start: State, other: boolean): number[] {
    const searcher = createSearcher(engine);
    const state = start.slice();
    const actions: number[] = [];
    for (let seed = 1; actions.at(-1) !== END_TURN; seed++) {
      if (other) engine.reshuffleUnseen(state, createRandom(99 + seed));
      const action = searcher.think(state, { simulations: 200, seed })[0]!.action;
      actions.push(action);
      engine.apply(state, action);
    }
    return actions;
  }

  it('does not see the deck, also when it keeps its tree, and repeats itself', () => {
    let kept = 0;
    for (const state of positions(engine, 50_120_000, 3)) {
      if (engine.phase(state) !== Phase.Turn) continue;
      const actions = playTurn(state, false);
      expect(playTurn(state, true)).toEqual(actions);
      if (actions.length > 1) kept++;
    }
    expect(kept).toBeGreaterThan(5);
  }, 60_000);

  it('does not see tags already chosen', () => {
    const state = engine.allocState();
    engine.newGame(state, dealFromSeed(engine.config, 50_130_000));
    const answers = [7, 8].map((seed) => {
      const tagged = state.slice();
      engine.apply(tagged, engine.sampleAction(tagged, createRandom(seed)));
      return createSearcher(engine).think(tagged, { simulations: 300, seed: 1 });
    });
    expect(answers[0]).toEqual(answers[1]);
  });

  it('stops early only when the move is certain', () => {
    const searcher = createSearcher(engine);
    for (const state of positions(engine, 50_140_000, 2)) {
      const think = (decide: boolean) => searcher.think(state, { simulations: 300, seed: 3, decide, reuse: false })[0]!.action;
      expect(think(true)).toBe(think(false));
    }
  }, 60_000);

  it('keeps the tree only for the position it expects', () => {
    const state = positions(engine, 50_150_000, 1).find((s) => engine.phase(s) === Phase.Turn)!;
    const searcher = createSearcher(engine);
    searcher.think(state, { simulations: 200, seed: 1 });
    const fresh = createSearcher(engine).think(state, { simulations: 200, seed: 2 });
    expect(searcher.think(state, { simulations: 200, seed: 2 })).toEqual(fresh);
  });

  it('keeps to a time limit', () => {
    const state = engine.allocState();
    engine.newGame(state, dealFromSeed(engine.config, 50_160_000));
    const start = performance.now();
    createSearcher(engine).think(state, { simulations: 1e9, seed: 1, ms: 50 });
    expect(performance.now() - start).toBeLessThan(1000);
  });

  it('plays legal games for 3 players', () => {
    const three = engineFor(3);
    const bot = createSearchBot({ turns: { simulations: 40 }, tags: { simulations: 150 } });
    const state = three.allocState();
    three.newGame(state, dealFromSeed(three.config, 50_170_000));
    const random = createRandom(1);
    for (let i = 0; i < 1000 && three.phase(state) !== Phase.Over; i++) {
      const action = bot.choose(three, state, random);
      expect(three.isLegal(state, action)).toBe(true);
      three.apply(state, action);
    }
    expect(three.phase(state)).toBe(Phase.Over);
  }, 60_000);
});
