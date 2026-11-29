/**
 * The rule overview's list as data: the container's own level, every
 * rule inside it at any depth with its match and its effective state,
 * the states and types they are of, and what a search, a set of types
 * and a set of states leave.
 */

import type { BlockRule, HeaderRule, RedirectRule, Rule, RuleCondition, TreeNode } from '@openheaders/core/types';
import type { SearchFirstHit } from '@openheaders/ui/shared/search';
import {
  buildRuleOverviewModel,
  contentMatches,
  type MatchWords,
  matchingRules,
  type RuleOverviewFacts,
  type RuleOverviewState,
  ruleMatchText,
} from '@openheaders/ui/workbench/components/overviews/rule-overview-model';
import { describe, expect, it } from 'vitest';

const WORDS: MatchWords = {
  label: (type) => `<${type}>`,
  domainType: (value) => (value === 'thirdParty' ? 'Third-party' : value),
};

const domains = (...values: string[]): RuleCondition[] => [{ uid: 'cnd00001', type: 'request-domains', values }];

function makeHeaderRule(uid: string, overrides: Partial<HeaderRule> = {}): HeaderRule {
  return {
    schemaVersion: 5,
    uid,
    path: `rules/staging/${uid}`,
    name: uid,
    type: 'header',
    enabled: true,
    published: true,
    conditions: domains('api.openheaders.io'),
    action: {
      requestHeaders: [{ uid: 'hmd00001', operation: 'override', headerName: 'X-Tenant', value: 'acme' }],
      responseHeaders: [],
    },
    ...overrides,
  };
}

function makeBlockRule(uid: string, overrides: Partial<BlockRule> = {}): BlockRule {
  return {
    schemaVersion: 5,
    uid,
    path: `rules/staging/${uid}`,
    name: uid,
    type: 'block',
    enabled: true,
    published: true,
    conditions: domains('metrics.openheaders.io'),
    action: {},
    ...overrides,
  };
}

function makeRedirectRule(uid: string, overrides: Partial<RedirectRule> = {}): RedirectRule {
  return {
    schemaVersion: 5,
    uid,
    path: `rules/staging/${uid}`,
    name: uid,
    type: 'redirect',
    enabled: true,
    published: true,
    conditions: [{ uid: 'cnd00002', type: 'url-filter', values: ['*://auth.openheaders.io/callback*'] }],
    action: { redirectTo: 'http://localhost:3000/callback' },
    ...overrides,
  };
}

const RULES: Rule[] = [
  makeHeaderRule('rultoken'),
  makeHeaderRule('rulnosav', { published: false }),
  makeHeaderRule('rulblank', { conditions: [] }),
  makeHeaderRule('rulunres'),
  makeHeaderRule('rulofff1', { enabled: false }),
  makeBlockRule('rulblock'),
  makeRedirectRule('rulredir'),
  makeBlockRule('rulchaos', { enabled: false }),
  makeHeaderRule('rulcors1', {
    action: {
      requestHeaders: [],
      responseHeaders: [{ uid: 'hmd00002', operation: 'override', headerName: 'X-Frame-Options', value: 'DENY' }],
    },
  }),
];

const rule = (uid: string, name: string, ruleType: Rule['type'], enabled = true): TreeNode => ({
  type: 'rule',
  uid,
  name,
  path: `rules/staging/${uid}`,
  ruleType,
  enabled,
});

const TREE: TreeNode[] = [
  {
    type: 'folder',
    uid: 'fldauth1',
    name: 'Auth',
    path: 'rules/staging/auth',
    children: [
      rule('rulredir', 'OAuth callback to the local app', 'redirect'),
      {
        type: 'folder',
        uid: 'fldchaos',
        name: 'Chaos',
        path: 'rules/staging/auth/chaos',
        children: [rule('rulchaos', 'Block the font CDN', 'block', false)],
      },
    ],
  },
  { type: 'folder', uid: 'fldlater', name: 'Later', path: 'rules/staging/later', children: [] },
  rule('rultoken', 'Bearer token for the staging API', 'header'),
  rule('rulnosav', 'Not saved to live', 'header'),
  rule('rulblank', 'New rule', 'header'),
  rule('rulunres', 'Tenant header from the environment', 'header'),
  rule('rulofff1', 'Strip the tracking cookie', 'header', false),
  rule('rulblock', 'Block the analytics beacon', 'block'),
  rule('rulcors1', 'Frame options on the reply', 'header'),
  rule('rullate1', 'A rule the list has not caught up with', 'delay'),
];

const byUid = new Map(RULES.map((each) => [each.uid, each]));

