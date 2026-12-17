/**
 * One delivery per rule per request in Debug mode (fire-uniqueness).
 *
 * On a tab under CDP control a realizable debug-tier `response` /
 * `request-body` acts at the NETWORK layer (CDP `Fetch`, visible in the Network
 * panel) and is left out of the page's list (D4a). Everything else that acts in
 * a page stays in it: `delay`, `ws`/`sse`, header merges, an `xhr`-only
 * response, and any rule with a condition no Fetch stage can evaluate
 * (initiator domains, domain type), which would otherwise act nowhere.
 *
 * Those no page condition holds back also go in by a bootstrap source before
 * the page's own code (E1b). The list given on commit stands in for that one,
 * so a rule in both acts once.
 */

import type { DelayRule, RequestBodyRule, ResponseRule } from '@openheaders/core/types';
import type { PageRuleList } from '@openheaders/rule-engine/page-rules';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@utils/logger', () => ({
  logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const spies = vi.hoisted(() => ({
  installPageRules: vi.fn((_tabId: number, _list: PageRuleList) => Promise.resolve()),
  updatePageRules: vi.fn((_tabId: number, _list: PageRuleList) => Promise.resolve()),
}));

vi.mock('@openheaders/rule-engine/inject', () => ({
  ...spies,
  injectScript: vi.fn(() => Promise.resolve()),
  injectCSS: vi.fn(() => Promise.resolve()),
  injectScriptUrl: vi.fn(() => Promise.resolve()),
  injectCSSUrl: vi.fn(() => Promise.resolve()),
}));

// What the browser keeps for the pages to come: `page-rules-keeper.test.ts`.
vi.mock('@/background/page-rules-keeper', () => ({
  keepPageRules: vi.fn(() => Promise.resolve(false)),
  startedFromCopy: vi.fn(() => true),
}));

import { compileBootstrapScripts } from '@/background/correlator-host/cdp-bootstrap-scripts';
import {
  __testInjectForUrl,
  refreshPageRulesForTab,
  setCdpControlQuery,
  updateScriptableRules,
} from '@/background/inject-manager';

const PAGE = 'https://app.openheaders.io/dashboard';
const CDP_TAB = 7;
const PLAIN_TAB = 8;

/** A static `request-body` rule with no resource-types condition → debug-tier
 *  + realizable now. */
function requestBodyRule(overrides: Partial<RequestBodyRule> = {}): RequestBodyRule {
  return {
    schemaVersion: 5,
    uid: 'rb111111',
    path: 'rules/request-body',
    name: 'Body',
    type: 'request-body',
    enabled: true,
    conditions: [{ uid: 'tcd00060', type: 'url-filter', values: ['*://api.openheaders.io/*'] }],
    action: { bodyType: 'static', requestBody: '{"x":1}', resourceType: 'rest' },
    ...overrides,
  };
}

/** A static `response` rule with no resource-types condition → debug-tier +
 *  realizable now (source defaults to mock). */
function responseRule(action: Partial<ResponseRule['action']> = {}): ResponseRule {
  return {
    schemaVersion: 5,
    uid: 'rs111111',
    path: 'rules/response',
    name: 'Response',
    type: 'response',
    enabled: true,
    conditions: [{ uid: 'tcd00061', type: 'url-filter', values: ['*://api.openheaders.io/*'] }],
    action: {
      responseSource: 'mock',
      statusCode: 418,
      contentType: 'application/json',
      bodyType: 'static',
      responseBody: '{"oh":"mocked"}',
      responseHeaders: {},
      resourceType: 'rest',
      ...action,
    },
  };
}

/** A delay rule — never Fetch-capable, so a residual wrapper (bootstrap-eligible
 *  unless initiator-gated). */
function delayRule(overrides: Partial<DelayRule> = {}): DelayRule {
  return {
    schemaVersion: 5,
    uid: 'dl111111',
    path: 'rules/delay',
    name: 'Delay',
    type: 'delay',
    enabled: true,
    conditions: [{ uid: 'tcd00062', type: 'url-filter', values: ['*://api.openheaders.io/*'] }],
    action: { delayMs: 250 },
    ...overrides,
  };
}

/** The uids the page was given in its last list; `null` when it was given none. */
function givenToPage(): string[] | null {
  const calls = [...spies.installPageRules.mock.calls, ...spies.updatePageRules.mock.calls];
  return calls.at(-1)?.[1].rules.map((rule) => rule.uid) ?? null;
}

beforeEach(() => {
  vi.clearAllMocks();
  updateScriptableRules([]);
  setCdpControlQuery((tabId) => tabId === CDP_TAB);
});

