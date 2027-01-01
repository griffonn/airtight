/**
 * Scripted games with results worked out on paper from docs/rules/v1.md. reference.test.ts checks the reference model
 * against them; differential.test.ts replays them on the engine.
 *
 * The hub covers (15,15)-(16,16). Its hatches face (14,15) westwards, (16,14) northwards, (17,16) eastwards and (15,17)
 * southwards. All the modules here are horizontal dominoes.
 */
import { defaultConfig } from '../../src/engine/config.ts';
import { ActionKind, type Action, type Config, type Deal, type ModuleDef, type ModuleType } from '../../src/engine/types.ts';
import { module, seeded } from './arbitrary.ts';
import { END_TURN, Reference, SCAVENGE, encodePlace, encodeTags } from './index.ts';

export interface Script {
  readonly name: string;
  readonly config: Config;
  readonly deal: Deal;
  readonly actions: readonly Action[];
}

const tags = (digits: string): Action => encodeTags([...digits].map(Number));
const buy = (slot: number, t: number, x: number, y: number): Action => encodePlace(ActionKind.Buy, slot, t, x, y);
const tube = (shape: number, t: number, x: number, y: number): Action => encodePlace(ActionKind.Tube, shape, t, x, y);
/** A domino with one west hatch, hung on the hub's east hatch, or turned round and hung on its west hatch. */
const east = (slot: number): Action => buy(slot, 0, 17, 16);
const west = (slot: number): Action => buy(slot, 2, 13, 15);

const dom = (type: ModuleType, hatches: string, points: number, icons: ModuleDef['icons'] = null) =>
  module(type, ['##'], hatches, points, icons);

/** Indices 0-4: one module of each type. 5-9 and 10-14: two more of each. */
const plain: readonly ModuleDef[] = [
  dom(0, '00W', 4, { points: 2, by: 'touch', types: [1] }),
  dom(1, '00W', 3, { points: -2, by: 'touch', types: [0] }),
  dom(2, '00W', 5),
  dom(3, '00W 10E', 2),
  dom(4, '00W', 1),
];
const modules: readonly ModuleDef[] = [...plain, ...plain, ...plain];

/** Two players, one deck module each: the price, a free tube, tomatoes, quarters points, age, bounty, the last round. */
export const lastRoundGame: Script = {
  name: 'two players to the last round',
  config: { ...defaultConfig(2, modules), deckPerPlayer: 1 },
  deal: { order: [0, 1, 2, 3, 4, 6, 8], contracts: [0, 1, 4], demand: [0, 2], startSeat: 0 },
  actions: [
    tags('12345'), tags('54321'),
    east(2), tube(0, 0, 14, 15), END_TURN, // seat 0: tank, airtight at once, then the free crossing on the west
    east(0), END_TURN, // seat 1: quarters
    tags('21534'), tags('12354'),
    west(1), END_TURN, // seat 1: garden
    tube(1, 2, 15, 14), END_TURN, // seat 0 buys the long tube, turned half round, over the hub
  ],
};

/**
 * Three players: a tag tie goes to the nearest rival clockwise, and an old module pays its buyer. Turn orders: 1,2,0;
 * then 0,2,1 (seats 0 and 2 have no module); 0,1,2 (seats 1 and 2 have one each); 2,1,0 (all have one).
 */
export const tieGame: Script = {
  name: 'three players, tie and net gain',
  config: { ...defaultConfig(3, modules), deckPerPlayer: 1, bountyPerRound: 3 },
  deal: { order: [0, 1, 2, 3, 4, 5, 6, 7], contracts: [0, 1, 4], demand: [3, 4], startSeat: 1 },
  actions: [
    tags('51234'), tags('12345'), tags('53421'),
    east(0), END_TURN, SCAVENGE, END_TURN, SCAVENGE, END_TURN,
    tags('21345'), tags('31245'), tags('31245'),
    SCAVENGE, END_TURN, east(1), END_TURN, SCAVENGE, END_TURN, // seats 0, 2, 1
    tags('12534'), tags('21534'), tags('21534'),
    east(2), END_TURN, SCAVENGE, END_TURN, SCAVENGE, END_TURN,
    tags('12345'), tags('12345'), tags('12345'),
    SCAVENGE, END_TURN, SCAVENGE, END_TURN, SCAVENGE, END_TURN,
  ],
};

/** Modules 0-9 as above, except that the first reactor has two hatches. */
const reactorModules: readonly ModuleDef[] = [...plain.slice(0, 4), dom(4, '00W 10E', 1), ...plain];

/**
 * A second reactor in one turn, sealed by a tube, gives a second extra action: after the purchase (which seals the first)
 * seat 0 has 1 action; the bought crossing takes it and gives one back, used to scavenge. Its coins: 7 after the
 * crossing, 12 at the end.
 */
