import { afterEach, beforeEach, describe, expect, it, type vi } from 'vitest';
import {
  __resetStorageCdpAccessForTests,
  registerStorageCdpAccess,
  type StorageCdpAccess,
} from '@/background/modules/storage-inspector/cdp-tier';
import { listStorageScopes } from '@/background/modules/storage-inspector/scopes';
import {
  clearDomStorage,
  clearDomStorageInPage,
  DOM_STORAGE_FULL_VALUE_MAX,
  DOM_STORAGE_MAX_ENTRIES,
  DOM_STORAGE_VALUE_PREVIEW_MAX,
  getDomStorageEntries,
  getDomStorageValue,
  readDomStorageInPage,
  readDomStorageValueInPage,
  removeDomStorageInPage,
  removeDomStorageItem,
  renameDomStorageInPage,
  renameDomStorageItem,
  setDomStorageItem,
  writeDomStorageInPage,
} from '@/background/modules/storage-inspector/standard-plane';

const getAllFramesSpy = (): ReturnType<typeof vi.fn> =>
  chrome.webNavigation.getAllFrames as unknown as ReturnType<typeof vi.fn>;
const executeScriptSpy = (): ReturnType<typeof vi.fn> =>
  chrome.scripting.executeScript as unknown as ReturnType<typeof vi.fn>;
const getPartitionKeySpy = (): ReturnType<typeof vi.fn> =>
  chrome.cookies.getPartitionKey as unknown as ReturnType<typeof vi.fn>;

/** The browser's word on a frame: the page's site, and whether the frame is embedded by another site. */
function partitionAnswers(crossSiteFrames: number[]) {
  getPartitionKeySpy().mockImplementation(({ frameId }: { frameId: number }) =>
    Promise.resolve({
      partitionKey: { topLevelSite: 'https://openheaders.io', hasCrossSiteAncestor: crossSiteFrames.includes(frameId) },
    }),
  );
}

function frame(overrides: Partial<chrome.webNavigation.GetAllFrameResultDetails>) {
  return {
    frameId: 0,
    parentFrameId: -1,
    processId: 1,
    url: 'https://openheaders.io/',
    documentId: 'doc',
    documentLifecycle: 'active',
    errorOccurred: false,
    frameType: 'outermost_frame',
    ...overrides,
  } as chrome.webNavigation.GetAllFrameResultDetails;
}

beforeEach(() => {
  getAllFramesSpy().mockReset();
  executeScriptSpy().mockReset();
  getPartitionKeySpy().mockReset();
  getPartitionKeySpy().mockResolvedValue({ partitionKey: {} });
});

afterEach(() => {
  __resetStorageCdpAccessForTests();
});

