/** The contract between the parts of the browser UI. Change it only together with every user. */
import type { Action, Config, GameView, ScoreBreakdown, TubeShape } from '../../engine/index.ts';

export type SeatKind = 'human' | 'easy' | 'normal' | 'hard';

export interface Setup {
  /** 2 to 4 entries, seat order. */
  readonly seats: readonly { readonly name: string; readonly kind: SeatKind }[];
  readonly seed: number;
}

/**
 * tags: a human must put price tags. turn: a human plays a turn. handoff: pass the device to `actor` before their secret
 * tags are shown. bot: a bot is thinking or acting. remote: people on other devices have to tag or play. over: the game has
 * ended.
 */
export type Waiting = 'tags' | 'turn' | 'handoff' | 'bot' | 'remote' | 'over';

/** A move on its way to the host. `at`: how many actions the sender had seen. */
export type Move =
  | { readonly kind: 'tags' | 'act'; readonly at: number; readonly action: Action }
  | { readonly kind: 'undo'; readonly at: number };

/** The whole game as the host tells it. Small enough to send after every change, so nothing can get out of step. */
export interface Shared {
  readonly setup: Setup;
  readonly actions: readonly Action[];
  /** Seats whose tags the host holds back until everyone has chosen. */
  readonly tagged: readonly number[];
}

export interface LogEntry {
  readonly round: number;
  /** Null for game events (new round, reveal). */
  readonly seat: number | null;
  readonly text: string;
  /** Coins one player received from this purchase. */
  readonly paid?: { readonly to: number; readonly coins: number };
}

export interface Snapshot {
  readonly config: Config;
  readonly setup: Setup;
  /** What the viewer may see. */
  readonly view: GameView;
  /** Whose eyes: online, this device's seat; else the human acting, else the last human who did, else seat 0. */
  readonly viewer: number;
  /** Whom to call "you": online, this device's seat; else the seat named "You"; -1 if none. */
  readonly you: number;
  /** Whose decision it is; -1 when over. While people tag at once online: the viewer, then the first who is not done. */
  readonly actor: number;
  /** Whose station to show unless the player picks another: the actor's during turns, else the viewer's. */
  readonly shown: number;
  /** tagged[seat]: whether the seat has chosen its tags in the tag phase going on. */
  readonly tagged: readonly boolean[];
  readonly waiting: Waiting;
  /** The actor's legal actions when waiting is 'turn'; otherwise empty. */
  readonly legal: readonly Action[];
  readonly scores: readonly ScoreBreakdown[];
  readonly contracts: readonly number[];
  readonly demand: readonly number[];
  /** tomatoes[seat][pieceIndex]: tomatoes on that airtight garden; 0 for every other piece. */
  readonly tomatoes: readonly (readonly number[])[];
  readonly log: readonly LogEntry[];
  /** latest[seat]: indices of the pieces placed on that seat's most recent turn that placed any. */
  readonly latest: readonly (readonly number[])[];
  readonly canUndo: boolean;
}

export interface Price {
  /** Highest rival tag, paid to `owner`. */
  readonly rival: number;
  readonly owner: number;
  /** The buyer's own tag, paid to the bank. */
  readonly own: number;
  /** Paid by the bank to the buyer. */
  readonly bounty: number;
  /** rival + own - bounty; negative means the buyer earns. */
  readonly net: number;
  readonly affordable: boolean;
}

/** What a buy or tube would do, without doing it. */
export interface Preview {
  /** Change per seat. */
  readonly coins: readonly number[];
  /** The actor's score change, part by part. */
  readonly score: ScoreBreakdown;
  /** Indices (in the actor's pieces after the action) that become airtight. */
  readonly sealed: readonly number[];
  readonly freeTubes: number;
  readonly extraActions: number;
  /** Whether it takes one of the turn's actions. */
  readonly usesAction: boolean;
}

export interface Game {
  snapshot(): Snapshot;
  /** Called after every change; returns the unsubscribe function. */
  subscribe(listener: () => void): () => void;
  /** Tags by shelf slot, a permutation of 1-5. Only when waiting is 'tags'. */
  submitTags(tags: readonly number[]): void;
  /** A buy, tube, scavenge or end turn from snapshot().legal. */
  act(action: Action): void;
  /** Takes back the latest action of the current human turn. */
  undo(): void;
  /** Dismisses the handoff screen. */
  ready(): void;
  /** The price of a shelf slot for a seat; null if the slot is empty or tags are not revealed. */
  price(slot: number, seat: number): Price | null;
  preview(action: Action): Preview;
  /** Stops bots and listeners. */
  dispose(): void;
}

export type Held = { readonly kind: 'module'; readonly slot: number } | { readonly kind: 'tube'; readonly shape: TubeShape };

/** UI-only state shared by the shelf and the board: what the player holds, how it is turned, whose station is shown. */
export interface Selection {
  readonly held: Held | null;
  /** 0-7, see engine/types.ts. May be a duplicate of a lower one: use core/geometry canonical() before matching actions. */
  readonly orientation: number;
  /** Null follows the actor. */
  readonly station: number | null;
}

export interface SelectionStore {
  get(): Selection;
  set(change: Partial<Selection>): void;
  /** Quarter turn clockwise, as seen on screen. */
  rotate(): void;
  /** Mirror left-right, as seen on screen. */
  flip(): void;
  subscribe(listener: () => void): () => void;
}
