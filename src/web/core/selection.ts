import type { Selection, SelectionStore } from './types.ts';

export function createSelection(): SelectionStore {
  let value: Selection = { held: null, orientation: 0, station: null };
  const listeners = new Set<() => void>();
  const set = (change: Partial<Selection>) => {
    value = { ...value, ...change };
    for (const listener of [...listeners]) listener();
  };
  return {
    get: () => value,
    set,
    rotate: () => set({ orientation: (value.orientation & 4) | ((value.orientation + 1) & 3) }),
    // Mirroring what is on screen: mirror after t turns equals -t turns after the mirror.
    flip: () => set({ orientation: ((value.orientation & 4) ^ 4) | ((4 - value.orientation) & 3) }),
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}
