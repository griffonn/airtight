/**
 * The worth of a card: the points owning it adds to a player's score, against the table, before what it cost.
 *
 * Ridge regression over all players of all games of (score - table mean) on (cards owned - table mean), with one free
 * coefficient per type and a card coefficient shrunk toward its type's (prior spread PRIOR points). The errors are
 * clustered by game. The score given in should count the coins paid for rooms back in, so that the figure is the
 * card's own; subtract the price to get what it nets the buyer.
 *
 * Weakness: this is no experiment. Cards are chosen, so a card's figure is its value to players who wanted it where
 * they put it, and it includes what goes with being able to buy one more room. That common part cancels between cards,
 * so compare with the average rather than read the level. Shrinkage pulls rare cards' figures and errors inward.
 */
export interface Holding {
  readonly score: number;
  /** Indices into the deck. */
  readonly cards: readonly number[];
}

export interface Estimate {
  readonly worth: number;
  /** Minus the mean worth of all cards. */
  readonly deviation: number;
  /** Standard error of the deviation. */
  readonly error: number;
}

const PRIOR = 3;

export const flagged = (e: Estimate) => Math.abs(e.deviation) > Math.max(2 * e.error, 1.5);

function invert(matrix: readonly Float64Array[]): Float64Array[] {
  const n = matrix.length;
  const a = matrix.map((row, i) => {
    const out = new Float64Array(2 * n);
    out.set(row);
    out[n + i] = 1;
    return out;
  });
  // The matrix is positive definite, so no pivoting.
  for (let i = 0; i < n; i++) {
    const pivot = a[i]![i]!;
    for (let k = 0; k < 2 * n; k++) a[i]![k]! /= pivot;
    for (let j = 0; j < n; j++) {
      const factor = a[j]![i]!;
      if (j !== i && factor !== 0) for (let k = 0; k < 2 * n; k++) a[j]![k]! -= factor * a[i]![k]!;
    }
  }
  return a.map((row) => row.slice(n));
}

const dot = (a: ArrayLike<number>, b: ArrayLike<number>) => {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i]! * b[i]!;
  return sum;
};
const zeros = (n: number) => Array.from({ length: n }, () => new Float64Array(n));

/** types[card] is its type, 0-4. */
export function estimateWorth(games: readonly (readonly Holding[])[], types: readonly number[]) {
  const cards = types.length;
  const size = 5 + cards;
  const data = games.map((players) => {
    const rows = players.map(({ cards: owned }) => {
      const x = new Float64Array(size);
      for (const card of owned) {
        x[types[card]!]!++;
        x[5 + card]!++;
      }
      return x;
    });
    const average = rows[0]!.map((_, k) => rows.reduce((sum, x) => sum + x[k]!, 0) / rows.length);
    const score = players.reduce((sum, p) => sum + p.score, 0) / players.length;
    return rows.map((x, i) => ({ x: x.map((v, k) => v - average[k]!), y: players[i]!.score - score }));
  });

  const xx = zeros(size);
  const xy = new Float64Array(size);
  for (const { x, y } of data.flat()) {
    const used = [...x.keys()].filter((k) => x[k] !== 0);
    for (const i of used) {
      xy[i]! += x[i]! * y;
      for (const j of used) xx[i]![j]! += x[i]! * x[j]!;
    }
  }
  const solve = (penalty: number) => {
    const inverse = invert(xx.map((row, i) => row.map((v, j) => v + (i === j ? (i < 5 ? 1e-6 : penalty) : 0))));
    return { inverse, beta: inverse.map((row) => dot(row, xy)) };
  };
  const rough = solve(1);
  const rows = data.flat();
  const noise = rows.reduce((sum, { x, y }) => sum + (y - dot(x, rough.beta)) ** 2, 0) / rows.length;
  const { inverse, beta } = solve(Math.max(noise / PRIOR ** 2, 1e-6));

  const meat = zeros(size);
  for (const game of data) {
    const g = new Float64Array(size);
    for (const { x, y } of game) {
      const residual = y - dot(x, beta);
      for (let k = 0; k < size; k++) g[k]! += x[k]! * residual;
    }
    for (let i = 0; i < size; i++) if (g[i] !== 0) for (let j = 0; j < size; j++) meat[i]![j]! += g[i]! * g[j]!;
  }

  // The average card, as weights on the coefficients.
  const average = new Float64Array(size);
  types.forEach((type, card) => {
    average[type]! += 1 / cards;
    average[5 + card]! += 1 / cards;
  });
  const estimate = (weights: Float64Array): Estimate => {
    const contrast = weights.map((w, k) => w - average[k]!);
    const u = inverse.map((row) => dot(row, contrast));
    return {
      worth: dot(weights, beta),
      deviation: dot(contrast, beta),
      error: Math.sqrt(Math.max(0, dot(u, meat.map((row) => dot(row, u))))),
    };
  };
  const unit = (...at: number[]) => {
    const w = new Float64Array(size);
    for (const k of at) w[k] = 1;
    return w;
  };
  return {
    mean: dot(average, beta),
    cards: types.map((type, card) => estimate(unit(type, 5 + card))),
    types: [0, 1, 2, 3, 4].map((type) => estimate(unit(type))),
  };
}
