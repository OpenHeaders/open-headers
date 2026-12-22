import type { DelayRule, HeaderRule, Rule, RuleCondition } from '@openheaders/core/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// Mock rule-store before importing request-tracker
const mockGetRules = vi.fn<() => Rule[]>(() => []);
vi.mock('@openheaders/oracle/entity/rule-store', () => ({
  getRules: (...args: unknown[]) => mockGetRules(...(args as [])),
}));

vi.mock('@utils/browser-api', () => ({
  storage: { onChanged: { addListener: vi.fn() } },
  tabs: { query: vi.fn() },
}));

const mockSendMessage = vi.fn();
vi.mock('@utils/bridge', () => ({
  broadcast: (type: string, payload: Record<string, unknown>) => mockSendMessage({ type, ...payload }),
}));

vi.mock('@utils/logger', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

// What a site's service worker answered itself on a tab, as the two modes know it.
const mockHeldAddresses = vi.fn<(tabId: number) => readonly string[]>(() => []);
const mockMadeAddresses = vi.fn<(tabId: number) => readonly string[]>(() => []);
vi.mock('@/background/modules/net/site-worker-bypass', () => ({
  getHeldSiteWorkerAddresses: (tabId: number) => mockHeldAddresses(tabId),
}));
vi.mock('@/background/modules/net/site-worker-answers', () => ({
  getMadeSiteWorkerAddresses: (tabId: number) => mockMadeAddresses(tabId),
  noteWorkerAnswers: vi.fn(),
}));

import {
  clearAllTracking,
  getTrackedResourceMap,
  hasTrackedTab,
} from '@openheaders/oracle/tracking/tab-tracking-store';
import {
  addTrackedUrl,
  checkIfUrlMatchesAnyRule,
  doesResponseHeaderGateApprove,
  getActiveRulesForTab,
  matchRulesToRequest,
} from '@/background/modules/request-tracker';
import {
  recordObservedFire,
  __resetForTests as resetTabTelemetry,
  startTracking,
} from '@/background/modules/tab-telemetry';

// ── Helpers ──────────────────────────────────────────────────────────

function hostConditions(domains: string[]): RuleCondition[] {
  return domains.length > 0 ? [{ uid: 'tcd00041', type: 'request-domains', values: domains }] : [];
}

function filterConditions(...values: string[]): RuleCondition[] {
  return [{ uid: 'tcd00046', type: 'url-filter', values }];
}

function makeHeaderRule(overrides: Partial<HeaderRule> = {}): HeaderRule {
  return {
    schemaVersion: 5,
    uid: `rule-${Math.random().toString(36).slice(2, 6)}`,
    path: 'rules/test',
    name: 'Test Rule',
    type: 'header',
    enabled: true,
    conditions: hostConditions(['*.openheaders.io']),
    action: {
      requestHeaders: [{ uid: 'thm00073', operation: 'override', headerName: 'X-Debug', value: 'test-value' }],
      responseHeaders: [],
    },
    ...overrides,
  };
}

function seedRules(rules: Rule[]): void {
  mockGetRules.mockReturnValue(rules);
}

// ── Tests ────────────────────────────────────────────────────────────

describe('getActiveRulesForTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearAllTracking();
    mockGetRules.mockReturnValue([]);
  });

  it('returns empty array for non-trackable URLs', () => {
    const { activeRules: result } = getActiveRulesForTab(1, 'chrome://extensions');
    expect(result).toEqual([]);
  });

  it('returns empty array for empty URL', () => {
    const { activeRules: result } = getActiveRulesForTab(1, '');
    expect(result).toEqual([]);
  });

  it('returns rules whose URL conditions match the tab URL', () => {
    seedRules([
      makeHeaderRule({
        uid: 'rule-1',
        action: {
          requestHeaders: [{ uid: 'thm00074', operation: 'override', headerName: 'X-Debug', value: 'test' }],
          responseHeaders: [],
        },
        conditions: hostConditions(['*.openheaders.io']),
      }),
    ]);

    const { activeRules: result } = getActiveRulesForTab(1, 'https://api.openheaders.io/v2');
    expect(result).toHaveLength(1);
    expect(result[0]!.name).toBe('Test Rule');
    expect(result[0]!.ruleType).toBe('header');
    expect(result[0]!.isEnabled).toBe(true);
    expect(result[0]!.id).toBe('rule-1');
  });

  it('returns disabled matching rules (popup still shows them for toggling)', () => {
    seedRules([
      makeHeaderRule({
        uid: 'rule-1',
        conditions: hostConditions(['*.openheaders.io']),
        enabled: true,
      }),
      makeHeaderRule({
        uid: 'rule-2',
        action: {
          requestHeaders: [{ uid: 'thm00075', operation: 'override', headerName: 'X-Disabled', value: 'test' }],
          responseHeaders: [],
        },
        conditions: hostConditions(['*.openheaders.io']),
        enabled: false,
      }),
    ]);

    const { activeRules: result } = getActiveRulesForTab(1, 'https://api.openheaders.io/v2');
    expect(result).toHaveLength(2);
    const enabled = result.find((r) => r.id === 'rule-1');
    const disabled = result.find((r) => r.id === 'rule-2');
    expect(enabled?.isEnabled).toBe(true);
    expect(disabled?.isEnabled).toBe(false);
  });

  it('does not return rules that do not match the domain', () => {
    seedRules([
      makeHeaderRule({
        uid: 'rule-1',
        conditions: hostConditions(['*.openheaders.io']),
      }),
      makeHeaderRule({
        uid: 'rule-2',
        action: {
          requestHeaders: [{ uid: 'thm00076', operation: 'override', headerName: 'X-Other', value: 'test' }],
          responseHeaders: [],
        },
        conditions: hostConditions(['*.example.com']),
      }),
    ]);

    const { activeRules: result } = getActiveRulesForTab(1, 'https://api.openheaders.io/v2');
    expect(result).toHaveLength(1);
    expect(result[0]!.name).toBe('Test Rule');
  });

  it('returns match-all rules for any tab URL', () => {
    seedRules([
      makeHeaderRule({
        uid: 'rule-1',
        action: {
          requestHeaders: [{ uid: 'thm00077', operation: 'override', headerName: 'X-Global', value: 'value' }],
          responseHeaders: [],
        },
        conditions: filterConditions('*'),
      }),
    ]);

    const { activeRules: result } = getActiveRulesForTab(1, 'https://any-site.com/page');
    expect(result).toHaveLength(1);
    expect(result[0]!.id).toBe('rule-1');
  });

  it('skips incomplete (draft) rules', () => {
    seedRules([
      makeHeaderRule({
        uid: 'draft-rule',
        action: {
          requestHeaders: [{ uid: 'thm00078', operation: 'override', headerName: '', value: 'test' }],
          responseHeaders: [],
        },
        conditions: hostConditions([]),
      }),
    ]);

    const { activeRules: result } = getActiveRulesForTab(1, 'https://openheaders.io');
    expect(result).toHaveLength(0);
  });

  it('preserves rule uid in results', () => {
    seedRules([
      makeHeaderRule({
        uid: 'my-rule-id',
        conditions: hostConditions(['*.openheaders.io']),
      }),
    ]);

    const { activeRules: result } = getActiveRulesForTab(1, 'https://api.openheaders.io/test');
    expect(result[0]!.id).toBe('my-rule-id');
    expect(result[0]!.key).toBe('my-rule-id');
  });

  it('includes action details in results', () => {
    seedRules([
      makeHeaderRule({
        uid: 'rule-1',
        action: {
          requestHeaders: [],
          responseHeaders: [{ uid: 'thm00079', operation: 'override', headerName: 'X-Tagged', value: 'true' }],
        },
        conditions: hostConditions(['*.openheaders.io']),
      }),
    ]);

    const { activeRules: result } = getActiveRulesForTab(1, 'https://api.openheaders.io/test');
    expect(result[0]!.ruleType).toBe('header');
    expect(result[0]!.summary).toContain('X-Tagged');
  });

  it('returns rule as applicable when any previously-tracked resource URL matches', () => {
    seedRules([
      makeHeaderRule({
        uid: 'rule-1',
        conditions: hostConditions(['*.cdn.openheaders.io']),
      }),
    ]);
    addTrackedUrl(1, 'https://assets.cdn.openheaders.io/bundle.js');

    // Tab URL doesn't match the rule — but a tracked sub-resource does, so
    // the rule is still applicable to this page.
    const { activeRules: result } = getActiveRulesForTab(1, 'https://openheaders.io');
    expect(result).toHaveLength(1);
    expect(result[0]!.id).toBe('rule-1');
  });

  it('includes ws rules — a tracked socket URL makes them applicable', () => {
    seedRules([
      {
        schemaVersion: 5,
        uid: 'ws-rule-1',
        path: 'rules/test',
        name: 'WS Rule',
        type: 'ws',
        enabled: true,
        conditions: [{ uid: 'tcd00042', type: 'url-filter', values: ['*://api.openheaders.io/net/ws-echo*'] }],
        action: { operation: 'modify', direction: 'send', payload: 'patched' },
      } as Rule,
    ]);
    addTrackedUrl(1, 'ws://api.openheaders.io/net/ws-echo?case=ws-send-mod', 'websocket');

    const { activeRules: result } = getActiveRulesForTab(1, 'https://api.openheaders.io/app');
    expect(result).toHaveLength(1);
    expect(result[0]!.ruleType).toBe('ws');
  });

  it('does not duplicate the rule when both tab URL and tracked resource match', () => {
    seedRules([
      makeHeaderRule({
        uid: 'rule-1',
        conditions: hostConditions(['*.openheaders.io']),
      }),
    ]);
    addTrackedUrl(1, 'https://api.openheaders.io/data');

    const { activeRules: result } = getActiveRulesForTab(1, 'https://app.openheaders.io/dashboard');
    expect(result).toHaveLength(1);
  });
});

