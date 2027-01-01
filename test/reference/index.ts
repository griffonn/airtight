/**
 * The reference model of Airtight (docs/rules/v1.md), Stake pricing only. A second implementation for differential
 * testing: plain objects, brute force, everything about a station recomputed from its pieces.
 */
import {
  ActionKind, Contract, ModuleType, Phase,
  type Action, type Config, type CreateReferenceGame, type Deal, type GameView, type ReferenceGame, type ScoreBreakdown,
  type Shape,
} from '../../src/engine/types.ts';
import { HUB, STEP, TUBES, TUBE_SHAPES, behind, opposite, orientations } from './geometry.ts';
import {
  airtightModules, birds, blockedHatches, bounds, cellKey, connections, groupHug, hasLoop, linked, modulesToHub, occupancy,
  oneOfEach, pieceAt, place, touching, type Piece,
} from './station.ts';

export const MAX_SPAN = 31;
export const MAX_PIECES = 64;
export const HUB_AT = 15;

/** All permutations of 1..5 in lexicographic order. */
export const PERMUTATIONS: readonly (readonly number[])[] = (function permute(rest: number[]): number[][] {
  return rest.length === 0 ? [[]] : rest.flatMap((v) => permute(rest.filter((u) => u !== v)).map((p) => [v, ...p]));
})([1, 2, 3, 4, 5]);

export function encodeTags(tags: readonly number[]): Action {
  const index = PERMUTATIONS.findIndex((p) => p.join() === tags.join());
  if (index < 0) throw new Error(`not a permutation: ${tags.join()}`);
  return (ActionKind.Tags | (index << 3)) >>> 0;
}
/** x and y are grid coordinates; the action carries them modulo 32. */
export const encodePlace = (kind: 1 | 2, what: number, orientation: number, x: number, y: number): Action =>
  (kind | (what << 3) | (orientation << 6) | ((x & 31) << 9) | ((y & 31) << 14)) >>> 0;
export const SCAVENGE: Action = ActionKind.Scavenge;
export const END_TURN: Action = ActionKind.EndTurn;

export interface Player {
  coins: number;
  freeTubes: number;
  pieces: Piece[];
  /** The tomatoes of the airtight gardens. */
  tomatoes: Map<Piece, number>;
  /** Per entry of Deal.contracts; null if not completed. */
  contracts: (number | null)[];
}

export class Reference implements ReferenceGame {
  readonly config: Config;
  readonly deal: Deal;
  /** Notable things that happened, for coverage counts. */
  readonly events: string[] = [];
  phase: Phase = Phase.Tags;
  round = 0;
  lastRound = false;
  /** The seats in this round's turn order, fixed when the round starts. */
  order: number[];
  shelf: ({ module: number; age: number } | null)[];
  deckNext = 5;
  tags: (readonly number[] | null)[];
  players: Player[];
  /** How many seats have finished their turn this round. */
  turnsDone = 0;
  actionsLeft = 0;
  acted = false;
  tubeBought = false;
  reactorsThisTurn = 0;
  boughtThisRound = false;
  /** Rounds in a row, up to now, in which nobody bought a module. */
  idleRounds = 0;

  constructor(config: Config, deal: Deal) {
    this.config = config;
    this.deal = deal;
    this.order = Array.from({ length: config.players }, (_, i) => (deal.startSeat + i) % config.players);
    this.shelf = [0, 1, 2, 3, 4].map((i) => ({ module: deal.order[i]!, age: 0 }));
    this.tags = Array.from({ length: config.players }, () => null);
    this.players = Array.from({ length: config.players }, () => ({
      coins: config.startCoins,
      freeTubes: 0,
      pieces: [place('hub', 0, 0, HUB, HUB_AT, HUB_AT)],
      tomatoes: new Map<Piece, number>(),
      contracts: [null, null, null],
    }));
  }

  seat(): number {
    if (this.phase === Phase.Over) return -1;
    if (this.phase === Phase.Tags) return this.tags.filter((t) => t !== null).length;
    return this.order[this.turnsDone]!;
  }

