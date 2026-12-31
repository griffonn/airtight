/**
 * Information-set MCTS (Cowling et al. 2012) over typed arrays. Move for move the same search as OpenSpiel's ISMCTSBot
 * with default settings, random numbers included; trials/openspiel-wasm/check.ts compares the two.
 */
import { createMersenne } from './mersenne.ts';
import { roomFor } from './room.ts';

/** A game as the search sees it: one line of play at a time, always from the root. */
export interface SearchGame {
  readonly players: number;
  /** The most legal actions a position can have. */
  readonly maxActions: number;
  /** Back to the root, with everything the player to act there cannot see drawn again. */
  restart(seed: number): void;
  /** Whose decision it is; -1 when the game is over. */
  player(): number;
  /** Writes the actions to consider and returns their number. They must depend on nothing the player cannot see. */
  legal(out: Int32Array): number;
  apply(action: number): void;
  /** Two words that are equal exactly when the player to act cannot tell two positions apart. */
  key(out: Int32Array): void;
  /** Rewards per player of a finished game, between -1 and 1. */
  returns(out: Float64Array): void;
  /** A guess at the rewards from here on. */
  evaluate(seed: number, out: Float64Array): void;
}

export interface SearchOptions {
  /** Visits of the root, those kept from the search before included. */
  simulations: number;
  c: number;
  seed: number;
  /** Stop when the most visited move can no longer be overtaken: the same move, but not the same shares. */
  decide?: boolean;
  /** Stop after this many milliseconds, whatever the number of simulations. Such a search is not repeatable. */
  ms?: number;
  /** Keep the tree of the search before. Its positions must have kept their keys. */
  reuse?: boolean;
  /**
   * How the root shares out the simulations. 'ucb' (default): as everywhere else in the tree. 'halving': equally among
   * the actions, dropping the worse half again and again until one is left; better at finding the best of a few actions.
   * Not with `ms`, and `decide` has no effect on it.
   */
  root?: 'ucb' | 'halving';
}

/** Actions with their share of the visits: the best one, then the most visited first. */
export type Policy = { action: number; visits: number; share: number }[];

export interface Tree {
  search(options: SearchOptions): Policy;
  /** Simulations the last search ran. */
  readonly ran: number;
}

const TIE = 0.00001; // as in OpenSpiel
const NEVER = -1;
/** How often to look whether the search may stop. */
const EVERY = 16;

