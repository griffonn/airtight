import type { SavedGame } from '../core/game.ts';
import type { Setup } from '../core/types.ts';

/** Fills `el` with the start screen. */
export function showSetup(el: HTMLElement, _saved: SavedGame | null, start: (s: Setup) => void, _resume: (s: SavedGame) => void): void {
  el.innerHTML = '<button>Start</button>';
  el.querySelector('button')!.onclick = () =>
    start({ seats: [{ name: 'You', kind: 'human' }, { name: 'Bot', kind: 'normal' }], seed: 1 });
}
