/**
 * Deliberately naive second implementation of docs/rules/v1.md, used as a test oracle.
 * Everything is recomputed from the piece lists. Written without reading the engine.
 *
 * Internally coordinates are plain (unwrapped) integers with the hub's top-left at (0, 0); they are converted to torus
 * coordinates only in actions and views.
 */
import { ActionKind, Phase } from '../../src/engine/types.ts';
import type {
  Action, Config, CreateReferenceGame, Deal, GameView, ModuleDef, ReferenceGame, ScoreBreakdown, Shape, Side,
} from '../../src/engine/types.ts';

const HUB_AT = 15;
const MAX_SPAN = 31;
const MAX_PIECES = 64;

const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];
const opposite = (side: Side): Side => ((side + 2) % 4) as Side;

export const HUB: Shape = {
  cells: [[0, 0], [1, 0], [0, 1], [1, 1]],
  hatches: [[0, 0, 3], [1, 0, 0], [1, 1, 1], [0, 1, 2]],
};
export const TUBES: readonly Shape[] = [
  { cells: [[0, 0]], hatches: [[0, 0, 0], [0, 0, 1], [0, 0, 2], [0, 0, 3]] },
  { cells: [[0, 0], [1, 0], [2, 0]], hatches: [[0, 0, 3], [1, 0, 0], [2, 0, 1]] },
  { cells: [[0, 0], [1, 0], [0, 1]], hatches: [[1, 0, 1], [0, 1, 2]] },
];

/** Orientation t of a shape, exactly as types.ts describes it. */
export function orient(shape: Shape, t: number): Shape {
  let cells = shape.cells.map(([x, y]) => [x, y] as [number, number]);
  let hatches = shape.hatches.map(([x, y, s]) => [x, y, s] as [number, number, Side]);
  if (t >= 4) {
    const w = Math.max(...cells.map(([x]) => x)) + 1;
    cells = cells.map(([x, y]) => [w - 1 - x, y]);
    hatches = hatches.map(([x, y, s]) => [w - 1 - x, y, s === 1 ? 3 : s === 3 ? 1 : s]);
  }
  for (let i = 0; i < (t & 3); i++) {
    const h = Math.max(...cells.map(([, y]) => y)) + 1;
    cells = cells.map(([x, y]) => [h - 1 - y, x]);
    hatches = hatches.map(([x, y, s]) => [h - 1 - y, x, ((s + 1) % 4) as Side]);
  }
  return { cells, hatches };
}

const signature = (shape: Shape): string =>
  `${shape.cells.map((c) => c.join(':')).sort().join()}|${shape.hatches.map((h) => h.join(':')).sort().join()}`;

/** The orientations that are legal: the lowest t of each distinct result. */
export function distinctOrientations(shape: Shape): { t: number; shape: Shape }[] {
  const seen = new Set<string>();
  const out: { t: number; shape: Shape }[] = [];
  for (let t = 0; t < 8; t++) {
    const o = orient(shape, t);
    const key = signature(o);
    if (!seen.has(key)) out.push({ t, shape: o });
    seen.add(key);
  }
  return out;
}

function permutations(items: number[]): number[][] {
  if (items.length === 0) return [[]];
  return items.flatMap((first) => permutations(items.filter((i) => i !== first)).map((rest) => [first, ...rest]));
}
/** All 120 tag assignments in lexicographic order. */
export const TAG_PERMUTATIONS: readonly (readonly number[])[] = permutations([1, 2, 3, 4, 5]);

export const wrap = (v: number): number => ((v % 32) + 32) % 32;
export const encodeBuy = (slot: number, t: number, x: number, y: number): Action =>
  (ActionKind.Buy | (slot << 3) | (t << 6) | (wrap(x + HUB_AT) << 9) | (wrap(y + HUB_AT) << 14)) >>> 0;
export const encodeTube = (tube: number, t: number, x: number, y: number): Action =>
  (ActionKind.Tube | (tube << 3) | (t << 6) | (wrap(x + HUB_AT) << 9) | (wrap(y + HUB_AT) << 14)) >>> 0;
