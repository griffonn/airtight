/**
 * Bots against each other on identical deals with the seats rotated. Figures are for the first bot; standard errors are
 * over deals, each averaged over its rotations.
 */
import { createRandom, dealFromSeed, Phase, type Engine } from '../engine/index.ts';
import { ROUND } from '../engine/layout.ts';
import type { Bot } from './bot.ts';

export const ROUND_CAP = 60;

export interface Game {
  readonly totals: number[];
  readonly rounds: number;
  /** Stopped at the round cap: nobody was buying. Scored as the position stood. */
  readonly capped: boolean;
  readonly actions: number;
}

/** seats[i] plays seat i. The bots' random streams depend only on the seed and the seat. */
export function playGame(engine: Engine, seats: readonly Bot[], seed: number, roundCap = ROUND_CAP): Game {
  const state = engine.allocState();
  engine.newGame(state, dealFromSeed(engine.config, seed));
  const randoms = seats.map((_, seat) => createRandom(seed, 100 + seat));
  let actions = 0;
  while (engine.phase(state) !== Phase.Over && state[ROUND]! < roundCap) {
    const seat = engine.seat(state);
    const action = seats[seat]!.choose(engine, state, randoms[seat]!);
    if (!engine.isLegal(state, action)) throw new Error(`${seats[seat]!.name} chose an illegal action, seed ${seed}`);
    engine.apply(state, action);
    actions++;
  }
  const totals = new Int32Array(engine.config.players);
  engine.totals(state, totals);
  return { totals: [...totals], rounds: state[ROUND]! + 1, capped: engine.phase(state) !== Phase.Over, actions };
}

/** Sums over one deal's rotations. Plain data, so that workers can send it. */
export interface DealResult {
  readonly seed: number;
  /** Of the first bot, per game: its share of the win, and its score minus the best other. */
  readonly share: number;
  readonly margin: number;
  readonly games: number;
  readonly capped: number;
  readonly rounds: number;
}

/** lineup.length is the player count; the first entry is the bot measured. */
export function playDeal(engine: Engine, lineup: readonly Bot[], seed: number, roundCap = ROUND_CAP): DealResult {
  const players = engine.config.players;
  let share = 0;
  let margin = 0;
  let capped = 0;
  let rounds = 0;
  for (let turn = 0; turn < players; turn++) {
    const seats = lineup.map((_, seat) => lineup[(seat - turn + players) % players]!);
    const game = playGame(engine, seats, seed, roundCap);
    const mine = game.totals[turn]!;
    const best = Math.max(...game.totals);
    if (mine === best) share += 1 / game.totals.filter((t) => t === best).length;
    margin += mine - Math.max(...game.totals.filter((_, seat) => seat !== turn));
    if (game.capped) capped++;
    rounds += game.rounds;
  }
  return { seed, share: share / players, margin: margin / players, games: players, capped, rounds: rounds / players };
}

export interface MatchResult {
  readonly deals: number;
  readonly games: number;
  readonly winShare: number;
  readonly winShareError: number;
  readonly margin: number;
  readonly marginError: number;
  readonly capped: number;
  readonly rounds: number;
}

export function summarise(results: readonly DealResult[]): MatchResult {
  const n = results.length;
  const mean = (f: (r: DealResult) => number) => results.reduce((sum, r) => sum + f(r), 0) / n;
  const error = (f: (r: DealResult) => number) => {
    const m = mean(f);
    return Math.sqrt(results.reduce((sum, r) => sum + (f(r) - m) ** 2, 0) / (n * Math.max(1, n - 1)));
  };
  return {
    deals: n,
    games: results.reduce((sum, r) => sum + r.games, 0),
    winShare: mean((r) => r.share),
    winShareError: error((r) => r.share),
    margin: mean((r) => r.margin),
    marginError: error((r) => r.margin),
    capped: results.reduce((sum, r) => sum + r.capped, 0),
    rounds: mean((r) => r.rounds),
  };
}

export function playMatch(engine: Engine, lineup: readonly Bot[], firstSeed: number, deals: number): MatchResult {
  return summarise(Array.from({ length: deals }, (_, i) => playDeal(engine, lineup, firstSeed + i)));
}
