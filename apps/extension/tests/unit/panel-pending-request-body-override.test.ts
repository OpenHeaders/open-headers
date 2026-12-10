/**
 * The request-body rule a listed request would meet next time, and the body
 * it would send — `pending-request-body-override.ts`. Pins which of the
 * projected rules is taken, the GraphQL filter judged against the body the
 * request sent, a fixed body with its variables resolved against a script's
 * that cannot be known, and the requests no request-body rule acts on.
 */

import type { RequestBodyRule, Rule } from '@openheaders/core/types';
import type { FutureMatch } from '@openheaders/ui/panel/data/future-matches';
import {
  canMeetRequestBodyRule,
  pendingRequestBody,
  pendingRequestBodyRule,
} from '@openheaders/ui/panel/data/pending-request-body-override';
import { describe, expect, it } from 'vitest';
import { makeLifecycle } from '../__factories__/lifecycle';

function bodyRule(uid: string, action: Partial<RequestBodyRule['action']> = {}): RequestBodyRule {
  return {
    schemaVersion: 5 as const,
    uid,
    path: `rules/API/${uid}`,
    name: `Body ${uid}`,
    enabled: true,
    published: true,
    type: 'request-body',
    conditions: [{ uid: `${uid}-c`, type: 'request-domains', values: ['api.openheaders.io'] }],
    action: { bodyType: 'static', requestBody: '{"buyer":"Jane Doe"}', resourceType: 'rest', ...action },
  };
}

const delay: Rule = {
  schemaVersion: 5 as const,
  uid: 'D1',
  path: 'rules/API/D1',
  name: 'Delay D1',
  enabled: true,
  published: true,
  type: 'delay',
  conditions: [],
  action: { delayMs: 1000 },
};

const matched = (...rules: Rule[]): FutureMatch[] => rules.map((rule) => ({ rule, pattern: null }));

/** Stands in for the workspace's variables: one name, known in one collection. */
const resolver = {
  resolveTemplate: (template: string, context?: { collectionId?: string }) => ({
    result: template.replaceAll(
      '{{collection.NAME}}',
      context?.collectionId === 'col-1' ? 'John Doe' : '{{collection.NAME}}',
    ),
    variables: [],
    errors: [],
  }),
};

describe('pendingRequestBodyRule', () => {
  it('takes the first request-body rule among the projected ones, and none where there is none', () => {
    const first = bodyRule('B1');
    expect(pendingRequestBodyRule(matched(delay, first, bodyRule('B2')), undefined)).toBe(first);
    expect(pendingRequestBodyRule(matched(delay), undefined)).toBeNull();
    expect(pendingRequestBodyRule([], undefined)).toBeNull();
  });

  it('passes over a rule whose GraphQL filter the request’s own body does not meet', () => {
    const filtered = bodyRule('B1', {
      resourceType: 'graphql',
      graphqlFilter: { key: 'operationName', operator: 'Equals', value: 'GetUser' },
    });
    const plain = bodyRule('B2');
    expect(pendingRequestBodyRule(matched(filtered, plain), '{"operationName":"GetTeam"}')).toBe(plain);
    expect(pendingRequestBodyRule(matched(filtered, plain), undefined)).toBe(plain);
    expect(pendingRequestBodyRule(matched(filtered, plain), '{"operationName":"GetUser"}')).toBe(filtered);
  });
});

describe('pendingRequestBody', () => {
  it('gives a fixed body as its text, an empty one too', () => {
    expect(pendingRequestBody(bodyRule('B1'), resolver, undefined)).toEqual({
      kind: 'fixed',
      content: '{"buyer":"Jane Doe"}',
    });
    expect(pendingRequestBody(bodyRule('B1', { requestBody: '' }), resolver, undefined)).toEqual({
      kind: 'fixed',
      content: '',
    });
  });

  it('resolves the body’s variables in the rule’s collection', () => {
    const rule = bodyRule('B1', { requestBody: '{"buyer":"{{collection.NAME}}"}' });
    expect(pendingRequestBody(rule, resolver, 'col-1')).toEqual({ kind: 'fixed', content: '{"buyer":"John Doe"}' });
  });

  it('cannot give the body of a rule that works it out with a script', () => {
    const script = 'function modifyRequestBody(body) { return "{{collection.NAME}}"; }';
    const rule = bodyRule('B1', { bodyType: 'dynamic', requestBody: script });
    expect(pendingRequestBody(rule, resolver, 'col-1')).toEqual({ kind: 'script' });
  });
});

describe('canMeetRequestBodyRule', () => {
  it.each(['POST', 'PUT', 'PATCH', 'DELETE', 'post'])('holds for a %s a page makes', (method) => {
    expect(canMeetRequestBodyRule(makeLifecycle({ method, resourceType: 'fetch' }))).toBe(true);
    expect(canMeetRequestBodyRule(makeLifecycle({ method, resourceType: 'xmlhttprequest' }))).toBe(true);
  });

  it.each(['GET', 'HEAD', 'get'])('does not hold for a %s, which carries no body', (method) => {
    expect(canMeetRequestBodyRule(makeLifecycle({ method, resourceType: 'fetch' }))).toBe(false);
  });

  it('does not hold for a socket’s handshake or a preflight', () => {
    expect(canMeetRequestBodyRule(makeLifecycle({ method: 'POST', resourceType: 'websocket' }))).toBe(false);
    expect(canMeetRequestBodyRule(makeLifecycle({ method: 'POST', resourceType: 'other', statusCode: 101 }))).toBe(
      false,
    );
    expect(canMeetRequestBodyRule(makeLifecycle({ method: 'OPTIONS', resourceType: 'preflight' }))).toBe(false);
  });
});