export const encodeTags = (tags: readonly number[]): Action =>
  (ActionKind.Tags | (TAG_PERMUTATIONS.findIndex((p) => p.join() === tags.join()) << 3)) >>> 0;
export const SCAVENGE: Action = ActionKind.Scavenge;
export const END_TURN: Action = ActionKind.EndTurn;

export interface Piece {
  kind: 'hub' | 'tube' | 'module';
  def: number;
  orientation: number;
  x: number;
  y: number;
  cells: [number, number][];
  hatches: [number, number, Side][];
  debt: number;
  debtTo: number;
}

function makePiece(kind: Piece['kind'], def: number, t: number, shape: Shape, x: number, y: number): Piece {
  return {
    kind, def, orientation: t, x, y,
    cells: shape.cells.map(([cx, cy]) => [cx + x, cy + y]),
    hatches: shape.hatches.map(([cx, cy, s]) => [cx + x, cy + y, s]),
    debt: 0, debtTo: -1,
  };
}

const key = (x: number, y: number): number => (x + 500) * 1000 + (y + 500);
type Lookup = (x: number, y: number) => Piece | undefined;

function lookup(pieces: readonly Piece[]): Lookup {
  const map = new Map<number, Piece>();
  for (const p of pieces) for (const [x, y] of p.cells) map.set(key(x, y), p);
  return (x, y) => map.get(key(x, y));
}

function hatchMeets([x, y, side]: [number, number, Side], at: Lookup): boolean {
  const other = at(x + DX[side]!, y + DY[side]!);
  return other !== undefined && other.hatches.some(
    ([ox, oy, os]) => ox === x + DX[side]! && oy === y + DY[side]! && os === opposite(side));
}

const isAirtight = (p: Piece, at: Lookup): boolean => p.kind === 'module' && p.hatches.every((h) => hatchMeets(h, at));

function edgeNeighbours(p: Piece): [number, number][] {
  return p.cells.flatMap(([x, y]) => [0, 1, 2, 3].map((s) => [x + DX[s]!, y + DY[s]!] as [number, number]));
}

/** Distinct other pieces sharing a cell edge with p. */
function touching(p: Piece, at: Lookup): Piece[] {
  const out = new Set<Piece>();
  for (const [x, y] of edgeNeighbours(p)) {
    const other = at(x, y);
    if (other !== undefined && other !== p) out.add(other);
  }
  return [...out];
}

/** Is there a simple cycle (3+ pieces) in the hatch graph that passes through at least three modules? */
export function hasLoop(pieces: readonly Piece[]): boolean {
  const at = lookup(pieces);
  const adjacent: number[][] = pieces.map((p) => {
    const out = new Set<number>();
    for (const h of p.hatches) {
      if (hatchMeets(h, at)) out.add(pieces.indexOf(at(h[0] + DX[h[2]]!, h[1] + DY[h[2]]!)!));
    }
    return [...out];
  });
  const isModule = (i: number): number => (pieces[i]!.kind === 'module' ? 1 : 0);
  const onPath = new Set<number>();

  // Search simple paths from `start`. A module that was already tried as a start is excluded (every cycle through it
  // has been examined), so each cycle is found from its lowest-numbered module.
  const search = (start: number, here: number, modules: number): boolean => {
    // Pruning: from `here`, without reusing the path, the start must still be reachable with enough modules in play.
    const reach = new Set<number>();
    const stack = [here];
    let canClose = false;
    let spare = 0;
    while (stack.length > 0) {
      const v = stack.pop()!;
      for (const n of adjacent[v]!) {
        if (n === start) canClose = true;
        else if (!onPath.has(n) && !reach.has(n) && !(isModule(n) && n < start)) {
          reach.add(n);
          spare += isModule(n);
          stack.push(n);
        }
      }
    }
    if (!canClose || modules + spare < 3) return false;
    for (const n of adjacent[here]!) {
      if (n === start) {
        if (onPath.size >= 3 && modules >= 3) return true;
        continue;
      }
      if (onPath.has(n) || (isModule(n) && n < start)) continue;
      onPath.add(n);
      const found = search(start, n, modules + isModule(n));
      onPath.delete(n);
      if (found) return true;
    }
    return false;
  };

  for (let start = 0; start < pieces.length; start++) {
    if (!isModule(start)) continue;
    onPath.clear();
    onPath.add(start);
    if (search(start, start, 1)) return true;
  }
  return false;
}

