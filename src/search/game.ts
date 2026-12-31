/**
 * Airtight as the search sees it: few moves per position, and leaves judged by the bots' estimate after a cheap end of
 * the round and one more round. Nothing here reads the deck or tags that are not revealed yet.
 */
import type { Estimate } from '../bots/estimate.ts';
import { reshuffleUnseenDeck } from '../engine/deal.ts';
import { applyAction } from '../engine/engine.ts';
import { createRandom, END_TURN, Phase, SCAVENGE, type Action, type Random, type State } from '../engine/index.ts';
import {
  ACTED, ACTIONS_LEFT, createRules, FREE_TUBES, LAST_ROUND, PHASE, playerAt, SEAT, SHELF, SLOTS, type Rules,
} from '../engine/layout.ts';
import { legalTags, sampleTags } from '../engine/tags.ts';
import { mayBuy, mayPlaceTube } from '../engine/turn.ts';
import { COMPACT_PLAYER, createBoards } from './boards.ts';
import type { SearchGame } from './tree.ts';

export interface Guide {
  /** Placements considered per room and for the tubes, best by the estimate. */
  keep: number;
  tubes: number;
  /** Whole rounds played cheaply, with random tags, before a leaf is judged. */
  rounds: number;
  /** If the cheap play arrives at the last round, play that too: the estimate knows nothing about it. */
  finish: boolean;
  /** A lead of this many estimated points is worth tanh(1). */
  scale: number;
}

export interface Airtight extends SearchGame {
  /** Sets the root. For a tag decision this must be the position before anyone tagged, and `seat` whoever decides. */
  start(state: State, seat: number): void;
  /** Moves the root on by an action the search has considered there. Positions keep their keys. */
  advance(action: Action): void;
}

const KEY1 = 0x21f0aaad;
const KEY2 = 0x735a2d97;
const mix = (h: number, v: number, k: number) => {
  h = Math.imul(h ^ v, k);
  return h ^ (h >>> 15);
};

