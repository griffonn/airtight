/** What the panel derives from a snapshot. */
import { layout, type Placed } from '../core/geometry.ts';
import type { LogEntry, Snapshot } from '../core/types.ts';

export interface Rooms {
  readonly count: number;
  readonly airtight: number;
  /** Rooms per module type. */
  readonly types: readonly number[];
  /** Largest group of one type connected by touching. */
  readonly group: number;
  /** Most other rooms touched by one room. */
  readonly hug: number;
}

const touch = (a: Placed, b: Placed) => a.look.cells.some(([ax, ay]) =>
  b.look.cells.some(([bx, by]) => Math.abs(a.x + ax - b.x - bx) + Math.abs(a.y + ay - b.y - by) === 1));

export function roomsOf(snap: Snapshot, seat: number): Rooms {
  const { modules } = snap.config;
  const rooms = layout(snap.view.players[seat]!.pieces, modules).pieces.filter((p) => p.piece.kind === 'module');
  const type = (p: Placed) => modules[p.piece.def]!.type;
  const types = [0, 0, 0, 0, 0];
  for (const room of rooms) types[type(room)]!++;
  const near = rooms.map((a) => rooms.filter((b) => a !== b && touch(a, b)));
  const seen = new Set<Placed>();
  let group = 0;
  for (const room of rooms) {
    if (seen.has(room)) continue;
    const found = [room];
    seen.add(room);
    for (let i = 0; i < found.length; i++) {
      for (const other of near[rooms.indexOf(found[i]!)]!) {
        if (type(other) === type(room) && !seen.has(other)) {
          seen.add(other);
          found.push(other);
        }
      }
    }
    group = Math.max(group, found.length);
  }
  return {
    count: rooms.length,
    airtight: rooms.filter((r) => r.piece.airtight).length,
    types,
    group,
    hug: Math.max(0, ...near.map((n) => n.length)),
  };
}

/**
 * The index of the first log entry that is news to the viewer: everything after their previous turn. Their own actions in
 * the turn they are playing now are not counted as that previous turn.
 */
export function newsStart(log: readonly LogEntry[], viewer: number, playing: boolean): number {
  let i = log.length - 1;
  if (playing) while (i >= 0 && log[i]!.seat === viewer) i--;
  while (i >= 0 && log[i]!.seat !== viewer) i--;
  return i + 1;
}