  current(): Player {
    return this.players[this.seat()]!;
  }

  mayEndTurn(): boolean {
    return this.phase === Phase.Turn && this.acted;
  }

  view(): GameView {
    return {
      phase: this.phase,
      round: this.round,
      lastRound: this.lastRound,
      startSeat: this.order[0]!,
      order: [...this.order],
      seat: this.seat(),
      actionsLeft: this.phase === Phase.Turn ? this.actionsLeft : 0,
      mayEndTurn: this.mayEndTurn(),
      tubeBought: this.phase === Phase.Turn && this.tubeBought,
      shelf: this.shelf.map((s) => (s ? { module: s.module, age: s.age } : null)),
      deckLeft: this.deal.order.length - this.deckNext,
      tags: this.tags.map((t) => (t ? [...t] : null)),
      players: this.players.map((p) => {
        const sealed = airtightModules(p.pieces);
        return {
          coins: p.coins,
          freeTubes: p.freeTubes,
          pieces: p.pieces.map((q, i) => ({
            kind: q.kind,
            def: q.def,
            orientation: q.orientation,
            x: q.x & 31,
            y: q.y & 31,
            airtight: sealed.has(i),
          })),
          contractPoints: p.contracts.map((c) => c ?? 0),
          tomatoes: [...p.tomatoes.values()].reduce((sum, n) => sum + n, 0),
        };
      }),
    };
  }

  shapeOf(kind: 1 | 2, what: number): Shape {
    return kind === ActionKind.Buy ? this.config.modules[this.shelf[what]!.module]! : TUBES[what]!;
  }

  /**
   * Every legal place for slot or tube `what` in the current seat's station: each orientation at each position near the
   * station. Affordability is not looked at here.
   */
  placements(kind: 1 | 2, what: number): { action: Action; piece: Piece }[] {
    const pieces = this.current().pieces;
    if (pieces.length >= MAX_PIECES) return [];
    const map = occupancy(pieces);
    const { minX, maxX, minY, maxY } = bounds(pieces);
    const closed = new Set(pieces.flatMap((p) => p.behind.map((c) => cellKey(c[0], c[1]))));
    // For every open hatch of the station: the cell it faces and the side a new hatch there needs.
    const wanted = new Set<string>();
    for (const p of pieces) {
      for (const [x, y, side] of p.hatches) {
        const fx = x + STEP[side]![0];
        const fy = y + STEP[side]![1];
        if (pieceAt(map, fx, fy) === undefined) wanted.add(`${fx},${fy},${opposite(side)}`);
      }
    }
    const def = kind === ActionKind.Buy ? this.shelf[what]!.module : what;
    const result: { action: Action; piece: Piece }[] = [];
    for (const o of orientations(this.shapeOf(kind, what))) {
      for (let x = minX - o.w; x <= maxX + 1; x++) {
        for (let y = minY - o.h; y <= maxY + 1; y++) {
          if (!o.shape.hatches.some((h) => wanted.has(`${h[0] + x},${h[1] + y},${h[2]}`))) continue;
          if (o.shape.cells.some((c) => map.has(cellKey(c[0] + x, c[1] + y)))) continue;
          if (o.shape.cells.some((c) => closed.has(cellKey(c[0] + x, c[1] + y))) || behind(o.shape).some((c) => map.has(cellKey(c[0] + x, c[1] + y)))) {
            this.events.push('exhaust in the way');
            continue;
          }
          const wide = Math.max(maxX, x + o.w - 1) - Math.min(minX, x) + 1;
          const tall = Math.max(maxY, y + o.h - 1) - Math.min(minY, y) + 1;
          if (wide > MAX_SPAN || tall > MAX_SPAN) {
            this.events.push('span limit binding');
            continue;
          }
          const piece = place(kind === ActionKind.Buy ? 'module' : 'tube', def, o.t, o.shape, x, y);
          result.push({ action: encodePlace(kind, what, o.t, x, y), piece });
        }
      }
    }
    return result;
  }