describe('getActiveRulesForTab — a rule a site’s service worker holds back', () => {
  const PAGE = 'https://app.openheaders.io/dashboard';
  const PROFILE = 'https://app.openheaders.io/api/profile';
  const ORDERS = 'https://app.openheaders.io/api/orders';
  const onApi = makeHeaderRule({ uid: 'rule-api', conditions: filterConditions('/api/') });

  const applying = (): string[] => getActiveRulesForTab(1, PAGE).activeRules.map((rule) => rule.id);

  beforeEach(() => {
    vi.clearAllMocks();
    clearAllTracking();
    resetTabTelemetry();
    mockHeldAddresses.mockReturnValue([]);
    mockMadeAddresses.mockReturnValue([]);
    seedRules([onApi]);
  });

  it('is left out where the worker answered itself the only address it matches, in either mode', () => {
    addTrackedUrl(1, PROFILE);
    expect(applying()).toEqual(['rule-api']);

    mockHeldAddresses.mockReturnValue([`${PROFILE}#top`]);
    expect(applying()).toEqual([]);
    expect(mockHeldAddresses).toHaveBeenCalledWith(1);

    mockHeldAddresses.mockReturnValue([]);
    mockMadeAddresses.mockReturnValue([PROFILE]);
    expect(applying()).toEqual([]);
  });

  it('stays where it matches another address the page asked for: it may yet run there', () => {
    addTrackedUrl(1, PROFILE);
    addTrackedUrl(1, ORDERS);
    mockMadeAddresses.mockReturnValue([PROFILE]);
    expect(applying()).toEqual(['rule-api']);
  });

  it('stays where it matches the tab’s own address', () => {
    seedRules([makeHeaderRule({ uid: 'rule-site', conditions: hostConditions(['app.openheaders.io']) })]);
    addTrackedUrl(1, PROFILE);
    mockMadeAddresses.mockReturnValue([PROFILE]);
    expect(applying()).toEqual(['rule-site']);
  });

  it('stays where it has fired on the tab', () => {
    addTrackedUrl(1, PROFILE);
    mockHeldAddresses.mockReturnValue([PROFILE]);
    startTracking(1, 'test');
    recordObservedFire(1, 'rule-api', PROFILE, 'req-1', 100, {
      resourceType: 'xmlhttprequest',
      pattern: '/api/',
      deferred: false,
    });
    expect(applying()).toEqual(['rule-api']);
  });

  it('stays where the page’s own script carries it out: a worker does not hold that back', () => {
    const delay: DelayRule = { ...onApi, uid: 'rule-delay', type: 'delay', action: { delayMs: 250 } };
    seedRules([delay]);
    addTrackedUrl(1, PROFILE);
    mockMadeAddresses.mockReturnValue([PROFILE]);
    expect(applying()).toEqual(['rule-delay']);
  });
});

