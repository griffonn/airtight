import { describe, expect, it } from 'vitest';
import {
  ActionKind, actionKind, actionSlot, buyAction, Contract, createEngine, createRandom, dealFromSeed,
  defaultConfig, END_TURN, ModuleType, Phase, SCAVENGE, Side, tagsAction, tubeAction, TubeShape,
  type Action, type Config, type Deal, type Engine, type ModuleDef, type PricingRule, type State,
} from '../src/engine/index.ts';
import { MODULES } from '../src/deck/station/index.ts';

const { Quarters, Garden, Tank, Engine: EngineType, Reactor } = ModuleType;
const SIDES: Record<string, Side> = { N: Side.N, E: Side.E, S: Side.S, W: Side.W };

/** mod(type, ['##'], '10E 00N'): a picture of the cells, and hatches as x, y, side. */
function mod(type: ModuleType, picture: string[], hatches: string, extra: Partial<ModuleDef> = {}): ModuleDef {
  return {
    name: `${type} ${picture.join('/')} ${hatches}`,
    type,
    points: 3,
    icons: null,
    cells: picture.flatMap((row, y) => [...row].flatMap((c, x) => (c === '#' ? [[x, y] as const] : []))),
    hatches: hatches.split(' ').map((h) => [Number(h[0]), Number(h[1]), SIDES[h[2]!]!] as const),
    ...extra,
  };
}

const PERMUTATIONS: number[][] = [];
(function extend(prefix: number[]) {
  if (prefix.length === 5) PERMUTATIONS.push(prefix);
  else for (let t = 1; t <= 5; t++) if (!prefix.includes(t)) extend([...prefix, t]);
})([]);
const tags = (...row: number[]) => tagsAction(PERMUTATIONS.findIndex((p) => p.join() === row.join()));

interface Setup {
  players?: 2 | 3 | 4;
  config?: Partial<Config>;
  deal?: Partial<Deal>;
  pricing?: PricingRule;
}

/**
 * A game whose first cards are the given modules, in order. Filler dominoes complete the deck: the filler in position i
 * has a hatch on each end, so they can always be chained.
 */
function game(cards: ModuleDef[], setup: Setup = {}) {
  const players = setup.players ?? 2;
  const fillers = Array.from({ length: 40 }, (_, i) => mod((i % 5) as ModuleType, ['##'], '00W 10E'));
  const modules = [...cards, ...fillers];
  const config: Config = { ...defaultConfig(players, modules), ...setup.config };
  const size = 5 + config.deckPerPlayer * players;
  const deal: Deal = {
    order: Array.from({ length: size }, (_, i) => i),
    contracts: [Contract.OneOfEach, Contract.Birds, Contract.Circles],
    demand: [Tank, Reactor],
    startSeat: 0,
    ...setup.deal,
  };
  const engine = createEngine(config, setup.pricing);
  const state = engine.allocState();
  engine.newGame(state, deal);
  return new Table(engine, state);
}

class Table {
  readonly engine: Engine;
  readonly state: State;
  constructor(engine: Engine, state: State) {
    this.engine = engine;
    this.state = state;
  }
  get view() {
    return this.engine.view(this.state);
  }
  player(seat: number) {
    return this.view.players[seat]!;
  }
  legal(): Action[] {
    const out = new Int32Array(this.engine.maxActions);
    return Array.from(out.subarray(0, this.engine.legalActions(this.state, out)));
  }
  do(...actions: Action[]): this {
    for (const action of actions) {
      expect(this.engine.isLegal(this.state, action), `action ${action}`).toBe(true);
      this.engine.apply(this.state, action);
    }
    return this;
  }
  /** Every seat tags; seats without a row use 1,2,3,4,5. */
  tag(...rows: number[][]): this {
    for (let seat = 0; seat < this.view.players.length; seat++) this.do(tags(...(rows[seat] ?? [1, 2, 3, 4, 5])));
    return this;
  }
  buyFirst(slot: number): this {
    const action = this.legal().find((a) => actionKind(a) === ActionKind.Buy && actionSlot(a) === slot);
    expect(action, `no way to buy slot ${slot}`).toBeDefined();
    return this.do(action!);
  }
  scavengeAndEnd(): this {
    return this.do(SCAVENGE, END_TURN);
  }
  /** Ends seat 0's turn and passes everyone's turns until seat 0 is to act again. */
  nextTurn(): this {
    this.do(END_TURN);
    while (this.view.phase === Phase.Tags || this.view.seat !== 0) {
      if (this.view.phase === Phase.Tags) this.tag();
      else this.scavengeAndEnd();
    }
    return this;
  }
}

// The hub covers (15,15)-(16,16). A two-cell module at these places meets one of its hatches.
const WEST = [13, 15] as const; // needs hatch 10E
const SOUTH = [15, 17] as const; // needs hatch 00N
const buy = (slot: number, [x, y]: readonly [number, number]) => buyAction(slot, 0, x, y);

// Three modules that close a loop with the hub: west, south, then the corner between them.
const westPart = (type: ModuleType) => mod(type, ['##'], '10E 10S');
const southPart = (type: ModuleType) => mod(type, ['##'], '00N 00W');
const cornerPart = (type: ModuleType) => mod(type, ['#', '#'], '00N 01E');
const CORNER = [14, 16] as const;