export const reactorGame: Script = {
  name: 'two reactors in a turn',
  config: { ...defaultConfig(2, reactorModules), deckPerPlayer: 1, startCoins: 20 },
  deal: { order: [0, 1, 2, 3, 4, 9, 5], contracts: [0, 1, 4], demand: [0, 2], startSeat: 0 },
  actions: [
    tags('12345'), tags('12345'),
    east(4), END_TURN, // seat 0: the two-hatch reactor, not airtight yet
    east(0), END_TURN,
    // Refill: slot 0 gets the one-hatch reactor (module 9).
    tags('12345'), tags('12345'),
    SCAVENGE, END_TURN, // seat 1 starts
    west(0), tube(0, 0, 19, 16), SCAVENGE, END_TURN, // seat 0: reactor on the west, then a crossing seals the other
  ],
};

/** A round of two players who both only scavenge. */
const idleRound: readonly Action[] = [tags('12345'), tags('12345'), SCAVENGE, END_TURN, SCAVENGE, END_TURN];

/**
 * Three rounds in which nobody buys, then purchases of the aged modules, one of them in the last round. Also: an engine's
 * coins come too late to pay for it.
 */
export const idleGame: Script = {
  name: 'three idle rounds, then purchases',
  config: { ...defaultConfig(2, [dom(0, '00W', 0), dom(1, '00W', 0), dom(2, '00W', 0), dom(3, '00W', 0), dom(4, '00W', 0), ...plain]), deckPerPlayer: 1, startCoins: 5 },
  deal: { order: [0, 1, 2, 3, 4, 5, 6], contracts: [2, 3, 4], demand: [0, 1], startSeat: 1 },
  actions: [
    ...idleRound, ...idleRound, ...idleRound,
    tags('12345'), tags('12345'),
    east(0), END_TURN, // seat 0 starts: quarters, price 2, bounty 3
    east(1), END_TURN, // seat 1: garden, price 4, bounty 3
    // Refill takes the last two modules, so this is the last round.
    tags('12345'), tags('12345'),
    west(2), END_TURN, // seat 1: tank, price 6, bounty 4
    SCAVENGE, END_TURN,
  ],
};

/**
 * A garden with two hatches holds three tomatoes. Seat 0 buys it in round 0 and seals it with a bought tube in round 1
 * (1 tomato); after the ends of rounds 1, 2 and 3 it has 2, 3 and still 3, and scores 3.
 */
export const tomatoGame: Script = {
  name: 'tomatoes up to the cap',
  config: { ...defaultConfig(2, [plain[0]!, dom(1, '00W 10E', 0), ...plain.slice(2), ...plain]), deckPerPlayer: 1 },
  deal: { order: [0, 1, 2, 3, 4, 5, 6], contracts: [2, 3, 4], demand: [0, 2], startSeat: 0 },
  actions: [
    tags('12345'), tags('12345'),
    east(1), END_TURN, // seat 0: the garden
    SCAVENGE, END_TURN,
    tags('12345'), tags('12345'),
    SCAVENGE, END_TURN, // seat 1 starts
    tube(0, 0, 19, 16), END_TURN, // seat 0 seals the garden with a bought crossing
    ...idleRound, ...idleRound,
  ],
};

/**
 * Engine coins, 3 per cell behind the exhaust. Seat 0 pays 4+4 for an engine with two cells behind it and gets 6:
 * 10-8+6 = 8 coins, seat 1 has 14, and scavenges to 19. In round 1 seat 1 pays 4+4 for an engine without an exhaust and
 * gets nothing: 11 coins, seat 0 has 12 (17 after scavenging).
 */
export const exhaustGame: Script = {
  name: 'engines with and without an exhaust',
  config: {
    ...defaultConfig(2, [...plain.slice(0, 3), { ...dom(3, '00W', 2), exhaust: 2 }, plain[4]!, ...plain.slice(0, 3), dom(3, '00W', 2), plain[4]!]),
    deckPerPlayer: 1,
    engineCoinsPerExhaustCell: 3,
  },
  deal: { order: [0, 1, 2, 3, 4, 8, 5], contracts: [2, 3, 4], demand: [0, 1], startSeat: 0 },
  actions: [
    tags('12345'), tags('12345'),
    east(3), END_TURN,
    SCAVENGE, END_TURN,
    tags('12345'), tags('12345'),
    east(3), END_TURN, // seat 1 starts
    SCAVENGE, END_TURN,
  ],
};

/**
 * Four players and the turn order. Each round's order, and why:
 *   0: 2,3,0,1  clockwise from the start player; seats 2 and 0 buy.
 *   1: 1,3,0,2  no modules: seats 1 and 3 (1 played later); one each: seats 0 and 2 (0 played later).
 *   2: 3,1,2,0  the same counts, so both pairs swap. Seat 3 buys first and the order stays.
 *   3: 1,0,2,3  only seat 1 has no module; of the others, 0 played last, then 2, then 3. Seat 1 buys a tube.
 *   4: 1,3,2,0  the tube and the hubs do not count.
 */
