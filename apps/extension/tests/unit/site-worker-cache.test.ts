/**
 * The copies a site's service worker keeps, as its page lists them and as it
 * deletes the ones named: by address, never a whole cache.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@utils/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import {
  deleteCopiesInPage,
  deleteWorkerCopies,
  listCopiesInPage,
  listWorkerCopies,
  MOST_COPIES,
} from '@/background/modules/net/site-worker-cache';

const SITE = 'https://app.openheaders.io';
const PROFILE = `${SITE}/api/profile`;
const ORDERS = `${SITE}/api/orders`;
const LOGO = `${SITE}/logo.svg`;

/** A site's Cache Storage, by cache name. */
let stored: Map<string, Set<string>>;
const opened: string[] = [];
const wholeCachesDeleted = vi.fn();
const pageOrigin = globalThis.origin;

function standInForCaches(): void {
  vi.stubGlobal('caches', {
    keys: async () => [...stored.keys()],
    has: async (name: string) => stored.has(name),
    open: async (name: string) => {
      opened.push(name);
      const urls = stored.get(name) ?? new Set<string>();
      stored.set(name, urls);
      return {
        keys: async () => [...urls].map((url) => ({ url })),
        delete: async (url: string, options?: CacheQueryOptions) => {
          expect(options).toEqual({ ignoreVary: true });
          return urls.delete(url);
        },
      };
    },
    delete: wholeCachesDeleted,
  });
  vi.stubGlobal('origin', SITE);
}

beforeEach(() => {
  stored = new Map([
    ['api', new Set([PROFILE, ORDERS])],
    ['shell', new Set([LOGO])],
  ]);
  opened.length = 0;
  wholeCachesDeleted.mockReset();
  standInForCaches();
});
afterEach(() => {
  vi.stubGlobal('caches', undefined);
  vi.stubGlobal('origin', pageOrigin);
});

describe('a page asked for its worker’s copies', () => {
  it('lists every address with the cache that holds it, and says whose they are', async () => {
    expect(await listCopiesInPage(MOST_COPIES)).toEqual({
      origin: SITE,
      copies: [
        { cache: 'api', url: PROFILE },
        { cache: 'api', url: ORDERS },
        { cache: 'shell', url: LOGO },
      ],
    });
  });

  it('hands over no more than it is asked for', async () => {
    expect((await listCopiesInPage(2))?.copies).toEqual([
      { cache: 'api', url: PROFILE },
      { cache: 'api', url: ORDERS },
    ]);
  });

  it('has no answer where there is no Cache Storage, or it cannot be read', async () => {
    vi.stubGlobal('caches', undefined);
    expect(await listCopiesInPage(MOST_COPIES)).toBeNull();
    vi.stubGlobal('caches', { keys: async () => Promise.reject(new Error('denied')) });
    expect(await listCopiesInPage(MOST_COPIES)).toBeNull();
  });
});

describe('a page told which copies to delete', () => {
  it('deletes those, by address, and leaves the rest and every cache standing', async () => {
    const deleted = await deleteCopiesInPage(SITE, [{ cache: 'api', url: PROFILE }]);
    expect(deleted).toEqual([PROFILE]);
    expect([...stored.get('api')!]).toEqual([ORDERS]);
    expect([...stored.get('shell')!]).toEqual([LOGO]);
    expect(wholeCachesDeleted).not.toHaveBeenCalled();
  });

  it('does not count a copy that is no longer there', async () => {
    const gone = `${SITE}/api/gone`;
    expect(
      await deleteCopiesInPage(SITE, [
        { cache: 'api', url: gone },
        { cache: 'api', url: ORDERS },
      ]),
    ).toEqual([ORDERS]);
  });

  it('never makes a cache that was deleted meanwhile', async () => {
    expect(await deleteCopiesInPage(SITE, [{ cache: 'removed', url: PROFILE }])).toEqual([]);
    expect(stored.has('removed')).toBe(false);
    expect(opened).toEqual([]);
  });

  it('deletes nothing in a frame that holds another site by now', async () => {
    expect(await deleteCopiesInPage('https://other.openheaders.io', [{ cache: 'api', url: PROFILE }])).toEqual([]);
    expect([...stored.get('api')!]).toEqual([PROFILE, ORDERS]);
  });
});

describe('from the background', () => {
  const executeScript = vi.mocked(chrome.scripting.executeScript) as unknown as ReturnType<typeof vi.fn>;

  beforeEach(() => {
    executeScript.mockReset();
  });

  it('both run in the tab’s main frame', async () => {
    executeScript.mockResolvedValue([{ result: { origin: SITE, copies: [] } }]);
    await listWorkerCopies(7);
    executeScript.mockResolvedValue([{ result: [PROFILE] }]);
    expect(await deleteWorkerCopies(7, SITE, [{ cache: 'api', url: PROFILE }])).toEqual([PROFILE]);
    expect(executeScript.mock.calls.map(([injection]) => injection.target)).toEqual([
      { tabId: 7, frameIds: [0] },
      { tabId: 7, frameIds: [0] },
    ]);
  });

  it('a tab that cannot be run in lists nothing and deletes nothing', async () => {
    executeScript.mockRejectedValue(new Error('Cannot access a chrome:// URL'));
    expect(await listWorkerCopies(7)).toBeNull();
    expect(await deleteWorkerCopies(7, SITE, [{ cache: 'api', url: PROFILE }])).toEqual([]);
  });
});
