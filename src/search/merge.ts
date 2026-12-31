import type { Policy } from './tree.ts';

/**
 * One answer from several searches of the same decision with different seeds, for example one per worker: their visits
 * added up. For searches that share out the root by 'ucb'; each of `n` needs about 1/n of the simulations.
 */
export function mergePolicies(policies: readonly Policy[]): Policy {
  const visits = new Map<number, number>();
  let all = 0;
  for (const policy of policies) {
    for (const p of policy) {
      visits.set(p.action, (visits.get(p.action) ?? 0) + p.visits);
      all += p.visits;
    }
  }
  return [...visits]
    .map(([action, n]) => ({ action, visits: n, share: all > 0 ? n / all : 1 / visits.size }))
    .sort((a, b) => b.visits - a.visits || a.action - b.action);
}