describe('D4 precedence — CDP owns realizable debug-tier rules exclusively', () => {
  it('suppresses a static request-body interceptor on a CDP-controlled tab (the double-fire case)', async () => {
    updateScriptableRules([requestBodyRule()]);

    await __testInjectForUrl(CDP_TAB, PAGE);
    expect(givenToPage()).toEqual([]);
  });

  it('still installs the same request-body interceptor on a tab NOT under CDP control', async () => {
    const rule = requestBodyRule();
    updateScriptableRules([rule]);

    await __testInjectForUrl(PLAIN_TAB, PAGE);
    expect(givenToPage()).toEqual([rule.uid]);
  });

  it('suppresses a static mock response interceptor on a CDP-controlled tab', async () => {
    updateScriptableRules([responseRule()]);

    await __testInjectForUrl(CDP_TAB, PAGE);
    expect(givenToPage()).toEqual([]);
  });

  it('suppresses a static network-source response on a CDP-controlled tab (D2b-1 — now realizable)', async () => {
    updateScriptableRules([responseRule({ responseSource: 'network' })]);

    await __testInjectForUrl(CDP_TAB, PAGE);
    expect(givenToPage()).toEqual([]);
  });

  it('suppresses a mock+dynamic response on a CDP-controlled tab (D2b-2a — now realizable)', async () => {
    updateScriptableRules([responseRule({ bodyType: 'dynamic', responseBody: 'function buildResponse(){return {}}' })]);

    await __testInjectForUrl(CDP_TAB, PAGE);
    expect(givenToPage()).toEqual([]);
  });

  it('suppresses a network+dynamic response on a CDP-controlled tab (D2b-2b — now realizable)', async () => {
    const rule = responseRule({
      responseSource: 'network',
      bodyType: 'dynamic',
      responseBody: 'function modifyResponse(a){return a.response}',
    });
    updateScriptableRules([rule]);

    await __testInjectForUrl(CDP_TAB, PAGE);
    expect(givenToPage()).toEqual([]);
  });

  it('suppresses a dynamic request-body on a CDP-controlled tab (D2b-2c — now realizable)', async () => {
    const rule = requestBodyRule({
      action: {
        bodyType: 'dynamic',
        requestBody: 'function modifyRequestBody(a){return a.body}',
        resourceType: 'rest',
      },
    });
    updateScriptableRules([rule]);

    await __testInjectForUrl(CDP_TAB, PAGE);
    expect(givenToPage()).toEqual([]);
  });

  it('gives the page its residual rules on commit as well: the list stands in for the one the bootstrap brought', async () => {
    const xhrOnly = responseRule();
    xhrOnly.conditions = [...xhrOnly.conditions, { uid: 'tcd00063', type: 'resource-types', values: ['xhr'] }];
    const rules = [delayRule(), xhrOnly, requestBodyRule()];
    updateScriptableRules(rules);

    await __testInjectForUrl(CDP_TAB, PAGE);
    expect(givenToPage()).toEqual(['dl111111', 'rs111111']);
    const [, bootstrapList] = compileBootstrapScripts(rules, 'void 0;');
    for (const uid of ['dl111111', 'rs111111']) expect(bootstrapList!.source).toContain(uid);
    expect(bootstrapList!.source).not.toContain('rb111111');
  });

  it('keeps an initiator-domain-gated delay on injection (a page-origin gate bootstrap cannot enforce)', async () => {
    const rule = delayRule({
      conditions: [
        { uid: 'tcd00064', type: 'url-filter', values: ['*://api.openheaders.io/*'] },
        { uid: 'tcd00065', type: 'initiator-domains', values: ['app.openheaders.io'] },
      ],
    });
    updateScriptableRules([rule]);

    await __testInjectForUrl(CDP_TAB, PAGE);
    expect(givenToPage()).toEqual([rule.uid]);
  });

  // X1: a debug-tier `response`/`request-body` carrying a condition NO Fetch
  // stage can evaluate (initiator-domains, domain-type) is declined by the CDP
  // reaction resolvers (they pass it through). Suppressing its injection too
  // would realize it NOWHERE on an in-scope tab — yet it worked over page xhr
  // while out of scope. `isCdpEvaluable` keeps such a rule on injection.

  it('keeps an initiator-domain-gated debug-tier response on injection (CDP cannot evaluate the initiator gate)', async () => {
    const rule = responseRule();
    rule.conditions = [
      ...rule.conditions,
      { uid: 'tcd00066', type: 'initiator-domains', values: ['app.openheaders.io'] },
    ];
    updateScriptableRules([rule]);

    await __testInjectForUrl(CDP_TAB, PAGE);
    expect(givenToPage()).toEqual([rule.uid]);
  });

  it('keeps a domain-type-gated debug-tier response on injection (no Fetch stage evaluates domain-type)', async () => {
    const rule = responseRule();
    rule.conditions = [...rule.conditions, { uid: 'tcd00067', type: 'domain-type', values: ['thirdParty'] }];
    updateScriptableRules([rule]);

    await __testInjectForUrl(CDP_TAB, PAGE);
    expect(givenToPage()).toEqual([rule.uid]);
  });

  it('still installs the delay wrapper on injection on the same tab NOT under CDP control', async () => {
    const rule = delayRule();
    updateScriptableRules([rule]);

    await __testInjectForUrl(PLAIN_TAB, PAGE);
    expect(givenToPage()).toEqual([rule.uid]);
  });

  it('says with the list whether the tab is in the debugger, and gives it anew when that changes', async () => {
    const rules = [delayRule(), requestBodyRule()];
    updateScriptableRules(rules);
    (chrome.tabs.get as ReturnType<typeof vi.fn>).mockResolvedValue({ id: CDP_TAB, url: PAGE });

    await refreshPageRulesForTab(CDP_TAB);
    expect(spies.updatePageRules.mock.calls.at(-1)![1].debugged).toBe(true);
    expect(givenToPage()).toEqual(['dl111111']);

    // The debugger leaves: the network layer has nothing any more.
    setCdpControlQuery(() => false);
    await refreshPageRulesForTab(CDP_TAB);
    expect(spies.updatePageRules.mock.calls.at(-1)![1].debugged).toBe(false);
    expect(givenToPage()).toEqual(['dl111111', 'rb111111']);
    (chrome.tabs.get as ReturnType<typeof vi.fn>).mockReset();
  });
});
