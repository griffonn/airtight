import { describe, expect, it } from 'vitest';
import { actionKind, ActionKind, actionOrientation, actionSlot, actionX, actionY, createRandom } from '../../src/engine/index.ts';
import { createBotChooser } from '../../src/web/core/bots.ts';
import { createGame } from '../../src/web/core/game.ts';
import { canonical, layout, originOf, oriented, shapeOf } from '../../src/web/core/geometry.ts';
import { newsStart } from '../../src/web/core/news.ts';
import { createSelection } from '../../src/web/core/selection.ts';

const choose = createBotChooser();

/** A whole game through the controller, the human's moves picked at random. */
async function play(seed: number) {
  const random = createRandom(seed);
  const game = createGame(
    { seats: [{ name: 'A', kind: 'human' }, { name: 'B', kind: 'normal' }], seed },
    { bot: async (r) => choose(r), botDelay: 0 },
  );
  for (let guard = 0; guard < 2000; guard++) {
    const now = game.snapshot();
    if (now.waiting === 'over') return game;
    if (now.waiting === 'bot') await new Promise<void>((done) => { const off = game.subscribe(() => { off(); done(); }); });
    else if (now.waiting === 'tags') game.submitTags([1, 2, 3, 4, 5]);
    else checkAndAct(game, random);
  }
  throw new Error('The game did not end');
}

/** Every legal placement, mapped to the plane, must not overlap the station; the preview must match what happens. */
function checkAndAct(game: ReturnType<typeof createGame>, random: (n: number) => number) {
  const { view, actor, legal, config } = game.snapshot();
  const station = layout(view.players[actor]!.pieces, config.modules);
  const taken = new Set(station.pieces.flatMap((p) => p.look.cells.map(([x, y]) => `${x + p.x},${y + p.y}`)));
  expect(taken.size).toBe(station.pieces.reduce((n, p) => n + p.look.cells.length, 0));
  for (let i = 0; i < 20 && legal.length > 0; i++) {
    const action = legal[random(legal.length)]!;
    const kind = actionKind(action);
    if (kind !== ActionKind.Buy && kind !== ActionKind.Tube) continue;
    const piece = kind === ActionKind.Buy
      ? { kind: 'module' as const, def: view.shelf[actionSlot(action)]!.module }
      : { kind: 'tube' as const, def: actionSlot(action) };
    const shape = shapeOf(piece, config.modules);
    expect(canonical(shape, actionOrientation(action))).toBe(actionOrientation(action));
    const look = oriented(shape, actionOrientation(action));
    const [ox, oy] = originOf(station, look, actionX(action), actionY(action));
    for (const [x, y] of look.cells) expect(taken.has(`${x + ox},${y + oy}`)).toBe(false);
    // A hatch of the piece faces a hatch of the station.
    const hatches = new Set(station.pieces.flatMap((p) => p.look.hatches.map(([x, y, s]) => `${x + p.x},${y + p.y},${s}`)));
    const step = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    expect(look.hatches.some(([x, y, s]) => hatches.has(`${x + ox + step[s]![0]!},${y + oy + step[s]![1]!},${(s + 2) % 4}`))).toBe(true);
  }
  const action = legal[random(legal.length)]!;
  const expected = game.preview(action).coins[actor]!;
  const before = view.players[actor]!.coins;
  game.act(action);
  const after = game.snapshot();
  if (after.actor === actor && after.waiting === 'turn') expect(after.view.players[actor]!.coins).toBe(before + expected);
}

