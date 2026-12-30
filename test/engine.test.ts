import { describe, expect, it } from 'vitest';
import { randomModules } from '../bench/random-modules.ts';
import {
  ActionKind, Contract, createEngine, createRng, dealFromSeed, defaultConfig, ModuleType, Phase, Side, TubeShape,
  type Action, type Config, type Deal, type Engine, type ModuleDef, type Pricing, type State,
} from '../src/engine/index.ts';
import { pricingRule } from '../src/engine/pricing/index.ts';

const { N, E, S, W } = Side;
const { Quarters, Garden, Tank, Engine: EngineRoom, Reactor } = ModuleType;

/* Hand-made modules. */

type Hatches = ModuleDef['hatches'];
const mod = (type: ModuleType, cells: ModuleDef['cells'], hatches: Hatches, points = 1,
  names: ModuleDef['names'] = null): ModuleDef => ({ name: 'test', type, points, names, cells, hatches });

const DOMINO = [[0, 0], [1, 0]] as const;
/** One hatch: airtight as soon as it is attached. */
const cap = (type: ModuleType, points = 1, names: ModuleDef['names'] = null): ModuleDef =>
  mod(type, DOMINO, [[0, 0, W]], points, names);
/** A hatch at each end. */
const pipe = (type: ModuleType): ModuleDef => mod(type, DOMINO, [[0, 0, W], [1, 0, E]]);
const long = (type: ModuleType): ModuleDef => mod(type, [[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0, W], [3, 0, E]]);

const fiveCaps = () => [cap(Quarters), cap(Garden), cap(Tank), cap(EngineRoom), cap(Reactor)];
const copies = (n: number, make: () => ModuleDef) => Array.from({ length: n }, make);

/* Actions. */

const PERMUTATIONS: string[] = [];
(function extend(prefix: number[]) {
  if (prefix.length === 5) PERMUTATIONS.push(prefix.join());
  else for (let t = 1; t <= 5; t++) if (!prefix.includes(t)) extend([...prefix, t]);
})([]);
const tagsAction = (tags: number[]): Action => PERMUTATIONS.indexOf(tags.join()) << 3;

const at = (kind: number, index: number, t: number, x: number, y: number): Action =>
  kind | (index << 3) | (t << 6) | ((x & 31) << 9) | ((y & 31) << 14);
const buy = (slot: number, t: number, x: number, y: number): Action => at(ActionKind.Buy, slot, t, x, y);
const tube = (shape: number, t: number, x: number, y: number): Action => at(ActionKind.Tube, shape, t, x, y);
const crossing = (x: number, y: number): Action => tube(TubeShape.Crossing, 0, x, y);
const isBuy = (a: Action) => (a & 7) === ActionKind.Buy;
const isTube = (a: Action) => (a & 7) === ActionKind.Tube;

/* Where a west-hatched domino goes on each of the hub's four hatches. */
const eastOfHub = (slot: number) => buy(slot, 0, 17, 16);
const westOfHub = (slot: number) => buy(slot, 2, 13, 15);
const northOfHub = (slot: number) => buy(slot, 3, 16, 13);
const southOfHub = (slot: number) => buy(slot, 1, 15, 17);

/* Setting up and driving a game. */

class Driver {
  readonly engine: Engine;
  readonly state: State;
  constructor(engine: Engine, state: State) {
    this.engine = engine;
    this.state = state;
  }
  get view() {
    return this.engine.view(this.state);
  }
  coins(seat: number): number {
    return this.view.players[seat]!.coins;
  }
  contracts(seat: number): readonly number[] {
    return this.view.players[seat]!.contractPoints;
  }
  blocked(seat = 0): number {
    return this.engine.scores(this.state)[seat]!.blocked;
  }
  legal(): Action[] {
    const out = new Int32Array(this.engine.maxActions);
    return [...out.subarray(0, this.engine.legalActions(this.state, out))];
  }
  can(a: Action): boolean {
    const listed = this.legal().includes(a);
    expect(this.engine.isLegal(this.state, a)).toBe(listed);
    return listed;
  }
  do(a: Action): this {
    expect(this.can(a), `kind ${a & 7} index ${(a >> 3) & 7} t ${(a >> 6) & 7} at ${(a >> 9) & 31},${(a >> 14) & 31}`)
      .toBe(true);
    this.engine.apply(this.state, a);
    return this;
  }
  /** Each argument lists the tags of slots 0..4 for a seat; by default everyone tags 1,2,3,4,5. */
  tag(...tags: number[][]): this {
    for (let seat = 0; seat < this.engine.config.players; seat++) this.do(tagsAction(tags[seat] ?? [1, 2, 3, 4, 5]));
    return this;
  }
  end(): this {
    return this.do(ActionKind.EndTurn);
  }
  /** Scavenge and end the turn. */
  pass(): this {
    return this.do(ActionKind.Scavenge).end();
  }
  /** Tags, then turns up to seat 0's in a two-player game. */
  untilMe(): this {
    this.tag();
    if (this.view.seat === 1) this.pass();
    return this;
  }
  /** A whole two-player round in which seat 0 takes `mine` (scavenging if that was only tubes) and seat 1 passes. */
  round(...mine: Action[]): this {
    this.untilMe();
    for (const a of mine) this.do(a);
    if (!this.view.mayEndTurn) this.do(ActionKind.Scavenge);
    this.end();
    if (this.view.phase === Phase.Turn) this.pass();
    return this;
  }
}

