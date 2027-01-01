/** What happened that the viewer has not seen. */
import type { LogEntry } from './types.ts';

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
