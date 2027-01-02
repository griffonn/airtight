/** Playing online: who is here, who sits where, starting games, and getting people back who lost the connection. */
import type { BotRunner } from './bots.ts';
import type { SavedGame } from './game.ts';
import type { Connect, Net, Trouble } from './net.ts';
import { hostGame, isSetup, joinGame, type Host } from './online.ts';
import type { Game, SeatKind, Setup } from './types.ts';

export type BotKind = Exclude<SeatKind, 'human'>;
/** started: the game goes on without them. elsewhere: the same browser joined again in another tab. */
export type Refusal = 'version' | 'full' | 'started' | 'elsewhere' | 'removed';

export interface SessionSeat {
  readonly name: string;
  readonly kind: SeatKind;
  /** Connected. Always true for bots and the host. */
  readonly here: boolean;
}

export interface SessionState {
  readonly phase: 'connecting' | 'lobby' | 'playing' | 'refused';
  readonly refusal: Refusal | null;
  readonly seats: readonly SessionSeat[];
  /** This device's seat; -1 until the host has given one. The host's is 0. */
  readonly seat: number;
  /** Guests: whether the host is there. */
  readonly connected: boolean;
  readonly trouble: Trouble | null;
  /** Another object for every game played. */
  readonly game: Game | null;
}

export interface Session {
  readonly code: string;
  state(): SessionState;
  subscribe(listener: () => void): () => void;
  /** Resolves when the others have been told. */
  leave(): Promise<void>;
}

export interface HostSession extends Session {
  addBot(kind: BotKind): void;
  /** In the lobby: removes a bot or a guest. */
  remove(seat: number): void;
  /** Starts a game, also the next one with the same people. */
  start(): void;
}

/** What a host needs to open the same session again. */
export interface SavedSession {
  readonly code: string;
  /** Per seat, the guest's token. */
  readonly tokens: readonly (string | null)[];
}

const MAX_SEATS = 4;
const MAX_NAME = 16;
const BOT_NAMES = ['Ada', 'Boris', 'Cosmo', 'Dot'];

/** Messages between guest and host. `game` and `move` carry what online.ts exchanges. */
type FromGuest =
  | { readonly kind: 'hello'; readonly version: string; readonly token: string; readonly name: string }
  | { readonly kind: 'move'; readonly move: unknown };
type FromHost =
  | { readonly kind: 'seats'; readonly seats: readonly SessionSeat[]; readonly seat: number }
  | { readonly kind: 'refused'; readonly refusal: Refusal }
  | { readonly kind: 'game'; readonly update: unknown };

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null;

function createStore(first: SessionState) {
  let state = first;
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    set(change: Partial<SessionState>): void {
      state = { ...state, ...change };
      // Not over a copy: a listener that another one removes, such as the lobby's when a game starts, must not run.
      for (const listener of listeners) listener();
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    clear: () => listeners.clear(),
  };
}

/** A name nobody at the table has yet. "You" would read wrong on the other devices. */
function freeName(wanted: string, others: readonly string[], seat: number): string {
  const trimmed = wanted.trim().slice(0, MAX_NAME);
  const base = !trimmed || trimmed.toLowerCase() === 'you' ? `Player ${seat + 1}` : trimmed;
  let name = base;
  for (let n = 2; others.includes(name); n++) name = `${base} ${n}`;
  return name;
}

export interface HostSessionOptions {
  readonly connect: Connect;
  readonly version: string;
  readonly code: string;
  readonly name: string;
  readonly bot: BotRunner;
  readonly botDelay?: number;
  readonly save?: (saved: SavedGame) => void;
  /** A saved online game to go on with. */
  readonly saved?: SavedGame;
}

