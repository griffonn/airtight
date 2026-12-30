/**
 * Speed of whole random games and of each operation, for 2 and 4 players under every pricing rule.
 * Run with `pnpm bench`. Medians over repeats; results are folded into a checksum so nothing is optimised away.
 */
import { cpus } from 'node:os';
import { createEngine, createRng, dealFromSeed, defaultConfig, Phase, type Engine, type Pricing, type State }
  from '../src/engine/index.ts';
import { randomModules } from './random-modules.ts';

const REPEATS = 7;
const WARMUP = 2;
const GAMES = 2000;
/** Positions per corpus and passes over it for one timing of an operation. */
const POSITIONS = 512;
const PASSES = 20;

const modules = randomModules(2026);
let checksum = 0;

function median(run: () => number): number {
  for (let i = 0; i < WARMUP; i++) run();
  const times = Array.from({ length: REPEATS }, run).sort((a, b) => a - b);
  return times[REPEATS >> 1]!;
}

function playGames(engine: Engine, games: number): number {
  const state = engine.allocState();
  const out = new Int32Array(engine.config.players);
  const rng = createRng(1);
  let actions = 0;
  for (let game = 0; game < games; game++) {
    engine.newGame(state, dealFromSeed(engine.config, game));
    while (engine.phase(state) !== Phase.Over) {
      engine.apply(state, engine.sampleAction(state, rng.below));
      actions++;
    }
    engine.totals(state, out);
    for (const total of out) checksum = (Math.imul(checksum, 31) + total) | 0;
  }
  return actions;
}

/** Turn-phase positions picked evenly from random games, with one legal action for each. */
function corpus(engine: Engine): { states: State[]; actions: Int32Array } {
  const rng = createRng(2);
  const state = engine.allocState();
  const states: State[] = [];
  const actions = new Int32Array(POSITIONS);
  for (let game = 0; states.length < POSITIONS; game++) {
    engine.newGame(state, dealFromSeed(engine.config, game));
    while (engine.phase(state) !== Phase.Over && states.length < POSITIONS) {
      const action = engine.sampleAction(state, rng.below);
      if (engine.phase(state) === Phase.Turn && rng.below(8) === 0) {
        actions[states.length] = action;
        states.push(state.slice());
      }
      engine.apply(state, action);
    }
  }
  return { states, actions };
}

/** Nanoseconds per call of `op` over the corpus. */
function perCall(states: State[], op: (s: State, i: number) => number): number {
  return median(() => {
    const start = process.hrtime.bigint();
    for (let pass = 0; pass < PASSES; pass++) {
      for (let i = 0; i < states.length; i++) checksum = (checksum + op(states[i]!, i)) | 0;
    }
    return Number(process.hrtime.bigint() - start) / (PASSES * states.length);
  });
}

function bench(players: 2 | 4, pricing: Pricing): void {
  const engine = createEngine(defaultConfig(players, pricing, modules));
  let actions = 0;
  const seconds = median(() => {
    const start = performance.now();
    actions = playGames(engine, GAMES);
    return (performance.now() - start) / 1000;
  });

  const { states, actions: chosen } = corpus(engine);
  const scratch = engine.allocState();
  const out = new Int32Array(engine.maxActions);
  const totals = new Int32Array(players);
  const rng = createRng(3);
  let legal = 0;
  for (const s of states) legal += engine.legalActions(s, out);

  const copy = perCall(states, (s) => {
    engine.copy(scratch, s);
    return scratch[0]!;
  });
  const copyApply = perCall(states, (s, i) => {
    engine.copy(scratch, s);
    engine.apply(scratch, chosen[i]!);
    return scratch[4]!;
  });
  const times = {
    legalActions: perCall(states, (s) => engine.legalActions(s, out)),
    sampleAction: perCall(states, (s) => engine.sampleAction(s, rng.below)),
    apply: copyApply - copy,
    copy,
    totals: perCall(states, (s) => {
      engine.totals(s, totals);
      return totals[0]!;
    }),
  };

  console.log(`\n${players} players, ${pricing}: state ${engine.allocState().byteLength} bytes`);
  console.log(`  random games/s   ${Math.round(GAMES / seconds)}  (${(actions / GAMES).toFixed(1)} actions a game, `
    + `${Math.round(actions / seconds / 1000)}k actions/s)`);
  console.log(`  legal actions per turn position  ${(legal / states.length).toFixed(0)}`);
  for (const [name, ns] of Object.entries(times)) console.log(`  ${name.padEnd(14)} ${ns.toFixed(0).padStart(7)} ns`);
}

console.log(`Node ${process.version}, ${cpus().length} x ${cpus()[0]!.model}`);
for (const players of [2, 4] as const) for (const pricing of ['ONE_PRICE', 'STAKE', 'IOU'] as const) bench(players, pricing);
console.log(`\nchecksum ${checksum}`);
