import { describe, expect, it } from 'vitest';
import { actionKind, ActionKind, createRandom, END_TURN, SCAVENGE } from '../../src/engine/index.ts';
import { createBotChooser } from '../../src/web/core/bots.ts';
import { hostGame, joinGame, type Channel, type Host } from '../../src/web/core/online.ts';
import type { Game, SeatKind } from '../../src/web/core/types.ts';

const choose = createBotChooser();
const bot = async (r: Parameters<typeof choose>[0]) => choose(r);
const setupOf = (kinds: readonly SeatKind[], seed = 5) => ({ seats: kinds.map((kind, i) => ({ name: `P${i}`, kind })), seed });
const settle = () => new Promise<void>((done) => { setTimeout(done, 0); });

/** Two ends of a connection: messages arrive later, in order, as copies. */
function wire() {
  const sent: unknown[][] = [[], []];
  let open = true;
  const listeners: ((m: unknown) => void)[] = [];
  const end = (i: 0 | 1): Channel => ({
    send(message) {
      sent[i]!.push(message);
      const copy = JSON.stringify(message);
      queueMicrotask(() => { if (open) listeners[1 - i]?.(JSON.parse(copy)); });
    },
    receive(listener) { listeners[i] = listener; },
  });
  return { host: end(0), guest: end(1), fromHost: sent[0]!, cut: () => { open = false; } };
}

async function join(host: Host, seat: number) {
  const line = wire();
  let game: Game | undefined;
  const errors: unknown[] = [];
  joinGame(line.guest, { started: (g) => { game = g; }, failed: (e) => errors.push(e) });
  host.connect(seat, line.host);
  await settle();
  return { game: game!, errors, ...line };
}

/** Two people, both past tagging; `first` and `second` in turn order. */
async function atFirstTurn() {
  const host = hostGame(setupOf(['human', 'human']), { seat: 0, bot });
  const guest = await join(host, 1);
  host.game.submitTags([1, 2, 3, 4, 5]);
  guest.game.submitTags([5, 4, 3, 2, 1]);
  await settle();
  const games = [host.game, guest.game];
  const [first, second] = host.game.snapshot().view.order.map((seat) => games[seat]!);
  return { host, guest, first: first!, second: second! };
}

