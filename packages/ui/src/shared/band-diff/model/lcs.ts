/**
 * Longest common subsequence of two sequences, as index pairs in order.
 *
 * One flat table and a forward walk that takes a match as soon as it
 * meets one, so equal runs pair from their start. `same` is asked about
 * a cell once while the table fills and once more on the walk: a costly
 * predicate is memoized by its caller.
 */
export function lcsPairs<T>(
  a: readonly T[],
  b: readonly T[],
  same: (x: T, y: T, i: number, j: number) => boolean,
): Array<[number, number]> {
  const n = a.length;
  const m = b.length;
  const width = m + 1;
  const table = new Uint32Array((n + 1) * width);
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      table[i * width + j] = same(a[i], b[j], i, j)
        ? table[(i + 1) * width + j + 1] + 1
        : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
    }
  }
  const pairs: Array<[number, number]> = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (same(a[i], b[j], i, j)) {
      pairs.push([i, j]);
      i++;
      j++;
    } else if (table[(i + 1) * width + j] >= table[i * width + j + 1]) i++;
    else j++;
  }
  return pairs;
}
