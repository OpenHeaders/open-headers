/**
 * updateTabInLeaf's per-kind patch rules over the tab union — foreign
 * fields drop, and a dom-storage-entry `entryKey` patch is an IDENTITY
 * move: id and label re-derive from the new key and the leaf's active
 * pointer follows, so re-opens and row highlights keep matching a
 * renamed entry. A storage document's identity is its store's key: the
 * frame the store is read through is an address a re-open hands over.
 */

import type { RequestLifecycle } from '@openheaders/core/request-lifecycle';
import { emptyEditForm } from '@openheaders/ui/panel/data/cookies/cookie-edit';
import type { EditorLeaf, EditorNode } from '@openheaders/ui/panel/data/editor-groups';
import { adoptTabFrame, insertTabIntoLeaf, makeLeaf, updateTabInLeaf } from '@openheaders/ui/panel/data/editor-groups';
import type { InspectorTab } from '@openheaders/ui/panel/data/inspector-tab';
import {
  buildCacheEntryTab,
  buildCookieDraftTab,
  buildCookieTab,
  buildDomStorageEntryTab,
  buildInspectorTab,
  cacheEntryLabel,
  cacheEntryTabId,
  cookieTabId,
  domStorageEntryTabId,
  isRestorableTab,
  storeAmbiguousTabIds,
  tabIsDirty,
  tabPillLabel,
  tabSearchText,
  tabStoreKey,
  tabTitle,
} from '@openheaders/ui/panel/data/inspector-tab';
import { storageStoreKey, storeKeyParts } from '@openheaders/ui/panel/data/storage/storage-stores';
import {
  type PersistedInspectorTabSession,
  restorableTabSession,
} from '@openheaders/ui/panel/data/use-panel-tool-layout';
import { describe, expect, it } from 'vitest';

const DOM_TAB = buildDomStorageEntryTab({
  storeKey: 'https://openheaders.io',
  frameId: 0,
  area: 'local',
  entryKey: 'oh-theme',
  timestamp: 1_770_000_000_000,
});

const COOKIE_KEY = { name: 'sid', domain: 'openheaders.io', path: '/', secure: true };

const COOKIE_TAB = buildCookieTab({
  cookieKey: COOKIE_KEY,
  scopeUrl: 'https://openheaders.io/',
  timestamp: 1_770_000_000_000,
});

const NEW_COOKIE_FORM = { ...emptyEditForm({ domain: 'openheaders.io', secure: true }), name: 'fresh', value: 'typed' };

const COOKIE_DRAFT_TAB = buildCookieDraftTab({
  nonce: 'n1',
  form: NEW_COOKIE_FORM,
  title: 'Add cookie',
  scopeUrl: 'https://openheaders.io/',
  timestamp: 1_770_000_000_000,
});

const REQUEST_TAB = buildInspectorTab({
  lifecycle: {
    requestId: 'req-1',
    url: 'https://openheaders.io/api/data',
    method: 'GET',
    statusCode: 200,
    startedAtMs: 1_770_000_000_000,
  } as unknown as RequestLifecycle,
  displayId: 1,
});

function leafWith(...tabs: InspectorTab[]): EditorNode {
  return tabs.reduce<EditorNode>((acc, tab) => insertTabIntoLeaf(acc, 'leaf-root', tab), makeLeaf('leaf-root'));
}

