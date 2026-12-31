/**
 * The search against a greedy bot or against itself with other settings, on identical deals with the seats rotated. One
 * JSON line per deal is appended to <out>; a summary of the whole file is printed.
 * search-match.ts <out.jsonl> <players> <first deal> <deals> <mine> <theirs>
 * mine, theirs: a bot's name, or JSON as for createSearchBot: {"turns": {"simulations": 600}, "reuse": false}. Instead of
 * settings, "turns" and "tags" can also be the name of the bot that decides them. "workers": 4 chooses tags
 * as four workers would. "old" is the trial's OpenSpiel search.
 */
import { appendFileSync, readFileSync } from 'node:fs';
import { createBot, type Bot } from '../src/bots/index.ts';
import { playDeal, summarise, type DealResult } from '../src/bots/match.ts';
import { MODULES } from '../src/deck/modules.ts';
import { createEngine, defaultConfig, Phase } from '../src/engine/index.ts';
import { createSearchBot, createSearcher, mergePolicies, SETTINGS, type Searcher } from '../src/search/index.ts';

const [, , out, playersArg, first, deals, mine, theirs] = process.argv;
const players = Number(playersArg) as 2 | 3 | 4;

const OLD = { turns: { simulations: 600 }, tags: { simulations: 2400 }, decide: false, reuse: false };

/** Tags as `workers` threads would choose them together, each with its part of the simulations. */
function splitTags(workers: number): Bot {
  let searchers: Searcher[] | undefined;
  return {
    name: 'split',
    choose(engine, state, random) {
      searchers ??= Array.from({ length: workers }, () => createSearcher(engine));
      const simulations = Math.ceil(SETTINGS.tags.simulations / workers);
      return mergePolicies(searchers.map((s) => s.think(state, { simulations, seed: random(1 << 30), decide: false })))[0]!.action;
    },
  };
}

function botFrom(text: string): Bot {
  if (text === 'old') return createSearchBot(OLD);
  if (!text.startsWith('{')) return createBot(text);
  const options = JSON.parse(text);
  const named: Partial<Record<Phase, Bot>> = {};
  for (const [kind, phase] of [['turns', Phase.Turn], ['tags', Phase.Tags]] as const) {
    if (typeof options[kind] !== 'string') continue;
    named[phase] = createBot(options[kind]);
    delete options[kind];
  }
  if (options.workers) named[Phase.Tags] = splitTags(options.workers);
  const search = createSearchBot(options);
  return { name: text, choose: (engine, state, random) => (named[engine.phase(state)] ?? search).choose(engine, state, random) };
}

const time = { [Phase.Tags]: 0, [Phase.Turn]: 0, [Phase.Over]: 0 };
const decisions = { ...time };
const measured = botFrom(mine!);
const timed: Bot = {
  name: 'mine',
  choose(engine, state, random) {
    const phase = engine.phase(state);
    const start = performance.now();
    const action = measured.choose(engine, state, random);
    time[phase] += performance.now() - start;
    decisions[phase]++;
    return action;
  },
};

const engine = createEngine(defaultConfig(players, MODULES));
const lineup = [timed, ...Array.from({ length: players - 1 }, () => botFrom(theirs!))];
for (let deal = +first!; deal < +first! + +deals!; deal++) {
  appendFileSync(out!, JSON.stringify(playDeal(engine, lineup, deal)) + '\n');
}
const all = readFileSync(out!, 'utf8').trim().split('\n').map((line) => JSON.parse(line) as DealResult);
const r = summarise(all);
const each = (phase: 0 | 1) => (time[phase] / decisions[phase]).toFixed(1);
console.log(`${r.deals} deals, ${mine} against ${theirs}: win ${r.winShare.toFixed(3)}±${r.winShareError.toFixed(3)}, `
  + `margin ${r.margin.toFixed(2)}±${r.marginError.toFixed(2)}, ms per tag order ${each(0)}, per turn action ${each(1)}`);