describe('checkIfUrlMatchesAnyRule', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearAllTracking();
    mockGetRules.mockReturnValue([]);
  });

  it('returns true when URL matches an enabled rule', () => {
    seedRules([
      makeHeaderRule({
        conditions: hostConditions(['*.openheaders.io']),
        enabled: true,
      }),
    ]);
    expect(checkIfUrlMatchesAnyRule('https://api.openheaders.io/v2')).toBe(true);
  });

  it('returns true when URL matches a disabled rule (tracks for Active tab)', () => {
    seedRules([
      makeHeaderRule({
        conditions: hostConditions(['*.openheaders.io']),
        enabled: false,
      }),
    ]);
    expect(checkIfUrlMatchesAnyRule('https://api.openheaders.io/v2')).toBe(true);
  });

  it('returns false when URL matches no rules', () => {
    seedRules([
      makeHeaderRule({
        conditions: hostConditions(['*.example.com']),
      }),
    ]);
    expect(checkIfUrlMatchesAnyRule('https://api.openheaders.io/v2')).toBe(false);
  });

  it('returns false when no rules exist', () => {
    seedRules([]);
    expect(checkIfUrlMatchesAnyRule('https://api.openheaders.io/v2')).toBe(false);
  });

  it('matches path-based patterns against full URLs', () => {
    seedRules([
      makeHeaderRule({
        conditions: filterConditions('github.githubassets.com/assets'),
      }),
    ]);
    expect(checkIfUrlMatchesAnyRule('https://github.githubassets.com/assets/37160-72dc5a515abc7d3b.js')).toBe(true);
  });
});

