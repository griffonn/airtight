/**
 * What a placement would be worth by the estimate, without making it. A search asks this for every place of every piece
 * it thinks about, and making a placement costs several times as much as looking at what it touches.
 *
 * The answer is exactly the estimate's after the engine's `place`: sums run in the same order. Where a contract might be
 * completed, the engine is asked.
 */
import { Fact, FACTS, Open, type Estimate } from '../bots/estimate.ts';
import { lowestBit, popCount, rotateLeft } from '../engine/geometry/bits.ts';
import { DX, DY, HALO_ROWS, MAX_CELLS, MAX_HATCHES, MAX_SIZE } from '../engine/geometry/orientations.ts';
import {
  blockedHatches, CLOSED, MAX_PIECES, OCCUPIED, pieceAt, pieceCount, pieceOrientation, pieceShape, pieceX, pieceY,
  touchingPieces, unmetHatches, WANTED,
} from '../engine/geometry/station.ts';
import { actionOrientation, actionX, actionY, Contract, ModuleType, type Action, type State } from '../engine/index.ts';
import {
  ACTIONS_LEFT, AIRTIGHT_MODULES, COMPLETED, CONTRACT, CONTRACTS_IN_PLAY, OF_TYPE, REACTOR_USED, STATION, TYPES,
  type Rules,
} from '../engine/layout.ts';
import { BREATH } from '../engine/contracts.ts';
import { moduleOfShape } from '../engine/pieces.ts';
import { airtightPoints, countAround, countIcons, linkedThrough, scorePiece } from '../engine/scoring.ts';
import { place, seal } from '../engine/turn.ts';

export interface Probe {
  /**
   * Gets ready to try places on the station of the player whose block is at `player`. `before` is a full state as it is
   * once the piece is paid for; only the header and that block are read. Demands are up to the caller.
   */
  aim(before: State, seat: number): void;
  /** The estimate for that seat after placing the shape. `demand` is what the demands are worth then. */
  worth(shape: number, action: Action, demand: number): number;
}

