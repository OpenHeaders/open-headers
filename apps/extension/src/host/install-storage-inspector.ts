/**
 * Boot-time wiring: route the DevTools panel's storage inspector through
 * the SW-side handlers (`background/modules/storage-inspector/`).
 *
 * The panel page can't enumerate frames (`chrome.webNavigation`) or
 * inject readers (`chrome.scripting`) — both are background-only APIs —
 * so every method is an RPC to the SW.
 *
 * Imported once from `apps/extension/src/panel/index.tsx` at panel boot.
 */

import type {
  CacheEntriesPage,
  CacheEntryDocument,
  CacheSummary,
  DomStorageArea,
  DomStorageFullValue,
  DomStorageRenameResult,
  DomStorageSnapshot,
  IdbDatabase,
  IdbRecordDocument,
  IdbRecordsPage,
  IdbRecordWriteResult,
  SiteDataType,
  StorageInvalidationKind,
  StorageQuota,
  StorageScope,
  StoreRead,
} from '@openheaders/ui/panel/host-storage-inspector';
import { setStorageInspectorHost } from '@openheaders/ui/panel/host-storage-inspector';
import { call, subscribe } from '@utils/bridge';
import { logger } from '@utils/logger';

logger.info('StorageInspectorHost', 'installed');

setStorageInspectorHost({
  async listScopes(tabId: number): Promise<readonly StorageScope[] | null> {
    try {
      const res = await call('listStorageScopes', { tabId });
      return res?.scopes ?? null;
    } catch (err) {
      logger.info('StorageInspectorHost', `listScopes ✗ tab ${tabId}: ${(err as Error).message}`);
      return null;
    }
  },
  async readDomStorage(
    tabId: number,
    frameId: number,
    area: DomStorageArea,
    origin?: string,
  ): Promise<DomStorageSnapshot | null> {
    try {
      const res = await call('getDomStorageEntries', { tabId, frameId, area, origin });
      if (!res?.entries) return null;
      return { entries: res.entries, truncated: res.truncated ?? false };
    } catch (err) {
      logger.info('StorageInspectorHost', `readDomStorage ✗ tab ${tabId}: ${(err as Error).message}`);
      return null;
    }
  },
  async readDomStorageValue(
    tabId: number,
    frameId: number,
    area: DomStorageArea,
    key: string,
    origin?: string,
  ): Promise<StoreRead<DomStorageFullValue>> {
    try {
      const res = await call('getDomStorageValue', { tabId, frameId, area, key, origin });
      if (!res || res.unreachable) return { reached: false };
      const tooLarge = res.tooLarge ?? false;
      return { reached: true, entry: res.value === null && !tooLarge ? null : { value: res.value, tooLarge } };
    } catch (err) {
      logger.info('StorageInspectorHost', `readDomStorageValue ✗ tab ${tabId}: ${(err as Error).message}`);
      return { reached: false };
    }
  },
  async writeDomStorage(
    tabId: number,
    frameId: number,
    area: DomStorageArea,
    key: string,
    value: string,
    origin?: string,
  ): Promise<boolean> {
    try {
      const res = await call('setDomStorageItem', { tabId, frameId, area, key, value, origin });
      return res?.ok === true;
    } catch (err) {
      logger.info('StorageInspectorHost', `writeDomStorage ✗ tab ${tabId}: ${(err as Error).message}`);
      return false;
    }
  },
  async renameDomStorage(
    tabId: number,
    frameId: number,
    area: DomStorageArea,
    key: string,
    newKey: string,
    value: string,
    origin?: string,
  ): Promise<DomStorageRenameResult> {
    try {
      const res = await call('renameDomStorageItem', { tabId, frameId, area, key, newKey, value, origin });
      if (!res) return { ok: false };
      return res.ok === true ? { ok: true } : { ok: false, ...(res.reason ? { reason: res.reason } : {}) };
    } catch (err) {
      logger.info('StorageInspectorHost', `renameDomStorage ✗ tab ${tabId}: ${(err as Error).message}`);
      return { ok: false };
    }
  },
  async removeDomStorage(
    tabId: number,
    frameId: number,
    area: DomStorageArea,
    key: string,
    origin?: string,
  ): Promise<boolean> {
    try {
      const res = await call('removeDomStorageItem', { tabId, frameId, area, key, origin });
      return res?.ok === true;
    } catch (err) {
      logger.info('StorageInspectorHost', `removeDomStorage ✗ tab ${tabId}: ${(err as Error).message}`);
      return false;
    }
  },
  async clearDomStorage(tabId: number, frameId: number, area: DomStorageArea, origin?: string): Promise<boolean> {
    try {
      const res = await call('clearDomStorage', { tabId, frameId, area, origin });
      return res?.ok === true;
    } catch (err) {
      logger.info('StorageInspectorHost', `clearDomStorage ✗ tab ${tabId}: ${(err as Error).message}`);
      return false;
    }
  },
  async listIndexedDb(tabId: number, frameId: number, origin?: string): Promise<readonly IdbDatabase[] | null> {
    try {
      const res = await call('listIndexedDbDatabases', { tabId, frameId, origin });
      return res?.databases ?? null;
    } catch (err) {
      logger.info('StorageInspectorHost', `listIndexedDb ✗ tab ${tabId}: ${(err as Error).message}`);
      return null;
    }
  },
  async readIndexedDbRecords(
    tabId: number,
    frameId: number,
    database: string,
    store: string,
    page: number,
    pageSize: number,
    index?: string,
    origin?: string,
  ): Promise<IdbRecordsPage | null> {
    try {
      const res = await call('getIndexedDbRecords', {
        tabId,
        frameId,
        database,
        store,
        page,
        pageSize,
        index,
        origin,
      });
      if (!res?.records) return null;
      return { records: res.records, truncated: res.truncated ?? false };
    } catch (err) {
      logger.info('StorageInspectorHost', `readIndexedDbRecords ✗ tab ${tabId}: ${(err as Error).message}`);
      return null;
    }
  },
  async readIndexedDbRecordDocument(
    tabId: number,
    frameId: number,
    database: string,
    store: string,
    primaryKeyWire: string,
    origin?: string,
  ): Promise<StoreRead<IdbRecordDocument>> {
    try {
      const res = await call('getIndexedDbRecordDocument', {
        tabId,
        frameId,
        database,
        store,
        primaryKeyWire,
        origin,
      });
      if (!res || res.unreachable) return { reached: false };
      return { reached: true, entry: res.document };
    } catch (err) {
      logger.info('StorageInspectorHost', `readIndexedDbRecordDocument ✗ tab ${tabId}: ${(err as Error).message}`);
      return { reached: false };
    }
  },
  async writeIndexedDbRecord(
    tabId: number,
    frameId: number,
    database: string,
    store: string,
    primaryKeyWire: string,
    valueText: string,
    origin?: string,
  ): Promise<IdbRecordWriteResult> {
    try {
      const res = await call('putIndexedDbRecord', {
        tabId,
        frameId,
        database,
        store,
        primaryKeyWire,
        valueText,
        origin,
      });
      if (!res) return { ok: false };
      return res.ok === true ? { ok: true } : { ok: false, ...(res.reason ? { reason: res.reason } : {}) };
    } catch (err) {
      logger.info('StorageInspectorHost', `writeIndexedDbRecord ✗ tab ${tabId}: ${(err as Error).message}`);
      return { ok: false };
    }
  },
  async deleteIndexedDbRecord(
    tabId: number,
    frameId: number,
    database: string,
    store: string,
    primaryKeyWire: string,
    origin?: string,
  ): Promise<boolean> {
    try {
      const res = await call('deleteIndexedDbRecord', { tabId, frameId, database, store, primaryKeyWire, origin });
      return res?.ok === true;
    } catch (err) {
      logger.info('StorageInspectorHost', `deleteIndexedDbRecord ✗ tab ${tabId}: ${(err as Error).message}`);
      return false;
    }
  },
  async clearIndexedDbStore(
    tabId: number,
    frameId: number,
    database: string,
    store: string,
    origin?: string,
  ): Promise<boolean> {
    try {
      const res = await call('clearIndexedDbStore', { tabId, frameId, database, store, origin });
      return res?.ok === true;
    } catch (err) {
      logger.info('StorageInspectorHost', `clearIndexedDbStore ✗ tab ${tabId}: ${(err as Error).message}`);
      return false;
    }
  },
  async deleteIndexedDbDatabase(tabId: number, frameId: number, database: string, origin?: string): Promise<boolean> {
    try {
      const res = await call('deleteIndexedDbDatabase', { tabId, frameId, database, origin });
      return res?.ok === true;
    } catch (err) {
      logger.info('StorageInspectorHost', `deleteIndexedDbDatabase ✗ tab ${tabId}: ${(err as Error).message}`);
      return false;
    }
  },
  async listCaches(tabId: number, frameId: number, origin?: string): Promise<readonly CacheSummary[] | null> {
    try {
      const res = await call('listCacheStorageCaches', { tabId, frameId, origin });
      return res?.caches ?? null;
    } catch (err) {
      logger.info('StorageInspectorHost', `listCaches ✗ tab ${tabId}: ${(err as Error).message}`);
      return null;
    }
  },
  async readCacheEntries(
    tabId: number,
    frameId: number,
    cache: string,
    page: number,
    pageSize: number,
    origin?: string,
  ): Promise<CacheEntriesPage | null> {
    try {
      const res = await call('getCacheStorageEntries', { tabId, frameId, cache, page, pageSize, origin });
      if (!res?.entries) return null;
      return { entries: res.entries, truncated: res.truncated ?? false };
    } catch (err) {
      logger.info('StorageInspectorHost', `readCacheEntries ✗ tab ${tabId}: ${(err as Error).message}`);
      return null;
    }
  },
  async readCacheEntryDocument(
    tabId: number,
    frameId: number,
    cache: string,
    url: string,
    method: string,
    origin?: string,
  ): Promise<StoreRead<CacheEntryDocument>> {
    try {
      const res = await call('getCacheStorageEntryDocument', { tabId, frameId, cache, url, method, origin });
      if (!res || res.unreachable) return { reached: false };
      return { reached: true, entry: res.document };
    } catch (err) {
      logger.info('StorageInspectorHost', `readCacheEntryDocument ✗ tab ${tabId}: ${(err as Error).message}`);
      return { reached: false };
    }
  },
  async readQuota(tabId: number, frameId: number, origin?: string): Promise<StorageQuota | null> {
    try {
      const res = await call('getStorageQuota', { tabId, frameId, origin });
      return res?.quota ?? null;
    } catch (err) {
      logger.info('StorageInspectorHost', `readQuota ✗ tab ${tabId}: ${(err as Error).message}`);
      return null;
    }
  },
  async clearSiteData(
    tabId: number,
    frameId: number,
    types?: ReadonlyArray<SiteDataType>,
    origin?: string,
  ): Promise<boolean> {
    try {
      const res = await call('clearSiteData', { tabId, frameId, ...(types ? { types } : {}), origin });
      return res?.ok === true;
    } catch (err) {
      logger.info('StorageInspectorHost', `clearSiteData ✗ tab ${tabId}: ${(err as Error).message}`);
      return false;
    }
  },
  async setQuotaOverride(tabId: number, frameId: number, quotaBytes: number | null, origin?: string): Promise<boolean> {
    try {
      const res = await call('setStorageQuotaOverride', {
        tabId,
        frameId,
        ...(quotaBytes === null ? {} : { quotaBytes }),
        origin,
      });
      return res?.ok === true;
    } catch (err) {
      logger.info('StorageInspectorHost', `setQuotaOverride ✗ tab ${tabId}: ${(err as Error).message}`);
      return false;
    }
  },
  async deleteCache(tabId: number, frameId: number, cache: string, origin?: string): Promise<boolean> {
    try {
      const res = await call('deleteCacheStorageCache', { tabId, frameId, cache, origin });
      return res?.ok === true;
    } catch (err) {
      logger.info('StorageInspectorHost', `deleteCache ✗ tab ${tabId}: ${(err as Error).message}`);
      return false;
    }
  },
  async deleteCacheEntry(
    tabId: number,
    frameId: number,
    cache: string,
    url: string,
    method: string,
    origin?: string,
  ): Promise<boolean> {
    try {
      const res = await call('deleteCacheStorageEntry', { tabId, frameId, cache, url, method, origin });
      return res?.ok === true;
    } catch (err) {
      logger.info('StorageInspectorHost', `deleteCacheEntry ✗ tab ${tabId}: ${(err as Error).message}`);
      return false;
    }
  },
  subscribeStorageInvalidations(tabId: number, kind: StorageInvalidationKind, listener: () => void): () => void {
    return subscribe('storageInvalidated', (payload) => {
      if (payload.tabId === tabId && payload.kind === kind) listener();
    });
  },
});
