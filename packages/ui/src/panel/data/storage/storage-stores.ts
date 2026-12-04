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

/** What two scopes share exactly when they name one store. */
export function storageStoreKey(scope: Pick<StorageScope, 'origin' | 'partition'>): string {
  return scope.partition?.crossSite ? `${scope.origin} ^${scope.partition.topLevelSite}` : scope.origin;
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
