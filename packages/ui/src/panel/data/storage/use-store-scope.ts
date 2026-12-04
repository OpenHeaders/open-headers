/**
 * Which of the page's stores the store sections list — Local storage,
 * Session storage, IndexedDB, Cache Storage and Usage share one choice,
 * as the stores they read are the same ones.
 *
 * The choice belongs to the page it was made on: a navigation to
 * another origin starts over at "all origins".
 */

import { useCallback, useMemo } from 'react';
import {
  ALL_SCOPES,
  includeScope,
  type ScopeSelection,
  selectedScopes,
  toggleAllScopes,
  toggleScope,
} from '../scope-selection';
import type { StorageScope } from './storage-inspector-host';
import { type StorageStore, storageStoreRoster } from './storage-stores';
import { usePageBoundState } from './use-page-bound-state';

export interface StoreScope {
  roster: readonly StorageStore[];
  selection: ScopeSelection;
  /** The listed stores, in the roster's order. */
  selected: readonly StorageStore[];
  /** The one listed store, `null` when several (or none) are. */
  sole: StorageStore | null;
  /** The page's own store, `null` until the page is known. */
  page: StorageStore | null;
  toggleStore: (key: string) => void;
  toggleAll: () => void;
  /** List a store too — a jump into a section names the one it lands in. */
  includeStore: (key: string) => void;
}

export function useStoreScope(scopes: readonly StorageScope[]): StoreScope {
  const roster = useMemo(() => storageStoreRoster(scopes), [scopes]);
  const page = roster.find((store) => store.relation === 'page') ?? null;
  const [selection, change] = usePageBoundState<ScopeSelection>(page?.key ?? '', ALL_SCOPES);
  const selected = useMemo(() => selectedScopes(roster, selection), [roster, selection]);

  const toggleStore = useCallback(
    (key: string) => change((current) => toggleScope(current, roster, key)),
    [change, roster],
  );
  const toggleAll = useCallback(() => change((current) => toggleAllScopes(current, roster)), [change, roster]);
  const includeStore = useCallback((key: string) => change((current) => includeScope(current, key)), [change]);

  return {
    roster,
    selection,
    selected,
    sole: selected.length === 1 ? selected[0] : null,
    page,
    toggleStore,
    toggleAll,
    includeStore,
  };
}
