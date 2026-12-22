import type { RequestRecord } from '@openheaders/core/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  __internals,
  __resetForTests,
  clearTab,
  getTabSnapshot,
  isTracked,
  onMainFrameError,
  onPageCommit,
  recordAnsweredOffNetwork,
  recordNetworkFire,
  recordObservedFire,
  recordScriptableFire,
  startTracking,
  stopTracking,
  subscribeFiresAll,
  subscribeSilentMatches,
  updateRequestDeliveryMode,
} from '@/background/modules/tab-telemetry';

// ── Fixture helpers ──────────────────────────────────────────────────

const DNR_META = {
  resourceType: 'xmlhttprequest' as const,
  pattern: '*://*.openheaders.io/*',
  deferred: false,
};

const DEFERRED_META = {
  resourceType: 'xmlhttprequest' as const,
  pattern: '*://*.openheaders.io/*',
  deferred: true,
};

const SCRIPTABLE_META = {
  resourceType: 'xmlhttprequest' as const,
  pattern: '*://*.openheaders.io/*',
};

const MAIN_FRAME_META = {
  resourceType: 'main_frame' as const,
  pattern: '*://openheaders.io/',
  deferred: false,
};

beforeEach(() => {
  vi.useFakeTimers();
  __resetForTests();
});

afterEach(() => {
  vi.useRealTimers();
});

// ── Tracking lifecycle ───────────────────────────────────────────────

describe('tab-telemetry — tracking lifecycle', () => {
  it('first reason starts tracking; subsequent reasons stack', () => {
    expect(isTracked(1)).toBe(false);
    startTracking(1, 'active-popup');
    expect(isTracked(1)).toBe(true);
    startTracking(1, 'test:abc');
    expect(isTracked(1)).toBe(true);
    expect(__internals.tabCount).toBe(1);
  });

  it('stopTracking removes only the given reason; state persists while others remain', () => {
    startTracking(1, 'active-popup');
    startTracking(1, 'test:abc');
    stopTracking(1, 'active-popup');
    expect(isTracked(1)).toBe(true);
    stopTracking(1, 'test:abc');
    expect(isTracked(1)).toBe(false);
  });

  it('startTracking is idempotent for duplicate reasons', () => {
    startTracking(1, 'active-popup');
    startTracking(1, 'active-popup');
    stopTracking(1, 'active-popup');
    expect(isTracked(1)).toBe(false);
  });

  it('stopTracking on unknown tab is a no-op', () => {
    expect(() => stopTracking(42, 'active-popup')).not.toThrow();
    expect(isTracked(42)).toBe(false);
  });

  it('clearTab removes all state regardless of reasons', () => {
    startTracking(1, 'active-popup');
    startTracking(1, 'test:abc');
    clearTab(1);
    expect(isTracked(1)).toBe(false);
  });
});

// ── Scriptable fires ─────────────────────────────────────────────────