  /** What buying a slot means for the current seat. */
  price(slot: number): { top: number; owner: number; own: number; bounty: number; ties: number } {
    const buyer = this.seat();
    const n = this.config.players;
    let top = 0;
    let owner = -1;
    let ties = 0;
    // Clockwise from the buyer, so the first of the highest is the owner.
    for (let d = 1; d < n; d++) {
      const s = (buyer + d) % n;
      const tag = this.tags[s]![slot]!;
      if (tag > top) [top, owner, ties] = [tag, s, 1];
      else if (tag === top) ties++;
    }
    return { top, owner, own: this.tags[buyer]![slot]!, bounty: this.shelf[slot]!.age * this.config.bountyPerRound, ties };
  }

  mayTube(): boolean {
    const player = this.current();
    if (player.freeTubes > 0) return true;
    if (this.config.tubeTakesAction && this.actionsLeft === 0) return false;
    return !this.tubeBought && player.coins >= this.config.tubeCost;
  }

  legalActions(): Action[] {
    if (this.phase === Phase.Over) return [];
    if (this.phase === Phase.Tags) return PERMUTATIONS.map((_, i) => (ActionKind.Tags | (i << 3)) >>> 0);
    const player = this.current();
    const actions: Action[] = [];
    if (this.actionsLeft > 0) {
      actions.push(SCAVENGE);
      this.shelf.forEach((item, slot) => {
        if (!item) return;
        const { top, own, bounty } = this.price(slot);
        if (player.coins + bounty < top + own) return;
        for (const p of this.placements(ActionKind.Buy, slot)) actions.push(p.action);
      });
    }
    if (this.mayTube()) {
      for (const t of TUBE_SHAPES) for (const p of this.placements(ActionKind.Tube, t)) actions.push(p.action);
    }
    if (this.mayEndTurn()) actions.push(END_TURN);
    return actions.sort((a, b) => a - b);
  }

  apply(action: Action): void {
    const kind = action & 7;
    if (kind === ActionKind.Tags) {
      this.tags[this.seat()] = PERMUTATIONS[action >>> 3]!;
      if (this.tags.every((t) => t !== null)) {
        this.phase = Phase.Turn;
        this.turnsDone = 0;
        this.startTurn();
      }
    } else if (kind === ActionKind.Scavenge) {
      if (this.acted) this.events.push('extra action used to scavenge');
      this.current().coins += this.config.scavengeCoins;
      this.actionsLeft--;
      this.acted = true;
    } else if (kind === ActionKind.EndTurn) {
      if (this.actionsLeft > 0) this.events.push('extra action declined');
      this.turnsDone++;
      if (this.turnsDone === this.config.players) this.endRound();
      else this.startTurn();
    } else {
      this.applyPlacement(action);
    }
  }

  private startTurn(): void {
    this.actionsLeft = 1;
    this.acted = false;
    this.tubeBought = false;
    this.reactorsThisTurn = 0;
  }

  /** A garden grows up to one more tomato than it has hatches. */
  private growTomatoes(): void {
    for (const player of this.players) {
      for (const [garden, n] of player.tomatoes) {
        const most = garden.hatches.length + 1;
        if (n === most) this.events.push(`garden full, ${garden.hatches.length} hatches`);
        player.tomatoes.set(garden, Math.min(most, n + 1));
      }
    }
  }

  private endRound(): void {
    this.growTomatoes();
    for (const item of this.shelf) if (item) item.age++;
    this.tags = this.tags.map(() => null);
    this.actionsLeft = 0;
    this.acted = false;
    this.tubeBought = false;
    this.idleRounds = this.boughtThisRound ? 0 : this.idleRounds + 1;
    if (!this.boughtThisRound) this.events.push('round without a purchase');
    if (this.idleRounds === 5) this.events.push('five rounds without a purchase in a row');
    if (this.lastRound) {
      if (!this.boughtThisRound) this.events.push('last round without a purchase');
      this.events.push('deck-out ending');
      this.phase = Phase.Over;
      return;
    }
    this.round++;
    this.order = this.nextOrder();
    this.phase = Phase.Tags;
    this.boughtThisRound = false;
    for (let slot = 0; slot < 5; slot++) {
      if (!this.shelf[slot] && this.deckNext < this.deal.order.length) {
        this.shelf[slot] = { module: this.deal.order[this.deckNext++]!, age: 0 };
      }
    }
    if (this.deckNext === this.deal.order.length) {
      this.lastRound = true;
      if (this.shelf.includes(null)) this.events.push('partial last shelf');
    }
  }

