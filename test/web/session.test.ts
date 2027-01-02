import { describe, expect, it } from 'vitest';
import { END_TURN, SCAVENGE } from '../../src/engine/index.ts';
import { createBotChooser } from '../../src/web/core/bots.ts';
import type { SavedGame } from '../../src/web/core/game.ts';
import { codeFrom, linkTo, newCode, type Connect, type NetEvents } from '../../src/web/core/net.ts';
import { guestSession, hostSession, type Session } from '../../src/web/core/session.ts';

const choose = createBotChooser();
const bot = async (r: Parameters<typeof choose>[0]) => choose(r);
const settle = () => new Promise<void>((done) => { setTimeout(done, 5); });
const code = newCode();

/** A network on which everyone with the same code meets. Every connection gets a new peer id. */
function network() {
  const peers = new Map<string, { code: string; events: NetEvents }>();
  let next = 0;
  const later = (f: () => void) => queueMicrotask(f);
  const drop = (id: string) => {
    const gone = peers.get(id);
    if (!gone) return;
    peers.delete(id);
    for (const p of peers.values()) if (p.code === gone.code) later(() => p.events.left(id));
  };
  const connect: Connect = (at, events) => {
    const id = `p${next++}`;
    for (const [other, p] of peers) {
      if (p.code !== at) continue;
      later(() => p.events.joined(id));
      later(() => events.joined(other));
    }
    peers.set(id, { code: at, events });
    return {
      send(to, message) {
        const copy = JSON.stringify(message);
        later(() => { if (peers.has(id)) peers.get(to)?.events.message(id, JSON.parse(copy)); });
      },
      leave: async () => drop(id),
    };
  };
  return {
    connect, peers,
    /** The connection breaks: both sides see the other leave. */
    cut(id: string) {
      const { events, code: at } = peers.get(id)!;
      for (const [other, p] of peers) if (other !== id && p.code === at) later(() => events.left(other));
      drop(id);
    },
  };
}

function party(net = network()) {
  let saved: SavedGame | undefined;
  const open = (from?: SavedGame) => hostSession({
    connect: net.connect, version: 'v', code, name: 'Ann', bot, botDelay: 0, save: (s) => { saved = JSON.parse(JSON.stringify(s)) as SavedGame; }, saved: from,
  });
  const guest = (name: string, { token = name, version = 'v' } = {}) => guestSession({ connect: net.connect, version, code, name, token });
  return { net, open, guest, saved: () => saved! };
}
const names = (s: Session) => s.state().seats.map((x) => x.name);
const game = (s: Session) => s.state().game!;

/** The player whose turn it is scavenges and ends the turn; everyone tags. */
async function playRound(sessions: readonly Session[]) {
  for (const s of sessions) if (game(s).snapshot().waiting === 'tags') game(s).submitTags([1, 2, 3, 4, 5]);
  await settle();
  const { round } = game(sessions[0]!).snapshot().view;
  for (let i = 0; i < 100; i++) {
    for (const s of sessions) {
      if (game(s).snapshot().waiting !== 'turn') continue;
      game(s).act(SCAVENGE);
      await settle();
      game(s).act(END_TURN);
    }
    await settle();
    const now = game(sessions[0]!).snapshot();
    if (now.waiting === 'over' || now.view.round > round) return;
  }
  throw new Error('The round did not end');
}

