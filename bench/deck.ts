/**
 * Tries a deck: static checks, then bots against themselves, one game per deal: greedy ones, or with --bot search MCTS.
 *
 * node bench/deck.ts <file.ts exporting MODULES> [--players 2] [--bot balanced] [--deals 1000] [--workers 2]
 *                    [--seed 70000000] [--config '{}'] [--weights file.json] [--out result.json]
 * node bench/deck.ts --compare a.json b.json ...
 *
 * --weights takes a state of tune.ts --deck, or a file like src/bots/weights.json. Errors are over deals.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, workerData } from 'node:worker_threads';
import {
  actionKind, ActionKind, actionSlot, createEngine, createRandom, dealFromSeed, defaultConfig, Phase,
  type Config, type Engine, type ModuleDef,
} from '../src/engine/index.ts';
import { ROUND } from '../src/engine/layout.ts';
import { createBot, type Bot, type Weights } from '../src/bots/index.ts';
import { createSearchBot } from '../src/search/index.ts';
import { ROUND_CAP } from '../src/bots/match.ts';
import { rejection, report, TYPES } from './deck-checks.ts';
import { loadDeck, loadWeights } from './files.ts';
import { add, figuresOf, runDeals, type Figures, type Sums } from './sums.ts';
import { estimateWorth, flagged, type Estimate, type Holding } from './worth.ts';

const CONTRACTS = ['one-of-each', 'birds', 'hold-breath', 'circles', 'group-hug'];
const PARTS = ['printed', 'neighbours', 'blocked', 'quarters', 'gardens', 'contracts', 'demand', 'coins', 'total'] as const;

interface Setup {
  players: 2 | 3 | 4;
  bot: string;
  modules: readonly ModuleDef[];
  config: Partial<Config>;
  weights: Weights | undefined;
}

interface Played {
  sums: Sums;
  /** Per seat, the score with the coins paid for rooms counted back in, and the rooms. */
  holdings: Holding[];
}

const mean = (values: readonly number[]) => values.reduce((a, b) => a + b, 0) / values.length;

