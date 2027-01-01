/**
 * The legal buys and tubes of the player to act, as row masks: per torus row y, a list of entries, each an action without
 * its x plus a mask of the legal x. Listing, sampling and counting all read this.
 */
import { lowestBit, popCount } from './geometry/bits.ts';
import { legalColumns, meetingRows, originWindow } from './geometry/placement.ts';
import { MIN_X, MIN_Y } from './geometry/station.ts';
import { SHELF, SLOTS, STATION, type Rules } from './layout.ts';
import { MODULE_SHAPES, TUBE_SHAPES, TUBES } from './pieces.ts';
import { ActionKind } from './types.ts';

export const PER_ROW = 64; // 8 orientations of 5 shelf slots and 3 tubes

export const placements = {
  /** Torus rows that have entries. */
  rows: 0,
  total: 0,
  rowLength: new Int32Array(32),
  /** [row * PER_ROW + i], in ascending action order within a row. */
  head: new Int32Array(32 * PER_ROW),
  columns: new Int32Array(32 * PER_ROW),
};

/** `buyable` has a bit per shelf slot the player may buy from. */
export function findPlacements(rules: Rules, s: Int32Array, player: number, buyable: number, tubes: boolean): void {
  const station = player + STATION;
  const table = rules.orientations;
  const { rowLength, head, columns } = placements;
  rowLength.fill(0);
  let used = 0;
  let total = 0;
  for (let orientation = 0; orientation < 8; orientation++) {
    for (let index = 0; index < SLOTS; index++) {
      for (let kind: number = ActionKind.Buy; kind <= ActionKind.Tube; kind++) {
        let shape: number;
        if (kind === ActionKind.Buy) {
          if (!((buyable >>> index) & 1)) continue;
          shape = MODULE_SHAPES + s[SHELF + index]!;
        } else {
          if (!tubes || index >= TUBES.length) continue;
          shape = TUBE_SHAPES + index;
        }
        const record = shape * 8 + orientation;
        if (!table.distinct[record]) continue;
        const window = originWindow(s, station, MIN_X, table.width[record]!);
        let rows = meetingRows(s, station, table, record) & originWindow(s, station, MIN_Y, table.height[record]!);
        for (; rows !== 0; rows &= rows - 1) {
          const row = lowestBit(rows);
          const legal = legalColumns(s, station, table, record, row, window);
          if (legal === 0) continue;
          const entry = row * PER_ROW + rowLength[row]!++;
          head[entry] = kind | (index << 3) | (orientation << 6) | (row << 14);
          columns[entry] = legal;
          used |= 1 << row;
          total += popCount(legal);
        }
      }
    }
  }
  placements.rows = used;
  placements.total = total;
}

/** Writes the placements in ascending action order, starting at out[n]; returns the new length. */
export function listPlacements(out: Int32Array, n: number): number {
  const { rowLength, head, columns } = placements;
  for (let rows = placements.rows; rows !== 0; rows &= rows - 1) {
    const row = lowestBit(rows);
    const first = row * PER_ROW;
    const end = first + rowLength[row]!;
    let union = 0;
    for (let e = first; e < end; e++) union |= columns[e]!;
    for (; union !== 0; union &= union - 1) {
      const x = lowestBit(union);
      for (let e = first; e < end; e++) if ((columns[e]! >>> x) & 1) out[n++] = head[e]! | (x << 9);
    }
  }
  return n;
}