export function createTree(game: SearchGame): Tree {
  const random = createMersenne();
  const evaluations = createMersenne();
  const legal = new Int32Array(game.maxActions);
  const shuffled = new Int32Array(game.maxActions);
  const key = new Int32Array(2);
  const rewards = new Float64Array(game.players);

  let nodes = 0;
  let key0 = new Int32Array(1 << 12);
  let key1 = new Int32Array(1 << 12);
  let mover = new Int32Array(1 << 12);
  let visits = new Int32Array(1 << 12); // NEVER, or the times the search has chosen an action here
  let first = new Int32Array(1 << 12); // of the edges; NEVER until they are needed
  let count = new Int32Array(1 << 12);
  let tried = new Int32Array(1 << 12);

  // A node's edges lie side by side in ascending order of their actions.
  let edges = 0;
  let action = new Int32Array(1 << 14);
  let chosen = new Int32Array(1 << 14);
  let sum = new Float64Array(1 << 14);
  /** sum / chosen and 1 / sqrt(chosen), kept so that comparing edges needs no division. */
  let mean = new Float64Array(1 << 14);
  let spread = new Float64Array(1 << 14);
  /** The i-th action as `legal` listed it is at this place in the order. */
  let listed = new Int32Array(1 << 14);

  let table = new Int32Array(1 << 13); // node + 1
  let path = new Int32Array(64);
  let movers = new Int32Array(64);
  let ran = 0;

  function clear(): void {
    nodes = edges = 0;
    table.fill(0);
  }

  const slotOf = (a: number, b: number) => (a ^ (b >>> 7)) & (table.length - 1);

  function growTable(): void {
    table = new Int32Array(2 * table.length);
    for (let node = 0; node < nodes; node++) {
      let slot = slotOf(key0[node]!, key1[node]!);
      while (table[slot] !== 0) slot = (slot + 1) & (table.length - 1);
      table[slot] = node + 1;
    }
  }

  /** The node of the game's position, made if it is new. */
  function find(player: number): number {
    game.key(key);
    const a = key[0]!;
    const b = key[1]!;
    let slot = slotOf(a, b);
    for (let entry = table[slot]!; entry !== 0; entry = table[slot]!) {
      const node = entry - 1;
      if (key0[node] === a && key1[node] === b && mover[node] === player) return node;
      slot = (slot + 1) & (table.length - 1);
    }
    const node = nodes++;
    if (node === visits.length) {
      key0 = roomFor(key0, nodes);
      key1 = roomFor(key1, nodes);
      mover = roomFor(mover, nodes);
      visits = roomFor(visits, nodes);
      first = roomFor(first, nodes);
      count = roomFor(count, nodes);
      tried = roomFor(tried, nodes);
    }
    key0[node] = a;
    key1[node] = b;
    mover[node] = player;
    visits[node] = first[node] = NEVER;
    count[node] = tried[node] = 0;
    table[slot] = nodes;
    if (2 * nodes > table.length) growTable();
    return node;
  }

  function addEdges(node: number): void {
    const n = game.legal(legal);
    const from = edges;
    edges += n;
    if (edges > action.length) {
      action = roomFor(action, edges);
      chosen = roomFor(chosen, edges);
      sum = roomFor(sum, edges);
      mean = roomFor(mean, edges);
      spread = roomFor(spread, edges);
      listed = roomFor(listed, edges);
    }
    const sorted = shuffled.subarray(0, n);
    sorted.set(legal.subarray(0, n));
    sorted.sort();
    for (let i = 0; i < n; i++) {
      action[from + i] = sorted[i]!;
      listed[from + i] = sorted.indexOf(legal[i]!);
      chosen[from + i] = sum[from + i] = 0;
    }
    first[node] = from;
    count[node] = n;
  }

  /** An untried action, each equally likely: the first one in a random order of all. */
  function expand(node: number): number {
    const from = first[node]!;
    const n = count[node]!;
    for (let i = 0; i < n; i++) shuffled[i] = listed[from + i]!;
    for (let i = 0; i < n; i++) {
      const j = i + (i < n - 1 ? random.swap(n - 1 - i) : 0);
      const edge = from + shuffled[j]!;
      if (chosen[edge] !== 0) {
        shuffled[j] = shuffled[i]!;
        continue;
      }
      // The rest of the order does not matter, but its random numbers have to be used up.
      for (let left = n - 2 - i; left > 0; left--) random.swap(left);
      tried[node]!++;
      return edge;
    }
    throw new Error('Nothing left to try');
  }

  function select(node: number, c: number): number {
    const from = first[node]!;
    const end = from + count[node]!;
    const log = Math.log(visits[node]!);
    const scale = c * Math.sqrt(log);
    let top = -Infinity;
    for (let e = from; e < end; e++) {
      const v = mean[e]! + scale * spread[e]!;
      if (v > top) top = v;
    }
    // Only edges close to the best need the exact comparison.
    const close = top - 2 * TIE;
    let ties = 0;
    let best = -Infinity;
    for (let e = from; e < end; e++) {
      if (mean[e]! + scale * spread[e]! < close) continue;
      shuffled[ties++] = e;
      best = Math.max(best, bound(e, c, log));
    }
    if (ties === 1) return shuffled[0]!;
    let kept = 0;
    for (let i = 0; i < ties; i++) if (bound(shuffled[i]!, c, log) > best - TIE) shuffled[kept++] = shuffled[i]!;
    return shuffled[kept === 1 ? 0 : random.below(kept)]!;
  }

  const bound = (edge: number, c: number, log: number) => sum[edge]! / chosen[edge]! + c * Math.sqrt(log / chosen[edge]!);

  /** `forced`: the edge to take at the root, or -1. */
  function simulate(c: number, forced = -1): void {
    const seed = random.bits();
    random.bits(); // the other half of the double OpenSpiel draws
    game.restart(seed);
    let depth = 0;
    for (;;) {
      const player = game.player();
      if (player < 0) {
        game.returns(rewards);
        break;
      }
      const node = find(player);
      if (visits[node] === NEVER) {
        visits[node] = 0;
        game.legal(legal); // unused, but the guide's lists depend on the position they are first asked for
        game.evaluate(evaluations.bits(), rewards);
        break;
      }
      if (first[node] === NEVER) addEdges(node);
      let edge = forced;
      if (depth > 0 || forced < 0) edge = tried[node] === count[node] ? select(node, c) : expand(node);
      else if (chosen[edge] === 0) tried[node]!++;
      visits[node]!++;
      chosen[edge]!++;
      if (depth === path.length) {
        path = roomFor(path, depth + 1);
        movers = roomFor(movers, depth + 1);
      }
      path[depth] = edge;
      movers[depth++] = player;
      game.apply(action[edge]!);
    }
    for (let d = 0; d < depth; d++) {
      const edge = path[d]!;
      const n = chosen[edge]!;
      sum[edge]! += rewards[movers[d]!]!;
      mean[edge] = sum[edge]! / n;
      spread[edge] = 1 / Math.sqrt(n);
    }
  }

  /** Sequential halving (Karnin et al. 2013). Returns the edge that is left. */
  function halve(root: number, simulations: number, c: number): number {
    if (visits[root] === NEVER) {
      simulate(c); // the first one only opens the node
      ran++;
    }
    if (first[root] === NEVER) addEdges(root);
    let left = Array.from({ length: count[root]! }, (_, i) => first[root]! + i);
    let budget = simulations - visits[root]!;
    for (let halvings = Math.ceil(Math.log2(left.length)); halvings > 0; halvings--) {
      const each = Math.max(1, Math.floor(budget / halvings / left.length));
      for (let i = 0; i < each; i++) for (const edge of left) simulate(c, edge);
      budget -= each * left.length;
      ran += each * left.length;
      left.sort((a, b) => mean[b]! - mean[a]! || a - b);
      left = left.slice(0, Math.ceil(left.length / 2));
    }
    return left[0]!;
  }

  /** Whether the most visited action of the root stays so for `left` more simulations. */
  function decided(root: number, left: number): boolean {
    if (tried[root] !== count[root] && count[root]! > 0) return false;
    let most = 0;
    let second = 0;
    for (let e = first[root]!, end = e + count[root]!; e < end; e++) {
      const n = chosen[e]!;
      if (n > most) [second, most] = [most, n];
      else if (n > second) second = n;
    }
    return most - second > left;
  }

  function policy(root: number, winner = -1): Policy {
    const result: Policy = [];
    for (let e = first[root]!, end = e + count[root]!; e < end; e++) {
      result.push({ action: action[e]!, visits: chosen[e]!, share: chosen[e]! / visits[root]! });
    }
    const wins = (p: { action: number }) => (winner >= 0 && p.action === action[winner] ? 1 : 0);
    return result.sort((a, b) => wins(b) - wins(a) || b.visits - a.visits || a.action - b.action);
  }

  return {
    get ran() {
      return ran;
    },
    search({ simulations, c, seed, decide = false, ms = 0, reuse = false, root: how = 'ucb' }) {
      ran = 0;
      if (!reuse) clear();
      random.seed(seed);
      evaluations.seed(seed);
      game.restart(0);
      if (game.legal(legal) === 1) return [{ action: legal[0]!, visits: 0, share: 1 }];
      const root = find(game.player());
      if (how === 'halving' && ms === 0) return policy(root, halve(root, simulations, c));
      const until = ms > 0 ? performance.now() + ms : Infinity;
      for (let done = visits[root]! + 1; ms > 0 || done < simulations; done++) {
        if (done % EVERY === 0 && visits[root]! > 0) {
          if (decide && ms === 0 && decided(root, simulations - done)) break;
          if (ms > 0 && performance.now() >= until) break;
        }
        simulate(c);
        ran++;
      }
      return policy(root);
    },
  };
}