describe('listStorageScopes', () => {
  it('collapses same-origin frames and puts the main frame first', async () => {
    getAllFramesSpy().mockResolvedValue([
      frame({ frameId: 3, url: 'https://cdn.openheaders.io/embed', frameType: 'sub_frame' }),
      frame({ frameId: 0, url: 'https://app.openheaders.io/dashboard' }),
      frame({ frameId: 7, url: 'https://app.openheaders.io/inner', frameType: 'sub_frame' }),
    ]);

    const { scopes } = await listStorageScopes(42);
    expect(scopes).not.toBeNull();
    expect(scopes?.map((s) => s.origin)).toEqual(['https://app.openheaders.io', 'https://cdn.openheaders.io']);
    // Same-origin sub-frame collapsed into the main-frame scope.
    expect(scopes?.[0]).toMatchObject({ frameId: 0, isMainFrame: true });
    expect(scopes?.[1]).toMatchObject({ frameId: 3, isMainFrame: false });
  });

  it('keeps the lowest frameId as the injection target for an iframe-only origin', async () => {
    getAllFramesSpy().mockResolvedValue([
      frame({ frameId: 0, url: 'https://openheaders.io/' }),
      frame({ frameId: 9, url: 'https://embed.openheaders.io/b', frameType: 'sub_frame' }),
      frame({ frameId: 4, url: 'https://embed.openheaders.io/a', frameType: 'sub_frame' }),
    ]);

    const { scopes } = await listStorageScopes(42);
    expect(scopes?.find((s) => s.origin === 'https://embed.openheaders.io')?.frameId).toBe(4);
  });

  it('drops non-http(s), errored, and unparsable frames', async () => {
    getAllFramesSpy().mockResolvedValue([
      frame({ frameId: 0, url: 'https://openheaders.io/' }),
      frame({ frameId: 1, url: 'about:blank', frameType: 'sub_frame' }),
      frame({ frameId: 2, url: 'chrome-extension://abc/page.html', frameType: 'sub_frame' }),
      frame({ frameId: 3, url: 'blob:https://openheaders.io/xyz', frameType: 'sub_frame' }),
      frame({ frameId: 4, url: 'https://dead.openheaders.io/', errorOccurred: true, frameType: 'sub_frame' }),
      frame({ frameId: 5, url: 'not a url', frameType: 'sub_frame' }),
    ]);

    const { scopes } = await listStorageScopes(42);
    expect(scopes?.map((s) => s.origin)).toEqual(['https://openheaders.io']);
  });

  it('returns null when frame enumeration fails', async () => {
    getAllFramesSpy().mockRejectedValue(new Error('no such tab'));
    expect((await listStorageScopes(42)).scopes).toBeNull();
  });

  it('asks every frame its origin at once and the browser where each frame’s stores are', async () => {
    getAllFramesSpy().mockResolvedValue([
      frame({ frameId: 0, url: 'https://app.openheaders.io/' }),
      frame({ frameId: 5, url: 'https://widgets.openheaders.dev/embed', frameType: 'sub_frame' }),
      frame({ frameId: 6, url: 'https://box.openheaders.io/', frameType: 'sub_frame' }),
      frame({ frameId: 8, url: 'https://app.openheaders.io/nested', frameType: 'sub_frame' }),
    ]);
    executeScriptSpy().mockResolvedValue([
      { frameId: 0, result: 'https://app.openheaders.io' },
      { frameId: 5, result: 'https://widgets.openheaders.dev' },
      { frameId: 6, result: 'null' },
      { frameId: 8, result: 'https://app.openheaders.io' },
    ]);
    partitionAnswers([5, 6, 8]);

    const { scopes } = await listStorageScopes(42);

    expect(executeScriptSpy()).toHaveBeenCalledTimes(1);
    expect(executeScriptSpy().mock.calls[0][0].target).toEqual({ tabId: 42, allFrames: true });
    expect(getPartitionKeySpy().mock.calls.map(([details]) => details)).toEqual([
      { tabId: 42, frameId: 0 },
      { tabId: 42, frameId: 5 },
      { tabId: 42, frameId: 6 },
      { tabId: 42, frameId: 8 },
    ]);
    // The sandboxed frame holds no store; the nested frame of the page's
    // own origin holds one of its own.
    expect(scopes?.map((s) => [s.frameId, s.origin, s.partition])).toEqual([
      [0, 'https://app.openheaders.io', { topLevelSite: 'https://openheaders.io', crossSite: false }],
      [8, 'https://app.openheaders.io', { topLevelSite: 'https://openheaders.io', crossSite: true }],
      [5, 'https://widgets.openheaders.dev', { topLevelSite: 'https://openheaders.io', crossSite: true }],
    ]);
  });

  it('lists a page that refuses scripts by its frames’ addresses', async () => {
    getAllFramesSpy().mockResolvedValue([
      frame({ frameId: 0, url: 'https://openheaders.io/' }),
      frame({ frameId: 3, url: 'https://cdn.openheaders.io/embed', frameType: 'sub_frame' }),
    ]);
    executeScriptSpy().mockRejectedValue(new Error('Cannot access contents of the page'));

    const { scopes } = await listStorageScopes(42);
    expect(scopes?.map((s) => s.origin)).toEqual(['https://openheaders.io', 'https://cdn.openheaders.io']);
  });

  it('counts frames of one origin as one store on a browser that does not say where stores are', async () => {
    getAllFramesSpy().mockResolvedValue([
      frame({ frameId: 0, url: 'https://openheaders.io/' }),
      frame({ frameId: 8, url: 'https://openheaders.io/nested', frameType: 'sub_frame' }),
    ]);
    getPartitionKeySpy().mockRejectedValue(new Error('not supported'));

    const { scopes } = await listStorageScopes(42);
    expect(scopes).toHaveLength(1);
    expect(scopes?.[0].partition).toBeUndefined();
  });
});

