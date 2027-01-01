/** Worker threads that play deals: a job is a lineup of bots and a seed. */
import { Worker, parentPort, isMainThread } from 'node:worker_threads';
import { createEngine, defaultConfig, type Config, type Engine } from '../src/engine/index.ts';
import { createBot, type Bot, type Weights } from '../src/bots/index.ts';
import { playDeal, type DealResult } from '../src/bots/match.ts';
import { MODULES } from '../src/deck/station/index.ts';

export interface Seat {
  readonly bot: string;
  readonly weights?: Weights;
}
export interface Job {
  readonly config: Partial<Config> & { players: 2 | 3 | 4 };
  readonly lineup: readonly Seat[];
  readonly seed: number;
}

if (!isMainThread) {
  const engines = new Map<string, Engine>();
  const bots = new Map<string, Bot>();
  parentPort!.on('message', (job: Job) => {
    const key = JSON.stringify(job.config);
    let engine = engines.get(key);
    if (!engine) engines.set(key, (engine = createEngine({ ...defaultConfig(job.config.players, MODULES), ...job.config })));
    const lineup = job.lineup.map((seat) => {
      const name = JSON.stringify(seat);
      let bot = bots.get(name);
      if (!bot) bots.set(name, (bot = createBot(seat.bot, seat.weights)));
      return bot;
    });
    parentPort!.postMessage(playDeal(engine, lineup, job.seed));
    if (bots.size > 200) bots.clear();
  });
}

export function createPool(threads: number) {
  const workers = Array.from({ length: threads }, () => new Worker(new URL(import.meta.url)));
  return {
    async run(jobs: readonly Job[]): Promise<DealResult[]> {
      const results = new Array<DealResult>(jobs.length);
      let next = 0;
      await Promise.all(workers.map((worker) => new Promise<void>((resolve, reject) => {
        const give = () => {
          if (next >= jobs.length) {
            worker.removeAllListeners('message').removeAllListeners('error');
            resolve();
            return;
          }
          const at = next++;
          worker.removeAllListeners('message').once('message', (result: DealResult) => {
            results[at] = result;
            give();
          });
          worker.postMessage(jobs[at]);
        };
        worker.removeAllListeners('error').once('error', reject);
        give();
      })));
      return results;
    },
    close: () => Promise.all(workers.map((w) => w.terminate())),
  };
}