interface Setup {
  shelf: ModuleDef[];
  deck?: ModuleDef[];
  players?: 2 | 3 | 4;
  pricing?: Pricing;
  config?: Partial<Config>;
  contracts?: Contract[];
  demand?: ModuleType[];
  startSeat?: number;
}

/** A game with a chosen shelf and deck. The deck is padded with pipes up to a multiple of the players. */
function setup(o: Setup): Driver {
  const players = o.players ?? 2;
  const deck = [...(o.deck ?? [pipe(Quarters)])];
  while (deck.length % players !== 0) deck.push(pipe(Quarters));
  const dealt = [...o.shelf, ...deck];
  // Validation wants enough of every type; these are never dealt.
  const spares = [0, 1, 2, 3, 4].flatMap((t) => copies(12, () => pipe(t as ModuleType)));
  const engine = createEngine({
    ...defaultConfig(players, o.pricing ?? 'ONE_PRICE', [...dealt, ...spares]),
    deckPerPlayer: deck.length / players,
    ...o.config,
  });
  const state = engine.allocState();
  const deal: Deal = {
    order: dealt.map((_, i) => i),
    contracts: o.contracts ?? [Contract.OneOfEach, Contract.Birds, Contract.HoldYourBreath],
    demand: o.demand ?? [Reactor, EngineRoom],
    startSeat: o.startSeat ?? 0,
  };
  engine.newGame(state, deal);
  return new Driver(engine, state);
}

describe('setup', () => {
  const config = defaultConfig(3, 'ONE_PRICE', randomModules(1));

  it('deals 5 + X·n modules with one of each type per block of five', () => {
    for (let seed = 0; seed < 50; seed++) {
      const deal = dealFromSeed(config, seed);
      expect(deal.order).toHaveLength(26);
      expect(new Set(deal.order).size).toBe(26);
      for (let i = 0; i < 26; i += 5) {
        const types = deal.order.slice(i, i + 5).map((m) => config.modules[m]!.type);
        expect(new Set(types).size).toBe(types.length);
      }
      expect(new Set(deal.contracts).size).toBe(3);
      expect(new Set(deal.demand).size).toBe(2);
      expect([0, 1, 2]).toContain(deal.startSeat);
    }
  });

  it('deals the same game whatever the pricing rule', () => {
    expect(dealFromSeed({ ...config, pricing: 'IOU' }, 9)).toEqual(dealFromSeed(config, 9));
    expect(dealFromSeed(config, 10)).not.toEqual(dealFromSeed(config, 9));
  });

  it('gives each player a hub and 8 coins, and fills the shelf', () => {
    const v = setup({ shelf: fiveCaps(), startSeat: 1 }).view;
    expect(v).toMatchObject({ phase: Phase.Tags, startSeat: 1, seat: 0, deckLeft: 2, lastRound: false });
    expect(v.shelf.map((s) => s!.module)).toEqual([0, 1, 2, 3, 4]);
    for (const p of v.players) {
      expect(p.coins).toBe(8);
      expect(p.pieces)
        .toEqual([{ kind: 'hub', def: 0, orientation: 0, x: 15, y: 15, airtight: false, debt: 0, debtTo: -1 }]);
    }
  });

  it('rejects invalid configs', () => {
    const good = defaultConfig(2, 'ONE_PRICE', randomModules(1));
    const bad = (m: ModuleDef) => () => createEngine({ ...good, modules: [m, ...good.modules] });
    expect(bad(mod(0, [[0, 0], [2, 0]], [[0, 0, W]]))).toThrow(/not connected/);
    expect(bad(mod(0, [[0, 0]], [[0, 0, W]]))).toThrow(/cells/);
    expect(bad(mod(0, [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], [[0, 0, W]]))).toThrow(/4x3/);
    expect(bad(mod(0, [[1, 0], [2, 0]], [[1, 0, W]]))).toThrow(/normalised/);
    expect(bad(mod(0, [[0, 0], [1, 0], [1, 0]], [[0, 0, W]]))).toThrow(/duplicate cells/);
    expect(bad(mod(0, DOMINO, []))).toThrow(/hatches/);
    expect(bad(mod(0, DOMINO, [[0, 0, E]]))).toThrow(/outer edge/);
    expect(bad(mod(0, DOMINO, [[0, 1, W]]))).toThrow(/outside/);
    expect(bad(mod(0, DOMINO, [[0, 0, W], [0, 0, W]]))).toThrow(/duplicate hatches/);
    expect(() => createEngine({ ...good, modules: good.modules.slice(0, 15) })).toThrow(/deck can need 4/);
    expect(() => createEngine({ ...good, scavengeCoins: -1 })).toThrow(/scavengeCoins/);
  });
});

describe('tags and turn order', () => {
  it('collects tags in seat order, hides them until all are in, then starts with the start player', () => {
    const g = setup({ shelf: fiveCaps(), players: 3, startSeat: 2 });
    expect(g.legal()).toEqual(Array.from({ length: 120 }, (_, i) => i << 3));
    g.do(tagsAction([5, 4, 3, 2, 1]));
    expect(g.view.seat).toBe(1);
    expect(g.engine.observe(g.state, 1).tags).toEqual([null, null, null]);
    expect(g.engine.observe(g.state, 0).tags[0]).toEqual([5, 4, 3, 2, 1]);
    g.do(tagsAction([1, 2, 3, 4, 5])).do(tagsAction([2, 1, 3, 4, 5]));
    expect(g.view).toMatchObject({ phase: Phase.Turn, seat: 2, actionsLeft: 1, mayEndTurn: false });
    expect(g.engine.observe(g.state, 1).tags[0]).toEqual([5, 4, 3, 2, 1]);
    g.pass();
    expect(g.view.seat).toBe(0);
  });

  it('requires one mandatory action before ending the turn, and scavenging pays 5', () => {
    const g = setup({ shelf: fiveCaps() }).tag();
    expect(g.can(ActionKind.EndTurn)).toBe(false);
    g.do(ActionKind.Scavenge);
    expect(g.coins(0)).toBe(13);
    expect(g.can(ActionKind.Scavenge)).toBe(false);
    expect(g.legal().some(isBuy)).toBe(false);
    g.end();
    expect(g.view.seat).toBe(1);
  });
});

