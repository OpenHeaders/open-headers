/**
 * What each page is given, and when: the rules that act inside a page go to
 * every page a matching request could ORIGINATE in — gated only by initiator
 * domains, never by matching the page's own URL against the request conditions
 * — and to the open tabs at an edit; a page no rule may act in is given
 * nothing.
 *
 * Regression: a static mock scoped to `*://127.0.0.1:3000/echo/mocked*`
 * never intercepted from a playground page at
 * `/src/rules/response/index.html` because the old gate matched the PAGE url
 * against the request-URL condition (it failed) and skipped the inject —
 * so standard-mode mocking silently did nothing while CDP mode worked.
 * Same fix already shipped for header-merge / ws / sse.
 */

import type { DelayRule, InjectRule, RequestBodyRule, ResponseRule } from '@openheaders/core/types';
import type { PageScriptFiles } from '@openheaders/rule-engine/inject';
import type { PageRuleList } from '@openheaders/rule-engine/page-rules';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@utils/logger', () => ({
  logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const spies = vi.hoisted(() => ({
  installPageRules: vi.fn((_tabId: number, _list: PageRuleList, _files: PageScriptFiles) => Promise.resolve()),
  updatePageRules: vi.fn((_tabId: number, _list: PageRuleList, _files: PageScriptFiles) => Promise.resolve()),
  injectScript: vi.fn(() => Promise.resolve()),
  injectCSS: vi.fn(() => Promise.resolve()),
  injectScriptUrl: vi.fn(() => Promise.resolve()),
  injectCSSUrl: vi.fn(() => Promise.resolve()),
  injectScriptCspExempt: vi.fn(() => Promise.resolve()),
  canExecuteCspExempt: vi.fn(() => false),
}));
const { installPageRules, updatePageRules, injectScript, injectScriptCspExempt, canExecuteCspExempt } = spies;

vi.mock('@openheaders/rule-engine/inject', () => spies);
// What the browser keeps for the pages to come: `page-rules-keeper.test.ts`.
vi.mock('@/background/page-rules-keeper', () => ({
  keepPageRules: vi.fn(() => Promise.resolve(false)),
  startedFromKept: vi.fn(() => false),
}));

import {
  __testInjectForUrl,
  __testPushPageRules,
  setCdpControlQuery,
  setupInjectListener,
  updateScriptableRules,
} from '@/background/inject-manager';
import { PAGE_RULES_FILES } from '@/background/page-rules-script';

/** The uids a page was given by the `at`th call. */
const given = (how: typeof installPageRules, at = 0): string[] => how.mock.calls[at]![1].rules.map((rule) => rule.uid);

const PLAYGROUND_PAGE = 'http://127.0.0.1:3000/src/rules/response/index.html';

function mockRule(overrides: Partial<ResponseRule> = {}): ResponseRule {
  return {
    schemaVersion: 5,
    uid: 'mk111111',
    path: 'rules/response',
    name: 'Mock echo',
    type: 'response',
    enabled: true,
    conditions: [{ uid: 'tcd00060', type: 'url-filter', values: ['*://127.0.0.1:3000/echo/mocked*'] }],
    action: {
      responseSource: 'mock',
      statusCode: 418,
      contentType: 'application/json',
      bodyType: 'static',
      responseBody: '{"oh":"mocked"}',
      responseHeaders: {},
      resourceType: 'rest',
    },
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  updateScriptableRules([]);
});