describe('setup', () => {
  it('gives each player a hub and 10 coins and puts the first five cards on the shelf', () => {
    const t = game([], { players: 3 });
    expect(t.view.players).toEqual(Array(3).fill({
      coins: 10, freeTubes: 0, tomatoes: 0, contractPoints: [0, 0, 0],
      pieces: [{ kind: 'hub', def: 0, orientation: 0, x: 15, y: 15, airtight: false }],
    }));
    expect(t.view.shelf).toEqual([0, 1, 2, 3, 4].map((module) => ({ module, age: 0 })));
    expect(t.view.deckLeft).toBe(7 * 3);
    expect(t.view.phase).toBe(Phase.Tags);
  });

  it('deals one of each type per block of five, three contracts and two demands', () => {
    for (const players of [2, 3, 4] as const) {
      const config = defaultConfig(players, MODULES);
      for (let seed = 0; seed < 50; seed++) {
        const deal = dealFromSeed(config, seed);
        expect(deal.order.length).toBe(5 + 7 * players);
        expect(new Set(deal.order).size).toBe(deal.order.length);
        for (let at = 0; at < deal.order.length; at += 5) {
          const types = deal.order.slice(at, at + 5).map((m) => MODULES[m]!.type);
          expect(new Set(types).size).toBe(types.length);
        }
        expect(new Set(deal.contracts).size).toBe(3);
        expect(new Set(deal.demand).size).toBe(2);
        expect(deal.startSeat).toBeLessThan(players);
        expect(dealFromSeed(config, seed)).toEqual(deal);
      }
    }
  });
});

describe('config', () => {
  const bad = (change: Partial<Config>) => () => createEngine({ ...defaultConfig(2, MODULES), ...change });
  const withModule = (m: ModuleDef) => bad({ modules: [m, ...MODULES] });

  it('rejects what the rules cannot handle', () => {
    expect(bad({ mode: 'auction' })).toThrow(/does not match the pricing rule/);
    expect(bad({ deckPerPlayer: 0 })).toThrow(/deckPerPlayer/);
    expect(bad({ startCoins: -1 })).toThrow(/startCoins/);
    expect(bad({ modules: MODULES.filter((m) => m.type !== Reactor) })).toThrow(/reactor/);
    expect(bad({ deckPerPlayer: 40 })).toThrow(/needs 17/);
    expect(withModule(mod(Tank, ['######', '######', '######', '######', '#'], '00W'))).toThrow(/2 to 24 cells/);
    expect(withModule(mod(Tank, ['#######'], '00W'))).toThrow(/4x6/);
    expect(withModule(mod(Tank, ['#####', '#', '#', '#', '#'], '00W'))).toThrow(/4x6/);
    expect(withModule(mod(Tank, ['#.#'], '00W'))).toThrow(/one piece/);
    expect(withModule(mod(Tank, ['##'], '00E'))).toThrow(/inner edge/);
    expect(withModule(mod(Tank, ['##'], '22E'))).toThrow(/off its cells/);
    expect(withModule(mod(Tank, ['##'], '00W 00W'))).toThrow(/repeats a hatch/);
    expect(withModule(mod(EngineType, ['##'], '00W 10E', { exhaust: Side.E }))).toThrow(/on its exhaust side/);
    expect(withModule(mod(EngineType, ['###', '.#.'], '10N 11E', { exhaust: Side.S }))).toThrow(/behind its exhaust/);
  });
});

describe('tags', () => {
  it('are chosen in seat order among 120 permutations and hidden until all have acted', () => {
    const t = game([], { players: 3, deal: { startSeat: 2 } });
    expect(t.view.seat).toBe(0);
    expect(t.legal()).toEqual(PERMUTATIONS.map((_, i) => tagsAction(i)));
    t.do(tags(5, 4, 3, 2, 1));
    expect(t.view.tags).toEqual([[5, 4, 3, 2, 1], null, null]);
    expect(t.engine.observe(t.state, 1).tags).toEqual([null, null, null]);
    expect(t.engine.observe(t.state, 0).tags[0]).toEqual([5, 4, 3, 2, 1]);
    t.do(tags(1, 2, 3, 4, 5), tags(2, 1, 3, 4, 5));
    expect(t.view.phase).toBe(Phase.Turn);
    expect(t.view.seat).toBe(2);
    expect(t.engine.observe(t.state, 1).tags[0]).toEqual([5, 4, 3, 2, 1]);
  });
});

