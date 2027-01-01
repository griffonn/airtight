/**
 * Tunes weights by self-play with the cross-entropy method: sample variations around the current mean, let each play
 * against the mean on the same deals, move to the best ones. Playing is left to the caller, which may use workers.
 */
import { createRandom, type Random } from '../engine/index.ts';
import type { Weights } from './weights.ts';

/** Keys left alone: they are not about which move is better in a way self-play can find. */
const FIXED: readonly (keyof Weights)[] = [];

export interface TuneState {
  mean: Weights;
  /** Standard deviation per key, as a factor in log space. */
  spread: Record<string, number>;
  generation: number;
}

export const startTuning = (weights: Weights): TuneState => ({
  mean: { ...weights },
  spread: Object.fromEntries(Object.keys(weights).map((key) => [key, 0.5])),
  generation: 0,
});

const gaussian = (random: Random) =>
  Math.sqrt(-2 * Math.log((random(1 << 30) + 1) / (1 << 30))) * Math.cos((2 * Math.PI * random(1 << 30)) / (1 << 30));

/** fitness(candidates, mean, firstSeed) returns each candidate's margin against the mean on common deals. */
export async function tuneGeneration(
  state: TuneState, population: number, deals: number,
  fitness: (candidates: Weights[], mean: Weights, firstSeed: number) => Promise<number[]>,
): Promise<void> {
  const random = createRandom(state.generation, 500);
  const keys = (Object.keys(state.mean) as (keyof Weights)[]).filter((key) => !FIXED.includes(key));
  const candidates = Array.from({ length: population }, () => {
    const candidate = { ...state.mean };
    for (const key of keys) candidate[key] = state.mean[key] * Math.exp(state.spread[key]! * gaussian(random));
    return candidate;
  });
  const scores = await fitness(candidates, state.mean, 1_000_000 + state.generation * deals);
  const elite = candidates.map((c, i) => ({ c, score: scores[i]! }))
    .sort((a, b) => b.score - a.score).slice(0, Math.ceil(population / 4));
  for (const key of keys) {
    const logs = elite.map((e) => Math.log(e.c[key] / state.mean[key]));
    const move = logs.reduce((a, b) => a + b, 0) / logs.length;
    const spread = Math.sqrt(logs.reduce((a, b) => a + (b - move) ** 2, 0) / logs.length);
    state.mean[key] *= Math.exp(0.7 * move);
    state.spread[key] = Math.max(0.1, 0.5 * state.spread[key]! + 0.5 * spread);
  }
  state.generation++;
}
