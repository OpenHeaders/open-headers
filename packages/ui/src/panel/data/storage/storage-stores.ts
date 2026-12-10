/**
 * The stores the inspected page holds — its own, and its frames'. A
 * store belongs to an origin, and a frame embedded by another site has
 * one apart from the origin's own, so this roster (and not the hosts
 * the Cookies section is scoped by) is what Local storage, Session
 * storage, IndexedDB, Cache Storage and Usage choose from. A host the
 * page only sends requests to holds no store in the page. Pure.
 */

import type { ScopeEntry } from '../scope-selection';
import type { StorageScope } from './storage-inspector-host';

/** One store of the roster — its `label` is its origin; `scope` names
 *  the frame it is read and written through. */
export interface StorageStore extends ScopeEntry {
  scope: StorageScope;
  /** The browser keeps this store apart from the origin's own: its
   *  frame sits under another site. */
  partitioned: boolean;
}

/** Where a document of a store lives: the store's key, and the frame
 *  the store is read and written through. */
export interface StoreAddress {
  storeKey: string;
  frameId: number;
}

export function storeAddress(store: StorageStore): StoreAddress {
  return { storeKey: store.key, frameId: store.scope.frameId };
}

/** What two scopes share exactly when they name one store. */
export function storageStoreKey(scope: Pick<StorageScope, 'origin' | 'partition'>): string {
  return scope.partition?.crossSite ? `${scope.origin} ^${scope.partition.topLevelSite}` : scope.origin;
}

/** The frame a store is read through now — `null` when the page holds
 *  no such store. */
export function storeFrameId(scopes: readonly StorageScope[], storeKey: string): number | null {
  return scopes.find((scope) => storageStoreKey(scope) === storeKey)?.frameId ?? null;
}

/** What a store's key says of the store, for a surface that holds the
 *  key alone (an editor tab): its origin, and the site its frame sits
 *  under when the browser keeps the store apart. */
export function storeKeyParts(storeKey: string): { origin: string; partitionSite: string | null } {
  const mark = storeKey.indexOf(' ^');
  return mark === -1
    ? { origin: storeKey, partitionSite: null }
    : { origin: storeKey.slice(0, mark), partitionSite: storeKey.slice(mark + 2) };
}

/** The page's stores in the host's own order: the page first, then its
 *  frames'. */
export function storageStoreRoster(scopes: readonly StorageScope[]): StorageStore[] {
  return scopes.map((scope) => ({
    key: storageStoreKey(scope),
    label: scope.origin,
    relation: scope.isMainFrame ? 'page' : 'frame',
    scope,
    partitioned: scope.partition?.crossSite === true,
  }));
}

/** The store a jump into a section lands in: the one it names, else the
 *  page's own. `null` when the page holds no such store — it left since
 *  the jump's source was read, or the roster is not in yet. */
export function jumpStore(roster: readonly StorageStore[], storeKey: string | undefined): StorageStore | null {
  return roster.find((store) => (storeKey === undefined ? store.relation === 'page' : store.key === storeKey)) ?? null;
}
