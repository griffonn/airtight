/**
 * Wall clock per tag order when the simulations are split over worker threads and their visits added up.
 * search-parallel.ts <workers> <players> [positions]
 */
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { createBot } from '../src/bots/index.ts';
import { MODULES } from '../src/deck/modules.ts';
import { createEngine, createRandom, dealFromSeed, defaultConfig, Phase, type State } from '../src/engine/index.ts';
import { createSearcher, mergePolicies, SETTINGS, type Policy } from '../src/search/index.ts';

interface Question { state: State; simulations: number; seed: number }

if (isMainThread) {
  const [, , workersArg, playersArg, positions = '40'] = process.argv;
  const players = Number(playersArg) as 2 | 3 | 4;
  const workers = Array.from({ length: +workersArg! }, () => new Worker(new URL(import.meta.url), { workerData: players }));
  const ask = (worker: Worker, question: Question) => new Promise<Policy>((resolve) => {
    worker.once('message', resolve);
    worker.postMessage(question);
  });
  const engine = createEngine(defaultConfig(players, MODULES));
  const bot = createBot('balanced');
  const state = engine.allocState();
  const times: number[] = [];
  const simulations = Math.ceil(SETTINGS.tags.simulations / workers.length);
  for (let deal = 50_300_000; times.length < +positions; deal++) {
    engine.newGame(state, dealFromSeed(engine.config, deal));
    const random = createRandom(deal);
    while (engine.phase(state) !== Phase.Over && times.length < +positions) {
      if (engine.phase(state) === Phase.Tags && engine.seat(state) === 0) {
        const start = performance.now();
        mergePolicies(await Promise.all(workers.map((w) => ask(w, { state, simulations, seed: random(1 << 30) }))));
        times.push(performance.now() - start);
      }
      engine.apply(state, bot.choose(engine, state, random));
    }
  }
  const warm = times.slice(times.length >> 2); // the first ones pay for compiling
  console.log(`${workers.length} workers, ${players} players: ${(warm.reduce((a, b) => a + b) / warm.length).toFixed(1)} ms per tag order`);
  for (const worker of workers) await worker.terminate();
} else {
  const searcher = createSearcher(createEngine(defaultConfig(workerData, MODULES)));
  parentPort!.on('message', ({ state, simulations, seed }: Question) => {
    parentPort!.postMessage(searcher.think(state, { simulations, seed, decide: false }));
  });
}
