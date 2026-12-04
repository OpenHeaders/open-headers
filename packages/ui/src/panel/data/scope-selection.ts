/**
 * Which places of the page a Storage section lists — the hosts of the
 * Cookies section, the stores of the others. Either every place — a
 * choice that keeps following the roster as the page gains new ones —
 * or an explicit set. Pure.
 */

/** How a place relates to the page: the page's own, one of its frames',
 *  another of the page's site, or another site's. */
export type ScopeRelation = 'page' | 'frame' | 'site' | 'other';

/** One place of a roster. `key` is what a selection holds; `label` is
 *  what a person reads. */
export interface ScopeEntry {
  key: string;
  label: string;
  relation: ScopeRelation;
}

export type ScopeSelection = { kind: 'all' } | { kind: 'only'; keys: ReadonlySet<string> };

export const ALL_SCOPES: ScopeSelection = { kind: 'all' };

export function isScopeSelected(selection: ScopeSelection, key: string): boolean {
  return selection.kind === 'all' || selection.keys.has(key);
}

export function selectedScopes<T extends ScopeEntry>(roster: readonly T[], selection: ScopeSelection): T[] {
  return roster.filter((entry) => isScopeSelected(selection, entry.key));
}

/** An explicit set that names the whole roster is the "all" choice. */
function settle(keys: ReadonlySet<string>, roster: readonly ScopeEntry[]): ScopeSelection {
  return roster.length > 0 && roster.every((entry) => keys.has(entry.key)) ? ALL_SCOPES : { kind: 'only', keys };
}

/** Tick or untick one place. */
export function toggleScope(selection: ScopeSelection, roster: readonly ScopeEntry[], key: string): ScopeSelection {
  const keys = new Set(selection.kind === 'all' ? roster.map((entry) => entry.key) : selection.keys);
  if (keys.has(key)) keys.delete(key);
  else keys.add(key);
  return settle(keys, roster);
}

/** Tick or untick "All" — unticked, the page alone is left. */
export function toggleAllScopes(selection: ScopeSelection, roster: readonly ScopeEntry[]): ScopeSelection {
  if (selection.kind === 'only') return ALL_SCOPES;
  const page = roster.find((entry) => entry.relation === 'page');
  return { kind: 'only', keys: new Set(page === undefined ? [] : [page.key]) };
}

/** Make sure a place is listed — a jump into the section names one. */
export function includeScope(selection: ScopeSelection, key: string): ScopeSelection {
  if (isScopeSelected(selection, key)) return selection;
  return { kind: 'only', keys: new Set([...(selection.kind === 'only' ? selection.keys : []), key]) };
}

/**
 * The places the menu offers: the page, every place that holds
 * something, and every place ticked by name — a host the page only
 * fetched a script from, or a frame with nothing stored, is not a row
 * to read past.
 */
export function offeredScopes<T extends ScopeEntry>(
  roster: readonly T[],
  selection: ScopeSelection,
  counts: ReadonlyMap<string, number>,
): T[] {
  return roster.filter(
    (entry) =>
      entry.relation === 'page' ||
      (counts.get(entry.key) ?? 0) > 0 ||
      (selection.kind === 'only' && selection.keys.has(entry.key)),
  );
}
