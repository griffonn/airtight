/** sfc32, seeded through splitmix32. */

/** A uniform integer in 0..n-1, for 1 <= n <= 2^32. */
export type Random = (n: number) => number;

/** Different streams of one seed are independent. */
export function createRandom(seed: number, stream = 0): Random {
  let mix = (seed ^ Math.imul(stream, 0x632be5ab)) | 0;
  const split = () => {
    mix = (mix + 0x9e3779b9) | 0;
    let z = mix;
    z = Math.imul(z ^ (z >>> 16), 0x21f0aaad);
    z = Math.imul(z ^ (z >>> 15), 0x735a2d97);
    return z ^ (z >>> 15);
  };
  let a = split();
  let b = split();
  let c = split();
  let d = split();
  const next = () => {
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return t >>> 0;
  };
  for (let i = 0; i < 12; i++) next();

  return (n) => {
    let r = next();
    // Reject the incomplete last group of n values, so every result is equally likely.
    if (r >= 0x1_0000_0000 - n) {
      const limit = 0x1_0000_0000 - (0x1_0000_0000 % n);
      while (r >= limit) r = next();
    }
    return r - n * Math.floor(r / n); // r % n, but faster
  };
}