export function createProbe(rules: Rules, estimate: Estimate, player: number, size: number): Probe {
  const { parts } = estimate;
  const table = rules.orientations;
  const station = player + STATION;
  const { touchPoints, linkPoints, wantsLink } = rules;

  let s: State = new Int32Array(size);
  /** Equal to `s` between calls. */
  const after = new Int32Array(size);
  let seat = 0;
  let stage = 0;

  // The station as it is.
  let count = 0;
  let points = 0;
  let open = 0;
  const shapes = new Int32Array(MAX_PIECES);
  const types = new Int32Array(MAX_PIECES); // -1 for the hub and tubes
  const unmets = new Int32Array(MAX_PIECES);
  const empties = new Int32Array(MAX_PIECES); // of the unmet hatches, those facing a cell that can be built on
  const arounds = new Int32Array(MAX_PIECES);
  const hugs = new Int32Array(MAX_PIECES); // modules touching it
  const seals = new Float64Array(MAX_PIECES); // the estimate's sealWorth
  const reach = new Int32Array(2 * MAX_PIECES); // two words each: the pieces it is linked to
  const reached = new Int32Array(2);
  const ofType = new Int32Array(TYPES);
  let pair = 0;
  let hug = 0;

  // What the piece would touch.
  const touched = new Int32Array(MAX_PIECES);
  const covered = new Int32Array(MAX_PIECES); // empty cells in front of the piece's hatches that would be taken
  const met = new Int32Array(MAX_PIECES);
  const kept = new Float64Array(MAX_PIECES); // of `seals`

  const one = new Float64Array(4);
  const facts = new Int32Array(FACTS);

  const sealWorth = () =>
    one[Open.Chance]! > 0 ? parts.sealWorth(one[Open.Chance]!, one[Open.Points]!, one[Open.Coins]!, stage) : 0;

  function aim(before: State, forSeat: number): void {
    s = before;
    seat = forSeat;
    after.set(s);
    stage = parts.stage(s);
    count = pieceCount(s, station);
    points = 0 - blockedHatches(s, station);
    open = pair = hug = 0;
    let low = 0;
    let high = 0;
    for (let type = 0; type < TYPES; type++) {
      const a = s[player + OF_TYPE + 2 * type]!;
      const b = s[player + OF_TYPE + 2 * type + 1]!;
      ofType[type] = popCount(a) + popCount(b);
      low |= a;
      high |= b;
    }
    for (let piece = 0; piece < count; piece++) {
      const shape = pieceShape(s, station, piece);
      const module = moduleOfShape(shape);
      const type = module < 0 ? -1 : rules.moduleType[module]!;
      parts.openPiece(s, player, piece, one);
      points += scorePiece(rules, s, player, piece);
      open += one[Open.Hatches]!;
      shapes[piece] = shape;
      types[piece] = type;
      unmets[piece] = unmetHatches(s, station, piece);
      empties[piece] = one[Open.Hatches]!;
      arounds[piece] = module < 0 ? 0 : countAround(rules, s, station, piece, type);
      seals[piece] = sealWorth();
      linkedThrough(s, station, piece, reached);
      reach[2 * piece] = reached[0]!;
      reach[2 * piece + 1] = reached[1]!;
      if (module < 0) continue;
      const nextLow = touchingPieces(s, station, piece, 0);
      const nextHigh = touchingPieces(s, station, piece, 1);
      hugs[piece] = popCount(nextLow & low) + popCount(nextHigh & high);
      if (hugs[piece]! > hug) hug = hugs[piece]!;
      const same = player + OF_TYPE + 2 * type;
      if ((nextLow & s[same]!) | (nextHigh & s[same + 1]!)) pair = 1;
    }
  }

  /** Cells next to `piece` that a piece with this record at (x, y) would take. */
  function taken(piece: number, record: number, x: number, y: number): number {
    const other = shapes[piece]! * 8 + pieceOrientation(s, station, piece);
    const left = (pieceX(s, station, piece) - 1) & 31;
    const top = pieceY(s, station, piece) - 1;
    let cells = 0;
    for (let r = 0; r < table.height[record]!; r++) {
      const row = (y + r - top) & 31;
      if (row >= table.height[other]! + 2) continue;
      cells += popCount(rotateLeft(table.halo[other * HALO_ROWS + row]!, left) & rotateLeft(table.rows[record * MAX_SIZE + r]!, x));
    }
    return cells;
  }

  /**
   * What new links are worth: everything in the set of pieces is now linked to everything else in it, and to the new
   * module if there is one (module >= 0). Tubes in the set do not count.
   */
  function newLinks(low: number, high: number, module: number, type: number): number {
    let worth = module >= 0 && wantsLink[module] ? countIcons(s, player, linkPoints, module, low, high) : 0;
    for (let word = 0; word < 2; word++) {
      for (let set = word === 0 ? low : high; set !== 0; set &= set - 1) {
        const piece = 32 * word + lowestBit(set);
        if (types[piece]! < 0) continue;
        const other = moduleOfShape(shapes[piece]!);
        if (!wantsLink[other]) continue;
        // A new module joins no two others; a new tube joins all it leads to.
        if (module >= 0) worth += linkPoints[other * TYPES + type]!;
        else {
          const bit = 1 << (piece & 31);
          worth += countIcons(s, player, linkPoints, other,
            low & ~reach[2 * piece]! & ~(word === 0 ? bit : 0), high & ~reach[2 * piece + 1]! & ~(word === 1 ? bit : 0));
        }
      }
    }
    return worth;
  }

  /** Whether the space behind the piece's exhaust takes away a cell that an open hatch faces. */
  function closesOff(record: number, x: number, y: number): boolean {
    for (let i = record * MAX_CELLS, end = i + table.exhaustCount[record]!; i < end; i++) {
      const row = (y + table.exhaustY[i]!) & 31;
      let wanted = 0;
      for (let side = 0; side < 4; side++) wanted |= s[station + WANTED + side * 32 + row]!;
      if (((wanted & ~s[station + CLOSED + row]!) >>> ((x + table.exhaustX[i]!) & 31)) & 1) return true;
    }
    return false;
  }

  function worth(shape: number, action: Action, demand: number): number {
    const record = shape * 8 + actionOrientation(action);
    const x = actionX(action);
    const y = actionY(action);
    const module = moduleOfShape(shape);
    const type = module < 0 ? -1 : rules.moduleType[module]!;
    const height = table.height[record]!;
    if (closesOff(record, x, y)) return tryIt(shape, action, demand);
    let score = points;
    let hatches = open;

    let unmet = 0;
    let empty = 0;
    for (let i = record * MAX_HATCHES, end = i + table.hatchCount[record]!; i < end; i++) {
      const side = table.hatchSide[i]!;
      const cx = (x + table.hatchX[i]!) & 31;
      const cy = (y + table.hatchY[i]!) & 31;
      if ((s[station + WANTED + side * 32 + cy]! >>> cx) & 1) continue;
      unmet++;
      const fx = (cx + DX[side]!) & 31;
      const fy = (cy + DY[side]!) & 31;
      if ((s[station + OCCUPIED + fy]! >>> fx) & 1) score--;
      else if (((s[station + CLOSED + fy]! >>> fx) & 1) === 0) empty++;
    }
    hatches += empty;

    for (let r = 0; r < height; r++) {
      const row = (y + r) & 31;
      const cells = rotateLeft(table.rows[record * MAX_SIZE + r]!, x);
      for (let side = 0; side < 4; side++) {
        let wanted = s[station + WANTED + side * 32 + row]! & cells;
        if (wanted === 0) continue;
        const answered = rotateLeft(table.hatchRows[(record * 4 + side) * MAX_SIZE + r]!, x);
        for (; wanted !== 0; wanted &= wanted - 1) {
          const cx = lowestBit(wanted);
          const piece = pieceAt(s, station, (cx + DX[side]!) & 31, (row + DY[side]!) & 31);
          covered[piece]!++;
          if ((answered >>> cx) & 1) met[piece]!++;
          else score--;
        }
      }
    }

    let touching = 0;
    let free = 0;
    let low = 0;
    let high = 0;
    for (let r = 0; r < height + 2; r++) {
      const occupied = s[station + OCCUPIED + ((y - 1 + r) & 31)]!;
      const ring = rotateLeft(table.halo[record * HALO_ROWS + r]!, (x - 1) & 31);
      if (type === ModuleType.Garden) free += popCount(ring & ~occupied);
      for (let near = ring & occupied; near !== 0; near &= near - 1) {
        const piece = pieceAt(s, station, lowestBit(near), (y - 1 + r) & 31);
        const bit = 1 << (piece & 31);
        if ((piece < 32 ? low : high) & bit) continue;
        if (piece < 32) low |= bit;
        else high |= bit;
        touched[touching++] = piece;
      }
    }

    let links = 0;
    let modules = 0;
    let same = 0;
    let most = hug;
    let sealed = 0;
    let linkLow = 0;
    let linkHigh = 0;
    for (let i = 0; i < touching; i++) {
      const piece = touched[i]!;
      const cover = covered[piece]!;
      const meets = met[piece]!;
      covered[piece] = met[piece] = 0;
      hatches -= cover;
      if (meets > 0) {
        links++;
        if (types[piece]! < 0) {
          linkLow |= reach[2 * piece]!;
          linkHigh |= reach[2 * piece + 1]!;
        } else if (piece < 32) linkLow |= 1 << piece;
        else linkHigh |= 1 << (piece & 31);
      }
      kept[i] = seals[piece]!;
      const its = types[piece]!;
      if (its < 0) continue;
      modules++;
      if (type >= 0) {
        const other = moduleOfShape(shapes[piece]!);
        score += touchPoints[module * TYPES + its]! + touchPoints[other * TYPES + type]!;
        if (its === type) same++;
        if (hugs[piece]! + 1 > most) most = hugs[piece]! + 1;
      }
      let around = arounds[piece]!;
      if (its === ModuleType.Quarters) around++;
      else if (its === ModuleType.Garden) around -= taken(piece, record, x, y);
      const left = unmets[piece]! - meets;
      score += airtightPoints(left, around) - airtightPoints(unmets[piece]!, arounds[piece]!);
      if (left === 0 && meets > 0) {
        seal(rules, after, player, shapes[piece]!);
        sealed++;
      }
      parts.openShape(shapes[piece]!, left, empties[piece]! - cover, around, one);
      seals[piece] = sealWorth();
    }

    // A tube with one link leads nowhere new.
    if (links > (module < 0 ? 1 : 0)) score += newLinks(linkLow, linkHigh, module, type);

    seals[count] = 0;
    if (module >= 0) {
      const around = type === ModuleType.Quarters ? touching : free;
      score += rules.modulePoints[module]! + airtightPoints(unmet, around);
      if (unmet === 0) {
        seal(rules, after, player, shape);
        sealed++;
      }
      parts.openShape(shape, unmet, empty, around, one);
      seals[count] = sealWorth();
      if (modules > most) most = modules;
    }
    let sealable = 0;
    for (let piece = 0; piece <= count; piece++) sealable += seals[piece]!;
    for (let i = 0; i < touching; i++) seals[touched[i]!] = kept[i]!;

    const contracts = contractsAfter(type, links, same, most);
    const result = contracts < 0 ? 0 : parts.total(
      after, player, seat, stage, score, demand, parts.hatchWorth(hatches, sealable, stage), contracts);
    if (sealed > 0) {
      for (let i = player; i < player + OF_TYPE; i++) after[i] = s[i]!;
      after[ACTIONS_LEFT] = s[ACTIONS_LEFT]!;
      after[REACTOR_USED] = s[REACTOR_USED]!;
    }
    return contracts < 0 ? tryIt(shape, action, demand) : result;
  }

  /** The sum of the estimate's contractWorth, or -1 if one of the contracts might be completed. */
  function contractsAfter(type: number, links: number, same: number, most: number): number {
    let modules = type < 0 ? 0 : 1;
    let kinds = 0;
    for (let t = 0; t < TYPES; t++) {
      modules += ofType[t]!;
      if (ofType[t]! > 0 || t === type) kinds++;
    }
    facts[Fact.Modules] = modules;
    facts[Fact.Types] = kinds;
    facts[Fact.Airtight] = after[player + AIRTIGHT_MODULES]!;
    facts[Fact.Pair] = pair | (same > 0 ? 1 : 0);
    facts[Fact.Hug] = most;
    let sum = 0;
    for (let i = 0; i < CONTRACTS_IN_PLAY; i++) {
      if ((s[player + COMPLETED]! >>> i) & 1) continue;
      const contract = s[CONTRACT + i]!;
      if (mayComplete(contract, type, links, same)) return -1;
      sum += parts.contractWorth(s, i, parts.progressOf(contract, facts));
    }
    return sum;
  }

  /** Never false when the placement completes the contract. */
  function mayComplete(contract: number, type: number, links: number, same: number): boolean {
    switch (contract) {
      case Contract.OneOfEach: return facts[Fact.Types] === TYPES;
      case Contract.Birds: return same > 0 && ofType[type]! >= 2;
      case Contract.HoldYourBreath: return facts[Fact.Airtight]! >= BREATH;
      case Contract.Circles: return links >= 2 && facts[Fact.Modules]! >= 3;
      default: return facts[Fact.Hug]! >= 4;
    }
  }

  function tryIt(shape: number, action: Action, demand: number): number {
    place(rules, after, player, shape, action);
    const result = parts.valueWith(after, player, seat, demand);
    after.set(s);
    return result;
  }

  return { aim, worth };
}