  /** Fewest modules first; of equals, whoever played later in the round just ended goes first. */
  private nextOrder(): number[] {
    const modules = (seat: number) => this.players[seat]!.pieces.filter((p) => p.kind === 'module').length;
    // Latest player first; the sort is stable, so equals stay that way round.
    const next = [...this.order].reverse().sort((a, b) => modules(a) - modules(b));
    const counts = next.map(modules);
    const distinct = new Set(counts).size;
    if (distinct < next.length) this.events.push('turn order tie');
    if (distinct > 1) this.events.push('turn order by modules');
    if (counts.some((c, i) => counts[i + 2] === c)) this.events.push('turn order tie of three or more');
    if (next.some((s, i) => s !== (next[0]! + i) % next.length)) this.events.push('turn order not clockwise');
    return next;
  }

  private applyPlacement(action: Action): void {
    const player = this.current();
    const kind = (action & 7) as 1 | 2;
    const what = (action >>> 3) & 7;
    const found = this.placements(kind, what).find((p) => p.action === action);
    if (!found) throw new Error(`reference: illegal placement ${action}`);
    const before = airtightModules(player.pieces);

    // 1. Pay.
    if (kind === ActionKind.Buy) {
      const { top, owner, own, bounty, ties } = this.price(what);
      if (this.actionsLeft <= 0 || player.coins + bounty < top + own) throw new Error('reference: illegal buy');
      if (ties > 1) this.events.push('tag tie between rivals');
      if (bounty > top + own) this.events.push('purchase with net gain');
      if (player.coins < top + own) this.events.push('purchase affordable only thanks to the bounty');
      if (this.shelf[what]!.age >= 10) this.events.push('purchase at age 10 or more');
      if (this.idleRounds >= 5) this.events.push('purchase after five rounds without one');
      player.coins += bounty - top - own;
      this.players[owner]!.coins += top;
      this.shelf[what] = null;
      this.actionsLeft--;
      this.acted = true;
      this.boughtThisRound = true;
    } else if (player.freeTubes > 0) {
      player.freeTubes--;
      this.events.push('free tube used');
    } else {
      if (!this.mayTube()) throw new Error('reference: illegal tube');
      player.coins -= this.config.tubeCost;
      this.tubeBought = true;
      if (this.config.tubeTakesAction) {
        this.actionsLeft--;
        this.acted = true;
        this.events.push('tube bought with an action');
      }
    }
    player.pieces.push(found.piece);
    if (player.pieces.length === MAX_PIECES) this.events.push('64 pieces reached');
    if (found.piece.cells.some(([x, y]) => x < 0 || x > 31 || y < 0 || y > 31)) this.events.push('station wraps the torus');

    // 2. Modules that just became airtight.
    for (const i of airtightModules(player.pieces)) {
      if (before.has(i)) continue;
      const def = this.config.modules[player.pieces[i]!.def]!;
      this.events.push(`airtight ${['quarters', 'garden', 'tank', 'engine', 'reactor'][def.type]}`);
      if (def.type === ModuleType.Tank) player.freeTubes++;
      if (def.type === ModuleType.Engine) {
        const cells = player.pieces[i]!.behind.length;
        if (cells > 0) {
          this.events.push('airtight engine with an exhaust');
          player.coins += this.config.engineCoinsPerExhaustCell * cells;
        }
      }
      if (def.type === ModuleType.Garden) {
        this.events.push(`airtight garden, ${def.hatches.length} hatches`);
        player.tomatoes.set(player.pieces[i]!, 1);
      }
      if (def.type === ModuleType.Reactor) {
        if (this.reactorsThisTurn > 0) this.events.push('second reactor in a turn');
        if (kind === ActionKind.Tube) this.events.push('reactor sealed by a tube');
        if (!this.acted) this.events.push('reactor sealed before the mandatory action');
        this.reactorsThisTurn++;
        this.actionsLeft++;
      }
    }

    // 3. Contracts.
    this.deal.contracts.forEach((contract, i) => {
      if (player.contracts[i] !== null || !this.completes(player.pieces, contract)) return;
      const later = this.players.some((p) => p.contracts[i] !== null);
      player.contracts[i] = later ? this.config.contractLater : this.config.contractFirst;
      this.events.push(`contract ${contract} ${later ? 'later' : 'first'}`);
    });
  }