describe('tubes', () => {
  it('sells at most one per turn for 2 coins', () => {
    const g = setup({ shelf: fiveCaps() }).tag().do(crossing(17, 16));
    expect(g.coins(0)).toBe(6);
    expect(g.view.players[0]!.pieces[1]).toMatchObject({ kind: 'tube', def: TubeShape.Crossing, x: 17, y: 16 });
    expect(g.legal().some(isTube)).toBe(false);
    g.do(ActionKind.Scavenge);
    expect(g.legal()).toEqual([ActionKind.EndTurn]);
  });

  it('can be bought after the action too', () => {
    const g = setup({ shelf: fiveCaps() }).tag().do(ActionKind.Scavenge).do(crossing(17, 16));
    expect(g.coins(0)).toBe(11);
  });

  it('cannot be bought without the coins', () => {
    const g = setup({ shelf: fiveCaps(), config: { startCoins: 1 } }).tag();
    expect(g.legal().some(isTube)).toBe(false);
  });

  it('uses free tubes from a sealed tank first, any number a turn, then allows one purchase', () => {
    const g = setup({ shelf: fiveCaps(), config: { startCoins: 20 } }).tag().do(eastOfHub(2));
    expect(g.view.players[0]!.freeTubes).toBe(1);
    const before = g.coins(0);
    g.do(crossing(14, 15));
    expect(g.view.tubeBought).toBe(false);
    expect(g.coins(0)).toBe(before);
    expect(g.view.players[0]!.freeTubes).toBe(0);
    g.do(crossing(13, 15));
    expect(g.coins(0)).toBe(before - 2);
    expect(g.legal().some(isTube)).toBe(false);
  });
});

describe('placement', () => {
  it('allows each distinct orientation once, under its lowest number', () => {
    const g = setup({ shelf: fiveCaps(), config: { startCoins: 30 } }).tag();
    const first = g.legal().filter((a) => isBuy(a) && ((a >> 3) & 7) === 0);
    // A domino with one end hatch has 4 distinct orientations, and each fits each of the hub's hatches once.
    expect(new Set(first.map((a) => (a >> 6) & 7))).toEqual(new Set([0, 1, 2, 3]));
    expect(first).toHaveLength(4);
    expect(first).toContain(eastOfHub(0));
    const crossings = g.legal().filter((a) => isTube(a) && ((a >> 3) & 7) === TubeShape.Crossing);
    expect(crossings.map((a) => (a >> 6) & 7)).toEqual([0, 0, 0, 0]);
  });

  it('needs a hatch to meet a hatch and forbids overlap', () => {
    const g = setup({ shelf: fiveCaps() }).tag();
    expect(g.can(buy(0, 0, 18, 16))).toBe(false); // not touching
    expect(g.can(buy(0, 0, 17, 15))).toBe(false); // touches the hub but meets no hatch
    expect(g.can(buy(0, 0, 16, 16))).toBe(false); // overlaps the hub
  });
});

describe('blocked hatches', () => {
  it('charges a new hatch that faces a wall', () => {
    const g = setup({ shelf: fiveCaps() }).tag().do(crossing(17, 16)).do(westOfHub(1)).end().pass().tag().pass();
    expect(g.blocked()).toBe(0);
    // A second crossing above the first: its west hatch runs into the hub, which has no hatch there.
    g.do(crossing(17, 15));
    expect(g.blocked()).toBe(-1);
  });

  it('charges an old hatch that a new piece walls up', () => {
    // An L hanging on the hub's north hatch drops one cell onto the crossing's north hatch.
    const lid = mod(Quarters, [[0, 0], [1, 0], [1, 1]], [[0, 0, S]]);
    const g = setup({ shelf: [lid, ...fiveCaps().slice(1)] }).tag().do(crossing(17, 16));
    expect(g.blocked()).toBe(0);
    g.do(buy(0, 0, 16, 14));
    expect(g.blocked()).toBe(-1);
  });
});

