/**
 * The search plays every seat; one JSON line per game. "Position" is the distance clockwise from the first start player.
 * selfplay.ts <build> <players> <turn simulations> <tag simulations> <c> <first deal> <deals> [random-tags]
 * With "guided" for <c>, the strong search of bot.ts plays, with these numbers of simulations.
 * With random-tags, position (deal % players) tags at random while everybody else searches: is tagging worth thinking about?
 */
import { ActionKind, actionKind, actionSlot, createRandom, dealFromSeed, Phase } from '../../src/engine/index.ts';
import { BEST_TAGS, BEST_TURNS, createSearchBot } from './bot.ts';
import { airtight } from './games.ts';
import { engineFor, search, value } from './setup.ts';

const [, , , playersArg, turnSims, tagSims, c, first, deals, randomTags] = process.argv;
const players = Number(playersArg) as 2 | 3 | 4;
const engine = engineFor(players);
const game = airtight(engine, value);
const guided = c === 'guided' && createSearchBot(search, {
  turns: { ...BEST_TURNS, simulations: +turnSims! }, tags: { ...BEST_TAGS, simulations: +tagSims! },
});
const legal = new Int32Array(engine.maxActions);

for (let deal = +first!; deal < +first! + +deals!; deal++) {
  const setup = dealFromSeed(engine.config, deal);
  const random = createRandom(deal, 20);
  const state = engine.allocState();
  const beforeTags = engine.allocState();
  engine.newGame(state, setup);
  const position = (seat: number) => (seat - setup.startSeat + players) % players;
  const buys: object[] = [];
  const turns: object[] = [];
  const topShares: number[] = [];
  const tubesBought = new Array<number>(players).fill(0);
  let fresh = true; // at the start of a turn
  while (engine.phase(state) !== Phase.Over) {
    const seat = engine.seat(state);
    const view = engine.view(state);
    let action: number;
    if (view.phase === Phase.Tags) {
      if (seat === 0) engine.copy(beforeTags, state);
      if (randomTags && position(seat) === deal % players) action = engine.sampleAction(state, random);
      else if (guided) action = guided.choose(engine, state, random);
      else {
        const policy = search(game, game.start(beforeTags, seat), { simulations: +tagSims!, c: +c!, seed: random(1 << 30) });
        topShares.push(policy[0]!.share);
        action = policy[0]!.action;
        let r = random(1_000_000) / 1_000_000;
        for (const p of policy) if ((r -= p.share) < 0) { action = p.action; break; }
      }
      fresh = true;
    } else {
      if (fresh) {
        const slots = new Set<number>();
        for (let i = 0, n = engine.legalActions(state, legal); i < n; i++)
          if (actionKind(legal[i]!) === ActionKind.Buy) slots.add(actionSlot(legal[i]!));
        turns.push({ round: view.round, order: (seat - view.startSeat + players) % players, position: position(seat),
          coins: view.players[seat]!.coins, shelf: view.shelf.filter(Boolean).length, buyable: slots.size });
        fresh = false;
      }
      action = guided ? guided.choose(engine, state, random)
        : search(game, game.start(state, seat), { simulations: +turnSims!, c: +c!, seed: random(1 << 30) })[0]!.action;
      if (actionKind(action) === ActionKind.Buy) {
        const slot = actionSlot(action);
        const on = view.tags.map((t) => t![slot]!);
        const { module, age } = view.shelf[slot]!;
        buys.push({ position: position(seat), order: (seat - view.startSeat + players) % players, own: on[seat],
          top: Math.max(...on.filter((_, s) => s !== seat)), age, type: engine.config.modules[module]!.type });
      }
      if (actionKind(action) === ActionKind.Tube && view.players[seat]!.freeTubes === 0) tubesBought[seat]!++;
      if (action === ActionKind.EndTurn) fresh = true;
    }
    engine.apply(state, action);
  }
  const view = engine.view(state);
  const scores = engine.scores(state);
  const byPosition = <T>(f: (seat: number) => T) => Array.from({ length: players }, (_, p) => f((setup.startSeat + p) % players));
  console.log(JSON.stringify({
    deal, contracts: setup.contracts, contractPoints: byPosition((s) => view.players[s]!.contractPoints),
    rounds: view.round + 1, deckLeft: view.deckLeft, scores: byPosition((s) => scores[s]!),
    coins: byPosition((s) => view.players[s]!.coins),
    modules: byPosition((s) => view.players[s]!.pieces.filter((p) => p.kind === 'module').length),
    airtight: byPosition((s) => view.players[s]!.pieces.filter((p) => p.airtight).length),
    tubes: byPosition((s) => view.players[s]!.pieces.filter((p) => p.kind === 'tube').length),
    tubesBought: byPosition((s) => tubesBought[s]!),
    tagTopShare: topShares.reduce((a, b) => a + b, 0) / Math.max(1, topShares.length), turns, buys,
  }));
}
