/** Plays the search against a simple opponent, two players, each deal once from each seat. play.ts <build> <opponent> <simulations> <c> <first deal> <deals> */
import { createRandom, dealFromSeed, Phase, type State, type Random } from '../../src/engine/index.ts';
import { airtight } from './games.ts';
import { engineFor, search, value } from './setup.ts';

const [, , , opponent, simulationsArg, cArg, first, deals] = process.argv;
const engine = engineFor(2);
const game = airtight(engine, value);
const totals = new Int32Array(2);
const legal = new Int32Array(engine.maxActions);
const after = engine.allocState();

/** The move that leads to the best margin right now; tags at random. */
function greedy(state: State, random: Random): number {
  if (engine.phase(state) === Phase.Tags) return engine.sampleAction(state, random);
  const seat = engine.seat(state);
  let best = -Infinity;
  let choice = 0;
  let ties = 0;
  for (let i = 0, n = engine.legalActions(state, legal); i < n; i++) {
    engine.copy(after, state);
    engine.apply(after, legal[i]!);
    engine.totals(after, totals);
    const margin = totals[seat]! - totals[1 - seat]!;
    if (margin > best) [best, ties] = [margin, 0];
    if (margin === best && random(++ties) === 0) choice = legal[i]!;
  }
  return choice;
}

const margins: number[] = [];
const scores = [0, 0];
let decisions = 0;
let ms = 0;
for (let deal = +first!; deal < +first! + +deals!; deal++) {
  for (const me of [0, 1]) {
    const random = createRandom(deal, 10 + me);
    const state = engine.allocState();
    const beforeTags = engine.allocState();
    engine.newGame(state, dealFromSeed(engine.config, deal));
    while (engine.phase(state) !== Phase.Over) {
      const seat = engine.seat(state);
      const tagging = engine.phase(state) === Phase.Tags;
      if (tagging && seat === 0) engine.copy(beforeTags, state);
      let action: number;
      if (seat === me) {
        const start = performance.now();
        const policy = search(game, game.start(tagging ? beforeTags : state, seat), {
          simulations: +simulationsArg!, c: +cArg!, seed: random(1 << 30),
        });
        ms += performance.now() - start;
        decisions++;
        action = policy[0]!.action;
        // Tags are mixed in proportion to the visits, so that they cannot be predicted.
        if (tagging) {
          let r = random(1_000_000) / 1_000_000;
          for (const p of policy) if ((r -= p.share) < 0) { action = p.action; break; }
        }
      } else action = opponent === 'greedy' ? greedy(state, random) : engine.sampleAction(state, random);
      if (!engine.isLegal(state, action)) throw new Error('Illegal action');
      engine.apply(state, action);
    }
    engine.totals(state, totals);
    margins.push(totals[me]! - totals[1 - me]!);
    scores[0]! += totals[me]!;
    scores[1]! += totals[1 - me]!;
  }
}
const n = margins.length;
console.log(JSON.stringify({ opponent, simulations: +simulationsArg!, c: +cArg!, n, wins: margins.filter((m) => m > 0).length, ties: margins.filter((m) => m === 0).length,
  search: +(scores[0]! / n).toFixed(1), other: +(scores[1]! / n).toFixed(1), msPerDecision: Math.round(ms / decisions), decisions: Math.round(decisions / n), left: game.inUse() }));
