/**
 * Search source-doc providers — the Console projection and the Storage
 * enumeration that feed the search engine's non-network sources.
 *
 * Console: one doc, one message per line, version token = the doc text
 * (append-only buffer ⇒ equal text skips the worker re-ship).
 * Storage: every store of the page over the host seam — DOM areas,
 * IndexedDB record previews, Cache Storage entry lists, each doc naming
 * its store — and one cookie list over the page's cookie hosts,
 * degrading to [] when the seam or tab is unavailable.
 */

import type { ConsoleEntry } from '@openheaders/core/console-stream';
import { type HostNavigation, setHostNavigation } from '@openheaders/core/navigation';
import {
  __resetCookieJarCacheForTests,
  jarCookieRowKey,
  type SiteJarCookie,
  setSiteCookieJarFetcher,
} from '@openheaders/ui/panel/data/cookies/cookie-jar-cache';
import { consoleDocInputs } from '@openheaders/ui/panel/data/search/console-search-docs';
import { enumerateStorageDocs } from '@openheaders/ui/panel/data/search/storage-search-docs';
import type { StorageInspectorHost, StorageScope } from '@openheaders/ui/panel/data/storage/storage-inspector-host';
import { setStorageInspectorHost } from '@openheaders/ui/panel/data/storage/storage-inspector-host';
import { afterEach, describe, expect, it } from 'vitest';

function consoleEntry(overrides: Partial<ConsoleEntry> = {}): ConsoleEntry {
  return {
    source: 'console-api',
    level: 'log',
    args: [{ type: 'string', text: 'hello world' }],
    timestamp: 1000,
    ...overrides,
  };
}

describe('consoleDocInputs', () => {
  it('returns no docs for an empty buffer', () => {
    expect(consoleDocInputs([])).toEqual([]);
  });

  it('projects one doc with one message per line, level and location included', () => {
    const inputs = consoleDocInputs([
      consoleEntry({ args: [{ type: 'string', text: 'boot ok' }] }),
      consoleEntry({
        level: 'error',
        args: [{ type: 'string', text: 'fetch failed' }],
        url: 'https://openheaders.io/app.js',
        lineNumber: 41,
        timestamp: 2000,
      }),
    ]);
    expect(inputs).toHaveLength(1);
    const doc = inputs[0].build();
    expect(doc.source).toBe('console');
    expect(doc.target).toEqual({ kind: 'console' });
    expect(doc.sections).toHaveLength(1);
    expect(doc.sections[0].text.split('\n')).toEqual([
      '[log] boot ok',
      '[error] fetch failed @ https://openheaders.io/app.js:42',
    ]);
    expect(doc.timestamp).toBe(2000);
  });

  it('mints Object.is-equal version tokens for identical buffers', () => {
    const entries = [consoleEntry()];
    const a = consoleDocInputs(entries)[0];
    const b = consoleDocInputs([...entries])[0];
    expect(Object.is(a.version, b.version)).toBe(true);
  });
});

const PAGE = 'https://openheaders.io';
const ADS = 'https://ads.openheaders.io';
const EMBEDDED = `${PAGE} ^https://docs.openheaders.io`;

const PAGE_SCOPE: StorageScope = { frameId: 0, origin: PAGE, url: `${PAGE}/`, isMainFrame: true };
const ADS_SCOPE: StorageScope = { frameId: 7, origin: ADS, url: `${ADS}/`, isMainFrame: false };
/** The page's own origin again, inside another site's frame: a store apart. */
const EMBEDDED_SCOPE: StorageScope = {
  frameId: 9,
  origin: PAGE,
  url: `${PAGE}/widget`,
  isMainFrame: false,
  partition: { topLevelSite: 'https://docs.openheaders.io', crossSite: true },
};

/** A host whose page frame alone holds anything, unless `local` says
 *  what each frame's Local storage holds. */
