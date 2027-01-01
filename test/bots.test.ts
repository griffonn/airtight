import { describe, expect, it } from 'vitest';
import {
  createEngine, createRandom, dealFromSeed, defaultConfig, ModuleType, Phase, Side, tagsAction, actionPermutation,
  type Config, type Deal, type Engine, type ModuleDef, type State,
} from '../src/engine/index.ts';
import { createBot, type Bot } from '../src/bots/index.ts';
import { playGame } from '../src/bots/match.ts';
import { actionOfTags } from '../src/bots/tags/policy.ts';
import { MODULES } from '../src/deck/station/index.ts';

const NAMES = ['balanced', 'random', 'deny', 'cheap', 'oldest', 'onestep'];
const EXPLOITERS = ['oldest', 'deny', 'cheap', 'random', 'balanced'].map((name) => `exploit-${name}`);
const engineWith = (players: 2 | 3 | 4, config: Partial<Config> = {}) =>
  createEngine({ ...defaultConfig(players, MODULES), ...config });
const lineup = (players: number, names = NAMES): Bot[] =>
  Array.from({ length: players }, (_, i) => createBot(names[i % names.length]!));

/** Calls `visit` at every decision of a game played by the bots. */
function walk(engine: Engine, bots: Bot[], seed: number, visit: (state: State, beforeTags: State) => void): void {
  const state = engine.allocState();
  const beforeTags = engine.allocState();
  engine.newGame(state, dealFromSeed(engine.config, seed));
  const random = createRandom(seed, 7);
  for (let step = 0; engine.phase(state) !== Phase.Over && step < 2000; step++) {
    const seat = engine.seat(state);
    if (engine.phase(state) === Phase.Tags && seat === 0) engine.copy(beforeTags, state);
    visit(state, beforeTags);
    engine.apply(state, bots[seat]!.choose(engine, state, random));
  }
}

describe('legal play', () => {
  it('numbers the orders of tags as the engine does', () => {
    expect(actionOfTags([1, 2, 3, 4, 5])).toBe(tagsAction(0));
    expect(actionOfTags([5, 4, 3, 2, 1])).toBe(tagsAction(119));
  });

  for (const players of [2, 3, 4] as const) {
    it(`finishes games for ${players} players with every bot`, () => {
      const engine = engineWith(players);
      for (let seed = 0; seed < 6; seed++) {
        const bots = NAMES.map((_, i) => createBot(NAMES[(i + seed) % NAMES.length]!)).slice(0, players);
        expect(playGame(engine, bots, seed).capped).toBe(false); // playGame throws on an illegal action
      }
    });
  }

  for (const players of [2, 3, 4] as const) {
    it(`finishes games for ${players} players with every exploiter, the same ones each time`, () => {
      const engine = engineWith(players);
      EXPLOITERS.forEach((name, i) => {
        const play = () => playGame(engine, [createBot(name), ...lineup(players - 1)], i);
        const first = play();
        expect(first.capped).toBe(false);
        expect(play()).toEqual(first);
      });
    }, 60_000);
  }

  const unusual: Partial<Config>[] = [
    { startCoins: 0, scavengeCoins: 1 },
    { tubeCost: 0, bountyPerRound: 0 },
    { coinsPerPoint: 0, contractFirst: 0, contractLater: 0, demandPoints: 0 },
    { deckPerPlayer: 1, startCoins: 100 },
  ];
  it('copes with unusual configs', () => {
    for (const config of unusual) {
      for (const players of [2, 4] as const) {
        const engine = engineWith(players, config);
        for (let seed = 0; seed < 3; seed++) playGame(engine, lineup(players), seed);
      }
    }
  }, 30_000);

  it('does not play for ever', () => {
    for (const players of [2, 3] as const) {
      const engine = engineWith(players);
      const bot = createBot('balanced');
      const bots = Array.from({ length: players }, () => bot);
      for (let seed = 0; seed < 100; seed++) expect(playGame(engine, bots, seed).capped).toBe(false);
    }
  }, 180_000);

  it('repeats itself', () => {
    const engine = engineWith(3);
    for (const name of NAMES) {
      const play = () => playGame(engine, [createBot(name), createBot(name), createBot(name)], 5);
      expect(play()).toEqual(play());
    }
  }, 30_000);
});

