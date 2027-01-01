/**
 * Plays the same games on the engine and on the reference model and compares everything after every action.
 *
 *   DIFF_GAMES=5000 pnpm vitest run test/differential.test.ts   more random games (default below)
 *   DIFF_SEED=1234 DIFF_GAMES=1 ...                             replay one random game by its seed
 *   DIFF_CAP=2000 ...                                           actions after which a random game is cut off
 *   DIFF_REF_ONLY=1 ...                                         no engine: coverage counts of the reference alone
 */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { MODULES } from '../src/deck/station/index.ts';
import {
  ActionKind, Phase,
  type Action, type Config, type CreateEngine, type Deal, type DealFromSeed, type Engine, type GameView, type State,
} from '../src/engine/types.ts';
import { pick, randomScenario, seeded, type Random } from './reference/arbitrary.ts';
import { Reference } from './reference/index.ts';
import { SCRIPTS, birdsGame, crowdedGame, hugGame, loopGame, shortcutGame } from './reference/scenarios.ts';

const INDEX = fileURLToPath(new URL('../src/engine/index.ts', import.meta.url));
const REF_ONLY = process.env['DIFF_REF_ONLY'] === '1';
const ENGINE_EXISTS = existsSync(INDEX);
const GAMES = Number(process.env['DIFF_GAMES'] ?? 300);
const FIRST_SEED = Number(process.env['DIFF_SEED'] ?? 1);
/** A game need not end: a random one is cut off here, after comparing that position like any other, and counted. */
const CAP = Number(process.env['DIFF_CAP'] ?? 600);
/** The same for playing out a reshuffled copy. */
const PLAYOUT_CAP = 300;
/** Below this many games the random ones are not expected to reach every rare state. */
const ENOUGH_FOR_COVERAGE = 300;

/** States that must be reached for the comparison to mean something. */
const RARE: readonly string[] = [
  ...[0, 1, 2, 3, 4].flatMap((c) => [`contract ${c} first`, `contract ${c} later`]),
  'second reactor in a turn',
  'extra action declined',
  'extra action used to scavenge',
  'reactor sealed by a tube',
  'reactor sealed before the mandatory action',
  'purchase with net gain',
  'purchase affordable only thanks to the bounty',
  'tag tie between rivals',
  'free tube used',
  'tube bought with an action',
  'round without a purchase',
  'five rounds without a purchase in a row',
  'purchase after five rounds without one',
  'purchase at age 10 or more',
  'last round without a purchase',
  'deck-out ending',
  'turn order tie',
  'turn order tie of three or more',
  'turn order by modules',
  'turn order not clockwise',
  'cut off at the action cap',
  'partial last shelf',
  'span limit binding',
  'exhaust in the way',
  'station wraps the torus',
  '64 pieces reached',
];

let createEngine: CreateEngine;
let dealFromSeed: DealFromSeed;

beforeAll(async () => {
  if (!ENGINE_EXISTS) return;
  // A computed path, so that type checking does not depend on the engine being there.
  ({ createEngine, dealFromSeed } = await import(/* @vite-ignore */ INDEX));
});

const gamesWith = new Map<string, number>();
const tallied = { games: 0, capped: 0, actions: 0, reshuffles: 0, reshufflesThatMoved: 0, playoutsCut: 0 };

function record(game: Reference): void {
  for (const event of new Set(game.events)) gamesWith.set(event, (gamesWith.get(event) ?? 0) + 1);
}

function legalOf(engine: Engine, state: State): Action[] {
  const out = new Int32Array(engine.maxActions);
  const n = engine.legalActions(state, out);
  return Array.from(out.subarray(0, n), (a) => a >>> 0);
}

function viewFor(view: GameView, seat: number): GameView {
  if (view.phase !== Phase.Tags) return view;
  return { ...view, tags: view.tags.map((t, s) => (s === seat ? t : null)) };
}

/** Everything that must agree in one position. Returns the legal actions. */
function compare(engine: Engine, state: State, game: Reference): Action[] {
  const view = game.view();
  expect(engine.view(state)).toEqual(view);
  expect(engine.phase(state)).toBe(view.phase);
  expect(engine.seat(state)).toBe(view.seat);
  const legal = game.legalActions();
  expect(legalOf(engine, state)).toEqual(legal);
  const scores = game.scores();
  expect(engine.scores(state)).toEqual(scores);
  const totals = new Int32Array(game.config.players);
  engine.totals(state, totals);
  expect([...totals]).toEqual(scores.map((s) => s.total));
  return legal;
}

/** The cheap part of compare, for positions already checked once. */
function compareBriefly(engine: Engine, state: State, game: Reference): void {
  expect(engine.view(state)).toEqual(game.view());
  expect(legalOf(engine, state)).toEqual(game.legalActions());
}