describe('updateTabInLeaf over the tab union', () => {
  it('re-keys a dom-storage-entry on an entryKey patch: id, label and active pointer follow', () => {
    const root = leafWith(REQUEST_TAB, DOM_TAB);
    const next = updateTabInLeaf(root, 'leaf-root', DOM_TAB.id, {
      entryKey: 'oh-appearance',
      dirty: false,
    }) as EditorLeaf;

    const renamed = next.tabs.find((t) => t.kind === 'dom-storage-entry');
    expect(renamed).toMatchObject({
      id: domStorageEntryTabId('https://openheaders.io', 'local', 'oh-appearance'),
      label: 'oh-appearance',
      entryKey: 'oh-appearance',
    });
    // The renamed tab was active — the leaf's pointer moves with it.
    expect(next.activeTabId).toBe(domStorageEntryTabId('https://openheaders.io', 'local', 'oh-appearance'));
  });

  it('patches dirty on a dom-storage-entry and reports it through tabIsDirty', () => {
    const root = leafWith(DOM_TAB);
    const next = updateTabInLeaf(root, 'leaf-root', DOM_TAB.id, { dirty: true }) as EditorLeaf;
    expect(next.tabs[0] && tabIsDirty(next.tabs[0])).toBe(true);
  });

  it('re-keys a cookie tab on a cookieKey identity patch: id, label and active pointer follow', () => {
    const root = leafWith(REQUEST_TAB, COOKIE_TAB);
    const movedKey = { name: 'sid2', domain: 'openheaders.io', path: '/', secure: true };
    const next = updateTabInLeaf(root, 'leaf-root', COOKIE_TAB.id, { cookieKey: movedKey, dirty: false }) as EditorLeaf;

    const rekeyed = next.tabs.find((t) => t.kind === 'cookie');
    expect(rekeyed).toMatchObject({
      id: cookieTabId(movedKey),
      label: 'sid2',
      cookieKey: movedKey,
    });
    expect(next.activeTabId).toBe(cookieTabId(movedKey));
  });

  it('a cookieKey patch resolving to the same identity is a no-op', () => {
    const root = leafWith(COOKIE_TAB);
    const next = updateTabInLeaf(root, 'leaf-root', COOKIE_TAB.id, { cookieKey: { ...COOKIE_KEY } });
    expect(next).toBe(root);
  });

  it('a new cookie’s draft is its own tab, named by its form, and holds the form it was opened with', () => {
    expect(COOKIE_DRAFT_TAB).toMatchObject({
      kind: 'cookie',
      id: 'cookie:draft:n1',
      label: 'fresh',
      cookieKey: null,
      handOff: NEW_COOKIE_FORM,
    });
    const unnamed = buildCookieDraftTab({
      nonce: 'n2',
      form: emptyEditForm(),
      title: 'Add cookie',
      scopeUrl: 'https://openheaders.io/',
      timestamp: 1_770_000_000_000,
    });
    expect(unnamed.label).toBe('Add cookie');
    expect(unnamed.id).not.toBe(COOKIE_DRAFT_TAB.id);
    // Its pill, hover title and search text need no jar identity.
    expect(tabPillLabel(COOKIE_DRAFT_TAB)).toBe('fresh');
    expect(tabTitle(COOKIE_DRAFT_TAB)).toBe('fresh');
    expect(tabSearchText(COOKIE_DRAFT_TAB)).toBe('fresh');
  });

  it('a draft’s first save re-keys the tab to the written cookie and sheds the form', () => {
    const root = leafWith(REQUEST_TAB, COOKIE_DRAFT_TAB);
    const writtenKey = { name: 'fresh', domain: 'openheaders.io', path: '/', secure: true };
    const next = updateTabInLeaf(root, 'leaf-root', COOKIE_DRAFT_TAB.id, {
      cookieKey: writtenKey,
      dirty: false,
    }) as EditorLeaf;

    const written = next.tabs.find((t) => t.kind === 'cookie');
    expect(written).toMatchObject({ id: cookieTabId(writtenKey), label: 'fresh', cookieKey: writtenKey, dirty: false });
    expect(written).not.toHaveProperty('handOff');
    expect(next.activeTabId).toBe(cookieTabId(writtenKey));
  });

  it('a save in place sheds an edit’s handed-over form, the tab’s identity unchanged', () => {
    const carried = buildCookieTab({
      cookieKey: COOKIE_KEY,
      scopeUrl: 'https://openheaders.io/',
      handOff: { ...NEW_COOKIE_FORM, name: 'sid', value: 'mid-edit' },
      timestamp: 1_770_000_000_000,
    });
    expect(carried.id).toBe(COOKIE_TAB.id);
    const next = updateTabInLeaf(leafWith(carried), 'leaf-root', carried.id, {
      cookieKey: { ...COOKIE_KEY },
      dirty: false,
    }) as EditorLeaf;
    expect(next.tabs[0]).toMatchObject({ id: COOKIE_TAB.id, cookieKey: COOKIE_KEY });
    expect(next.tabs[0]).not.toHaveProperty('handOff');
  });

  it('drops fields foreign to the tab kind (entryKey on a request tab is a no-op)', () => {
    const root = leafWith(REQUEST_TAB);
    const next = updateTabInLeaf(root, 'leaf-root', REQUEST_TAB.id, { entryKey: 'oh-x' });
    expect(next).toBe(root);
  });

  it('a cache-entry tab is patch-inert — read-only documents carry no view state', () => {
    const root = leafWith(CACHE_TAB);
    expect(updateTabInLeaf(root, 'leaf-root', CACHE_TAB.id, { dirty: true })).toBe(root);
    expect(updateTabInLeaf(root, 'leaf-root', CACHE_TAB.id, { entryKey: 'oh-x' })).toBe(root);
    expect(tabIsDirty(CACHE_TAB)).toBe(false);
  });
});

