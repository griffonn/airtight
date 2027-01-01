/**
 * Retunes the weights for a config. Resumable: run it until the generations are done, then confirm.
 * node bench/tune.ts --players 2 [--config '{...}'] --state file.json [--minutes 2.5] [--population 16] [--deals 12]
 * node bench/tune.ts --players 2 [--config '{...}'] --state file.json --confirm 300 [--write]
 * --deck file.ts tunes for the MODULES that file exports instead of the game's deck; no --write then.
 * --confirm plays the tuned weights in one seat against the stored ones on deals never used for tuning, next to the
 * stored ones against themselves on the same deals (with 3 or 4 players equals do not have a margin of 0). --write
 * stores the tuned weights in src/bots/weights.json if they did better.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { loadDeck } from './files.ts';
import { createPool } from './pool.ts';
import { summarise } from '../src/bots/match.ts';
import { startTuning, tuneGeneration, type TuneState } from '../src/bots/tune.ts';
import { weightsFor, type Weights } from '../src/bots/weights.ts';

const { values } = parseArgs({
  options: {
    players: { type: 'string', default: '2' },
    config: { type: 'string', default: '{}' },
    state: { type: 'string' },
    deck: { type: 'string' },
    minutes: { type: 'string', default: '2.5' },
    population: { type: 'string', default: '16' },
    deals: { type: 'string', default: '12' },
    workers: { type: 'string', default: '3' },
    confirm: { type: 'string' },
    write: { type: 'boolean', default: false },
  },
});
const players = Number(values.players) as 2 | 3 | 4;
if (values.deck && values.write) throw new Error('--write stores weights for the current deck only; drop --deck or --write');
const config = { ...JSON.parse(values.config), players, ...(values.deck && { modules: await loadDeck(values.deck) }) };
const file = values.state ?? `tune-${players}p.json`;
const state: TuneState = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : startTuning(weightsFor(players));
const pool = createPool(Number(values.workers));

const jobs = (a: Weights, b: Weights, firstSeed: number, deals: number) => Array.from({ length: deals }, (_, i) => ({
  config,
  lineup: Array.from({ length: players }, (_, p) => ({ bot: 'balanced', weights: p === 0 ? a : b })),
  seed: firstSeed + i,
}));

if (values.confirm) {
  const deals = Number(values.confirm);
  const stored = weightsFor(players);
  const tuned = await pool.run(jobs(state.mean, stored, 5_000_000, deals));
  const even = await pool.run(jobs(stored, stored, 5_000_000, deals));
  const r = summarise(tuned);
  const gain = summarise(tuned.map((t, i) => ({ ...t, margin: t.margin - even[i]!.margin })));
  console.log(`tuned vs stored, ${r.games} games: win ${r.winShare.toFixed(3)}±${r.winShareError.toFixed(3)}`
    + ` (even ${(1 / players).toFixed(3)}), margin gained ${gain.margin.toFixed(2)}±${gain.marginError.toFixed(2)},`
    + ` capped ${r.capped}`);
  if (values.write && gain.margin > 0) {
    const path = new URL('../src/bots/weights.json', import.meta.url);
    const all = JSON.parse(readFileSync(path, 'utf8'));
    all[players] = Object.fromEntries(Object.entries(state.mean).map(([k, v]) => [k, +v.toPrecision(3)]));
    writeFileSync(path, `${JSON.stringify(all, null, 2)}\n`);
    console.log('stored');
  }
} else {
  const deals = Number(values.deals);
  const end = Date.now() + Number(values.minutes) * 60_000;
  let last = 0;
  while (Date.now() + last < end) {
    const start = Date.now();
    await tuneGeneration(state, Number(values.population), deals, async (candidates, mean, firstSeed) => {
      const results = await pool.run(candidates.flatMap((c) => jobs(c, mean, firstSeed, deals)));
      const scores = candidates.map((_, i) => summarise(results.slice(i * deals, (i + 1) * deals)).margin);
      console.log(`generation ${state.generation}: best ${Math.max(...scores).toFixed(2)},`
        + ` median ${[...scores].sort((a, b) => a - b)[scores.length >> 1]!.toFixed(2)}`);
      return scores;
    });
    last = Date.now() - start;
    writeFileSync(file, JSON.stringify(state, null, 1));
  }
}
await pool.close();
