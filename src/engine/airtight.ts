/** What a module pays the moment it becomes airtight. Quarters and gardens pay at the end, in scoring. */
import { ACTIONS_LEFT, COINS, FREE_TUBES, REACTOR_USED, type Rules } from './layout.ts';
import { ModuleType } from './types.ts';

type Bonus = (rules: Rules, s: Int32Array, player: number, hatches: number) => void;

const atTheEnd: Bonus = () => {};

export const AIRTIGHT_BONUS: Readonly<Record<ModuleType, Bonus>> = {
  [ModuleType.Quarters]: atTheEnd,
  [ModuleType.Garden]: atTheEnd,
  [ModuleType.Tank]: (_rules, s, player) => {
    s[player + FREE_TUBES]!++;
  },
  [ModuleType.Engine]: (rules, s, player, hatches) => {
    s[player + COINS]! += rules.config.engineCoinsPerHatch * hatches;
  },
  // One extra action per turn, however many reactors.
  [ModuleType.Reactor]: (_rules, s) => {
    if (s[REACTOR_USED]) return;
    s[REACTOR_USED] = 1;
    s[ACTIONS_LEFT]!++;
  },
};