function facts(overrides: Partial<RuleOverviewFacts> = {}): RuleOverviewFacts {
  return {
    ruleOf: (uid) => byUid.get(uid),
    pausedUids: new Set(['fldchaos', 'rulchaos']),
    unresolvableUids: new Set(['rulunres']),
    matchOf: (each) => ruleMatchText(each.conditions, WORDS),
    typeOrder: ['header', 'block', 'redirect', 'delay'],
    ...overrides,
  };
}

const model = buildRuleOverviewModel(TREE, facts());
const stateOf = (uid: string): RuleOverviewState | undefined => model.rules.find((each) => each.uid === uid)?.state;

describe('buildRuleOverviewModel', () => {
  it('lists the container’s own level in the tree’s order, a folder with the rules inside it at any depth', () => {
    expect(
      model.level.map((row) => (row.kind === 'folder' ? `${row.folder.name}:${row.folder.ruleCount}` : row.rule.name)),
    ).toEqual([
      'Auth:2',
      'Later:0',
      'Bearer token for the staging API',
      'Not saved to live',
      'New rule',
      'Tenant header from the environment',
      'Strip the tracking cookie',
      'Block the analytics beacon',
      'Frame options on the reply',
      'A rule the list has not caught up with',
    ]);
  });

  it('holds every rule inside, each with the folders it lives in and its match', () => {
    expect(model.rules).toHaveLength(10);
    expect(model.folderCount).toBe(3);
    const chaos = model.rules.find((each) => each.uid === 'rulchaos');
    expect(chaos?.folders).toEqual(['Auth', 'Chaos']);
    expect(chaos?.match).toBe('metrics.openheaders.io');
    expect(model.rules.find((each) => each.uid === 'rultoken')?.folders).toEqual([]);
  });

  it('gives a rule its effective state, the first cause that stops it', () => {
    expect(stateOf('rultoken')).toBe('active');
    expect(stateOf('rulnosav')).toBe('draft');
    expect(stateOf('rulblank')).toBe('draft');
    expect(stateOf('rulunres')).toBe('unresolved');
    expect(stateOf('rulofff1')).toBe('off');
    // Switched off AND under a paused folder: the pause is what the row says.
    expect(stateOf('rulchaos')).toBe('paused');
  });

  it('reads a rule the rule list has not caught up with off its tree node alone', () => {
    const late = model.rules.find((each) => each.uid === 'rullate1');
    expect(late?.state).toBe('active');
    expect(late?.match).toBe('');
    expect(late?.direction).toBeUndefined();
  });

  it('a pause on the container is every rule’s', () => {
    const paused = buildRuleOverviewModel(TREE, facts({ pausedUids: new Set(model.rules.map((each) => each.uid)) }));
    expect(paused.states).toEqual([{ state: 'paused', count: 10 }]);
  });

  it('says which folder is paused', () => {
    const inside = buildRuleOverviewModel(TREE[0].type === 'folder' ? TREE[0].children : [], facts());
    expect(
      inside.level.map((row) => (row.kind === 'folder' ? `${row.folder.name}:${row.folder.paused}` : row.rule.name)),
    ).toEqual(['OAuth callback to the local app', 'Chaos:true']);
  });

  it('counts the states in the list’s order and the types in the menus’, a type no menu lists after them', () => {
    expect(model.states).toEqual([
      { state: 'active', count: 5 },
      { state: 'paused', count: 1 },
      { state: 'draft', count: 2 },
      { state: 'unresolved', count: 1 },
      { state: 'off', count: 1 },
    ]);
    expect(model.types).toEqual([
      { type: 'header', count: 6 },
      { type: 'block', count: 2 },
      { type: 'redirect', count: 1 },
      { type: 'delay', count: 1 },
    ]);
    const unlisted = buildRuleOverviewModel(TREE, facts({ typeOrder: ['redirect'] }));
    expect(unlisted.types.map((each) => each.type)).toEqual(['redirect', 'block', 'delay', 'header']);
  });

  it('points a mark’s arrow the way the rule acts', () => {
    expect(model.rules.find((each) => each.uid === 'rultoken')?.direction).toBe('request');
    expect(model.rules.find((each) => each.uid === 'rulcors1')?.direction).toBe('response');
    expect(model.rules.find((each) => each.uid === 'rulblock')?.direction).toBeUndefined();
  });
});

