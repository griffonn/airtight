/**
 * The contract between the engine, the test reference model, the bots and the UI.
 * Rules: docs/rules/v1.md. Change this file only together with every consumer.
 */

/** Hatch sides. y grows downward. */
export const Side = { N: 0, E: 1, S: 2, W: 3 } as const;
export type Side = 0 | 1 | 2 | 3;

export const ModuleType = { Quarters: 0, Garden: 1, Tank: 2, Engine: 3, Reactor: 4 } as const;
export type ModuleType = 0 | 1 | 2 | 3 | 4;

export const TubeShape = { Crossing: 0, Long: 1, Elbow: 2 } as const;
export type TubeShape = 0 | 1 | 2;

export const Contract = { OneOfEach: 0, Birds: 1, HoldYourBreath: 2, Circles: 3, GroupHug: 4 } as const;
export type Contract = 0 | 1 | 2 | 3 | 4;

/** Cells and hatches in the base orientation, normalised so the smallest x and y are 0. */
export interface Shape {
  readonly cells: readonly (readonly [x: number, y: number])[];
  readonly hatches: readonly (readonly [x: number, y: number, side: Side])[];
  /** The side an engine fires from: the cells directly behind it on that side stay empty for good. */
  readonly exhaust?: Side;
}

export interface ModuleDef extends Shape {
  readonly name: string;
  readonly type: ModuleType;
  readonly points: number;
  readonly icons: Icons | null;
}

/** A module scores `points` for each other module of one of the `types` that it touches, or is linked to. */
export interface Icons {
  readonly points: number;
  /** Link: hatch to hatch, directly or through any chain of tubes and the hub. Touch: sharing a cell edge. */
  readonly by: 'link' | 'touch';
  readonly types: readonly ModuleType[];
}

/**
 * The seam for game modes: how the revealed tags turn into payments. A mode is one object implementing this, passed to
 * createEngine. The rest of the engine must not know which rule is active.
 */
export interface PricingRule {
  /** Must equal Config.mode, so replays and results name the mode they used. */
  readonly id: string;
  /**
   * Writes into `out[seat]` the coins each seat gains (negative: pays) because of the tags when `buyer` buys `slot`.
   * `tags[offset + seat * 5 + slot]` is a seat's tag. The bank takes the difference. The bounty is not included: the engine
   * adds it for the buyer. Must not allocate.
   */
  settle(tags: Int32Array, offset: number, players: number, buyer: number, slot: number, out: Int32Array): void;
}

/** Plain data: safe to store and to send to workers. */
export interface Config {
  readonly players: 2 | 3 | 4;
  readonly modules: readonly ModuleDef[];
  /** PricingRule.id. */
  readonly mode: string;
  /** Coins the bank pays the buyer per round a module was left on the shelf. */
  readonly bountyPerRound: number;
  /** X: modules in the deck per player, beyond the first five on the shelf. */
  readonly deckPerPlayer: number;
  readonly startCoins: number;
  readonly scavengeCoins: number;
  readonly tubeCost: number;
  /** Whether buying a tube takes an action, like a purchase or scavenging. Free tubes never do. */
  readonly tubeTakesAction: boolean;
  readonly engineCoinsPerExhaustCell: number;
  readonly contractFirst: number;
  readonly contractLater: number;
  readonly demandPoints: number;
  /** Coins per point at the end; 0 means coins score nothing. */
  readonly coinsPerPoint: number;
}

/** Everything random about a game. Bots and pricing rules can be compared on identical deals. */
export interface Deal {
  /** Indices into Config.modules, 5 + deckPerPlayer * players long. The first five fill slots 0–4. */
  readonly order: readonly number[];
  readonly contracts: readonly Contract[]; // three, distinct
  readonly demand: readonly ModuleType[]; // two, distinct
  /** Goes first in the first round, which runs clockwise from here. */
  readonly startSeat: number;
}

/**
 * An action is one unsigned 32-bit integer:
 *   bits 0–2  kind (ActionKind)
 *   Tags:                 bits 3–9 permutation index 0–119 in lexicographic order of (tag of slot 0, …, tag of slot 4),
 *                         index 0 = 1,2,3,4,5 and index 119 = 5,4,3,2,1
 *   Buy / Tube:           bits 3–5 shelf slot / tube shape, bits 6–8 orientation,
 *                         bits 9–13 x, bits 14–18 y
 * x, y: torus coordinates (0–31) of the top-left corner of the oriented piece's bounding box. The hub's is (15, 15).
 *
 * Orientation t (0–7): if t >= 4, first mirror left-right (x -> w-1-x, E<->W); then rotate clockwise (t & 3) times, each
 * (x, y) -> (h-1-y, x) with side -> (side + 1) % 4. Orientations giving identical cells AND hatches are duplicates; only
 * the lowest such t is legal.
 *
 * In the tag phase players act in seat order 0..n-1; tags stay hidden from others until all have acted.
 */