describe('tab-telemetry — scriptable fires', () => {
  it('is a no-op for untracked tabs', () => {
    recordScriptableFire(1, 'rule-a', 'https://api.openheaders.io/x', 100, SCRIPTABLE_META);
    expect(getTabSnapshot(1).fires).toHaveLength(0);
    expect(isTracked(1)).toBe(false);
  });

  it('appends scriptable fires with evidence=confirmed and increments counters', () => {
    startTracking(1, 'active-popup');
    recordScriptableFire(1, 'rule-a', 'https://api.openheaders.io/x', 100, SCRIPTABLE_META);
    recordScriptableFire(1, 'rule-a', 'https://api.openheaders.io/y', 200, SCRIPTABLE_META);
    recordScriptableFire(1, 'rule-b', 'https://api.openheaders.io/z', 300, SCRIPTABLE_META);

    const snap = getTabSnapshot(1);
    expect(snap.fires).toHaveLength(3);
    expect(snap.fires[0]).toMatchObject({ ruleUid: 'rule-a', evidence: 'confirmed', t: 100 });
    expect(snap.fires[2]).toMatchObject({ ruleUid: 'rule-b', evidence: 'confirmed', t: 300 });
    expect(snap.counters).toEqual({ 'rule-a': 2, 'rule-b': 1 });
  });

  it('populates byRule unique maps with insertion-ordered records', () => {
    startTracking(1, 'active-popup');
    recordScriptableFire(1, 'rule-a', 'https://api.openheaders.io/x', 100, SCRIPTABLE_META);
    recordScriptableFire(1, 'rule-a', 'https://api.openheaders.io/y', 200, SCRIPTABLE_META);

    const snap = getTabSnapshot(1);
    expect(snap.byRule['rule-a']?.map((r) => r.url)).toEqual([
      'https://api.openheaders.io/x',
      'https://api.openheaders.io/y',
    ]);
    expect(snap.uniqueRequestCount).toBe(2);
  });

  it('re-observing a URL keeps uniques at 1 and moves it to the LRU tail', () => {
    startTracking(1, 'active-popup');
    recordScriptableFire(1, 'rule-a', 'https://api.openheaders.io/x', 100, SCRIPTABLE_META);
    recordScriptableFire(1, 'rule-a', 'https://api.openheaders.io/y', 200, SCRIPTABLE_META);
    recordScriptableFire(1, 'rule-a', 'https://api.openheaders.io/x', 300, SCRIPTABLE_META);

    const snap = getTabSnapshot(1);
    // Counter = 3 events; byRule still has 2 unique URLs, x moved to the tail.
    expect(snap.counters['rule-a']).toBe(3);
    expect(snap.byRule['rule-a']?.map((r) => r.url)).toEqual([
      'https://api.openheaders.io/y',
      'https://api.openheaders.io/x',
    ]);
  });

  it('fire log is capped but counters keep growing past the cap', () => {
    startTracking(1, 'active-popup');
    const cap = __internals.MAX_FIRES_PER_TAB;
    for (let i = 0; i < cap + 50; i++) {
      recordScriptableFire(1, 'rule-a', `https://api.openheaders.io/${i}`, i, SCRIPTABLE_META);
    }
    const snap = getTabSnapshot(1);
    expect(snap.fires).toHaveLength(cap);
    expect(snap.fires[0]?.t).toBe(50);
    expect(snap.counters['rule-a']).toBe(cap + 50);
  });

  it('uniquesByRule is LRU-capped at MAX_UNIQUE_URLS_PER_RULE per rule', () => {
    startTracking(1, 'active-popup');
    // Temporarily we can't change the cap, so this is a shape assertion rather
    // than a value one — verify that insertion past the cap evicts oldest.
    const cap = __internals.MAX_UNIQUE_URLS_PER_RULE;
    for (let i = 0; i < cap + 5; i++) {
      recordScriptableFire(1, 'rule-a', `https://api.openheaders.io/item/${i}`, i, SCRIPTABLE_META);
    }
    const snap = getTabSnapshot(1);
    expect(snap.byRule['rule-a']).toHaveLength(cap);
    // Oldest 5 should have been evicted — item/0..4 gone, item/5..cap+4 kept.
    const urls = snap.byRule['rule-a']!.map((r) => r.url);
    expect(urls[0]).toBe('https://api.openheaders.io/item/5');
    expect(urls[urls.length - 1]).toBe(`https://api.openheaders.io/item/${cap + 4}`);
  });
});

// ── Observed fires (pure DNR path) ───────────────────────────────────

describe('tab-telemetry — observed fires (non-deferred rule types)', () => {
  it('no-op for untracked tabs', () => {
    recordObservedFire(1, 'rule-a', 'https://openheaders.io/api', 'req-1', 100, DNR_META);
    expect(getTabSnapshot(1).fires).toHaveLength(0);
  });

  it('sub-resource observation attributes to current page immediately with matched evidence', () => {
    startTracking(1, 'active-popup');
    recordObservedFire(1, 'rule-a', 'https://openheaders.io/api', 'req-xhr-1', 100, DNR_META);

    const snap = getTabSnapshot(1);
    expect(snap.fires).toHaveLength(1);
    expect(snap.fires[0]).toMatchObject({ ruleUid: 'rule-a', evidence: 'matched', t: 100 });
    expect(snap.counters).toEqual({ 'rule-a': 1 });
  });

  it('dedupes by (ruleUid, requestId) — redirect re-observation does not double-count', () => {
    startTracking(1, 'active-popup');
    recordObservedFire(1, 'rule-a', 'https://openheaders.io/api', 'req-1', 100, DNR_META);
    recordObservedFire(1, 'rule-a', 'https://openheaders.io/api', 'req-1', 101, DNR_META);
    recordObservedFire(1, 'rule-a', 'https://openheaders.io/api', 'req-2', 100, DNR_META);

    expect(getTabSnapshot(1).counters['rule-a']).toBe(2);
  });

  it('main-frame observed fires are buffered until commit', () => {
    startTracking(1, 'active-popup');
    recordObservedFire(1, 'rule-delay', 'https://openheaders.io/', 'req-mainframe', 100, MAIN_FRAME_META);

    expect(getTabSnapshot(1).fires).toHaveLength(0);
    expect(getTabSnapshot(1).counters).toEqual({});
  });
});

// ── A request answered with nothing sent to the network ──────────────

