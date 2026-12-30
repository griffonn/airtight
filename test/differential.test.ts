/**
 * Plays random games in lockstep on the engine and the naive reference model and requires them to agree after every
 * action. AIRTIGHT_GAMES sets the number of games, AIRTIGHT_SEED the first seed.
 */
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { defaultConfig } from '../src/engine/config.ts';
import { ActionKind } from '../src/engine/types.ts';
import type {
  Action, Config, CreateEngine, Engine, GameView, ModuleDef, ModuleType, State,
} from '../src/engine/types.ts';
import { chooseAction, randomDeal, randomSetup, type Random, rng, type Setup } from './reference/arbitrary.ts';
import { Coverage } from './reference/coverage.ts';
import { RefGame } from './reference/index.ts';

const enginePath = new URL('../src/engine/index.ts', import.meta.url);
const present = existsSync(enginePath);
const createEngine: CreateEngine | null = present
  ? ((await import(enginePath.href)) as { createEngine: CreateEngine }).createEngine
  : null;
if (!present) console.log('differential test skipped: src/engine/index.ts does not exist yet');

const GAMES = Number(process.env['AIRTIGHT_GAMES'] ?? 120);
const FIRST_SEED = Number(process.env['AIRTIGHT_SEED'] ?? 1);

/** A near-miss of a legal action, or plain noise. */
function corrupt(random: Random, legal: readonly Action[]): Action {
  const base = legal.length > 0 ? legal[random(legal.length)]! : 0;
  switch (random(7)) {
    case 0:
      return (base ^ (1 << random(32))) >>> 0;
    case 1:
      return ((base & ~7) | random(8)) >>> 0;
    case 2:
      return ((base & ~(7 << 3)) | (random(8) << 3)) >>> 0;
    case 3:
      return ((base & ~(7 << 6)) | (random(8) << 6)) >>> 0;
    case 4:
      return ((base & ~(31 << 9)) | (((((base >>> 9) & 31) + random(5) + 30) & 31) << 9)) >>> 0;
    case 5:
      return ((base & ~(31 << 14)) | (((((base >>> 14) & 31) + random(5) + 30) & 31) << 14)) >>> 0;
    default:
      return (random(1 << 16) * 65536 + random(1 << 16)) >>> 0;
  }
}

const redact = (view: GameView, seat: number): GameView =>
  view.phase === 0 ? { ...view, tags: view.tags.map((t, i) => (i === seat ? t : null)) } : view;

type Choose = (random: Random, game: RefGame, legal: Action[]) => Action;

function playGame(
  engine: Engine, state: State, seed: number, setup: Setup, coverage: Coverage, choose?: Choose,
): number {
  const { config, deal, styles } = setup;
  const random = rng(seed * 7919);
  const probe = rng(seed * 104729);
  const history: Action[] = [];
  const reference = new RefGame(config, deal);
  const out = new Int32Array(engine.maxActions);
  const totals = new Int32Array(config.players);
  const copy = engine.allocState();
  try {
    engine.newGame(state, deal);
    for (;;) {
      const view = reference.view();
      expect(engine.view(state), 'view').toEqual(view);
      expect(engine.phase(state), 'phase').toBe(view.phase);
      expect(engine.seat(state), 'seat').toBe(view.seat);

      const legal = reference.legalActions();
      const n = engine.legalActions(state, out);
      expect(n).toBeLessThanOrEqual(engine.maxActions);
      expect(Array.from(out.subarray(0, n), (a) => a >>> 0), 'legal actions').toEqual(legal);

      const scores = reference.scores();
      expect(engine.scores(state), 'scores').toEqual(scores);
      engine.totals(state, totals);
      expect([...totals], 'totals').toEqual(scores.map((s) => s.total));
      for (let seat = 0; seat < config.players; seat++) {
        expect(engine.observe(state, seat), `observe seat ${seat}`).toEqual(redact(view, seat));
      }
      if (view.phase === 2) break;

      const legalSet = new Set(legal);
      for (let i = 0; i < 30; i++) {
        const action = legal[probe(legal.length)]!;
        expect(engine.isLegal(state, action), `isLegal(${action})`).toBe(true);
        const bad = corrupt(probe, legal);
        expect(engine.isLegal(state, bad), `isLegal(${bad}) [corrupted]`).toBe(legalSet.has(bad));
      }
      for (let i = 0; i < 3; i++) {
        const sampled = engine.sampleAction(state, probe) >>> 0;
        expect(legalSet.has(sampled), `sampleAction returned illegal ${sampled}`).toBe(true);
      }
      expect(engine.view(state), 'queries must not change the state').toEqual(view);

      const action = choose ? choose(random, reference, legal) : chooseAction(random, reference, legal, styles);
      history.push(action);

      engine.copy(copy, state);
      engine.reshuffleUnseen(copy, probe);
      expect(engine.view(copy), 'reshuffleUnseen is invisible').toEqual(view);
      engine.copy(copy, state);
      engine.apply(copy, action);
      expect(engine.view(state), 'applying to a copy changed the original').toEqual(view);

      engine.apply(state, action);
      expect(engine.view(copy), 'copy diverged from original').toEqual(engine.view(state));
      reference.apply(action);
    }
  } catch (error) {
    console.error(
      `differential failure: seed ${seed}\nconfig ${JSON.stringify(config)}\ndeal ${JSON.stringify(deal)}\n` +
        `actions ${JSON.stringify(history)}`,
    );
    throw error;
  }
  coverage.add(reference.events);
  return history.length;
}

