/**
 * Site worker answers — on a tab not under the debugger, an answer a site's
 * service worker made itself is said, and one it asked the network for is not.
 * The cases follow what was measured of each kind of answer.
 */
import type { DelayRule, HeaderRule, Rule } from '@openheaders/core/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { broadcastSpy } = vi.hoisted(() => ({ broadcastSpy: vi.fn() }));
vi.mock('@utils/bridge', () => ({ broadcast: broadcastSpy }));

import {
  __resetSiteWorkerAnswersForTests,
  forgetSiteWorkerAnswersForTab,
  getMadeSiteWorkerAddresses,
  getSiteWorkerAnswersState,
  judgeWorkerAnswersForRulesInForce,
  noteWorkerAnswers,
  SLACK_MS,
  SLACK_PER_MS_SINCE,
  startSiteWorkerAnswers,
  type WorkerAnswer,
} from '@/background/modules/net/site-worker-answers';
import {
  __resetSiteWorkerRequestsForTests,
  KEPT_MS,
  startSiteWorkerRequests,
} from '@/background/modules/net/site-worker-requests';
import { onSiteWorkerStateChanged } from '@/background/modules/net/site-worker-told';

const TAB = 7;
const SITE = 'https://app.openheaders.io';
const PROFILE = `${SITE}/api/profile`;
const ORDERS = `${SITE}/api/orders`;
const LOGO = `${SITE}/logo.svg`;
const NONE = { handling: 'none', addresses: [] };

const ruleOn = (uid: string, pattern: string): HeaderRule => ({
  schemaVersion: 5,
  uid,
  path: `rules/${uid}`,
  name: uid,
  type: 'header',
  enabled: true,
  conditions: [{ uid: `c-${uid}`, type: 'url-filter', values: [pattern] }],
  action: {
    requestHeaders: [{ uid: `h-${uid}`, operation: 'override', headerName: 'X-Debug', value: 'on' }],
    responseHeaders: [],
  },
});

const delayOn = (uid: string, pattern: string): DelayRule => ({
  schemaVersion: 5,
  uid,
  path: `rules/${uid}`,
  name: uid,
  type: 'delay',
  enabled: true,
  conditions: [{ uid: `c-${uid}`, type: 'url-filter', values: [pattern] }],
  action: { delayMs: 250 },
});

let rules: Rule[];
let underDebugger: Set<number>;
let workerAsks: ((origin: string, startedAtMs: number) => void) | null;

const told = (): number[] => broadcastSpy.mock.calls.map(([, { tabId }]) => tabId);

/** The rules reach the browser, as the rule rebuild tells of it. */
function comeIntoForce(inForce: Rule[]): void {
  rules = inForce;
  judgeWorkerAnswersForRulesInForce();
}

/** An answer the page lists, asked for `ago` ms ago and there `lasting` ms later. */
function answer(url: string, ago: number, lasting = 3): WorkerAnswer {
  const from = Date.now() - ago;
  return { url, site: SITE, from, to: from + lasting };
}

/** How near an answer asked for `ago` ms ago a request still counts as inside it. */
const slack = (ago: number): number => SLACK_MS + ago * SLACK_PER_MS_SINCE;

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-12-22T10:00:00Z') });
  __resetSiteWorkerAnswersForTests();
  __resetSiteWorkerRequestsForTests();
  broadcastSpy.mockClear();
  underDebugger = new Set();
  workerAsks = null;
  startSiteWorkerRequests((listener) => {
    workerAsks = listener;
    return () => {
      workerAsks = null;
    };
  });
  startSiteWorkerAnswers({ liveRules: () => rules, isUnderDebugger: (tabId) => underDebugger.has(tabId) });
  comeIntoForce([ruleOn('r1', 'app.openheaders.io/api/')]);
  // The page loads a while after the rule.
  vi.advanceTimersByTime(5_000);
});
afterEach(() => vi.useRealTimers());

