/**
 * Storage → SearchDoc enumeration.
 *
 * Search's Storage source covers what the Storage tool window lists for
 * the inspected tab: every store of the page — its own and its frames'
 * — and every host whose cookies concern it. Per store: DOM storage
 * entries (both areas), IndexedDB record previews (first page per
 * object store) and Cache Storage entry lists; over the hosts: one
 * cookie list. Each section of each store becomes one flat doc — one
 * entry per line — so a match's line number is the entry's position,
 * and the target's parallel `rowKeys` array gives the matched entry's
 * addressable identity so a click can open THAT row's document, not
 * just reveal the section. A store's doc names its store, so two
 * stores' entries of one key are two results and each jump lands in
 * its own.
 *
 * Values ride the same preview caps the Storage grids use (clipped DOM
 * values, host-side record previews, request-metadata-only cache
 * entries) — search v1 deliberately opens no new data planes.
 *
 * Version tokens are the docs' own text: the jar/DOM/IDB reads mint
 * fresh objects per RPC, so reference identity can't dedupe them, but
 * equal text `Object.is`-compares true and skips the worker re-ship.
 */

import { hostNavigation } from '@openheaders/core/navigation';
import { cookieHostRoster, jarUrlOrigin } from '../cookies/cookie-hosts';
import { fetchSiteJarCookiesOnce, jarCookieRowKey } from '../cookies/cookie-jar-cache';
import { type HostSiteJar, unionSiteJars } from '../cookies/site-jar-union';
import type { DomStorageArea, StorageInspectorHost, StorageScope } from '../storage/storage-inspector-host';
import { getStorageInspectorHost } from '../storage/storage-inspector-host';
import { type StorageStore, storageStoreRoster } from '../storage/storage-stores';
import type { SearchDoc, SearchDocInput, StorageSearchReveal } from './search-doc';

/** First-page caps per container — matches the grids' preview reads. */
const IDB_RECORDS_PAGE = 50;
const CACHE_ENTRIES_PAGE = 100;

const NO_ORIGINS: readonly string[] = [];
const DOM_AREAS: readonly DomStorageArea[] = ['local', 'session'];

/** One enumerated row: its searchable line + its addressable identity
 *  (see `SearchTarget`'s `rowKeys` contract for the per-kind format). */
interface StorageDocLine {
  line: string;
  rowKey: string;
}

/** Where a doc's rows live, as its result group says it. */
interface StorageDocPlace {
  origin: string;
  partitionSite?: string;
}

/** The cookies of several hosts are one doc: no one place to name. */
const SEVERAL_HOSTS: StorageDocPlace = { origin: '' };

function storePlace(store: StorageStore): StorageDocPlace {
  return store.partitioned
    ? { origin: store.label, partitionSite: store.scope.partition?.topLevelSite ?? '' }
    : { origin: store.label };
}

function storageDoc(
  docId: string,
  filename: string,
  place: StorageDocPlace,
  reveal: StorageSearchReveal,
  sectionName: string,
  lines: ReadonlyArray<StorageDocLine>,
  rowOrigins?: ReadonlyArray<string>,
): SearchDocInput {
  const text = lines.map((l) => l.line).join('\n');
  const doc: SearchDoc = {
    docId,
    source: 'storage',
    target: {
      kind: 'storage',
      reveal,
      rowKeys: lines.map((l) => l.rowKey),
      ...(rowOrigins !== undefined ? { rowOrigins } : {}),
    },
    displayId: null,
    filename,
    ...place,
    timestamp: 0,
    sections: [{ name: sectionName, text }],
  };
  return { docId, source: 'storage', version: text, build: () => doc };
}

const DOM_AREA_LABEL: Record<DomStorageArea, string> = {
  local: 'Local storage',
  session: 'Session storage',
};

/** One store's docs, kept by section so the whole run lists a section's
 *  stores together. */
interface StoreDocs {
  dom: Record<DomStorageArea, SearchDocInput | null>;
  idb: SearchDocInput[];
  caches: SearchDocInput[];
}

async function readDomDoc(
  host: StorageInspectorHost,
  tabId: number,
  store: StorageStore,
  area: DomStorageArea,
): Promise<SearchDocInput | null> {
  const snapshot = await host.readDomStorage(tabId, store.scope.frameId, area, store.scope.origin);
  if (!snapshot || snapshot.entries.length === 0) return null;
  return storageDoc(
    `st:dom:${area}:${store.key}`,
    DOM_AREA_LABEL[area],
    storePlace(store),
    { kind: 'dom', area, storeKey: store.key },
    'Entries',
    snapshot.entries.map((e) => ({ line: `${e.key}: ${e.value}`, rowKey: e.key })),
  );
}