export function contractMet(contract: number, pieces: readonly Piece[], defs: readonly ModuleDef[]): boolean {
  const modules = pieces.filter((p) => p.kind === 'module');
  const at = lookup(pieces);
  const typeOf = (p: Piece): number => defs[p.def]!.type;
  switch (contract) {
    case 0:
      return new Set(modules.map(typeOf)).size === 5;
    case 1:
      return modules.some((first) => {
        const group = [first];
        for (let i = 0; i < group.length; i++) {
          for (const n of touching(group[i]!, at)) {
            if (n.kind === 'module' && typeOf(n) === typeOf(first) && !group.includes(n)) group.push(n);
          }
        }
        return group.length >= 3;
      });
    case 2:
      return modules.filter((p) => isAirtight(p, at)).length >= 6;
    case 3:
      return hasLoop(pieces);
    default:
      return modules.some((p) => touching(p, at).filter((n) => n.kind === 'module').length >= 4);
  }
}

interface Player {
  coins: number;
  freeTubes: number;
  pieces: Piece[];
  contractPoints: number[];
}

interface Price {
  toBank: number;
  toOwner: number;
  /** Paid by the bank to the buyer. */
  bounty: number;
  debt: number;
  owner: number;
}

interface Placement {
  piece: Piece;
  /** Pieces (including maybe the new one) that this placement makes airtight. */
  sealed: Piece[];
}

export interface PlacementStats {
  meets: number;
  contacts: number;
  seals: number;
  widthGain: number;
  heightGain: number;
}

export class RefGame implements ReferenceGame {
  readonly config: Config;
  readonly deal: Deal;
  /** How often rare rules were exercised. Only for coverage reporting. */
  readonly events: Record<string, number> = {};

  private players: Player[];
  private shelf: ({ module: number; age: number } | null)[];
  private deckNext = 5;
  private phase: number = Phase.Tags;
  private round = 0;
  private lastRound = false;
  private startSeat: number;
  private seat = 0;
  private tags: (number[] | null)[];
  private turnsDone = 0;
  private actionsLeft = 0;
  private actionsTaken = 0;
  private tubeBought = false;
  private reactorUsed = false;
  private boughtThisRound = false;

  constructor(config: Config, deal: Deal) {
    this.config = config;
    this.deal = deal;
    this.startSeat = deal.startSeat;
    this.players = Array.from({ length: config.players }, () => ({
      coins: config.startCoins,
      freeTubes: 0,
      pieces: [makePiece('hub', 0, 0, HUB, 0, 0)],
      contractPoints: [0, 0, 0],
    }));
    this.shelf = [0, 1, 2, 3, 4].map((i) => (i < deal.order.length ? { module: deal.order[i]!, age: 0 } : null));
    this.tags = this.players.map(() => null);
  }

  private count(event: string, n = 1): void {
    this.events[event] = (this.events[event] ?? 0) + n;
  }

  /** Test helper for hand-made positions. */
  setPlayer(seat: number, changes: { coins?: number; freeTubes?: number }): void {
    Object.assign(this.players[seat]!, changes);
  }

  private price(slot: number): Price {
    const n = this.config.players;
    const buyer = this.seat;
    const age = this.shelf[slot]!.age;
    const own = this.tags[buyer]![slot]!;
    let top = 0;
    let owner = -1;
    for (let step = 1; step < n; step++) {
      const rival = (buyer + step) % n; // nearest clockwise first, so only a strictly higher tag replaces
      const tag = this.tags[rival]![slot]!;
      if (tag > top) {
        top = tag;
        owner = rival;
      }
    }
    const bounty = age * this.config.bountyPerRound;
    switch (this.config.pricing) {
      case 'ONE_PRICE':
        return top >= own
          ? { toBank: 0, toOwner: top, bounty, debt: 0, owner }
          : { toBank: own, toOwner: 0, bounty, debt: 0, owner };
      case 'STAKE':
        return { toBank: own, toOwner: top, bounty, debt: 0, owner };
      case 'IOU':
        return { toBank: this.config.iouUpfront, toOwner: 0, bounty, debt: top + bounty, owner };
    }
  }