describe('matchRulesToRequest', () => {
  it('a socket is in no rule that names a method, and in one that leaves some out', () => {
    const naming = (type: RuleCondition['type'], uid: string): Rule =>
      makeHeaderRule({
        uid,
        conditions: [...filterConditions('live.openheaders.io'), { uid: 'm', type, values: ['GET'] }],
      });
    seedRules([naming('request-methods', 'named'), naming('exclude-request-methods', 'left-out')]);
    const takenBy = (resourceType: string): string[] =>
      matchRulesToRequest('wss://live.openheaders.io/x', { method: 'GET', resourceType }).map(({ uid }) => uid);
    expect(takenBy('websocket')).toEqual(['left-out']);
    expect(takenBy('xmlhttprequest')).toEqual(['named']);
  });

  it('tells a rule only the page’s script can carry out from one the browser has a part in', () => {
    const merge = { uid: 'h1', operation: 'merge' as const, headerName: 'X-A', value: '1' };
    const set = { uid: 'h2', operation: 'override' as const, headerName: 'X-B', value: '2' };
    const rule = (uid: string, requestHeaders: HeaderRule['action']['requestHeaders']): Rule =>
      makeHeaderRule({ uid, action: { requestHeaders, responseHeaders: [] } });
    seedRules([rule('merges', [merge]), rule('both', [merge, set]), rule('sets', [set])]);
    const alone = matchRulesToRequest('https://api.openheaders.io/v2').map((m) => [
      m.uid,
      m.isPageScriptAlone === true,
    ]);
    expect(alone).toEqual([
      ['merges', true],
      ['both', false],
      ['sets', false],
    ]);
  });

  beforeEach(() => {
    vi.clearAllMocks();
    mockGetRules.mockReturnValue([]);
  });

  it('returns uid, name, type, pattern, and deferred flag for every enabled matching rule', () => {
    seedRules([
      makeHeaderRule({
        uid: 'rule-1',
        type: 'header',
        conditions: hostConditions(['*.openheaders.io']),
      }),
      makeHeaderRule({
        uid: 'rule-2',
        type: 'header',
        conditions: hostConditions(['*.example.com']),
      }),
    ]);

    const result = matchRulesToRequest('https://api.openheaders.io/v2');
    expect(result).toHaveLength(1);
    expect(result[0]!).toEqual({
      uid: 'rule-1',
      name: 'Test Rule',
      type: 'header',
      pattern: 'openheaders.io',
      // Plain override header rule — no merge action, so not deferred.
      deferred: false,
      // Arbitration metadata — normalized X-Debug / override → request-side set.
      headerOps: [{ side: 'request', operation: 'set', name: 'x-debug' }],
    });
  });

  it('marks header rules with a request-header merge operation as deferred', () => {
    seedRules([
      makeHeaderRule({
        uid: 'rule-1',
        conditions: hostConditions(['*.openheaders.io']),
        action: {
          requestHeaders: [
            {
              uid: 'thm00080',
              operation: 'merge',
              headerName: 'X-Stacked',
              value: 'a',
              mergeSeparator: ',',
            },
          ],
          responseHeaders: [],
        },
      }),
    ]);
    const result = matchRulesToRequest('https://api.openheaders.io/v2');
    expect(result[0]!.deferred).toBe(true);
  });

  it('marks header rules with a response-header merge operation as deferred', () => {
    seedRules([
      makeHeaderRule({
        uid: 'rule-1',
        conditions: hostConditions(['*.openheaders.io']),
        action: {
          requestHeaders: [],
          responseHeaders: [
            {
              uid: 'thm00081',
              operation: 'merge',
              headerName: 'X-Stacked',
              value: 'a',
              mergeSeparator: ',',
            },
          ],
        },
      }),
    ]);
    const result = matchRulesToRequest('https://api.openheaders.io/v2');
    expect(result[0]!.deferred).toBe(true);
  });

  it('marks graphql-filtered response rules contentGated; unfiltered ones stay attributable', () => {
    const gqlAction = {
      responseSource: 'mock' as const,
      bodyType: 'static' as const,
      responseBody: '{"data":{}}',
      statusCode: 200,
      contentType: 'application/json',
      responseHeaders: {},
      resourceType: 'graphql' as const,
    };
    seedRules([
      {
        schemaVersion: 5,
        uid: 'rule-gql',
        path: 'rules/test',
        name: 'GQL mock',
        type: 'response',
        enabled: true,
        conditions: hostConditions(['*.openheaders.io']),
        action: { ...gqlAction, graphqlFilter: { key: 'operationName', operator: 'Equals', value: 'GetUser' } },
      },
      {
        schemaVersion: 5,
        uid: 'rule-plain',
        path: 'rules/test',
        name: 'Plain mock',
        type: 'response',
        enabled: true,
        conditions: hostConditions(['*.openheaders.io']),
        action: gqlAction,
      },
    ]);

    const result = matchRulesToRequest('https://api.openheaders.io/graphql');
    expect(result.find((r) => r.uid === 'rule-gql')?.contentGated).toBe(true);
    expect(result.find((r) => r.uid === 'rule-plain')?.contentGated).toBeUndefined();
  });

  it('marks rules with a configured response-header condition responseGated; unconfigured rows do not gate', () => {
    seedRules([
      makeHeaderRule({
        uid: 'rule-rh',
        conditions: [
          ...hostConditions(['*.openheaders.io']),
          { uid: 'tcd00042', type: 'response-header', headerName: 'X-OH-Echo', values: ['true'] },
        ],
      }),
      makeHeaderRule({
        uid: 'rule-exrh',
        conditions: [
          ...hostConditions(['*.openheaders.io']),
          { uid: 'tcd00043', type: 'exclude-response-header', headerName: 'X-OH-Echo', values: [] },
        ],
      }),
      makeHeaderRule({
        uid: 'rule-nameless',
        conditions: [
          ...hostConditions(['*.openheaders.io']),
          { uid: 'tcd00044', type: 'response-header', values: ['true'] },
        ],
      }),
      makeHeaderRule({ uid: 'rule-plain' }),
    ]);

    const result = matchRulesToRequest('https://api.openheaders.io/v2');
    expect(result.find((r) => r.uid === 'rule-rh')?.responseGated).toBe(true);
    expect(result.find((r) => r.uid === 'rule-exrh')?.responseGated).toBe(true);
    expect(result.find((r) => r.uid === 'rule-nameless')?.responseGated).toBeUndefined();
    expect(result.find((r) => r.uid === 'rule-plain')?.responseGated).toBeUndefined();
  });

  it('doesResponseHeaderGateApprove judges against the current rule pool; a missing rule judges false', () => {
    seedRules([
      makeHeaderRule({
        uid: 'rule-rh',
        conditions: [
          ...hostConditions(['*.openheaders.io']),
          { uid: 'tcd00045', type: 'response-header', headerName: 'X-OH-Echo', values: ['true'] },
        ],
      }),
    ]);

    expect(doesResponseHeaderGateApprove('rule-rh', [{ name: 'X-OH-Echo', value: 'true' }])).toBe(true);
    expect(doesResponseHeaderGateApprove('rule-rh', [{ name: 'X-OH-Echo', value: 'nope' }])).toBe(false);
    expect(doesResponseHeaderGateApprove('rule-rh', [])).toBe(false);
    expect(doesResponseHeaderGateApprove('rule-gone', [{ name: 'X-OH-Echo', value: 'true' }])).toBe(false);
  });

  it('a URL pattern and a domain must both match', () => {
    seedRules([
      makeHeaderRule({ conditions: [...filterConditions('/api/quote'), ...hostConditions(['openheaders.io'])] }),
    ]);
    expect(matchRulesToRequest('https://shop.openheaders.io/api/quote')).toHaveLength(1);
    expect(matchRulesToRequest('https://shop.openheaders.io/other')).toEqual([]);
    expect(matchRulesToRequest('https://openheaders.dev/api/quote')).toEqual([]);
  });

  it('judges a domain type from the request’s initiator', () => {
    seedRules([
      makeHeaderRule({
        conditions: [...filterConditions('/api'), { uid: 'tcd00047', type: 'domain-type', values: ['thirdParty'] }],
      }),
    ]);
    const from = (initiator: string) => matchRulesToRequest('https://openheaders.io/api', { initiator }).length;
    expect(from('https://app.openheaders.io')).toBe(0);
    expect(from('https://openheaders.dev')).toBe(1);
  });

  it('excludes disabled rules from matchRulesToRequest', () => {
    seedRules([
      makeHeaderRule({
        uid: 'rule-1',
        conditions: hostConditions(['*.openheaders.io']),
        enabled: false,
      }),
    ]);

    expect(matchRulesToRequest('https://api.openheaders.io/v2')).toEqual([]);
  });
});

