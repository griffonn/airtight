/** Figures over many deals: each deal is played in a worker and gives sums; errors treat the deal as the unit. */
import { Worker } from 'node:worker_threads';

/** Sum and count per figure. */
export type Sums = Record<string, [number, number]>;
export type Figures = Record<string, [mean: number, error: number]>;

export function add(sums: Sums, key: string, value: number, count = 1): void {
  const s = (sums[key] ??= [0, 0]);
  s[0] += value;
  s[1] += count;
}

/** One answer per deal from the workers of `script`, which get a seed per message. */
export async function runDeals<T>(
  script: URL, workerData: unknown, firstSeed: number, deals: number, workers: number,
): Promise<T[]> {
  const results = new Array<T>(deals);
  let next = 0;
  await Promise.all(Array.from({ length: workers }, () => new Promise<void>((resolve, reject) => {
    const worker = new Worker(script, { workerData });
    let at = 0;
    const give = () => {
      if (next >= deals) return void worker.terminate().then(() => resolve());
      at = next++;
      worker.postMessage(firstSeed + at);
    };
    worker.on('message', (result: T) => {
      results[at] = result;
      give();
    });
    worker.on('error', reject);
    give();
  })));
  return results;
}

/** Each figure as a ratio of sums over the deals, with its standard error. */
export function figuresOf(results: readonly Sums[]): Figures {
  const deals = results.length;
  const figures: Figures = {};
  for (const key of [...new Set(results.flatMap((r) => Object.keys(r)))].sort()) {
    let sum = 0;
    let count = 0;
    for (const r of results) {
      sum += r[key]?.[0] ?? 0;
      count += r[key]?.[1] ?? 0;
    }
    const ratio = sum / count;
    let squares = 0;
    for (const r of results) squares += ((r[key]?.[0] ?? 0) - ratio * (r[key]?.[1] ?? 0)) ** 2;
    figures[key] = [ratio, Math.sqrt((squares * deals) / (deals - 1)) / count];
  }
  return figures;
}