describe('readDomStorageInPage (injected reader)', () => {
  function fakeStorage(items: Record<string, string>): Storage {
    const keys = Object.keys(items);
    return {
      length: keys.length,
      key: (i: number) => keys[i] ?? null,
      getItem: (k: string) => items[k] ?? null,
    } as Storage;
  }

  // Manual window stub — `vi.unstubAllGlobals()` would also tear down the
  // `chrome` global the suite setup stubbed for every other test here.
  function withWindowStorage(local: Storage, run: () => void): void {
    const g = globalThis as { window?: unknown };
    const prev = g.window;
    g.window = { localStorage: local, sessionStorage: fakeStorage({}) };
    try {
      run();
    } finally {
      if (prev === undefined) delete g.window;
      else g.window = prev;
    }
  }

  it('reads entries and reports full value lengths without clipping small values', () => {
    withWindowStorage(fakeStorage({ theme: 'dark', token: 'abc' }), () => {
      const res = readDomStorageInPage('local', 100, 100);
      expect(res.truncated).toBe(false);
      expect(res.entries).toEqual([
        { key: 'theme', value: 'dark', valueLength: 4 },
        { key: 'token', value: 'abc', valueLength: 3 },
      ]);
    });
  });

  it('clips oversized values and flags them, keeping the full length', () => {
    withWindowStorage(fakeStorage({ big: 'x'.repeat(50) }), () => {
      const res = readDomStorageInPage('local', 100, 10);
      expect(res.entries?.[0]).toMatchObject({ key: 'big', value: 'x'.repeat(10), valueLength: 50, clipped: true });
    });
  });

  it('truncates past the entry cap', () => {
    withWindowStorage(fakeStorage({ a: '1', b: '2', c: '3' }), () => {
      const res = readDomStorageInPage('local', 2, 100);
      expect(res.entries).toHaveLength(2);
      expect(res.truncated).toBe(true);
    });
  });

  it('answers for the store named alone — a frame of another origin has no entries to give', () => {
    withWindowStorage(fakeStorage({ token: 'of-this-frame' }), () => {
      const own = [{ key: 'token', value: 'of-this-frame', valueLength: 13 }];
      expect(readDomStorageInPage('local', 100, 100, self.origin).entries).toEqual(own);
      expect(readDomStorageInPage('local', 100, 100, null).entries).toEqual(own);
      expect(readDomStorageInPage('local', 100, 100, 'https://auth.openheaders.io')).toEqual({
        entries: null,
        truncated: false,
      });
    });
  });
});

describe('storage-key stamping (CDP tier)', () => {
  const FRAMES = [
    frame({ frameId: 0, url: 'https://app.openheaders.io/dashboard' }),
    frame({ frameId: 3, url: 'https://cdn.openheaders.io/embed', frameType: 'sub_frame' }),
  ];
  const TREE = {
    frameTree: {
      frame: { id: 'F-MAIN', url: 'https://app.openheaders.io/dashboard' },
      childFrames: [{ frame: { id: 'F-CDN', url: 'https://cdn.openheaders.io/embed' } }],
    },
  };
  const KEYS: Record<string, string> = {
    'F-MAIN': 'https://app.openheaders.io/',
    'F-CDN': 'https://cdn.openheaders.io/^0https://app.openheaders.io',
  };

  function fakeAccess(overrides: Partial<StorageCdpAccess> = {}): StorageCdpAccess {
    return {
      isAttached: () => true,
      send: (_tabId, method, params) => {
        if (method === 'Page.getFrameTree') return Promise.resolve(TREE);
        if (method === 'Storage.getStorageKey') {
          return Promise.resolve({ storageKey: KEYS[params?.frameId as string] });
        }
        if (method.startsWith('Storage.track')) return Promise.resolve({});
        return Promise.reject(new Error(`unexpected ${method}`));
      },
      subscribeStorageUpdated: () => () => {},
      onDetach: () => () => {},
      ...overrides,
    };
  }

  it('stamps each scope with its storage key when the tab is attached', async () => {
    getAllFramesSpy().mockResolvedValue(FRAMES);
    registerStorageCdpAccess(fakeAccess());

    const { scopes } = await listStorageScopes(42);
    expect(scopes?.map((s) => s.storageKey)).toEqual([
      'https://app.openheaders.io/',
      'https://cdn.openheaders.io/^0https://app.openheaders.io',
    ]);
  });

  it('never stamps a store embedded by another site with the key of its origin’s own store', async () => {
    getAllFramesSpy().mockResolvedValue([
      ...FRAMES,
      frame({ frameId: 8, url: 'https://app.openheaders.io/nested', frameType: 'sub_frame' }),
    ]);
    partitionAnswers([8]);
    registerStorageCdpAccess(fakeAccess());

    const { scopes } = await listStorageScopes(42);
    expect(scopes?.map((s) => [s.frameId, s.storageKey])).toEqual([
      [0, 'https://app.openheaders.io/'],
      [3, 'https://cdn.openheaders.io/^0https://app.openheaders.io'],
      [8, undefined],
    ]);
  });

  it('leaves scopes unstamped when the tab is not attached', async () => {
    getAllFramesSpy().mockResolvedValue(FRAMES);
    registerStorageCdpAccess(fakeAccess({ isAttached: () => false }));

    const { scopes } = await listStorageScopes(42);
    expect(scopes?.every((s) => s.storageKey === undefined)).toBe(true);
  });

  it('leaves scopes unstamped when the frame tree is unavailable', async () => {
    getAllFramesSpy().mockResolvedValue(FRAMES);
    registerStorageCdpAccess(fakeAccess({ send: () => Promise.reject(new Error('detached')) }));

    const { scopes } = await listStorageScopes(42);
    expect(scopes).toHaveLength(2);
    expect(scopes?.every((s) => s.storageKey === undefined)).toBe(true);
  });

  it('leaves only the failing scope unstamped on a per-frame command error', async () => {
    getAllFramesSpy().mockResolvedValue(FRAMES);
    registerStorageCdpAccess(
      fakeAccess({
        send: (_tabId, method, params) => {
          if (method === 'Page.getFrameTree') return Promise.resolve(TREE);
          if (params?.frameId === 'F-CDN') return Promise.reject(new Error('frame gone'));
          return Promise.resolve({ storageKey: KEYS[params?.frameId as string] });
        },
      }),
    );

    const { scopes } = await listStorageScopes(42);
    expect(scopes?.find((s) => s.origin === 'https://app.openheaders.io')?.storageKey).toBe(
      'https://app.openheaders.io/',
    );
    expect(scopes?.find((s) => s.origin === 'https://cdn.openheaders.io')?.storageKey).toBeUndefined();
  });

  it('is a no-op without a registered access seam', async () => {
    getAllFramesSpy().mockResolvedValue(FRAMES);
    const { scopes } = await listStorageScopes(42);
    expect(scopes?.every((s) => s.storageKey === undefined)).toBe(true);
  });
});