export const ActionKind = { Tags: 0, Buy: 1, Tube: 2, Scavenge: 3, EndTurn: 4 } as const;
export type ActionKind = 0 | 1 | 2 | 3 | 4;
export type Action = number;

export const Phase = { Tags: 0, Turn: 1, Over: 2 } as const;
export type Phase = 0 | 1 | 2;

export interface PieceView {
  readonly kind: 'hub' | 'tube' | 'module';
  /** Index into Config.modules, a TubeShape, or 0 for the hub. */
  readonly def: number;
  readonly orientation: number;
  readonly x: number;
  readonly y: number;
  /** Modules only; false otherwise. */
  readonly airtight: boolean;
}

export interface PlayerView {
  readonly coins: number;
  readonly freeTubes: number;
  /** On all gardens together. */
  readonly tomatoes: number;
  /** In placement order; pieces[0] is the hub. */
  readonly pieces: readonly PieceView[];
  /** Points from contracts, per entry of Deal.contracts; 0 if not completed. */
  readonly contractPoints: readonly number[];
}

/**
 * A complete snapshot in plain objects, for the UI, tests and logs. Never used in hot loops.
 * When the game is over: round, startSeat and order stay those of the last round played, actionsLeft is 0, mayEndTurn and
 * tubeBought are false, and the shelf keeps its unsold modules with their age already increased.
 */
export interface GameView {
  readonly phase: Phase;
  /** 0-based. */
  readonly round: number;
  /** The deck is empty. */
  readonly lastRound: boolean;
  /** Goes first this round: order[0]. */
  readonly startSeat: number;
  /** The seats in this round's turn order, fixed when the round starts. Tags are chosen in seat order, not this one. */
  readonly order: readonly number[];
  /** Whose decision it is; -1 when over. */
  readonly seat: number;
  /** Actions still available this turn; 0 outside the turn phase. */
  readonly actionsLeft: number;
  /** Whether EndTurn is legal now. */
  readonly mayEndTurn: boolean;
  readonly tubeBought: boolean;
  readonly shelf: readonly ({ readonly module: number; readonly age: number } | null)[];
  readonly deckLeft: number;
  /** tags[seat][slot]; null for a seat that has not tagged this round. Kept until the round ends; all null when over. */
  readonly tags: readonly (readonly number[] | null)[];
  readonly players: readonly PlayerView[];
}

export interface ScoreBreakdown {
  readonly printed: number;
  readonly neighbours: number;
  readonly blocked: number; // zero or negative
  readonly quarters: number;
  readonly gardens: number;
  readonly contracts: number;
  readonly demand: number;
  readonly coins: number;
  readonly total: number;
}

/** What the test reference model implements, in the most obvious way possible. */
export interface ReferenceGame {
  view(): GameView;
  /** All legal actions, ascending. */
  legalActions(): Action[];
  apply(action: Action): void;
  /** The score if the game ended now. */
  scores(): ScoreBreakdown[];
}
export type CreateReferenceGame = (config: Config, deal: Deal) => ReferenceGame;

/** Opaque flat game state. Copy with Engine.copy. */
export type State = Int32Array;

export interface Engine {
  readonly config: Config;
  allocState(): State;
  newGame(state: State, deal: Deal): void;
  phase(state: State): Phase;
  /** Whose decision it is; -1 when over. */
  seat(state: State): number;
  /** Writes all legal actions, ascending, and returns how many. `out` must hold Engine.maxActions. */
  legalActions(state: State, out: Int32Array): number;
  readonly maxActions: number;
  /** One uniformly random legal action, without building the list where that is faster. `random(n)` is uniform in 0..n-1. */
  sampleAction(state: State, random: (n: number) => number): Action;
  /** Applies a legal action. Behaviour for illegal actions is undefined; use isLegal at trust boundaries. */
  apply(state: State, action: Action): void;
  isLegal(state: State, action: Action): boolean;
  copy(target: State, source: State): void;
  /** Total score per seat if the game ended now. No allocation. */
  totals(state: State, out: Int32Array): void;
  scores(state: State): ScoreBreakdown[];
  view(state: State): GameView;
  /** The view a seat may see: other seats' tags are null during the tag phase. Deck order is never in a view. */
  observe(state: State, seat: number): GameView;
  /** Shuffles the unseen deck consistently with public knowledge (one of each type per block), so searches can't peek. */
  reshuffleUnseen(state: State, random: (n: number) => number): void;
}

/** Exported from src/engine/index.ts. deckPerPlayer must be at least 1. */
export type DealFromSeed = (config: Config, seed: number) => Deal; // exported as dealFromSeed

/** Exported as createEngine. Uses the Stake rule unless another one is given. */
export type CreateEngine = (config: Config, pricing?: PricingRule) => Engine;