describe('tab-telemetry — a request that never reached the network', () => {
  const everyRule = (): boolean => true;

  /** What each kind of subscriber was told, by rule and evidence. */
  function listen() {
    const fires: string[] = [];
    const silent: string[] = [];
    subscribeFiresAll((_tabId, record) => fires.push(`${record.ruleUid}:${record.requestId}:${record.evidence}`));
    subscribeSilentMatches((_tabId, record) => silent.push(`${record.ruleUid}:${record.requestId}:${record.evidence}`));
    return { fires, silent };
  }

  it('takes a counted match back: out of the log and the counts, told again as silent', () => {
    startTracking(1, 't');
    const told = listen();
    recordObservedFire(1, 'rule-a', 'https://openheaders.io/api', 'req-1', 100, DNR_META);
    recordAnsweredOffNetwork(1, 'req-1', everyRule);

    expect(getTabSnapshot(1)).toEqual({ counters: {}, fires: [], byRule: {}, uniqueRequestCount: 0 });
    expect(told.fires).toEqual(['rule-a:req-1:matched']);
    expect(told.silent).toEqual(['rule-a:req-1:silent']);
  });

  it('leaves the other requests of the rule counted, and its address with the one that did reach the network', () => {
    startTracking(1, 't');
    recordObservedFire(1, 'rule-a', 'https://openheaders.io/api', 'req-1', 100, DNR_META);
    recordObservedFire(1, 'rule-a', 'https://openheaders.io/api', 'req-2', 200, DNR_META);
    recordObservedFire(1, 'rule-a', 'https://openheaders.io/other', 'req-3', 300, DNR_META);
    recordAnsweredOffNetwork(1, 'req-2', everyRule);

    const snap = getTabSnapshot(1);
    expect(snap.counters).toEqual({ 'rule-a': 2 });
    expect(snap.fires.map((fire) => fire.requestId)).toEqual(['req-1', 'req-3']);
    expect(snap.byRule['rule-a'].map((record) => record.requestId).sort()).toEqual(['req-1', 'req-3']);
  });

  it('takes back only the rules the caller names, and never a report', () => {
    startTracking(1, 't');
    const told = listen();
    recordObservedFire(1, 'rule-network', 'https://openheaders.io/api', 'req-1', 100, DNR_META);
    recordObservedFire(1, 'rule-page', 'https://openheaders.io/api', 'req-1', 100, DNR_META);
    recordNetworkFire(1, {
      ruleUid: 'rule-reported',
      url: 'https://openheaders.io/api',
      pattern: '*',
      resourceType: 'xmlhttprequest',
      t: 100,
      evidence: 'confirmed',
      requestId: 'req-1',
    });
    recordAnsweredOffNetwork(1, 'req-1', (ruleUid) => ruleUid !== 'rule-page');

    expect(getTabSnapshot(1).counters).toEqual({ 'rule-page': 1, 'rule-reported': 1 });
    expect(told.silent).toEqual(['rule-network:req-1:silent']);
  });

  it('a match still waiting for a report lands as silent when none comes, and is never counted', () => {
    startTracking(1, 't');
    const told = listen();
    recordObservedFire(1, 'rule-a', 'https://openheaders.io/api', 'req-1', 100, DEFERRED_META);
    recordAnsweredOffNetwork(1, 'req-1', everyRule);
    expect(told.silent).toEqual([]);

    vi.advanceTimersByTime(__internals.FALLBACK_WINDOW_MS);
    expect(getTabSnapshot(1).counters).toEqual({});
    expect(told).toEqual({ fires: [], silent: ['rule-a:req-1:silent'] });
  });

  it('a report that comes for a waiting match still wins, with the request it was', () => {
    startTracking(1, 't');
    const told = listen();
    recordObservedFire(1, 'rule-a', 'https://openheaders.io/api', 'req-1', 100, DEFERRED_META);
    recordAnsweredOffNetwork(1, 'req-1', everyRule);
    recordScriptableFire(1, 'rule-a', 'https://openheaders.io/api', 200, SCRIPTABLE_META);
    vi.advanceTimersByTime(__internals.FALLBACK_WINDOW_MS);

    expect(getTabSnapshot(1).counters).toEqual({ 'rule-a': 1 });
    expect(told).toEqual({ fires: ['rule-a:req-1:confirmed'], silent: [] });
  });

  it('a page’s own document waits for its commit, and lands there as silent', () => {
    startTracking(1, 't');
    const told = listen();
    recordObservedFire(1, 'rule-a', 'https://openheaders.io/', 'req-doc', 100, MAIN_FRAME_META);
    recordAnsweredOffNetwork(1, 'req-doc', everyRule);
    expect(told.silent).toEqual([]);

    onPageCommit(1, 'https://openheaders.io/', new Set(['req-doc']));
    expect(getTabSnapshot(1).counters).toEqual({});
    expect(told).toEqual({ fires: [], silent: ['rule-a:req-doc:silent'] });
  });

  it('is a no-op for an untracked tab and for a request with no record', () => {
    recordAnsweredOffNetwork(9, 'req-1', everyRule);
    startTracking(1, 't');
    recordObservedFire(1, 'rule-a', 'https://openheaders.io/api', 'req-1', 100, DNR_META);
    recordAnsweredOffNetwork(1, 'req-other', everyRule);
    expect(getTabSnapshot(1).counters).toEqual({ 'rule-a': 1 });
  });
});

