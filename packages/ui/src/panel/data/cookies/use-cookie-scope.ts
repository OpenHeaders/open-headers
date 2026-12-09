/**
 * The Cookies section's scope — which hosts' cookies it lists, and the
 * list itself. Owns everything the section needs that the other
 * Storage sections do not: the page's cookie hosts (its frames' plus
 * the hosts its requests reached), the choice among them, their jars
 * read and re-read as one set, and the one list they add up to.
 *
 * The choice belongs to the page it was made on: a navigation to
 * another host starts over at "all hosts". One made before the page is
 * known (a jump that opens the window) is the first page's.
 */

import { useCallback, useEffect, useMemo } from 'react';
import type { StorageScope } from '../../host-storage-inspector';
import {
  ALL_SCOPES,
  includeScope,
  type ScopeSelection,
  selectedScopes,
  toggleAllScopes,
  toggleScope,
} from '../scope-selection';
import { usePageBoundState } from '../storage/use-page-bound-state';
import { type CookieHost, cookieHostRoster } from './cookie-hosts';
import { loadSiteJars } from './cookie-jar-cache';
import { type HostSiteJar, type ScopedJarCookie, unionSiteJars } from './site-jar-union';
import { useSiteCookieJars } from './use-cookie-jar';

const JAR_POLL_MS = 2000;
const NO_URLS: readonly string[] = [];
const NO_ORIGINS: readonly string[] = [];

export interface CookieScope {
  roster: readonly CookieHost[];
  selection: ScopeSelection;
  /** How many cookies each host's own jar holds; a host is absent until
   *  its jar has been read. */
  counts: ReadonlyMap<string, number>;
  /** The selected hosts' cookies as one list; `null` until a jar is in. */
  cookies: readonly ScopedJarCookie[] | null;
  /** The selected hosts' jar URLs — what the section's clear clears. */
  selectedUrls: readonly string[];
  /** The one listed host's name, `null` when several (or none) are. */
  soleHost: string | null;
  /** Where a new cookie starts: the one selected host, else the page. */
  writeUrl: string;
  toggleHost: (host: string) => void;
  toggleAll: () => void;
  /** List an origin's cookies too — a jump into the section names the
   *  request it came from, which the request list may no longer hold. */
  includeOrigin: (origin: string) => void;
  /** List the page's own cookies too — a jump that names no host lands
   *  on one of them. */
  includePage: () => void;
  /** Whether an origin's host has had its jar read — a jump waits for
   *  the cookies of the host it named. */
  hasRead: (origin: string) => boolean;
  /** Read every listed host's jar again; settles when the read is in. */
  refresh: () => Promise<void>;
}

interface Choice {
  selection: ScopeSelection;
  /** Origins a jump named — hosts of the roster whatever the request list holds. */
  named: readonly string[];
}

const FRESH: Choice = { selection: ALL_SCOPES, named: NO_ORIGINS };

function hostOf(origin: string): string {
  try {
    return new URL(origin).hostname;
  } catch {
    return '';
  }
}

/**
 * @param frames the page's frame scopes (the other sections' scope list)
 * @param requestOrigins the origins the page's requests reached
 * @param active whether the section's data is wanted — idle, no jar is read
 */
export function useCookieScope(
  frames: readonly StorageScope[],
  requestOrigins: readonly string[],
  active: boolean,
): CookieScope {
  const pageHost = useMemo(() => cookieHostRoster(frames, NO_ORIGINS)[0]?.key ?? '', [frames]);
  const [{ selection, named }, change] = usePageBoundState(pageHost, FRESH);

  const roster = useMemo(
    () => cookieHostRoster(frames, named.length === 0 ? requestOrigins : [...requestOrigins, ...named]),
    [frames, requestOrigins, named],
  );
  const update = useCallback(
    (next: (current: Choice, roster: readonly CookieHost[]) => Choice) => {
      change((current) => next(current, roster));
    },
    [change, roster],
  );

  // Every host's jar is read while the section is wanted, selected or
  // not: the menu shows what each host holds.
  const urls = useMemo(() => (active ? roster.map((entry) => entry.url) : NO_URLS), [active, roster]);
  const jars = useSiteCookieJars(urls);
  useEffect(() => {
    if (urls.length === 0) return;
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      void loadSiteJars(urls);
    }, JAR_POLL_MS);
    return () => clearInterval(timer);
  }, [urls]);
  const refresh = useCallback(() => loadSiteJars(urls), [urls]);

  const counts = useMemo(() => {
    const next = new Map<string, number>();
    if (urls.length === 0) return next;
    roster.forEach((entry, i) => {
      const jar = jars[i];
      if (jar != null) next.set(entry.key, jar.length);
    });
    return next;
  }, [roster, urls, jars]);

  const selected = useMemo(() => selectedScopes(roster, selection), [roster, selection]);
  const selectedUrls = useMemo(() => selected.map((entry) => entry.url), [selected]);
  const cookies = useMemo(() => {
    if (urls.length === 0) return null;
    const read: HostSiteJar[] = [];
    roster.forEach((entry, i) => {
      const jar = jars[i];
      if (jar != null && selected.includes(entry)) read.push({ url: entry.url, cookies: jar });
    });
    return read.length === 0 && selected.length > 0 ? null : unionSiteJars(read);
  }, [roster, urls, jars, selected]);

  const sole = selected.length === 1 ? selected[0] : null;
  const writeUrl = (sole ?? roster[0])?.url ?? '';

  const toggleHost = useCallback(
    (host: string) =>
      update((current, hosts) => ({ ...current, selection: toggleScope(current.selection, hosts, host) })),
    [update],
  );
  const toggleAll = useCallback(
    () => update((current, hosts) => ({ ...current, selection: toggleAllScopes(current.selection, hosts) })),
    [update],
  );
  const includeOrigin = useCallback(
    (origin: string) => {
      const host = hostOf(origin);
      if (host === '') return;
      update((current) => ({
        ...current,
        selection: includeScope(current.selection, host),
        named: current.named.includes(origin) ? current.named : [...current.named, origin],
      }));
    },
    [update],
  );
  const includePage = useCallback(
    () => update((current) => ({ ...current, selection: includeScope(current.selection, pageHost) })),
    [update, pageHost],
  );

  const hasRead = useCallback((origin: string) => counts.has(hostOf(origin)), [counts]);

  return {
    roster,
    selection,
    counts,
    cookies,
    selectedUrls,
    soleHost: sole?.key ?? null,
    writeUrl,
    toggleHost,
    toggleAll,
    includeOrigin,
    includePage,
    hasRead,
    refresh,
  };
}
