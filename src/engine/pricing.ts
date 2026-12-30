/** Stake: pay the highest rival tag to its owner and your own tag to the bank. */
import type { PricingRule } from './types.ts';

export const stake: PricingRule = {
  id: 'stake',
  settle(tags, offset, players, buyer, slot, out) {
    let top = 0;
    let owner = buyer;
    // Clockwise from the buyer and strictly greater, so a tie goes to the nearest.
    for (let d = 1; d < players; d++) {
      const seat = (buyer + d) % players;
      const tag = tags[offset + seat * 5 + slot]!;
      if (tag > top) {
        top = tag;
        owner = seat;
      }
    }
    for (let seat = 0; seat < players; seat++) out[seat] = 0;
    out[owner] = top;
    out[buyer] = -(top + tags[offset + buyer * 5 + slot]!);
  },
};