describe('storage tracking invalidations (CDP tier)', () => {
  const FRAMES = [frame({ frameId: 0, url: 'https://app.openheaders.io/dashboard' })];
  const TREE = { frameTree: { frame: { id: 'F-MAIN', url: 'https://app.openheaders.io/dashboard' } } };
  const KEY = 'https://app.openheaders.io/';

  const sendMessageSpy = (): ReturnType<typeof vi.fn> =>
    chrome.runtime.sendMessage as unknown as ReturnType<typeof vi.fn>;

  function trackingHarness(overrides: Partial<StorageCdpAccess> = {}) {
    const trackCalls: Array<{ method: string; storageKey: unknown }> = [];
    let fireUpdate: (tabId: number, storageKey: string, kind: 'indexeddb' | 'cachestorage') => void = () => {};
    let fireDetach: (tabId: number) => void = () => {};
    registerStorageCdpAccess({
      isAttached: () => true,
      send: (_tabId, method, params) => {
        if (method === 'Page.getFrameTree') return Promise.resolve(TREE);
        if (method === 'Storage.getStorageKey') return Promise.resolve({ storageKey: KEY });
        if (method.startsWith('Storage.track')) {
          trackCalls.push({ method, storageKey: params?.storageKey });
          return Promise.resolve({});
        }
        return Promise.reject(new Error(`unexpected ${method}`));
      },
      subscribeStorageUpdated: (listener) => {
        fireUpdate = listener;
        return () => {};
      },
      onDetach: (listener) => {
        fireDetach = listener;
        return () => {};
      },
      ...overrides,
    });
    return {
      trackCalls,
      fireUpdate: (tabId: number, key: string, kind: 'indexeddb' | 'cachestorage' = 'indexeddb') =>
        fireUpdate(tabId, key, kind),
      fireDetach: (tabId: number) => fireDetach(tabId),
    };
  }

  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  beforeEach(() => {
    sendMessageSpy().mockClear();
  });

  it('arms both track commands once per stamped key across repeated listings', async () => {
    getAllFramesSpy().mockResolvedValue(FRAMES);
    const { trackCalls } = trackingHarness();

    await listStorageScopes(42);
    await settle();
    expect(trackCalls).toEqual([
      { method: 'Storage.trackIndexedDBForStorageKey', storageKey: KEY },
      { method: 'Storage.trackCacheStorageForStorageKey', storageKey: KEY },
    ]);

    await listStorageScopes(42);
    await settle();
    expect(trackCalls).toHaveLength(2);
  });

  it('retries the whole arm pass next listing when one track command fails', async () => {
    getAllFramesSpy().mockResolvedValue(FRAMES);
    let failCacheTrack = true;
    const { trackCalls } = trackingHarness({
      send: (_tabId, method, params) => {
        if (method === 'Page.getFrameTree') return Promise.resolve(TREE);
        if (method === 'Storage.getStorageKey') return Promise.resolve({ storageKey: KEY });
        if (method === 'Storage.trackCacheStorageForStorageKey' && failCacheTrack) {
          return Promise.reject(new Error('flaky'));
        }
        if (method.startsWith('Storage.track')) {
          trackCalls.push({ method, storageKey: params?.storageKey });
          return Promise.resolve({});
        }
        return Promise.reject(new Error(`unexpected ${method}`));
      },
    });

    await listStorageScopes(42);
    await settle();
    // The idb leg succeeded but the key stayed un-armed.
    expect(trackCalls).toEqual([{ method: 'Storage.trackIndexedDBForStorageKey', storageKey: KEY }]);

    failCacheTrack = false;
    await listStorageScopes(42);
    await settle();
    expect(trackCalls).toHaveLength(3);
  });

  it('arms nothing on a detached tab', async () => {
    getAllFramesSpy().mockResolvedValue(FRAMES);
    const { trackCalls } = trackingHarness({ isAttached: () => false });

    await listStorageScopes(42);
    await settle();
    expect(trackCalls).toHaveLength(0);
  });

  it('relays a tracking update for an armed tab as one kind-carrying broadcast', async () => {
    getAllFramesSpy().mockResolvedValue(FRAMES);
    const { fireUpdate } = trackingHarness();

    await listStorageScopes(42);
    await settle();
    sendMessageSpy().mockClear();

    fireUpdate(42, KEY, 'indexeddb');
    expect(sendMessageSpy()).toHaveBeenCalledTimes(1);
    expect(sendMessageSpy()).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'storageInvalidated', tabId: 42, kind: 'indexeddb' }),
    );

    fireUpdate(42, KEY, 'cachestorage');
    expect(sendMessageSpy()).toHaveBeenCalledTimes(2);
    expect(sendMessageSpy()).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: 'storageInvalidated', tabId: 42, kind: 'cachestorage' }),
    );
  });

  it('never relays for a tab it did not arm', async () => {
    const { fireUpdate } = trackingHarness();
    fireUpdate(7, KEY);
    expect(sendMessageSpy()).not.toHaveBeenCalled();
  });

  it('drops the armed set on detach so a re-attach re-arms and relays again', async () => {
    getAllFramesSpy().mockResolvedValue(FRAMES);
    const { trackCalls, fireUpdate, fireDetach } = trackingHarness();

    await listStorageScopes(42);
    await settle();
    expect(trackCalls).toHaveLength(2);

    fireDetach(42);
    sendMessageSpy().mockClear();
    fireUpdate(42, KEY);
    expect(sendMessageSpy()).not.toHaveBeenCalled();

    await listStorageScopes(42);
    await settle();
    expect(trackCalls).toHaveLength(4);
    fireUpdate(42, KEY);
    expect(sendMessageSpy()).toHaveBeenCalledTimes(1);
  });
});