describe('a game on several devices', () => {
  it('stays the same everywhere through whole games, with bots and undo', async () => {
    for (const kinds of [['human', 'human'], ['human', 'normal', 'human', 'easy'], ['normal', 'human', 'human']] as const) {
      const random = createRandom(kinds.length);
      const own = kinds.indexOf('human');
      const host = hostGame(setupOf(kinds), { seat: own, bot, botDelay: 0 });
      const games: Game[] = [host.game];
      for (let seat = own + 1; seat < kinds.length; seat++) if (kinds[seat] === 'human') games.push((await join(host, seat)).game);
      let undone = 0;
      for (let guard = 0; host.game.snapshot().waiting !== 'over'; guard++) {
        if (guard > 5000) throw new Error('The game did not end');
        for (const game of games) {
          const { waiting, legal, canUndo } = game.snapshot();
          if (waiting === 'tags') game.submitTags([3, 1, 4, 5, 2]);
          else if (waiting === 'turn' && canUndo && random(4) === 0) {
            game.undo();
            undone++;
          } else if (waiting === 'turn') game.act(legal[random(legal.length)]!);
          await settle();
        }
        const [a, ...rest] = games.map((g) => g.snapshot());
        for (const b of rest) {
          expect(b.view.players).toEqual(a!.view.players);
          expect(b.view.shelf).toEqual(a!.view.shelf);
          expect([b.scores, b.log, b.latest, b.tomatoes]).toEqual([a!.scores, a!.log, a!.latest, a!.tomatoes]);
        }
      }
      expect(undone).toBeGreaterThan(0);
      for (const game of games) {
        expect(game.snapshot().waiting).toBe('over');
        game.dispose();
      }
    }
  }, 60_000);

  it('lets everyone tag at once, and keeps tags back until all are in', async () => {
    const host = hostGame(setupOf(['human', 'human', 'human']), { seat: 0, bot });
    const one = await join(host, 1);
    const two = await join(host, 2);
    for (const [seat, game] of [host.game, one.game, two.game].entries()) {
      expect(game.snapshot()).toMatchObject({ waiting: 'tags', actor: seat, viewer: seat, you: seat });
    }
    // Not in seat order.
    two.game.submitTags([5, 4, 3, 2, 1]);
    await settle();
    host.game.submitTags([1, 2, 3, 4, 5]);
    await settle();
    expect(two.game.snapshot()).toMatchObject({ waiting: 'remote', actor: 1, shown: 2, tagged: [true, false, true] });
    expect(one.game.snapshot()).toMatchObject({ waiting: 'tags', actor: 1 });
    // The tags themselves have not left the host.
    expect((one.fromHost.at(-1) as { actions: unknown[] }).actions).toEqual([]);
    one.game.submitTags([2, 1, 3, 4, 5]);
    await settle();
    for (const game of [host.game, one.game, two.game]) {
      expect(game.snapshot().view.tags).toEqual([[1, 2, 3, 4, 5], [2, 1, 3, 4, 5], [5, 4, 3, 2, 1]]);
    }
  });

  it('gives a turn only to its player, and ignores moves that do not fit', async () => {
    const { host, guest, first, second } = await atFirstTurn();
    expect(first.snapshot().waiting).toBe('turn');
    expect(second.snapshot()).toMatchObject({ waiting: 'remote', legal: [], canUndo: false });
    expect(() => second.act(SCAVENGE)).toThrow();
    const before = host.game.snapshot().view;
    const seat = host.game.snapshot().actor;
    for (const message of [
      null, 'hello', {}, { kind: 'act', at: 2 }, { kind: 'act', at: 2, action: 1.5 }, { kind: 'undo', at: 2 },
      { kind: 'act', at: 1, action: SCAVENGE }, { kind: 'act', at: 2, action: END_TURN }, { kind: 'tags', at: 2, action: 0 },
      // Legal, but only for the player whose turn it is.
      ...(seat === 0 ? [{ kind: 'act', at: 2, action: SCAVENGE }] : []),
    ]) guest.guest.send(message);
    await settle();
    expect(host.game.snapshot().view).toEqual(before);
    expect(guest.errors).toEqual([]);
  });

  it('plays a double click once', async () => {
    const { host, guest, first } = await atFirstTurn();
    if (first !== guest.game) {
      first.act(SCAVENGE);
      first.act(END_TURN);
      await settle();
    }
    const coins = host.game.snapshot().view.players[1]!.coins;
    guest.game.act(SCAVENGE);
    guest.game.act(SCAVENGE);
    await settle();
    expect(guest.game.snapshot().view.players[1]!.coins).toBe(coins + 5);
    guest.game.undo();
    guest.game.undo();
    await settle();
    expect(guest.game.snapshot()).toMatchObject({ waiting: 'turn', canUndo: false });
    expect(guest.game.snapshot().view.players[1]!.coins).toBe(coins);
  });

  it('brings back a guest who lost the connection, and ignores the old one', async () => {
    const { host, guest, first, second } = await atFirstTurn();
    guest.cut();
    if (first === guest.game) {
      guest.game.act(SCAVENGE); // Lost.
      await settle();
      expect(host.game.snapshot().view.players[1]!.coins).toBe(10);
    } else {
      first.act(SCAVENGE);
      first.act(END_TURN);
    }
    expect(second).toBeDefined();
    const again = await join(host, 1);
    expect(again.game.snapshot().view).toEqual(host.game.snapshot().view);
    expect(again.game.snapshot().waiting).toBe('turn');
    again.game.act(SCAVENGE);
    await settle();
    expect(host.game.snapshot().view).toEqual(again.game.snapshot().view);
  });

  it('continues a saved game, and asks again for tags that were not revealed', async () => {
    let saved: readonly number[] = [];
    const setup = setupOf(['human', 'human']);
    const host = hostGame(setup, { seat: 0, bot, save: (s) => { saved = s.actions; } });
    const guest = await join(host, 1);
    guest.game.submitTags([5, 4, 3, 2, 1]);
    await settle();
    expect(guest.game.snapshot().waiting).toBe('remote');
    const restarted = hostGame(setup, { seat: 0, bot, actions: saved });
    expect((await join(restarted, 1)).game.snapshot().waiting).toBe('tags');
  });

  it('reports a game that does not fit the rules, and refuses seats that are not for guests', async () => {
    const line = wire();
    const errors: unknown[] = [];
    joinGame(line.guest, { started: () => { throw new Error('started'); }, failed: (e) => errors.push(e) });
    line.host.send({ setup: setupOf(['human', 'human']), seat: 1, tagged: [], actions: [SCAVENGE] });
    await settle();
    expect(errors).toHaveLength(1);
    const host = hostGame(setupOf(['human', 'normal', 'human']), { seat: 0, bot });
    for (const seat of [0, 1, 3]) expect(() => host.connect(seat, wire().host)).toThrow();
  });

  it('builds for a guest as the preview said', async () => {
    const { host, guest, first } = await atFirstTurn();
    if (first !== guest.game) {
      first.act(SCAVENGE);
      first.act(END_TURN);
      await settle();
    }
    const { legal, view } = guest.game.snapshot();
    const buy = legal.find((a) => actionKind(a) === ActionKind.Buy)!;
    const expected = guest.game.preview(buy).coins[1]!;
    guest.game.act(buy);
    await settle();
    expect(host.game.snapshot().view.players[1]!.coins).toBe(view.players[1]!.coins + expected);
  });
});
