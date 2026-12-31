/** Games as OpenSpiel's search sees them through bridge.cc: states are handles into a pool. */
import { createRandom, Phase, type Engine, type State } from '../../src/engine/index.ts';
import { SHELF, SLOTS } from '../../src/engine/layout.ts';
import type { SearchGame } from '../../src/search/index.ts';
import type { Guide } from './guide.ts';

export interface PoolGame {
  readonly players: number;
  clone(s: number): number;
  free(s: number): void;
  /** A copy in which everything the player to act cannot see is drawn again. */
  resample(s: number, seed: number): number;
  player(s: number): number;
  legal(s: number, out: Int32Array, at: number): number;
  apply(s: number, action: number): void;
  returns(s: number, out: Float64Array, at: number): void;
  rollout(s: number, seed: number, out: Float64Array, at: number): void;
  key(s: number, out: Int32Array, at: number): void;
}

class Pool<T> {
  readonly items: T[] = [];
  private readonly unused: number[] = [];
  private readonly create: () => T;
  constructor(create: () => T) {
    this.create = create;
  }
  take(): number {
    return this.unused.pop() ?? this.items.push(this.create()) - 1;
  }
  give(s: number): void {
    this.unused.push(s);
  }
  get inUse(): number {
    return this.items.length - this.unused.length;
  }
}

const mix = (h: number, v: number, k: number) => {
  h = Math.imul(h ^ v, k);
  return h ^ (h >>> 15);
};

interface Node {
  readonly state: State;
  /** What everybody has seen since the root of the search, hashed twice. */
  h1: number;
  h2: number;
  /** While tags are being chosen: who goes first in the search, and the choices so far, unknown to the others. */
  first: number;
  chosen: number;
  readonly tags: Int32Array;
}

/** `value` turns the final totals into rewards between -1 and 1. Without a guide: every move, random playouts. */
export function airtight(engine: Engine, value: (mine: number, bestOther: number) => number, guide?: Guide): PoolGame & {
  start(state: State, seat: number): number;
  inUse(): number;
} {
  const { players } = engine.config;
  const pool = new Pool<Node>(() => ({ state: engine.allocState(), h1: 0, h2: 0, first: 0, chosen: 0, tags: new Int32Array(4) }));
  const legal = new Int32Array(engine.maxActions);
  const totals = new Int32Array(players);
  const scratch = engine.allocState();
  const see = (n: Node, v: number) => {
    n.h1 = mix(n.h1, v, 0x21f0aaad);
    n.h2 = mix(n.h2, v, 0x735a2d97);
  };
  const seeShelf = (n: Node) => {
    for (let slot = 0; slot < SLOTS; slot++) see(n, n.state[SHELF + slot]!);
  };
  const score = (state: State, out: Float64Array, at: number) => {
    engine.totals(state, totals);
    for (let p = 0; p < players; p++) {
      let other = -Infinity;
      for (let q = 0; q < players; q++) if (q !== p) other = Math.max(other, totals[q]!);
      out[at + p] = value(totals[p]!, other);
    }
  };
  const commitTags = (state: State, tags: Int32Array) => {
    for (let seat = 0; seat < players; seat++) engine.apply(state, tags[seat]!);
  };

  const clone = (s: number) => {
    const from = pool.items[s]!;
    const c = pool.take();
    const to = pool.items[c]!;
    engine.copy(to.state, from.state);
    to.h1 = from.h1;
    to.h2 = from.h2;
    to.first = from.first;
    to.chosen = from.chosen;
    to.tags.set(from.tags);
    return c;
  };
  return {
    players,
    inUse: () => pool.inUse,
    /** For a tag decision, `state` must be the position before anyone tagged. */
    start(state, seat) {
      const s = pool.take();
      const n = pool.items[s]!;
      guide?.reset();
      engine.copy(n.state, state);
      n.h1 = n.h2 = 1;
      n.first = seat;
      n.chosen = 0;
      if (engine.phase(state) === Phase.Tags && engine.seat(state) !== 0) throw new Error('Tags were already chosen');
      return s;
    },
    clone,
    free: (s) => pool.give(s),
    resample(s, seed) {
      const c = clone(s);
      if (pool.items[c]!.chosen !== 0) throw new Error('A search starts before anyone else has tagged');
      engine.reshuffleUnseen(pool.items[c]!.state, createRandom(seed));
      return c;
    },
    player(s) {
      const n = pool.items[s]!;
      const phase = engine.phase(n.state);
      return phase === Phase.Over ? -1 : phase === Phase.Tags ? (n.first + n.chosen) % players : engine.seat(n.state);
    },
    legal(s, out, at) {
      const n = pool.items[s]!;
      if (guide) {
        const player = (n.first + n.chosen) % players;
        const kept = guide.legal(n.state, player, n.h1 === 1 && n.chosen === 0, out, at);
        if (kept >= 0) return kept;
      }
      const count = engine.legalActions(n.state, legal);
      for (let i = 0; i < count; i++) out[at + i] = legal[i]!;
      return count;
    },
    apply(s, action) {
      const n = pool.items[s]!;
      if (engine.phase(n.state) === Phase.Tags) {
        n.tags[(n.first + n.chosen) % players] = action;
        if (++n.chosen < players) return;
        n.chosen = 0;
        commitTags(n.state, n.tags);
        for (let seat = 0; seat < players; seat++) see(n, n.tags[seat]!);
        return;
      }
      engine.apply(n.state, action);
      see(n, action);
      if (engine.phase(n.state) === Phase.Tags) seeShelf(n);
    },
    returns: (s, out, at) => score(pool.items[s]!.state, out, at),
    rollout(s, seed, out, at) {
      const n = pool.items[s]!;
      const random = createRandom(seed);
      engine.copy(scratch, n.state);
      const leaf = guide?.options.leaf ?? 'playout';
      if (n.chosen > 0 && leaf !== 'now') {
        const tags = Int32Array.from(n.tags);
        for (let i = n.chosen; i < players; i++) tags[(n.first + i) % players] = engine.sampleAction(scratch, random);
        commitTags(scratch, tags);
      }
      if (leaf === 'playout') {
        while (engine.phase(scratch) !== Phase.Over) engine.apply(scratch, engine.sampleAction(scratch, random));
      } else if (leaf === 'round') guide!.playOn(scratch, random);
      if (engine.phase(scratch) === Phase.Over) score(scratch, out, at);
      else guide!.judge(scratch, out, at);
    },
    // The path is public except for tags not revealed yet; how many have been chosen is public too.
    key(s, out, at) {
      const n = pool.items[s]!;
      out[at] = mix(n.h1, n.chosen + 7, 0x2c1b3c6d);
      out[at + 1] = mix(n.h2, n.chosen + 7, 0x297a2d39);
    },
  };
}

