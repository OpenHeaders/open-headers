/** Two names in the reader's alphabet; what has no name stands after every one that has. */
export function compareNames(a: string | null, b: string | null, locale: string): number {
  if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1;
  return a.localeCompare(b, locale, { sensitivity: 'base', numeric: true });
}