  completes(pieces: readonly Piece[], contract: Contract): boolean {
    const modules = this.config.modules;
    switch (contract) {
      case Contract.OneOfEach: return oneOfEach(pieces, modules);
      case Contract.Birds: return birds(pieces, modules);
      case Contract.HoldYourBreath: return airtightModules(pieces).size >= 7;
      case Contract.Circles: return hasLoop(pieces);
      case Contract.GroupHug: return groupHug(pieces);
    }
  }

  scores(): ScoreBreakdown[] {
    const modules = this.config.modules;
    const counts = this.players.map((p) =>
      this.deal.demand.map((type) => p.pieces.filter((q) => q.kind === 'module' && modules[q.def]!.type === type).length),
    );
    return this.players.map((player, seat) => {
      const pieces = player.pieces;
      const touch = touching(pieces);
      const sealed = airtightModules(pieces);
      let printed = 0;
      let neighbours = 0;
      let quarters = 0;
      let gardens = 0;
      pieces.forEach((piece, i) => {
        if (piece.kind !== 'module') return;
        const def = modules[piece.def]!;
        printed += def.points;
        if (def.icons) {
          const { points, by, types } = def.icons;
          const others = by === 'link' ? linked(pieces, i) : touch[i]!;
          const n = [...others].filter((j) => pieces[j]!.kind === 'module' && types.includes(modules[pieces[j]!.def]!.type)).length;
          neighbours += points * n;
        }
        if (sealed.has(i) && def.type === ModuleType.Quarters) quarters += Math.min(6, 2 * modulesToHub(pieces, i));
        gardens += player.tomatoes.get(piece) ?? 0;
      });
      const blocked = 0 - blockedHatches(pieces);
      const contracts = player.contracts.reduce<number>((sum, c) => sum + (c ?? 0), 0);
      let demand = 0;
      this.deal.demand.forEach((_, d) => {
        const most = Math.max(...counts.map((c) => c[d]!));
        if (most >= 1 && counts[seat]![d] === most) demand += this.config.demandPoints;
      });
      const coins = this.config.coinsPerPoint === 0 ? 0 : Math.floor(player.coins / this.config.coinsPerPoint);
      const total = printed + neighbours + blocked + quarters + gardens + contracts + demand + coins;
      return { printed, neighbours, blocked, quarters, gardens, contracts, demand, coins, total };
    });
  }

  /** Facts about one legal placement, for the action picker. `placement` comes from placements(). */
  describe(piece: Piece): { meets: number; spanX: number; spanY: number; seals: number; touches: number } {
    const pieces = this.current().pieces;
    const after = [...pieces, piece];
    const last = after.length - 1;
    const { minX, maxX, minY, maxY } = bounds(after);
    return {
      meets: connections(after)[last]!.size,
      spanX: maxX - minX + 1,
      spanY: maxY - minY + 1,
      seals: airtightModules(after).size - airtightModules(pieces).size,
      touches: touching(after)[last]!.size,
    };
  }
}

export const createReferenceGame: CreateReferenceGame = (config, deal) => new Reference(config, deal);