describe('an answer the worker handed its page with no bytes over the wire', () => {
  it('is said where the worker asked the network for nothing meanwhile: one it made itself', () => {
    noteWorkerAnswers(TAB, [answer(PROFILE, 1_000)]);
    expect(getSiteWorkerAnswersState(TAB)).toEqual({ handling: 'made', addresses: [PROFILE], count: 1 });
    expect(told()).toEqual([TAB]);
  });

  it('names every address it made the answer to as one no rule ran on, and none for a tab under the debugger', () => {
    const many = Array.from({ length: 60 }, (_, index) => `${PROFILE}?n=${index}`);
    noteWorkerAnswers(
      TAB,
      many.map((url) => answer(url, 1_000)),
    );
    expect(getMadeSiteWorkerAddresses(TAB)).toEqual(many);
    expect(getMadeSiteWorkerAddresses(TAB + 1)).toEqual([]);
    underDebugger.add(TAB);
    expect(getMadeSiteWorkerAddresses(TAB)).toEqual([]);
  });

  it('tells a listener inside the worker of each change, as it tells the pages', () => {
    const heard: number[] = [];
    const stop = onSiteWorkerStateChanged((tabId) => heard.push(tabId));
    noteWorkerAnswers(TAB, [answer(PROFILE, 1_000)]);
    noteWorkerAnswers(TAB, [answer(PROFILE, 1_000)]);
    forgetSiteWorkerAnswersForTab(TAB);
    stop();
    noteWorkerAnswers(TAB, [answer(PROFILE, 1_000)]);
    expect(heard).toEqual([TAB, TAB]);
  });

  it.each([
    ['the same address, a moment into the answer', 0.5],
    ['after a wait, near its end', 405],
  ])('is not said where the worker asked the network for %s', (_what, into) => {
    const asked = answer(PROFILE, 1_000, 407);
    workerAsks?.(SITE, asked.from + into);
    noteWorkerAnswers(TAB, [asked]);
    expect(getSiteWorkerAnswersState(TAB)).toEqual(NONE);
    expect(told()).toEqual([]);
  });

  it('is not said where the worker asked for anything at all meanwhile: another address, a redirect', () => {
    const made = answer(PROFILE, 1_000);
    // What the worker asked for is not told, only that its site asked.
    workerAsks?.(SITE, made.from + 1);
    noteWorkerAnswers(TAB, [made]);
    expect(getSiteWorkerAnswersState(TAB)).toEqual(NONE);
  });

  it('is not said where a request of the worker’s falls a hair outside it: the two clocks are read apart', () => {
    const before = answer(PROFILE, 2_000);
    workerAsks?.(SITE, before.from - slack(2_000));
    const after = answer(ORDERS, 1_000);
    workerAsks?.(SITE, after.to + slack(1_000));
    noteWorkerAnswers(TAB, [before, after]);
    expect(getSiteWorkerAnswersState(TAB)).toEqual(NONE);
  });

  it('is said where the worker asked a little before and a little after: a page asks in bursts', () => {
    const made = answer(PROFILE, 2_000);
    workerAsks?.(SITE, made.from - slack(2_000) - 1);
    workerAsks?.(SITE, made.to + slack(2_000) + 1);
    workerAsks?.('https://docs.openheaders.io', made.from + 1);
    noteWorkerAnswers(TAB, [made]);
    expect(getSiteWorkerAnswersState(TAB).addresses).toEqual([PROFILE]);
  });

  it('is given more room the longer ago it was: the clocks drift apart meanwhile', () => {
    vi.advanceTimersByTime(60_000);
    const old = answer(PROFILE, 60_000);
    // Outside a fresh answer's room, inside this one's.
    workerAsks?.(SITE, old.from - SLACK_MS - 20);
    noteWorkerAnswers(TAB, [old]);
    expect(getSiteWorkerAnswersState(TAB)).toEqual(NONE);
  });

  it('is said for each address, counted in all', () => {
    noteWorkerAnswers(TAB, [answer(PROFILE, 2_000), answer(ORDERS, 1_000)]);
    expect(getSiteWorkerAnswersState(TAB)).toEqual({ handling: 'made', addresses: [PROFILE, ORDERS], count: 2 });
  });

  it('names the first fifty and counts them all', () => {
    noteWorkerAnswers(
      TAB,
      Array.from({ length: 60 }, (_, index) => answer(`${SITE}/api/item/${index}`, 1_000)),
    );
    const state = getSiteWorkerAnswersState(TAB);
    expect([state.addresses.length, state.count]).toEqual([50, 60]);
  });
});