/** observe, isLegal and sampleAction, none of which may change the state. */
function probe(engine: Engine, state: State, game: Reference, legal: Action[], random: Random): void {
  const view = game.view();
  for (let seat = 0; seat < game.config.players; seat++) expect(engine.observe(state, seat)).toEqual(viewFor(view, seat));

  const set = new Set(legal);
  const tries: number[] = [0, 3, 4, 1, 2, 119 << 3, 120 << 3, 3 | (1 << 3), 4 | (1 << 9)];
  for (let i = 0; i < 12 && legal.length > 0; i++) {
    const action = legal[random(legal.length)]!;
    tries.push(action, (action ^ (1 << random(19))) >>> 0, (action | (1 << (19 + random(12)))) >>> 0);
    // Another slot or shape, orientation or kind.
    tries.push(((action & ~(7 << 3)) | (random(8) << 3)) >>> 0, ((action & ~(7 << 6)) | (random(8) << 6)) >>> 0);
    tries.push(((action & ~7) | random(8)) >>> 0);
  }
  for (const action of tries) expect(engine.isLegal(state, action), `isLegal ${action}`).toBe(set.has(action));

  if (legal.length > 0) {
    for (let i = 0; i < 8; i++) {
      const action = engine.sampleAction(state, random) >>> 0;
      expect(set.has(action), `sampled ${action} is not legal`).toBe(true);
    }
  }
  expect(engine.view(state)).toEqual(view);
}

/**
 * Reshuffles a copy, checks that nothing public moved, then plays the copy out buying as much as possible. The modules
 * that turn up must obey the block rule, and the game must match a reference game dealt in that order.
 */
function checkReshuffle(engine: Engine, state: State, game: Reference, history: readonly Action[], random: Random): void {
  const { config, deal } = game;
  const before = game.view();
  const clone = engine.allocState();
  engine.copy(clone, state);
  engine.reshuffleUnseen(clone, random);
  expect(engine.view(clone)).toEqual(before);
  expect(engine.view(state)).toEqual(before);
  expect(legalOf(engine, clone)).toEqual(game.legalActions());

  const seen: number[] = deal.order.slice(0, game.deckNext);
  const actions = [...history];
  let previous = before;
  for (let step = 0; previous.phase !== Phase.Over && step < PLAYOUT_CAP; step++) {
    const legal = legalOf(engine, clone);
    const buys = legal.filter((a) => (a & 7) === ActionKind.Buy);
    const others = legal.filter((a) => (a & 7) !== ActionKind.Tube);
    const action = buys.length > 0 ? buys[random(buys.length)]! : others[random(others.length)]!;
    engine.apply(clone, action);
    actions.push(action);
    const view = engine.view(clone);
    if (view.round !== previous.round) {
      view.shelf.forEach((item, slot) => {
        if (item && !previous.shelf[slot]) seen.push(item.module);
      });
    }
    previous = view;
  }
  expect(previous.deckLeft).toBe(deal.order.length - seen.length);
  expect(new Set(seen).size, 'a module turned up twice').toBe(seen.length);
  for (let i = 0; i < seen.length; i += 5) {
    const types = seen.slice(i, i + 5).map((m) => config.modules[m]!.type);
    expect(new Set(types).size, `types of the block at ${i}`).toBe(types.length);
  }

  const order = [...seen, ...deal.order.slice(seen.length)];
  const replay = new Reference(config, { ...deal, order });
  for (const action of actions) replay.apply(action);
  expect(previous).toEqual(replay.view());

  tallied.reshuffles++;
  if (previous.phase !== Phase.Over) tallied.playoutsCut++;
  if (seen.some((m, i) => m !== deal.order[i])) tallied.reshufflesThatMoved++;
}

function describeFailure(label: string, config: Config, deal: Deal, actions: readonly Action[]): string {
  const modules = config.modules === MODULES ? 'MODULES' : config.modules;
  return [
    `Disagreement in ${label} after ${actions.length} actions.`,
    `config = ${JSON.stringify({ ...config, modules })}`,
    `deal = ${JSON.stringify(deal)}`,
    `actions = ${JSON.stringify(actions)}`,
  ].join('\n');
}