describe('pricing', () => {
  const base = defaultConfig(2, 'ONE_PRICE', []);
  /** "price now / to owner / debt" at ages 0 to 6. */
  const table = (config: Config, own: number, top: number) => {
    const rule = pricingRule(config);
    return [0, 1, 2, 3, 4, 5, 6].map((age) => {
      const bounty = age * config.bountyPerRound;
      return [rule.toBank(own, top) + rule.toOwner(own, top) - bounty, rule.toOwner(own, top), rule.debt(top, bounty)]
        .join('/');
    });
  };

  it('ONE_PRICE pays the higher tag in full, and the bank adds a bounty', () => {
    expect(table(base, 2, 4)).toEqual(['4/4/0', '3/4/0', '2/4/0', '1/4/0', '0/4/0', '-1/4/0', '-2/4/0']);
    expect(table(base, 4, 2)).toEqual(['4/0/0', '3/0/0', '2/0/0', '1/0/0', '0/0/0', '-1/0/0', '-2/0/0']);
    expect(table(base, 3, 3)[0]).toBe('3/3/0');
  });

  it('STAKE pays both tags in full', () => {
    expect(table({ ...base, pricing: 'STAKE' }, 2, 3))
      .toEqual(['5/3/0', '4/3/0', '3/3/0', '2/3/0', '1/3/0', '0/3/0', '-1/3/0']);
  });

  it('IOU lends the bounty, adding it to the debt without limit', () => {
    expect(table({ ...base, pricing: 'IOU' }, 1, 3))
      .toEqual(['2/0/3', '1/0/4', '0/0/5', '-1/0/6', '-2/0/7', '-3/0/8', '-4/0/9']);
    expect(table({ ...base, pricing: 'IOU', iouUpfront: 4 }, 1, 3)[6]).toBe('-2/0/9');
  });

  it('scales the bounty with bountyPerRound', () => {
    expect(table({ ...base, bountyPerRound: 0 }, 2, 4)).toEqual(Array(7).fill('4/4/0'));
    expect(table({ ...base, pricing: 'IOU', bountyPerRound: 2 }, 1, 3).slice(0, 4))
      .toEqual(['2/0/3', '0/0/5', '-2/0/7', '-4/0/9']);
  });

  /**
   * Seat 0 to move with slot 0 three rounds old and the hub's east hatch free; seat 1 has tagged slot 0 with `top`, and
   * seat 0 with 1. Under ONE_PRICE the three rounds cost tags of 2, 3 and 4, less bounties of 0, 1 and 2, and the
   * engine bought last returns 2.
   */
  function aged(pricing: Pricing, top: number, config: Partial<Config> = {}) {
    const g = setup({ shelf: fiveCaps(), deck: copies(4, () => cap(Quarters)), pricing, config: { startCoins: 30, ...config } });
    g.round(westOfHub(1)).round(northOfHub(2)).round(southOfHub(3));
    expect(g.view.shelf[0]).toEqual({ module: 0, age: 3 });
    const theirs = [1, 2, 3, 4, 5].filter((t) => t !== top);
    g.tag([1, 2, 3, 4, 5], [top, ...theirs]);
    if (g.view.seat === 1) g.pass();
    return g;
  }
  const gains = (g: Driver) => {
    const before = [g.coins(0), g.coins(1)];
    g.do(eastOfHub(0));
    return [g.coins(0) - before[0]!, g.coins(1) - before[1]!];
  };

  it('lets an old module earn its buyer money while the tagger is paid in full', () => {
    expect(gains(aged('ONE_PRICE', 1))).toEqual([3 - 1, 1]);
    expect(gains(aged('STAKE', 1))).toEqual([3 - 1 - 1, 1]);
    expect(gains(aged('ONE_PRICE', 1, { bountyPerRound: 0 }))).toEqual([-1, 1]);
    expect(gains(aged('ONE_PRICE', 1, { bountyPerRound: 2 }))).toEqual([6 - 1, 1]);
  });

  it('collects the bounty back through the debt on a one-hatch module under IOU', () => {
    // 2 up front, 3 bounty in, then a debt of 1 + 3 at once: the bounty ends up with the tagger.
    expect(gains(aged('IOU', 1))).toEqual([-2 + 3 - 4, 4]);
    expect(gains(aged('IOU', 1, { bountyPerRound: 2 }))).toEqual([-2 + 6 - 7, 7]);
    expect(gains(aged('IOU', 1, { bountyPerRound: 0 }))).toEqual([-2 - 1, 1]);
  });

  it('counts the bounty when deciding what is affordable', () => {
    // Both lines reach round four with 2 coins: enough for a tag of 5 less a bounty of 3, not for the tag alone.
    const g = aged('ONE_PRICE', 5, { startCoins: 6 });
    expect(g.coins(0)).toBe(2);
    expect(g.can(eastOfHub(0))).toBe(true);
    expect(gains(g)).toEqual([-2, 5]);
    const without = aged('ONE_PRICE', 5, { startCoins: 9, bountyPerRound: 0 });
    expect(without.coins(0)).toBe(2);
    expect(without.can(eastOfHub(0))).toBe(false);
  });

  it('breaks ties between rivals by clockwise distance from the buyer', () => {
    const low = [1, 2, 3, 4, 5];
    const high = [5, 2, 3, 4, 1];
    for (const [buyer, a, b, winner] of [[2, 1, 3, 3], [2, 0, 1, 0], [3, 0, 2, 0], [1, 0, 3, 3]] as const) {
      const g = setup({ shelf: fiveCaps(), players: 4, startSeat: buyer });
      g.tag(...[0, 1, 2, 3].map((seat) => (seat === a || seat === b ? high : low)));
      g.do(eastOfHub(0));
      const expected = [0, 1, 2, 3].map((p) => (p === buyer ? 3 : p === winner ? 13 : 8));
      expect([0, 1, 2, 3].map((p) => g.coins(p))).toEqual(expected);
    }
  });

  it('pays the bank when your own tag is highest', () => {
    const g = setup({ shelf: fiveCaps() }).tag([3, 1, 2, 4, 5], [1, 2, 3, 4, 5]).do(eastOfHub(0));
    expect([g.coins(0), g.coins(1)]).toEqual([5, 8]);
  });

  it('forbids a purchase you cannot pay for', () => {
    const g = setup({ shelf: fiveCaps(), config: { startCoins: 2 } }).tag();
    expect(new Set(g.legal().filter(isBuy).map((a) => (a >> 3) & 7))).toEqual(new Set([0, 1]));
  });
});

