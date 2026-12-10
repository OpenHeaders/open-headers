/**
 * The inspected tab's storage scopes — its stores — listed and kept
 * current for the Storage tool window.
 *
 * The tool window only mounts while visible (the shell renders the
 * active window per dock), so mounting this hook IS the visibility
 * gate: the scopes re-list on a fixed cadence while mounted, and a
 * hidden DevTools window (`document.hidden`) skips ticks. There is no
 * frame-tree event to ride on the standard plane, so polling is the
 * live tier here.
 *
 * A store that went unanswered (`store-unanswered-notifier.ts`) says the
 * page's stores changed under the list: the page is asked at once, and
 * again while it settles. A timer sets when the page is asked, never
 * what is said.
 */

import { useCallback, useEffect, useState } from 'react';
import { useInspectedTabId } from '../inspected-tab-context';
import type { StorageScope } from './storage-inspector-host';
import { getStorageInspectorHost } from './storage-inspector-host';
import { subscribeStoreUnanswered } from './store-unanswered-notifier';

export const SCOPES_POLL_MS = 10_000;

/** A page that is loading makes its frames within moments: after the
 *  ask a store's silence starts, the page is asked again at these waits. */
export const SCOPES_SETTLE_ASKS_MS: readonly number[] = [1000, 3000];

/**
 * Structural compare for a scope re-list. Every poll returns a FRESH
 * array; adopting it unconditionally would change the `scopes` identity
 * each time and cascade into every read loop keyed on it — an infinite
 * blank-and-reload loop. Unchanged data keeps the previous state object.
 */
function scopesEqual(a: ReadonlyArray<StorageScope>, b: ReadonlyArray<StorageScope>): boolean {
  if (a.length !== b.length) return false;
  return a.every((s, i) => {
    const o = b[i];
    return (
      s.frameId === o.frameId &&
      s.origin === o.origin &&
      s.url === o.url &&
      s.isMainFrame === o.isMainFrame &&
      s.partition?.crossSite === o.partition?.crossSite &&
      s.partition?.topLevelSite === o.partition?.topLevelSite
    );
  });
}

export interface StorageScopesState {
  /** A host is installed and the inspected tab is resolvable. */
  available: boolean;
  scopes: ReadonlyArray<StorageScope>;
  /** Read again; settles when the read is in. */
  refresh: () => Promise<void>;
}

export function useStorageScopes(): StorageScopesState {
  const host = getStorageInspectorHost();
  const tabId = useInspectedTabId();
  const available = host !== null && tabId !== null;
  const [scopes, setScopes] = useState<ReadonlyArray<StorageScope>>([]);

  const listScopes = useCallback(async () => {
    if (!host || tabId === null) return;
    const next = await host.listScopes(tabId);
    if (next === null) return; // tab not enumerable right now — keep the last list
    setScopes((prev) => (scopesEqual(prev, next) ? prev : next));
  }, [host, tabId]);

  useEffect(() => {
    if (!available) return;
    void listScopes();
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      void listScopes();
    }, SCOPES_POLL_MS);
    return () => clearInterval(timer);
  }, [available, listScopes]);

  useEffect(() => {
    if (!available) return;
    let settling: ReturnType<typeof setTimeout>[] = [];
    const stopSettling = (): void => {
      for (const timer of settling) clearTimeout(timer);
      settling = [];
    };
    const unsubscribe = subscribeStoreUnanswered(() => {
      stopSettling();
      void listScopes();
      settling = SCOPES_SETTLE_ASKS_MS.map((wait) => setTimeout(() => void listScopes(), wait));
    });
    return () => {
      unsubscribe();
      stopSettling();
    };
  }, [available, listScopes]);

  return { available, scopes, refresh: listScopes };
}
