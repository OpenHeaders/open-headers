/**
 * The conditions a page script judges per request — method and reply — at run
 * time, for every rule on fetch and XHR. The URL half is pinned in core
 * (`compilePageRequestGate`); a rule no page can judge is not in its list at
 * all.
 */

import type {
  DelayRule,
  HeaderRule,
  RequestBodyRule,
  ResponseRule,
  Rule,
  RuleCondition,
} from '@openheaders/core/types';
import { compilePageRule } from '@openheaders/rule-engine/page-rules';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@utils/logger', () => ({
  logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { openPage, setPageRules, type TestPage } from '../helpers/page-rules';

const URL_ = 'https://api.openheaders.io/quote';
const OWN_URL = new URL('/quote', document.baseURI).href;

const base = { schemaVersion: 5 as const, path: 'rules/r', name: 'R', enabled: true };
const quote: RuleCondition = { uid: 'c0', type: 'url-filter', values: ['/quote'] };
const postOnly: RuleCondition = { uid: 'c1', type: 'request-methods', values: ['post'] };
const notPut: RuleCondition = { uid: 'c2', type: 'exclude-request-methods', values: ['PUT'] };
const flag = (...values: string[]): RuleCondition => ({
  uid: 'c3',
  type: 'response-header',
  headerName: 'X-Flag',
  values,
});
const notFlag: RuleCondition = { uid: 'c4', type: 'exclude-response-header', headerName: 'X-Flag', values: [] };

const bodyRule = (dynamic: boolean, ...conditions: RuleCondition[]): RequestBodyRule => ({
  ...base,
  uid: 'body0001',
  type: 'request-body',
  conditions: [quote, ...conditions],
  action: {
    bodyType: dynamic ? 'dynamic' : 'static',
    requestBody: dynamic ? 'function modifyRequestBody() { return "ran"; }' : 'ran',
    resourceType: 'rest',
  },
});
const responseRule = (
  responseSource: 'mock' | 'network',
  dynamic: boolean,
  ...conditions: RuleCondition[]
): ResponseRule => ({
  ...base,
  uid: 'resp0001',
  type: 'response',
  conditions: [quote, ...conditions],
  action: {
    responseSource,
    bodyType: dynamic ? 'dynamic' : 'static',
    responseBody: dynamic
      ? `function ${responseSource === 'mock' ? 'buildResponse' : 'modifyResponse'}() { return "ran"; }`
      : 'ran',
    statusCode: 0,
    contentType: '',
    responseHeaders: {},
  },
});
const delayRule = (...conditions: RuleCondition[]): DelayRule => ({
  ...base,
  uid: 'delay001',
  type: 'delay',
  conditions: [quote, ...conditions],
  action: { delayMs: 1 },
});
const mergeRule = (side: 'requestHeaders' | 'responseHeaders', ...conditions: RuleCondition[]): HeaderRule => ({
  ...base,
  uid: 'merge001',
  type: 'header',
  conditions: [quote, ...conditions],
  action: {
    requestHeaders: [],
    responseHeaders: [],
    [side]: [{ uid: 'm1', operation: 'merge', headerName: 'X-Ran', value: 'ran' }],
  },
});

let page: TestPage;

/** `rule` alone, over a server that answers "plain" with these headers. */
function install(rule: Rule, replyHeaders: Record<string, string> = {}): void {
  page.server.mockImplementation(async () => new Response('plain', { headers: replyHeaders }));
  setPageRules([rule]);
}

beforeEach(() => {
  page = openPage();
});

afterEach(() => page.close());

describe('methods', () => {
  const rules: [string, (...conditions: RuleCondition[]) => Rule][] = [
    ['static request body', (...c) => bodyRule(false, ...c)],
    ['scripted request body', (...c) => bodyRule(true, ...c)],
    ['static mock', (...c) => responseRule('mock', false, ...c)],
    ['scripted mock', (...c) => responseRule('mock', true, ...c)],
    ['static response', (...c) => responseRule('network', false, ...c)],
    ['scripted response', (...c) => responseRule('network', true, ...c)],
    ['delay', delayRule],
    ['request header merge', (...c) => mergeRule('requestHeaders', ...c)],
    ['response header merge', (...c) => mergeRule('responseHeaders', ...c)],
  ];

  it.each(rules)('%s acts on the methods the rule takes and no other', async (_name, rule) => {
    install(rule(postOnly, notPut));
    for (const method of ['GET', 'PUT', 'DELETE']) {
      await window.fetch(URL_, { method, ...(method === 'GET' ? {} : { body: 'plain' }) });
    }
    expect(page.fired()).toEqual([]);
    await window.fetch(URL_, { method: 'post', body: 'plain' });
    expect(page.fired()).toHaveLength(1);
  });

  it('reads the method and address of a Request, and the address of a URL', async () => {
    install(responseRule('mock', true, postOnly));
    expect(await (await window.fetch(new Request(URL_))).text()).toBe('plain');
    expect(await (await window.fetch(new Request(URL_, { method: 'POST', body: 'x' }))).text()).toBe('ran');
    expect(await (await window.fetch(new URL(URL_), { method: 'POST' })).text()).toBe('ran');
  });

  it('holds for XHR', () => {
    install(bodyRule(false, postOnly));
    for (const method of ['PUT', 'POST']) {
      const xhr = new XMLHttpRequest();
      xhr.open(method, URL_);
      xhr.send('plain');
    }
    expect(page.xhrSent()).toEqual(['plain', 'ran']);
  });
});

