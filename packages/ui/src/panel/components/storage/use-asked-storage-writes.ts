/**
 * The Storage window's writes as writes the person asked for: each
 * section's hook with its adds, edits and deletes run through the
 * window's `ask`, so every one of them plays the window's working line
 * and lands on it — and, landed, says its word in the scope bar
 * (`use-write-word.ts`). The sections call the hook's state as they
 * always did; the hooks know nothing of the line or the word.
 *
 * A section's Clear is not here — the scope bar runs it, and asks there.
 * Usage has no scope bar of rows to say a word in: its writes land on
 * the line alone.
 */

import type { AskWrite } from '@openheaders/ui/shared/working-line';
import { useCallback } from 'react';
import type { StorageStore } from '../../data/storage/storage-stores';
import type { CacheBrowserState } from '../../data/storage/use-cache-browser';
import type { DomStorageSetState } from '../../data/storage/use-dom-storage-set';
import type { IdbBrowserState } from '../../data/storage/use-idb-browser';
import type { StorageUsageState } from '../../data/storage/use-storage-usage';
import type { AskWordedWrite, WriteWord } from './use-write-word';

/** `write` as one the person asked for — stable while `write` is. */
function useAsked<Args extends unknown[]>(
  ask: AskWrite,
  write: (...args: Args) => Promise<boolean>,
): (...args: Args) => Promise<boolean> {
  return useCallback((...args: Args) => ask(() => write(...args)), [ask, write]);
}

/** `write` as one the person asked for, which says `word` once it went in. */
function useAskedSaying<Args extends unknown[]>(
  ask: AskWordedWrite,
  word: WriteWord,
  write: (...args: Args) => Promise<boolean>,
): (...args: Args) => Promise<boolean> {
  return useCallback((...args: Args) => ask(word, () => write(...args)), [ask, word, write]);
}

export function useAskedDomWrites(dom: DomStorageSetState, ask: AskWordedWrite): DomStorageSetState {
  const write = dom.applyEdit;
  // An entry written under no key it had is a new one.
  const applyEdit = useCallback(
    (store: StorageStore, originalKey: string | null, key: string, value: string) =>
      ask(originalKey === null ? 'added' : 'saved', () => write(store, originalKey, key, value)),
    [ask, write],
  );
  const removeEntry = useAskedSaying(ask, 'deleted', dom.removeEntry);
  return { ...dom, applyEdit, removeEntry };
}

export function useAskedIdbWrites(idb: IdbBrowserState, ask: AskWordedWrite): IdbBrowserState {
  const deleteRecord = useAskedSaying(ask, 'deleted', idb.deleteRecord);
  const clearStore = useAskedSaying(ask, 'cleared', idb.clearStore);
  const deleteDatabase = useAskedSaying(ask, 'deleted', idb.deleteDatabase);
  return { ...idb, deleteRecord, clearStore, deleteDatabase };
}

export function useAskedCacheWrites(cache: CacheBrowserState, ask: AskWordedWrite): CacheBrowserState {
  const deleteCache = useAskedSaying(ask, 'deleted', cache.deleteCache);
  const deleteEntry = useAskedSaying(ask, 'deleted', cache.deleteEntry);
  return { ...cache, deleteCache, deleteEntry };
}

export function useAskedUsageWrites(usage: StorageUsageState, ask: AskWrite): StorageUsageState {
  const clearListed = useAsked(ask, usage.clearListed);
  const setQuotaOverride = useAsked(ask, usage.setQuotaOverride);
  return { ...usage, clearListed, setQuotaOverride };
}