  /** Geometry of putting a piece down; null if the rules forbid it regardless of money. */
  private tryPlace(piece: Piece): Placement | null {
    const station = this.players[this.seat]!.pieces;
    const at = lookup(station);
    if (piece.cells.some(([x, y]) => at(x, y) !== undefined)) return null;
    if (!piece.hatches.some((h) => hatchMeets(h, at))) return null;
    const all = [...station, piece];
    const xs = all.flatMap((p) => p.cells.map((c) => c[0]));
    const ys = all.flatMap((p) => p.cells.map((c) => c[1]));
    if (Math.max(...xs) - Math.min(...xs) + 1 > MAX_SPAN || Math.max(...ys) - Math.min(...ys) + 1 > MAX_SPAN) {
      this.count('span limit rejects a placement');
      return null;
    }
    if (all.length > MAX_PIECES) {
      this.count('piece limit rejects a placement');
      return null;
    }
    const after: Lookup = (x, y) => (piece.cells.some((c) => c[0] === x && c[1] === y) ? piece : at(x, y));
    const sealed = all.filter((p) => isAirtight(p, after) && (p === piece || !isAirtight(p, at)));
    return { piece, sealed };
  }

  /** Every geometrically legal placement of one shape. A hatch can only meet if the piece covers a faced cell. */
  private placements(kind: 'tube' | 'module', def: number, shape: Shape): Placement[] {
    const station = this.players[this.seat]!.pieces;
    const at = lookup(station);
    const faced: [number, number][] = [];
    for (const p of station) {
      for (const [x, y, s] of p.hatches) {
        if (at(x + DX[s]!, y + DY[s]!) === undefined) faced.push([x + DX[s]!, y + DY[s]!]);
      }
    }
    const out: Placement[] = [];
    for (const o of distinctOrientations(shape)) {
      const seen = new Set<number>();
      for (const [fx, fy] of faced) {
        for (const [cx, cy] of o.shape.cells) {
          const x = fx - cx;
          const y = fy - cy;
          if (seen.has(key(x, y))) continue;
          seen.add(key(x, y));
          const placement = this.tryPlace(makePiece(kind, def, o.t, o.shape, x, y));
          if (placement) out.push(placement);
        }
      }
    }
    return out;
  }

  private debtsOf(placement: Placement, newDebt: number): number {
    return placement.sealed.reduce((sum, p) => sum + (p === placement.piece ? newDebt : p.debt), 0);
  }

  legalActions(): Action[] {
    if (this.phase === Phase.Over) return [];
    if (this.phase === Phase.Tags) return TAG_PERMUTATIONS.map((_, i) => (i << 3) >>> 0);
    const me = this.players[this.seat]!;
    const out: Action[] = [];
    let debtBlocked = false;
    let bountyNeeded = false;
    if (this.actionsLeft > 0) {
      out.push(SCAVENGE);
      this.shelf.forEach((item, slot) => {
        if (!item) return;
        const price = this.price(slot);
        const now = price.toBank + price.toOwner - price.bounty;
        for (const p of this.placements('module', item.module, this.config.modules[item.module]!)) {
          const debts = this.debtsOf(p, price.debt);
          if (me.coins >= now + debts) {
            out.push(encodeBuy(slot, p.piece.orientation, p.piece.x, p.piece.y));
            if (price.bounty > 0 && me.coins < price.toBank + price.toOwner + debts) bountyNeeded = true;
          } else if (me.coins >= now) debtBlocked = true;
        }
      });
    }
    if (me.freeTubes > 0 || !this.tubeBought) {
      const cost = me.freeTubes > 0 ? 0 : this.config.tubeCost;
      TUBES.forEach((shape, tube) => {
        for (const p of this.placements('tube', tube, shape)) {
          if (me.coins >= cost + this.debtsOf(p, 0)) out.push(encodeTube(tube, p.piece.orientation, p.piece.x, p.piece.y));
          else if (me.coins >= cost) debtBlocked = true;
        }
      });
    }
    if (this.actionsTaken > 0) out.push(END_TURN);
    if (bountyNeeded) this.count('a purchase is affordable only thanks to its bounty');
    if (debtBlocked) this.count('unaffordable debt makes a placement illegal');
    return out.sort((a, b) => a - b);
  }

