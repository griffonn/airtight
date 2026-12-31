/**
 * Is the game fair? Bots play every seat, one game per deal (the mixed table: every rotation of its bots).
 *
 * node bench/fairness.ts [--players 2] [--bot balanced|oldest|deny|mixed|...] [--deals 3000] [--workers 2]
 *                        [--seed 20000000] [--config '{"tubeCost":3}'] [--out result.json]
 *
 * "Position" is the distance clockwise from the first start player, "order" the place in the turn order of a round.
 * Every figure is a ratio of sums over games; its standard error treats the deal as the unit, since the seats and turns
 * of one deal are not independent.
 */
import { writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import {
  actionKind, ActionKind, actionPermutation, actionSlot, createEngine, createRandom, dealFromSeed, defaultConfig, Phase,
  type Config, type Engine,
} from '../src/engine/index.ts';
import { ROUND, SLOTS } from '../src/engine/layout.ts';
import { contextOf, see, type Context } from '../src/bots/bot.ts';
import { createBot, createEstimate, weightsFor, type Bot, type Estimate } from '../src/bots/index.ts';
import { ROUND_CAP } from '../src/bots/match.ts';
import { ORDERS } from '../src/bots/tags/balanced.ts';
import { roomWorth } from '../src/bots/tags/worth.ts';
import { MODULES } from '../src/deck/modules.ts';

const MIXED = ['balanced', 'oldest', 'deny', 'cheap'];
const TYPES = ['quarters', 'garden', 'tank', 'engine', 'reactor'];
const CONTRACTS = ['one-of-each', 'birds', 'hold-breath', 'circles', 'group-hug'];
const PARTS = ['printed', 'neighbours', 'blocked', 'quarters', 'gardens', 'contracts', 'demand', 'coins', 'total'] as const;

/** Sum and count per figure. */
type Sums = Record<string, [number, number]>;

function add(sums: Sums, key: string, value: number, count = 1): void {
  const s = (sums[key] ??= [0, 0]);
  s[0] += value;
  s[1] += count;
}

const mean = (values: readonly number[]) => values.reduce((a, b) => a + b, 0) / values.length;

interface Analysis {
  engine: Engine;
  context: Context;
  estimate: Estimate;
}

/** Where the 5 went, as seen by the tagger at the time. Ties share the ranks they cover. */
function fives(a: Analysis, state: Int32Array, action: number, sums: Sums): void {
  const { engine, context, estimate } = a;
  const players = engine.config.players;
  const seat = engine.seat(state);
  const slot = ORDERS[actionPermutation(action)]!.indexOf(5);
  const shelf = engine.view(state).shelf;
  if (shelf.some((room) => !room)) {
    add(sums, 'five.emptySlot', shelf[slot] ? 0 : 1);
    return;
  }
  const worth = roomWorth(context, see(context, state), estimate);
  const own = shelf.map((_, i) => worth[seat * SLOTS + i]!);
  const rivals = shelf.map((_, i) =>
    Math.max(...Array.from({ length: players }, (_, s) => (s === seat ? -Infinity : worth[s * SLOTS + i]!))));
  const ages = shelf.map((room) => room!.age);
  for (const [name, key] of [['own', own], ['rival', rivals], ['age', ages]] as const) {
    const above = key.filter((v) => v > key[slot]!).length;
    const tied = key.filter((v) => v === key[slot]).length;
    // All tied says nothing about a preference.
    if (tied === SLOTS) continue;
    for (let rank = 0; rank < SLOTS; rank++) {
      add(sums, `five.${name}Rank${rank + 1}`, rank >= above && rank < above + tied ? 1 / tied : 0);
    }
  }
}

function play(a: Analysis, seats: readonly Bot[], seed: number, sums: Sums): void {
  const { engine } = a;
  const { config } = engine;
  const n = config.players;
  const deal = dealFromSeed(config, seed);
  const state = engine.allocState();
  engine.newGame(state, deal);
  const randoms = seats.map((_, seat) => createRandom(seed, 100 + seat));
  const legal = new Int32Array(engine.maxActions);
  const totals = new Int32Array(n);
  const position = (seat: number) => (seat - deal.startSeat + n) % n;
  const scavenges = new Array<number>(n).fill(0);
  const snapshots: number[][] = [];
  const bought: number[] = [];
  let fresh = true; // at the start of a turn
  let buys = 0; // of this turn
  let roundBuys = 0;
  let idle = 0;
  let run = 0;
  let longest = 0;

  while (engine.phase(state) !== Phase.Over && state[ROUND]! < ROUND_CAP) {
    const seat = engine.seat(state);
    const round = state[ROUND]!;
    const tagging = engine.phase(state) === Phase.Tags;
    const view = engine.view(state);
    const order = (seat - view.startSeat + n) % n;
    if (!tagging && fresh) {
      const slots = new Set<number>();
      for (let i = 0, count = engine.legalActions(state, legal); i < count; i++) {
        if (actionKind(legal[i]!) === ActionKind.Buy) slots.add(actionSlot(legal[i]!));
      }
      add(sums, `order${order + 1}.noBuy`, slots.size === 0 ? 1 : 0);
      add(sums, `order${order + 1}.coins`, view.players[seat]!.coins);
      add(sums, 'noBuy', slots.size === 0 ? 1 : 0);
      fresh = false;
      buys = 0;
    }
    const action = seats[seat]!.choose(engine, state, randoms[seat]!);
    if (!engine.isLegal(state, action)) throw new Error(`illegal action, seed ${seed}`);
    if (tagging) fives(a, state, action, sums);
    else {
      const kind = actionKind(action);
      if (kind === ActionKind.Buy) {
        const slot = actionSlot(action);
        const tags = view.tags.map((t) => t![slot]!);
        const own = tags[seat]!;
        const top = Math.max(...tags.filter((_, s) => s !== seat));
        const { module, age } = view.shelf[slot]!;
        const bounty = age * config.bountyPerRound;
        add(sums, 'price.rivalTag', top);
        add(sums, 'price.ownTag', own);
        add(sums, 'price.bounty', bounty);
        add(sums, 'price.age', age);
        add(sums, 'price.covered', bounty >= top + own ? 1 : 0);
        for (let tag = 1; tag <= 5; tag++) add(sums, `price.ownTag${tag}`, own === tag ? 1 : 0);
        bought.push(module);
        buys++;
        roundBuys++;
      } else if (kind === ActionKind.Scavenge) scavenges[seat]!++;
      else if (kind === ActionKind.EndTurn) {
        add(sums, `order${order + 1}.buys`, buys);
        fresh = true;
      }
    }
    engine.apply(state, action);
    if (state[ROUND] !== round || engine.phase(state) === Phase.Over) {
      idle += roundBuys === 0 ? 1 : 0;
      run = roundBuys === 0 ? run + 1 : 0;
      longest = Math.max(longest, run);
      roundBuys = 0;
      engine.totals(state, totals);
      snapshots.push([...totals]);
    }
  }

  const view = engine.view(state);
  const scores = engine.scores(state);
  const final = scores.map((s) => s.total);
  const rounds = snapshots.length;
  const sorted = [...final].sort((x, y) => y - x);
  const best = sorted[0]!;
  const winners = final.flatMap((t, s) => (t === best ? [s] : []));
  const losers = final.flatMap((t, s) => (t === best ? [] : [s]));
  const share = final.map((t) => (t === best ? 1 / winners.length : 0));

  for (let seat = 0; seat < n; seat++) {
    const p = position(seat) + 1;
    const relative = final[seat]! - mean(final);
    add(sums, `pos${p}.win`, share[seat]!);
    add(sums, `pos${p}.score`, relative);
    add(sums, `mod${rounds % n}.pos${p}.win`, share[seat]!);
    add(sums, `mod${rounds % n}.pos${p}.score`, relative);
    for (const part of PARTS) add(sums, `part.${part}`, scores[seat]![part]);
    const player = view.players[seat]!;
    const modules = player.pieces.filter((piece) => piece.kind === 'module');
    add(sums, 'modules', modules.length);
    add(sums, 'airtight', modules.filter((piece) => piece.airtight).length, modules.length);
    add(sums, 'tubes', player.pieces.filter((piece) => piece.kind === 'tube').length);
    add(sums, 'scavenges', scavenges[seat]!);
    add(sums, 'finalCoins', player.coins);
  }
  for (let m = 0; m < n; m++) add(sums, `mod${m}.games`, rounds % n === m ? 1 : 0);
  add(sums, 'lead.second', best - sorted[1]!);
  add(sums, 'lead.last', best - sorted[n - 1]!);
  if (losers.length > 0) {
    for (const part of PARTS) {
      add(sums, `gain.${part}`, mean(winners.map((s) => scores[s]![part])) - mean(losers.map((s) => scores[s]![part])));
    }
    TYPES.forEach((name, type) => {
      const count = (seat: number) =>
        view.players[seat]!.pieces.filter((p) => p.kind === 'module' && config.modules[p.def]!.type === type).length;
      add(sums, `type.${name}.winnerMinusLoser`, mean(winners.map(count)) - mean(losers.map(count)));
    });
  }
  const half = snapshots[Math.floor(rounds / 2) - 1];
  if (half) {
    const leaders = half.flatMap((t, s) => (t === Math.max(...half) ? [s] : []));
    add(sums, 'halfLeaderWins', mean(leaders.map((s) => share[s]!)));
  }
  add(sums, 'rounds', rounds);
  add(sums, 'idleRounds', idle);
  add(sums, 'longestIdle', longest);
  add(sums, 'capped', engine.phase(state) === Phase.Over ? 0 : 1);
  deal.order.forEach((module) =>
    add(sums, `type.${TYPES[config.modules[module]!.type]}.bought`, bought.includes(module) ? 1 : 0));
  deal.contracts.forEach((contract, i) => {
    const done = view.players.filter((p) => p.contractPoints[i]! > 0).length;
    add(sums, `contract.${CONTRACTS[contract]}.completed`, done > 0 ? 1 : 0);
    add(sums, `contract.${CONTRACTS[contract]}.players`, done);
  });
}

/** All sets of `size` of the mixed bots, in a fixed order. */
function subsets(size: number, from = 0): string[][] {
  if (size === 0) return [[]];
  return MIXED.slice(from).flatMap((name, i) => subsets(size - 1, from + i + 1).map((rest) => [name, ...rest]));
}

interface Setup {
  players: 2 | 3 | 4;
  bot: string;
  config: Partial<Config>;
}

if (!isMainThread) {
  const { players, bot, config } = workerData as Setup;
  const engine = createEngine({ ...defaultConfig(players, MODULES), ...config });
  // A context of its own, so that the analysis keeps its own room-worth cache.
  const a: Analysis = {
    engine, context: { ...contextOf(engine) }, estimate: createEstimate(contextOf(engine).rules, weightsFor(players)),
  };
  const bots = new Map<string, Bot>();
  const make = (name: string) => bots.get(name) ?? bots.set(name, createBot(name)).get(name)!;
  const tables = bot === 'mixed' ? subsets(players) : [new Array<string>(players).fill(bot)];
  parentPort!.on('message', (seed: number) => {
    const sums: Sums = {};
    const table = tables[seed % tables.length]!;
    for (let turn = 0; turn < (bot === 'mixed' ? players : 1); turn++) {
      play(a, table.map((_, seat) => make(table[(seat + turn) % players]!)), seed, sums);
    }
    parentPort!.postMessage(sums);
  });
} else {
  await main();
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      players: { type: 'string', default: '2' },
      bot: { type: 'string', default: 'balanced' },
      deals: { type: 'string', default: '3000' },
      workers: { type: 'string', default: '2' },
      seed: { type: 'string', default: '20000000' },
      config: { type: 'string', default: '{}' },
      out: { type: 'string' },
    },
  });
  const players = Number(values.players) as 2 | 3 | 4;
  const deals = Number(values.deals);
  const config = JSON.parse(values.config) as Partial<Config>;
  const results = new Array<Sums>(deals);
  let next = 0;
  await Promise.all(Array.from({ length: Number(values.workers) }, () => new Promise<void>((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { players, bot: values.bot, config } satisfies Setup });
    let at = 0;
    const give = () => {
      if (next >= deals) return void worker.terminate().then(() => resolve());
      at = next++;
      worker.postMessage(Number(values.seed) + at);
    };
    worker.on('message', (sums: Sums) => {
      results[at] = sums;
      give();
    });
    worker.on('error', reject);
    give();
  })));

  const figures: Record<string, [mean: number, error: number]> = {};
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
  console.log(`${players} players, ${values.bot}, ${deals} deals from ${values.seed}, config ${values.config}`);
  for (const [key, [m, e]] of Object.entries(figures)) console.log(`${key.padEnd(36)} ${m.toFixed(3)} ±${e.toFixed(3)}`);
  if (values.out) writeFileSync(values.out, JSON.stringify({ players, bot: values.bot, config, deals, figures }));
}