function makeStorageHost(
  scopes: StorageScope[] = [PAGE_SCOPE, ADS_SCOPE],
  local: Record<number, Record<string, string>> = { 0: { theme: 'dark' } },
): StorageInspectorHost {
  const holdsMore = (frameId: number): boolean => frameId === 0;
  return {
    listScopes: async () => scopes,
    readDomStorage: async (_tab, frameId, area) => ({
      entries:
        area === 'local'
          ? Object.entries(local[frameId] ?? {}).map(([key, value]) => ({ key, value, valueLength: value.length }))
          : [],
      truncated: false,
    }),
    readDomStorageValue: async () => ({ reached: false }),
    writeDomStorage: async () => false,
    renameDomStorage: async () => ({ ok: false }),
    removeDomStorage: async () => false,
    clearDomStorage: async () => false,
    listIndexedDb: async (_tab, frameId) =>
      holdsMore(frameId)
        ? [
            {
              name: 'app-db',
              version: 1,
              objectStores: [{ name: 'sessions', autoIncrement: false, indexNames: [] }],
            },
          ]
        : [],
    readIndexedDbRecords: async () => ({
      records: [
        { keyPreview: '"s1"', primaryKeyPreview: '"s1"', primaryKeyWire: 'w:"s1"', valuePreview: '{token: "abc"}' },
      ],
      truncated: false,
    }),
    readIndexedDbRecordDocument: async () => ({ reached: false }),
    writeIndexedDbRecord: async () => ({ ok: false }),
    deleteIndexedDbRecord: async () => false,
    clearIndexedDbStore: async () => false,
    deleteIndexedDbDatabase: async () => false,
    listCaches: async (_tab, frameId) => (holdsMore(frameId) ? [{ name: 'v1-assets' }] : []),
    readCacheEntries: async () => ({
      entries: [{ url: 'https://openheaders.io/logo.svg', method: 'GET' }],
      truncated: false,
    }),
    readCacheEntryDocument: async () => ({ reached: false }),
    readQuota: async () => null,
    clearSiteData: async () => false,
    setQuotaOverride: async () => false,
    deleteCache: async () => false,
    deleteCacheEntry: async () => false,
    subscribeStorageInvalidations: () => () => {},
  };
}

function makeNavigation(inspectedTab: number | null): HostNavigation {
  return {
    switchViewMode: async () => ({ opened: false }),
    currentWindowId: async () => undefined,
    activeTabUrl: async () => undefined,
    openUrl: () => {},
    openShortcutSettings: () => {},
    getActiveTab: async () => null,
    observeActiveTabContext: () => () => {},
    inspectedTabId: () => inspectedTab,
    reloadInspectedTab: () => {},
    getInspectedHar: async () => null,
    openResource: () => {},
  };
}

