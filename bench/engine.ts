/**
 * Speed of the engine with the real deck: whole random games per second and the cost of single operations.
 * Run with `pnpm bench`. Medians over repeats, after a warm-up.
 */
import { cpus } from 'node:os';
import { MODULES } from '../src/deck/station/index.ts';
import {
  createEngine, createRandom, dealFromSeed, defaultConfig, Phase, type Engine, type State,
} from '../src/engine/index.ts';

const REPEATS = 7;
const PASS_MS = 100;

let sink = 0; // every result goes in here and is printed, so no work can be optimised away

/** Median of the nanoseconds per operation; `pass` does `operations` of them. */
function measure(operations: number, pass: () => void): number {
  const time = () => {
    let done = 0;
    const start = performance.now();
    do {
      pass();
      done += operations;
    } while (performance.now() - start < PASS_MS);
    return ((performance.now() - start) * 1e6) / done;
  };
  time();
  time();
  const times = Array.from({ length: REPEATS }, time).sort((a, b) => a - b);
  return times[REPEATS >> 1]!;
}

function playGames(engine: Engine, games: number): { seconds: number; actions: number } {
  const deals = Array.from({ length: games }, (_, i) => dealFromSeed(engine.config, i));
  const state = engine.allocState();
  const totals = new Int32Array(engine.config.players);
  const random = createRandom(1);
  let actions = 0;
  const start = performance.now();
  for (const deal of deals) {
    engine.newGame(state, deal);
    for (; engine.phase(state) !== Phase.Over; actions++) engine.apply(state, engine.sampleAction(state, random));
    engine.totals(state, totals);
    sink += totals[0]!;
  }
  return { seconds: (performance.now() - start) / 1000, actions };
}

/** Turn-phase positions from all through random games. */
function corpus(engine: Engine, size: number): State[] {
  const states: State[] = [];
  const state = engine.allocState();
  const random = createRandom(2);
  for (let game = 0; states.length < size; game++) {
    engine.newGame(state, dealFromSeed(engine.config, game));
    while (engine.phase(state) !== Phase.Over && states.length < size) {
      if (engine.phase(state) === Phase.Turn && random(7) === 0) states.push(state.slice());
      engine.apply(state, engine.sampleAction(state, random));
    }
  }
  return states;
}

console.log(`Node ${process.version}, ${cpus().length} x ${cpus()[0]!.model}`);
for (const players of [2, 4] as const) {
  const engine = createEngine(defaultConfig(players, MODULES));
  playGames(engine, 500);
  const runs = Array.from({ length: REPEATS }, () => playGames(engine, 500)).sort((a, b) => a.seconds - b.seconds);
  const median = runs[REPEATS >> 1]!;

  const states = corpus(engine, 1000);
  const random = createRandom(3);
  const out = new Int32Array(engine.maxActions);
  const target = engine.allocState();
  const totals = new Int32Array(players);
  const actions = states.map((s) => engine.sampleAction(s, random));
  let legal = 0;
  for (const s of states) legal += engine.legalActions(s, out);

  const n = states.length;
  const costs = {
    legalActions: measure(n, () => {
      for (const s of states) sink += engine.legalActions(s, out);
    }),
    sampleAction: measure(n, () => {
      for (const s of states) sink += engine.sampleAction(s, random);
    }),
    copy: measure(n, () => {
      for (const s of states) engine.copy(target, s);
      sink += target[0]!;
    }),
    'copy + apply': measure(n, () => {
      for (let i = 0; i < n; i++) {
        engine.copy(target, states[i]!);
        engine.apply(target, actions[i]!);
        sink += target[4]!;
      }
    }),
    totals: measure(n, () => {
      for (const s of states) {
        engine.totals(s, totals);
        sink += totals[0]!;
      }
    }),
  };

  console.log(`\n${players} players, state ${engine.allocState().byteLength} bytes`);
  console.log(`  random games/s   ${Math.round(500 / median.seconds)} (${Math.round(median.actions / 500)} actions per game)`);
  console.log(`  legal actions    ${Math.round(legal / n)} on average per turn position`);
  for (const [name, ns] of Object.entries(costs)) console.log(`  ${name.padEnd(16)} ${ns.toFixed(0)} ns`);
  console.log(`  apply            ${(costs['copy + apply'] - costs.copy).toFixed(0)} ns (difference)`);
}
console.log(`\nchecksum ${sink}`);
