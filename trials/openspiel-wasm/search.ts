/** Loads the WASM build and wraps its one function. */
import type { PoolGame } from './games.ts';

export interface SearchOptions {
  simulations: number;
  c: number;
  seed: number;
  /** Use OpenSpiel's own random playouts instead of the game's. */
  plainRollouts?: boolean;
}
export type Policy = { action: number; share: number }[];
export type Search = (game: PoolGame, root: number, options: SearchOptions) => Policy;

const MAX = 1 << 16;

/** `load` is the default export of the generated search.mjs. */
export async function createSearch(load: (module: object) => Promise<any>): Promise<Search> {
  const holder: { game: PoolGame | null } = { game: null };
  const module = await load(holder);
  const actions: number = module._malloc(4 * MAX);
  const shares: number = module._malloc(8 * MAX);
  return (game, root, { simulations, c, seed, plainRollouts }) => {
    module.game = game;
    const n: number = module._search(root, game.players, simulations, c, seed, plainRollouts ? 1 : 0, actions, shares);
    return Array.from({ length: n }, (_, i) => ({
      action: module.HEAP32[(actions >> 2) + i], share: module.HEAPF64[(shares >> 3) + i],
    })).sort((a, b) => b.share - a.share || a.action - b.action);
  };
}
