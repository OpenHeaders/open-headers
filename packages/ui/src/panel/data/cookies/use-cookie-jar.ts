/**
 * Hook for the Cookies tab — synchronously returns the jar cookies for
 * a URL when the cache has them, kicks off a background fetch when it
 * doesn't, and re-renders the consumer when the fetch settles.
 *
 * Mirrors `use-resolved-frames.ts` so both tabs follow the same
 * pattern for "renderer asks for platform-specific data".
 */

import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { useDocumentSync } from '../storage/use-document-sync';
import {
  fetchSiteJarCookiesOnce,
  getJarCookiesForUrl,
  hasSiteJarLookup,
  type JarCookie,
  loadSiteJars,
  peekSiteJarCookies,
  type SiteJarCookie,
  subscribeCookieJar,
} from './cookie-jar-cache';

export function useCookieJar(url: string): readonly JarCookie[] | null {
  const [, force] = useReducer((n: number) => n + 1, 0);
  useEffect(() => subscribeCookieJar(force), []);
  return getJarCookiesForUrl(url);
}

/**
 * A URL's site jar, read once as the consumer opens — what an edit form
 * holds its cookie against (a Secure cookie a plain one may not shadow
 * is found in it). `null` until the read is in, and where no URL is
 * given.
 */
export function useSiteJarOnce(url: string | undefined): readonly SiteJarCookie[] | null {
  const [jar, setJar] = useState<readonly SiteJarCookie[] | null>(null);
  useEffect(() => {
    if (url === undefined) return;
    let live = true;
    void fetchSiteJarCookiesOnce(url).then((site) => {
      if (live) setJar(site);
    });
    return () => {
      live = false;
    };
  }, [url]);
  return jar;
}

/** How long a new cookie's address rests before its jar is read: the
 *  address follows the form's Domain as it is typed. */
const JOINED_JAR_REST_MS = 250;

/**
 * The site jar a new cookie would join — what its form reads to say
 * whether a cookie already holds its place. Read from the browser as the
 * form opens, never from the polled cache, and kept current on the
 * cadence an open cookie document follows its cookie by: the form's word
 * on what a Save replaces must hold at the Save. An address that changes
 * is read once it rests. `null` until that read is in, and where no URL
 * is given.
 */
export function useJoinedSiteJar(url: string | undefined): readonly SiteJarCookie[] | null {
  const [rested, setRested] = useState(url);
  useEffect(() => {
    if (url === rested) return;
    if (url === undefined || rested === undefined) {
      setRested(url);
      return;
    }
    const timer = setTimeout(() => setRested(url), JOINED_JAR_REST_MS);
    return () => clearTimeout(timer);
  }, [url, rested]);

  const [read, setRead] = useState<{ url: string; jar: readonly SiteJarCookie[] | null } | null>(null);
  const tokenRef = useRef(0);
  const sync = useCallback(() => {
    const token = ++tokenRef.current;
    if (rested === undefined) {
      // A form that reads again later starts from the browser's answer, not from this one.
      setRead(null);
      return;
    }
    void fetchSiteJarCookiesOnce(rested).then((jar) => {
      if (token !== tokenRef.current) return;
      setRead((held) =>
        held !== null && held.url === rested && held.jar !== null && jar !== null && siteJarCookiesEqual(held.jar, jar)
          ? held
          : { url: rested, jar },
      );
    });
  }, [rested]);
  useEffect(sync, [sync]);
  useDocumentSync({ enabled: rested !== undefined, sync, subscribe: subscribeCookieJar });

  return read !== null && read.url === url ? read.jar : null;
}