describe('injected writers', () => {
  function mutableStorage(items: Record<string, string>): Storage {
    return {
      get length() {
        return Object.keys(items).length;
      },
      key: (i: number) => Object.keys(items)[i] ?? null,
      getItem: (k: string) => items[k] ?? null,
      setItem: (k: string, v: string) => {
        items[k] = v;
      },
      removeItem: (k: string) => {
        delete items[k];
      },
      clear: () => {
        for (const k of Object.keys(items)) delete items[k];
      },
    } as Storage;
  }

  function withWindowAreas(local: Storage, session: Storage, run: () => void): void {
    const g = globalThis as { window?: unknown };
    const prev = g.window;
    g.window = { localStorage: local, sessionStorage: session };
    try {
      run();
    } finally {
      if (prev === undefined) delete g.window;
      else g.window = prev;
    }
  }

  it('writeDomStorageInPage sets the entry on the requested area', () => {
    const local: Record<string, string> = {};
    const session: Record<string, string> = {};
    withWindowAreas(mutableStorage(local), mutableStorage(session), () => {
      expect(writeDomStorageInPage('session', 'theme', 'dark')).toEqual({ ok: true });
      expect(session).toEqual({ theme: 'dark' });
      expect(local).toEqual({});
    });
  });

  it('writeDomStorageInPage reports a quota failure as ok: false', () => {
    const throwing = {
      setItem: () => {
        throw new DOMException('quota', 'QuotaExceededError');
      },
    } as unknown as Storage;
    withWindowAreas(throwing, mutableStorage({}), () => {
      expect(writeDomStorageInPage('local', 'big', 'x')).toEqual({ ok: false });
    });
  });

  it('a write and a move that name another origin’s store leave this frame’s untouched', () => {
    const local: Record<string, string> = { theme: 'dark' };
    withWindowAreas(mutableStorage(local), mutableStorage({}), () => {
      expect(writeDomStorageInPage('local', 'theme', 'stray', 'https://auth.openheaders.io')).toEqual({ ok: false });
      expect(renameDomStorageInPage('local', 'theme', 'moved', 'stray', 'https://auth.openheaders.io')).toEqual({
        ok: false,
        reason: 'gone',
      });
      expect(local).toEqual({ theme: 'dark' });

      expect(writeDomStorageInPage('local', 'theme', 'light', self.origin)).toEqual({ ok: true });
      expect(renameDomStorageInPage('local', 'theme', 'appearance', 'light', self.origin)).toEqual({ ok: true });
      expect(local).toEqual({ appearance: 'light' });
    });
  });

  it('removeDomStorageInPage deletes the key; clearDomStorageInPage empties the area', () => {
    const local: Record<string, string> = { a: '1', b: '2' };
    withWindowAreas(mutableStorage(local), mutableStorage({}), () => {
      expect(removeDomStorageInPage('local', 'a')).toEqual({ ok: true });
      expect(local).toEqual({ b: '2' });
      expect(clearDomStorageInPage('local')).toEqual({ ok: true });
      expect(local).toEqual({});
    });
  });

  it('a delete and a clear that name another origin’s store leave this frame’s untouched', () => {
    const local: Record<string, string> = { a: '1', b: '2' };
    withWindowAreas(mutableStorage(local), mutableStorage({}), () => {
      expect(removeDomStorageInPage('local', 'a', 'https://auth.openheaders.io')).toEqual({ ok: false });
      expect(clearDomStorageInPage('local', 'https://auth.openheaders.io')).toEqual({ ok: false });
      expect(local).toEqual({ a: '1', b: '2' });

      expect(removeDomStorageInPage('local', 'a', self.origin)).toEqual({ ok: true });
      expect(local).toEqual({ b: '2' });
      expect(clearDomStorageInPage('local', self.origin)).toEqual({ ok: true });
      expect(local).toEqual({});
    });
  });

  it('readDomStorageValueInPage returns the full value under the ceiling', () => {
    withWindowAreas(mutableStorage({ big: 'x'.repeat(50) }), mutableStorage({}), () => {
      expect(readDomStorageValueInPage('local', 'big', 100)).toEqual({ value: 'x'.repeat(50) });
    });
  });

  it('readDomStorageValueInPage gates a value past the ceiling with tooLarge', () => {
    withWindowAreas(mutableStorage({ big: 'x'.repeat(50) }), mutableStorage({}), () => {
      expect(readDomStorageValueInPage('local', 'big', 10)).toEqual({ value: null, tooLarge: true });
    });
  });

  it('readDomStorageValueInPage returns null (no tooLarge) for a missing key', () => {
    withWindowAreas(mutableStorage({}), mutableStorage({}), () => {
      expect(readDomStorageValueInPage('local', 'gone', 10)).toEqual({ value: null });
    });
  });

  it('readDomStorageValueInPage answers for the store named alone — a frame of another origin reads nothing', () => {
    withWindowAreas(mutableStorage({ token: 'of-this-frame' }), mutableStorage({}), () => {
      expect(readDomStorageValueInPage('local', 'token', 100, self.origin)).toEqual({ value: 'of-this-frame' });
      expect(readDomStorageValueInPage('local', 'token', 100, null)).toEqual({ value: 'of-this-frame' });
      expect(readDomStorageValueInPage('local', 'token', 100, 'https://auth.openheaders.io')).toEqual({
        value: null,
        otherOrigin: true,
      });
    });
  });

  it('renameDomStorageInPage moves the entry — new key present with the value, old key gone', () => {
    const local: Record<string, string> = { theme: 'dark', other: 'x' };
    withWindowAreas(mutableStorage(local), mutableStorage({}), () => {
      expect(renameDomStorageInPage('local', 'theme', 'appearance', 'light')).toEqual({ ok: true });
      expect(local).toEqual({ appearance: 'light', other: 'x' });
    });
  });

  it('renameDomStorageInPage rejects a collision without touching either entry', () => {
    const local: Record<string, string> = { a: '1', b: '2' };
    withWindowAreas(mutableStorage(local), mutableStorage({}), () => {
      expect(renameDomStorageInPage('local', 'a', 'b', '9')).toEqual({ ok: false, reason: 'collision' });
      expect(local).toEqual({ a: '1', b: '2' });
    });
  });

  it('renameDomStorageInPage reports a vanished original as gone', () => {
    withWindowAreas(mutableStorage({}), mutableStorage({}), () => {
      expect(renameDomStorageInPage('local', 'missing', 'next', 'v')).toEqual({ ok: false, reason: 'gone' });
    });
  });

  it('renameDomStorageInPage reports a write throw as quota, original intact', () => {
    const items: Record<string, string> = { a: '1' };
    const local = {
      getItem: (k: string) => items[k] ?? null,
      setItem: () => {
        throw new DOMException('quota', 'QuotaExceededError');
      },
      removeItem: (k: string) => {
        delete items[k];
      },
    } as unknown as Storage;
    withWindowAreas(local, mutableStorage({}), () => {
      expect(renameDomStorageInPage('local', 'a', 'b', 'x'.repeat(50))).toEqual({ ok: false, reason: 'quota' });
      expect(items).toEqual({ a: '1' });
    });
  });

  it('renameDomStorageInPage degrades a same-key call to a plain value write', () => {
    const local: Record<string, string> = { a: '1' };
    withWindowAreas(mutableStorage(local), mutableStorage({}), () => {
      expect(renameDomStorageInPage('local', 'a', 'a', '2')).toEqual({ ok: true });
      expect(local).toEqual({ a: '2' });
    });
  });
});