describe('where it is not known what the worker asked', () => {
  it('nothing is said of an answer from before the extension’s worker listened: it slept', () => {
    // The page's answer is older than this life of the extension's worker.
    noteWorkerAnswers(TAB, [answer(PROFILE, 6_000)]);
    expect(getSiteWorkerAnswersState(TAB)).toEqual(NONE);
  });

  it('nothing is said of an answer older than a worker’s requests are kept', () => {
    vi.advanceTimersByTime(KEPT_MS);
    noteWorkerAnswers(TAB, [answer(PROFILE, KEPT_MS)]);
    expect(getSiteWorkerAnswersState(TAB)).toEqual(NONE);
  });

  it('an answer judged while it was known stays said while the page lists it, told a hair apart at each look', () => {
    const made = answer(PROFILE, 1_000);
    noteWorkerAnswers(TAB, [made]);
    vi.advanceTimersByTime(KEPT_MS * 2);
    noteWorkerAnswers(TAB, [{ ...made, from: made.from + 1, to: made.to + 1 }]);
    noteWorkerAnswers(TAB, [{ ...made, from: made.from - 1, to: made.to - 1 }]);
    expect(getSiteWorkerAnswersState(TAB).addresses).toEqual([PROFILE]);
    expect(told()).toEqual([TAB]);
  });

  it('nothing is said once the machine slept, or its clock was set: what the worker asked before tells nothing', () => {
    // The wall clock runs on while this worker's own stood still.
    vi.setSystemTime(Date.now() + 3_600_000);
    noteWorkerAnswers(TAB, [answer(PROFILE, 1_000)]);
    expect(getSiteWorkerAnswersState(TAB)).toEqual(NONE);
    // From then on it is known again.
    vi.advanceTimersByTime(5_000);
    noteWorkerAnswers(TAB, [answer(PROFILE, 1_000)]);
    expect(getSiteWorkerAnswersState(TAB).addresses).toEqual([PROFILE]);
  });

  it('the same address answered again is judged again', () => {
    noteWorkerAnswers(TAB, [answer(PROFILE, 1_000)]);
    vi.advanceTimersByTime(2_000);
    const again = answer(PROFILE, 500);
    workerAsks?.(SITE, again.from + 1);
    noteWorkerAnswers(TAB, [again]);
    expect(getSiteWorkerAnswersState(TAB)).toEqual(NONE);
    expect(told()).toEqual([TAB, TAB]);
  });
});