export const orderGame: Script = {
  name: 'four players and the turn order',
  config: { ...defaultConfig(4, modules), deckPerPlayer: 2 },
  deal: { order: Array.from({ length: 13 }, (_, i) => i), contracts: [2, 3, 4], demand: [0, 1], startSeat: 2 },
  actions: [
    tags('12345'), tags('12345'), tags('12345'), tags('12345'),
    east(0), END_TURN, SCAVENGE, END_TURN, east(1), END_TURN, SCAVENGE, END_TURN,
    tags('12345'), tags('12345'), tags('12345'), tags('12345'),
    SCAVENGE, END_TURN, SCAVENGE, END_TURN, SCAVENGE, END_TURN, SCAVENGE, END_TURN,
    tags('12345'), tags('12345'), tags('12345'), tags('12345'),
    east(2), END_TURN, SCAVENGE, END_TURN, SCAVENGE, END_TURN, SCAVENGE, END_TURN,
    tags('12345'), tags('12345'), tags('12345'), tags('12345'),
    tube(0, 0, 17, 16), END_TURN, SCAVENGE, END_TURN, SCAVENGE, END_TURN, SCAVENGE, END_TURN,
  ],
};

export const SCRIPTS: readonly Script[] = [lastRoundGame, tieGame, reactorGame, idleGame, tomatoGame, exhaustGame, orderGame];

/** A step of a station-building plan: a tube, or the purchase of a module that satisfies `want`, at a fixed place. */
type Step =
  | { readonly tube: number; readonly t: number; readonly x: number; readonly y: number }
  | { readonly want: (def: ModuleDef) => boolean; readonly t: number; readonly x: number; readonly y: number };

/**
 * A script in which every player carries out `plan`, one step a turn (a free tube goes with the step after it). While the wanted module is not on the shelf they
 * buy another one and hang it on the west side (all modules in these plans let such a chain grow), so the game goes on.
 * Stops as soon as everybody is done.
 */
function planned(name: string, config: Config, deal: Deal, plan: readonly Step[], filler: boolean): Script {
  const game = new Reference(config, deal);
  const done = Array.from({ length: config.players }, () => 0);
  const fillers = Array.from({ length: config.players }, () => 0);
  const actions: Action[] = [];
  const act = (action: Action) => {
    actions.push(action);
    game.apply(action);
  };
  while (done.some((n) => n < plan.length)) {
    if (game.phase === 2) throw new Error(`${name}: the game ended before the plan did`);
    if (game.phase === 0) {
      act(tags('12345'));
      continue;
    }
    const seat = game.seat();
    const step = plan[done[seat]!];
    if (step && 'tube' in step) {
      act(tube(step.tube, step.t, step.x, step.y));
      done[seat]!++;
      if (game.actionsLeft === 0) {
        act(END_TURN); // a bought tube was the turn
        continue;
      }
    }
    const next = plan[done[seat]!];
    const slot = next && 'want' in next
      ? game.shelf.findIndex((s) => s !== null && next.want(config.modules[s.module]!))
      : -1;
    if (slot >= 0 && next) {
      act(buy(slot, next.t, next.x, next.y));
      done[seat]!++;
    } else if (filler && next && 'want' in next) {
      const other = game.shelf.findIndex((s) => s !== null && !next.want(config.modules[s.module]!));
      if (other >= 0) act(buy(other, 0, 13 - 2 * fillers[seat]!++, 15));
      else act(SCAVENGE);
    } else {
      // Waiting: buy something if this is possible without spoiling the plan, else scavenge.
      act(SCAVENGE);
    }
    act(END_TURN);
  }
  return { name, config, deal, actions };
}

const rich = (modules: readonly ModuleDef[], deckPerPlayer: number): Config => ({
  ...defaultConfig(2, modules),
  deckPerPlayer,
  startCoins: 1000,
});

/** `blocks` blocks of one module of each type, out of a list holding `blocks` copies of five modules, types in order. */
const inOrder = (blocks: number): number[] => Array.from({ length: 5 * blocks }, (_, i) => i);
const copies = (five: readonly ModuleDef[], n: number): ModuleDef[] => Array.from({ length: n }, () => five).flat();

/** Each player strings three modules of type 0 eastwards from the hub. */
export function birdsGame(): Script {
  const pipes = ([0, 1, 2, 3, 4] as const).map((t) => dom(t, '00W 10E', 1));
  const want = (def: ModuleDef) => def.type === 0;
  return planned(
    'both players make Birds of a Feather',
    rich(copies(pipes, 13), 12),
    { order: inOrder(6).slice(0, 29), contracts: [1, 0, 4], demand: [0, 1], startSeat: 0 },
    [{ want, t: 0, x: 17, y: 16 }, { want, t: 0, x: 19, y: 16 }, { want, t: 0, x: 21, y: 16 }],
    true,
  );
}

