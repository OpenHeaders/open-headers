/**
 * Which of the page's cookie hosts the Cookies section lists. Either
 * every host — a choice that keeps following the roster as the page
 * reaches new ones — or an explicit set. Pure.
 */

import type { CookieHost } from './cookie-hosts';

export type CookieHostSelection = { kind: 'all' } | { kind: 'only'; hosts: ReadonlySet<string> };

export const ALL_COOKIE_HOSTS: CookieHostSelection = { kind: 'all' };

export function isCookieHostSelected(selection: CookieHostSelection, host: string): boolean {
  return selection.kind === 'all' || selection.hosts.has(host);
}

export function selectedCookieHosts(roster: readonly CookieHost[], selection: CookieHostSelection): CookieHost[] {
  return roster.filter((entry) => isCookieHostSelected(selection, entry.host));
}

/** An explicit set that names the whole roster is the "all" choice. */
function settle(hosts: ReadonlySet<string>, roster: readonly CookieHost[]): CookieHostSelection {
  return roster.length > 0 && roster.every((entry) => hosts.has(entry.host))
    ? ALL_COOKIE_HOSTS
    : { kind: 'only', hosts };
}

/** Tick or untick one host. */
export function toggleCookieHost(
  selection: CookieHostSelection,
  roster: readonly CookieHost[],
  host: string,
): CookieHostSelection {
  const hosts = new Set(selection.kind === 'all' ? roster.map((entry) => entry.host) : selection.hosts);
  if (hosts.has(host)) hosts.delete(host);
  else hosts.add(host);
  return settle(hosts, roster);
}

/** Tick or untick "All hosts" — unticked, the page alone is left. */
export function toggleAllCookieHosts(
  selection: CookieHostSelection,
  roster: readonly CookieHost[],
): CookieHostSelection {
  if (selection.kind === 'only') return ALL_COOKIE_HOSTS;
  const page = roster.find((entry) => entry.relation === 'page');
  return { kind: 'only', hosts: new Set(page === undefined ? [] : [page.host]) };
}

/** Make sure a host is listed — a jump into the section names one. */
export function includeCookieHost(selection: CookieHostSelection, host: string): CookieHostSelection {
  if (isCookieHostSelected(selection, host)) return selection;
  return { kind: 'only', hosts: new Set([...(selection.kind === 'only' ? selection.hosts : []), host]) };
}

/**
 * The hosts the menu offers: the page, every host that holds a cookie,
 * and every host ticked by name — a host the page only fetched a
 * script from is not a row to read past.
 */
export function offeredCookieHosts(
  roster: readonly CookieHost[],
  selection: CookieHostSelection,
  counts: ReadonlyMap<string, number>,
): CookieHost[] {
  return roster.filter(
    (entry) =>
      entry.relation === 'page' ||
      (counts.get(entry.host) ?? 0) > 0 ||
      (selection.kind === 'only' && selection.hosts.has(entry.host)),
  );
}