describe('hidden information', () => {
  for (const name of [...NAMES, ...EXPLOITERS]) {
    it(`${name} is not swayed by the deck or by tags chosen before it`, () => {
      const engine = engineWith(3);
      const other = engine.allocState();
      const bots = [createBot(name), createBot(name), createBot(name)];
      const witness = createBot(name);
      let step = 0;
      let taggedAfterOthers = 0;
      walk(engine, bots, 11, (state, beforeTags) => {
        step++;
        const seat = engine.seat(state);
        const tagging = engine.phase(state) === Phase.Tags;
        if (!(tagging && seat > 0) && step % 4 !== 0) return;
        const chosen = witness.choose(engine, state, createRandom(step));
        engine.copy(other, state);
        if (tagging && seat > 0) {
          taggedAfterOthers++;
          engine.copy(other, beforeTags);
          const random = createRandom(step, 1);
          for (let s = 0; s < seat; s++) engine.apply(other, engine.sampleAction(other, random));
        }
        engine.reshuffleUnseen(other, createRandom(step, 2));
        expect(witness.choose(engine, other, createRandom(step))).toBe(chosen);
      });
      expect(taggedAfterOthers).toBeGreaterThan(5);
    }, 30_000);
  }
});

const SIDES: Record<string, Side> = { N: Side.N, E: Side.E, S: Side.S, W: Side.W };

function card(type: ModuleType, picture: string[], hatches: string, points: number): ModuleDef {
  return {
    name: `${picture.join('/')} ${hatches} ${points}`,
    type,
    points,
    icons: null,
    cells: picture.flatMap((row, y) => [...row].flatMap((c, x) => (c === '#' ? [[x, y] as const] : []))),
    hatches: hatches.split(' ').map((h) => [Number(h[0]), Number(h[1]), SIDES[h[2]!]!] as const),
  };
}

/** Two players, the given cards first, then plain dominoes of no worth to speak of. */
function table(cards: ModuleDef[], config: Partial<Config> = {}) {
  const fillers = Array.from({ length: 40 }, (_, i) => card((i % 5) as ModuleType, ['##'], '00W 10E', 0));
  const modules = [...cards, ...fillers];
  const engine = createEngine({ ...defaultConfig(2, modules), ...config });
  const deal: Deal = {
    order: Array.from({ length: 5 + 2 * engine.config.deckPerPlayer }, (_, i) => i),
    contracts: [0, 1, 3],
    demand: [ModuleType.Tank, ModuleType.Reactor],
    startSeat: 0,
  };
  const state = engine.allocState();
  engine.newGame(state, deal);
  return { engine, state };
}

/** Lets the bot play the rest of the current turn. */
function playTurn(engine: Engine, state: State, bot: Bot): void {
  const seat = engine.seat(state);
  const random = createRandom(1);
  while (engine.phase(state) === Phase.Turn && engine.seat(state) === seat) {
    engine.apply(state, bot.choose(engine, state, random));
  }
}

const sameTags = (engine: Engine, state: State) => {
  for (let seat = 0; seat < 2; seat++) engine.apply(state, actionOfTags([1, 2, 3, 4, 5]));
};

describe('obvious positions', () => {
  const bot = createBot('balanced');

  it('buys the clearly better room', () => {
    for (let slot = 0; slot < 5; slot++) {
      const cards = [0, 1, 2, 3, 4].map((i) => card(ModuleType.Quarters, ['##'], '00W 10E', i === slot ? 15 : 1));
      const { engine, state } = table(cards);
      sameTags(engine, state);
      playTurn(engine, state, bot);
      expect(engine.view(state).shelf[slot]).toBeNull();
    }
  });

  it('closes the last hatch of an engine when it can', () => {
    // An engine with one hatch left open once placed, and a one-hatch tank that can go on it or elsewhere.
    const engineCard = { ...card(ModuleType.Engine, ['##'], '00W 10E', 9), exhaust: 2 } as const;
    const tank = card(ModuleType.Tank, ['##'], '00W', 6);
    const dull = card(ModuleType.Garden, ['###', '###'], '00W', -20);
    const { engine, state } = table([engineCard, tank, dull, dull, dull], { deckPerPlayer: 1, startCoins: 20 });
    sameTags(engine, state);
    playTurn(engine, state, bot); // seat 0 buys one of the two
    playTurn(engine, state, bot); // seat 1 the other, or scavenges
    sameTags(engine, state);
    for (let turn = 0; turn < 2 && engine.phase(state) === Phase.Turn; turn++) playTurn(engine, state, bot);
    const sealed = engine.view(state).players.flatMap((p) => p.pieces).filter((p) => p.kind === 'module' && p.airtight);
    expect(sealed.some((p) => p.def === 0)).toBe(true);
  });

  it('does not put 5 on the room it wants and can buy first', () => {
    const great = card(ModuleType.Quarters, ['##'], '00W 10E', 15);
    const poor = card(ModuleType.Garden, ['##'], '00W 10E', 1);
    for (let slot = 0; slot < 5; slot++) {
      const cards = [0, 1, 2, 3, 4].map((i) => (i === slot ? great : poor));
      const { engine, state } = table(cards);
      const action = bot.choose(engine, state, createRandom(3));
      engine.apply(state, action);
      engine.apply(state, actionOfTags([1, 2, 3, 4, 5]));
      expect(actionPermutation(action)).toBeLessThan(120);
      expect(engine.view(state).tags[0]![slot]).toBeLessThan(5);
    }
  });
});