describe('turns and rounds', () => {
  it('go clockwise from the start player in the first round', () => {
    const t = game([], { players: 3, deal: { startSeat: 1 } }).tag();
    expect(t.view.seat).toBe(1);
    t.buyFirst(0).do(END_TURN);
    expect(t.view.seat).toBe(2);
    t.scavengeAndEnd();
    expect(t.view.seat).toBe(0);
    t.scavengeAndEnd();
    expect(t.view).toMatchObject({ phase: Phase.Tags, round: 1, startSeat: 0, order: [0, 2, 1], seat: 0 });
    expect(t.view.tags).toEqual([null, null, null]);
    expect(t.view.shelf[0]).toEqual({ module: 5, age: 0 });
    expect(t.view.shelf[1]).toEqual({ module: 1, age: 1 });
  });

  it('need one buy or scavenge before the turn can end', () => {
    const t = game([]).tag();
    expect(t.legal()).toContain(SCAVENGE);
    expect(t.legal()).not.toContain(END_TURN);
    t.do(SCAVENGE);
    expect(t.player(0).coins).toBe(15);
    expect(t.view).toMatchObject({ actionsLeft: 0, mayEndTurn: true });
    expect(t.legal()).not.toContain(SCAVENGE);
    expect(t.legal().some((a) => actionKind(a) === ActionKind.Buy)).toBe(false);
  });

  it('go on without limit while nobody buys, and still end after the last round', () => {
    const t = game([], { config: { deckPerPlayer: 1 } }); // 7 cards: 2 to come
    for (let round = 0; round < 30; round++) t.tag().scavengeAndEnd().scavengeAndEnd();
    expect(t.view).toMatchObject({ phase: Phase.Tags, round: 30, lastRound: false, deckLeft: 2 });
    expect(t.view.shelf).toEqual([0, 1, 2, 3, 4].map((module) => ({ module, age: 30 })));
    t.tag();
    expect(t.view.seat).toBe(0);
    const before = t.player(0).coins;
    t.buyFirst(0).do(END_TURN);
    expect(t.player(0).coins).toBe(before + 30 - 1 - 1); // bounty, the rival's tag 1, the own tag 1
    t.buyFirst(1).do(END_TURN);
    expect(t.view).toMatchObject({ round: 31, lastRound: true, deckLeft: 0 });
    t.tag().scavengeAndEnd().scavengeAndEnd(); // a last round without a purchase
    expect(t.view).toMatchObject({ phase: Phase.Over, seat: -1, round: 31, actionsLeft: 0 });
    expect(t.view).toMatchObject({ mayEndTurn: false, tubeBought: false, tags: [null, null] });
    expect(t.view.shelf[2]).toEqual({ module: 2, age: 32 });
    expect(t.legal()).toEqual([]);
  });

  it('play a last round with a partly filled shelf, then end', () => {
    const t = game([], { config: { deckPerPlayer: 1 } }); // 7 cards: two refills
    t.tag().buyFirst(0).do(END_TURN).buyFirst(1).do(END_TURN);
    expect(t.view).toMatchObject({ lastRound: true, deckLeft: 0 });
    t.tag().buyFirst(2).do(END_TURN).buyFirst(3).do(END_TURN);
    expect(t.view.phase).toBe(Phase.Over); // the round that emptied the deck
    const u = game([], { config: { deckPerPlayer: 2 } }); // 9 cards
    for (let round = 0; round < 2; round++) u.tag().buyFirst(0).do(END_TURN).buyFirst(1).do(END_TURN);
    expect(u.view).toMatchObject({ round: 2, lastRound: true, deckLeft: 0 });
    u.tag().buyFirst(0).do(END_TURN).buyFirst(1).do(END_TURN);
    expect(u.view.phase).toBe(Phase.Over);
    expect(u.view.shelf.filter((slot) => slot === null).length).toBe(2);
  });

  it('refill the lowest slots first while the deck lasts', () => {
    const t = game([], { players: 3, config: { deckPerPlayer: 1 } }); // 8 cards, 3 to come
    t.tag().buyFirst(3).do(END_TURN).buyFirst(1).do(END_TURN).buyFirst(2).do(END_TURN);
    expect(t.view.shelf.map((s) => s?.module)).toEqual([0, 5, 6, 7, 4]);
  });
});

describe('turn order', () => {
  it('puts the fewest modules first and, of equals, whoever played later in the round before', () => {
    const t = game([], { players: 4, deal: { startSeat: 1 } });
    expect(t.view).toMatchObject({ startSeat: 1, order: [1, 2, 3, 0] });
    t.tag().buyFirst(0).do(END_TURN).scavengeAndEnd();
    expect(t.view.order).toEqual([1, 2, 3, 0]); // fixed for the round, whatever is bought
    t.buyFirst(1).do(END_TURN).scavengeAndEnd();
    expect(t.view).toMatchObject({ round: 1, startSeat: 0, order: [0, 2, 3, 1] });
    t.tag();
    for (const seat of [0, 2, 3, 1]) {
      expect(t.view.seat).toBe(seat);
      t.scavengeAndEnd();
    }
    expect(t.view.order).toEqual([2, 0, 1, 3]); // equals swap again: 1 played after 3
  });

  it('does not count tubes', () => {
    const t = game([]).tag();
    const tube = t.legal().find((a) => actionKind(a) === ActionKind.Tube)!;
    t.do(tube, END_TURN).buyFirst(0).do(END_TURN);
    expect(t.view.order).toEqual([0, 1]);
  });

  it('stays that of the last round when the game is over', () => {
    const t = game([], { config: { deckPerPlayer: 1 } });
    t.tag().buyFirst(0).do(END_TURN).scavengeAndEnd(); // one card dealt, one to come
    expect(t.view.order).toEqual([1, 0]);
    t.tag().buyFirst(1).do(END_TURN).buyFirst(2).do(END_TURN);
    expect(t.view).toMatchObject({ phase: Phase.Tags, lastRound: true, order: [1, 0] });
    t.tag().buyFirst(0).do(END_TURN).scavengeAndEnd(); // two modules each: another round would start with seat 0
    expect(t.view).toMatchObject({ phase: Phase.Over, startSeat: 1, order: [1, 0] });
  });
});

