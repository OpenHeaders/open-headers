/**
 * The Storage window's writes as writes the person asked for: each
 * section's hook with its adds, edits and deletes run through the
 * window's `ask`, so every one of them plays the window's working line
 * and lands on it. The sections call the hook's state as they always
 * did; the hooks know nothing of the line.
 *
 * A section's Clear is not here — the scope bar runs it, and asks there.
 */

import type { AskWrite } from '@openheaders/ui/shared/working-line';
import { useCallback } from 'react';
import type { CacheBrowserState } from '../../data/storage/use-cache-browser';
import type { DomStorageSetState } from '../../data/storage/use-dom-storage-set';
import type { IdbBrowserState } from '../../data/storage/use-idb-browser';
import type { StorageUsageState } from '../../data/storage/use-storage-usage';

/** `write` as one the person asked for — stable while `write` is. */
function useAsked<Args extends unknown[]>(
  ask: AskWrite,
  write: (...args: Args) => Promise<boolean>,
): (...args: Args) => Promise<boolean> {
  return useCallback((...args: Args) => ask(() => write(...args)), [ask, write]);
}

export function useAskedDomWrites(dom: DomStorageSetState, ask: AskWrite): DomStorageSetState {
  const applyEdit = useAsked(ask, dom.applyEdit);
  const removeEntry = useAsked(ask, dom.removeEntry);
  return { ...dom, applyEdit, removeEntry };
}

export function useAskedIdbWrites(idb: IdbBrowserState, ask: AskWrite): IdbBrowserState {
  const deleteRecord = useAsked(ask, idb.deleteRecord);
  const clearStore = useAsked(ask, idb.clearStore);
  const deleteDatabase = useAsked(ask, idb.deleteDatabase);
  return { ...idb, deleteRecord, clearStore, deleteDatabase };
}

export function useAskedCacheWrites(cache: CacheBrowserState, ask: AskWrite): CacheBrowserState {
  const deleteCache = useAsked(ask, cache.deleteCache);
  const deleteEntry = useAsked(ask, cache.deleteEntry);
  return { ...cache, deleteCache, deleteEntry };
}

export function useAskedUsageWrites(usage: StorageUsageState, ask: AskWrite): StorageUsageState {
  const clearListed = useAsked(ask, usage.clearListed);
  const setQuotaOverride = useAsked(ask, usage.setQuotaOverride);
  return { ...usage, clearListed, setQuotaOverride };
}
