/**
 * Time per decision on fixed positions of greedy games, and a fingerprint of every decision's visit shares, so that two
 * versions can be compared for speed and for being the same search.
 * bench.ts <build> [repeats] [simulations as a share of the default] [fingerprints: file to write]
 */
import { writeFileSync } from 'node:fs';
import { createBot } from '../../src/bots/index.ts';
import { createRandom, dealFromSeed, Phase, type Engine, type State } from '../../src/engine/index.ts';
import { ROUND } from '../../src/engine/layout.ts';
import { BEST_TAGS, BEST_TURNS, createSearchBot } from './bot.ts';
import { engineFor, search } from './setup.ts';

const [, , , repeats = '3', part = '1', file] = process.argv;
const ROUNDS = [0, 1, 3, 5, 7, 8];

interface Position { state: State; kind: 'tags' | 'turns'; round: number; seed: number }

/** From three deals: one tag decision and one turn decision in early, middle and late rounds. */
function positions(engine: Engine): Position[] {
  const greedy = createBot('balanced');
  const found: Position[] = [];
  for (let deal = 50_000_000; deal < 50_000_003; deal++) {
    const state = engine.allocState();
    engine.newGame(state, dealFromSeed(engine.config, deal));
    const random = createRandom(deal);
    const wanted = new Set(ROUNDS.flatMap((round) => [`${round}/tags`, `${round}/turns`]));
    while (engine.phase(state) !== Phase.Over) {
      const kind = engine.phase(state) === Phase.Tags ? 'tags' : 'turns';
      const round = state[ROUND]!;
      if (engine.seat(state) === (deal + round) % engine.config.players && wanted.delete(`${round}/${kind}`)) {
        found.push({ state: state.slice(), kind, round, seed: deal + found.length });
      }
      engine.apply(state, greedy.choose(engine, state, random));
    }
  }
  return found;
}

const prints: string[] = [];
const recorded: typeof search = (game, root, options) => {
  const policy = search(game, root, options);
  prints.push(policy.map((p) => `${p.action}:${p.share}`).join(' '));
  return policy;
};

const times: Record<string, number[]> = {};
for (const players of [2, 4] as const) {
  const engine = engineFor(players);
  const bot = createSearchBot(recorded, {
    turns: { ...BEST_TURNS, simulations: BEST_TURNS.simulations * +part },
    tags: { ...BEST_TAGS, simulations: BEST_TAGS.simulations * +part },
  });
  const list = positions(engine);
  for (let repeat = -1; repeat < +repeats; repeat++) {
    for (const kind of ['tags', 'turns'] as const) {
      const these = list.filter((p) => p.kind === kind);
      const start = performance.now();
      for (const p of these) bot.choose(engine, p.state, createRandom(p.seed));
      const ms = (performance.now() - start) / these.length;
      if (repeat >= 0) (times[`${players}p ${kind}`] ??= []).push(ms); // the first pass only warms up
    }
  }
}
for (const [name, ms] of Object.entries(times)) console.log(name, 'ms per decision:', ms.map((t) => t.toFixed(1)).join(' '));
if (file) writeFileSync(file, prints.join('\n'));