/** `reward` turns the final totals into rewards between -1 and 1. */
export function createAirtight(
  rules: Rules, estimate: Estimate, guide: Guide, reward: (mine: number, bestOther: number) => number,
): Airtight {
  const { players } = rules;
  const compact = createRules(rules.config, rules.pricing, COMPACT_PLAYER);
  const boards = createBoards(rules, compact, estimate, { modules: guide.keep, tubes: guide.tubes });
  const { rival: rivalWeight } = estimate.weights;

  const root = new Int32Array(compact.stateSize);
  const now = new Int32Array(compact.stateSize);
  const leaf = new Int32Array(compact.stateSize);
  const after = new Int32Array(compact.stateSize);
  const values = new Float64Array(players);

  /** What everybody has seen since the root, hashed twice. */
  let h1 = 0;
  let h2 = 0;
  let root1 = 1;
  let root2 = 1;
  /** While tags are being chosen: who goes first in the search, and the choices so far, unknown to the others. */
  let first = 0;
  let chosen = 0;
  const tags = new Int32Array(players);

  const see = (v: number) => {
    h1 = mix(h1, v, KEY1);
    h2 = mix(h2, v, KEY2);
  };
  const apply = (s: State, action: Action) => applyAction(compact, s, action, boards.put);

  function bestRival(seat: number): number {
    let best = -Infinity;
    for (let other = 0; other < players; other++) if (other !== seat) best = Math.max(best, values[other]!);
    return best;
  }

  /** How good the position after an action is for the player who took it. */
  function worthOf(s: State, seat: number, action: Action): number {
    after.set(s);
    apply(after, action);
    boards.values(after, values);
    return values[seat]! - rivalWeight * bestRival(seat);
  }

  /** The best of: a room in its best spot, scavenging, a bought tube if that takes the action. Then one tube if it helps; end. */
  function cheapTurn(s: State): void {
    const seat = s[SEAT]!;
    const player = playerAt(compact, seat);
    while (s[ACTIONS_LEFT]! > 0) {
      let choice: Action = SCAVENGE;
      let top = worthOf(s, seat, SCAVENGE);
      for (let slot = 0; slot < SLOTS; slot++) {
        if (!mayBuy(compact, s, player, slot)) continue;
        const list = boards.best(s, slot);
        if (boards.length(list) === 0) continue;
        const action = boards.action(list, 0) | (slot << 3);
        const worth = worthOf(s, seat, action);
        if (worth > top) {
          top = worth;
          choice = action;
        }
      }
      if (compact.config.tubeTakesAction && s[player + FREE_TUBES] === 0 && mayPlaceTube(compact, s, player)) {
        const list = boards.best(s, -1);
        if (boards.length(list) > 0 && worthOf(s, seat, boards.action(list, 0)) > top) choice = boards.action(list, 0);
      }
      apply(s, choice);
    }
    if (mayPlaceTube(compact, s, player)) {
      const list = boards.best(s, -1);
      if (boards.length(list) > 0) {
        after.set(s);
        apply(after, boards.action(list, 0));
        boards.values(s, values);
        const without = values[seat]!;
        boards.values(after, values);
        if (values[seat]! > without) s.set(after);
      }
    }
    apply(s, END_TURN);
  }

  function cheapRound(s: State): void {
    while (s[PHASE] === Phase.Turn) cheapTurn(s);
  }

  function revealTags(s: State, random: Random | null): void {
    for (let i = chosen; i < players; i++) tags[(first + i) % players] = sampleTags(random!);
    for (let seat = 0; seat < players; seat++) apply(s, tags[seat]!);
  }

  /** Rewards from the final score, or from the estimate if the game is not over. */
  function judge(s: State, out: Float64Array): void {
    boards.values(s, values); // after the last round, the estimate is the score
    for (let seat = 0; seat < players; seat++) {
      const rival = bestRival(seat);
      out[seat] = s[PHASE] === Phase.Over ? reward(values[seat]!, rival) : Math.tanh((values[seat]! - rival) / guide.scale);
    }
  }

  return {
    players,
    maxActions: 120 + SLOTS * guide.keep + guide.tubes + 2,

    start(state, seat) {
      if (state[PHASE] === Phase.Tags && state[SEAT] !== 0) throw new Error('Tags were already chosen');
      boards.reset(state, root);
      root1 = root2 = 1;
      first = seat;
    },
    advance(action) {
      apply(root, action);
      root1 = mix(root1, action, KEY1);
      root2 = mix(root2, action, KEY2);
    },
    restart(seed) {
      now.set(root);
      reshuffleUnseenDeck(compact, now, createRandom(seed));
      h1 = root1;
      h2 = root2;
      chosen = 0;
    },
    player: () => (now[PHASE] === Phase.Over ? -1 : now[PHASE] === Phase.Tags ? (first + chosen) % players : now[SEAT]!),

    legal(out) {
      if (now[PHASE] === Phase.Tags) return legalTags(out);
      const player = playerAt(compact, now[SEAT]!);
      let n = 0;
      if (now[ACTIONS_LEFT]! > 0) {
        out[n++] = SCAVENGE;
        for (let slot = 0; slot < SLOTS; slot++) {
          if (!mayBuy(compact, now, player, slot)) continue;
          const list = boards.best(now, slot);
          for (let i = 0; i < boards.length(list); i++) out[n++] = boards.action(list, i) | (slot << 3);
        }
      }
      if (guide.tubes > 0 && mayPlaceTube(compact, now, player)) {
        const list = boards.best(now, -1);
        for (let i = 0; i < boards.length(list); i++) out[n++] = boards.action(list, i);
      }
      if (now[ACTED]) out[n++] = END_TURN;
      return n;
    },

    apply(action) {
      if (now[PHASE] === Phase.Tags) {
        tags[(first + chosen) % players] = action;
        if (++chosen < players) return;
        revealTags(now, null);
        chosen = 0;
        for (let seat = 0; seat < players; seat++) see(tags[seat]!);
        return;
      }
      apply(now, action);
      see(action);
      if (now[PHASE] === Phase.Tags) for (let slot = 0; slot < SLOTS; slot++) see(now[SHELF + slot]!);
    },

    // The path is public except for tags not revealed yet; how many have been chosen is public too.
    key(out) {
      out[0] = mix(h1, chosen + 7, 0x2c1b3c6d);
      out[1] = mix(h2, chosen + 7, 0x297a2d39);
    },

    returns: (out) => judge(now, out),

    evaluate(seed, out) {
      const random = createRandom(seed);
      leaf.set(now);
      if (chosen > 0) revealTags(leaf, random);
      cheapRound(leaf);
      for (let i = 0; i < guide.rounds || (guide.finish && leaf[LAST_ROUND]); i++) {
        if (leaf[PHASE] !== Phase.Tags) break;
        for (let seat = 0; seat < players; seat++) apply(leaf, sampleTags(random));
        cheapRound(leaf);
      }
      judge(leaf, out);
    },
  };
}