export function hostSession({ connect, version, code, name, bot, botDelay, save, saved }: HostSessionOptions): HostSession {
  interface Seat { name: string; kind: SeatKind; token: string | null; peer: string | null }
  let seats: Seat[] = saved
    ? saved.setup.seats.map((s, i) => ({ ...s, token: saved.online?.tokens[i] ?? null, peer: null }))
    : [{ name: freeName(name, [], 0), kind: 'human', token: null, peer: null }];
  let host: Host | null = null;
  /** Per peer, who listens to its moves. */
  const listeners = new Map<string, (move: unknown) => void>();
  const shown = (): SessionSeat[] => seats.map((s, i) => ({ name: s.name, kind: s.kind, here: i === 0 || s.kind !== 'human' || s.peer !== null }));
  const store = createStore({ phase: 'lobby', refusal: null, seats: shown(), seat: 0, connected: true, trouble: null, game: null });
  let net: Net;
  const tell = (peer: string, message: FromHost) => net.send(peer, message);

  /** Tells everyone who is at the table. */
  function announce(change: Partial<SessionState> = {}): void {
    store.set({ seats: shown(), ...change });
    seats.forEach((s, seat) => { if (s.peer) tell(s.peer, { kind: 'seats', seats: shown(), seat }); });
  }

  function seatInGame(seat: number): void {
    const { peer } = seats[seat]!;
    if (!host || !peer) return;
    host.connect(seat, {
      send: (update) => tell(peer, { kind: 'game', update }),
      receive: (listener) => void listeners.set(peer, listener),
    });
  }

  function welcome(peer: string, hello: Extract<FromGuest, { kind: 'hello' }>): void {
    const refuse = (refusal: Refusal) => tell(peer, { kind: 'refused', refusal });
    if (hello.version !== version) return refuse('version');
    let seat = seats.findIndex((s) => s.token === hello.token);
    // Someone who comes back with another browser has no token to show, but the same name.
    if (seat < 0 && host) {
      const wanted = hello.name.trim().toLowerCase();
      seat = seats.findIndex((s, i) => i > 0 && s.kind === 'human' && !s.peer && s.name.toLowerCase() === wanted);
    }
    if (seat < 0) {
      if (host) return refuse('started');
      if (seats.length >= MAX_SEATS) return refuse('full');
      seat = seats.length;
      seats.push({ name: freeName(hello.name, seats.map((s) => s.name), seat), kind: 'human', token: null, peer: null });
    }
    const before = seats[seat]!.peer;
    if (before && before !== peer) {
      listeners.delete(before);
      tell(before, { kind: 'refused', refusal: 'elsewhere' });
    }
    Object.assign(seats[seat]!, { token: hello.token, peer });
    announce({ trouble: null });
    seatInGame(seat);
  }

  function gone(peer: string): void {
    listeners.delete(peer);
    const seat = seats.findIndex((s) => s.peer === peer);
    if (seat < 0) return;
    seats[seat]!.peer = null;
    if (host) host.disconnect(seat);
    else seats.splice(seat, 1);
    announce();
  }

  function play(setup: Setup, actions?: SavedGame['actions']): void {
    host?.game.dispose();
    const keep = (game: SavedGame) => save?.({ ...game, online: { code, tokens: seats.map((s) => s.token) } });
    host = hostGame(setup, { seat: 0, bot, botDelay, actions, save: keep });
    // Guests are waiting from the start, so the host must be able to come back before the first move.
    keep({ setup, actions: actions ?? [] });
    announce({ phase: 'playing', game: host.game });
    seats.forEach((_, seat) => seatInGame(seat));
  }

  if (saved) {
    // Throws if the save does not fit the rules, before anyone is contacted.
    net = { send: () => {}, leave: async () => {} };
    play(saved.setup, saved.actions);
  }
  net = connect(code, {
    // The guest speaks first.
    joined: () => {},
    left: gone,
    message(peer, message) {
      if (!isObject(message)) return;
      if (message.kind === 'move') listeners.get(peer)?.(message.move);
      else if (message.kind === 'hello' && typeof message.token === 'string' && typeof message.name === 'string') {
        welcome(peer, message as Extract<FromGuest, { kind: 'hello' }>);
      }
    },
    trouble: (trouble) => store.set({ trouble }),
  });

  return {
    code,
    state: store.get,
    subscribe: store.subscribe,
    leave() {
      host?.game.dispose();
      store.clear();
      return net.leave();
    },
    addBot(kind) {
      if (host || seats.length >= MAX_SEATS) return;
      const names = seats.map((s) => s.name);
      const free = BOT_NAMES.find((n) => !names.includes(`${n} (bot)`))!;
      seats.push({ name: `${free} (bot)`, kind, token: null, peer: null });
      announce();
    },
    remove(seat) {
      if (host || seat < 1 || !seats[seat]) return;
      const [{ peer }] = seats.splice(seat, 1) as [Seat];
      if (peer) tell(peer, { kind: 'refused', refusal: 'removed' });
      announce();
    },
    start() {
      if (seats.length < 2 || (host && host.game.snapshot().waiting !== 'over')) return;
      play({ seats: seats.map((s) => ({ name: s.name, kind: s.kind })), seed: crypto.getRandomValues(new Uint32Array(1))[0]! % 1_000_000_000 });
    },
  };
}

export interface GuestSessionOptions {
  readonly connect: Connect;
  readonly version: string;
  readonly code: string;
  readonly name: string;
  readonly token: string;
}

export function guestSession({ connect, version, code, name, token }: GuestSessionOptions): Session {
  const store = createStore({ phase: 'connecting', refusal: null, seats: [], seat: -1, connected: false, trouble: null, game: null });
  let hostPeer: string | null = null;
  let receiveUpdate: (update: unknown) => void = () => {};
  let net: Net;
  const tell = (peer: string, message: FromGuest) => net.send(peer, message);

  joinGame({
    send: (move) => { if (hostPeer) tell(hostPeer, { kind: 'move', move }); },
    receive: (listener) => { receiveUpdate = listener; },
  }, {
    started: (game) => store.set({ phase: 'playing', game }),
    failed: () => refused('version'),
  });

  function refused(refusal: Refusal): void {
    void net.leave();
    hostPeer = null;
    store.get().game?.dispose();
    store.set({ phase: 'refused', refusal, connected: false, game: null });
  }

  net = connect(code, {
    // Other guests are here too; only the host answers.
    joined: (peer) => tell(peer, { kind: 'hello', version, token, name }),
    left(peer) {
      if (peer !== hostPeer) return;
      hostPeer = null;
      store.set({ connected: false });
    },
    message(peer, message) {
      if (!isObject(message)) return;
      if (message.kind === 'refused') refused(message.refusal as Refusal);
      else if (message.kind === 'seats' && Number.isInteger(message.seat) && isSetup({ seats: message.seats, seed: 0 })) {
        hostPeer = peer;
        const { phase } = store.get();
        store.set({
          seats: message.seats as readonly SessionSeat[], seat: message.seat as number, connected: true, trouble: null,
          phase: phase === 'connecting' ? 'lobby' : phase,
        });
      } else if (message.kind === 'game' && peer === hostPeer) receiveUpdate(message.update);
    },
    // Trouble with another guest does not matter.
    trouble: (trouble) => { if (!hostPeer) store.set({ trouble }); },
  });

  return {
    code,
    state: store.get,
    subscribe: store.subscribe,
    leave() {
      store.get().game?.dispose();
      store.clear();
      return net.leave();
    },
  };
}