/** Each player closes a loop: hub, three modules, two crossings. The third module completes the contract. */
export function loopGame(): Script {
  const elbows = ([0, 1, 2, 3, 4] as const).map((t) => dom(t, '00W 10S', 1));
  const want = () => true;
  return planned(
    'both players go in circles',
    rich(copies(elbows, 5), 5),
    { order: inOrder(3), contracts: [3, 2, 4], demand: [0, 1], startSeat: 1 },
    [
      { want, t: 0, x: 17, y: 16 },
      { tube: 0, t: 0, x: 15, y: 17 }, { want, t: 1, x: 18, y: 17 },
      { tube: 0, t: 0, x: 16, y: 17 }, { want, t: 2, x: 16, y: 18 },
    ],
    false,
  );
}

/** Each player: a pipe on the hub, a long module behind it, and three dead ends around that. */
export function hugGame(): Script {
  const five = [
    dom(0, '00W 10E', 1),
    module(1, ['####'], '00W 10N 30N 20S', 1),
    dom(2, '00W', 1), dom(3, '00W', 1), dom(4, '00W', 1),
  ];
  const isType = (type: ModuleType) => (def: ModuleDef) => def.type === type;
  return planned(
    'both players make Group Hug',
    rich(copies(five, 5), 8),
    { order: inOrder(5).slice(0, 21), contracts: [4, 0, 2], demand: [0, 1], startSeat: 0 },
    [
      { want: isType(0), t: 0, x: 17, y: 16 }, { want: isType(1), t: 0, x: 19, y: 16 },
      { want: isType(2), t: 3, x: 20, y: 14 }, { want: isType(3), t: 3, x: 22, y: 14 },
      { want: isType(4), t: 1, x: 21, y: 17 },
    ],
    false,
  );
}

/**
 * Each player strings four modules eastwards from the hub and quarters behind them, then lays tubes underneath from the
 * quarters back to the first module. With the first crossing the quarters are airtight and four modules from the hub:
 * 6 points, the maximum. The last crossing closes the loop, and the way through the tubes has one module: 2 points.
 */
export function shortcutGame(): Script {
  const five = [
    dom(0, '00W 10S', 1),
    dom(1, '00W 10E 10S', 1),
    dom(2, '00W 10E', 1), dom(3, '00W 10E', 1), dom(4, '00W 10E', 1),
  ];
  const isType = (type: ModuleType) => (def: ModuleDef) => def.type === type;
  return planned(
    'quarters with a shorter way through a tube loop',
    rich(copies(five, 5), 8),
    { order: inOrder(5).slice(0, 21), contracts: [2, 3, 4], demand: [0, 1], startSeat: 0 },
    [
      { want: isType(1), t: 0, x: 17, y: 16 }, { want: isType(2), t: 0, x: 19, y: 16 },
      { want: isType(3), t: 0, x: 21, y: 16 }, { want: isType(4), t: 0, x: 23, y: 16 },
      { want: isType(0), t: 0, x: 25, y: 16 },
      { tube: 0, t: 0, x: 26, y: 17 }, { tube: 0, t: 0, x: 25, y: 17 },
      { tube: 1, t: 2, x: 22, y: 17 }, { tube: 1, t: 2, x: 19, y: 17 },
      { tube: 0, t: 0, x: 18, y: 17 },
    ],
    false,
  );
}

/** Two stations grown until the 64-piece cap, by crossings and modules, placed at random. */
export function crowdedGame(): Script {
  const stars = ([0, 1, 2, 3, 4] as const).map((t) => dom(t, '00W 10E 00N 10S', 1));
  const config = rich(copies(stars, 17), 40);
  const deal: Deal = { order: inOrder(17), contracts: [0, 1, 4], demand: [0, 1], startSeat: 0 };
  const game = new Reference(config, deal);
  const random = seeded(64);
  const actions: Action[] = [];
  while (game.phase !== 2 && game.players.some((p) => p.pieces.length < 64)) {
    const legal = game.phase === 0 ? [tags('12345')] : game.legalActions();
    const tubes = legal.filter((a) => (a & 63) === ActionKind.Tube);
    const buys = legal.filter((a) => (a & 7) === ActionKind.Buy);
    const tubeNow = tubes.length > 0 && (buys.length === 0 || random(2) === 0);
    const from = tubeNow ? tubes : buys.length > 0 ? buys : legal.includes(END_TURN) ? [END_TURN] : legal;
    const action = from[random(from.length)]!;
    actions.push(action);
    game.apply(action);
  }
  return { name: 'the 64-piece cap', config, deal, actions };
}
