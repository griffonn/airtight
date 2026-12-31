/**
 * The random numbers of OpenSpiel's search: std::mt19937 with Abseil's uniform integers and libc++'s shuffle, so that
 * the same seed gives the same visit counts here and there.
 */
const N = 624;
const M = 397;

export interface Mersenne {
  seed(seed: number): void;
  /** 32 random bits, unsigned. */
  bits(): number;
  /** absl::Uniform(rng, 0u, n). */
  below(n: number): number;
  /** std::shuffle's swap distance with `left` items after the current one: uniform in 0..left. */
  swap(left: number): number;
}

export function createMersenne(): Mersenne {
  const state = new Int32Array(N);
  let at = N;

  const twist = (high: number, low: number) => {
    const y = (high & 0x80000000) | (low & 0x7fffffff);
    return (y >>> 1) ^ (-(y & 1) & 0x9908b0df);
  };

  function refill(): void {
    let i = 0;
    for (; i < N - M; i++) state[i] = state[i + M]! ^ twist(state[i]!, state[i + 1]!);
    for (; i < N - 1; i++) state[i] = state[i + M - N]! ^ twist(state[i]!, state[i + 1]!);
    state[N - 1] = state[M - 1]! ^ twist(state[N - 1]!, state[0]!);
    at = 0;
  }

  function next(): number {
    if (at === N) refill();
    let y = state[at++]!;
    y ^= y >>> 11;
    y ^= (y << 7) & 0x9d2c5680;
    y ^= (y << 15) & 0xefc60000;
    return y ^ (y >>> 18);
  }

  return {
    seed(seed) {
      state[0] = seed;
      for (let i = 1; i < N; i++) state[i] = Math.imul(1812433253, state[i - 1]! ^ (state[i - 1]! >>> 30)) + i;
      at = N;
    },
    bits: () => next() >>> 0,
    below(n) {
      if ((n & (n - 1)) === 0) return next() & (n - 1);
      let bits = next();
      if (Math.imul(bits, n) >>> 0 < n) {
        const threshold = (0x1_0000_0000 - n) % n;
        while (Math.imul(bits, n) >>> 0 < threshold) bits = next();
      }
      return Math.floor(((bits >>> 0) * n) / 0x1_0000_0000);
    },
    swap(left) {
      const mask = 0xffffffff >>> Math.clz32(left);
      let r = next() & mask;
      while (r > left) r = next() & mask;
      return r;
    },
  };
}
