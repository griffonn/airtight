/** The tags a player is choosing: the ones they fixed, with the others filled in so that it is always 1-5 once each. */
export interface Tagging {
  /** Slots the player chose a tag for, in the order they chose them. */
  readonly fixed: ReadonlyMap<number, number>;
}

export const emptyTagging: Tagging = { fixed: new Map() };

const ALL = [1, 2, 3, 4, 5];

/** Tags by slot. Of the numbers left over, empty slots take the lowest; rooms get the rest from left to right. */
export function tagsOf(tagging: Tagging, occupied: readonly boolean[]): number[] {
  const left = ALL.filter((t) => ![...tagging.fixed.values()].includes(t));
  const open = [0, 1, 2, 3, 4]
    .filter((slot) => !tagging.fixed.has(slot))
    .sort((a, b) => Number(occupied[a]) - Number(occupied[b]) || a - b);
  const tags = ALL.map((_, slot) => tagging.fixed.get(slot) ?? 0);
  open.forEach((slot, i) => { tags[slot] = left[i]!; });
  return tags;
}

/** Gives a slot a tag; a fixed slot that had it takes this slot's previous one. */
export function setTag(tagging: Tagging, occupied: readonly boolean[], slot: number, tag: number): Tagging {
  const previous = tagsOf(tagging, occupied)[slot]!;
  const fixed = new Map(tagging.fixed);
  for (const [other, t] of fixed) if (other !== slot && t === tag) fixed.set(other, previous);
  fixed.delete(slot);
  fixed.set(slot, tag);
  return { fixed };
}

/** Clicking a room: it gets the highest tag not yet taken. Clicking a fixed room releases it. */
export function pick(tagging: Tagging, slot: number): Tagging {
  const fixed = new Map(tagging.fixed);
  if (fixed.delete(slot)) return { fixed };
  const taken = [...fixed.values()];
  const next = Math.max(...ALL.filter((t) => !taken.includes(t)));
  fixed.set(slot, next);
  return { fixed };
}

export function undoPick(tagging: Tagging): Tagging {
  const last = [...tagging.fixed.keys()].pop();
  if (last === undefined) return tagging;
  const fixed = new Map(tagging.fixed);
  fixed.delete(last);
  return { fixed };
}
