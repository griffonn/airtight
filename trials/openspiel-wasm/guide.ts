/**
 * What makes the search stronger than plain IS-MCTS, all on our side of the bridge: fewer moves per node, and leaves
 * judged by the bots' position estimate after a cheap end of the round instead of random play to the end of the game.
 * Everything here reads only what the player to act can see (never the deck), as OpenSpiel requires of legal moves.
 */
import { contextOf } from '../../src/bots/bot.ts';
import { createEstimate } from '../../src/bots/estimate.ts';
import { actionOfTags } from '../../src/bots/tags/policy.ts';
import { weightsFor } from '../../src/bots/weights.ts';
import {
  ActionKind, actionKind, actionSlot, END_TURN, Phase, SCAVENGE, stake, type Engine, type Random, type State,
} from '../../src/engine/index.ts';
import { pieceCount, pieceOrientation, pieceShape, pieceX, pieceY } from '../../src/engine/geometry/station.ts';
import {
  ACTED, ACTIONS_LEFT, AGE, COINS, CONTRACT, DECK, DEMAND, FREE_TUBES, LAST_ROUND, playerAt, ROUND, SHELF, SLOTS,
  STATION, TAGS, TUBE_BOUGHT,
} from '../../src/engine/layout.ts';

export interface GuideOptions {
  /** Placements kept per room, best by the estimate. 0: all. */
  keep: number;
  /** Tube placements kept. Only with keep > 0. */
  tubes: number;
  /** Tag orders below the root: all 120, or the 20 places of the 5 and the 1. */
  tags: 'all' | 'pairs';
  /** The same for the root. */
  rootTags: 'all' | 'pairs';
  /** 'playout': random to the end. 'now': estimate at once. 'round': estimate after a cheap end of the round. */
  leaf: 'playout' | 'now' | 'round';
  /** Further whole rounds played cheaply before judging, with random tags. */
  rounds: number;
  /** If the cheap play arrives at the last round, play that too: the estimate knows nothing about it. */
  finish: boolean;
  /** A lead of this many estimated points is worth tanh(1). */
  scale: number;
}

export interface Guide {
  readonly options: GuideOptions;
  /** To be called before each search. */
  reset(): void;
  /** Writes the moves to consider and returns their number, or -1 for all legal moves. */
  legal(state: State, player: number, root: boolean, out: Int32Array, at: number): number;
  /** Plays on from a state in which nobody is half way through tagging. */
  playOn(state: State, random: Random): void;
  /** Rewards from the estimate, for a game not over. */
  judge(state: State, out: Float64Array, at: number): void;
}

const SLOT_BITS = 7 << 3;