describe('write wrappers', () => {
  it('setDomStorageItem targets the frame and forwards key + value', async () => {
    executeScriptSpy().mockResolvedValue([{ result: { ok: true } }]);
    const res = await setDomStorageItem(42, 7, 'session', 'theme', 'dark');
    expect(res).toEqual({ ok: true });
    const call = executeScriptSpy().mock.calls[0][0];
    expect(call.target).toEqual({ tabId: 42, frameIds: [7] });
    expect(call.args).toEqual(['session', 'theme', 'dark', null]);
  });

  it('setDomStorageItem is ok: false when injection fails or reports failure', async () => {
    executeScriptSpy().mockRejectedValue(new Error('No frame with id 7'));
    expect(await setDomStorageItem(42, 7, 'local', 'k', 'v')).toEqual({ ok: false });

    executeScriptSpy().mockResolvedValue([{ result: { ok: false } }]);
    expect(await setDomStorageItem(42, 0, 'local', 'k', 'v')).toEqual({ ok: false });
  });

  it('renameDomStorageItem targets the frame and forwards key, newKey and value', async () => {
    executeScriptSpy().mockResolvedValue([{ result: { ok: true } }]);
    const res = await renameDomStorageItem(42, 7, 'local', 'old', 'new', 'v');
    expect(res).toEqual({ ok: true });
    const call = executeScriptSpy().mock.calls[0][0];
    expect(call.target).toEqual({ tabId: 42, frameIds: [7] });
    expect(call.args).toEqual(['local', 'old', 'new', 'v', null]);
  });

  it('renameDomStorageItem relays the reasoned rejection and maps injection failure to gone', async () => {
    executeScriptSpy().mockResolvedValue([{ result: { ok: false, reason: 'collision' } }]);
    expect(await renameDomStorageItem(42, 0, 'local', 'a', 'b', 'v')).toEqual({ ok: false, reason: 'collision' });

    executeScriptSpy().mockRejectedValue(new Error('No frame with id 0'));
    expect(await renameDomStorageItem(42, 0, 'local', 'a', 'b', 'v')).toEqual({ ok: false, reason: 'gone' });
  });

  it('renameDomStorageItem rejects an empty new key without injecting', async () => {
    executeScriptSpy().mockClear();
    expect(await renameDomStorageItem(42, 0, 'local', 'a', '', 'v')).toEqual({ ok: false });
    expect(executeScriptSpy()).not.toHaveBeenCalled();
  });

  it('removeDomStorageItem and clearDomStorage forward their args', async () => {
    executeScriptSpy().mockResolvedValue([{ result: { ok: true } }]);
    expect(await removeDomStorageItem(42, 3, 'local', 'a')).toEqual({ ok: true });
    expect(executeScriptSpy().mock.calls[0][0].args).toEqual(['local', 'a', null]);

    executeScriptSpy().mockClear();
    executeScriptSpy().mockResolvedValue([{ result: { ok: true } }]);
    expect(await clearDomStorage(42, 3, 'session')).toEqual({ ok: true });
    expect(executeScriptSpy().mock.calls[0][0].args).toEqual(['session', null]);
  });

  it('removeDomStorageItem and clearDomStorage name the store the write is for', async () => {
    executeScriptSpy().mockResolvedValue([{ result: { ok: false } }]);
    expect(await removeDomStorageItem(42, 0, 'local', 'a', 'https://auth.openheaders.io')).toEqual({ ok: false });
    expect(executeScriptSpy().mock.calls[0][0].args).toEqual(['local', 'a', 'https://auth.openheaders.io']);

    executeScriptSpy().mockClear();
    expect(await clearDomStorage(42, 0, 'local', 'https://auth.openheaders.io')).toEqual({ ok: false });
    expect(executeScriptSpy().mock.calls[0][0].args).toEqual(['local', 'https://auth.openheaders.io']);
  });

  it('setDomStorageItem and renameDomStorageItem name the store the write is for', async () => {
    executeScriptSpy().mockResolvedValue([{ result: { ok: true } }]);
    await setDomStorageItem(42, 0, 'local', 'k', 'v', 'https://auth.openheaders.io');
    expect(executeScriptSpy().mock.calls[0][0].args).toEqual(['local', 'k', 'v', 'https://auth.openheaders.io']);

    executeScriptSpy().mockClear();
    await renameDomStorageItem(42, 0, 'local', 'a', 'b', 'v', 'https://auth.openheaders.io');
    expect(executeScriptSpy().mock.calls[0][0].args).toEqual(['local', 'a', 'b', 'v', 'https://auth.openheaders.io']);
  });

  it('getDomStorageValue forwards the key with the full-value ceiling', async () => {
    executeScriptSpy().mockResolvedValue([{ result: { value: 'v' } }]);
    const res = await getDomStorageValue(42, 0, 'local', 'k');
    expect(res).toEqual({ value: 'v' });
    expect(executeScriptSpy().mock.calls[0][0].args).toEqual(['local', 'k', DOM_STORAGE_FULL_VALUE_MAX, null]);
  });

  it('getDomStorageValue names the store the read is for', async () => {
    executeScriptSpy().mockResolvedValue([{ result: { value: 'v' } }]);
    await getDomStorageValue(42, 7, 'local', 'k', 'https://auth.openheaders.io');
    expect(executeScriptSpy().mock.calls[0][0].args).toEqual([
      'local',
      'k',
      DOM_STORAGE_FULL_VALUE_MAX,
      'https://auth.openheaders.io',
    ]);
  });

  it('getDomStorageValue tells a missing key from a frame that did not answer for the store', async () => {
    executeScriptSpy().mockResolvedValue([{ result: { value: null, tooLarge: true } }]);
    expect(await getDomStorageValue(42, 0, 'local', 'big')).toEqual({ value: null, tooLarge: true });

    // The frame answered: the store holds no such key.
    executeScriptSpy().mockResolvedValue([{ result: { value: null } }]);
    expect(await getDomStorageValue(42, 0, 'local', 'k')).toEqual({ value: null });

    // The frame is gone.
    executeScriptSpy().mockRejectedValue(new Error('No frame with id 0'));
    expect(await getDomStorageValue(42, 0, 'local', 'k')).toEqual({ value: null, unreachable: true });

    // The frame holds another origin by now.
    executeScriptSpy().mockResolvedValue([{ result: { value: null, otherOrigin: true } }]);
    expect(await getDomStorageValue(42, 0, 'local', 'k', 'https://auth.openheaders.io')).toEqual({
      value: null,
      unreachable: true,
    });

    // The page refuses scripts: the injection returns nothing.
    executeScriptSpy().mockResolvedValue([{ result: null }]);
    expect(await getDomStorageValue(42, 0, 'local', 'k')).toEqual({ value: null, unreachable: true });
  });
});