describe('IOU debts', () => {
  it('records the debt and its creditor, and pays it when the module is sealed', () => {
    const shelf = [pipe(Quarters), ...fiveCaps().slice(1)];
    const g = setup({ shelf, players: 3, pricing: 'IOU', config: { startCoins: 30 } });
    g.tag([1, 2, 3, 4, 5], [5, 2, 3, 4, 1], [1, 5, 3, 4, 2]).do(eastOfHub(0));
    expect(g.coins(0)).toBe(28);
    expect(g.view.players[0]!.pieces[1]).toMatchObject({ debt: 5, debtTo: 1, airtight: false });
    g.do(crossing(19, 16));
    expect(g.view.players[0]!.pieces[1]).toMatchObject({ debt: 0, debtTo: -1, airtight: true });
    expect([g.coins(0), g.coins(1)]).toEqual([28 - 2 - 5, 35]);
  });

  it('charges a module that is airtight on arrival at once, and needs the coins for both', () => {
    for (const [coins, legal] of [[6, false], [7, true]] as const) {
      const g = setup({ shelf: fiveCaps(), pricing: 'IOU', config: { startCoins: coins } }).tag();
      expect(g.can(eastOfHub(4))).toBe(legal); // 2 now and a debt of 5
    }
  });

  it('does not let engine coins from the same placement pay', () => {
    const g = setup({ shelf: fiveCaps(), pricing: 'IOU', config: { startCoins: 5, engineCoinsPerHatch: 10 } }).tag();
    expect(g.can(eastOfHub(3))).toBe(false); // 2 + 4
    g.do(eastOfHub(2)); // 2 + 3
    expect(g.coins(0)).toBe(0);
  });

  it('pays several creditors for one placement, and forbids the placement when unaffordable', () => {
    // `low` sits east of the hub with a hatch up into (18,15). `high` hangs on a crossing north of the hub with a
    // hatch down into the same cell, so one tube there seals both.
    const low = mod(Quarters, DOMINO, [[0, 0, W], [1, 0, N]]);
    const high = mod(Garden, DOMINO, [[0, 0, W], [1, 0, S]]);
    const shelf = [low, high, ...fiveCaps().slice(2)];
    const seal = crossing(18, 15);
    const play = (startCoins: number) => {
      const g = setup({ shelf, players: 3, pricing: 'IOU', config: { startCoins } });
      g.tag([1, 2, 3, 4, 5], [5, 2, 3, 4, 1], [1, 5, 3, 4, 2]).do(eastOfHub(0)).end().pass().pass();
      g.tag([1, 2, 3, 4, 5], [1, 2, 3, 4, 5], [5, 4, 3, 2, 1]).pass().pass();
      g.do(crossing(16, 14)).do(buy(1, 0, 17, 14)).end();
      g.tag().pass(); // seat 2 starts round three
      expect(g.view.seat).toBe(0);
      expect(g.view.players[0]!.pieces.filter((p) => p.debt > 0).map((p) => [p.debt, p.debtTo]))
        .toEqual([[5, 1], [5, 2]]); // the second is a tag of 4 plus a bounty of 1
      return g;
    };
    const rich = play(30);
    const before = [0, 1, 2].map((p) => rich.coins(p));
    rich.do(seal);
    expect([0, 1, 2].map((p) => rich.coins(p) - before[p]!)).toEqual([-2 - 5 - 5, 5, 5]);

    // The same line, ending with one coin too few: 2 for the tube and 10 of debts make 12.
    const poor = play(30 - (before[0]! - 11));
    expect(poor.coins(0)).toBe(11);
    expect(poor.can(seal)).toBe(false);
    expect(poor.can(crossing(14, 15))).toBe(true);
  });
});

describe('airtight rewards', () => {
  it('pays engines per hatch', () => {
    const g = setup({ shelf: fiveCaps() }).tag().do(eastOfHub(3));
    expect(g.coins(0)).toBe(8 - 4 + 2);
  });

  it('grants one extra action for a reactor, which may be declined', () => {
    const g = setup({ shelf: fiveCaps() }).tag().do(eastOfHub(4));
    expect(g.view).toMatchObject({ actionsLeft: 1, mayEndTurn: true, seat: 0 });
    expect(g.can(ActionKind.EndTurn)).toBe(true);
    g.do(ActionKind.Scavenge);
    expect(g.view.actionsLeft).toBe(0);
    g.end();
  });

  it('gives nothing for a second reactor in the same turn', () => {
    const shelf = [cap(Reactor), cap(Reactor), cap(Tank), cap(EngineRoom), cap(Quarters)];
    const g = setup({ shelf, config: { startCoins: 30 } }).tag().do(eastOfHub(0)).do(westOfHub(1));
    expect(g.view.actionsLeft).toBe(0);
    expect(g.can(ActionKind.Scavenge)).toBe(false);
    g.end();
  });

  it('keeps the extra action when a tube seals a reactor before the mandatory action', () => {
    const shelf = [pipe(Reactor), ...fiveCaps().slice(0, 4)];
    const g = setup({ shelf, config: { startCoins: 30 } }).tag();
    g.do(eastOfHub(0)).end().pass().tag().pass().do(crossing(19, 16));
    expect(g.view).toMatchObject({ actionsLeft: 2, mayEndTurn: false });
    g.do(ActionKind.Scavenge);
    expect(g.view).toMatchObject({ actionsLeft: 1, mayEndTurn: true });
    g.do(ActionKind.Scavenge).end();
  });
});