/** One game, in lockstep if there is an engine. `choose` returns null to stop. */
function play(
  label: string, config: Config, deal: Deal, choose: (game: Reference, legal: Action[], step: number) => Action | null,
  random: Random, cap?: number,
): void {
  const engine = REF_ONLY ? null : createEngine(config);
  const state = engine?.allocState();
  const game = new Reference(config, deal);
  const history: Action[] = [];
  let snapshot: { state: State; view: GameView; at: number } | null = null;
  try {
    engine?.newGame(state!, deal);
    for (let step = 0; ; step++) {
      if (cap === undefined) expect(step, 'the scripted game does not end').toBeLessThan(5000);
      const legal = engine ? compare(engine, state!, game) : game.legalActions();
      if (engine) {
        if (random(6) === 0) probe(engine, state!, game, legal, random);
        if (random(60) === 0) checkReshuffle(engine, state!, game, history, random);
        if (!snapshot && random(30) === 0) {
          snapshot = { state: engine.allocState(), view: game.view(), at: step };
          engine.copy(snapshot.state, state!);
        }
      }
      if (game.phase === Phase.Over) break;
      if (step === cap) {
        tallied.capped++;
        game.events.push('cut off at the action cap');
        break;
      }
      const action = choose(game, legal, step);
      if (action === null) break;
      engine?.apply(state!, action);
      game.apply(action);
      history.push(action);
      tallied.actions++;
    }
    if (engine && snapshot) {
      // The copy stayed as it was, and leads to the same game again.
      expect(engine.view(snapshot.state)).toEqual(snapshot.view);
      for (const action of history.slice(snapshot.at)) engine.apply(snapshot.state, action);
      expect(engine.view(snapshot.state)).toEqual(engine.view(state!));
    }
    if (engine) {
      // A used state can be dealt again: nothing of the old game is left in it.
      engine.newGame(state!, deal);
      const fresh = new Reference(config, deal);
      for (const action of history) {
        compareBriefly(engine, state!, fresh);
        engine.apply(state!, action);
        fresh.apply(action);
        if (random(8) !== 0) break;
      }
      compareBriefly(engine, state!, fresh);
    }
  } catch (error) {
    console.error(describeFailure(label, config, deal, history));
    throw error;
  }
  tallied.games++;
  record(game);
}

describe.skipIf(!ENGINE_EXISTS && !REF_ONLY)(
  `engine against reference${ENGINE_EXISTS || REF_ONLY ? '' : ' (SKIPPED: src/engine/index.ts does not exist yet)'}`,
  () => {
    it('agrees on the scripted games', { timeout: 0 }, () => {
      for (const script of [...SCRIPTS, birdsGame(), loopGame(), hugGame(), shortcutGame(), crowdedGame()]) {
        play(script.name, script.config, script.deal, (_, __, step) => script.actions[step] ?? null, seeded(7));
      }
    });

    it(`agrees on ${GAMES} random games`, { timeout: 0 }, () => {
      for (let seed = FIRST_SEED; seed < FIRST_SEED + GAMES; seed++) {
        const { config, deal, style } = randomScenario(seed);
        const random = seeded(seed ^ 0x5eed);
        play(`random game, seed ${seed}`, config, deal, (game, legal) => pick(game, legal, style, random), random, CAP);
      }
      console.log(`${GAMES} random games from seed ${FIRST_SEED}: ${tallied.capped} cut off at ${CAP} actions; ${tallied.playoutsCut} of ${tallied.reshuffles} reshuffle playouts cut off at ${PLAYOUT_CAP}.`);
    });

    it.skipIf(GAMES < ENOUGH_FOR_COVERAGE)('reaches the rare states', () => {
      const counts = [...new Set([...RARE, ...gamesWith.keys()])].sort().map((e) => `${String(gamesWith.get(e) ?? 0).padStart(6)}  ${e}`);
      console.log(`${tallied.games} games (${tallied.capped} cut off), ${tallied.actions} actions, ${tallied.reshuffles} reshuffles checked (${tallied.reshufflesThatMoved} moved a seen card). Games reaching each state:\n${counts.join('\n')}`);
      expect(RARE.filter((e) => !gamesWith.has(e))).toEqual([]);
    });

    it.skipIf(REF_ONLY)('deals by the setup rules', () => {
      const orders = new Set<string>();
      const starts = new Set<string>();
      for (let seed = 0; seed < 600; seed++) {
        const scenario = randomScenario(1 + (seed % 60));
        const { config } = scenario;
        const deal = dealFromSeed(config, seed);
        const context = `dealFromSeed seed ${seed}, config of random game ${1 + (seed % 60)}`;
        expect(dealFromSeed(config, seed), context).toEqual(deal);
        expect(deal.order.length, context).toBe(5 + config.deckPerPlayer * config.players);
        expect(new Set(deal.order).size, context).toBe(deal.order.length);
        for (let i = 0; i < deal.order.length; i += 5) {
          const types = deal.order.slice(i, i + 5).map((m) => config.modules[m]?.type);
          expect(types, context).not.toContain(undefined);
          expect(new Set(types).size, context).toBe(types.length);
        }
        for (const [list, length] of [[deal.contracts, 3], [deal.demand, 2]] as const) {
          expect(new Set(list).size, context).toBe(length);
          expect(list.length, context).toBe(length);
          for (const v of list) expect([0, 1, 2, 3, 4], context).toContain(v);
        }
        expect(Number.isInteger(deal.startSeat) && deal.startSeat >= 0 && deal.startSeat < config.players, context).toBe(true);
        orders.add(deal.order.join());
        starts.add(`${config.players}:${deal.startSeat}`);
      }
      expect(orders.size).toBeGreaterThan(590);
      expect(starts.size).toBe(2 + 3 + 4);
    });
  },
);