function jarCookiesEqual(a: readonly JarCookie[], b: readonly JarCookie[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((c, i) => {
    const o = b[i];
    return (
      c.name === o.name &&
      c.value === o.value &&
      c.domain === o.domain &&
      c.path === o.path &&
      c.expirationDate === o.expirationDate &&
      c.hostOnly === o.hostOnly &&
      c.httpOnly === o.httpOnly &&
      c.secure === o.secure &&
      c.sameSite === o.sameSite &&
      c.session === o.session &&
      c.partitionKey === o.partitionKey &&
      c.partitionCrossSite === o.partitionCrossSite &&
      c.storeId === o.storeId
    );
  });
}

/**
 * Poll-friendly variant for surfaces that refresh by invalidating the
 * jar cache on a cadence (the Storage tool window's Cookies section).
 * An invalidation makes the raw lookup `null` for the round-trip of the
 * refetch — this hook keeps the last resolved list rendered through
 * that gap, and keeps the ARRAY IDENTITY stable when a refetch returns
 * structurally identical data, so polled consumers don't re-render (or
 * cascade effects) on every tick.
 */
export function useCookieJarSticky(url: string): readonly JarCookie[] | null {
  const live = useCookieJar(url);
  const heldRef = useRef<{ url: string; cookies: readonly JarCookie[] } | null>(null);
  const held = heldRef.current;
  if (live !== null) {
    if (!(held && held.url === url && jarCookiesEqual(held.cookies, live))) {
      heldRef.current = { url, cookies: live };
    }
    return heldRef.current?.cookies ?? live;
  }
  return held && held.url === url ? held.cookies : null;
}

function siteJarCookiesEqual(a: readonly SiteJarCookie[], b: readonly SiteJarCookie[]): boolean {
  return jarCookiesEqual(a, b) && a.every((c, i) => c.sendable === b[i].sendable);
}

/**
 * The site jars of several URLs, read as one set — the Storage tool
 * window's Cookies section lists every host the page reached. One entry
 * per URL, in order; `null` until that URL's lookup has settled.
 *
 * The same hold-through-invalidation and stable-identity discipline as
 * {@link useCookieJarSticky}, per URL and for the list as a whole: a
 * re-read that returns structurally identical jars hands back the very
 * same arrays, so a polled consumer neither re-renders nor re-derives.
 * Lookups the cache does not hold (a first mount, a new host, a write's
 * invalidation) are loaded together, so the consumer hears once.
 */
export function useSiteCookieJars(urls: readonly string[]): ReadonlyArray<readonly SiteJarCookie[] | null> {
  const [, force] = useReducer((n: number) => n + 1, 0);
  const urlsRef = useRef(urls);
  urlsRef.current = urls;

  useEffect(() => {
    const loadMissing = (): void => {
      void loadSiteJars(urlsRef.current.filter((url) => !hasSiteJarLookup(url)));
    };
    loadMissing();
    return subscribeCookieJar(() => {
      loadMissing();
      force();
    });
  }, []);
  const urlsKey = urls.join('\n');
  // biome-ignore lint/correctness/useExhaustiveDependencies: the URL set's identity is its joined text
  useEffect(() => {
    void loadSiteJars(urlsRef.current.filter((url) => !hasSiteJarLookup(url)));
  }, [urlsKey]);

  const heldRef = useRef(new Map<string, { live: readonly SiteJarCookie[]; kept: readonly SiteJarCookie[] }>());
  const listRef = useRef<ReadonlyArray<readonly SiteJarCookie[] | null>>([]);
  const held = heldRef.current;
  const next = urls.map((url) => {
    const live = peekSiteJarCookies(url);
    const prev = held.get(url);
    if (live === null) return prev?.kept ?? null;
    if (prev !== undefined && (prev.live === live || siteJarCookiesEqual(prev.kept, live))) {
      prev.live = live;
      return prev.kept;
    }
    held.set(url, { live, kept: live });
    return live;
  });
  if (held.size > urls.length) {
    for (const url of [...held.keys()]) if (!urls.includes(url)) held.delete(url);
  }
  const last = listRef.current;
  if (last.length === next.length && next.every((jar, i) => jar === last[i])) return last;
  listRef.current = next;
  return next;
}
