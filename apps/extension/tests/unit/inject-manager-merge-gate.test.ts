/**
 * Which pages a rule that acts inside one may act in: wherever a matching
 * request could originate, NOT only on pages whose own URL matches the rule's
 * URL conditions — those target REQUEST urls and are judged in the page. The
 * only legitimate page-level gate is the initiator-domain rows: a page's
 * fetch/XHR requests carry its origin as initiator.
 *
 * Regression for the S42 engine finding: an endpoint-scoped merge rule
 * (`*://127.0.0.1:3000/api/secure/echo?cell=r5*`) never acted on any page
 * because the old gate matched the PAGE url against request-URL conditions.
 */

import type { HeaderRule, RuleCondition } from '@openheaders/core/types';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@utils/logger', () => ({
  logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { __testListForPage, updateScriptableRules } from '@/background/inject-manager';

function mergeRule(conditions: RuleCondition[]): HeaderRule {
  return {
    schemaVersion: 5,
    uid: 'hm111111',
    path: 'rules/merge',
    name: 'Merge rule',
    type: 'header',
    enabled: true,
    conditions,
    action: {
      requestHeaders: [{ uid: 'thm00020', operation: 'merge', headerName: 'X-OH-Merge', value: 'extra' }],
      responseHeaders: [],
    },
  };
}

const api: RuleCondition = { uid: 'tcd00040', type: 'url-filter', values: ['*://api.openheaders.io/*'] };
const from = (...values: string[]): RuleCondition => ({ uid: 'tcd00041', type: 'initiator-domains', values });
const notFrom = (...values: string[]): RuleCondition => ({
  uid: 'tcd00042',
  type: 'exclude-initiator-domains',
  values,
});

function actsIn(conditions: RuleCondition[], pageUrl: string): boolean {
  updateScriptableRules([mergeRule(conditions)]);
  return __testListForPage(1, pageUrl).rules.length > 0;
}

afterEach(() => {
  updateScriptableRules([]);
});

describe('the pages a rule may act in', () => {
  it('a page whose URL does NOT match the request-URL conditions (the S42 finding)', () => {
    const endpoint: RuleCondition = {
      uid: 'tcd00044',
      type: 'url-filter',
      values: ['*://127.0.0.1:3000/api/secure/echo?cell=r5*'],
    };
    expect(actsIn([endpoint], 'http://127.0.0.1:3000/auth/dashboard.html')).toBe(true);
    expect(actsIn([endpoint], 'https://openheaders.io/')).toBe(true);
  });

  it('none, for a rule with no URL conditions (it matches no request)', () => {
    expect(actsIn([{ uid: 'tcd00045', type: 'request-methods', values: ['GET'] }], 'https://openheaders.io/')).toBe(
      false,
    );
  });

  it('those on an initiator domain, its subdomains included', () => {
    const conditions = [api, from('openheaders.io', ' app.openheaders.dev ')];
    expect(actsIn(conditions, 'https://openheaders.io/app')).toBe(true);
    expect(actsIn(conditions, 'https://dash.openheaders.io/')).toBe(true);
    expect(actsIn(conditions, 'https://app.openheaders.dev/')).toBe(true);
    expect(actsIn(conditions, 'https://openheaders.dev/')).toBe(false);
  });

  it('not those on an excluded one, which goes before an included one', () => {
    expect(actsIn([api, notFrom('internal.openheaders.io')], 'https://internal.openheaders.io/tools')).toBe(false);
    expect(actsIn([api, notFrom('internal.openheaders.io')], 'https://openheaders.io/')).toBe(true);
    const both = [api, from('openheaders.io'), notFrom('staging.openheaders.io')];
    expect(actsIn(both, 'https://staging.openheaders.io/')).toBe(false);
    expect(actsIn(both, 'https://app.openheaders.io/')).toBe(true);
  });

  it('a page with no host of its own: a rule on initiators does not act there, another does', () => {
    expect(actsIn([api, from('openheaders.io')], 'not a url')).toBe(false);
    expect(actsIn([api], 'not a url')).toBe(true);
  });
});
