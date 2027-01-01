/** What a module pays for being airtight: at once, or round after round. Quarters pay at the end, in scoring. */
import { ACTIONS_LEFT, COINS, FREE_TUBES, GROWING, TOMATOES, type Rules } from './layout.ts';
import { ModuleType } from './types.ts';

type Bonus = (rules: Rules, s: Int32Array, player: number, shape: number) => void;

export const AIRTIGHT_BONUS: Readonly<Record<ModuleType, Bonus>> = {
  [ModuleType.Quarters]: () => {},
  // One tomato now, and room for one more per hatch.
  [ModuleType.Garden]: (rules, s, player, shape) => {
    s[player + TOMATOES]!++;
    s[player + GROWING]! += 1 << (8 * (rules.orientations.hatchCount[shape * 8]! - 1));
  },
  [ModuleType.Tank]: (_rules, s, player) => {
    s[player + FREE_TUBES]!++;
  },
  [ModuleType.Engine]: (rules, s, player, shape) => {
    s[player + COINS]! += rules.config.engineCoinsPerExhaustCell * rules.orientations.exhaustCount[shape * 8]!;
  },
  [ModuleType.Reactor]: (_rules, s) => {
    s[ACTIONS_LEFT]!++;
  },
};

/** The end of a round: one more tomato on every garden with room for it. */
export function growTomatoes(s: Int32Array, player: number): void {
  const growing = s[player + GROWING]!;
  for (let rest = growing; rest !== 0; rest >>>= 8) s[player + TOMATOES]! += rest & 255;
  s[player + GROWING] = growing >>> 8;
}
