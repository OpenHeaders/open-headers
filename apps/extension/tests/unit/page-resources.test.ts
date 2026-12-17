/**
 * What a page is asked for when someone looks at its tab: the resources it
 * loaded, among them those no request told of. Asked only while a rule may
 * match, once for many who look at once, and what one page answers is never
 * the next one's.
 */

import type { HeaderRule, Rule } from '@openheaders/core/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetRules = vi.fn<() => Rule[]>(() => []);
vi.mock('@openheaders/oracle/entity/rule-store', () => ({ getRules: () => mockGetRules() }));
vi.mock('@utils/bridge', () => ({ broadcast: vi.fn() }));
vi.mock('@utils/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import {
  clearAllTracking,
  getTrackedResourceMap,
  setTrackedResource,
} from '@openheaders/oracle/tracking/tab-tracking-store';
import { broadcast } from '@utils/bridge';
import {
  forgetPage,
  ingestPageResources,
  type PageResource,
  READ_EVERY_MS,
  readPageResources,
  startPageAnew,
} from '@/background/modules/request-tracker/page-resources';
import { dropPageBefore } from '@/background/rule-engine-driver/match-tracker';

const TAB = 5;
const CDN = 'https://cdn.openheaders.io';

const ruleOn = (pattern: string, overrides: Partial<HeaderRule> = {}): HeaderRule => ({
  schemaVersion: 5,
  uid: 'r1',
  path: 'rules/r1',
  name: 'R',
  type: 'header',
  enabled: true,
  conditions: [{ uid: 'c1', type: 'url-filter', values: [pattern] }],
  action: {
    requestHeaders: [{ uid: 'h1', operation: 'override', headerName: 'X-Debug', value: 'on' }],
    responseHeaders: [],
  },
  ...overrides,
});
const resource = (path: string, more: Partial<PageResource> = {}): PageResource => ({
  url: `${CDN}/${path}`,
  initiatorType: 'img',
  servedFromCache: true,
  ...more,
});

const executeScript = vi.mocked(chrome.scripting.executeScript) as unknown as ReturnType<typeof vi.fn>;
const { session } = chrome.storage;
const tracked = (): string[] => [...(getTrackedResourceMap(TAB)?.keys() ?? [])];
const told = (): number => vi.mocked(broadcast).mock.calls.length;

/** What the function the page is given hands back here, where `entries` are all it loaded. */
function runInPage(entries: Partial<PerformanceResourceTiming>[]): void {
  vi.spyOn(performance, 'getEntriesByType').mockReturnValue(entries as PerformanceEntryList);
  executeScript.mockImplementation(async ({ func, args }: { func: (age: number) => unknown; args: [number] }) => [
    { result: func(...(JSON.parse(JSON.stringify(args)) as [number])) },
  ]);
}
const answer = (result: unknown): void => void executeScript.mockResolvedValue([{ result }]);

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(broadcast).mockClear();
  executeScript.mockReset();
  clearAllTracking();
  forgetPage(TAB);
  mockGetRules.mockReturnValue([ruleOn('cdn.openheaders.io/')]);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

/** One look at the tab; hands back how often something new was found. */
async function look(): Promise<() => number> {
  const onFound = vi.fn();
  void readPageResources(TAB, onFound);
  await vi.advanceTimersByTimeAsync(0);
  return () => onFound.mock.calls.length;
}

describe('a page that is asked', () => {
  it('lists each resource once, by its first loading, and says which the cache served', async () => {
    const at = { startTime: 0, initiatorType: 'script' };
    runInPage([
      { ...at, name: `${CDN}/sent.js`, transferSize: 900, encodedBodySize: 600 },
      { ...at, name: `${CDN}/kept.js`, transferSize: 0, encodedBodySize: 600 },
      { ...at, name: `${CDN}/sent.js`, transferSize: 0, encodedBodySize: 600 },
      // Another site's, which says no more of itself.
      { ...at, name: `${CDN}/closed.js`, transferSize: 0, encodedBodySize: 0 },
      { ...at, name: 'data:image/png;base64,AA', transferSize: 0, encodedBodySize: 2 },
    ]);
    await look();
    expect([...getTrackedResourceMap(TAB)!].map(([url, { servedFromCache }]) => [url, servedFromCache])).toEqual([
      [`${CDN}/sent.js`, false],
      [`${CDN}/kept.js`, true],
      [`${CDN}/closed.js`, false],
    ]);
  });

  it('is given nothing of ours to keep: the page’s own world, main frame, at once', async () => {
    answer([]);
    await look();
    expect(executeScript).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ target: { tabId: TAB }, world: 'MAIN', injectImmediately: true }),
    );
  });

  it.each([
    ['cannot be read', () => executeScript.mockRejectedValue(new Error('Cannot access a chrome:// URL'))],
    ['fails as it is asked', () => answer(null)],
    ['answers something else', () => answer({ length: 3 })],
    ['lists things that are no resources', () => answer([null, 'x', 7, {}, { url: 7 }])],
  ])('one that %s lists nothing', async (_what, fail) => {
    fail();
    const found = await look();
    expect([tracked(), found(), told()]).toEqual([[], 0, 0]);
  });
});