describe('enumerateStorageDocs', () => {
  afterEach(() => {
    setHostNavigation(makeNavigation(null));
    setSiteCookieJarFetcher(null);
    __resetCookieJarCacheForTests();
  });

  it('resolves [] when no tab is inspected', async () => {
    setStorageInspectorHost(makeStorageHost());
    setHostNavigation(makeNavigation(null));
    expect(await enumerateStorageDocs()).toEqual([]);
  });

  it('enumerates the page’s DOM storage, cookies, IndexedDB and Cache Storage docs, each naming its store', async () => {
    setStorageInspectorHost(makeStorageHost());
    setHostNavigation(makeNavigation(12));
    const cookie: SiteJarCookie = {
      name: 'session',
      value: 'abc123',
      domain: 'openheaders.io',
      path: '/',
      hostOnly: true,
      httpOnly: true,
      secure: true,
      session: true,
      sendable: true,
    };
    setSiteCookieJarFetcher(async () => [cookie]);

    const inputs = await enumerateStorageDocs();
    const byId = new Map(inputs.map((i) => [i.docId, i.build()]));

    // The Storage window's own order of sections.
    expect(inputs.map((i) => i.docId)).toEqual([
      `st:dom:local:${PAGE}`,
      'st:cookies',
      `st:idb:${PAGE}:app-db/sessions`,
      `st:cache:${PAGE}:v1-assets`,
    ]);

    const local = byId.get(`st:dom:local:${PAGE}`);
    expect(local?.sections[0].text).toBe('theme: dark');
    expect(local?.origin).toBe(PAGE);
    expect(local?.target).toEqual({
      kind: 'storage',
      reveal: { kind: 'dom', area: 'local', storeKey: PAGE },
      rowKeys: ['theme'],
    });

    expect(byId.get('st:cookies')?.sections[0].text).toBe('session=abc123 openheaders.io/');
    expect(byId.get('st:cookies')?.target).toEqual({
      kind: 'storage',
      reveal: { kind: 'cookies' },
      rowKeys: [jarCookieRowKey(cookie)],
      rowOrigins: [PAGE],
    });

    expect(byId.get(`st:idb:${PAGE}:app-db/sessions`)?.sections[0].text).toBe('"s1": {token: "abc"}');
    expect(byId.get(`st:idb:${PAGE}:app-db/sessions`)?.target).toEqual({
      kind: 'storage',
      reveal: { kind: 'idb', database: 'app-db', store: 'sessions', storeKey: PAGE },
      rowKeys: ['w:"s1"'],
    });

    expect(byId.get(`st:cache:${PAGE}:v1-assets`)?.sections[0].text).toBe('GET https://openheaders.io/logo.svg');
    expect(byId.get(`st:cache:${PAGE}:v1-assets`)?.target).toEqual({
      kind: 'storage',
      reveal: { kind: 'cache', cache: 'v1-assets', storeKey: PAGE },
      rowKeys: ['GET https://openheaders.io/logo.svg'],
    });

    // Empty session storage yielded no doc; every doc is a storage doc.
    expect(inputs.every((i) => i.source === 'storage')).toBe(true);
  });

  it('reads every store: one key in three stores is three docs, each read through and naming its own', async () => {
    const host = makeStorageHost([PAGE_SCOPE, ADS_SCOPE, EMBEDDED_SCOPE], {
      0: { token: 'page-token' },
      7: { token: 'ads-token' },
      9: { token: 'embedded-token' },
    });
    setStorageInspectorHost(host);
    setHostNavigation(makeNavigation(12));

    const docs = (await enumerateStorageDocs()).map((i) => i.build()).filter((doc) => doc.filename === 'Local storage');

    expect(docs.map((doc) => doc.docId)).toEqual([
      `st:dom:local:${PAGE}`,
      `st:dom:local:${ADS}`,
      `st:dom:local:${EMBEDDED}`,
    ]);
    expect(docs.map((doc) => doc.sections[0].text)).toEqual([
      'token: page-token',
      'token: ads-token',
      'token: embedded-token',
    ]);
    expect(docs.map((doc) => doc.target)).toEqual([
      { kind: 'storage', reveal: { kind: 'dom', area: 'local', storeKey: PAGE }, rowKeys: ['token'] },
      { kind: 'storage', reveal: { kind: 'dom', area: 'local', storeKey: ADS }, rowKeys: ['token'] },
      { kind: 'storage', reveal: { kind: 'dom', area: 'local', storeKey: EMBEDDED }, rowKeys: ['token'] },
    ]);
    // A result says its store as a Storage row does: the origin, and the
    // site a store kept apart sits under.
    expect(docs.map((doc) => [doc.origin, doc.partitionSite])).toEqual([
      [PAGE, undefined],
      [ADS, undefined],
      [PAGE, 'https://docs.openheaders.io'],
    ]);
  });

  it('lists the cookies of every host the Cookies section lists as one doc, each line keeping its host', async () => {
    setStorageInspectorHost(makeStorageHost());
    setHostNavigation(makeNavigation(12));
    const base = { path: '/', hostOnly: true, httpOnly: true, secure: true, session: true, sendable: true };
    const shared: SiteJarCookie = { ...base, name: 'sid', value: 'one', domain: '.openheaders.io', hostOnly: false };
    const ads: SiteJarCookie = { ...base, name: 'campaign', value: 'spring', domain: 'ads.openheaders.io' };
    const api: SiteJarCookie = { ...base, name: 'api_token', value: 'k1', domain: 'api.openheaders.io' };
    setSiteCookieJarFetcher(async (url) =>
      url.startsWith(ADS) ? [shared, ads] : url.startsWith('https://api.openheaders.io') ? [shared, api] : [shared],
    );

    // The page's frames, and a host its requests reached.
    const inputs = await enumerateStorageDocs(['https://api.openheaders.io']);
    const cookies = inputs.find((i) => i.docId === 'st:cookies')?.build();

    expect(cookies?.origin).toBe('');
    // A cookie several hosts share is one line.
    expect(cookies?.sections[0].text.split('\n')).toEqual([
      'sid=one .openheaders.io/',
      'campaign=spring ads.openheaders.io/',
      'api_token=k1 api.openheaders.io/',
    ]);
    expect(cookies?.target).toEqual({
      kind: 'storage',
      reveal: { kind: 'cookies' },
      rowKeys: [jarCookieRowKey(shared), jarCookieRowKey(ads), jarCookieRowKey(api)],
      rowOrigins: [PAGE, ADS, 'https://api.openheaders.io'],
    });
  });
});