const CACHE_TAB = buildCacheEntryTab({
  storeKey: 'https://openheaders.io',
  frameId: 0,
  cache: 'oh-assets-v1',
  url: 'https://openheaders.io/assets/logo.gif',
  method: 'GET',
  timestamp: 1_770_000_000_000,
});

describe('cache-entry tab union arm', () => {
  it('derives identity from store + cache + method + url, so re-opens dedupe whatever frame they come through', () => {
    expect(CACHE_TAB.id).toBe(
      cacheEntryTabId('https://openheaders.io', 'oh-assets-v1', 'https://openheaders.io/assets/logo.gif', 'GET'),
    );
    const again = buildCacheEntryTab({
      storeKey: 'https://openheaders.io',
      frameId: 12,
      cache: 'oh-assets-v1',
      url: 'https://openheaders.io/assets/logo.gif',
      method: 'GET',
      timestamp: 1_770_000_000_999,
    });
    expect(again.id).toBe(CACHE_TAB.id);
  });

  it('two stores’ entries of the same names are two documents', () => {
    const embedded = buildCacheEntryTab({
      storeKey: 'https://openheaders.io ^https://docs.openheaders.io',
      frameId: 0,
      cache: 'oh-assets-v1',
      url: 'https://openheaders.io/assets/logo.gif',
      method: 'GET',
      timestamp: 1_770_000_000_999,
    });
    expect(embedded.id).not.toBe(CACHE_TAB.id);
  });

  it('labels with the URL tail: last path segment + query, hostname for roots, raw for unparsable', () => {
    expect(CACHE_TAB.label).toBe('logo.gif');
    expect(cacheEntryLabel('https://openheaders.io/api/data?page=2')).toBe('data?page=2');
    expect(cacheEntryLabel('https://openheaders.io/')).toBe('openheaders.io');
    expect(cacheEntryLabel('not a url')).toBe('not a url');
  });

  it('feeds the per-kind helpers: title, pill label and search haystack', () => {
    expect(tabTitle(CACHE_TAB)).toBe('https://openheaders.io › oh-assets-v1 › https://openheaders.io/assets/logo.gif');
    expect(tabPillLabel(CACHE_TAB)).toBe('logo.gif');
    expect(tabSearchText(CACHE_TAB)).toBe(
      'oh-assets-v1 https://openheaders.io/assets/logo.gif GET https://openheaders.io',
    );
  });
});

describe('a storage document and its store', () => {
  const EMBEDDED_KEY = 'https://openheaders.io ^https://docs.openheaders.io';
  const EMBEDDED_DOM_TAB = buildDomStorageEntryTab({
    storeKey: EMBEDDED_KEY,
    frameId: 7,
    area: 'local',
    entryKey: 'oh-theme',
    timestamp: 1_770_000_000_000,
  });

  it('a store’s key reads back as its origin and the site it is kept apart under', () => {
    expect(storeKeyParts('https://openheaders.io')).toEqual({ origin: 'https://openheaders.io', partitionSite: null });
    expect(storeKeyParts(EMBEDDED_KEY)).toEqual({
      origin: 'https://openheaders.io',
      partitionSite: 'https://docs.openheaders.io',
    });
    // The key a scope is given is the key that reads back.
    const key = storageStoreKey({
      origin: 'https://openheaders.io',
      partition: { topLevelSite: 'https://docs.openheaders.io', crossSite: true },
    });
    expect(storeKeyParts(key)).toEqual(storeKeyParts(EMBEDDED_KEY));
  });

  it('only a storage document has a store', () => {
    expect(tabStoreKey(DOM_TAB)).toBe('https://openheaders.io');
    expect(tabStoreKey(CACHE_TAB)).toBe('https://openheaders.io');
    expect(tabStoreKey(COOKIE_TAB)).toBeNull();
    expect(tabStoreKey(REQUEST_TAB)).toBeNull();
  });

  it('its hover title leads with the store’s origin, and the tab search finds it by its store', () => {
    expect(tabTitle(DOM_TAB)).toBe('https://openheaders.io › localStorage › oh-theme');
    expect(tabTitle(EMBEDDED_DOM_TAB)).toBe('https://openheaders.io › localStorage › oh-theme');
    expect(tabSearchText(EMBEDDED_DOM_TAB)).toBe(`localStorage oh-theme ${EMBEDDED_KEY}`);
  });

  it('two stores’ documents of one key read alike; one store’s documents, a cookie and a request never do', () => {
    expect(storeAmbiguousTabIds([DOM_TAB, EMBEDDED_DOM_TAB, COOKIE_TAB, REQUEST_TAB])).toEqual(
      new Set([DOM_TAB.id, EMBEDDED_DOM_TAB.id]),
    );
    const otherKey = buildDomStorageEntryTab({
      storeKey: EMBEDDED_KEY,
      frameId: 7,
      area: 'local',
      entryKey: 'oh-appearance',
      timestamp: 1_770_000_000_000,
    });
    expect(storeAmbiguousTabIds([DOM_TAB, otherKey, COOKIE_TAB, REQUEST_TAB]).size).toBe(0);
    // A cache entry labelled as an entry is, in another store, is another kind of document.
    const sameLabel = buildCacheEntryTab({
      storeKey: EMBEDDED_KEY,
      frameId: 7,
      cache: 'oh-assets-v1',
      url: 'https://openheaders.io/oh-theme',
      method: 'GET',
      timestamp: 1_770_000_000_000,
    });
    expect(sameLabel.label).toBe(DOM_TAB.label);
    expect(storeAmbiguousTabIds([DOM_TAB, sameLabel]).size).toBe(0);
  });
});