describe('an online session', () => {
  it('gathers people and bots, plays, and plays again', async () => {
    const { open, guest } = party();
    const host = open();
    const ben = guest('Ben');
    await settle();
    host.addBot('easy');
    const cat = guest('Ben', { token: 'other' });
    await settle();
    for (const s of [host, ben, cat]) expect(names(s)).toEqual(['Ann', 'Ben', 'Ada (bot)', 'Ben 2']);
    expect([host, ben, cat].map((s) => s.state().seat)).toEqual([0, 1, 3]);
    expect(ben.state()).toMatchObject({ phase: 'lobby', connected: true });
    host.start();
    await settle();
    for (const s of [host, ben, cat]) expect(s.state().phase).toBe('playing');
    const first = game(ben);
    host.start(); // Not while a game is going on.
    await settle();
    expect(game(ben)).toBe(first);
    while (game(host).snapshot().waiting !== 'over') await playRound([host, ben, cat]);
    await settle();
    expect(first.snapshot().waiting).toBe('over');
    host.start();
    await settle();
    expect(game(ben)).not.toBe(first);
    expect(game(ben).snapshot()).toMatchObject({ waiting: 'tags', viewer: 1, view: { round: 0 } });
    await playRound([host, ben, cat]);
    expect(game(cat).snapshot().view.round).toBe(1);
  }, 30_000);

  it('removes people and bots in the lobby, and those who leave', async () => {
    const { open, guest } = party();
    const host = open();
    const ben = guest('Ben');
    await settle();
    host.addBot('normal');
    const cat = guest('Cat');
    await settle();
    host.remove(1);
    await settle();
    expect(ben.state()).toMatchObject({ phase: 'refused', refusal: 'removed' });
    expect(cat.state().seat).toBe(2);
    host.remove(1);
    await settle();
    expect(names(cat)).toEqual(['Ann', 'Cat']);
    cat.leave();
    await settle();
    expect(names(host)).toEqual(['Ann']);
  });

  it('turns away a fifth player, strangers to a running game and other versions', async () => {
    const { open, guest } = party();
    const host = open();
    const old = guest('Old', { version: 'w' });
    const guests = [guest('B'), guest('C'), guest('D')];
    await settle();
    expect(old.state().refusal).toBe('version');
    const fifth = guest('E');
    await settle();
    expect(fifth.state().refusal).toBe('full');
    guests[2]!.leave();
    await settle();
    host.start();
    await settle();
    const late = guest('Late');
    await settle();
    expect(late.state()).toMatchObject({ phase: 'refused', refusal: 'started' });
    expect(names(host)).toEqual(['Ann', 'B', 'C']);
  });

  it('gives guests their seat back: after a break, a retry, a reload, and from another browser', async () => {
    const { net, open, guest } = party();
    const host = open();
    let ben = guest('Ben');
    await settle();
    host.start();
    await settle();
    await playRound([host, ben]);
    const same = async () => {
      await settle();
      expect(host.state().seats[1]!.here).toBe(true);
      expect(ben.state()).toMatchObject({ phase: 'playing', connected: true, seat: 1 });
      await playRound([host, ben]);
      expect(game(ben).snapshot().view.players).toEqual(game(host).snapshot().view.players);
    };
    net.cut('p1');
    await settle();
    expect(host.state().seats[1]!.here).toBe(false);
    expect(ben.state()).toMatchObject({ phase: 'playing', connected: false });
    void ben.leave();
    ben = guest('Ben');
    await same();
    ben.leave();
    ben = guest('Ben');
    await same();
    ben.leave();
    await settle();
    ben = guest(' ben ', { token: 'phone' });
    await same();
    // The same browser in a second tab takes over from the first.
    const second = guest('Ben', { token: 'phone' });
    await settle();
    expect(ben.state()).toMatchObject({ phase: 'refused', refusal: 'elsewhere' });
    ben = second;
    await same();
  });

  it('goes on after the host comes back from a reload', async () => {
    const { open, guest, saved } = party();
    const host = open();
    const ben = guest('Ben');
    await settle();
    host.addBot('easy');
    host.start();
    await settle();
    expect(saved()).toMatchObject({ actions: [], online: { code, tokens: [null, 'Ben', null] } });
    await playRound([host, ben]);
    const before = game(ben).snapshot().view;
    const kept = game(ben);
    host.leave();
    await settle();
    expect(ben.state().connected).toBe(false);
    const again = open(saved());
    await settle();
    expect(ben.state()).toMatchObject({ phase: 'playing', connected: true });
    expect(game(ben)).toBe(kept);
    expect(game(ben).snapshot().view).toEqual(before);
    await playRound([again, ben]);
    expect(game(ben).snapshot().view.round).toBe(before.round + 1);
  });

  it('survives nonsense from the network', async () => {
    const { net, open, guest } = party();
    const host = open();
    const ben = guest('Ben');
    const seen: string[] = [];
    const stranger = net.connect(code, { joined: (p) => seen.push(p), left: () => {}, message: () => {}, trouble: () => {} });
    await settle();
    host.start();
    await settle();
    const before = game(ben).snapshot();
    const junk = [
      null, 3, [], {}, { kind: 'hello' }, { kind: 'hello', version: 'v', token: 1, name: {} }, { kind: 'move' }, { kind: 'move', move: { kind: 'undo', at: 0 } },
      { kind: 'seats' }, { kind: 'seats', seat: 0, seats: [{ name: 'x', kind: '<img>' }] }, { kind: 'game', update: {} }, { kind: 'game', update: null },
    ];
    for (const peer of seen) for (const message of junk) stranger.send(peer, message);
    await settle();
    expect(game(ben).snapshot()).toBe(before);
    await playRound([host, ben]);
  });

  it('does not call a listener that another one has just removed', () => {
    const host = party().open();
    let calls = 0;
    let off = () => {};
    host.subscribe(() => off());
    off = host.subscribe(() => { calls++; });
    host.addBot('easy');
    expect(calls).toBe(0);
  });

  it('puts the code in the link and finds it there', () => {
    const link = linkTo('https://example.com/x/#old', code);
    expect(link).toBe(`https://example.com/x/#join=${code}`);
    expect(codeFrom(new URL(link).hash)).toBe(code);
    for (const hash of ['', '#', '#join=', '#join=abc', `#join=${code}x`, `#join=${code.slice(1)}<`]) expect(codeFrom(hash)).toBeNull();
  });
});