describe('what a rule has to do with it', () => {
  it.each<[string, () => Rule[]]>([
    ['no rule matches the address', () => [ruleOn('r1', 'app.openheaders.io/api/')]],
    ['the rule acts in the page, not at the network', () => [delayOn('r1', 'app.openheaders.io/')]],
  ])('nothing is said where %s', (_what, inForce) => {
    comeIntoForce(inForce());
    noteWorkerAnswers(TAB, [answer(LOGO, 1_000)]);
    expect(getSiteWorkerAnswersState(TAB)).toEqual(NONE);
  });

  it('a tab under the debugger is left alone: that one goes past its worker', () => {
    underDebugger.add(TAB);
    noteWorkerAnswers(TAB, [answer(PROFILE, 1_000)]);
    expect(getSiteWorkerAnswersState(TAB)).toEqual(NONE);

    underDebugger.clear();
    noteWorkerAnswers(TAB, [answer(PROFILE, 1_000)]);
    underDebugger.add(TAB);
    expect(getSiteWorkerAnswersState(TAB)).toEqual(NONE);
  });

  it('nothing is said of an answer from before the rules last came into force: it was given under other rules', () => {
    // Another rule was in force all along, so the worker's requests were listened for.
    const early = answer(LOGO, 0);
    vi.advanceTimersByTime(1_000);
    comeIntoForce([ruleOn('r1', 'app.openheaders.io/api/'), ruleOn('r2', 'app.openheaders.io/logo')]);
    vi.advanceTimersByTime(1_000);
    noteWorkerAnswers(TAB, [early, answer(PROFILE, 500)]);
    expect(getSiteWorkerAnswersState(TAB).addresses).toEqual([PROFILE]);
  });

  it('an answer judged under the rules before stays said through a change that leaves its rule', () => {
    noteWorkerAnswers(TAB, [answer(PROFILE, 1_000)]);
    vi.advanceTimersByTime(1_000);
    comeIntoForce([ruleOn('r1', 'app.openheaders.io/api/'), ruleOn('r2', 'app.openheaders.io/logo')]);
    noteWorkerAnswers(TAB, [answer(PROFILE, 2_000)]);
    expect(getSiteWorkerAnswersState(TAB).addresses).toEqual([PROFILE]);
  });

  it('an address no rule matches any more is no longer said, once the browser has the rules', () => {
    noteWorkerAnswers(TAB, [answer(PROFILE, 2_000), answer(LOGO, 1_000)]);
    broadcastSpy.mockClear();
    comeIntoForce([ruleOn('r2', 'app.openheaders.io/logo')]);
    // The logo's answer was never judged: no rule matched it when the page was looked at.
    expect(getSiteWorkerAnswersState(TAB)).toEqual(NONE);
    expect(told()).toEqual([TAB]);
  });

  it('a worker’s requests are listened for only while a rule the network carries out is in force', () => {
    expect(workerAsks).not.toBeNull();
    comeIntoForce([delayOn('r1', 'app.openheaders.io/')]);
    expect(workerAsks).toBeNull();
    comeIntoForce([]);
    expect(workerAsks).toBeNull();
    comeIntoForce([ruleOn('r1', 'app.openheaders.io/api/')]);
    expect(workerAsks).not.toBeNull();
    // The listening began anew: what the worker asked before it is not known.
    noteWorkerAnswers(TAB, [answer(PROFILE, 1_000)]);
    expect(getSiteWorkerAnswersState(TAB)).toEqual(NONE);
  });
});

describe('what a tab’s line is told', () => {
  it('is told once of a change, and not at a look that finds the same', () => {
    const made = answer(PROFILE, 1_000);
    noteWorkerAnswers(TAB, [made]);
    noteWorkerAnswers(TAB, [made]);
    expect(told()).toEqual([TAB]);
    noteWorkerAnswers(TAB, []);
    noteWorkerAnswers(TAB, []);
    expect(told()).toEqual([TAB, TAB]);
    expect(getSiteWorkerAnswersState(TAB)).toEqual(NONE);
  });

  it('goes with the page: another page on the tab, or the tab closed, has no worker’s answer on it', () => {
    noteWorkerAnswers(TAB, [answer(PROFILE, 1_000)]);
    broadcastSpy.mockClear();
    forgetSiteWorkerAnswersForTab(TAB);
    expect(getSiteWorkerAnswersState(TAB)).toEqual(NONE);
    expect(told()).toEqual([TAB]);
    forgetSiteWorkerAnswersForTab(TAB);
    expect(told()).toEqual([TAB]);
  });
});

describe('before it is started', () => {
  it('nothing is judged, said or listened for: a browser that does not say where a worker’s answer came from', () => {
    __resetSiteWorkerAnswersForTests();
    __resetSiteWorkerRequestsForTests();
    workerAsks = null;
    judgeWorkerAnswersForRulesInForce();
    noteWorkerAnswers(TAB, [answer(PROFILE, 1_000)]);
    expect([getSiteWorkerAnswersState(TAB), told(), workerAsks]).toEqual([NONE, [], null]);
  });
});