describe('when a page is asked', () => {
  it.each([
    ['there is no rule', []],
    ['every rule is off', [ruleOn('cdn.openheaders.io/', { enabled: false })]],
    ['no rule is finished', [ruleOn('cdn.openheaders.io/', { conditions: [] })]],
  ])('never where %s', async (_what, rules) => {
    mockGetRules.mockReturnValue(rules);
    await look();
    expect(executeScript).not.toHaveBeenCalled();
  });

  it('many who look at once are met by one reading more, and it ends there', async () => {
    answer([resource('a')]);
    await look();
    for (let i = 0; i < 20; i++) await look();
    expect(executeScript).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(READ_EVERY_MS);
    expect(executeScript).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(READ_EVERY_MS * 5);
    expect(executeScript).toHaveBeenCalledTimes(2);
    await look();
    expect(executeScript).toHaveBeenCalledTimes(3);
  });

  it('the badge and the popup are told once of what is new, and not of what is known', async () => {
    answer([resource('a'), resource('b'), resource('c'), { ...resource('d'), url: 'https://openheaders.com/d' }]);
    const found = await look();
    expect([tracked().length, found(), told()]).toEqual([3, 1, 1]);
    await vi.advanceTimersByTimeAsync(READ_EVERY_MS);
    const again = await look();
    expect([again(), told()]).toEqual([0, 1]);
  });
});

describe('a tab that gets another page', () => {
  it('does not hear what the page before it answers late, and the new one is asked at once', async () => {
    let answerLate: (answers: unknown) => void = () => undefined;
    executeScript.mockReturnValueOnce(new Promise((resolve) => (answerLate = resolve)));
    const found = await look();
    dropPageBefore(TAB);
    answer([resource('new')]);
    await look();
    answerLate([{ result: [resource('old')] }]);
    await vi.advanceTimersByTimeAsync(0);
    expect([tracked(), found()]).toEqual([[`${CDN}/new`], 0]);
  });

  it('does not keep what the page before it listed while the new one was on its way', async () => {
    setTrackedResource(TAB, 'https://openheaders.io', 'main_frame', 'webRequest', false);
    answer([resource('old')]);
    await look();
    dropPageBefore(TAB);
    expect(tracked()).toEqual(['https://openheaders.io']);
  });
});

describe('a page that becomes another one by its own script', () => {
  it('is asked for what it loaded since, also by a worker that slept in between', async () => {
    const disk: Record<string, unknown> = {};
    vi.mocked(session.set).mockImplementation((async (items: object) => void Object.assign(disk, items)) as never);
    vi.mocked(session.get).mockImplementation((async (key: string) => ({ [key]: disk[key] })) as never);
    vi.mocked(session.remove).mockImplementation(
      (async (key: string) => void Reflect.deleteProperty(disk, key)) as never,
    );
    const loaded = (name: string, startTime: number) => ({
      name: `${CDN}/${name}`,
      startTime,
      initiatorType: 'img',
      transferSize: 0,
      encodedBodySize: 1,
    });
    runInPage([loaded('before', performance.now())]);
    await vi.advanceTimersByTimeAsync(50);
    startPageAnew(TAB);
    await vi.advanceTimersByTimeAsync(50);
    runInPage([loaded('before', performance.now() - 100), loaded('since', performance.now() - 10)]);
    await look();
    expect(tracked()).toEqual([`${CDN}/since`]);
    // A page that is another: the moment was not its own.
    dropPageBefore(TAB);
    await look();
    expect(tracked()).toEqual([`${CDN}/before`, `${CDN}/since`]);
  });
});

describe('what a page lists, among the tracked', () => {
  it('has the browser’s own kinds', () => {
    ingestPageResources(
      TAB,
      ['script', 'img', 'css', 'fetch', 'other'].map((initiatorType) => resource(initiatorType, { initiatorType })),
    );
    expect([...getTrackedResourceMap(TAB)!.values()].map(({ resourceType }) => resourceType)).toEqual([
      'script',
      'image',
      'stylesheet',
      'xmlhttprequest',
      'other',
    ]);
  });

  it('does not make a request that was seen into one the cache served', () => {
    setTrackedResource(TAB, `${CDN}/v2`, 'xmlhttprequest', 'webRequest', false);
    expect(ingestPageResources(TAB, [resource('v2')])).toBe(false);
    const { sources, servedFromCache } = getTrackedResourceMap(TAB)!.get(`${CDN}/v2`)!;
    expect([[...sources], servedFromCache]).toEqual([['webRequest', 'resourceTiming'], false]);
  });
});
