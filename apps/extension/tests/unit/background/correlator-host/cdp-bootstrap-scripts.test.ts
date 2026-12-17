/**
 * `compileBootstrapScripts` — the page's script and the residual rules of an
 * in-scope tab, rendered as CDP document-bootstrap sources (Phase E1b), the
 * delivery-plane twin of `compileFetchPatterns`. Only the bootstrap-eligible
 * rules are in the list: Fetch-realizable ones ride the network plane, and
 * `inject` is page-DOM. What a rule asks of the page goes with it, judged there.
 */

import type {
  DelayRule,
  HeaderRule,
  InjectRule,
  ResponseRule,
  Rule,
  RuleCondition,
  SseRule,
  WsRule,
} from '@openheaders/core/types';
import type { PageRuleList } from '@openheaders/rule-engine/page-rules';
import { describe, expect, it } from 'vitest';

import { compileBootstrapScripts as compile } from '@/background/correlator-host/cdp-bootstrap-scripts';

const PAGE_SCRIPT = 'window.started = true;';
const compileBootstrapScripts = (rules: readonly Rule[]) => compile(rules, PAGE_SCRIPT);

/** The list the `page-rules` source hands the page. */
function listOf(rules: readonly Rule[]): PageRuleList {
  const source = compileBootstrapScripts(rules).find(({ key }) => key === 'page-rules')!.source;
  return JSON.parse(source.slice(source.lastIndexOf('})(') + 3, source.lastIndexOf(')'))).list;
}

const urlFilter: RuleCondition = { uid: 'cnd-uf', type: 'url-filter', values: ['*://api.openheaders.io/*'] };
const initiatorDomains: RuleCondition = { uid: 'cnd-id', type: 'initiator-domains', values: ['app.openheaders.io'] };
const xhrOnly: RuleCondition = { uid: 'cnd-rt', type: 'resource-types', values: ['xhr'] };

function delayRule(overrides: Partial<DelayRule> = {}): DelayRule {
  return {
    schemaVersion: 5,
    uid: 'dl000001',
    path: 'rules/delay',
    name: 'Delay',
    type: 'delay',
    enabled: true,
    conditions: [urlFilter],
    action: { delayMs: 250 },
    ...overrides,
  };
}

function wsRule(overrides: Partial<WsRule> = {}): WsRule {
  return {
    schemaVersion: 5,
    uid: 'ws000001',
    path: 'rules/ws',
    name: 'Socket',
    type: 'ws',
    enabled: true,
    conditions: [urlFilter],
    action: { operation: 'modify', direction: 'send', payload: 'hi', injectTrigger: 'open' },
    ...overrides,
  };
}

function sseRule(overrides: Partial<SseRule> = {}): SseRule {
  return {
    schemaVersion: 5,
    uid: 'ss000001',
    path: 'rules/sse',
    name: 'Events',
    type: 'sse',
    enabled: true,
    conditions: [urlFilter],
    action: { operation: 'inject', payload: 'data', injectTrigger: 'open' },
    ...overrides,
  };
}

/** Unrestricted response (no resource-types) → debug-tier → Fetch-realizable. */
function realizableResponseRule(overrides: Partial<ResponseRule['action']> = {}): ResponseRule {
  return {
    schemaVersion: 5,
    uid: 'rs000001',
    path: 'rules/response',
    name: 'Mock',
    type: 'response',
    enabled: true,
    conditions: [urlFilter],
    action: {
      responseSource: 'mock',
      statusCode: 418,
      contentType: 'application/json',
      bodyType: 'static',
      responseBody: '{"oh":"mocked"}',
      responseHeaders: {},
      resourceType: 'rest',
      ...overrides,
    },
  };
}

/** Same response but confined to xhr → NOT debug-tier → residual (bootstrap). */
function xhrResponseRule(overrides: Partial<ResponseRule> = {}): ResponseRule {
  const rule = realizableResponseRule();
  return { ...rule, uid: 'rs000002', conditions: [urlFilter, xhrOnly], ...overrides };
}

function headerMergeRule(overrides: Partial<HeaderRule> = {}): HeaderRule {
  return {
    schemaVersion: 5,
    uid: 'hd000001',
    path: 'rules/header',
    name: 'Merge',
    type: 'header',
    enabled: true,
    conditions: [urlFilter],
    action: {
      requestHeaders: [
        { uid: 'hm000001', operation: 'merge', headerName: 'X-Trace', value: 'oh', mergeSeparator: ', ' },
      ],
      responseHeaders: [],
    },
    ...overrides,
  };
}