describe.skipIf(!present)('engine against the reference model', () => {
  it(`agrees over ${GAMES} random games`, { timeout: 3_600_000 }, () => {
    const coverage = new Coverage();
    let actions = 0;
    for (let seed = FIRST_SEED; seed < FIRST_SEED + GAMES; seed++) {
      const setup = randomSetup(seed);
      const engine = createEngine!(setup.config);
      actions += playGame(engine, engine.allocState(), seed, setup, coverage);
    }
    console.log(coverage.report(`${GAMES} lockstep games, ${actions} actions`));
  });

  // Random games never get near 64 pieces, so build a station that does: a tube and a purchase every turn.
  it('agrees at the 64 piece limit', { timeout: 600_000 }, () => {
    const modules: ModuleDef[] = Array.from({ length: 100 }, (_, i) => ({
      name: `p${i}`, type: (i % 5) as ModuleType, points: 1, names: null,
      cells: [[0, 0], [1, 0]], hatches: [[0, 0, 3], [1, 0, 1], [0, 0, 0], [1, 0, 2]],
    }));
    const config: Config = { ...defaultConfig(2, 'ONE_PRICE', modules), deckPerPlayer: 40, tubeCost: 0, startCoins: 1000 };
    const setup: Setup = { config, deal: randomDeal(rng(1), config), styles: [] };
    const engine = createEngine!(config);
    const coverage = new Coverage();
    playGame(engine, engine.allocState(), 1, setup, coverage, (random, game, legal) => {
      if (game.view().phase === 0) return legal[random(legal.length)]!;
      for (const kind of [ActionKind.Tube, ActionKind.Buy, ActionKind.Scavenge]) {
        const of = legal.filter((a) => (a & 7) === kind);
        if (of.length === 0) continue;
        // Of a few candidates take the one that hugs the station most, to leave open hatches and stay narrow.
        const few = Array.from({ length: 6 }, () => of[random(of.length)]!);
        if (kind === ActionKind.Scavenge) return few[0]!;
        const value = (a: Action): number => {
          const d = game.describe(a);
          return d.contacts - 3 * (d.widthGain + d.heightGain);
        };
        return few.reduce((best, a) => (value(a) > value(best) ? a : best));
      }
      return ActionKind.EndTurn;
    });
    expect(coverage.total['piece limit rejects a placement']).toBeGreaterThan(0);
  });

  it('reuses a state buffer across games', () => {
    const setup = randomSetup(3);
    const engine = createEngine!(setup.config);
    const state = engine.allocState();
    const coverage = new Coverage();
    for (let seed = 1; seed <= 3; seed++) playGame(engine, state, seed, setup, coverage);
  });
});