/** One simultaneous choice with payoff[mine][theirs] for the first player and its negative for the second. */
export function matrixGame(payoff: readonly (readonly number[])[]): PoolGame & { start(): number } {
  const pool = new Pool<number[]>(() => []);
  const clone = (s: number) => {
    const c = pool.take();
    pool.items[c] = [...pool.items[s]!];
    return c;
  };
  const returns = (s: number, out: Float64Array, at: number) => {
    const [a, b] = pool.items[s]!;
    out[at] = payoff[a!]![b!]!;
    out[at + 1] = -out[at]!;
  };
  return {
    players: 2,
    start() {
      const s = pool.take();
      pool.items[s] = [];
      return s;
    },
    clone,
    free: (s) => pool.give(s),
    resample: (s) => clone(s),
    player: (s) => (pool.items[s]!.length === 2 ? -1 : pool.items[s]!.length),
    legal(_s, out, at) {
      payoff.forEach((_, i) => (out[at + i] = i));
      return payoff.length;
    },
    apply: (s, action) => void pool.items[s]!.push(action),
    returns,
    rollout(s, seed, out, at) {
      const c = clone(s);
      const random = createRandom(seed);
      while (pool.items[c]!.length < 2) pool.items[c]!.push(random(payoff.length));
      returns(c, out, at);
      pool.give(c);
    },
    key(s, out, at) {
      out[at] = pool.items[s]!.length;
      out[at + 1] = 0;
    },
  };
}

/** A pool game for our own tree in src/search, searched from the state `root`. */
export function forTree(game: PoolGame, root: number, maxActions: number): SearchGame {
  let now = game.clone(root);
  return {
    players: game.players,
    maxActions,
    restart(seed) {
      game.free(now);
      now = game.resample(root, seed);
    },
    player: () => game.player(now),
    legal: (out) => game.legal(now, out, 0),
    apply: (action) => game.apply(now, action),
    key: (out) => game.key(now, out, 0),
    returns: (out) => game.returns(now, out, 0),
    evaluate: (seed, out) => game.rollout(now, seed, out, 0),
  };
}