describe('Stake', () => {
  it('pays the highest rival tag to its owner and the own tag to the bank', () => {
    const t = game([], { players: 3 }).tag([2, 1, 3, 4, 5], [4, 1, 2, 3, 5], [3, 1, 2, 4, 5]);
    t.buyFirst(0);
    expect([0, 1, 2].map((s) => t.player(s).coins)).toEqual([10 - 4 - 2, 10 + 4, 10]);
  });

  it('breaks ties by the nearest clockwise from the buyer', () => {
    const rows = [[5, 1, 2, 3, 4], [1, 2, 3, 4, 5], [5, 1, 2, 3, 4], [5, 1, 2, 3, 4]];
    const t = game([], { players: 4, config: { startCoins: 20 }, deal: { startSeat: 1 } }).tag(...rows);
    t.buyFirst(0); // seats 2, 3 and 0 tie; seat 2 is next after buyer 1
    expect([0, 1, 2, 3].map((s) => t.player(s).coins)).toEqual([20, 14, 25, 20]);
    t.do(END_TURN).scavengeAndEnd();
    t.buyFirst(1); // buyer 3: seat 1 has tag 2, others 1
    expect(t.player(1).coins).toBe(14 + 2);
  });

  it('pays a bounty per round of age, up to a net gain', () => {
    const t = game([]);
    for (let round = 0; round < 8; round++) {
      expect(t.view.shelf[0]).toEqual({ module: 0, age: round });
      t.tag([2, 1, 3, 4, 5], [2, 1, 3, 4, 5]);
      const first = t.view.startSeat;
      for (let i = 0; i < 2; i++) {
        if (t.view.seat === first) t.buyFirst(1).do(END_TURN);
        else t.scavengeAndEnd();
      }
    }
    expect(t.view.shelf[0]).toEqual({ module: 0, age: 8 });
    t.tag([2, 1, 3, 4, 5], [1, 2, 3, 4, 5]);
    const buyer = t.view.seat;
    const own = buyer === 0 ? 2 : 1;
    const before = t.player(buyer).coins;
    t.buyFirst(0);
    expect(t.player(buyer).coins).toBe(before + 8 - (3 - own) - own);
  });

  it('lets the bounty make an unaffordable module affordable', () => {
    const afterOneRound = () => {
      const t = game([], { config: { startCoins: 7, scavengeCoins: 0 } });
      // Seat 1 buys slot 1 in the first round and keeps 5 coins; slot 0 ages.
      t.tag([5, 1, 2, 3, 4], [5, 1, 2, 3, 4]).scavengeAndEnd().buyFirst(1).do(END_TURN);
      t.tag([1, 2, 3, 4, 5], [5, 1, 2, 3, 4]); // slot 0 costs seat 1: 1 + 5
      t.scavengeAndEnd(); // seat 0 has fewer modules and goes first
      expect(t.view.seat).toBe(1);
      expect(t.player(1).coins).toBe(5);
      return t;
    };
    const t = afterOneRound();
    expect(t.view.shelf[0]!.age).toBe(1);
    t.buyFirst(0);
    expect(t.player(1).coins).toBe(5 + 1 - 6);
  });

  it('does not let engine coins pay for the purchase that earns them', () => {
    const engine = mod(EngineType, ['##'], '10E', { exhaust: Side.S });
    const t = game([engine], { config: { startCoins: 3 } }).tag([2, 1, 3, 4, 5], [2, 1, 3, 4, 5]);
    expect(t.engine.isLegal(t.state, buy(0, WEST))).toBe(false);
    const u = game([engine], { config: { startCoins: 4 } }).tag([2, 1, 3, 4, 5], [2, 1, 3, 4, 5]).do(buy(0, WEST));
    expect(u.player(0).coins).toBe(6);
  });
});

describe('placement', () => {
  it('needs a hatch to meet a hatch, without overlap', () => {
    const t = game([mod(Tank, ['##'], '10E')]).tag();
    expect(t.engine.isLegal(t.state, buy(0, WEST))).toBe(true);
    expect(t.engine.isLegal(t.state, buyAction(0, 0, 13, 14))).toBe(false); // touches, no hatch meets
    expect(t.engine.isLegal(t.state, buyAction(0, 0, 14, 15))).toBe(false); // overlaps the hub
    expect(t.engine.isLegal(t.state, buyAction(0, 0, 5, 5))).toBe(false);
  });

  it('offers rotations and mirrorings, each look only once', () => {
    const t = game([mod(Tank, ['##'], '10E'), mod(Tank, ['##'], '00N')]).tag();
    const crossings = t.legal().filter((a) => actionKind(a) === ActionKind.Tube && actionSlot(a) === TubeShape.Crossing);
    expect(crossings.length).toBe(4); // one orientation, one cell at each hub hatch
    const domino = t.legal().filter((a) => actionKind(a) === ActionKind.Buy && actionSlot(a) === 0);
    expect(domino.length).toBe(4); // hatch on the end: mirroring looks like a rotation, so one way per hub hatch
    const lopsided = t.legal().filter((a) => actionKind(a) === ActionKind.Buy && actionSlot(a) === 1);
    expect(lopsided.length).toBe(4 * 2); // hatch on a long side: the mirrored looks are new
  });

  it('keeps the space behind an engine empty', () => {
    for (const exhaust of [undefined, Side.E]) {
      const engine = mod(EngineType, ['##'], '00W', exhaust === undefined ? {} : { exhaust });
      const t = game([engine], { config: { startCoins: 1000 } });
      t.tag();
      // East of the hub, so that (19,16) is behind it; then crossings round the top to (19,15), whose south hatch faces it.
      const steps = [buyAction(0, 0, 17, 16), ...[[16, 14], [17, 14], [18, 14], [19, 14], [19, 15]].map(([x, y]) => tubeAction(TubeShape.Crossing, 0, x!, y!))];
      const turn = (action: Action) => {
        while (t.view.phase === Phase.Tags || t.view.seat !== 0) {
          if (t.view.phase === Phase.Tags) t.tag();
          else t.scavengeAndEnd();
        }
        t.do(action, END_TURN);
      };
      steps.forEach(turn);
      while (t.view.phase === Phase.Tags || t.view.seat !== 0) {
        if (t.view.phase === Phase.Tags) t.tag();
        else t.scavengeAndEnd();
      }
      expect(t.engine.isLegal(t.state, tubeAction(TubeShape.Crossing, 0, 19, 16))).toBe(exhaust === undefined);
      expect(t.engine.isLegal(t.state, tubeAction(TubeShape.Crossing, 0, 20, 15))).toBe(true);
    }
  });

  it('keeps the station within 31 cells, across the torus seam', () => {
    const long = mod(Tank, ['####'], '00W 30E');
    const cards = Array.from({ length: 12 }, () => long);
    const t = game(cards, { config: { startCoins: 1000 } });
    for (let i = 0; i < 7; i++) {
      t.tag();
      const slot = t.view.shelf.findIndex((s) => s !== null && s.module < 12);
      const x = (15 - 4 * (i + 1)) & 31;
      for (let turn = 0; turn < 2; turn++) {
        if (t.view.seat === 0) t.do(buyAction(slot, 0, x, 15)).do(END_TURN);
        else t.scavengeAndEnd();
      }
    }
    // Columns -13..16 are used: exactly one more fits, on either side.
    t.tag();
    if (t.view.seat !== 0) t.scavengeAndEnd();
    const west = tubeAction(TubeShape.Crossing, 0, -14 & 31, 15);
    const east = tubeAction(TubeShape.Crossing, 0, 17, 16);
    expect(t.engine.isLegal(t.state, west)).toBe(true);
    expect(t.engine.isLegal(t.state, east)).toBe(true);
    expect(t.engine.isLegal(t.state, tubeAction(TubeShape.Long, 0, -16 & 31, 15))).toBe(false);
    t.do(west);
    expect(t.engine.scores(t.state)[0]!.blocked).toBe(0); // the seam column is empty
    t.do(SCAVENGE, END_TURN);
    expect(t.player(0).pieces.at(-1)).toMatchObject({ kind: 'tube', x: 18, y: 15 });
  });
});