  /** The piece a Buy or Tube action describes, choosing the torus representative that can be placed. */
  private decodePlacement(action: Action): Placement {
    const kind = action & 7;
    const which = (action >>> 3) & 7;
    const t = (action >>> 6) & 7;
    const tx = (action >>> 9) & 31;
    const ty = (action >>> 14) & 31;
    const def = kind === ActionKind.Buy ? this.shelf[which]!.module : which;
    const shape = orient(kind === ActionKind.Buy ? this.config.modules[def]! : TUBES[which]!, t);
    const found: Placement[] = [];
    for (let x = tx - HUB_AT - 64; x <= tx - HUB_AT + 64; x += 32) {
      for (let y = ty - HUB_AT - 64; y <= ty - HUB_AT + 64; y += 32) {
        const p = this.tryPlaceQuietly(makePiece(kind === ActionKind.Buy ? 'module' : 'tube', def, t, shape, x, y));
        if (p) found.push(p);
      }
    }
    if (found.length !== 1) throw new Error(`action ${action} fits ${found.length} places`);
    return found[0]!;
  }

  private tryPlaceQuietly(piece: Piece): Placement | null {
    const saved = { ...this.events };
    const result = this.tryPlace(piece);
    for (const k of Object.keys(this.events)) {
      if (saved[k] === undefined) delete this.events[k];
      else this.events[k] = saved[k];
    }
    return result;
  }

  /** What a legal Buy or Tube action would do to the station; used by the random action picker. */
  describe(action: Action): PlacementStats {
    const { piece, sealed } = this.decodePlacement(action);
    const station = this.players[this.seat]!.pieces;
    const at = lookup(station);
    const span = (pieces: Piece[], axis: 0 | 1): number => {
      const v = pieces.flatMap((p) => p.cells.map((c) => c[axis]));
      return Math.max(...v) - Math.min(...v) + 1;
    };
    return {
      meets: piece.hatches.filter((h) => hatchMeets(h, at)).length,
      contacts: edgeNeighbours(piece).filter(([x, y]) => at(x, y) !== undefined).length,
      seals: sealed.length,
      widthGain: span([...station, piece], 0) - span(station, 0),
      heightGain: span([...station, piece], 1) - span(station, 1),
    };
  }

  apply(action: Action): void {
    const kind = action & 7;
    if (this.phase === Phase.Tags) {
      this.tags[this.seat] = [...TAG_PERMUTATIONS[action >>> 3]!];
      if (this.seat < this.config.players - 1) {
        this.seat++;
      } else {
        this.phase = Phase.Turn;
        this.seat = this.startSeat;
        this.turnsDone = 0;
        this.boughtThisRound = false;
        this.startTurn();
      }
    } else if (kind === ActionKind.Scavenge) {
      this.players[this.seat]!.coins += this.config.scavengeCoins;
      this.useAction();
    } else if (kind === ActionKind.Buy) {
      this.buy(action);
    } else if (kind === ActionKind.Tube) {
      this.tube(action);
    } else {
      this.endTurn();
    }
  }

  private startTurn(): void {
    this.actionsLeft = 1;
    this.actionsTaken = 0;
    this.tubeBought = false;
    this.reactorUsed = false;
  }

  private useAction(): void {
    this.actionsLeft--;
    this.actionsTaken++;
  }

