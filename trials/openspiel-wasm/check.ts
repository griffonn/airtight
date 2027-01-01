/** Is the search right on a game with a known answer, does hidden information stay hidden, and how fast is it? */
import { createRandom, dealFromSeed, Phase } from '../../src/engine/index.ts';
import { BEST_TAGS, BEST_TURNS, createSearchBot } from './bot.ts';
import { createBot } from '../../src/bots/index.ts';
import { SEAT, SLOTS, TAGS } from '../../src/engine/layout.ts';
import { createSearcher } from '../../src/search/index.ts';
import { airtight, matrixGame } from './games.ts';
import { createGuide } from './guide.ts';
import { engineFor, search, value } from './setup.ts';

// Rock-paper-scissors where rock beating scissors counts double. Best play: 1/4 rock, 1/2 paper, 1/4 scissors.
const rps = matrixGame([[0, -0.5, 1], [0.5, 0, -0.5], [-1, 0.5, 0]]);
for (const simulations of [1_000, 100_000]) {
  const runs = [1, 2, 3].map((seed) => search(rps, rps.start(), { simulations, c: 1, seed }));
  console.log(`rps ${simulations}:`, runs.map((r) => [0, 1, 2].map((a) => r.find((p) => p.action === a)!.share.toFixed(2)).join('/')).join('  '));
}

const engine = engineFor(2);
const game = airtight(engine, value);
const random = createRandom(1);
const state = engine.allocState();
engine.newGame(state, dealFromSeed(engine.config, 3));

// The result must not depend on the real order of the unseen cards.
const other = engine.allocState();
engine.copy(other, state);
engine.reshuffleUnseen(other, createRandom(99));
const o = { simulations: 500, c: 0.7, seed: 5 };
const same = JSON.stringify(search(game, game.start(state, 1), o)) === JSON.stringify(search(game, game.start(other, 1), o));
console.log('deck order hidden and search repeatable:', same, ' states left over:', game.inUse());

while (engine.phase(state) === Phase.Tags) engine.apply(state, engine.sampleAction(state, random));
for (const plainRollouts of [true, false]) {
  for (const simulations of [500, 4000]) {
    const start = performance.now();
    const policy = search(game, game.start(state, engine.seat(state)), { simulations, c: 0.7, seed: 1, plainRollouts });
    const rate = Math.round((simulations / (performance.now() - start)) * 1000);
    console.log(`${plainRollouts ? 'OpenSpiel' : 'our     '} playouts, ${simulations}: ${rate}/s, ${policy.length} moves, top share ${policy[0]!.share.toFixed(3)}`);
  }
}

// The same for the full search bot: it may depend neither on the deck's order nor on tags the rival has already chosen.
const bot = createSearchBot(search, {
  turns: { ...BEST_TURNS, simulations: 300 }, tags: { ...BEST_TAGS, simulations: 600 },
});
for (const phase of [Phase.Tags, Phase.Turn]) {
  const actions = [0, 1].map((variant) => {
    const s = engine.allocState();
    engine.newGame(s, dealFromSeed(engine.config, 3));
    engine.apply(s, engine.sampleAction(s, createRandom(phase === Phase.Tags ? 7 + variant : 7)));
    if (phase === Phase.Turn) engine.apply(s, engine.sampleAction(s, createRandom(8)));
    if (variant) engine.reshuffleUnseen(s, createRandom(99));
    return bot.choose(engine, s, createRandom(5));
  });
  console.log(`search bot, ${phase === Phase.Tags ? 'tags' : 'turn'}: hidden information unused:`, actions[0] === actions[1]);
}

// Our own search in src/search must be OpenSpiel's, move for move: same visits for every action of every decision.
for (const players of [2, 3, 4] as const) {
  const engine = engineFor(players);
  const searcher = createSearcher(engine);
  const guided = airtight(engine, value, createGuide(engine, BEST_TURNS));
  const greedy = createBot('deny');
  let decisions = 0;
  let equal = 0;
  for (let deal = 50_200_000; deal < 50_200_002; deal++) {
    const s = engine.allocState();
    engine.newGame(s, dealFromSeed(engine.config, deal));
    const random = createRandom(deal);
    for (; engine.phase(s) !== Phase.Over; engine.apply(s, greedy.choose(engine, s, random))) {
      const root = s.slice();
      if (engine.phase(s) === Phase.Tags) {
        root.fill(0, TAGS, TAGS + 4 * SLOTS);
        root[SEAT] = 0;
      }
      const options = { simulations: 400, c: 0.2, seed: random(1 << 30) };
      const theirs = search(guided, guided.start(root, engine.seat(s)), options);
      const ours = searcher.think(s, { ...options, decide: false, reuse: false });
      decisions++;
      if (theirs.every((p, i) => p.action === ours[i]!.action && p.share === ours[i]!.share)) equal++;
    }
  }
  console.log(`src/search for ${players} players: ${equal} of ${decisions} decisions have exactly OpenSpiel's visits`);
}
