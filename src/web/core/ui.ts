/** The part of the contract that needs the DOM. */
import type { Game, SelectionStore } from './types.ts';

export interface UI {
  readonly game: Game;
  readonly selection: SelectionStore;
  /** In an online game. `again` starts another one with the same people; null if only the host can. */
  readonly online?: { readonly again: (() => void) | null };
  /** Leave the game for the setup screen. */
  quit(): void;
}

/** A part of the screen: renders into `el`, subscribes, and returns its cleanup. */
export type Mount = (el: HTMLElement, ui: UI) => () => void;