describe('the game controller', () => {
  it('plays whole games and counts tomatoes as the engine does', async () => {
    for (let seed = 1; seed <= 4; seed++) {
      const game = await play(seed);
      const { view, tomatoes } = game.snapshot();
      view.players.forEach((p, seat) => expect(tomatoes[seat]!.reduce((a, b) => a + b, 0)).toBe(p.tomatoes));
      game.dispose();
    }
  }, 60_000);

  it('remembers what each seat placed on its last building turn', () => {
    const seats = [{ name: 'A', kind: 'human' as const }, { name: 'B', kind: 'human' as const }];
    // Only a free tube or an extra action lets one turn place two pieces: find a deal where the first room gives a tube.
    const start = (seed: number) => {
      const game = createGame({ seats, seed }, { bot: async (r) => choose(r) });
      for (let i = 0; i < 2; i++) {
        game.ready();
        game.submitTags([1, 2, 3, 4, 5]);
      }
      const buy = game.snapshot().legal.find((a) => actionKind(a) === ActionKind.Buy && game.preview(a).freeTubes > 0);
      return { game, buy };
    };
    let seed = 0;
    while (seed < 1000 && start(seed).buy === undefined) seed++;
    const { game, buy } = start(seed);
    const find = (kind: number) => game.snapshot().legal.find((a) => actionKind(a) === kind)!;
    const tag = () => {
      for (let i = 0; i < 2; i++) {
        game.ready();
        game.submitTags([1, 2, 3, 4, 5]);
      }
    };
    const first = game.snapshot().actor;
    game.act(buy!);
    game.act(find(ActionKind.Tube));
    expect(game.snapshot().latest[first]).toEqual([1, 2]);
    game.undo();
    expect(game.snapshot().latest[first]).toEqual([1]);
    game.act(find(ActionKind.Tube));
    game.act(find(ActionKind.EndTurn));
    game.act(find(ActionKind.Scavenge));
    game.act(find(ActionKind.EndTurn));
    tag();
    // A turn that places nothing keeps the marks.
    while (game.snapshot().actor !== first) {
      game.act(find(ActionKind.Scavenge));
      game.act(find(ActionKind.EndTurn));
    }
    game.act(find(ActionKind.Scavenge));
    expect(game.snapshot().latest[first]).toEqual([1, 2]);
    game.act(find(ActionKind.EndTurn));
  });

  it('undoes within a turn and replays a saved game', () => {
    let saved: readonly number[] = [];
    const setup = { seats: [{ name: 'A', kind: 'human' as const }, { name: 'B', kind: 'human' as const }], seed: 5 };
    const bot = async (r: Parameters<typeof choose>[0]) => choose(r);
    const game = createGame(setup, { bot, save: (s) => (saved = s.actions) });
    for (let i = 0; i < 2; i++) {
      expect(game.snapshot().waiting).toBe('handoff');
      expect(game.snapshot().view.tags.every((t) => t === null)).toBe(true);
      game.ready();
      game.submitTags([5, 4, 3, 2, 1]);
    }
    const before = game.snapshot();
    game.act(before.legal.find((a) => actionKind(a) === ActionKind.Buy)!);
    expect(game.snapshot().canUndo).toBe(true);
    game.undo();
    expect(game.snapshot().view).toEqual(before.view);
    expect(game.snapshot().log).toEqual(before.log);
    expect(createGame(setup, { bot, actions: saved }).snapshot().view).toEqual(before.view);
  });

  it('records who a purchase paid, for the news of that player', () => {
    const setup = { seats: [{ name: 'A', kind: 'human' as const }, { name: 'B', kind: 'human' as const }], seed: 5 };
    const game = createGame(setup, { bot: async (r) => choose(r) });
    for (let i = 0; i < 2; i++) {
      game.ready();
      game.submitTags([5, 4, 3, 2, 1]);
    }
    const { actor, legal } = game.snapshot();
    const buy = legal.find((a) => actionKind(a) === ActionKind.Buy)!;
    const { owner, rival } = game.price(actionSlot(buy), actor)!;
    game.act(buy);
    expect(game.snapshot().log.find((e) => e.paid)!.paid).toEqual({ to: owner, coins: rival });
  });

  it('counts as news what happened after the viewer last played', () => {
    const entry = (seat: number | null) => ({ round: 0, seat, text: '' });
    const log = [entry(0), entry(1), entry(null), entry(0), entry(0)];
    // Playing now: the two own entries at the end are this turn, not the previous one.
    expect(newsStart(log, 0, true)).toBe(1);
    expect(newsStart(log, 0, false)).toBe(5);
    expect(newsStart(log, 1, false)).toBe(2);
  });

  it('rotates and flips as seen on screen', () => {
    const shape = { cells: [[0, 0], [1, 0], [2, 0], [0, 1]] as const, hatches: [[0, 0, 0]] as const };
    const selection = createSelection();
    const mirrored = (t: number) => {
      const o = oriented(shape, t);
      return o.cells.map(([x, y]) => `${o.width - 1 - x},${y}`).sort();
    };
    for (let i = 0; i < 8; i++) {
      const before = selection.get().orientation;
      selection.flip();
      expect(oriented(shape, selection.get().orientation).cells.map(String).sort()).toEqual(mirrored(before));
      selection.flip();
      expect(selection.get().orientation).toBe(before);
      if (i === 3) selection.flip();
      else selection.rotate();
    }
  });
});