  private buy(action: Action): void {
    const slot = (action >>> 3) & 7;
    const placement = this.decodePlacement(action);
    const price = this.price(slot);
    const me = this.players[this.seat]!;
    this.countPrice(slot);
    placement.piece.debt = price.debt;
    placement.piece.debtTo = price.debt > 0 ? price.owner : -1;
    const now = price.toBank + price.toOwner - price.bounty;
    if (now < 0) this.count('purchase with a net gain');
    if (now === 0) this.count('purchase for exactly nothing');
    if (price.debt >= 10) this.count('debt of 10 or more');
    me.coins -= now;
    this.players[price.owner]!.coins += price.toOwner;
    this.shelf[slot] = null;
    this.boughtThisRound = true;
    this.useAction();
    this.resolve(placement);
  }

  private countPrice(slot: number): void {
    const age = this.shelf[slot]!.age;
    const tags = this.tags.map((t) => t![slot]!);
    const rivals = tags.filter((_, i) => i !== this.seat);
    if (rivals.filter((t) => t === Math.max(...rivals)).length > 1) this.count('tie for owner');
    if (age >= 3) this.count('bought at age 3+');
    if (age >= 1) this.count('bought at age 1+');
    if (age >= 6) this.count('bought at age 6+');
  }

  private tube(action: Action): void {
    const placement = this.decodePlacement(action);
    const me = this.players[this.seat]!;
    if (me.freeTubes > 0) {
      me.freeTubes--;
      this.count('free tube used');
    } else {
      me.coins -= this.config.tubeCost;
      this.tubeBought = true;
    }
    this.resolve(placement);
  }

  private resolve({ piece, sealed }: Placement): void {
    const me = this.players[this.seat]!;
    me.pieces.push(piece);
    const creditors = new Set<number>();
    for (const p of sealed) {
      if (p.debt === 0) continue;
      this.count('debt paid');
      if (p !== piece) this.count('old debt paid on sealing');
      me.coins -= p.debt;
      this.players[p.debtTo]!.coins += p.debt;
      creditors.add(p.debtTo);
      p.debt = 0;
      p.debtTo = -1;
    }
    if (creditors.size > 1) this.count('debts to different players paid at once');
    if (me.coins < 0) throw new Error('negative coins');
    for (const p of sealed) {
      const def = this.config.modules[p.def]!;
      this.count(`sealed type ${def.type}`);
      if (def.type === 2) me.freeTubes++;
      if (def.type === 3) me.coins += this.config.engineCoinsPerHatch * p.hatches.length;
      if (def.type === 4) {
        if (this.reactorUsed) {
          this.count('second reactor in a turn');
        } else {
          this.reactorUsed = true;
          this.actionsLeft++;
          if (piece.kind === 'tube') this.count('reactor sealed by a tube');
        }
      }
    }
    this.deal.contracts.forEach((contract, i) => {
      if (me.contractPoints[i] !== 0 || this.done(this.seat, i)) return;
      if (!contractMet(contract, me.pieces, this.config.modules)) return;
      const first = this.players.every((_, seat) => !this.done(seat, i));
      this.completed.add(`${this.seat}:${i}`);
      me.contractPoints[i] = first ? this.config.contractFirst : this.config.contractLater;
      this.count(`contract ${contract} completed`);
      if (!first) this.count('contract completed second');
    });
  }

  /** Completion is remembered separately from points, which may be configured as 0. */
  private completed = new Set<string>();
  private done(seat: number, contractIndex: number): boolean {
    return this.completed.has(`${seat}:${contractIndex}`);
  }

