/** Everything derived from the config, built once per engine, plus the engine's scratch buffers. */
import { deckSize } from './deal.ts';
import { buildOrientations, type Orientations } from './geometry/orientations.ts';
import { createRows, type Rows } from './geometry/search.ts';
import { G_ORDER, PLAYER_WORDS } from './layout.ts';
import { pricingRule, type PricingRule } from './pricing/index.ts';
import type { Config, Shape } from './types.ts';

/** Shape ids in the orientation tables. */
export const HUB_SHAPE = 0;
export const TUBE_SHAPE = 1; // + TubeShape
export const MODULE_SHAPE = 4; // + module index

export const TUBE_SHAPES = 3;

const HUB: Shape = {
  cells: [[0, 0], [1, 0], [0, 1], [1, 1]],
  hatches: [[0, 0, 3], [1, 0, 0], [1, 1, 1], [0, 1, 2]],
};
const TUBES: readonly Shape[] = [
  { cells: [[0, 0]], hatches: [[0, 0, 0], [0, 0, 1], [0, 0, 2], [0, 0, 3]] },
  { cells: [[0, 0], [1, 0], [2, 0]], hatches: [[0, 0, 3], [1, 0, 0], [2, 0, 1]] },
  { cells: [[0, 0], [1, 0], [0, 1]], hatches: [[1, 0, 1], [0, 1, 2]] },
];

export interface Context {
  readonly config: Config;
  readonly rule: PricingRule;
  readonly orientations: Orientations;
  readonly deckSize: number;
  /** Offset of each player's block in the state. */
  readonly playerBase: readonly number[];
  readonly stateWords: number;
  readonly moduleType: Int32Array;
  readonly modulePoints: Int32Array;
  /** The type each module names, or -1, and what one such neighbour scores. */
  readonly namedType: Int32Array;
  readonly namedScore: Int32Array;
  readonly moduleHatches: Int32Array;
  readonly rows: Rows;
  readonly sealed: Int32Array;
  /** Scratch for debt checks: open cells of each debtor module, four slots apiece. */
  readonly open: Int32Array[];
  readonly openCount: Int32Array;
  readonly openDebt: Int32Array;
  readonly openMask: Int32Array;
}

export function createContext(source: Config): Context {
  // A private frozen copy: the tables below would silently go stale if the caller edited the config.
  const config: Config = Object.freeze({ ...source, modules: Object.freeze([...source.modules]) });
  const { modules, players } = config;
  const size = deckSize(config);
  const playerBase = Array.from({ length: players }, (_, p) => G_ORDER + size + p * PLAYER_WORDS);
  return {
    config,
    rule: pricingRule(config),
    orientations: buildOrientations([HUB, ...TUBES, ...modules]),
    deckSize: size,
    playerBase,
    stateWords: G_ORDER + size + players * PLAYER_WORDS,
    moduleType: Int32Array.from(modules, (m) => m.type),
    modulePoints: Int32Array.from(modules, (m) => m.points),
    namedType: Int32Array.from(modules, (m) => m.names?.type ?? -1),
    namedScore: Int32Array.from(modules, (m) => (m.names?.sign ?? 0) * config.neighbourPoints),
    moduleHatches: Int32Array.from(modules, (m) => m.hatches.length),
    // Five shelf slots and three tubes, eight orientations each, at most 36 rows apiece.
    rows: createRows(8 * 8 * 36),
    sealed: new Int32Array(8),
    open: Array.from({ length: 64 }, () => new Int32Array(4)),
    openCount: new Int32Array(64),
    openDebt: new Int32Array(64),
    openMask: new Int32Array(64),
  };
}