describe('addTrackedUrl', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearAllTracking();
  });

  it('adds a URL with a timestamp and resource type', () => {
    const before = Date.now();
    addTrackedUrl(1, 'https://api.openheaders.io/v2', 'xmlhttprequest');
    const after = Date.now();

    const tracked = getTrackedResourceMap(1)!;
    expect(tracked.has('https://api.openheaders.io/v2')).toBe(true);
    const res = tracked.get('https://api.openheaders.io/v2')!;
    expect(res.timestamp).toBeGreaterThanOrEqual(before);
    expect(res.timestamp).toBeLessThanOrEqual(after);
    expect(res.resourceType).toBe('xmlhttprequest');
  });

  it('notifies popup when a new URL is tracked', () => {
    addTrackedUrl(1, 'https://api.openheaders.io/v2');
    // Bridge broadcast path: direct `sendMessage({...})` without a callback
    // so Firefox promise rejects stay silent when no page is open.
    expect(mockSendMessage).toHaveBeenCalledWith({ type: 'trackedUrlsUpdated', tabId: 1 });
  });

  it('does not notify for duplicate URLs', () => {
    addTrackedUrl(1, 'https://api.openheaders.io/v2');
    mockSendMessage.mockClear();
    addTrackedUrl(1, 'https://api.openheaders.io/v2');
    expect(mockSendMessage).not.toHaveBeenCalled();
  });

  it('creates tab entry if it does not exist', () => {
    expect(hasTrackedTab(42)).toBe(false);
    addTrackedUrl(42, 'https://openheaders.io');
    expect(hasTrackedTab(42)).toBe(true);
  });

  it('tracks all URLs without a cap', () => {
    for (let i = 0; i < 100; i++) {
      addTrackedUrl(1, `https://openheaders.io/page/${i}`);
    }
    expect(getTrackedResourceMap(1)!.size).toBe(100);

    addTrackedUrl(1, 'https://openheaders.io/page/new');
    expect(getTrackedResourceMap(1)!.size).toBe(101);
    expect(getTrackedResourceMap(1)!.has('https://openheaders.io/page/0')).toBe(true);
    expect(getTrackedResourceMap(1)!.has('https://openheaders.io/page/new')).toBe(true);
  });
});
