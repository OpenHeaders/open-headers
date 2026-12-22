/**
 * What a page lists of a site's service worker: an address a rule matches
 * that the worker handed back with no bytes over the wire, not from a kept
 * copy and to no request of the tab's own, is told with when it was answered.
 */
import type { HeaderRule, Rule } from '@openheaders/core/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetRules = vi.fn<() => Rule[]>(() => []);
vi.mock('@openheaders/oracle/entity/rule-store', () => ({ getRules: () => mockGetRules() }));
vi.mock('@utils/bridge', () => ({ broadcast: vi.fn() }));
vi.mock('@utils/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
const { answersSpy } = vi.hoisted(() => ({ answersSpy: vi.fn() }));
vi.mock('@/background/modules/net/site-worker-answers', () => ({ noteWorkerAnswers: answersSpy }));
vi.mock('@/background/modules/net/site-worker-copies', () => ({ noteWorkerCopySighted: vi.fn() }));

import { clearAllTracking, setTrackedResource } from '@openheaders/oracle/tracking/tab-tracking-store';
import {
  forgetPage,
  ingestPageResources,
  type PageResource,
  readPageResources,
} from '@/background/modules/request-tracker/page-resources';

const TAB = 5;
const SITE = 'https://app.openheaders.io';
const PROFILE = `${SITE}/api/profile`;
/** The origin of the page the list is read in: here, the runner's own. */
const PAGE = location.origin;
/** When the page began, on the wall clock. */
const BEGAN = Date.parse('2026-12-22T10:00:00Z');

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

/** One entry of the page's list, as the measures read each kind of answer. */
const loaded = (path: string, more: object = {}) => ({
  name: `${SITE}/${path}`,
  startTime: 40,
  responseEnd: 43,
  initiatorType: 'fetch',
  transferSize: 0,
  encodedBodySize: 600,
  deliveryType: 'cache',
  workerStart: 41,
  ...more,
});

/** The page's clock: at 5 s by default, where the wall clock is too; less after the machine slept. */
function pageClock(now = 5_000): void {
  vi.spyOn(performance, 'now').mockReturnValue(now);
}

/** What the function the page is given hands back here, where `entries` are all it loaded. */
async function look(entries: object[]): Promise<void> {
  vi.spyOn(performance, 'getEntriesByType').mockReturnValue(entries as PerformanceEntryList);
  executeScript.mockImplementation(async ({ func, args }: { func: (age: number) => unknown; args: [number] }) => [
    { result: JSON.parse(JSON.stringify(func(...args))) },
  ]);
  void readPageResources(TAB, vi.fn());
  await vi.advanceTimersByTimeAsync(0);
}

/** The answers told of at the last look. */
const told = (): unknown => answersSpy.mock.calls.at(-1)?.[1];

beforeEach(() => {
  vi.useFakeTimers({ now: BEGAN + 5_000 });
  answersSpy.mockReset();
  executeScript.mockReset();
  clearAllTracking();
  forgetPage(TAB);
  mockGetRules.mockReturnValue([rule]);
  pageClock();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('a page whose site has a service worker', () => {
  it('tells of an address the worker handed back itself, with its site and when, on the wall clock', async () => {
    await look([loaded('api/profile')]);
    expect(answersSpy).toHaveBeenCalledExactlyOnceWith(TAB, [
      { url: PROFILE, site: PAGE, from: BEGAN + 40, to: BEGAN + 43 },
    ]);
  });

  it.each([
    ['the worker answered from a copy it kept', { deliveryType: 'cache-storage' }],
    ['the worker let by', { deliveryType: '', transferSize: 900 }],
    ['the browser’s own memory handed back, with no worker run', { workerStart: 0, responseEnd: 40 }],
    ['a browser lists that does not say where an answer came from', { deliveryType: undefined }],
  ])('tells of none that %s', async (_what, more) => {
    await look([loaded('api/profile', more)]);
    expect(told()).toEqual([]);
  });

  it('tells of none that no rule matches', async () => {
    await look([loaded('logo.svg')]);
    expect(told()).toEqual([]);
  });

  it('goes by the address as it was last answered', async () => {
    await look([
      loaded('api/profile', { deliveryType: '', transferSize: 900 }),
      loaded('api/profile', { startTime: 900, responseEnd: 904 }),
      loaded('api/orders'),
      loaded('api/orders', { startTime: 900, deliveryType: 'cache-storage' }),
    ]);
    expect(told()).toEqual([{ url: PROFILE, site: PAGE, from: BEGAN + 900, to: BEGAN + 904 }]);
  });

  it('tells of none where a request of the tab’s own for the address was seen: the browser’s cache answered that', async () => {
    setTrackedResource(TAB, PROFILE, 'xmlhttprequest', 'webRequest', false);
    await look([loaded('api/profile')]);
    expect(told()).toEqual([]);
  });

  it('tells the time by how long ago it was: a page’s clock stood still while the machine slept', async () => {
    // The page is 5 s old by the wall clock and 2 s by its own; it was answered 100 ms ago.
    pageClock(2_000);
    await look([loaded('api/profile', { startTime: 1_900, responseEnd: 1_903 })]);
    expect(told()).toEqual([{ url: PROFILE, site: PAGE, from: BEGAN + 4_900, to: BEGAN + 4_903 }]);
  });

  it('tells at every look, also of none: what the line says is what the page lists now', async () => {
    await look([]);
    expect(answersSpy).toHaveBeenCalledExactlyOnceWith(TAB, []);
  });
});

describe('what a page says of a worker’s answer', () => {
  const resource = (workerAnswered: unknown): PageResource =>
    ({ url: PROFILE, initiatorType: 'fetch', servedFromCache: true, workerAnswered }) as PageResource;

  it.each([
    ['is no span', 'soon'],
    ['names no site', { from: 1, to: 2 }],
    ['has a time that is no number', { site: SITE, from: '1', to: 2 }],
    ['has a time that is no time', { site: SITE, from: 1, to: Number.NaN }],
  ])('is not taken where it %s', (_what, said) => {
    ingestPageResources(TAB, [resource(said)]);
    expect(told()).toEqual([]);
  });
});
