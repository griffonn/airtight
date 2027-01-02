/** Browser to browser over WebRTC. Public Nostr relays introduce the players; the game itself does not pass through them. */
import type { RoomError } from 'trystero';
import { splitCode, type Connect, type Trouble } from './net.ts';

const APP = 'airtight.maybenull.com';
const TROUBLES: Partial<Record<RoomError['code'], Trouble>> = {
  'peer-connect-failed': 'blocked',
  'relay-failed': 'relays',
  'decrypt-failed': 'link',
};

/**
 * Once per page load. Entering again after leaving, also another place, often finds nobody (seen with 0.27.1 on public
 * relays); after a reload it works.
 */
export const connectTrystero: Connect = (code, events) => {
  const { place, secret } = splitCode(code);
  let gone = false;
  const entered = (async () => {
    // Loaded here, so that playing on one device neither downloads it nor contacts anyone.
    const { joinRoom } = await import('trystero');
    if (gone) return null;
    // Seats are kept by our own token, so nothing needs to be stored for this.
    const room = joinRoom({ appId: APP, password: secret, identity: 'none' }, place);
    const action = room.makeAction<string>('game');
    action.onMessage((text, { peerId }) => {
      if (gone) return;
      let message: unknown;
      try {
        message = JSON.parse(text);
      } catch {
        return;
      }
      events.message(peerId, message);
    });
    room.onPeerJoin(({ peerId }) => { if (!gone) events.joined(peerId); }, { replay: true });
    room.onPeerLeave(({ peerId }) => { if (!gone) events.left(peerId); });
    room.onError(({ code: error }) => {
      const trouble = TROUBLES[error];
      if (trouble && !gone) events.trouble(trouble);
    });
    return { room, action };
  })();
  entered.catch(() => { if (!gone) events.trouble('relays'); });
  return {
    send(peer, message) {
      const text = JSON.stringify(message);
      // A peer who has just gone is reported by onPeerLeave.
      void entered.then((e) => e?.action.send(text, { target: peer })).catch(() => {});
    },
    async leave() {
      gone = true;
      await entered.then((e) => e?.room.leave()).catch(() => {});
    },
  };
};
