export const rotr = (v: number, n: number): number => (v >>> n) | (v << (32 - n));
export const rotl = (v: number, n: number): number => (v << n) | (v >>> (32 - n));

export function popcount(v: number): number {
  v -= (v >>> 1) & 0x55555555;
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  return Math.imul((v + (v >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24;
}

/** Index of the lowest set bit; v must not be 0. */
export const lowestBit = (v: number): number => 31 - Math.clz32(v & -v);
