/** sfc32 seeded by splitmix32. Integer-only, so every runtime deals the same games. */
export interface Rng {
  /** Uniform unsigned 32-bit integer. */
  next(): number;
  /** Uniform in 0..n-1, without modulo bias. 1 <= n <= 2^32. */
  below(n: number): number;
}

export function splitmix32(seed: number): () => number {
  let state = seed | 0;
  return () => {
    state = (state + 0x9e3779b9) | 0;
    let z = state;
    z = Math.imul(z ^ (z >>> 16), 0x21f0aaad);
    z = Math.imul(z ^ (z >>> 15), 0x735a2d97);
    return (z ^ (z >>> 15)) >>> 0;
  };
}

export function createRng(seed: number): Rng {
  const init = splitmix32(seed);
  let a = init() | 0;
  let b = init() | 0;
  let c = init() | 0;
  let d = init() | 0;
  const next = (): number => {
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return t >>> 0;
  };
  for (let i = 0; i < 12; i++) next();
  const below = (n: number): number => {
    for (;;) {
      const v = next();
      const r = v % n;
      // Reject the incomplete block at the top of the 32-bit range.
      if (v - r <= 0x100000000 - n) return r;
    }
  };
  return { next, below };
}