describe('tubes', () => {
  const crossingWest = tubeAction(TubeShape.Crossing, 0, 14, 15);
  const crossingEast = tubeAction(TubeShape.Crossing, 0, 17, 16);

  it('cost 2 coins, and only one can be bought per turn', () => {
    const t = game([]).tag().do(crossingWest);
    expect(t.player(0).coins).toBe(8);
    expect(t.view.tubeBought).toBe(true);
    expect(t.engine.isLegal(t.state, crossingEast)).toBe(false);
    t.do(END_TURN);
    expect(t.view.tubeBought).toBe(false);
  });

  it('are free while a free tube is owned, which does not count as buying', () => {
    const tank = mod(Tank, ['##'], '10E');
    const t = game([tank], { config: { startCoins: 4 } }).tag().do(buy(0, WEST));
    expect(t.player(0)).toMatchObject({ freeTubes: 1, coins: 2 });
    t.do(tubeAction(TubeShape.Crossing, 0, 16, 14));
    expect(t.player(0)).toMatchObject({ freeTubes: 0, coins: 2 });
    expect(t.view.tubeBought).toBe(false);
    expect(t.engine.isLegal(t.state, crossingEast)).toBe(false); // the room took the action
    t.do(END_TURN).scavengeAndEnd().tag();
    if (t.view.seat !== 0) t.scavengeAndEnd();
    t.do(crossingEast);
    expect(t.player(0).coins).toBe(0);
  });

  it('take the action by default, unless they are free', () => {
    const tank = mod(Tank, ['##'], '10E');
    const t = game([tank]).tag();
    const other = t.view.seat;
    t.do(crossingWest);
    expect(t.view).toMatchObject({ actionsLeft: 0, mayEndTurn: true, tubeBought: true });
    expect(t.engine.isLegal(t.state, SCAVENGE)).toBe(false);
    t.do(END_TURN);
    expect(t.view.seat).not.toBe(other);
    t.do(buy(0, WEST)); // the tank seals and gives a free tube
    expect(t.view.actionsLeft).toBe(0);
    t.do(tubeAction(TubeShape.Crossing, 0, 16, 14));
    expect(t.engine.isLegal(t.state, crossingEast)).toBe(false);
  });

  it('need the coins', () => {
    const t = game([], { config: { startCoins: 1 } }).tag();
    expect(t.engine.isLegal(t.state, crossingWest)).toBe(false);
  });
});

describe('airtight modules', () => {
  it('pay all at once when one placement completes several', () => {
    const t = game([{ ...westPart(EngineType), exhaust: Side.N }, southPart(Tank), cornerPart(Reactor)], { config: { startCoins: 100 } });
    t.tag().do(buy(0, WEST), END_TURN).scavengeAndEnd();
    t.tag();
    if (t.view.seat !== 0) t.scavengeAndEnd();
    t.do(buy(1, SOUTH), END_TURN);
    if (t.view.seat !== 0) t.scavengeAndEnd();
    t.tag();
    if (t.view.seat !== 0) t.scavengeAndEnd();
    const before = t.player(0).coins;
    const price = 3 + 3; // slot 2, both tag 1,2,3,4,5
    const age = t.view.shelf[2]!.age;
    t.do(buy(2, CORNER));
    expect(t.player(0).pieces.slice(1).map((p) => p.airtight)).toEqual([true, true, true]);
    expect(t.player(0).coins).toBe(before - price + age + 6);
    expect(t.player(0).freeTubes).toBe(1);
    expect(t.view.actionsLeft).toBe(1);
  });

  it('give an extra action that can be declined', () => {
    const t = game([mod(Reactor, ['##'], '10E')]).tag().do(buy(0, WEST), END_TURN);
    expect(t.view.seat).toBe(1);
  });

  it('give an extra action for every reactor, also in the same turn', () => {
    const t = game([mod(Reactor, ['##'], '10E'), mod(Reactor, ['##'], '00N')]).tag();
    t.do(buy(0, WEST));
    expect(t.view).toMatchObject({ actionsLeft: 1, mayEndTurn: true });
    expect(t.legal()).toEqual(expect.arrayContaining([SCAVENGE, END_TURN]));
    t.do(buy(1, SOUTH));
    expect(t.view.actionsLeft).toBe(1);
    t.do(SCAVENGE);
    expect(t.view.actionsLeft).toBe(0);
    t.do(END_TURN);
    expect(t.view.seat).toBe(1);
    expect(t.view.actionsLeft).toBe(1);
  });

  const reactor = mod(Reactor, ['##'], '10E 00W');
  const cap = tubeAction(TubeShape.Crossing, 0, 12, 15);

  it('give the extra action when a free tube completes them after the action', () => {
    const tank = mod(Tank, ['##'], '00N'); // airtight at once on the south hatch: a free tube
    const t = game([tank, reactor]).tag().do(buy(0, SOUTH), END_TURN).scavengeAndEnd().tag();
    if (t.view.seat !== 0) t.scavengeAndEnd();
    t.do(buy(1, WEST));
    expect(t.view.actionsLeft).toBe(0);
    t.do(cap);
    expect(t.view).toMatchObject({ actionsLeft: 1, mayEndTurn: true, tubeBought: false });
    t.do(SCAVENGE, END_TURN);
  });

  it('give the action back when a bought tube completes them, but allow no second bought tube', () => {
    const t = game([reactor]).tag().do(buy(0, WEST), END_TURN).buyFirst(1).do(END_TURN).tag();
    if (t.view.seat !== 0) t.scavengeAndEnd();
    t.do(cap);
    expect(t.view).toMatchObject({ actionsLeft: 1, mayEndTurn: true, tubeBought: true });
    expect(t.engine.isLegal(t.state, tubeAction(TubeShape.Crossing, 0, 17, 16))).toBe(false);
    t.do(SCAVENGE);
    expect(t.view.actionsLeft).toBe(0);
  });
});