// ── Shadow arbitration propagation ───────────────────────────────────

describe('tab-telemetry — shadowedBy propagation', () => {
  it('carries shadowedBy from ObservedFireMeta into the stored RequestRecord', () => {
    startTracking(1, 'active-popup');
    const shadowedBy = { uid: 'block-1', name: 'Block ads', kind: 'block-terminal' as const };
    recordObservedFire(1, 'rule-header', 'https://api.openheaders.io/x', 'req-1', 100, { ...DNR_META, shadowedBy });

    const snap = getTabSnapshot(1);
    expect(snap.fires[0]?.shadowedBy).toEqual(shadowedBy);
    expect(snap.byRule['rule-header']?.[0]?.shadowedBy).toEqual(shadowedBy);
  });

  it('omits shadowedBy when the arbitrator has no claim', () => {
    startTracking(1, 'active-popup');
    recordObservedFire(1, 'rule-header', 'https://api.openheaders.io/x', 'req-1', 100, DNR_META);

    const snap = getTabSnapshot(1);
    expect(snap.fires[0]?.shadowedBy).toBeUndefined();
  });

  it('scriptable fires never carry shadowedBy (ground truth — the rule ran)', () => {
    startTracking(1, 'active-popup');
    recordScriptableFire(1, 'rule-mock', 'https://api.openheaders.io/x', 100, SCRIPTABLE_META);
    const snap = getTabSnapshot(1);
    expect(snap.fires[0]?.shadowedBy).toBeUndefined();
  });
});

// ── Scriptable fallback window (deferred rule types) ────────────────