async function readIdbDocs(host: StorageInspectorHost, tabId: number, store: StorageStore): Promise<SearchDocInput[]> {
  const { frameId, origin } = store.scope;
  const databases = await host.listIndexedDb(tabId, frameId, origin);
  if (!databases) return [];
  const reads = databases.flatMap((db) =>
    db.objectStores.map(async (objectStore) => {
      const page = await host.readIndexedDbRecords(
        tabId,
        frameId,
        db.name,
        objectStore.name,
        0,
        IDB_RECORDS_PAGE,
        undefined,
        origin,
      );
      if (!page || page.records.length === 0) return null;
      return storageDoc(
        `st:idb:${store.key}:${db.name}/${objectStore.name}`,
        `${db.name} › ${objectStore.name}`,
        storePlace(store),
        { kind: 'idb', database: db.name, store: objectStore.name, storeKey: store.key },
        'Records',
        page.records.map((r) => ({
          line: `${r.primaryKeyPreview}: ${r.valuePreview}`,
          rowKey: r.primaryKeyWire ?? '',
        })),
      );
    }),
  );
  return (await Promise.all(reads)).filter((doc) => doc !== null);
}

async function readCacheDocs(
  host: StorageInspectorHost,
  tabId: number,
  store: StorageStore,
): Promise<SearchDocInput[]> {
  const { frameId, origin } = store.scope;
  const caches = await host.listCaches(tabId, frameId, origin);
  if (!caches) return [];
  const reads = caches.map(async (cache) => {
    const page = await host.readCacheEntries(tabId, frameId, cache.name, 0, CACHE_ENTRIES_PAGE, origin);
    if (!page || page.entries.length === 0) return null;
    return storageDoc(
      `st:cache:${store.key}:${cache.name}`,
      cache.name,
      storePlace(store),
      { kind: 'cache', cache: cache.name, storeKey: store.key },
      'Entries',
      page.entries.map((e) => ({
        line: `${e.method} ${e.url}${e.headersPreview ? ` ${e.headersPreview}` : ''}`,
        rowKey: `${e.method} ${e.url}`,
      })),
    );
  });
  return (await Promise.all(reads)).filter((doc) => doc !== null);
}

async function readStoreDocs(host: StorageInspectorHost, tabId: number, store: StorageStore): Promise<StoreDocs> {
  const [local, session, idb, caches] = await Promise.all([
    readDomDoc(host, tabId, store, 'local'),
    readDomDoc(host, tabId, store, 'session'),
    readIdbDocs(host, tabId, store),
    readCacheDocs(host, tabId, store),
  ]);
  return { dom: { local, session }, idb, caches };
}

/** The cookies of every host the Cookies section lists, as its one
 *  list: a cookie several hosts share is one line. */
async function readCookiesDoc(
  scopes: readonly StorageScope[],
  requestOrigins: readonly string[],
): Promise<SearchDocInput | null> {
  const hosts = cookieHostRoster(scopes, requestOrigins);
  const read = await Promise.all(hosts.map((host) => fetchSiteJarCookiesOnce(host.url)));
  const jars: HostSiteJar[] = [];
  hosts.forEach((host, i) => {
    const cookies = read[i];
    if (cookies) jars.push({ url: host.url, cookies });
  });
  const cookies = unionSiteJars(jars);
  if (cookies.length === 0) return null;
  return storageDoc(
    'st:cookies',
    'Cookies',
    SEVERAL_HOSTS,
    { kind: 'cookies' },
    'Cookies',
    cookies.map((c) => ({ line: `${c.name}=${c.value} ${c.domain}${c.path}`, rowKey: jarCookieRowKey(c) })),
    cookies.map((c) => jarUrlOrigin(c.scopeUrl) ?? ''),
  );
}

/**
 * Enumerate the storage docs for the inspected tab, in the Storage
 * window's own order of sections, each section's stores in the page's
 * order. Resolves `[]` when the host seam or the tab is unavailable —
 * search degrades to the other sources, never throws.
 *
 * @param requestOrigins the origins the page's requests reached — hosts
 *   whose cookies the Cookies section lists beside the frames'
 */
export async function enumerateStorageDocs(requestOrigins: readonly string[] = NO_ORIGINS): Promise<SearchDocInput[]> {
  const host = getStorageInspectorHost();
  const tabId = hostNavigation.inspectedTabId();
  if (!host || tabId == null) return [];

  const scopes = await host.listScopes(tabId);
  if (!scopes || scopes.length === 0) return [];

  const [stores, cookies] = await Promise.all([
    Promise.all(storageStoreRoster(scopes).map((store) => readStoreDocs(host, tabId, store))),
    readCookiesDoc(scopes, requestOrigins),
  ]);

  return [
    ...DOM_AREAS.flatMap((area) => stores.map((docs) => docs.dom[area]).filter((doc) => doc !== null)),
    ...(cookies !== null ? [cookies] : []),
    ...stores.flatMap((docs) => docs.idb),
    ...stores.flatMap((docs) => docs.caches),
  ];
}
