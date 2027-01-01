/**
 * The search against a greedy bot, two players, each deal from both seats; one JSON line per deal, appended to <out>.
 * match.ts <build> <out.jsonl> <opponent> <first deal> <deals> [settings as JSON]
 * settings: {"turns": {...changes to BEST_TURNS} or a bot's name, "tags": the same for BEST_TAGS}
 */
import { appendFileSync } from 'node:fs';
import { createBot, createEstimate, weightsFor } from '../../src/bots/index.ts';
import { contextOf, see } from '../../src/bots/bot.ts';
import { playDeal } from '../../src/bots/match.ts';
import { roomWorth } from '../../src/bots/tags/worth.ts';
import type { State } from '../../src/engine/index.ts';
import { AGE, ROUND, SHELF, SLOTS, TAGS } from '../../src/engine/layout.ts';
import { BEST_TAGS, BEST_TURNS, createSearchBot, type Settings, type Tally, type Thought } from './bot.ts';
import { engineFor, search } from './setup.ts';

const [, , , out, opponent, first, deals, json = '{}'] = process.argv;
const given = JSON.parse(json) as { turns?: Partial<Thought> | string; tags?: Partial<Thought> | string };
const side = (best: Thought, change: Partial<Thought> | string | undefined) =>
  typeof change === 'string' ? change : { ...best, ...change };
const settings: Settings = { turns: side(BEST_TURNS, given.turns), tags: side(BEST_TAGS, given.tags) };

const engine = engineFor(2);
const context = contextOf(engine);
const estimate = createEstimate(context.rules, weightsFor(2));
const after = engine.allocState();

/** Where the 5 and the 1 went, and which rooms were the oldest and the one the rival would gain most from. */
function tagged(state: State, seat: number, action: number) {
  const slots = [0, 1, 2, 3, 4].filter((slot) => state[SHELF + slot]! >= 0);
  const age = slots.map((slot) => state[AGE + slot]!);
  const worth = roomWorth(context, see(context, state), estimate);
  const theirs = slots.map((slot) => worth[(1 - seat) * SLOTS + slot]!);
  const most = Math.max(...theirs);
  engine.copy(after, state);
  engine.apply(after, action);
  const where = (tag: number) => slots.indexOf([0, 1, 2, 3, 4].find((slot) => after[TAGS + seat * SLOTS + slot] === tag)!);
  return {
    round: state[ROUND]!, rooms: slots.length, age, five: where(5), one: where(1),
    wanted: most === -Infinity ? [] : theirs.flatMap((w, i) => (w === most ? [i] : [])),
  };
}

for (let deal = +first!; deal < +first! + +deals!; deal++) {
  const records: object[] = [];
  const tally: Tally = {
    decisions: { turns: 0, tags: 0 }, ms: { turns: 0, tags: 0 },
    onTags: (state, seat, action) => records.push(tagged(state, seat, action)),
  };
  const result = playDeal(engine, [createSearchBot(search, settings, tally), createBot(opponent!)], deal);
  appendFileSync(out!, JSON.stringify({ ...result, decisions: tally.decisions, ms: tally.ms, tags: records }) + '\n');
}