describe('tab-telemetry — deferred observed + 500ms scriptable fallback', () => {
  it('observed then scriptable within the window: scriptable wins, no double-count', () => {
    startTracking(1, 'active-popup');
    recordObservedFire(1, 'rule-mock', 'https://api.openheaders.io/x', 'req-1', 100, DEFERRED_META);
    // Nothing visible yet — buffered.
    expect(getTabSnapshot(1).fires).toHaveLength(0);

    vi.advanceTimersByTime(200);
    recordScriptableFire(1, 'rule-mock', 'https://api.openheaders.io/x', 300, SCRIPTABLE_META);

    const snap = getTabSnapshot(1);
    expect(snap.fires).toHaveLength(1);
    expect(snap.fires[0]).toMatchObject({ ruleUid: 'rule-mock', evidence: 'confirmed', t: 300 });
    expect(snap.counters).toEqual({ 'rule-mock': 1 });

    // Advance past the fallback window to prove the observed timer was cancelled.
    vi.advanceTimersByTime(1000);
    expect(getTabSnapshot(1).counters['rule-mock']).toBe(1);
  });

  it('observed with no scriptable within the window: promoted as matched-fallback', () => {
    startTracking(1, 'active-popup');
    recordObservedFire(1, 'rule-mock', 'https://api.openheaders.io/x', 'req-1', 100, DEFERRED_META);
    expect(getTabSnapshot(1).fires).toHaveLength(0);

    vi.advanceTimersByTime(__internals.FALLBACK_WINDOW_MS);

    const snap = getTabSnapshot(1);
    expect(snap.fires).toHaveLength(1);
    expect(snap.fires[0]).toMatchObject({ ruleUid: 'rule-mock', evidence: 'matched-fallback', t: 100 });
    expect(snap.counters).toEqual({ 'rule-mock': 1 });
  });

  it('scriptable first then observed within the window: observed suppressed', () => {
    startTracking(1, 'active-popup');
    recordScriptableFire(1, 'rule-mock', 'https://api.openheaders.io/x', 100, SCRIPTABLE_META);
    expect(getTabSnapshot(1).counters['rule-mock']).toBe(1);

    vi.advanceTimersByTime(200);
    recordObservedFire(1, 'rule-mock', 'https://api.openheaders.io/x', 'req-1', 300, DEFERRED_META);

    // Still just the one scriptable fire — observed was suppressed.
    const snap = getTabSnapshot(1);
    expect(snap.fires).toHaveLength(1);
    expect(snap.counters['rule-mock']).toBe(1);

    vi.advanceTimersByTime(1000);
    expect(getTabSnapshot(1).counters['rule-mock']).toBe(1);
  });

  it('suppressForMs stretches the window — a delay-held request observed after delayMs stays suppressed', () => {
    startTracking(1, 'active-popup');
    // A delay wrapper fires at fetch time but holds the request 600ms —
    // the observed twin lands past the standard 500ms window.
    recordScriptableFire(1, 'rule-delay', 'https://api.openheaders.io/x', 100, {
      ...SCRIPTABLE_META,
      suppressForMs: 600,
    });

    vi.advanceTimersByTime(600);
    recordObservedFire(1, 'rule-delay', 'https://api.openheaders.io/x', 'req-1', 700, DEFERRED_META);
    vi.advanceTimersByTime(1000);

    // Still just the one scriptable fire — the stretched window covered it.
    const snap = getTabSnapshot(1);
    expect(snap.fires).toHaveLength(1);
    expect(snap.counters['rule-delay']).toBe(1);

    // A genuinely new request past the stretched window counts again.
    recordObservedFire(1, 'rule-delay', 'https://api.openheaders.io/x', 'req-2', 1700, DEFERRED_META);
    vi.advanceTimersByTime(__internals.FALLBACK_WINDOW_MS);
    expect(getTabSnapshot(1).counters['rule-delay']).toBe(2);
  });

  it('late scriptable (after fallback window): both records exist — fallback + confirmed', () => {
    startTracking(1, 'active-popup');
    recordObservedFire(1, 'rule-mock', 'https://api.openheaders.io/x', 'req-1', 100, DEFERRED_META);

    vi.advanceTimersByTime(__internals.FALLBACK_WINDOW_MS);
    // Fallback has fired — record promoted.
    expect(getTabSnapshot(1).counters['rule-mock']).toBe(1);
    expect(getTabSnapshot(1).fires[0]?.evidence).toBe('matched-fallback');

    // A scriptable fire at t+600ms is a genuinely separate signal.
    recordScriptableFire(1, 'rule-mock', 'https://api.openheaders.io/x', 700, SCRIPTABLE_META);

    // Counter is now 2 (two events), but byRule is still 1 unique URL —
    // the second observation upgraded the existing record to 'confirmed'
    // and moved it to the LRU tail.
    const snap = getTabSnapshot(1);
    expect(snap.counters['rule-mock']).toBe(2);
    expect(snap.byRule['rule-mock']).toHaveLength(1);
    expect(snap.byRule['rule-mock']?.[0]?.evidence).toBe('confirmed');
  });

  it('non-deferred observed fires ignore the window and record immediately', () => {
    startTracking(1, 'active-popup');
    recordObservedFire(1, 'rule-block', 'https://ads.openheaders.io/tracker', 'req-1', 100, DNR_META);
    // Immediate — no buffering for non-deferred types.
    expect(getTabSnapshot(1).counters['rule-block']).toBe(1);
    expect(getTabSnapshot(1).fires[0]?.evidence).toBe('matched');
  });

  it('clearTab cancels any pending fallback timers', () => {
    startTracking(1, 'active-popup');
    recordObservedFire(1, 'rule-mock', 'https://api.openheaders.io/x', 'req-1', 100, DEFERRED_META);
    clearTab(1);
    // Timer was cancelled — advancing time past the window must not resurrect state.
    vi.advanceTimersByTime(1000);
    expect(isTracked(1)).toBe(false);
    expect(getTabSnapshot(1).fires).toHaveLength(0);
  });
});

// ── Scriptable network-identity adoption ────────────────────────────

describe('tab-telemetry — a rule whose report is its only proof', () => {
  const PROVEN_META = { ...DEFERRED_META, isProvenByReport: true };
  const URL_ = 'https://api.openheaders.io/x';

  it('is not counted for a request no report came for, however long that is', () => {
    startTracking(1, 't');
    recordObservedFire(1, 'r1', URL_, 'req-1', 100, PROVEN_META);
    vi.advanceTimersByTime(60_000);
    expect(getTabSnapshot(1).fires).toEqual([]);
  });

  it('is counted once by a report that comes late, which says which request it was', () => {
    startTracking(1, 't');
    recordObservedFire(1, 'r1', URL_, 'req-1', 100, PROVEN_META);
    vi.advanceTimersByTime(5_000);
    recordScriptableFire(1, 'r1', URL_, 5_100, SCRIPTABLE_META);
    vi.advanceTimersByTime(60_000);
    expect(getTabSnapshot(1).fires).toMatchObject([{ ruleUid: 'r1', requestId: 'req-1', evidence: 'confirmed' }]);
  });

  it('keeps no more of them than it needs', () => {
    startTracking(1, 't');
    for (let i = 0; i < 1_200; i++) recordObservedFire(1, 'r1', `${URL_}/${i}`, `req-${i}`, i, PROVEN_META);
    expect(__internals.getState(1)?.pendingFallback.size).toBe(1_000);
    recordScriptableFire(1, 'r1', `${URL_}/1199`, 2_000, SCRIPTABLE_META);
    expect(getTabSnapshot(1).fires).toMatchObject([{ requestId: 'req-1199' }]);
  });
});