describe('rounds and the end of the game', () => {
  it('ages unbought modules, refills lowest slots first and passes the start', () => {
    const deck = [pipe(Quarters), pipe(Garden), pipe(Tank), pipe(EngineRoom)];
    const g = setup({ shelf: fiveCaps(), deck, config: { startCoins: 30 } });
    g.tag().do(eastOfHub(3)).end().do(eastOfHub(1)).end();
    expect(g.view).toMatchObject({ round: 1, startSeat: 1, seat: 0, phase: Phase.Tags, lastRound: false });
    expect(g.view.shelf).toEqual([
      { module: 0, age: 1 }, { module: 5, age: 0 }, { module: 2, age: 1 }, { module: 6, age: 0 }, { module: 4, age: 1 },
    ]);
    expect(g.view.tags).toEqual([null, null]);
  });

  it('calls the round that empties the deck the last', () => {
    const g = setup({ shelf: fiveCaps(), deck: [pipe(Quarters), pipe(Garden)], config: { startCoins: 40 } });
    g.tag().do(eastOfHub(0)).end().do(eastOfHub(1)).end();
    expect(g.view).toMatchObject({ lastRound: true, deckLeft: 0 });
    g.tag().do(westOfHub(2)).end().do(westOfHub(3)).end();
    expect(g.view).toMatchObject({ phase: Phase.Over, seat: -1, actionsLeft: 0, mayEndTurn: false });
    expect(g.view.tags).toEqual([null, null]);
    expect(g.legal()).toEqual([]);
  });

  it('plays the last round with a partial shelf when the deck runs short', () => {
    const shelf = [cap(Reactor), ...fiveCaps().slice(0, 4)];
    const g = setup({ shelf, deck: [pipe(Quarters), pipe(Garden)], config: { startCoins: 40 } });
    g.tag().do(eastOfHub(0)).do(westOfHub(1)).end().do(eastOfHub(2)).end();
    expect(g.view).toMatchObject({ lastRound: true, deckLeft: 0, phase: Phase.Tags });
    expect(g.view.shelf.map((x) => x && x.module)).toEqual([5, 6, null, 3, 4]);
    g.tag();
    expect(g.legal().some((a) => isBuy(a) && ((a >> 3) & 7) === 2)).toBe(false);
    g.pass().pass();
    expect(g.view.phase).toBe(Phase.Over);
  });

  it('ends when nobody buys for a round', () => {
    const g = setup({ shelf: fiveCaps() }).tag().pass().pass();
    expect(g.view.phase).toBe(Phase.Over);
    expect(g.view.shelf[0]).toEqual({ module: 0, age: 1 });
  });
});

