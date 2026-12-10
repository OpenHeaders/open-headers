/**
 * Host seam for the Storage tool window's data plane.
 *
 * Hosts install a `StorageInspectorHost` once at boot (the extension
 * routes each method to an SW RPC — `install-storage-inspector.ts`);
 * without one, every read resolves `null` and the panel renders its
 * "unavailable on this host" empty state. Same lifecycle as the
 * cookie-jar fetcher seam (`cookie-jar-cache.ts`).
 *
 * Shapes are host-neutral mirrors of the wire types in
 * `@openheaders/core/bridge` — kept separate so this package carries no
 * dependency on any specific transport.
 */

export type DomStorageArea = 'local' | 'session';

/** Where the browser puts a frame's stores: the page's site, and
 *  whether the frame — or a frame above it — is of another site. */
export interface StoragePartition {
  topLevelSite: string;
  crossSite: boolean;
}

/** One store of the inspected tab (the page's own first): an origin,
 *  and whether its frame is embedded by another site. `frameId` is the
 *  frame the store is read through. */
export interface StorageScope {
  frameId: number;
  origin: string;
  url: string;
  isMainFrame: boolean;
  /** Absent on a host that does not say — frames of one origin then
   *  count as one store. */
  partition?: StoragePartition;
}

/** One DOM storage entry; `clipped` marks a preview-capped value. */
export interface DomStorageEntry {
  key: string;
  value: string;
  valueLength: number;
  clipped?: boolean;
}

export interface DomStorageSnapshot {
  entries: ReadonlyArray<DomStorageEntry>;
  truncated: boolean;
}

/**
 * An entry's full value, fetched lazily. `value: null` comes with
 * `tooLarge`: the value is past the host's sanity ceiling and can't be
 * edited.
 */
export interface DomStorageFullValue {
  value: string | null;
  tooLarge: boolean;
}

/**
 * What one entry's read through its store's frame answers. Not
 * `reached`: the frame did not answer for the store — it is gone, holds
 * another origin by now, refuses scripts, or the host could not ask —
 * and nothing is said of the entry. Reached with no `entry`: the store
 * holds no such entry. A host that cannot tell the two apart answers
 * the second.
 */
export type StoreRead<T> = { reached: true; entry: T | null } | { reached: false };

/**
 * Why a DOM storage rename was rejected: `collision` — an entry already
 * exists under the new key (never a silent overwrite); `gone` — the
 * original key no longer exists or the frame can't be reached;
 * `quota` — writing the new entry threw, original left intact.
 */
export type DomStorageRenameFailure = 'collision' | 'gone' | 'quota';

/** Outcome of a DOM storage rename; `reason` explains a failure when
 *  the host can tell (absent ⇒ generic failure). */
export interface DomStorageRenameResult {
  ok: boolean;
  reason?: DomStorageRenameFailure;
}

/** One object store's shape; `keyPath` is a display string (composite
 *  paths comma-joined), absent for out-of-line keys. */
export interface IdbObjectStore {
  name: string;
  keyPath?: string;
  autoIncrement: boolean;
  indexNames: ReadonlyArray<string>;
}

export interface IdbDatabase {
  name: string;
  version: number;
  objectStores: ReadonlyArray<IdbObjectStore>;
}

/**
 * One record, preview-serialized in-page — never the value itself.
 * `primaryKeyWire` is the host's opaque lossless key encoding, present
 * for every practical primary key; the rare record without one can't
 * be deleted.
 */
export interface IdbRecord {
  keyPreview: string;
  primaryKeyPreview: string;
  valuePreview: string;
  primaryKeyWire?: string;
}

/** `truncated` means more records exist past this page. */
export interface IdbRecordsPage {
  records: ReadonlyArray<IdbRecord>;
  truncated: boolean;
}

/** One entry of a preview container — `key` is the full display prefix
 *  (`"name": `, `0: `, `"a" => `), rendered host-side. */