describe('a stored tab session, read back', () => {
  /** A session as storage hands it over: plain data, of whatever build wrote it. */
  function stored(tabs: readonly object[], activeTabId: string | null): PersistedInspectorTabSession {
    return JSON.parse(JSON.stringify({ tabs, activeTabId, sessionToken: 'session-1' }));
  }
  /** A storage document as a build wrote it before a store’s key was its identity. */
  const { storeKey: _store, ...FRAME_KEYED_ENTRY } = { ...DOM_TAB, id: 'dom:0:local:oh-theme' };
  const { storeKey: _cacheStore, ...FRAME_KEYED_CACHE_ENTRY } = { ...CACHE_TAB, id: 'cacheentry:0:oh-assets-v1:GET:x' };

  it('keeps every tab of today’s shape, and the session’s own identity when none is dropped', () => {
    const session = stored([DOM_TAB, CACHE_TAB, COOKIE_TAB, REQUEST_TAB], DOM_TAB.id);
    expect(session.tabs.every(isRestorableTab)).toBe(true);
    expect(restorableTabSession(session)).toBe(session);
  });

  it('drops a storage document that names a frame and no store; the rest and the session’s token stay', () => {
    const session = stored([FRAME_KEYED_ENTRY, COOKIE_TAB, FRAME_KEYED_CACHE_ENTRY, DOM_TAB], 'dom:0:local:oh-theme');
    const restored = restorableTabSession(session);
    expect(restored.tabs.map((tab) => tab.id)).toEqual([COOKIE_TAB.id, DOM_TAB.id]);
    expect(restored.sessionToken).toBe('session-1');
  });
});

describe('adoptTabFrame — a storage document re-opened from its row', () => {
  it('hands the open tab the frame its store is read through now, keeping its identity, draft mark and place', () => {
    const dirty = { ...DOM_TAB, dirty: true };
    const next = adoptTabFrame(leafWith(dirty, COOKIE_TAB), 'leaf-root', DOM_TAB.id, 31) as EditorLeaf;
    expect(next.tabs[0]).toEqual({ ...dirty, frameId: 31 });
    expect(next.tabs[0].id).toBe(DOM_TAB.id);
    expect(next.tabs[1]).toBe(COOKIE_TAB);
  });

  it('keeps the tree as it is when the frame is the one the tab already holds', () => {
    const root = leafWith(DOM_TAB);
    expect(adoptTabFrame(root, 'leaf-root', DOM_TAB.id, 0)).toBe(root);
  });

  it('leaves a tab with no frame alone: a cookie, a request', () => {
    const root = leafWith(COOKIE_TAB, REQUEST_TAB);
    expect(adoptTabFrame(root, 'leaf-root', COOKIE_TAB.id, 31)).toBe(root);
    expect(adoptTabFrame(root, 'leaf-root', REQUEST_TAB.id, 31)).toBe(root);
    expect(adoptTabFrame(root, 'leaf-root', 'no-such-tab', 31)).toBe(root);
  });
});