describe('compileBootstrapScripts', () => {
  it('returns no scripts for an empty rule set', () => {
    expect(compileBootstrapScripts([])).toEqual([]);
  });

  it.each([['is Fetch-realizable (network plane owns it)', () => realizableResponseRule()]])(
    'tells the page it has no rules where every rule %s: the copy on disk has them',
    (_which, rule) => {
      expect(compileBootstrapScripts([rule()]).map((s) => s.key)).toEqual(['page-rules']);
      expect(listOf([rule()])).toMatchObject({ debugged: true, rules: [] });
    },
  );

  it('returns none until the page’s script has been read', () => {
    expect(compile([wsRule()], '')).toEqual([]);
  });

  it('brings the page’s script first, then one list of the residual rules', () => {
    const rules = [delayRule({ action: { delayMs: 1234 } }), sseRule(), xhrResponseRule(), wsRule()];
    const scripts = compileBootstrapScripts(rules);
    expect(scripts.map((s) => s.key)).toEqual(['page-script', 'page-rules']);
    expect(scripts[0]!.source.endsWith(`\n${PAGE_SCRIPT}`)).toBe(true);
    expect(listOf(rules)).toMatchObject({
      debugged: true,
      rules: [
        { kind: 'delay', uid: 'dl000001', delayMs: 1234 },
        { kind: 'sse', uid: 'ss000001' },
        { kind: 'response', uid: 'rs000002' },
        { kind: 'ws', uid: 'ws000001' },
      ],
    });
  });

  it('brings a scripted rule’s function by a source of its own, past the page’s policy', () => {
    const dyn = xhrResponseRule({
      uid: 'rs000003',
      action: {
        responseSource: 'mock',
        statusCode: 200,
        contentType: 'application/json',
        bodyType: 'dynamic',
        responseBody: 'function buildResponse(){ return { ok: true }; }',
        responseHeaders: {},
        resourceType: 'rest',
      },
      conditions: [urlFilter, xhrOnly],
    });
    const scripts = compileBootstrapScripts([dyn, delayRule()]);
    expect(scripts.map((s) => s.key)).toEqual(['page-script', 'page-rules', 'script:rs000003']);
    expect(scripts[2]!.source).toContain('function buildResponse');
  });

  it('excludes inject rules (page-DOM, not a fetch/socket wrapper)', () => {
    const inject: InjectRule = {
      schemaVersion: 5,
      uid: 'in000001',
      path: 'rules/inject',
      name: 'Inject',
      type: 'inject',
      enabled: true,
      conditions: [{ uid: 'cnd-page', type: 'url-filter', values: ['*://app.openheaders.io/*'] }],
      action: { injectType: 'script', source: 'code', code: 'void 0;', position: 'head' },
    };
    expect(compileBootstrapScripts([inject])).toEqual([]);
  });

  it('brings what a rule asks of the page with it, also of a response no Fetch stage can judge by that', () => {
    const thirdParty: RuleCondition = { uid: 'cnd-dt', type: 'domain-type', values: ['thirdParty'] };
    const response = { ...realizableResponseRule(), conditions: [urlFilter, thirdParty] };
    const socket = wsRule({ conditions: [urlFilter, initiatorDomains] });
    expect(listOf([response, socket]).rules).toMatchObject([
      { uid: 'rs000001', gate: { party: 'thirdParty' } },
      { uid: 'ws000001', initiators: ['app.openheaders.io'] },
    ]);
  });

  it('carries a wrapper’s methods, and none that takes no fetch/XHR', () => {
    const postOnly: RuleCondition = { uid: 'cnd-rm', type: 'request-methods', values: ['POST'] };
    const images: RuleCondition = { uid: 'cnd-ri', type: 'resource-types', values: ['image'] };
    expect(listOf([delayRule({ conditions: [urlFilter, postOnly] })]).rules[0]!.gate.methods).toEqual(['POST']);
    expect(compileBootstrapScripts([delayRule({ conditions: [urlFilter, images] })])).toEqual([]);
  });

  it('bootstraps a header-merge rule but not a merge-less (pure-DNR) header rule', () => {
    const merge = headerMergeRule();
    const dnrOnly = headerMergeRule({
      uid: 'hd000002',
      action: {
        requestHeaders: [{ uid: 'hm000002', operation: 'override', headerName: 'X-Set', value: 'v' }],
        responseHeaders: [],
      },
    });
    expect(listOf([merge, dnrOnly]).rules.map((rule) => rule.uid)).toEqual(['hd000001']);
  });

  it('an edit changes the list alone: the script and every key stay', () => {
    const before = compileBootstrapScripts([delayRule({ action: { delayMs: 100 } })]);
    const after = compileBootstrapScripts([delayRule({ action: { delayMs: 900 } })]);
    expect(before.map((s) => s.key)).toEqual(after.map((s) => s.key));
    expect(before[0]).toEqual(after[0]);
    expect(before[1]!.source).not.toBe(after[1]!.source);
  });
});
