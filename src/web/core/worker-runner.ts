import type { Action } from '../../engine/index.ts';
import type { BotRunner } from './bots.ts';

export function createWorkerRunner(): { run: BotRunner; close(): void } {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  const waiting = new Map<number, { resolve(a: Action): void; reject(e: Error): void }>();
  let next = 0;
  worker.onmessage = ({ data }: MessageEvent<{ id: number; action?: Action; error?: string }>) => {
    const entry = waiting.get(data.id);
    waiting.delete(data.id);
    if (data.error !== undefined) entry?.reject(new Error(data.error));
    else entry?.resolve(data.action!);
  };
  return {
    run: (request) => new Promise((resolve, reject) => {
      waiting.set(++next, { resolve, reject });
      worker.postMessage({ ...request, id: next });
    }),
    close: () => worker.terminate(),
  };
}
