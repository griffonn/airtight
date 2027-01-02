import { describe, expect, it } from 'vitest';
import { actionKind, ActionKind, createRandom } from '../../src/engine/index.ts';
import { createBotChooser } from '../../src/web/core/bots.ts';
import { createGame } from '../../src/web/core/game.ts';
import type { Snapshot } from '../../src/web/core/types.ts';
import { events, type GameEvent } from '../../src/web/fx/events.ts';

const choose = createBotChooser();
const bot = async (r: Parameters<typeof choose>[0]) => choose(r);

/** Every snapshot of a whole game, the human's moves picked at random. */
async function record(seed: number): Promise<Snapshot[]> {
  const random = createRandom(seed);
  const game = createGame(
    { seats: [{ name: 'A', kind: 'human' }, { name: 'B', kind: 'normal' }, { name: 'C', kind: 'easy' }], seed },
    { bot, botDelay: 0 },
  );
  const seen = [game.snapshot()];
  game.subscribe(() => seen.push(game.snapshot()));
  for (let guard = 0; guard < 3000; guard++) {
    const now = game.snapshot();
    if (now.waiting === 'over') {
      game.dispose();
      return seen;
    }
    if (now.waiting === 'bot') await new Promise<void>((done) => { const off = game.subscribe(() => { off(); done(); }); });
    else if (now.waiting === 'tags') game.submitTags([1, 2, 3, 4, 5]);
    else {
      // Building rather than random ending, so that rooms get sealed and contracts completed.
      const builds = now.legal.filter((a) => actionKind(a) === ActionKind.Buy || actionKind(a) === ActionKind.Tube);
      const from = builds.length && random(5) ? builds : now.legal;
      game.act(from[random(from.length)]!);
    }
  }
  throw new Error('The game did not end');
}

const of = <K extends GameEvent['kind']>(list: readonly GameEvent[], kind: K) =>
  list.filter((e): e is Extract<GameEvent, { kind: K }> => e.kind === kind);

/** The events from `before` to `after` account for everything that changed. */
function check(before: Snapshot, after: Snapshot, list: readonly GameEvent[]): void {
  after.view.players.forEach((player, seat) => {
    const old = before.view.players[seat]!;
    const net = of(list, 'coins').reduce((n, e) => n + (e.to === seat ? e.amount : 0) - (e.from === seat ? e.amount : 0), 0);
    expect(net).toBe(player.coins - old.coins);
    const placed = [...of(list, 'room'), ...of(list, 'corridor')].filter((e) => e.seat === seat).map((e) => e.piece);
    expect(placed.sort((a, b) => a - b)).toEqual(player.pieces.map((_, i) => i).slice(old.pieces.length));
    const sealed = player.pieces.flatMap((p, i) => (p.airtight && !old.pieces[i]?.airtight ? [i] : []));
    expect(of(list, 'sealed').filter((e) => e.seat === seat).map((e) => e.piece)).toEqual(sealed);
    const points = of(list, 'contract').filter((e) => e.seat === seat).reduce((n, e) => n + e.points, 0);
    expect(points).toBe(player.contractPoints.reduce((a, b) => a + b, 0) - old.contractPoints.reduce((a, b) => a + b, 0));
  });
  for (const e of of(list, 'coins')) expect(e.amount).toBeGreaterThan(0);
  expect(of(list, 'round').map((e) => e.round)).toEqual(after.view.round > before.view.round ? [after.view.round] : []);
}

describe('events between snapshots', () => {
  it('accounts for every change in whole games, also with several actions in between', async () => {
    const totals = new Map<string, number>();
    for (let seed = 1; seed <= 4; seed++) {
      const seen = await record(seed);
      for (const step of [1, 3]) {
        for (let i = 0; i + 1 < seen.length; i += step) {
          const before = seen[i]!;
          const after = seen[Math.min(i + step, seen.length - 1)]!;
          const list = events(before, after);
          check(before, after, list);
          if (step !== 1) continue;
          for (const e of list) totals.set(e.kind, (totals.get(e.kind) ?? 0) + 1);
          for (const e of of(list, 'room')) {
            expect(before.view.shelf[e.slot]!.module).toBe(after.view.players[e.seat]!.pieces[e.piece]!.def);
          }
        }
      }
      expect(events(seen.at(-1)!, seen.at(-1)!)).toEqual([]);
      expect(events(seen.at(-1)!, seen[0]!)).toEqual([]);
    }
    for (const kind of ['round', 'reveal', 'turn', 'room', 'corridor', 'coins', 'sealed', 'tomato', 'contract', 'over']) {
      expect(totals.get(kind), kind).toBeGreaterThan(0);
    }
    expect(totals.get('over')).toBe(4);
  }, 120_000);

  it('is silent after an undo and between different games', () => {
    const seats = [{ name: 'A', kind: 'human' as const }, { name: 'B', kind: 'human' as const }];
    const start = (seed: number) => {
      const game = createGame({ seats, seed }, { bot });
      for (let i = 0; i < 2; i++) {
        game.ready();
        game.submitTags([5, 4, 3, 2, 1]);
      }
      return game;
    };
    const game = start(5);
    const before = game.snapshot();
    game.act(before.legal.find((a) => actionKind(a) === ActionKind.Buy)!);
    const after = game.snapshot();
    expect(of(events(before, after), 'room')).toHaveLength(1);
    game.undo();
    expect(events(after, game.snapshot())).toEqual([]);
    expect(events(before, game.snapshot())).toEqual([]);
    expect(events(before, start(6).snapshot())).toEqual([]);
  });
});
