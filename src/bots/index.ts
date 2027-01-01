/** The bots by name, so that a command line or a worker thread can ask for one. */
import type { Bot } from './bot.ts';
import { createGreedyBot } from './greedy.ts';
import { createOneStepBot } from './onestep.ts';
import { balancedTags } from './tags/balanced.ts';
import { exploitTags } from './tags/exploit.ts';
import type { TagPolicy } from './tags/policy.ts';
import { cheapTags, denyTags, oldestTags, randomTags } from './tags/simple.ts';
import type { Weights } from './weights.ts';

export type { Bot } from './bot.ts';
export { createEstimate, type Estimate } from './estimate.ts';
export { createGreedyBot } from './greedy.ts';
export { createOneStepBot } from './onestep.ts';
export { weightsFor, type Weights } from './weights.ts';

export const TAG_POLICIES: Readonly<Record<string, TagPolicy>> = {
  balanced: balancedTags(),
  random: randomTags,
  deny: denyTags,
  cheap: cheapTags,
  oldest: oldestTags,
  'exploit-oldest': exploitTags(oldestTags),
  'exploit-deny': exploitTags(denyTags),
  'exploit-cheap': exploitTags(cheapTags),
  'exploit-random': exploitTags(randomTags),
  // Each guess is a whole run of balanced, so a third as many guesses.
  'exploit-balanced': exploitTags(balancedTags(), 16),
};

/** A greedy bot by its tagging policy, or 'onestep'. */
export function createBot(name: string, weights?: Weights): Bot {
  if (name === 'onestep') return createOneStepBot();
  const tags = TAG_POLICIES[name];
  if (!tags) throw new Error(`No bot named '${name}'`);
  return createGreedyBot(tags, weights);
}