export interface IdbRecordPreviewEntry {
  key: string;
  node: IdbRecordPreviewNode;
}

/**
 * Bounded, type-tagged preview tree of a non-JSON record value — what
 * the editor's Preview mode expands. `atom` leaves are real JSON
 * scalars (`type` picks the syntax color) or console vocabulary
 * (`tag`); `container` nodes carry a summary label plus entries,
 * already capped host-side.
 */
export type IdbRecordPreviewNode =
  | { kind: 'atom'; type: 'string' | 'number' | 'boolean' | 'null' | 'tag'; text: string }
  | { kind: 'container'; label: string; entries: ReadonlyArray<IdbRecordPreviewEntry> };

/**
 * One record's value as a full text document, serialized host-side (the
 * value itself never crosses the seam). `editable: true` means the text
 * is exact JSON that round-trips through `JSON.parse`; `false` marks a
 * readable JSON-ish rendering of non-JSON structured-clone content,
 * accompanied by `preview` — the bounded tree Preview mode expands.
 * `truncated` marks a document cut at the host's size cap.
 */
export interface IdbRecordDocument {
  text: string;
  editable: boolean;
  truncated?: boolean;
  preview?: IdbRecordPreviewNode;
}

/**
 * Why a record write was rejected: `parse` — the edited text isn't
 * valid JSON; `key-changed` — the store keeps its key inside the value
 * and the edit moved it (saving would create a new record);
 * `gone` — the database/store/record can't be reached; `write` — the
 * put transaction itself failed (quota, constraint).
 */
export type IdbRecordWriteFailure = 'parse' | 'key-changed' | 'gone' | 'write';

/** Outcome of a record write; `reason` explains a failure when the
 *  host can tell (absent ⇒ generic failure). */
export interface IdbRecordWriteResult {
  ok: boolean;
  reason?: IdbRecordWriteFailure;
}

/** One named cache of the scope's Cache Storage. */
export interface CacheSummary {
  name: string;
}

/**
 * One Cache Storage entry — request metadata plus two response-metadata
 * columns (the list never touches stored response bodies).
 * `headersPreview` is a bounded join of the request headers, absent when
 * the request carries none; `contentLength` mirrors the stored
 * response's `content-length` header, absent when the header is;
 * `responseTimeMs` is the response's storage wall time, present only
 * when the host's CDP tier answered.
 */
export interface CacheEntry {
  url: string;
  method: string;
  headersPreview?: string;
  contentLength?: number;
  responseTimeMs?: number;
}

/** `truncated` means more entries exist past this page. */
export interface CacheEntriesPage {
  entries: ReadonlyArray<CacheEntry>;
  truncated: boolean;
}

/** One stored-response header pair, order-preserved. */
export interface CacheEntryHeader {
  name: string;
  value: string;
}

/**
 * One cache entry's stored response as a full editor document — the
 * status line, the REAL response-header pairs (unlike the preview's
 * bounded join), and the body at the host's document cap. `body` is
 * UTF-8 text for textual content types and base64 otherwise
 * (`bodyBase64`); `bodyLength` carries the full byte size and
 * `bodyTruncated` marks a document cut at the cap.
 */
export interface CacheEntryDocument {
  status: number;
  statusText: string;
  headers: ReadonlyArray<CacheEntryHeader>;
  body: string;
  bodyBase64?: boolean;
  bodyLength: number;
  bodyTruncated?: boolean;
}

/** One per-type row of a storage usage breakdown (attached tabs only). */
export interface StorageQuotaBreakdownRow {
  storageType: string;
  usage: number;
}

/**
 * A scope's storage usage against its origin quota, in bytes.
 * `breakdown` is present only when the host's CDP tier answered — the
 * standard plane reports totals only. `overrideActive` marks a
 * simulated quota (attached tabs only, see `setQuotaOverride`).
 */
