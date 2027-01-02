/**
 * One game on several devices. The host runs it, bots included; guests send their moves and show what the host sends back.
 * Made for friends: guests get the seed, so a guest who looks for it can know the deck, and the host can know everything.
 */
import type { BotRunner } from './bots.ts';
import { createGame, type SavedGame, type SharedGame } from './game.ts';
import type { Game, Move, SeatKind, Setup, Shared } from './types.ts';

/** A connection to one other device, whatever carries it. Messages are plain data and arrive whole and in order. */
export interface Channel {
  send(message: unknown): void;
  /** The one receiver of what the other side sends. */
  receive(listener: (message: unknown) => void): void;
}

/** From the host, when a guest connects and after every change. */
interface Update extends Shared {
  readonly seat: number;
}

export interface Host {
  readonly game: Game;
  /** Seats a guest, also one who comes back: a new channel replaces the seat's old one. */
  connect(seat: number, channel: Channel): void;
  disconnect(seat: number): void;
}

export interface HostOptions {
  /** The host's own seat. */
  readonly seat: number;
  readonly bot: BotRunner;
  readonly botDelay?: number;
  readonly actions?: SavedGame['actions'];
  readonly save?: (saved: SavedGame) => void;
}

function isMove(message: unknown): message is Move {
  if (typeof message !== 'object' || message === null) return false;
  const { kind, at, action } = message as Record<string, unknown>;
  return Number.isInteger(at) && (kind === 'undo' || ((kind === 'tags' || kind === 'act') && Number.isInteger(action)));
}

const KINDS: readonly SeatKind[] = ['human', 'easy', 'normal', 'hard'];
/** Whether what another device sent can be a game's setup. One seat is enough, for a lobby. */
export function isSetup(x: unknown): x is Setup {
  const { seats, seed } = (x ?? {}) as Record<string, unknown>;
  return Number.isInteger(seed) && Array.isArray(seats) && seats.length >= 1 && seats.length <= 4
    && seats.every((s) => typeof s?.name === 'string' && KINDS.includes(s.kind));
}

export function hostGame(setup: Setup, { seat: own, ...options }: HostOptions): Host {
  const game = createGame(setup, { ...options, online: { seat: own } });
  const guests = new Map<number, Channel>();
  const update = (seat: number) => guests.get(seat)?.send({ ...game.shared(), seat } satisfies Update);
  game.subscribe(() => {
    for (const seat of guests.keys()) update(seat);
  });
  return {
    game,
    connect(seat, channel) {
      if (seat === own || setup.seats[seat]?.kind !== 'human') throw new Error(`Seat ${seat} is not for a guest`);
      guests.set(seat, channel);
      channel.receive((message) => {
        if (guests.get(seat) !== channel) return;
        // Whoever sent a move that does not fit may have missed something.
        if (!isMove(message) || !game.receive(seat, message)) update(seat);
      });
      update(seat);
    },
    disconnect: (seat) => void guests.delete(seat),
  };
}

export interface GuestEvents {
  /** The host's first message has arrived, or the first of another game: then the old one is over. */
  started(game: Game): void;
  /** The host's game does not fit the rules here: the two run different versions. */
  failed(error: unknown): void;
}

export function joinGame(channel: Channel, { started, failed }: GuestEvents): void {
  let game: SharedGame | undefined;
  channel.receive((message) => {
    try {
      const shared = message as Update;
      if (!isSetup(shared?.setup)) throw new Error('Not a game');
      // The seed tells games apart.
      if (game?.snapshot().setup.seed === shared.setup.seed) {
        game.load(shared);
        return;
      }
      const joined = createGame(shared.setup, {
        bot: () => Promise.reject(new Error('Only the host runs bots')),
        online: { seat: shared.seat, send: (move) => channel.send(move) },
      });
      joined.load(shared);
      game?.dispose();
      game = joined;
    } catch (error) {
      failed(error);
      return;
    }
    started(game);
  });
}
