/**
 * ruleDocInputs — what a rule holds, as the document the rule
 * Overview's content search reads. Pins:
 *   - a rule's content is its action's written text, a section named
 *     after the field of the editor's Actions it lives in, and each
 *     type's editor has a label for every field the builder writes;
 *   - a table's row is one line; a body and a script are sections of
 *     their own, the entity's very strings;
 *   - only what is in force is read: the URL of a rule that injects by
 *     one, the GraphQL filter of a GraphQL payload, no frame of a rule
 *     that drops;
 *   - a name, a condition, a choice of mode and a number are not text;
 *   - a password is read and is the one field a list never prints;
 *   - the documents follow the list's order, and one is versioned by
 *     what it says.
 */

import type {
  AuthRule,
  BlockRule,
  DelayRule,
  HeaderRule,
  InjectRule,
  QueryParamRule,
  RedirectRule,
  RequestBodyRule,
  ResponseRule,
  Rule,
  RuleBase,
  SseRule,
  WsRule,
} from '@openheaders/core/types';
import {
  isWithheldRuleField,
  ruleDocInputs,
  ruleSections,
} from '@openheaders/ui/workbench/components/overviews/rule-search-docs';
import { ruleFieldLabelKey } from '@openheaders/ui/workbench/components/overviews/rule-search-labels';
import { describe, expect, it } from 'vitest';

const MOCK_BODY = '{\n  "tenant": "acme",\n  "plan": "team"\n}';
const SCRIPT = "document.querySelector('#tenant-banner')?.remove();";

function base(uid: string): Omit<RuleBase, 'type'> {
  return {
    schemaVersion: 5,
    uid,
    path: `rules/staging-col00001/${uid}`,
    name: `Named ${uid}`,
    enabled: true,
    published: true,
    conditions: [{ uid: 'cnd00001', type: 'request-domains', values: ['api.openheaders.io'] }],
  };
}

const HEADER: HeaderRule = {
  ...base('rulhead1'),
  type: 'header',
  action: {
    requestHeaders: [
      { uid: 'hmd00001', operation: 'override', headerName: 'X-Tenant-Id', value: '{{env.tenant}}' },
      { uid: 'hmd00002', operation: 'remove', headerName: 'Cookie' },
    ],
    responseHeaders: [{ uid: 'hmd00003', operation: 'add', headerName: 'X-Frame-Options', value: 'DENY' }],
  },
};

const REDIRECT: RedirectRule = {
  ...base('rulredir'),
  type: 'redirect',
  action: { redirectTo: 'http://localhost:3000/callback' },
};

const QUERY_PARAM: QueryParamRule = {
  ...base('rulquery'),
  type: 'query-param',
  action: {
    params: [
      { uid: 'qpe00001', param: 'debug', operation: 'add', value: 'true' },
      { uid: 'qpe00002', param: 'utm_source', operation: 'remove' },
    ],
  },
};

const INJECT: InjectRule = {
  ...base('rulinjct'),
  type: 'inject',
  action: { injectType: 'script', source: 'code', code: SCRIPT, position: 'body-end' },
};

const REQUEST_BODY: RequestBodyRule = {
  ...base('rulreqbd'),
  type: 'request-body',
  action: {
    bodyType: 'static',
    requestBody: '{ "dryRun": true }',
    resourceType: 'graphql',
    graphqlFilter: { key: 'operationName', operator: 'Equals', value: 'CreateInvoice' },
  },
};

const RESPONSE: ResponseRule = {
  ...base('rulmock1'),
  type: 'response',
  action: {
    responseSource: 'mock',
    bodyType: 'static',
    responseBody: MOCK_BODY,
    statusCode: 503,
    contentType: 'application/json',
    responseHeaders: { 'x-request-id': 'smoke-1', 'cache-control': 'no-store' },
  },
};

const WS: WsRule = {
  ...base('rulwsock'),
  type: 'ws',
  action: {
    operation: 'modify',
    direction: 'receive',
    messageFilter: { matchType: 'contains', value: '"type":"heartbeat"' },
    payload: '{ "type": "pong" }',
  },
};

const SSE: SseRule = {
  ...base('rulssevt'),
  type: 'sse',
  action: { operation: 'inject', eventName: 'ledger', payload: '{ "entry": 7 }', injectTrigger: 'open' },
};

const AUTH: AuthRule = {
  ...base('rulauth1'),
  type: 'auth',
  action: { username: '{{env.PROXY_USER}}', password: '{{vault.STAGING_PW}}' },
};

const BLOCK: BlockRule = { ...base('rulblock'), type: 'block', action: {} };
const DELAY: DelayRule = { ...base('ruldelay'), type: 'delay', action: { delayMs: 1500 } };

const RULES: Rule[] = [HEADER, REDIRECT, QUERY_PARAM, INJECT, REQUEST_BODY, RESPONSE, WS, SSE, AUTH, BLOCK, DELAY];

const fieldsOf = (rule: Rule): string[] => ruleSections(rule).map((section) => section.name);
const textOf = (rule: Rule, field: string): string | undefined =>
  ruleSections(rule).find((section) => section.name === field)?.text;

