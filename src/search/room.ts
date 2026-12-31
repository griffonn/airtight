/** A copy with room for at least `size` numbers, or the array itself if it is large enough. */
export function roomFor<T extends Int32Array | Float64Array>(array: T, size: number): T {
  if (array.length >= size) return array;
  const bigger = new (array.constructor as new (size: number) => T)(Math.max(size, 2 * array.length));
  bigger.set(array);
  return bigger;
}
