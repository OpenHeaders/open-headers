/**
 * SW-side application-storage inspector for the DevTools panel's Storage
 * tool window. Scope discovery in `scopes.ts` (what makes two frames
 * share a store in `frame-stores.ts`, the browser's word on a frame's
 * partition in `frame-partition.ts`); DOM storage reads and
 * writes via injection in `standard-plane.ts`; IndexedDB paged reads in
 * `standard-plane-idb.ts`; Cache Storage arbitrated in `caches.ts` over
 * the injected (`standard-plane-caches.ts`) and CDP
 * (`cdp-plane-caches.ts`) transports; quota arbitrated the same way in
 * `quota.ts`; one store's clear-site-data in `site-data.ts` over the
 * in-frame clear (`standard-plane-site-data.ts`). CDP-backed storage-key
 * stamping + invalidation tracking in `cdp-tier.ts`.
 */

export {
  deleteCacheStorageCache,
  deleteCacheStorageEntry,
  getCacheStorageEntries,
  getCacheStorageEntryDocument,
  listCacheStorageCaches,
} from './caches';
export {
  armStorageTracking,
  registerStorageCdpAccess,
  type StorageCdpAccess,
  subscribeStorageInvalidations,
} from './cdp-tier';
export { getStorageQuota, setQuotaOverride } from './quota';
export { listStorageScopes } from './scopes';
export { clearSiteData } from './site-data';
export {
  clearDomStorage,
  getDomStorageEntries,
  getDomStorageValue,
  removeDomStorageItem,
  renameDomStorageItem,
  setDomStorageItem,
} from './standard-plane';
export {
  clearIndexedDbStore,
  deleteIndexedDbDatabase,
  deleteIndexedDbRecord,
  getIndexedDbRecordDocument,
  getIndexedDbRecords,
  listIndexedDbDatabases,
  putIndexedDbRecord,
} from './standard-plane-idb';