export interface StorageQuota {
  usage: number;
  quota: number;
  breakdown?: ReadonlyArray<StorageQuotaBreakdownRow>;
  overrideActive?: boolean;
}

/** The site-data types the clear gesture can remove. All but
 *  `cookies` live in a store and are cleared in the store's own frame;
 *  `sessionStorage` is per-tab by nature and reaches the INSPECTED tab
 *  alone. Cookies live with hosts: their leg clears the store's host. */
export type SiteDataType =
  | 'cacheStorage'
  | 'cookies'
  | 'indexedDB'
  | 'localStorage'
  | 'serviceWorkers'
  | 'sessionStorage';

/** Which storage type a host-pushed invalidation says went stale. */
export type StorageInvalidationKind = 'indexeddb' | 'cachestorage';

/**
 * Every call that goes through a frame takes the `origin` of the store
 * it is for. A frame is only how a store is reached: it can come to hold
 * another origin (the tab went to another site), and then it gives a
 * read no answer and a write nothing. A host or peer that does not check
 * reaches the frame as it is.
 */
export interface StorageInspectorHost {
  listScopes(tabId: number): Promise<ReadonlyArray<StorageScope> | null>;
  /** One area's entries; `null` when the frame did not answer for the
   *  store. */
  readDomStorage(
    tabId: number,
    frameId: number,
    area: DomStorageArea,
    origin?: string,
  ): Promise<DomStorageSnapshot | null>;
  /** One entry's full value. `origin` names the store the read is for:
   *  a frame that holds another origin by now does not answer for it. */
  readDomStorageValue(
    tabId: number,
    frameId: number,
    area: DomStorageArea,
    key: string,
    origin?: string,
  ): Promise<StoreRead<DomStorageFullValue>>;
  /** Add or overwrite one entry; resolves `false` on failure (quota,
   *  frame gone). `origin` names the store the write is for: a frame
   *  that holds another origin by now writes nothing. */
  writeDomStorage(
    tabId: number,
    frameId: number,
    area: DomStorageArea,
    key: string,
    value: string,
    origin?: string,
  ): Promise<boolean>;
  /** Move one entry to a new key (writing `value` under it) in a single
   *  host-side pass — collision-guarded, never a silent overwrite.
   *  `origin` as on `writeDomStorage`; a frame of another origin reports
   *  `gone`. */
  renameDomStorage(
    tabId: number,
    frameId: number,
    area: DomStorageArea,
    key: string,
    newKey: string,
    value: string,
    origin?: string,
  ): Promise<DomStorageRenameResult>;
  removeDomStorage(
    tabId: number,
    frameId: number,
    area: DomStorageArea,
    key: string,
    origin?: string,
  ): Promise<boolean>;
  clearDomStorage(tabId: number, frameId: number, area: DomStorageArea, origin?: string): Promise<boolean>;
  /** Enumerate the scope's IndexedDB databases; `null` when unreadable. */
  listIndexedDb(tabId: number, frameId: number, origin?: string): Promise<ReadonlyArray<IdbDatabase> | null>;
  /** Cursor-paged, preview-serialized read of one object store;
   *  `index` scopes the read to one of the store's indexes (the key
   *  column becomes the index key, record identity stays the primary
   *  key). */
  readIndexedDbRecords(
    tabId: number,
    frameId: number,
    database: string,
    store: string,
    page: number,
    pageSize: number,
    index?: string,
    origin?: string,
  ): Promise<IdbRecordsPage | null>;
  /** Lazy one-shot fetch of one record's value as a full text document;
   *  `origin` as on `readDomStorageValue`. */
  readIndexedDbRecordDocument(
    tabId: number,
    frameId: number,
    database: string,
    store: string,
    primaryKeyWire: string,
    origin?: string,
  ): Promise<StoreRead<IdbRecordDocument>>;
  /** Write one record's value back from its edited document text —
   *  same-key only, exact-JSON documents only (see the wire contract).
   *  `origin` as on `writeDomStorage`; a frame of another origin reports
   *  `gone`. */
  writeIndexedDbRecord(
    tabId: number,
    frameId: number,
    database: string,
    store: string,
    primaryKeyWire: string,
    valueText: string,
    origin?: string,
  ): Promise<IdbRecordWriteResult>;
  /** Delete one record by its opaque wire key; `false` on any failure. */
  deleteIndexedDbRecord(
    tabId: number,
    frameId: number,
    database: string,
    store: string,
    primaryKeyWire: string,
    origin?: string,
  ): Promise<boolean>;
  clearIndexedDbStore(
    tabId: number,
    frameId: number,
    database: string,
    store: string,
    origin?: string,
  ): Promise<boolean>;
  /** `false` covers errors AND a blocked delete (page holds connections). */
  deleteIndexedDbDatabase(tabId: number, frameId: number, database: string, origin?: string): Promise<boolean>;
  /** Enumerate the scope's Cache Storage caches; `null` when unreadable
   *  (including a non-secure context, where the API doesn't exist). */
  listCaches(tabId: number, frameId: number, origin?: string): Promise<ReadonlyArray<CacheSummary> | null>;
  /** Paged read of one cache's entries — request metadata only. */
  readCacheEntries(
    tabId: number,
    frameId: number,
    cache: string,
    page: number,
    pageSize: number,
    origin?: string,
  ): Promise<CacheEntriesPage | null>;
  /** Lazy one-shot fetch of one cache entry's stored response as a full
   *  editor document; `origin` as on `readDomStorageValue`. */
  readCacheEntryDocument(
    tabId: number,
    frameId: number,
    cache: string,
    url: string,
    method: string,
    origin?: string,
  ): Promise<StoreRead<CacheEntryDocument>>;
  /** Read the scope's storage usage against its origin quota; `null`
   *  when neither transport can answer (non-secure context, frame gone). */
  readQuota(tabId: number, frameId: number, origin?: string): Promise<StorageQuota | null>;
  /** Clear one store's site data (DOM storage, IndexedDB, Cache
   *  Storage, service workers — that store's alone) and its host's
   *  cookies; `types` narrows the clear to a subset, absent means all
   *  six. `false` on any failure. */
  clearSiteData(tabId: number, frameId: number, types?: ReadonlyArray<SiteDataType>, origin?: string): Promise<boolean>;
  /** Simulate a custom storage quota for the scope's origin (attached
   *  tabs only); `null` clears the simulation. `false` on any failure —
   *  including a detached tab and a store embedded by another site,
   *  which have no override control. */
  setQuotaOverride(tabId: number, frameId: number, quotaBytes: number | null, origin?: string): Promise<boolean>;
  /** Delete a whole named cache; `false` on any failure. */
  deleteCache(tabId: number, frameId: number, cache: string, origin?: string): Promise<boolean>;
  /** Delete one cache entry by its request URL (+ method, see the read
   *  shape). `origin` as on `writeDomStorage`. */
  deleteCacheEntry(
    tabId: number,
    frameId: number,
    cache: string,
    url: string,
    method: string,
    origin?: string,
  ): Promise<boolean>;
  /**
   * Subscribe to host-pushed storage invalidations of one kind for the
   * tab (fired while the host's CDP tier tracks it; never fired on a
   * fetcher-less or detached host — the poll stays the fallback). The
   * note carries no data: the consumer refetches through the read
   * methods above. Returns an unsubscribe function.
   */
  subscribeStorageInvalidations(tabId: number, kind: StorageInvalidationKind, listener: () => void): () => void;
}

let host: StorageInspectorHost | null = null;

export function setStorageInspectorHost(next: StorageInspectorHost): void {
  host = next;
}

export function getStorageInspectorHost(): StorageInspectorHost | null {
  return host;
}
