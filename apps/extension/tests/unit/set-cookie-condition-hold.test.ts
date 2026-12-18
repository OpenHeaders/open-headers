/**
 * The hold a rule takes on the headers the browser gives a listener only
 * on request: which rules read `Set-Cookie`, and that the headers are
 * held exactly while one of the rules in force does.
 */

import type { HeaderRule, RuleCondition } from '@openheaders/core/types';
import { beforeEach, describe, expect, it } from 'vitest';
import { HeaderOptInDemand } from '@/background/correlator-host/header-opt-in-demand';
import {
  __resetSetCookieConditionHoldForTests,
  followRestoredRules,
  followRulesInForce,
  readsSetCookie,
  registerSetCookieConditionHold,
} from '@/background/modules/rules/set-cookie-condition-hold';

function makeRule(uid: string, conditions: RuleCondition[]): HeaderRule {
  return {
    schemaVersion: 5,
    uid,
    path: 'rules/test',
    name: 'Test Rule',
    type: 'header',
    enabled: true,
    published: true,
    conditions: [{ uid: 'tcd00015', type: 'request-domains', values: ['*.openheaders.io'] }, ...conditions],
    action: {
      requestHeaders: [{ uid: 'thm00013', operation: 'override', headerName: 'X-Seen', value: '1' }],
      responseHeaders: [],
    },
  };
}

function replyHeader(headerName: string, type: 'response-header' | 'exclude-response-header' = 'response-header') {
  return { uid: 'tcd00016', type, headerName, values: [] } satisfies RuleCondition;
}

describe('readsSetCookie', () => {
  it('is true for a reply-header condition that names Set-Cookie, in any case and of either kind', () => {
    expect(readsSetCookie(makeRule('aa111111', [replyHeader('Set-Cookie')]))).toBe(true);
    expect(readsSetCookie(makeRule('aa111111', [replyHeader(' SET-COOKIE ')]))).toBe(true);
    expect(readsSetCookie(makeRule('aa111111', [replyHeader('set-cookie', 'exclude-response-header')]))).toBe(true);
  });

  it('is false for another reply header, a row without a name, and a rule with no such condition', () => {
    expect(readsSetCookie(makeRule('aa111111', [replyHeader('Content-Type')]))).toBe(false);
    expect(readsSetCookie(makeRule('aa111111', [replyHeader('')]))).toBe(false);
    expect(readsSetCookie(makeRule('aa111111', []))).toBe(false);
  });
});

describe('followRulesInForce', () => {
  let demand: HeaderOptInDemand;

  beforeEach(() => {
    __resetSetCookieConditionHoldForTests();
    demand = new HeaderOptInDemand();
    registerSetCookieConditionHold(() => demand.hold('a rule that reads Set-Cookie'));
  });

  it('holds nothing while no rule in force reads Set-Cookie', () => {
    followRulesInForce([makeRule('aa111111', [replyHeader('Content-Type')])]);
    expect(demand.isHeld).toBe(false);
  });

  it('holds the headers once, however many rules read it', () => {
    followRulesInForce([
      makeRule('aa111111', [replyHeader('Set-Cookie')]),
      makeRule('bb222222', [replyHeader('set-cookie', 'exclude-response-header')]),
    ]);
    followRulesInForce([makeRule('aa111111', [replyHeader('Set-Cookie')])]);
    expect(demand.holders).toEqual(['a rule that reads Set-Cookie']);
  });

  it('gives them back when the last such rule leaves the rules in force', () => {
    followRulesInForce([makeRule('aa111111', [replyHeader('Set-Cookie')])]);
    followRulesInForce([makeRule('cc333333', [])]);
    expect(demand.isHeld).toBe(false);
    followRulesInForce([]);
    expect(demand.isHeld).toBe(false);
  });

  it('holds from the rules a start restored, for an enabled rule alone', () => {
    followRestoredRules([{ ...makeRule('aa111111', [replyHeader('Set-Cookie')]), enabled: false }]);
    expect(demand.isHeld).toBe(false);
    followRestoredRules([makeRule('aa111111', [replyHeader('Set-Cookie')])]);
    expect(demand.holders).toEqual(['a rule that reads Set-Cookie']);
  });

  it('lets the engine’s first word replace what the restored rules said', () => {
    followRestoredRules([makeRule('aa111111', [replyHeader('Set-Cookie')])]);
    followRulesInForce([]);
    expect(demand.isHeld).toBe(false);
  });

  it('leaves the restored rules unheard once the engine has spoken', () => {
    followRulesInForce([]);
    followRestoredRules([makeRule('aa111111', [replyHeader('Set-Cookie')])]);
    expect(demand.isHeld).toBe(false);
  });

  it('takes its hold when the way to take it is registered after the rules were told', () => {
    __resetSetCookieConditionHoldForTests();
    followRulesInForce([makeRule('aa111111', [replyHeader('Set-Cookie')])]);
    const late = new HeaderOptInDemand();
    registerSetCookieConditionHold(() => late.hold('a rule that reads Set-Cookie'));
    expect(late.isHeld).toBe(true);
  });
});