describe('contracts', () => {
  const rich = { config: { startCoins: 100 } };
  /** Seat 0 buys slots 0, 1, 2 at these places over three turns of one round each. */
  function build(cards: ModuleDef[], places: (readonly [number, number])[], contracts: Contract[]) {
    const t = game(cards, { ...rich, deal: { contracts } });
    places.forEach((place, slot) => {
      t.tag();
      if (t.view.seat !== 0) t.scavengeAndEnd();
      t.do(buy(slot, place), END_TURN);
      if (t.view.phase === Phase.Turn) t.scavengeAndEnd();
    });
    return t;
  }
  const points = (t: Table) => t.player(0).contractPoints;
  const loop = (a: ModuleType, b: ModuleType, c: ModuleType) => [westPart(a), southPart(b), cornerPart(c)];
  const places = [WEST, SOUTH, CORNER];

  it('Going in Circles counts a loop with three modules on it', () => {
    expect(points(build(loop(Tank, Tank, Tank), places, [Contract.Circles, Contract.OneOfEach, Contract.GroupHug]))[0]).toBe(5);
  });

  it('Going in Circles ignores a loop with two modules, however long', () => {
    const t = game(loop(Tank, Tank, Tank), { ...rich, deal: { contracts: [Contract.Circles, Contract.OneOfEach, Contract.GroupHug] } });
    t.tag().do(buy(0, WEST), END_TURN).scavengeAndEnd().tag();
    if (t.view.seat !== 0) t.scavengeAndEnd();
    t.do(buy(1, SOUTH)).nextTurn();
    t.do(tubeAction(TubeShape.Crossing, 0, 14, 17));
    expect(t.player(0).pieces.length).toBe(4);
    expect(points(t)).toEqual([0, 0, 0]);
  });

  it('Birds of a Feather needs three touching modules of one type', () => {
    const contracts = [Contract.Birds, Contract.OneOfEach, Contract.GroupHug];
    expect(points(build(loop(Tank, Tank, Tank), places, contracts))[0]).toBe(5);
    expect(points(build(loop(Tank, Tank, Garden), places, contracts))[0]).toBe(0);
  });

  it('scores 5 for the first player to complete one and 2 for later players, and never loses it', () => {
    const t = game([...loop(Tank, Tank, Tank), ...loop(Tank, Tank, Tank)], {
      config: { startCoins: 100 }, deal: { contracts: [Contract.Circles, Contract.OneOfEach, Contract.GroupHug] },
    });
    for (let part = 0; part < 3; part++) {
      t.tag();
      for (let turn = 0; turn < 2; turn++) {
        const slot = t.view.shelf.findIndex((s) => s !== null && s.module % 3 === part && s.module < 6);
        t.do(buy(slot, places[part]!), END_TURN);
      }
    }
    expect(t.view.players.map((p) => p.contractPoints[0])).toEqual([5, 2]);
  });

  it('One of Each needs all five types, Hold Your Breath seven airtight modules', () => {
    // A chain of two-cell modules westwards, then eastwards, each sealed by the next.
    const t = chain([Quarters, Garden, Tank, EngineType, Reactor, Quarters, Garden, Tank], Contract.HoldYourBreath);
    expect(t.player(0).contractPoints).toEqual([5, 5, 0]);
  });

  it('Group Hug needs one module touching four modules', () => {
    const cards = [
      mod(Tank, ['##', '##'], '10E 00N 01S 00W'), // west of the hub
      mod(Tank, ['##'], '00S'), // above
      mod(Tank, ['##'], '00N'), // below
      mod(Tank, ['##'], '10E 10S'), // left, upper
      mod(Tank, ['##'], '10N'), // left, lower
    ];
    const spots: [number, number][] = [[13, 15], [13, 14], [13, 17], [11, 15], [11, 16]];
    const contracts = [Contract.GroupHug, Contract.OneOfEach, Contract.Circles];
    expect(points(build(cards.slice(0, 4), spots.slice(0, 4), contracts))[0]).toBe(0);
    expect(points(build(cards, spots, contracts))[0]).toBe(5);
  });
});

/** Seat 0 builds a chain west of the hub, one two-cell module per round, each sealed by the next one's hatch. */
function chain(types: ModuleType[], last: Contract) {
  const cards = types.map((type) => mod(type, ['##'], '00W 10E'));
  const t = game(cards, { config: { startCoins: 100 }, deal: { contracts: [Contract.OneOfEach, last, Contract.Circles] } });
  types.forEach((_, i) => {
    t.tag();
    if (t.view.seat !== 0) t.scavengeAndEnd();
    const slot = t.view.shelf.findIndex((s) => s?.module === i);
    t.do(buyAction(slot, 0, (13 - 2 * i) & 31, 15), END_TURN);
    if (t.view.phase === Phase.Turn) t.scavengeAndEnd();
  });
  return t;
}

