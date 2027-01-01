/** Operations on 32-bit row masks. Bit x of a row is column x of a 32-wide torus. */

export function rotateLeft(v: number, n: number): number {
  return (v << n) | (v >>> (32 - n));
}

export function rotateRight(v: number, n: number): number {
  return (v >>> n) | (v << (32 - n));
}

export function popCount(v: number): number {
  v -= (v >>> 1) & 0x55555555;
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  return Math.imul((v + (v >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24;
}

/** Index of the lowest set bit; v must not be 0. */
export function lowestBit(v: number): number {
  return 31 - Math.clz32(v & -v);
}

/** Position of the k-th set bit (from 0), lowest first. */
export function nthBit(v: number, k: number): number {
  while (k-- > 0) v &= v - 1;
  return lowestBit(v);
}