export function createGuide(engine: Engine, options: GuideOptions): Guide {
  const context = contextOf(engine);
  const { rules } = context;
  const { config, players } = rules;
  const estimate = createEstimate(rules, weightsFor(players));
  const rivalWeight = estimate.weights.rival;
  const list = new Int32Array(engine.maxActions);
  const after = engine.allocState();
  const gains = new Int32Array(players);
  /** Best placements of a module (or of the tubes) on a station. */
  const cache = new Map<number, Int32Array>();
  const NONE = new Int32Array(0);

  function stationKey(s: State, seat: number, what: number): number {
    const station = playerAt(rules, seat) + STATION;
    let a = what + 100;
    let b = seat + 1;
    const add = (v: number) => {
      a = Math.imul(a ^ v, 0x21f0aaad);
      a ^= a >>> 15;
      b = Math.imul(b ^ v, 0x735a2d97);
      b ^= b >>> 15;
    };
    for (let i = 0, n = pieceCount(s, station); i < n; i++) {
      add(pieceShape(s, station, i) | (pieceOrientation(s, station, i) << 16) | (pieceX(s, station, i) << 19)
        | (pieceY(s, station, i) << 24));
    }
    for (let i = CONTRACT; i < DECK; i++) if (i < CONTRACT + 3 || i >= DEMAND) add(s[i]!);
    return (a >>> 0) * 0x100000 + (b >>> 12);
  }

  /** `what` is a shelf slot, or -1 for the tubes. The state must allow such a placement if one fits. */
  function best(s: State, what: number, count: number): Int32Array {
    const seat = engine.seat(s);
    const key = stationKey(s, seat, what < 0 ? -1 : s[SHELF + what]!);
    let found = cache.get(key);
    if (!found) {
      const top: number[] = [];
      const worth: number[] = [];
      for (let i = 0, n = engine.legalActions(s, list); i < n; i++) {
        const action = list[i]!;
        const kind = actionKind(action);
        if (what < 0 ? kind !== ActionKind.Tube : kind !== ActionKind.Buy || actionSlot(action) !== what) continue;
        engine.copy(after, s);
        engine.apply(after, action);
        const v = estimate.value(after, seat);
        let at = top.length;
        while (at > 0 && worth[at - 1]! < v) at--;
        if (at >= count) continue;
        top.splice(at, 0, what < 0 ? action : action & ~SLOT_BITS);
        worth.splice(at, 0, v);
        if (top.length > count) {
          top.pop();
          worth.pop();
        }
      }
      found = top.length ? Int32Array.from(top) : NONE;
      cache.set(key, found);
    }
    return found;
  }

  function affords(s: State, seat: number, slot: number): boolean {
    stake.settle(s, TAGS, players, seat, slot, gains);
    return s[playerAt(rules, seat) + COINS]! + gains[seat]! + config.bountyPerRound * s[AGE + slot]! >= 0;
  }

  const mayTube = (s: State, seat: number) => {
    const player = playerAt(rules, seat);
    if (s[player + FREE_TUBES]! > 0) return true;
    return s[TUBE_BOUGHT] === 0 && s[player + COINS]! >= config.tubeCost && (!config.tubeTakesAction || s[ACTIONS_LEFT]! > 0);
  };

  function margin(s: State, seat: number): number {
    let rival = -Infinity;
    for (let other = 0; other < players; other++) if (other !== seat) rival = Math.max(rival, estimate.value(s, other));
    return estimate.value(s, seat) - rivalWeight * rival;
  }

  /** The best of: a room in its best spot, scavenging, a bought tube if that takes the action. Then one tube if it helps; end. */
  function cheapTurn(s: State): void {
    const seat = engine.seat(s);
    while (s[ACTIONS_LEFT]! > 0) {
      engine.copy(after, s);
      engine.apply(after, SCAVENGE);
      let choice = SCAVENGE;
      let top = margin(after, seat);
      for (let slot = 0; slot < SLOTS; slot++) {
        if (s[SHELF + slot]! < 0 || !affords(s, seat, slot)) continue;
        const spots = best(s, slot, Math.max(1, options.keep));
        if (spots.length === 0) continue;
        const action = spots[0]! | (slot << 3);
        engine.copy(after, s);
        engine.apply(after, action);
        const v = margin(after, seat);
        if (v > top) [top, choice] = [v, action];
      }
      if (config.tubeTakesAction && s[playerAt(rules, seat) + FREE_TUBES] === 0 && mayTube(s, seat)) {
        const spots = best(s, -1, Math.max(1, options.tubes));
        if (spots.length > 0) {
          engine.copy(after, s);
          engine.apply(after, spots[0]!);
          if (margin(after, seat) > top) choice = spots[0]!;
        }
      }
      engine.apply(s, choice);
    }
    if (mayTube(s, seat)) {
      const spots = best(s, -1, Math.max(1, options.tubes));
      if (spots.length > 0) {
        engine.copy(after, s);
        engine.apply(after, spots[0]!);
        if (estimate.value(after, seat) > estimate.value(s, seat)) engine.apply(s, spots[0]!);
      }
    }
    engine.apply(s, END_TURN);
  }

  const turns = (s: State) => {
    while (engine.phase(s) === Phase.Turn) cheapTurn(s);
  };

  /** The 20 places of the 5 and the 1; the middle tags in an order fixed by what is public. */
  function pairs(s: State, player: number, out: Int32Array, at: number): number {
    const order = [0, 1, 2, 3, 4].map((slot) =>
      Math.imul((s[SHELF + slot]! + 2) * 64 + s[AGE + slot]! * 8 + slot + 512 * player + 4096 * s[ROUND]!, 0x21f0aaad) >>> 0);
    const tags = [0, 0, 0, 0, 0];
    let n = 0;
    for (let five = 0; five < SLOTS; five++) {
      for (let one = 0; one < SLOTS; one++) {
        if (one === five) continue;
        const rest = [0, 1, 2, 3, 4].filter((slot) => slot !== five && slot !== one).sort((a, b) => order[a]! - order[b]!);
        rest.forEach((slot, i) => (tags[slot] = 4 - i));
        tags[five] = 5;
        tags[one] = 1;
        out[at + n++] = actionOfTags(tags);
      }
    }
    return n;
  }

  return {
    options,
    reset: () => cache.clear(),
    legal(s, player, root, out, at) {
      const phase = engine.phase(s);
      if (phase === Phase.Tags) return (root ? options.rootTags : options.tags) === 'pairs' ? pairs(s, player, out, at) : -1;
      if (phase !== Phase.Turn || options.keep === 0) return -1;
      const seat = engine.seat(s);
      let n = 0;
      if (s[ACTIONS_LEFT]! > 0) {
        out[at + n++] = SCAVENGE;
        for (let slot = 0; slot < SLOTS; slot++) {
          if (s[SHELF + slot]! < 0 || !affords(s, seat, slot)) continue;
          for (const action of best(s, slot, options.keep)) out[at + n++] = action | (slot << 3);
        }
      }
      if (options.tubes > 0 && mayTube(s, seat)) {
        for (const action of best(s, -1, options.tubes)) out[at + n++] = action;
      }
      if (s[ACTED]) out[at + n++] = END_TURN;
      return n;
    },
    playOn(s, random) {
      // A position at the start of a round is already the end of the one before it.
      turns(s);
      for (let i = 0; i < options.rounds || (options.finish && s[LAST_ROUND]); i++) {
        if (engine.phase(s) !== Phase.Tags) break;
        for (let seat = 0; seat < players; seat++) engine.apply(s, engine.sampleAction(s, random));
        turns(s);
      }
    },
    judge(s, out, at) {
      for (let seat = 0; seat < players; seat++) {
        let rival = -Infinity;
        for (let other = 0; other < players; other++) if (other !== seat) rival = Math.max(rival, estimate.value(s, other));
        out[at + seat] = Math.tanh((estimate.value(s, seat) - rival) / options.scale);
      }
    },
  };
}