describe('getDomStorageEntries', () => {
  it('targets the requested frame and forwards the caps', async () => {
    executeScriptSpy().mockResolvedValue([{ result: { entries: [], truncated: false } }]);

    const res = await getDomStorageEntries(42, 7, 'session');
    expect(res.entries).toEqual([]);
    const call = executeScriptSpy().mock.calls[0][0];
    expect(call.target).toEqual({ tabId: 42, frameIds: [7] });
    expect(call.args).toEqual(['session', DOM_STORAGE_MAX_ENTRIES, DOM_STORAGE_VALUE_PREVIEW_MAX, null]);
  });

  it('names the store the read is for, and a frame of another origin gives no entries', async () => {
    executeScriptSpy().mockResolvedValue([{ result: { entries: null, truncated: false } }]);
    expect(await getDomStorageEntries(42, 0, 'local', 'https://auth.openheaders.io')).toEqual({ entries: null });
    expect(executeScriptSpy().mock.calls[0][0].args).toEqual([
      'local',
      DOM_STORAGE_MAX_ENTRIES,
      DOM_STORAGE_VALUE_PREVIEW_MAX,
      'https://auth.openheaders.io',
    ]);
  });

  it('coerces an unknown area to local', async () => {
    executeScriptSpy().mockResolvedValue([{ result: { entries: [], truncated: false } }]);
    await getDomStorageEntries(42, 0, 'weird' as never);
    expect(executeScriptSpy().mock.calls[0][0].args[0]).toBe('local');
  });

  it('returns null entries when injection fails or yields no result', async () => {
    executeScriptSpy().mockRejectedValue(new Error('No frame with id 7'));
    expect((await getDomStorageEntries(42, 7, 'local')).entries).toBeNull();

    executeScriptSpy().mockResolvedValue([{ result: null }]);
    expect((await getDomStorageEntries(42, 7, 'local')).entries).toBeNull();
  });

  it('surfaces the truncated flag only when set', async () => {
    executeScriptSpy().mockResolvedValue([
      { result: { entries: [{ key: 'a', value: '1', valueLength: 1 }], truncated: true } },
    ]);
    const res = await getDomStorageEntries(42, 0, 'local');
    expect(res.truncated).toBe(true);
    expect(res.entries).toHaveLength(1);
  });
});
