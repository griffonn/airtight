/**
 * node bench/tournament.ts [--players 2] [--deals 200] [--workers 3] [--seed 1] [--config '{"startCoins":8}'] A:B ...
 * Each A:B plays bot A in one seat against copies of B in the others. Bots: balanced random deny cheap oldest onestep, and
 * exploit-<policy> (not onestep).
 */
import { parseArgs } from 'node:util';
import { createPool } from './pool.ts';
import { summarise } from '../src/bots/match.ts';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    players: { type: 'string', default: '2' },
    deals: { type: 'string', default: '200' },
    workers: { type: 'string', default: '3' },
    seed: { type: 'string', default: '1' },
    config: { type: 'string', default: '{}' },
  },
});
const players = Number(values.players) as 2 | 3 | 4;
const config = { ...JSON.parse(values.config), players };
const pool = createPool(Number(values.workers));
for (const pair of positionals) {
  const [a, b] = pair.split(':') as [string, string];
  const lineup = Array.from({ length: players }, (_, i) => ({ bot: i === 0 ? a : b }));
  const start = performance.now();
  const r = summarise(await pool.run(Array.from({ length: Number(values.deals) }, (_, i) => (
    { config, lineup, seed: Number(values.seed) + i }))));
  const seconds = (performance.now() - start) / 1000;
  console.log(`${players}p ${a} vs ${b}: win ${r.winShare.toFixed(3)}±${r.winShareError.toFixed(3)}`
    + ` margin ${r.margin.toFixed(2)}±${r.marginError.toFixed(2)} games ${r.games} capped ${r.capped}`
    + ` rounds ${r.rounds.toFixed(1)} games/s ${(r.games / seconds).toFixed(1)}`);
}
await pool.close();