function play(engine: Engine, bot: Bot, seed: number): Played {
  const { config } = engine;
  const n = config.players;
  const sums: Sums = {};
  const deal = dealFromSeed(config, seed);
  const state = engine.allocState();
  engine.newGame(state, deal);
  const randoms = Array.from({ length: n }, (_, seat) => createRandom(seed, 100 + seat));
  const legal = new Int32Array(engine.maxActions);
  const totals = new Int32Array(n);
  const snapshots: number[][] = [];
  const paid = new Array<number>(n).fill(0); // coins, net of bounties and of what rivals' purchases brought in
  const bought = new Map<number, { price: number; age: number }>();
  const tubes = { bought: 0, free: 0 };
  let fresh = true; // at the start of a turn

  while (engine.phase(state) !== Phase.Over && state[ROUND]! < ROUND_CAP) {
    const seat = engine.seat(state);
    const round = state[ROUND]!;
    const view = engine.view(state);
    if (view.phase !== Phase.Tags && fresh) {
      let can = false;
      for (let i = 0, count = engine.legalActions(state, legal); i < count; i++) {
        if (actionKind(legal[i]!) === ActionKind.Buy) can = true;
      }
      add(sums, 'noBuy', can ? 0 : 1);
      fresh = false;
    }
    const action = bot.choose(engine, state, randoms[seat]!);
    if (!engine.isLegal(state, action)) throw new Error(`illegal action, seed ${seed}`);
    if (view.phase !== Phase.Tags) {
      const kind = actionKind(action);
      if (kind === ActionKind.Buy) {
        const slot = actionSlot(action);
        const tags = view.tags.map((t) => t![slot]!);
        const top = Math.max(...tags.filter((_, s) => s !== seat));
        let owner = (seat + 1) % n;
        while (tags[owner] !== top) owner = (owner + 1) % n;
        const { module, age } = view.shelf[slot]!;
        const price = top + tags[seat]! - age * config.bountyPerRound;
        paid[seat]! += price;
        paid[owner]! -= top;
        bought.set(module, { price: top + tags[seat]!, age });
      } else if (kind === ActionKind.Tube) tubes[view.players[seat]!.freeTubes > 0 ? 'free' : 'bought']++;
      else if (kind === ActionKind.EndTurn) fresh = true;
    }
    engine.apply(state, action);
    if (state[ROUND] !== round || engine.phase(state) === Phase.Over) {
      engine.totals(state, totals);
      snapshots.push([...totals]);
    }
  }

  const view = engine.view(state);
  const scores = engine.scores(state);
  const final = scores.map((s) => s.total);
  const best = Math.max(...final);
  const winners = final.flatMap((t, s) => (t === best ? [s] : []));
  const losers = final.flatMap((t, s) => (t === best ? [] : [s]));
  const share = final.map((t) => (t === best ? 1 / winners.length : 0));
  const rooms = view.players.map((p) => p.pieces.filter((piece) => piece.kind === 'module'));
  const perCoin = config.coinsPerPoint > 0 ? 1 / config.coinsPerPoint : 0;

  for (let seat = 0; seat < n; seat++) {
    const p = (seat - deal.startSeat + n) % n + 1;
    add(sums, `pos${p}.win`, share[seat]!);
    add(sums, `pos${p}.score`, final[seat]! - mean(final));
    for (const part of PARTS) add(sums, `score.${part}`, scores[seat]![part]);
    add(sums, 'blockedHatches', -scores[seat]!.blocked);
    add(sums, 'rooms', rooms[seat]!.length);
    TYPES.forEach((name, t) => add(sums, `rooms.${name}`, rooms[seat]!.filter((r) => config.modules[r.def]!.type === t).length));
    for (const piece of rooms[seat]!) {
      const { type, hatches } = config.modules[piece.def]!;
      const sealed = piece.airtight ? 1 : 0;
      const name = TYPES[type]!;
      for (const key of ['airtight', `airtight.${name}`, `airtight.h${hatches.length}`, `airtight.${name}.h${hatches.length}`]) {
        add(sums, key, sealed);
      }
      TYPES.forEach((other, t) => add(sums, `buyShare.${other}`, t === type ? 1 : 0));
      add(sums, `card.${piece.def}.airtight`, sealed);
    }
  }
  add(sums, 'tubes.bought', tubes.bought, n);
  add(sums, 'tubes.free', tubes.free, n);
  add(sums, 'tubes', tubes.bought + tubes.free, n);
  for (const module of deal.order) {
    const buy = bought.get(module);
    add(sums, `card.${module}.appears`, 1);
    add(sums, `card.${module}.bought`, buy ? 1 : 0);
    add(sums, `boughtWhenDealt.${TYPES[config.modules[module]!.type]}`, buy ? 1 : 0);
    if (buy) {
      add(sums, `card.${module}.tags`, buy.price);
      add(sums, `card.${module}.age`, buy.age);
    }
  }
  if (losers.length > 0) {
    TYPES.forEach((name, t) => {
      const count = (seat: number) => rooms[seat]!.filter((r) => config.modules[r.def]!.type === t).length;
      add(sums, `winnerMinusOthers.${name}`, mean(winners.map(count)) - mean(losers.map(count)));
    });
  }
  const sorted = [...final].sort((x, y) => y - x);
  add(sums, 'lead', sorted[0]! - sorted[1]!);
  const half = snapshots[Math.floor(snapshots.length / 2) - 1];
  if (half) {
    const leaders = half.flatMap((t, s) => (t === Math.max(...half) ? [s] : []));
    add(sums, 'halfLeaderWins', mean(leaders.map((s) => share[s]!)));
  }
  add(sums, 'rounds', snapshots.length);
  add(sums, 'capped', engine.phase(state) === Phase.Over ? 0 : 1);
  deal.contracts.forEach((contract, i) => {
    const done = view.players.filter((p) => p.contractPoints[i]! > 0).length;
    add(sums, `contract.${CONTRACTS[contract]}.inGames`, done > 0 ? 1 : 0);
    add(sums, `contract.${CONTRACTS[contract]}.byPlayers`, done, n);
  });

  const holdings = view.players.map((player, seat) => ({
    // Unrounded coins, as if rooms had cost nothing.
    score: final[seat]! - scores[seat]!.coins + (player.coins + paid[seat]!) * perCoin,
    cards: rooms[seat]!.map((r) => r.def),
  }));
  return { sums, holdings };
}