describe('tab-telemetry — scriptable fires adopt the observed network identity', () => {
  it('drained fallback: confirmed record carries the observed requestId + resourceType', () => {
    startTracking(1, 'active-popup');
    recordObservedFire(1, 'rule-mock', 'https://api.openheaders.io/x', 'req-1', 100, DEFERRED_META);

    vi.advanceTimersByTime(200);
    recordScriptableFire(1, 'rule-mock', 'https://api.openheaders.io/x', 300, SCRIPTABLE_META);

    const record = getTabSnapshot(1).fires[0]!;
    expect(record.evidence).toBe('confirmed');
    expect(record.requestId).toBe('req-1');
    expect(record.resourceType).toBe('xmlhttprequest');
  });

  it('drained fallback: CDP-namespaced store ids pass through verbatim', () => {
    startTracking(1, 'active-popup');
    recordObservedFire(1, 'rule-mock', 'https://api.openheaders.io/x', 'page::39.5', 100, DEFERRED_META);

    recordScriptableFire(1, 'rule-mock', 'https://api.openheaders.io/x', 200, SCRIPTABLE_META);

    expect(getTabSnapshot(1).fires[0]?.requestId).toBe('page::39.5');
  });

  it('pending main-frame buffer: confirmed record adopts the buffered requestId without draining it', () => {
    startTracking(1, 'active-popup');
    recordObservedFire(1, 'rule-delay', 'https://openheaders.io/', 'req-mf', 100, MAIN_FRAME_META);

    recordScriptableFire(1, 'rule-delay', 'https://openheaders.io/', 200, SCRIPTABLE_META);

    const record = getTabSnapshot(1).fires[0]!;
    expect(record).toMatchObject({ evidence: 'confirmed', requestId: 'req-mf', resourceType: 'main_frame' });

    // The buffered observation still belongs to the commit gate.
    onPageCommit(1, 'https://openheaders.io/', new Set(['req-mf']));
    expect(getTabSnapshot(1).fires[0]).toMatchObject({ evidence: 'matched', requestId: 'req-mf' });
  });

  it('late confirm: adopts the requestId of the already-promoted fallback record', () => {
    startTracking(1, 'active-popup');
    recordObservedFire(1, 'rule-mock', 'https://api.openheaders.io/x', 'req-1', 100, DEFERRED_META);
    vi.advanceTimersByTime(__internals.FALLBACK_WINDOW_MS);
    expect(getTabSnapshot(1).fires[0]?.evidence).toBe('matched-fallback');

    recordScriptableFire(1, 'rule-mock', 'https://api.openheaders.io/x', 700, SCRIPTABLE_META);

    const fires = getTabSnapshot(1).fires;
    expect(fires).toHaveLength(2);
    expect(fires[1]).toMatchObject({ evidence: 'confirmed', requestId: 'req-1' });
  });

  it('fragment-only URL differences still bind (normalized attribution)', () => {
    startTracking(1, 'active-popup');
    recordObservedFire(1, 'rule-mock', 'https://api.openheaders.io/x#a', 'req-1', 100, DEFERRED_META);

    recordScriptableFire(1, 'rule-mock', 'https://api.openheaders.io/x#b', 200, SCRIPTABLE_META);

    expect(getTabSnapshot(1).fires[0]?.requestId).toBe('req-1');
  });

  it('no observed counterpart: record stays requestId-less', () => {
    startTracking(1, 'active-popup');
    recordObservedFire(1, 'rule-mock', 'https://api.openheaders.io/other', 'req-1', 100, DEFERRED_META);

    recordScriptableFire(1, 'rule-mock', 'https://api.openheaders.io/x', 200, SCRIPTABLE_META);

    expect(getTabSnapshot(1).fires[0]?.requestId).toBeUndefined();
  });
});

// ── Page-context attribution ─────────────────────────────────────────