describe('ruleSections', () => {
  it('writes a header rule’s rows a line each, a header it removes by its name alone', () => {
    expect(fieldsOf(HEADER)).toEqual(['requestHeaders', 'responseHeaders']);
    expect(textOf(HEADER, 'requestHeaders')).toBe('X-Tenant-Id: {{env.tenant}}\nCookie');
    expect(textOf(HEADER, 'responseHeaders')).toBe('X-Frame-Options: DENY');
  });

  it('writes each type’s action under its editor’s fields, in the editor’s order', () => {
    expect(fieldsOf(REDIRECT)).toEqual(['redirectTo']);
    expect(textOf(QUERY_PARAM, 'params')).toBe('debug=true\nutm_source');
    expect(fieldsOf(REQUEST_BODY)).toEqual(['graphqlFilter', 'requestBody']);
    expect(textOf(REQUEST_BODY, 'graphqlFilter')).toBe('operationName: CreateInvoice');
    expect(fieldsOf(RESPONSE)).toEqual(['contentType', 'responseHeaders', 'responseBody']);
    expect(textOf(RESPONSE, 'responseHeaders')).toBe('x-request-id: smoke-1\ncache-control: no-store');
    expect(fieldsOf(WS)).toEqual(['filter', 'replacement']);
    expect(fieldsOf(SSE)).toEqual(['eventName', 'injected']);
    expect(fieldsOf(AUTH)).toEqual(['username', 'password']);
  });

  it('a body and a script are sections of their own, the entity’s very strings', () => {
    expect(textOf(RESPONSE, 'responseBody')).toBe(MOCK_BODY);
    expect(textOf(INJECT, 'code')).toBe(SCRIPT);
  });

  it('reads only what is in force', () => {
    const byUrl: InjectRule = {
      ...INJECT,
      action: { ...INJECT.action, source: 'url', sourceUrl: 'https://cdn.openheaders.io/banner.js' },
    };
    expect(fieldsOf(byUrl)).toEqual(['sourceUrl']);

    const rest: RequestBodyRule = { ...REQUEST_BODY, action: { ...REQUEST_BODY.action, resourceType: 'rest' } };
    expect(fieldsOf(rest)).toEqual(['requestBody']);

    const dropped: WsRule = { ...WS, action: { ...WS.action, operation: 'drop' } };
    expect(fieldsOf(dropped)).toEqual(['filter']);
  });

  it('holds neither the name nor a condition, nor a choice of mode, nor a number', () => {
    for (const rule of RULES) {
      const text = ruleSections(rule)
        .map((section) => section.text)
        .join('\n');
      expect(text, rule.type).not.toContain('Named');
      expect(text, rule.type).not.toContain('api.openheaders.io');
    }
    expect(ruleSections(BLOCK)).toEqual([]);
    expect(ruleSections(DELAY)).toEqual([]);
    const mock = ruleSections(RESPONSE)
      .map((section) => section.text)
      .join('\n');
    expect(mock).not.toContain('503');
    expect(mock).not.toContain('mock');
    expect(textOf(HEADER, 'requestHeaders')).not.toContain('override');
  });

  it('every field the builder writes has a label in its type’s editor', () => {
    for (const rule of RULES) {
      for (const field of fieldsOf(rule)) {
        expect(ruleFieldLabelKey(rule.type, field), `${rule.type} · ${field}`).not.toBeNull();
      }
    }
    expect(ruleFieldLabelKey('ws', 'injected')).not.toBeNull();
    expect(ruleFieldLabelKey('sse', 'replacement')).not.toBeNull();
    expect(ruleFieldLabelKey('inject', 'sourceUrl')).not.toBeNull();
    expect(ruleFieldLabelKey('header', 'responseBody')).toBeNull();
    expect(ruleFieldLabelKey('a-type-of-tomorrow', 'code')).toBeNull();
  });

  it('a password is read, and is the one field a list never prints', () => {
    expect(textOf(AUTH, 'password')).toBe('{{vault.STAGING_PW}}');
    expect(isWithheldRuleField('password')).toBe(true);
    expect(isWithheldRuleField('username')).toBe(false);
  });
});

describe('ruleDocInputs', () => {
  const byUid = new Map(RULES.map((rule) => [rule.uid, rule]));

  it('follows the list’s order, and a rule the rule list has not caught up with is a document of nothing', () => {
    const inputs = ruleDocInputs([{ uid: 'rulmock1' }, { uid: 'rullate1' }, { uid: 'rulhead1' }], (uid) =>
      byUid.get(uid),
    );
    expect(inputs.map((each) => each.docId)).toEqual(['rulmock1', 'rullate1', 'rulhead1']);
    expect(inputs[1].build().sections).toEqual([]);
    expect(inputs[0].build().sections.map((section) => section.name)).toEqual(fieldsOf(RESPONSE));
  });

  it('is versioned by what it says: a re-made rule with the same text is the same version', () => {
    const version = (rule: Rule): unknown => ruleDocInputs([{ uid: rule.uid }], () => rule)[0].version;
    expect(version(structuredClone(RESPONSE))).toEqual(version(RESPONSE));
    expect(version({ ...RESPONSE, name: 'Renamed', enabled: false })).toEqual(version(RESPONSE));
    expect(version({ ...RESPONSE, action: { ...RESPONSE.action, contentType: 'text/plain' } })).not.toEqual(
      version(RESPONSE),
    );
  });
});