interface Card extends Estimate {
  name: string;
  type: string;
  printed: number;
  hatches: number;
  appears: number;
  bought: number;
  tags: number;
  age: number;
  airtight: number;
  /** Mean tags paid less the bounty, in points. */
  price: number;
}

interface Result {
  deck: string;
  players: number;
  bot: string;
  config: Partial<Config>;
  deals: number;
  seed: number;
  weights: string | null;
  figures: Figures;
  cards: Card[];
  meanWorth: number;
  types: Estimate[];
  verdict: string;
}

function verdictOf(modules: readonly ModuleDef[], figures: Figures, types: readonly Estimate[]): string {
  const at = (key: string) => figures[key]?.[0];
  const say = (ok: boolean, text: string) => `${ok ? 'ok' : 'MISS'} ${text}`;
  const percent = (v: number) => `${(100 * v).toFixed(1)}%`;
  const airtight = at('airtight') ?? 0;
  // "Equally often": each type's share of purchases within a tenth of its share of the deck (18-22% for 12 of 60).
  const off = TYPES.filter((name, t) => {
    const due = modules.filter((m) => m.type === t).length / modules.length;
    return Math.abs((at(`buyShare.${name}`) ?? 0) - due) > 0.1 * due;
  });
  const worth = TYPES.filter((_, t) => Math.abs(types[t]!.deviation) > 1.5);
  const breath = at('contract.hold-breath.byPlayers');
  return [
    say(airtight >= 0.65 && airtight <= 0.75, `airtight ${percent(airtight)} (65-75%)`),
    say(off.length === 0, `types bought within 10% of their deck share${off.map((n) => `, ${n} ${percent(at(`buyShare.${n}`) ?? 0)}`).join('')}`),
    say(worth.length === 0, `type worth within 1.5${worth.map((n) => `, ${n} ${types[TYPES.indexOf(n)]!.deviation.toFixed(1)}`).join('')}`),
    breath === undefined ? 'Hold Your Breath never in play' : say(breath < 0.9, `Hold Your Breath by ${percent(breath)} (<90%)`),
  ].join(' | ');
}