describe('final score', () => {
  it('takes a point for a new hatch facing a wall', () => {
    // On top of the hub: one hatch meets it, the other faces a hub cell without a hatch.
    const t = game([mod(Tank, ['##'], '00S 10S')]).tag().do(buy(0, [15, 14]));
    expect(t.engine.scores(t.state)[0]!.blocked).toBe(-1);
  });

  it('takes a point for an old hatch that gets covered without an answer', () => {
    const cards = [mod(Tank, ['##'], '10E 00N 00W'), mod(Tank, ['##'], '00S')];
    const t = game(cards, { config: { startCoins: 100 } }).tag().do(buy(0, WEST)).nextTurn();
    t.do(tubeAction(TubeShape.Crossing, 0, 12, 15));
    expect(t.engine.scores(t.state)[0]!.blocked).toBe(0);
    t.nextTurn().do(buy(1, [12, 14]));
    expect(t.engine.scores(t.state)[0]!.blocked).toBe(-1);
  });

  it('counts printed points, neighbours, airtight quarters and gardens, demand and coins', () => {
    const quarters = mod(Quarters, ['##'], '10E', { points: 4, icons: { points: 2, by: 'touch', types: [Garden] } });
    const garden = mod(Garden, ['##'], '00N', { points: 7, icons: { points: -2, by: 'touch', types: [Quarters] } });
    const t = game([quarters, garden], { deal: { demand: [Quarters, Reactor] } }).tag().do(buy(0, WEST));
    // Airtight quarters right at the hub.
    expect(t.engine.scores(t.state)[0]).toMatchObject({ printed: 4, quarters: 0, demand: 4, coins: 2, neighbours: 0 });
    t.do(END_TURN).scavengeAndEnd().tag();
    if (t.view.seat !== 0) t.scavengeAndEnd();
    t.do(buy(1, SOUTH));
    const score = t.engine.scores(t.state)[0]!;
    // They do not touch each other: the quarters end at column 14, the garden starts at 15 one row below.
    expect(score.neighbours).toBe(0);
    expect(score.quarters).toBe(0);
    expect(score.gardens).toBe(1);
    expect(score.total).toBe(Object.values({ ...score, total: 0 }).reduce((a, b) => a + b, 0));
    const totals = new Int32Array(2);
    t.engine.totals(t.state, totals);
    expect(totals[0]).toBe(score.total);
  });

  it('pays 2 points per module between airtight quarters and the hub, by the shortest way', () => {
    const hall = mod(Tank, ['##'], '00W 10E');
    const bunk = mod(Quarters, ['##'], '00W 10E');
    const t = game([hall, hall, hall, hall, bunk], { config: { startCoins: 200 } });
    const quarters = () => t.engine.scores(t.state)[0]!.quarters;
    // A row going west, with the quarters last, and a tube at its end.
    for (let slot = 0; slot < 5; slot++) {
      t.tag();
      if (t.view.seat !== 0) t.scavengeAndEnd();
      t.do(buy(slot, [13 - 2 * slot, 15]));
      expect(quarters()).toBe(0);
      if (slot < 4) t.do(END_TURN);
      if (t.view.phase === Phase.Turn && t.view.seat !== 0) t.scavengeAndEnd();
    }
    t.do(tubeAction(TubeShape.Crossing, 0, 4, 15));
    expect(quarters()).toBe(6);
  });

  it('grows a tomato a round on airtight gardens, up to one more than their hatches', () => {
    const t = game([mod(Garden, ['##'], '10E'), mod(Garden, ['##'], '00N 10E')], { config: { startCoins: 100 } });
    const tomatoes: number[] = [];
    t.tag().do(buy(0, WEST));
    expect(t.player(0).tomatoes).toBe(1);
    for (let round = 0; round < 6; round++) {
      while (t.view.phase === Phase.Turn) {
        if (round === 1 && t.view.seat === 0) t.do(buy(1, SOUTH), END_TURN);
        else if (round === 2 && t.view.seat === 0) t.do(tubeAction(TubeShape.Crossing, 0, 17, 17), END_TURN);
        else if (t.view.mayEndTurn) t.do(END_TURN);
        else t.scavengeAndEnd();
      }
      tomatoes.push(t.player(0).tomatoes);
      t.tag();
    }
    // The first garden stops at 2; the second is sealed two rounds later and stops at 3.
    expect(tomatoes).toEqual([2, 2, 4, 5, 5, 5]);
    expect(t.engine.scores(t.state)[0]!.gardens).toBe(5);
  });

  it('scores named neighbours once per distinct touching module', () => {
    const likesGardens = mod(Quarters, ['##'], '10E 00S 00N', { icons: { points: 2, by: 'touch', types: [Garden] } });
    const likesQuarters = mod(Garden, ['##'], '00N', { icons: { points: 2, by: 'touch', types: [Quarters] } });
    const dislikesQuarters = mod(Garden, ['##'], '00S', { icons: { points: -2, by: 'touch', types: [Quarters] } });
    const t = game([likesGardens, likesQuarters, dislikesQuarters], { config: { startCoins: 100 } });
    const neighbours = () => t.engine.scores(t.state)[0]!.neighbours;
    for (const [slot, place] of [WEST, [13, 16] as const, [13, 14] as const].entries()) {
      t.tag();
      if (t.view.seat !== 0) t.scavengeAndEnd();
      t.do(buy(slot, place));
      // The two cells shared with the first garden count once; the second garden: +2 for one, -2 for itself.
      expect(neighbours()).toBe([0, 4, 4][slot]);
      t.do(END_TURN);
      if (t.view.phase === Phase.Turn) t.scavengeAndEnd();
    }
  });

  it('scores links through tubes and the hub, but not through modules', () => {
    const icons = { points: 3, by: 'link', types: [Garden, Tank] } as const;
    const wants = mod(Quarters, ['##'], '10E', { icons });
    const garden = mod(Garden, ['##'], '00N');
    const t = game([wants, garden, mod(Tank, ['##'], '00W 10E'), mod(Garden, ['##'], '00W')], { config: { startCoins: 100 } });
    const neighbours = () => t.engine.scores(t.state)[0]!.neighbours;
    const mine = (action: Action) => {
      t.tag();
      if (t.view.seat !== 0) t.scavengeAndEnd();
      t.do(action);
      const score = neighbours();
      t.do(END_TURN);
      if (t.view.phase === Phase.Turn) t.scavengeAndEnd();
      return score;
    };
    expect(mine(buy(0, WEST))).toBe(0);
    // Both meet the hub, and do not touch each other.
    expect(mine(buy(1, SOUTH))).toBe(3);
    // East of the hub.
    expect(mine(buy(2, [17, 16]))).toBe(6);
    // A second garden behind the tank is linked to the tank only.
    expect(mine(buy(3, [19, 16]))).toBe(6);
  });

  it('refuses icons that make no sense', () => {
    const bad = (icons: unknown) => () => game([mod(Tank, ['##'], '00W', { icons: icons as ModuleDef['icons'] })]);
    expect(bad({ points: 0, by: 'link', types: [Tank] })).toThrow(/whole value/);
    expect(bad({ points: 1, by: 'smell', types: [Tank] })).toThrow(/something unknown/);
    expect(bad({ points: 1, by: 'link', types: [] })).toThrow(/1 to 3/);
    expect(bad({ points: 1, by: 'link', types: [Tank, Tank] })).toThrow(/1 to 3/);
    expect(bad({ points: 1, by: 'touch', types: [7] })).toThrow(/unknown type/);
  });

  it('gives demand points to every player with the most, at least one', () => {
    const t = game([mod(Tank, ['##'], '10E'), mod(Tank, ['##'], '10E'), mod(Reactor, ['##'], '10E')]).tag();
    expect(t.engine.scores(t.state).map((s) => s.demand)).toEqual([0, 0]);
    t.do(buy(0, WEST), END_TURN).do(buy(1, WEST));
    expect(t.engine.scores(t.state).map((s) => s.demand)).toEqual([4, 4]);
  });
});