  private endTurn(): void {
    const n = this.config.players;
    this.turnsDone++;
    if (this.turnsDone < n) {
      this.seat = (this.seat + 1) % n;
      this.startTurn();
      return;
    }
    for (const item of this.shelf) if (item) item.age++;
    this.actionsLeft = 0;
    this.actionsTaken = 0;
    this.tubeBought = false;
    if (this.lastRound || !this.boughtThisRound) {
      this.count(this.lastRound ? 'game ends on last round' : 'game ends because nobody bought');
      this.phase = Phase.Over;
      this.seat = -1;
      this.tags = this.players.map(() => null);
      return;
    }
    this.round++;
    this.startSeat = (this.startSeat + 1) % n;
    for (let slot = 0; slot < 5; slot++) {
      if (!this.shelf[slot] && this.deckNext < this.deal.order.length) {
        this.shelf[slot] = { module: this.deal.order[this.deckNext++]!, age: 0 };
      }
    }
    this.lastRound = this.deckNext === this.deal.order.length;
    if (this.lastRound && this.shelf.includes(null)) this.count('partial last shelf');
    this.phase = Phase.Tags;
    this.seat = 0;
    this.tags = this.players.map(() => null);
  }

  view(): GameView {
    return {
      phase: this.phase as GameView['phase'],
      round: this.round,
      lastRound: this.lastRound,
      startSeat: this.startSeat,
      seat: this.seat,
      actionsLeft: this.phase === Phase.Turn ? this.actionsLeft : 0,
      mayEndTurn: this.phase === Phase.Turn && this.actionsTaken > 0,
      tubeBought: this.tubeBought,
      shelf: this.shelf.map((item) => (item ? { ...item } : null)),
      deckLeft: this.deal.order.length - this.deckNext,
      tags: this.tags.map((t) => (t ? [...t] : null)),
      players: this.players.map((player) => {
        const at = lookup(player.pieces);
        return {
          coins: player.coins,
          freeTubes: player.freeTubes,
          pieces: player.pieces.map((p) => ({
            kind: p.kind,
            def: p.def,
            orientation: p.orientation,
            x: wrap(p.x + HUB_AT),
            y: wrap(p.y + HUB_AT),
            airtight: isAirtight(p, at),
            debt: p.debt,
            debtTo: p.debtTo,
          })),
          contractPoints: [...player.contractPoints],
        };
      }),
    };
  }

  scores(): ScoreBreakdown[] {
    const { modules: defs, neighbourPoints, demandPoints, coinsPerPoint } = this.config;
    const countType = (player: Player, type: number): number =>
      player.pieces.filter((p) => p.kind === 'module' && defs[p.def]!.type === type).length;
    return this.players.map((player) => {
      const at = lookup(player.pieces);
      let printed = 0;
      let neighbours = 0;
      let blocked = 0;
      let quarters = 0;
      let gardens = 0;
      for (const piece of player.pieces) {
        for (const h of piece.hatches) {
          const faced = at(h[0] + DX[h[2]]!, h[1] + DY[h[2]]!);
          if (faced !== undefined && !hatchMeets(h, at)) blocked -= 1;
        }
        if (piece.kind !== 'module') continue;
        const def = defs[piece.def]!;
        printed += def.points;
        if (def.names) {
          const matching = touching(piece, at).filter((n) => n.kind === 'module' && defs[n.def]!.type === def.names!.type);
          neighbours += def.names.sign * neighbourPoints * matching.length;
        }
        if (!isAirtight(piece, at)) continue;
        if (def.type === 0) quarters += Math.min(4, touching(piece, at).length);
        if (def.type === 1) {
          const empty = new Set(edgeNeighbours(piece).filter(([x, y]) => at(x, y) === undefined).map(([x, y]) => key(x, y)));
          gardens += Math.min(4, empty.size);
        }
      }
      const contracts = player.contractPoints.reduce((a, b) => a + b, 0);
      let demand = 0;
      for (const type of this.deal.demand) {
        const mine = countType(player, type);
        if (mine > 0 && this.players.every((other) => countType(other, type) <= mine)) demand += demandPoints;
      }
      const coins = coinsPerPoint === 0 ? 0 : Math.floor(player.coins / coinsPerPoint);
      const total = printed + neighbours + blocked + quarters + gardens + contracts + demand + coins;
      return { printed, neighbours, blocked, quarters, gardens, contracts, demand, coins, total };
    });
  }
}

export const createReferenceGame: CreateReferenceGame = (config, deal) => new RefGame(config, deal);
