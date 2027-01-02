/**
 * Does anyone gain by not buying? One game per deal, every seat the same bot, plus copies of it with one thing changed.
 *
 * node bench/stalling.ts [--players 2] [--bot search|balanced|...] [--deals 200] [--workers 4] [--seed 30000000]
 *                        [--config '{}'] [--habit none|lag|wait1|wait2|...] [--forks 0] [--log idle.jsonl]
 *
 * --forks N  From N random turns per deal where the bot bought a room, the game is also played on with a scavenge
 *            instead ("skip"); from every round without a purchase, also with its last player made to buy ("break").
 *            Both branches are then played by the same bots with the same new random numbers. Gains are to whoever was
 *            made to change, positive if the change was good.
 * --habit H  One seat (it moves with the deal) follows a habit, the others are plain bots; the same deal is also played
 *            without it. lag: buys only if it still has the fewest rooms afterwards. waitK: buys nothing for K rounds.
 * --log F    One JSON line per round without a purchase.
 */
import { appendFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, workerData } from 'node:worker_threads';
import { createBot, type Bot } from '../src/bots/index.ts';
import { ROUND_CAP } from '../src/bots/match.ts';
import { MODULES } from '../src/deck/station/index.ts';
import {
  actionKind, ActionKind, createEngine, createRandom, dealFromSeed, defaultConfig, END_TURN, Phase, SCAVENGE,
  type Action, type Config, type Engine, type State,
} from '../src/engine/index.ts';
import { DECK_POSITION, LAST_ROUND, MODULE_COUNT, ORDER, playerAt, ROUND } from '../src/engine/layout.ts';
import { contextOf } from '../src/bots/bot.ts';
import { createSearchBot, createSearcher, SETTINGS } from '../src/search/index.ts';
import { add, figuresOf, runDeals, type Sums } from './sums.ts';

interface Setup { players: 2 | 3 | 4; bot: string; config: Partial<Config>; habit: string; forks: number }
interface Idle { [key: string]: unknown }
interface Result { sums: Sums; idle: Idle[] }
interface Turn { state: State; seat: number }
interface Game { end: State; turns: Turn[]; idle: { last: Turn; facts: Idle }[]; rounds: number }

if (!isMainThread) {
  const setup = workerData as Setup;
  const play = createPlay(setup);
  parentPort!.on('message', (seed: number) => parentPort!.postMessage(play(seed)));
} else await main();