describe('ruleMatchText', () => {
  const condition = (type: RuleCondition['type'], values: string[], headerName?: string): RuleCondition => ({
    uid: 'cnd00009',
    type,
    values,
    ...(headerName === undefined ? {} : { headerName }),
  });

  it('writes where the rule acts first, whatever order the conditions were written in', () => {
    expect(
      ruleMatchText(
        [
          condition('resource-types', ['xhr', 'ping']),
          condition('request-methods', ['POST']),
          condition('request-domains', ['api.openheaders.io', 'auth.openheaders.io']),
        ],
        WORDS,
      ),
    ).toBe('api.openheaders.io, auth.openheaders.io · POST · xhr, ping');
  });

  it('names a condition whose values do not say what it is', () => {
    expect(
      ruleMatchText(
        [
          condition('exclude-request-domains', ['staging.openheaders.io']),
          condition('url-filter', ['*://api.openheaders.io/*']),
          condition('initiator-domains', ['portal.openheaders.io']),
          condition('domain-type', ['thirdParty']),
          condition('response-header', ['json'], 'content-type'),
        ],
        WORDS,
      ),
    ).toBe(
      '*://api.openheaders.io/* · <initiator-domains>: portal.openheaders.io · <domain-type>: Third-party · ' +
        '<exclude-request-domains>: staging.openheaders.io · <response-header>: content-type: json',
    );
  });

  it('says nothing for a condition with no value yet', () => {
    expect(ruleMatchText([condition('request-domains', ['', '  ']), condition('url-regex', [])], WORDS)).toBe('');
    expect(ruleMatchText([], WORDS)).toBe('');
  });
});

describe('matchingRules', () => {
  const names = (query: string, types: string[] = [], states: RuleOverviewState[] = []) =>
    matchingRules(model.rules, query, new Set(types), new Set(states)).map((each) => each.name);

  it('reads the name and the match, in any case, at any depth', () => {
    expect(names('BLOCK')).toEqual(['Block the font CDN', 'Block the analytics beacon']);
    expect(names('  callback ')).toEqual(['OAuth callback to the local app']);
    expect(names('metrics.openheaders')).toEqual(['Block the font CDN', 'Block the analytics beacon']);
  });

  it('leaves the types and the states asked for; none asked for is every one', () => {
    expect(names('', ['block', 'redirect'])).toEqual([
      'OAuth callback to the local app',
      'Block the font CDN',
      'Block the analytics beacon',
    ]);
    expect(names('', [], ['draft', 'off'])).toEqual(['Not saved to live', 'New rule', 'Strip the tracking cookie']);
    expect(names('')).toHaveLength(10);
  });

  it('holds a search, a type and a state together', () => {
    expect(names('', ['block'], ['paused'])).toEqual(['Block the font CDN']);
    expect(names('tenant', ['header'], ['unresolved'])).toEqual(['Tenant header from the environment']);
    expect(names('', ['redirect'], ['off'])).toEqual([]);
  });
});

describe('contentMatches', () => {
  const hit = (docId: string): SearchFirstHit => ({
    docId,
    section: 'requestHeaders',
    text: 'X-Tenant: acme',
    at: 2,
    length: 6,
    cut: false,
  });
  const hits = new Map(['rulofff1', 'rulunres', 'rulchaos', 'rultoken', 'rulgone1'].map((uid) => [uid, hit(uid)]));
  const found = (query: string, types: string[] = [], states: RuleOverviewState[] = []) =>
    contentMatches(model.rules, query, new Set(types), new Set(states), hits).map((row) =>
      row.kind === 'hit' ? `${row.rule.name} @ ${row.hit.section}` : row.kind,
    );

  it('lists the rules found by what they hold in the tree’s order, whatever order the hits came in', () => {
    expect(found('acme')).toEqual([
      'Block the font CDN @ requestHeaders',
      'Bearer token for the staging API @ requestHeaders',
      'Tenant header from the environment @ requestHeaders',
      'Strip the tracking cookie @ requestHeaders',
    ]);
  });

  it('leaves out a rule its name or its match already answers for: it keeps its match', () => {
    expect(found('tenant')).toEqual([
      'Block the font CDN @ requestHeaders',
      'Bearer token for the staging API @ requestHeaders',
      'Strip the tracking cookie @ requestHeaders',
    ]);
    expect(found('openheaders')).toEqual([]);
  });

  it('holds a type and a state as the name hits do', () => {
    expect(found('acme', ['header'])).toEqual([
      'Bearer token for the staging API @ requestHeaders',
      'Tenant header from the environment @ requestHeaders',
      'Strip the tracking cookie @ requestHeaders',
    ]);
    expect(found('acme', [], ['paused', 'off'])).toEqual([
      'Block the font CDN @ requestHeaders',
      'Strip the tracking cookie @ requestHeaders',
    ]);
  });

  it('is nothing while no hit has come', () => {
    expect(contentMatches(model.rules, 'acme', new Set(), new Set(), new Map())).toEqual([]);
  });
});
