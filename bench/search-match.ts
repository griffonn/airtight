/**
 * The search against a greedy bot or against itself with other settings, on identical deals with the seats rotated. One
 * JSON line per deal is appended to <out>; a summary of the whole file is printed.
 * search-match.ts <out.jsonl> <players> <first deal> <deals> <mine> <theirs>
 * mine, theirs: a bot's name, or JSON as for createSearchBot: {"turns": 600, "tags": 2400, "reuse": false, ...}
 */
import { appendFileSync, readFileSync } from 'node:fs';
import { createBot, type Bot } from '../src/bots/index.ts';
import { playDeal, summarise, type DealResult } from '../src/bots/match.ts';
import { MODULES } from '../src/deck/modules.ts';
import { createEngine, defaultConfig, Phase } from '../src/engine/index.ts';
import { BUDGET, createSearchBot } from '../src/search/index.ts';

const [, , out, playersArg, first, deals, mine, theirs] = process.argv;
const players = Number(playersArg) as 2 | 3 | 4;

function botFrom(text: string): Bot {
  if (!text.startsWith('{')) return createBot(text);
  const { turns = BUDGET.turns, tags = BUDGET.tags, ...options } = JSON.parse(text);
  return createSearchBot({ turns, tags }, options);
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