describe('what a page is given', () => {
  it('installs the mock on a page whose URL does NOT match the request conditions (the standard-mode bug)', async () => {
    const rule = mockRule();
    updateScriptableRules([rule]);
    await __testInjectForUrl(1, PLAYGROUND_PAGE);

    expect(installPageRules).toHaveBeenCalledTimes(1);
    expect(installPageRules).toHaveBeenCalledWith(1, expect.anything(), PAGE_RULES_FILES);
    expect(given(installPageRules)).toEqual([rule.uid]);
  });

  it('honours initiator-domains: skips a page outside the allowed initiator', async () => {
    const rule = mockRule({
      conditions: [
        { uid: 'tcd00061', type: 'url-filter', values: ['*://127.0.0.1:3000/echo/mocked*'] },
        { uid: 'tcd00062', type: 'initiator-domains', values: ['app.openheaders.io'] },
      ],
    });
    updateScriptableRules([rule]);

    await __testInjectForUrl(1, PLAYGROUND_PAGE);
    expect(installPageRules).not.toHaveBeenCalled();

    await __testInjectForUrl(1, 'https://app.openheaders.io/dashboard');
    expect(installPageRules).toHaveBeenCalledTimes(1);
  });

  it('hands body and delay rules to a non-matching page too, all in one list', async () => {
    const bodyRule: RequestBodyRule = {
      schemaVersion: 5,
      uid: 'bd111111',
      path: 'rules/body',
      name: 'Body',
      type: 'request-body',
      enabled: true,
      conditions: [{ uid: 'tcd00063', type: 'url-filter', values: ['*://127.0.0.1:3000/echo/mocked*'] }],
      action: { bodyType: 'static', requestBody: '{"x":1}', resourceType: 'rest' },
    };
    const delayRule: DelayRule = {
      schemaVersion: 5,
      uid: 'dl111111',
      path: 'rules/delay',
      name: 'Delay',
      type: 'delay',
      enabled: true,
      conditions: [{ uid: 'tcd00064', type: 'url-filter', values: ['*://127.0.0.1:3000/echo/mocked*'] }],
      action: { delayMs: 500 },
    };
    updateScriptableRules([bodyRule, delayRule]);
    await __testInjectForUrl(1, PLAYGROUND_PAGE);

    expect(installPageRules).toHaveBeenCalledTimes(1);
    expect(given(installPageRules)).toEqual([bodyRule.uid, delayRule.uid]);
  });

  it('gives the open tabs the new list at an edit, inject rules excluded, no tab waiting for another', async () => {
    const injectRule: InjectRule = {
      schemaVersion: 5,
      uid: 'in222222',
      path: 'rules/inject',
      name: 'Inject',
      type: 'inject',
      enabled: true,
      conditions: [{ uid: 'tcd00066', type: 'url-filter', values: ['*://127.0.0.1:3000/*'] }],
      action: { injectType: 'script', source: 'code', code: 'void 0;', position: 'head' },
    };
    // Seed the active set (this auto-push runs against the default tabs
    // mock, which returns undefined → no-op).
    updateScriptableRules([mockRule(), injectRule]);

    const tabs = [7, 8].map((id) => ({ id, url: `http://127.0.0.1:3000/app/${id}` }));
    (chrome.tabs.query as ReturnType<typeof vi.fn>).mockResolvedValueOnce(tabs);
    (chrome.tabs.get as ReturnType<typeof vi.fn>).mockImplementation(async (id: number) =>
      tabs.find((tab) => tab.id === id),
    );
    // A frozen tab answers only when it is shown again.
    updatePageRules.mockImplementation((tabId) => (tabId === 7 ? new Promise(() => {}) : Promise.resolve()));
    void __testPushPageRules();

    await expect.poll(() => updatePageRules.mock.calls.map(([tabId]) => tabId)).toEqual([7, 8]);
    expect(given(updatePageRules)).toEqual(['mk111111']);
    // Inject rules are navigation-only — never part of the push.
    expect(injectScript).not.toHaveBeenCalled();
    updatePageRules.mockImplementation(() => Promise.resolve());
    (chrome.tabs.get as ReturnType<typeof vi.fn>).mockReset();
  });

  it('gives nothing to a page no rule may act in', async () => {
    updateScriptableRules([
      mockRule({ conditions: [...mockRule().conditions, { uid: 'i', type: 'initiator-domains', values: ['a.io'] }] }),
    ]);
    await __testInjectForUrl(1, PLAYGROUND_PAGE);
    expect(installPageRules).not.toHaveBeenCalled();
    expect(updatePageRules).not.toHaveBeenCalled();
  });

  it('gives a page that may have a list already the current one, even an empty one', async () => {
    const commit = (details: object): void => {
      const [listener] = vi.mocked(chrome.webNavigation.onCommitted.addListener).mock.calls.at(-1)!;
      listener({ tabId: 1, frameId: 0, url: PLAYGROUND_PAGE, ...details } as never);
    };
    setupInjectListener();
    commit({ transitionQualifiers: [] });
    expect(updatePageRules).not.toHaveBeenCalled();
    // Back from the back/forward cache.
    commit({ transitionQualifiers: ['forward_back'] });
    await expect.poll(() => updatePageRules.mock.calls.length).toBe(1);
    expect(given(updatePageRules)).toEqual([]);
    updateScriptableRules([mockRule()]);
    commit({ transitionQualifiers: ['forward_back'] });
    await expect.poll(() => installPageRules.mock.calls.length).toBe(1);
    expect(updatePageRules).toHaveBeenCalledTimes(1);

    // In Debug mode the debugger has put one in before the page's own code.
    setCdpControlQuery(() => true);
    updateScriptableRules([mockRule()]);
    await __testInjectForUrl(1, PLAYGROUND_PAGE);
    expect(updatePageRules).toHaveBeenCalledTimes(2);
    expect(updatePageRules.mock.calls[1]![1]).toMatchObject({ rules: [], debugged: true });
    setCdpControlQuery(() => false);
  });

  it('a rule that asks something of the reply it acts before is not active', () => {
    const asks = [
      { uid: 'tcd00070', type: 'url-filter' as const, values: ['/echo'] },
      { uid: 'tcd00071', type: 'response-header' as const, headerName: 'X-Flag', values: [] },
    ];
    const mocked = mockRule({ uid: 'mocked', conditions: asks });
    const network = mockRule({
      uid: 'network',
      conditions: asks,
      action: { ...mockRule().action, responseSource: 'network' },
    });
    expect([...updateScriptableRules([mocked, network])]).toEqual(['network']);
  });

  it('inject rules still gate on the PAGE url (their conditions target pages)', async () => {
    const injectRule: InjectRule = {
      schemaVersion: 5,
      uid: 'in111111',
      path: 'rules/inject',
      name: 'Inject',
      type: 'inject',
      enabled: true,
      conditions: [{ uid: 'tcd00065', type: 'url-filter', values: ['*://app.openheaders.io/*'] }],
      action: { injectType: 'script', source: 'code', code: 'void 0;', position: 'head' },
    };
    updateScriptableRules([injectRule]);

    // Page URL does not match the inject rule's page condition → no inject.
    await __testInjectForUrl(1, PLAYGROUND_PAGE);
    expect(injectScript).not.toHaveBeenCalled();

    // Page URL matches → inject runs.
    await __testInjectForUrl(1, 'https://app.openheaders.io/');
    expect(injectScript).toHaveBeenCalledTimes(1);
  });

  it('an inject rule kept to resource types runs where the page is one of them', async () => {
    const injectRule = (uid: string, types: string[]): InjectRule => ({
      schemaVersion: 5,
      uid,
      path: `rules/${uid}`,
      name: uid,
      type: 'inject',
      enabled: true,
      conditions: [
        { uid: 'tcd00068', type: 'url-filter', values: ['*://app.openheaders.io/*'] },
        { uid: 'tcd00069', type: 'resource-types', values: types },
      ],
      action: { injectType: 'script', source: 'code', code: 'void 0;', position: 'head' },
    });

    updateScriptableRules([injectRule('in222222', ['font'])]);
    await __testInjectForUrl(1, 'https://app.openheaders.io/');
    expect(injectScript).not.toHaveBeenCalled();

    updateScriptableRules([injectRule('in333333', ['font', 'page'])]);
    await __testInjectForUrl(1, 'https://app.openheaders.io/');
    expect(injectScript).toHaveBeenCalledTimes(1);
  });

  function bypassCspInjectRule(): InjectRule {
    return {
      schemaVersion: 5,
      uid: 'cs111111',
      path: 'rules/inject',
      name: 'Bypass CSP inject',
      type: 'inject',
      enabled: true,
      conditions: [{ uid: 'tcd00067', type: 'url-filter', values: ['*://app.openheaders.io/*'] }],
      action: { injectType: 'script', source: 'code', code: 'window.__x = 1;', position: 'head', bypassCSP: true },
    };
  }

  it('routes a bypassCSP script through the CSP-exempt path when available', async () => {
    canExecuteCspExempt.mockReturnValue(true);
    updateScriptableRules([bypassCspInjectRule()]);
    await __testInjectForUrl(1, 'https://app.openheaders.io/');
    expect(injectScriptCspExempt).toHaveBeenCalledWith(1, 'window.__x = 1;', 'head');
    expect(injectScript).not.toHaveBeenCalled();
  });

  it('falls back to the <script>-tag path when the CSP-exempt API is unavailable', async () => {
    canExecuteCspExempt.mockReturnValue(false);
    updateScriptableRules([bypassCspInjectRule()]);
    await __testInjectForUrl(1, 'https://app.openheaders.io/');
    expect(injectScript).toHaveBeenCalledWith(1, 'window.__x = 1;', 'head');
    expect(injectScriptCspExempt).not.toHaveBeenCalled();
  });

  it('does NOT use the CSP-exempt path for a rule without bypassCSP', async () => {
    canExecuteCspExempt.mockReturnValue(true);
    const rule = bypassCspInjectRule();
    rule.action.bypassCSP = false;
    updateScriptableRules([rule]);
    await __testInjectForUrl(1, 'https://app.openheaders.io/');
    expect(injectScript).toHaveBeenCalledTimes(1);
    expect(injectScriptCspExempt).not.toHaveBeenCalled();
  });
});
