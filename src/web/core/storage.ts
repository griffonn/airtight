import type { SavedGame } from './game.ts';

const KEY = 'airtight.save.v1';

export function loadSaved(): SavedGame | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') as SavedGame | null;
  } catch {
    return null;
  }
}
export function store(saved: SavedGame): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // Playing without saving is better than not playing.
  }
}
export const clearSaved = () => localStorage.removeItem(KEY);