function createPlay({ players, bot: name, config, habit, forks }: Setup): (seed: number) => Result {
  const engine: Engine = createEngine({ ...defaultConfig(players, MODULES), ...config });
  const { rules } = contextOf(engine);
  const bot: Bot = name === 'search' ? createSearchBot() : createBot(name);
  const searcher = createSearcher(engine);
  const legal = new Int32Array(engine.maxActions);
  const roomsOf = (s: State, seat: number) => s[playerAt(rules, seat) + MODULE_COUNT]!;

  function mayBuy(s: State): boolean {
    for (let i = 0, n = engine.legalActions(s, legal); i < n; i++) if (actionKind(legal[i]!) === ActionKind.Buy) return true;
    return false;
  }

  function abstains(s: State, seat: number): boolean {
    if (s[LAST_ROUND]) return false;
    if (habit.startsWith('wait')) return s[ROUND]! < Number(habit.slice(4));
    for (let other = 0; other < players; other++) {
      if (other !== seat && roomsOf(s, other) <= roomsOf(s, seat) + 1) return true;
    }
    return false;
  }

  /** Plays on from `state`; `odd` is the seat with the habit, `forced` the first actions. */
  function run(from: State, seed: number, odd = -1, forced: Action[] = []): Game {
    const state = from.slice();
    const randoms = Array.from({ length: players }, (_, seat) => createRandom(seed, 100 + seat));
    const game: Game = { end: state, turns: [], idle: [], rounds: 0 };
    let fresh = true;
    let counts = Array.from({ length: players }, (_, seat) => roomsOf(state, seat));
    let start: Turn | undefined;
    let could: number[] = [];
    while (engine.phase(state) !== Phase.Over && state[ROUND]! < ROUND_CAP) {
      const seat = engine.seat(state);
      const tagging = engine.phase(state) === Phase.Tags;
      if (!tagging && fresh) {
        start = { state: state.slice(), seat };
        if (mayBuy(state)) could.push(seat);
        fresh = false;
      }
      let action: Action;
      if (forced.length > 0) action = forced.shift()!;
      else if (!tagging && seat === odd && abstains(state, seat)) {
        action = engine.isLegal(state, END_TURN) ? END_TURN : SCAVENGE;
      } else action = bot.choose(engine, state, randoms[seat]!);
      if (!engine.isLegal(state, action)) throw new Error(`illegal action, seed ${seed}`);
      const round = state[ROUND]!;
      const last = state[LAST_ROUND]!;
      const deckLeft = rules.deckSize - state[DECK_POSITION]!;
      const bought = roomsOf(state, seat) > roomsOf(start?.state ?? state, seat);
      const view = action === END_TURN && state[ORDER + players - 1] === seat ? engine.view(state) : undefined;
      engine.apply(state, action);
      if (action !== END_TURN) continue;
      fresh = true;
      if (bought) game.turns.push(start!);
      if (!view) continue;
      game.rounds++;
      const now = Array.from({ length: players }, (_, s) => roomsOf(state, s));
      if (now.every((n, s) => n === counts[s])) {
        game.idle.push({
          last: start!,
          facts: {
            seed, round, last, deckLeft, order: view.order, could, rooms: now, coins: view.players.map((p) => p.coins),
            ages: view.shelf.map((room) => room?.age ?? -1), totals: engine.scores(state).map((s) => s.total),
          },
        });
      }
      counts = now;
      could = [];
    }
    return game;
  }

  /** Margin over the best rival, and the share of the win. */
  function outcome(s: State, seat: number): [margin: number, win: number] {
    const totals = new Int32Array(players);
    engine.totals(s, totals);
    const mine = totals[seat]!;
    const best = Math.max(...totals);
    const rival = Math.max(...totals.filter((_, other) => other !== seat));
    return [mine - rival, mine === best ? 1 / totals.filter((t) => t === best).length : 0];
  }

  function compare(sums: Sums, key: string, seat: number, changed: State, plain: State): void {
    const [margin, win] = outcome(changed, seat);
    const [margin0, win0] = outcome(plain, seat);
    add(sums, `${key}.margin`, margin - margin0);
    add(sums, `${key}.win`, win - win0);
  }

  /** The bot's favourite purchase, by a full search with the others ruled out. */
  function favouriteBuy(s: State, seed: number): Action | undefined {
    const settings = { ...SETTINGS.turns, seed, decide: false, reuse: false };
    return searcher.think(s, settings).find((p) => actionKind(p.action) === ActionKind.Buy)?.action;
  }

  return (seed) => {
    const sums: Sums = {};
    const state = engine.allocState();
    engine.newGame(state, dealFromSeed(engine.config, seed));
    const base = run(state, seed);
    for (const key of ['idle', 'idle.lastRound', 'idle.deckLow', 'idle.earlier']) add(sums, key, 0);
    for (const { facts } of base.idle) {
      add(sums, 'idle', 1, 0);
      add(sums, `idle.${facts.last ? 'lastRound' : (facts.deckLeft as number) <= players ? 'deckLow' : 'earlier'}`, 1, 0);
      add(sums, 'idle.nobodyCould', (facts.could as number[]).length === 0 ? 1 : 0);
    }
    add(sums, 'rounds', base.rounds);
    add(sums, 'capped', engine.phase(base.end) === Phase.Over ? 0 : 1);

    if (habit !== 'none') {
      const odd = seed % players;
      const changed = run(state, seed, odd);
      compare(sums, `habit.${habit}`, odd, changed.end, base.end);
      add(sums, `habit.${habit}.winShare`, outcome(changed.end, odd)[1]);
      add(sums, `habit.${habit}.rounds`, changed.rounds);
      add(sums, `habit.${habit}.idle`, changed.idle.length);
    }

    const random = createRandom(seed, 7);
    const pool = base.turns.filter((t) => !t.state[LAST_ROUND]);
    for (let i = 0; i < forks && pool.length > 0; i++) {
      const turn = pool.splice(random(pool.length), 1)[0]!;
      const other = 1_000_000_000 + seed * 20 + i;
      const plain = run(turn.state, other);
      const skip = run(turn.state, other, -1, [SCAVENGE, END_TURN]);
      const deckLeft = rules.deckSize - turn.state[DECK_POSITION]!;
      const round = turn.state[ROUND]!;
      const when = deckLeft <= players ? 'deckLow' : round < 2 ? 'rounds1-2' : round < 4 ? 'rounds3-4' : 'later';
      for (const key of ['skip', `skip.${when}`]) compare(sums, key, turn.seat, skip.end, plain.end);
    }
    if (forks > 0) {
      base.idle.forEach(({ last, facts }, i) => {
        const buy = favouriteBuy(last.state, seed + i);
        add(sums, 'break.possible', buy === undefined ? 0 : 1);
        if (buy === undefined) return;
        const other = 1_500_000_000 + seed * 20 + i;
        const key = facts.last ? 'break.lastRound' : 'break';
        compare(sums, key, last.seat, run(last.state, other, -1, [buy]).end, run(last.state, other, -1, [SCAVENGE]).end);
      });
    }
    return { sums, idle: base.idle.map((i) => i.facts) };
  };
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      players: { type: 'string', default: '2' },
      bot: { type: 'string', default: 'search' },
      deals: { type: 'string', default: '200' },
      workers: { type: 'string', default: '4' },
      seed: { type: 'string', default: '30000000' },
      config: { type: 'string', default: '{}' },
      habit: { type: 'string', default: 'none' },
      forks: { type: 'string', default: '0' },
      log: { type: 'string' },
    },
  });
  const setup: Setup = {
    players: Number(values.players) as 2 | 3 | 4, bot: values.bot, config: JSON.parse(values.config) as Partial<Config>,
    habit: values.habit, forks: Number(values.forks),
  };
  const results = await runDeals<Result>(
    new URL(import.meta.url), setup, Number(values.seed), Number(values.deals), Number(values.workers));
  console.log(JSON.stringify({ ...setup, deals: values.deals, seed: values.seed }));
  for (const [key, [m, e]] of Object.entries(figuresOf(results.map((r) => r.sums)))) {
    console.log(`${key.padEnd(28)} ${m.toFixed(3)} ±${e.toFixed(3)}`);
  }
  if (values.log) for (const r of results) for (const idle of r.idle) appendFileSync(values.log, `${JSON.stringify(idle)}\n`);
}