describe('the reply', () => {
  it.each([false, true])(
    'a response rule replaces only a reply that carries what it asks (scripted: %s)',
    async (dynamic) => {
      install(responseRule('network', dynamic, flag('bet*')), { 'X-Flag': 'on, beta' });
      expect(await (await window.fetch(OWN_URL)).text()).toBe('ran');
      expect(page.fired()).toEqual(['resp0001']);

      page.server.mockImplementation(async () => new Response('plain', { headers: { 'X-Flag': 'off' } }));
      expect(await (await window.fetch(OWN_URL)).text()).toBe('plain');
      expect(page.fired()).toEqual(['resp0001']);
    },
  );

  it('an excluded header rejects the reply; one a page cannot read is not taken for absent', async () => {
    install(responseRule('network', false, notFlag), { 'X-Flag': 'on' });
    expect(await (await window.fetch(OWN_URL)).text()).toBe('plain');

    page.server.mockImplementation(async () => new Response('plain'));
    expect(await (await window.fetch(OWN_URL)).text()).toBe('ran');
    expect(await (await window.fetch(URL_)).text()).toBe('plain');
  });

  it('a header merge that asks something of the reply leaves the request alone', async () => {
    const rule = mergeRule('responseHeaders', flag());
    rule.action.requestHeaders = [{ uid: 'm2', operation: 'merge', headerName: 'X-Sent', value: 'ran' }];
    install(rule, { 'X-Flag': 'on' });
    const reply = await window.fetch(OWN_URL);
    expect(reply.headers.get('X-Ran')).toBe('ran');
    expect(page.server.mock.calls[0]![1]).toBeUndefined();
  });
});

describe('what a rule asks of the page', () => {
  const OTHER_SITE = 'https://elsewhere.dev/quote';
  const { hostname } = new URL(document.baseURI);
  const only = (party: string): RuleCondition => ({ uid: 'c7', type: 'domain-type', values: [party] });
  const from = (type: 'initiator-domains' | 'exclude-initiator-domains', host: string): RuleCondition => ({
    uid: 'c8',
    type,
    values: [host],
  });

  it.each([
    ['firstParty', [OWN_URL]],
    ['thirdParty', [OTHER_SITE]],
  ])('%s: judged from the page it is in, per request', async (party, taken) => {
    install(responseRule('mock', false, only(party)));
    const replaced: string[] = [];
    for (const url of [OWN_URL, OTHER_SITE]) {
      if ((await (await window.fetch(url)).text()) === 'ran') replaced.push(url);
    }
    expect(replaced).toEqual(taken);
  });

  it('a rule that names its pages acts in those alone', async () => {
    for (const [condition, expected] of [
      [from('initiator-domains', hostname), 'ran'],
      [from('initiator-domains', 'app.openheaders.io'), 'plain'],
      [from('exclude-initiator-domains', hostname), 'plain'],
      [from('exclude-initiator-domains', 'app.openheaders.io'), 'ran'],
    ] as const) {
      install(responseRule('mock', false, condition));
      expect(await (await window.fetch(OWN_URL)).text(), condition.values[0]).toBe(expected);
    }
  });
});

describe('what no page can judge', () => {
  it('gives a page no rule that acts before the reply it asks about', () => {
    expect(compilePageRule(bodyRule(false, flag()))).toBeNull();
    expect(compilePageRule(responseRule('mock', false, flag()))).toBeNull();
    expect(compilePageRule(delayRule(flag()))).toBeNull();
    expect(compilePageRule(mergeRule('requestHeaders', flag()))).toBeNull();
  });

  it('gives a page no rule that takes no fetch or XHR', () => {
    expect(compilePageRule(delayRule({ uid: 'c5', type: 'resource-types', values: ['image'] }))).toBeNull();
    expect(compilePageRule(delayRule({ uid: 'c6', type: 'exclude-resource-types', values: ['xhr'] }))).toBeNull();
  });
});