describe('tab-telemetry — page-context attribution', () => {
  it('onPageCommit promotes pending fires whose requestId is in the supplied matching set', () => {
    startTracking(1, 'active-popup');

    recordObservedFire(1, 'rule-delay', 'https://openheaders.io/', 'req-1', 100, MAIN_FRAME_META);

    onPageCommit(1, 'https://openheaders.io/', new Set(['req-1']));

    const snap = getTabSnapshot(1);
    expect(snap.fires).toHaveLength(1);
    expect(snap.fires[0]).toMatchObject({ ruleUid: 'rule-delay', evidence: 'matched' });
    expect(snap.counters).toEqual({ 'rule-delay': 1 });
  });

  it('onPageCommit drops pending fires whose requestId is not in the supplied matching set', () => {
    startTracking(1, 'active-popup');
    recordObservedFire(1, 'rule-a', 'https://openheaders.io/a', 'req-a', 100, MAIN_FRAME_META);
    onPageCommit(1, 'https://other-site.example/', new Set());
    expect(getTabSnapshot(1).fires).toHaveLength(0);
  });

  it('onPageCommit wipes previous-page fires so counts do not bleed across page loads', () => {
    startTracking(1, 'active-popup');
    recordScriptableFire(1, 'rule-a', 'https://openheaders.io/', 100, SCRIPTABLE_META);
    expect(getTabSnapshot(1).counters['rule-a']).toBe(1);

    onPageCommit(1, 'https://openheaders.io/other', new Set());

    const snap = getTabSnapshot(1);
    expect(snap.fires).toHaveLength(0);
    expect(snap.counters).toEqual({});
    expect(snap.byRule).toEqual({});
  });

  it('onPageCommit cancels any in-flight fallback timers', () => {
    startTracking(1, 'active-popup');
    recordObservedFire(1, 'rule-mock', 'https://api.openheaders.io/x', 'req-1', 100, DEFERRED_META);
    onPageCommit(1, 'https://openheaders.io/new', new Set());
    vi.advanceTimersByTime(1000);
    // Timer was cancelled — the abandoned observation must not appear in the new page.
    expect(getTabSnapshot(1).fires).toHaveLength(0);
  });

  it('onMainFrameError promotes pending fires for the failed requestId without needing a chain', () => {
    startTracking(1, 'active-popup');
    recordObservedFire(1, 'rule-a', 'https://openheaders.io/', 'req-1', 100, MAIN_FRAME_META);

    onMainFrameError(1, 'req-1');

    const snap = getTabSnapshot(1);
    expect(snap.fires).toHaveLength(1);
    expect(snap.fires[0]).toMatchObject({ ruleUid: 'rule-a', evidence: 'matched' });
    expect(snap.counters).toEqual({ 'rule-a': 1 });
  });

  it('onMainFrameError drops commit-gated records — the rule acts only after a commit that never happened', () => {
    startTracking(1, 'active-popup');
    recordObservedFire(1, 'rule-block', 'https://openheaders.io/', 'req-1', 100, MAIN_FRAME_META);
    recordObservedFire(1, 'rule-inject', 'https://openheaders.io/', 'req-1', 100, {
      ...MAIN_FRAME_META,
      commitGated: true,
    });

    onMainFrameError(1, 'req-1');

    const snap = getTabSnapshot(1);
    expect(snap.fires.map((f) => f.ruleUid)).toEqual(['rule-block']);
    expect(snap.counters).toEqual({ 'rule-block': 1 });
  });

  it('onPageCommit still promotes commit-gated records — the commit is exactly when the rule acts', () => {
    startTracking(1, 'active-popup');
    recordObservedFire(1, 'rule-inject', 'https://openheaders.io/', 'req-1', 100, {
      ...MAIN_FRAME_META,
      commitGated: true,
    });

    onPageCommit(1, 'https://openheaders.io/', new Set(['req-1']));

    const snap = getTabSnapshot(1);
    expect(snap.fires).toHaveLength(1);
    expect(snap.fires[0]).toMatchObject({ ruleUid: 'rule-inject', evidence: 'matched' });
  });
});

// ── Snapshot isolation ───────────────────────────────────────────────

describe('tab-telemetry — snapshot isolation', () => {
  it('snapshot arrays are copies — mutating them does not affect internal state', () => {
    startTracking(1, 'active-popup');
    recordScriptableFire(1, 'rule-a', 'https://openheaders.io/', 100, SCRIPTABLE_META);

    const snap = getTabSnapshot(1);
    snap.fires.push({
      ruleUid: 'injected',
      url: '',
      pattern: '*',
      resourceType: 'other',
      evidence: 'confirmed',
      t: 0,
    });

    const fresh = getTabSnapshot(1);
    expect(fresh.fires).toHaveLength(1);
    expect(fresh.fires[0]?.ruleUid).toBe('rule-a');
  });
});

// ── Delivery mode + per-rule counters ────────────────────────────────

