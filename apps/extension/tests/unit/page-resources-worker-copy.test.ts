/**
 * What a page lists of a site's service worker: an address a rule matches
 * that the worker answered from a copy it kept is told, so the copy can go.
 */
import type { HeaderRule, Rule } from '@openheaders/core/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetRules = vi.fn<() => Rule[]>(() => []);
vi.mock('@openheaders/oracle/entity/rule-store', () => ({ getRules: () => mockGetRules() }));
vi.mock('@utils/bridge', () => ({ broadcast: vi.fn() }));
vi.mock('@utils/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
const { sightedSpy } = vi.hoisted(() => ({ sightedSpy: vi.fn() }));
vi.mock('@/background/modules/net/site-worker-copies', () => ({ noteWorkerCopySighted: sightedSpy }));

import { clearAllTracking, getTrackedResourceMap } from '@openheaders/oracle/tracking/tab-tracking-store';
import {
  forgetPage,
  ingestPageResources,
  readPageResources,
} from '@/background/modules/request-tracker/page-resources';

const TAB = 5;
const SITE = 'https://app.openheaders.io';

const rule: HeaderRule = {
  schemaVersion: 5,
  uid: 'r1',
  path: 'rules/r1',
  name: 'R',
  type: 'header',
  enabled: true,
  conditions: [{ uid: 'c1', type: 'url-filter', values: ['app.openheaders.io/api/'] }],
  action: {
    requestHeaders: [{ uid: 'h1', operation: 'override', headerName: 'X-Debug', value: 'on' }],
    responseHeaders: [],
  },
};

const executeScript = vi.mocked(chrome.scripting.executeScript) as unknown as ReturnType<typeof vi.fn>;

/** One entry of the page's list, as the browser says where its answer came from. */
const loaded = (path: string, deliveryType: string, transferSize = 0) => ({
  name: `${SITE}/${path}`,
  startTime: 0,
  initiatorType: 'fetch',
  transferSize,
  encodedBodySize: 600,
  deliveryType,
});

/** What the function the page is given hands back here, where `entries` are all it loaded. */
async function look(entries: object[]): Promise<void> {
  vi.spyOn(performance, 'getEntriesByType').mockReturnValue(entries as PerformanceEntryList);
  executeScript.mockImplementation(async ({ func, args }: { func: (age: number) => unknown; args: [number] }) => [
    { result: JSON.parse(JSON.stringify(func(...args))) },
  ]);
  void readPageResources(TAB, vi.fn());
  await vi.advanceTimersByTimeAsync(0);
}

beforeEach(() => {
  vi.useFakeTimers();
  sightedSpy.mockReset();
  executeScript.mockReset();
  clearAllTracking();
  forgetPage(TAB);
  mockGetRules.mockReturnValue([rule]);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('a page whose site has a service worker', () => {
  it('tells of an address a rule matches that the worker answered from its copy', async () => {
    await look([loaded('api/profile', 'cache-storage')]);
    expect(sightedSpy).toHaveBeenCalledExactlyOnceWith(TAB);
  });

  it.each([
    ['the worker asked the network for, or made itself', loaded('api/profile', 'cache')],
    ['the worker let by', loaded('api/profile', '', 900)],
    ['no rule matches', loaded('logo.svg', 'cache-storage')],
  ])('tells of none that %s', async (_what, entry) => {
    await look([entry]);
    expect(sightedSpy).not.toHaveBeenCalled();
  });

  it('tells of it where the address was first asked of the network and then answered from a copy', async () => {
    await look([loaded('api/profile', '', 900), loaded('api/profile', 'cache-storage')]);
    expect(sightedSpy).toHaveBeenCalledExactlyOnceWith(TAB);
    // What is tracked of it is still its first loading.
    expect(getTrackedResourceMap(TAB)!.get(`${SITE}/api/profile`)!.servedFromCache).toBe(false);
  });

  it('tells of it at every look, known or new: the copy may be one that is owed its going', () => {
    const resource = { url: `${SITE}/api/profile`, initiatorType: 'fetch', servedFromCache: true };
    expect(ingestPageResources(TAB, [{ ...resource, fromWorkerCopy: true }])).toBe(true);
    expect(ingestPageResources(TAB, [{ ...resource, fromWorkerCopy: true }])).toBe(false);
    expect(sightedSpy).toHaveBeenCalledTimes(2);
  });
});
