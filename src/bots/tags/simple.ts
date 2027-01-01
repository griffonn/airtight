/** The habits a person might have. */
import { SHELF, AGE, SLOTS } from '../../engine/layout.ts';
import { actionOfTags, tagsByKey, type TagPolicy } from './policy.ts';
import { roomWorth } from './worth.ts';

/** A room that fits nowhere or an empty slot sorts below every real one. */
const real = (worth: number) => (worth === -Infinity ? -1000 : worth);

export const randomTags: TagPolicy = {
  name: 'random',
  choose: ({ engine }, seen, _estimate, random) => engine.sampleAction(seen, random),
};

/** 5 on what a rival wants most, then downwards. */
export const denyTags: TagPolicy = {
  name: 'deny',
  choose(context, seen, estimate, random) {
    const me = context.engine.seat(seen);
    const worth = roomWorth(context, seen, estimate);
    const wanted = [0, 1, 2, 3, 4].map((slot) => {
      let most = -1000;
      for (let seat = 0; seat < context.rules.players; seat++) {
        if (seat !== me) most = Math.max(most, real(worth[seat * SLOTS + slot]!));
      }
      return most;
    });
    return actionOfTags(tagsByKey(wanted, random));
  },
};

/** Low tags on what I want, so that I can have it cheaply. Empty slots take the high tags. */
export const cheapTags: TagPolicy = {
  name: 'cheap',
  choose(context, seen, estimate, random) {
    const me = context.engine.seat(seen);
    const worth = roomWorth(context, seen, estimate);
    const key = [0, 1, 2, 3, 4].map((slot) => (seen[SHELF + slot]! < 0 ? 1000 : -real(worth[me * SLOTS + slot]!)));
    return actionOfTags(tagsByKey(key, random));
  },
};

/** 5 on the oldest room. */
export const oldestTags: TagPolicy = {
  name: 'oldest',
  choose(_context, seen, _estimate, random) {
    const age = [0, 1, 2, 3, 4].map((slot) => (seen[SHELF + slot]! < 0 ? -1 : seen[AGE + slot]!));
    return actionOfTags(tagsByKey(age, random));
  },
};