describe('contracts', () => {
  const rich = { startCoins: 90, engineCoinsPerHatch: 0 };
  const loopContracts = [Contract.Circles, Contract.Birds, Contract.GroupHug];
  const hugContracts = [Contract.GroupHug, Contract.Birds, Contract.Circles];

  it('scores 5 for the first player and 2 for later ones', () => {
    const chain = () => copies(5, () => pipe(Quarters));
    const contracts = [Contract.GroupHug, Contract.Birds, Contract.OneOfEach];
    const g = setup({ shelf: chain(), deck: chain(), contracts, config: rich });
    // Each seat chains three quarters eastwards: Birds of a Feather.
    g.tag().do(eastOfHub(0)).end().do(eastOfHub(1)).end();
    g.tag().do(buy(0, 0, 19, 16)).end().do(buy(1, 0, 19, 16)).end();
    expect(g.contracts(0)).toEqual([0, 0, 0]);
    g.tag().do(buy(0, 0, 21, 16)).end();
    expect(g.contracts(0)).toEqual([0, 5, 0]);
    g.do(buy(1, 0, 21, 16));
    expect(g.contracts(1)).toEqual([0, 2, 0]);
    expect(g.engine.scores(g.state)[1]!.contracts).toBe(2);
  });

  it('One of Each needs all five types', () => {
    const shelf = [cap(Quarters), cap(Garden), cap(Tank), cap(EngineRoom), pipe(Reactor)];
    const g = setup({ shelf, deck: copies(6, () => pipe(Quarters)), config: rich });
    g.round(eastOfHub(4)).round(westOfHub(3)).round(northOfHub(2)).round(southOfHub(1));
    expect(g.contracts(0)).toEqual([0, 0, 0]);
    g.round(buy(0, 0, 19, 16));
    expect(g.contracts(0)).toEqual([5, 0, 0]);
  });

  it('Hold Your Breath needs six airtight modules', () => {
    const caps = (n: number) => copies(n, () => cap(Quarters));
    const contracts = [Contract.HoldYourBreath, Contract.Birds, Contract.Circles];
    const g = setup({ shelf: caps(5), deck: caps(6), contracts, config: rich });
    g.round(crossing(17, 16), buy(0, 0, 18, 16)).round(westOfHub(1)).round(southOfHub(2));
    g.round(northOfHub(3)).round(buy(4, 3, 17, 14));
    expect(g.contracts(0)[0]).toBe(0);
    g.round(buy(0, 1, 17, 17));
    expect(g.contracts(0)[0]).toBe(5);
  });

  it('Group Hug needs one module touching four others, hatches or not', () => {
    const star = mod(Quarters, [[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0, W], [1, 0, N], [2, 0, S], [3, 0, E]]);
    const under = mod(Reactor, [[0, 0], [1, 0], [2, 0]], [[0, 0, N]]);
    const shelf = [star, cap(Garden), cap(Tank), cap(EngineRoom), under];
    const deck = [0, 1, 2, 3, 4, 0].map((t) => pipe(t as ModuleType));
    const g = setup({ shelf, deck, contracts: hugContracts, config: rich });
    g.round(eastOfHub(0)).round(buy(1, 3, 18, 14)).round(buy(2, 1, 19, 17)).round(buy(3, 0, 21, 16));
    expect(g.contracts(0)[0]).toBe(0); // three modules and the hub
    g.round(buy(4, 0, 15, 17)); // hangs on the hub, and its far end lies along the star
    expect(g.contracts(0)[0]).toBe(5);
  });

  it('Going in Circles counts a loop through three modules, hub and tubes allowed', () => {
    // A ring round the north-east of the hub: hub north, a, b, c, a crossing, hub east.
    const a = mod(Quarters, DOMINO, [[0, 0, S], [1, 0, E]]);
    const b = mod(Garden, DOMINO, [[0, 0, W], [1, 0, S]]);
    const c = mod(Tank, [[1, 0], [0, 1], [1, 1]], [[1, 0, N], [0, 1, W]]);
    const shelf = [a, b, c, cap(EngineRoom), cap(Reactor)];
    const g = setup({ shelf, deck: copies(6, () => cap(Quarters)), contracts: loopContracts, config: rich });
    g.round(buy(0, 0, 16, 14)).round(buy(1, 0, 18, 14)).round(buy(2, 0, 18, 15));
    expect(g.contracts(0)[0]).toBe(0);
    g.untilMe().do(crossing(17, 16));
    expect(g.contracts(0)[0]).toBe(5);
  });

  it('Going in Circles ignores three modules that lie on three parallel paths', () => {
    // The hub and a crossing at (18,14) joined three ways, with one module on each way.
    const north = mod(Quarters, DOMINO, [[0, 0, S], [1, 0, E]]);
    const east = mod(Garden, [[0, 1], [1, 1], [1, 0]], [[0, 1, W], [1, 0, N]]);
    const over = mod(Tank, [[0, 0], [1, 0], [2, 0], [3, 0]], [[0, 0, W], [3, 0, S]]);
    const shelf = [north, east, cap(EngineRoom), over, cap(Reactor)];
    const g = setup({ shelf, deck: copies(6, () => cap(Quarters)), contracts: loopContracts, config: rich });
    g.round(buy(0, 0, 16, 14), crossing(18, 14));
    g.round(buy(1, 0, 17, 15), crossing(14, 15));
    g.round(southOfHub(2), crossing(14, 14));
    g.round(crossing(14, 13), buy(3, 0, 15, 13));
    expect(g.view.players[0]!.pieces).toHaveLength(9);
    expect(g.contracts(0)[0]).toBe(0);
  });
});

describe('final score', () => {
  it('adds printed points, quarters, gardens, demand and coins', () => {
    const likesGarden = cap(Quarters, 3, { type: Garden, sign: 1 });
    const hatesQuarters = cap(Garden, 4, { type: Quarters, sign: -1 });
    const shelf = [likesGarden, hatesQuarters, cap(Tank), cap(EngineRoom), cap(Reactor)];
    const g = setup({ shelf, demand: [Garden, Tank], config: { startCoins: 30 } });
    g.tag().do(crossing(17, 16)).do(buy(0, 3, 17, 14)).end().pass().tag().pass();
    g.do(buy(1, 0, 18, 16)).end();
    const s = g.engine.scores(g.state);
    expect(s[0]).toMatchObject({
      printed: 7,
      neighbours: 0, // quarters at (17,14..15) and garden at (18..19,16) only meet at a corner
      quarters: 2, // the crossing and the hub
      gardens: 4,
      demand: 4,
      contracts: 0,
      coins: Math.floor(g.coins(0) / 3),
    });
    expect(s[1]).toMatchObject({ printed: 0, demand: 0, total: Math.floor(g.coins(1) / 3) });
    const out = new Int32Array(2);
    g.engine.totals(g.state, out);
    expect([...out]).toEqual(s.map((x) => x.total));
  });

  it('counts each named neighbour, in both directions', () => {
    const likes = mod(Quarters, DOMINO, [[0, 0, W], [1, 0, E]], 1, { type: Garden, sign: 1 });
    const hates = cap(Garden, 1, { type: Quarters, sign: -1 });
    const g = setup({ shelf: [likes, hates, ...fiveCaps().slice(2)], config: { startCoins: 30 } });
    g.round(eastOfHub(0)).untilMe().do(buy(1, 0, 19, 16));
    expect(g.engine.scores(g.state)[0]!.neighbours).toBe(2 - 2);
    const liked = setup({ shelf: [likes, cap(Garden), ...fiveCaps().slice(2)], config: { startCoins: 30 } });
    liked.round(eastOfHub(0)).untilMe().do(buy(1, 0, 19, 16));
    expect(liked.engine.scores(liked.state)[0]!.neighbours).toBe(2);
  });

  it('gives demand points to everyone with the most of a type, if they have any', () => {
    const shelf = [cap(Tank), cap(Tank), cap(Quarters), cap(Garden), cap(EngineRoom)];
    const g = setup({ shelf, demand: [Tank, Reactor] }).tag().do(eastOfHub(0)).end().do(eastOfHub(1)).end();
    expect(g.engine.scores(g.state).map((s) => s.demand)).toEqual([4, 4]);
  });
});

