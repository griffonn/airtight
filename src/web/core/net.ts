/** How devices find each other and talk, without saying what carries it. `trystero.ts` is the real one; tests have another. */

/**
 * blocked: the networks allow no direct connection. relays: the services that introduce players cannot be reached.
 * link: the invite link is damaged.
 */
export type Trouble = 'blocked' | 'relays' | 'link';

export interface NetEvents {
  joined(peer: string): void;
  left(peer: string): void;
  /** Plain data, whole and in order. */
  message(peer: string, message: unknown): void;
  trouble(trouble: Trouble): void;
}

export interface Net {
  /** Does nothing if the peer is gone. */
  send(peer: string, message: unknown): void;
  /** Resolves when the others have been told. */
  leave(): Promise<void>;
}

/** Everyone who connects with the same code meets. Call it once per page load: see `trystero.ts`. */
export type Connect = (code: string, events: NetEvents) => Net;

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
const PLACE = 8;
const SECRET = 16;

const randomText = (length: number) => Array.from(crypto.getRandomValues(new Uint32Array(length)), (n) => LETTERS[n % LETTERS.length]).join('');

/** Of an invite: the first letters name the meeting place, the rest keep others out of it. */
export const newCode = () => randomText(PLACE + SECRET);
export const splitCode = (code: string) => ({ place: code.slice(0, PLACE), secret: code.slice(PLACE) });
/** Tells one guest from another, so that they get their seat back. */
export const newToken = () => randomText(SECRET);

/** The code in an address like …/#join=CODE; null if there is none. */
export function codeFrom(hash: string): string | null {
  const code = /^#join=(\w+)$/.exec(hash)?.[1];
  return code?.length === PLACE + SECRET ? code : null;
}
export const linkTo = (page: string, code: string) => `${page.replace(/#.*$/, '')}#join=${code}`;