const signed = (v: number) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}`;

function print(result: Result): void {
  console.log(`\n${result.players} players, ${result.bot}, ${result.deals} deals from ${result.seed}, `
    + `config ${JSON.stringify(result.config)}, weights ${result.weights ?? 'stored'}`);
  for (const [key, [m, e]] of Object.entries(result.figures)) {
    if (!key.startsWith('card.')) console.log(`${key.padEnd(36)} ${m.toFixed(3)} ±${e.toFixed(3)}`);
  }
  console.log(`\nworth: points a card brings before its price (see bench/worth.ts); mean ${result.meanWorth.toFixed(2)}`);
  TYPES.forEach((name, t) => {
    const e = result.types[t]!;
    console.log(`${name.padEnd(10)} ${e.worth.toFixed(2).padStart(6)}  ${signed(e.deviation).padStart(5)} ±${e.error.toFixed(1)}`);
  });
  console.log(`\n${'card'.padEnd(26)}${'type'.padEnd(9)}pts hat appears bought tags  age airtight price  worth  vs mean`);
  for (const c of [...result.cards].sort((a, b) => b.deviation - a.deviation)) {
    const column = (v: number, digits: number, width: number) => (Number.isNaN(v) ? '-' : v.toFixed(digits)).padStart(width);
    console.log(`${c.name.slice(0, 25).padEnd(26)}${c.type.padEnd(9)}${column(c.printed, 0, 3)}${column(c.hatches, 0, 4)}`
      + `${column(c.appears, 2, 8)}${column(c.bought, 2, 7)}${column(c.tags, 1, 5)}${column(c.age, 1, 5)}`
      + `${column(c.airtight, 2, 9)}${column(c.price, 1, 6)}${column(c.worth, 1, 7)}  ${signed(c.deviation)} ±${c.error.toFixed(1)}`
      + `${flagged(c) ? (c.deviation > 0 ? '  STRONG' : '  WEAK') : ''}`);
  }
  console.log(`\nverdict: ${result.verdict}`);
}

function compare(files: readonly string[]): void {
  const results = files.map((file) => JSON.parse(readFileSync(file, 'utf8')) as Result);
  const line = (label: string, cells: readonly string[]) => console.log(label.padEnd(34) + cells.map((c) => c.padStart(18)).join(''));
  line('', files.map((f) => basename(f, '.json').slice(0, 17)));
  line('players, deals', results.map((r) => `${r.players}, ${r.deals}`));
  line('bot', results.map((r) => r.bot));
  const keys = [...new Set(results.flatMap((r) => Object.keys(r.figures)))].filter((k) => !k.startsWith('card.')).sort();
  for (const key of keys) {
    line(key, results.map((r) => (r.figures[key] ? `${r.figures[key][0].toFixed(3)} ±${r.figures[key][1].toFixed(3)}` : '-')));
  }
  TYPES.forEach((name, t) =>
    line(`worthVsMean.${name}`, results.map((r) => `${signed(r.types[t]!.deviation)} ±${r.types[t]!.error.toFixed(1)}`)));
  line('cards flagged', results.map((r) => String(r.cards.filter(flagged).length)));
  results.forEach((r, i) => console.log(`${basename(files[i]!)}: ${r.verdict}`));
}

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      players: { type: 'string', default: '2' },
      bot: { type: 'string', default: 'balanced' },
      deals: { type: 'string', default: '1000' },
      workers: { type: 'string', default: '2' },
      seed: { type: 'string', default: '70000000' },
      config: { type: 'string', default: '{}' },
      weights: { type: 'string' },
      out: { type: 'string' },
      compare: { type: 'boolean', default: false },
    },
  });
  if (values.compare) return compare(positionals);
  const [deck] = positionals;
  if (!deck) throw new Error('Give a file exporting MODULES');
  const modules = await loadDeck(deck);
  const players = Number(values.players) as 2 | 3 | 4;
  const config = JSON.parse(values.config) as Partial<Config>;
  console.log(`${deck}\n${report(modules, config).join('\n')}`);
  const problem = rejection(modules, players, config);
  if (problem) {
    process.exitCode = 1;
    return;
  }
  const deals = Number(values.deals);
  const seed = Number(values.seed);
  const weights = values.weights ? loadWeights(values.weights, players) : undefined;
  const played = await runDeals<Played>(
    new URL(import.meta.url), { players, bot: values.bot, modules, config, weights } satisfies Setup,
    seed, deals, Number(values.workers),
  );
  const figures = figuresOf(played.map((p) => p.sums));
  const worth = estimateWorth(played.map((p) => p.holdings), modules.map((m) => m.type));
  const { coinsPerPoint } = { ...defaultConfig(players, modules), ...config };
  const bounty = config.bountyPerRound ?? 1;
  const cards = modules.map((m, i): Card => {
    const figure = (key: string) => figures[`card.${i}.${key}`]?.[0] ?? NaN;
    const dealt = played.filter((p) => p.sums[`card.${i}.appears`]).length;
    return {
      name: m.name, type: TYPES[m.type]!, printed: m.points, hatches: m.hatches.length,
      appears: dealt / deals, bought: figure('bought'), tags: figure('tags'), age: figure('age'),
      airtight: figure('airtight'),
      price: coinsPerPoint > 0 ? (figure('tags') - bounty * figure('age')) / coinsPerPoint : 0,
      ...worth.cards[i]!,
    };
  });
  const result: Result = {
    deck, players, bot: values.bot, config, deals, seed, weights: values.weights ?? null, figures, cards,
    meanWorth: worth.mean, types: worth.types, verdict: verdictOf(modules, figures, worth.types),
  };
  print(result);
  if (values.out) writeFileSync(values.out, JSON.stringify(result));
}

if (!isMainThread) {
  const { players, bot, modules, config, weights } = workerData as Setup;
  const engine = createEngine({ ...defaultConfig(players, modules), ...config });
  const player = bot === 'search' ? createSearchBot() : createBot(bot, weights);
  parentPort!.on('message', (seed: number) => parentPort!.postMessage(play(engine, player, seed)));
} else {
  await main();
}