describe('span', () => {
  it('lets a station span exactly 31 cells, across the torus seam, and no more', () => {
    // Seat 0 runs long modules east: hub 15..16, then 17..44, which wraps past column 31 to column 12.
    const longs = (n: number) => copies(n, () => long(Quarters));
    const g = setup({ shelf: longs(5), deck: longs(12), config: { startCoins: 90 } });
    for (let i = 0; i < 7; i++) g.round(buy(i % 5, 0, 17 + 4 * i, 16));
    // Columns 15..44 are used: 30 cells. One more cell fits, on either side; two do not.
    expect(g.view.players[0]!.pieces.at(-1)!.x).toBe(41 & 31);
    g.untilMe();
    expect(g.can(buy(2, 0, 45, 16))).toBe(false);
    expect(g.can(tube(TubeShape.Long, 0, 45, 16))).toBe(false);
    expect(g.can(crossing(45, 16))).toBe(true);
    expect(g.can(crossing(14, 15))).toBe(true);
    g.do(crossing(45, 16)).do(buy(2, 1, 16, 11)).end();
    if (g.view.phase === Phase.Turn) g.pass();
    g.untilMe();
    // Now 31 wide. The hub's west hatch faces a cell that would make 32, and the seam is not an adjacency.
    expect(g.can(crossing(14, 15))).toBe(false);
    expect(g.blocked()).toBe(0);
  });
});

describe('random games', () => {
  const modules = randomModules(7);

  it.each(['ONE_PRICE', 'STAKE', 'IOU'] as const)('stays consistent under %s', (pricing) => {
    const engine = createEngine(defaultConfig(4, pricing, modules));
    const rng = createRng(3);
    const [state, copy] = [engine.allocState(), engine.allocState()];
    const out = new Int32Array(engine.maxActions);
    const totals = new Int32Array(4);
    for (let game = 0; game < 30; game++) {
      engine.newGame(state, dealFromSeed(engine.config, game));
      while (engine.phase(state) !== Phase.Over) {
        const n = engine.legalActions(state, out);
        let ascending = true;
        for (let i = 1; i < n; i++) ascending &&= out[i]! > out[i - 1]!;
        expect(ascending).toBe(true);
        const a = engine.sampleAction(state, rng.below);
        expect(out.subarray(0, n).includes(a)).toBe(true);
        expect(engine.isLegal(state, a)).toBe(true);
        engine.copy(copy, state);
        engine.apply(copy, a);
        engine.apply(state, a);
        expect(Buffer.from(copy.buffer).equals(Buffer.from(state.buffer))).toBe(true);
        for (const p of engine.view(state).players) expect(p.coins).toBeGreaterThanOrEqual(0);
      }
      engine.totals(state, totals);
      expect([...totals]).toEqual(engine.scores(state).map((s) => s.total));
    }
  });

  it('samples uniformly over the legal actions', () => {
    const engine = createEngine(defaultConfig(2, 'ONE_PRICE', modules));
    const rng = createRng(11);
    const state = engine.allocState();
    engine.newGame(state, dealFromSeed(engine.config, 4));
    for (let i = 0; i < 2; i++) engine.apply(state, engine.sampleAction(state, rng.below));
    const out = new Int32Array(engine.maxActions);
    const n = engine.legalActions(state, out);
    expect(n).toBeGreaterThan(50);
    const seen = new Map<number, number>();
    const each = 200;
    for (let i = 0; i < n * each; i++) {
      const a = engine.sampleAction(state, rng.below);
      seen.set(a, (seen.get(a) ?? 0) + 1);
    }
    expect([...seen.keys()].sort((a, b) => a - b)).toEqual([...out.subarray(0, n)]);
    let chi = 0;
    for (const count of seen.values()) chi += (count - each) ** 2 / each;
    // Mean n - 1, standard deviation about sqrt(2n).
    expect(chi).toBeLessThan(n - 1 + 5 * Math.sqrt(2 * n));
  });

  it('reshuffles only what is unseen, keeping one of each type per block', () => {
    const engine = createEngine(defaultConfig(3, 'STAKE', modules));
    const rng = createRng(5);
    const state = engine.allocState();
    const other = engine.allocState();
    engine.newGame(state, dealFromSeed(engine.config, 8));
    engine.copy(other, state);
    engine.reshuffleUnseen(other, rng.below);
    expect(engine.view(other)).toEqual(engine.view(state));
    expect(other).not.toEqual(state);
    // Play it out, buying whenever possible, and note the order in which modules appear.
    const appeared = new Set<number>();
    const out = new Int32Array(engine.maxActions);
    const look = () => engine.view(other).shelf.forEach((s) => s && appeared.add(s.module));
    for (look(); engine.phase(other) !== Phase.Over; look()) {
      const list = [...out.subarray(0, engine.legalActions(other, out))];
      engine.apply(other, list.find(isBuy) ?? list[list.length - 1]!);
    }
    expect(appeared.size).toBeGreaterThan(10);
    const types = [...appeared].map((m) => modules[m]!.type);
    for (let i = 0; i + 5 <= types.length; i += 5) expect(new Set(types.slice(i, i + 5)).size).toBe(5);
  });
});