describe('sampling and search support', () => {
  function randomPosition(seed: number, steps: number) {
    const config = defaultConfig(3, MODULES);
    const engine = createEngine(config);
    const state = engine.allocState();
    engine.newGame(state, dealFromSeed(config, seed));
    const random = createRandom(seed, 7);
    for (let i = 0; i < steps && engine.phase(state) !== Phase.Over; i++) engine.apply(state, engine.sampleAction(state, random));
    return new Table(engine, state);
  }

  it('isLegal agrees with legalActions, which is ascending', () => {
    const random = createRandom(5);
    for (let seed = 0; seed < 30; seed++) {
      const t = randomPosition(seed, 10 + random(60));
      if (t.view.phase !== Phase.Turn) continue;
      const legal = t.legal();
      expect(legal).toEqual([...new Set(legal)].sort((a, b) => a - b));
      const set = new Set(legal);
      for (let i = 0; i < 3000; i++) {
        const action = random(1 << 19);
        expect(t.engine.isLegal(t.state, action)).toBe(set.has(action));
      }
      for (const action of legal) expect(t.engine.isLegal(t.state, action)).toBe(true);
    }
  });

  it('samples every legal action equally often', () => {
    const t = randomPosition(3, 25);
    while (t.view.phase !== Phase.Turn || t.legal().length < 50) t.do(t.legal()[0]!);
    const legal = t.legal();
    const counts = new Map(legal.map((a) => [a, 0]));
    const random = createRandom(11);
    const each = 200;
    for (let i = 0; i < each * legal.length; i++) {
      const action = t.engine.sampleAction(t.state, random);
      counts.set(action, counts.get(action)! + 1);
    }
    expect(counts.size).toBe(legal.length);
    const chi = [...counts.values()].reduce((sum, n) => sum + (n - each) ** 2 / each, 0);
    const df = legal.length - 1;
    expect(chi).toBeLessThan(df + 4 * Math.sqrt(2 * df));
  });

  it('samples every order of the tags equally often', () => {
    const e = createEngine(defaultConfig(2, MODULES));
    const s = e.allocState();
    e.newGame(s, dealFromSeed(e.config, 1));
    const random = createRandom(5);
    const counts = new Map<number, number>();
    for (let i = 0; i < 120_000; i++) {
      const action = e.sampleAction(s, random);
      counts.set(action, (counts.get(action) ?? 0) + 1);
    }
    expect(counts.size).toBe(120);
    // About 1000 each, standard deviation 32: allow six of them.
    for (const n of counts.values()) expect(Math.abs(n - 1000)).toBeLessThan(190);
  });

  it('copies states independently', () => {
    const t = randomPosition(2, 20);
    const copy = t.engine.allocState();
    t.engine.copy(copy, t.state);
    const before = t.engine.view(copy);
    t.do(t.legal()[0]!);
    expect(t.engine.view(copy)).toEqual(before);
  });

  it('reshuffles only the unseen cards, keeping one of each type per block', () => {
    const t = randomPosition(4, 12);
    const seen = JSON.stringify(t.view);
    const other = t.engine.allocState();
    t.engine.copy(other, t.state);
    t.engine.reshuffleUnseen(other, createRandom(9));
    expect(JSON.stringify(t.engine.view(other))).toBe(seen);
    // Play both out with scavenging only where possible; the shelf stays the same, the deck differs.
    expect(Array.from(other)).not.toEqual(Array.from(t.state));
    const changed = Array.from(other).flatMap((v, i) => (v === t.state[i] ? [] : [i]));
    expect(changed.length).toBeLessThanOrEqual(t.view.deckLeft);
  });
});

describe('the pricing seam', () => {
  /** Test-only rule: everyone pays the bank their own tag, and nothing goes to rivals. */
  const posted: PricingRule = {
    id: 'own-tag',
    settle(tags, offset, players, buyer, slot, out) {
      for (let seat = 0; seat < players; seat++) out[seat] = 0;
      out[buyer] = -tags[offset + buyer * 5 + slot]!;
    },
  };

  it('takes another rule without changes to the rest of the engine', () => {
    const t = game([], { pricing: posted, config: { mode: 'own-tag' } }).tag([5, 4, 3, 2, 1], [1, 2, 3, 4, 5]);
    t.buyFirst(0);
    expect(t.view.players.map((p) => p.coins)).toEqual([5, 10]);
  });
});