describe('delivery mode + updateRequestDeliveryMode', () => {
  it('counters is empty on a fresh tab', () => {
    startTracking(1, 'active-popup');
    expect(getTabSnapshot(1).counters).toEqual({});
  });

  it('each fire increments the rule-uid counter', () => {
    startTracking(1, 'active-popup');

    recordObservedFire(1, 'rule-a', 'https://openheaders.io/a', 'req-1', 100, DNR_META);
    recordObservedFire(1, 'rule-b', 'https://openheaders.io/b', 'req-2', 101, DNR_META);
    recordObservedFire(1, 'rule-a', 'https://openheaders.io/c', 'req-3', 102, DNR_META);

    const snap = getTabSnapshot(1);
    expect(snap.counters).toEqual({ 'rule-a': 2, 'rule-b': 1 });
  });

  it('records carry requestId so delivery-mode back-fill can target them', () => {
    startTracking(1, 'active-popup');
    recordObservedFire(1, 'rule-a', 'https://openheaders.io/a', 'req-42', 100, DNR_META);

    const snap = getTabSnapshot(1);
    expect(snap.fires[0]?.requestId).toBe('req-42');
    expect(snap.fires[0]?.deliveryMode).toBeUndefined();
  });

  it('updateRequestDeliveryMode back-fills all records for a given requestId', () => {
    startTracking(1, 'active-popup');
    recordObservedFire(1, 'rule-a', 'https://openheaders.io/a', 'req-10', 100, DNR_META);
    recordObservedFire(1, 'rule-b', 'https://openheaders.io/a', 'req-10', 100, DNR_META);

    updateRequestDeliveryMode(1, 'req-10', 'cached');

    const snap = getTabSnapshot(1);
    expect(snap.fires.every((f) => f.deliveryMode === 'cached')).toBe(true);
    // byRule also reflects the back-fill via shared object references.
    for (const records of Object.values(snap.byRule)) {
      for (const r of records) expect(r.deliveryMode).toBe('cached');
    }
  });

  it('updateRequestDeliveryMode is a no-op for an unknown requestId', () => {
    startTracking(1, 'active-popup');
    recordObservedFire(1, 'rule-a', 'https://openheaders.io/a', 'req-10', 100, DNR_META);

    updateRequestDeliveryMode(1, 'req-never-seen', 'cached');

    expect(getTabSnapshot(1).fires[0]?.deliveryMode).toBeUndefined();
  });

  it('updateRequestDeliveryMode is a no-op for an untracked tab', () => {
    // Untracked tab — no state to update; should not throw.
    expect(() => updateRequestDeliveryMode(999, 'req-1', 'network')).not.toThrow();
  });

  it('scriptable fires have no requestId and no deliveryMode', () => {
    startTracking(1, 'active-popup');
    recordScriptableFire(1, 'rule-a', 'https://openheaders.io/a', 100, SCRIPTABLE_META);

    const record = getTabSnapshot(1).fires[0]!;
    expect(record.requestId).toBeUndefined();
    expect(record.deliveryMode).toBeUndefined();
  });

  it('back-fill reaches main-frame pending records too', () => {
    startTracking(1, 'active-popup');
    // Main-frame fires queue into pendingFires until commit.
    recordObservedFire(1, 'rule-a', 'https://openheaders.io/', 'req-mf', 100, MAIN_FRAME_META);

    updateRequestDeliveryMode(1, 'req-mf', 'network');
    // Before commit, no snapshot view of pending — but the commit path
    // must carry the back-filled mode through into fires.
    onPageCommit(1, 'https://openheaders.io/', new Set(['req-mf']));

    expect(getTabSnapshot(1).fires[0]?.deliveryMode).toBe('network');
  });
});

describe('tab-telemetry — fires of the debugger’s interception', () => {
  const fire = (requestId: string | undefined, overrides: Partial<RequestRecord> = {}): RequestRecord => ({
    ruleUid: 'rule-mock',
    url: 'https://api.openheaders.io/x',
    pattern: '/x',
    resourceType: 'xmlhttprequest',
    t: 100,
    evidence: 'confirmed',
    ...(requestId === undefined ? {} : { requestId }),
    ...overrides,
  });

  it('counts each request once, also several to one address at a time', () => {
    recordNetworkFire(1, fire('cdp-1'));
    expect(isTracked(1)).toBe(false);
    startTracking(1, 'active-popup');
    for (const id of ['cdp-1', 'cdp-2', 'cdp-2', 'cdp-3']) recordNetworkFire(1, fire(id));
    // An auth challenge names no request.
    recordNetworkFire(1, fire(undefined, { ruleUid: 'rule-auth' }));
    expect(getTabSnapshot(1).counters).toEqual({ 'rule-mock': 3, 'rule-auth': 1 });
    expect(getTabSnapshot(1).fires.map((f) => f.requestId)).toEqual(['cdp-1', 'cdp-2', 'cdp-3', undefined]);
  });

  it.each(['before', 'after'])('the page’s own document counts on that page, reported %s its commit', (when) => {
    startTracking(1, 'active-popup');
    const own = fire('cdp-doc', { resourceType: 'main_frame' });
    if (when === 'before') {
      recordNetworkFire(1, own);
      expect(getTabSnapshot(1).fires).toEqual([]);
    }
    onPageCommit(1, own.url, new Set(['cdp-doc']));
    if (when === 'after') recordNetworkFire(1, own);
    expect(getTabSnapshot(1).counters).toEqual({ 'rule-mock': 1 });
    onPageCommit(1, 'https://openheaders.io/', new Set(['cdp-next']));
    expect(getTabSnapshot(1).counters).toEqual({});
  });
});
