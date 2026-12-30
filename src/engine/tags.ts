export const PERMUTATIONS = 120;

/** TAGS[p * 5 + slot]: the tag on `slot` in the p-th permutation of 1..5, in lexicographic order. */
export const TAGS: Int32Array = (() => {
  const out = new Int32Array(PERMUTATIONS * 5);
  let n = 0;
  const extend = (prefix: number[]): void => {
    if (prefix.length === 5) {
      out.set(prefix, n);
      n += 5;
      return;
    }
    for (let tag = 1; tag <= 5; tag++) if (!prefix.includes(tag)) extend([...prefix, tag]);
  };
  extend([]);
  return out;
})();
