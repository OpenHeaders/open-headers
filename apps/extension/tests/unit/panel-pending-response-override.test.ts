/**
 * The response rule a listed request would meet next time, and the body it
 * would hand the page — `pending-response-override.ts`. Pins which of the
 * projected rules is taken, the GraphQL filter judged against the body the
 * request sent, a fixed body with its variables resolved against a script's
 * that cannot be known, and the requests no response rule acts on.
 */

import type { ResponseRule, Rule } from '@openheaders/core/types';
import type { FutureMatch } from '@openheaders/ui/panel/data/future-matches';
import {
  canMeetResponseRule,
  pendingOverrideBody,
  pendingResponseRule,
} from '@openheaders/ui/panel/data/pending-response-override';
import { describe, expect, it } from 'vitest';
import { makeLifecycle } from '../__factories__/lifecycle';

function responseRule(uid: string, action: Partial<ResponseRule['action']> = {}): ResponseRule {
  return {
    schemaVersion: 5 as const,
    uid,
    path: `rules/API/${uid}`,
    name: `Mock ${uid}`,
    enabled: true,
    published: true,
    type: 'response',
    conditions: [{ uid: `${uid}-c`, type: 'request-domains', values: ['api.openheaders.io'] }],
    action: {
      responseSource: 'mock',
      bodyType: 'static',
      responseBody: '{"name":"Jane Doe"}',
      statusCode: 200,
      contentType: 'application/json',
      responseHeaders: {},
      resourceType: 'rest',
      ...action,
    },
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

describe('pendingResponseRule', () => {
  it('takes the first response rule among the projected ones, and none where there is no response rule', () => {
    const first = responseRule('R1');
    expect(pendingResponseRule(matched(delay, first, responseRule('R2')), undefined)).toBe(first);
    expect(pendingResponseRule(matched(delay), undefined)).toBeNull();
    expect(pendingResponseRule([], undefined)).toBeNull();
  });

  it('passes over a rule whose GraphQL filter the request’s own body does not meet', () => {
    const filtered = responseRule('R1', {
      resourceType: 'graphql',
      graphqlFilter: { key: 'operationName', operator: 'Equals', value: 'GetUser' },
    });
    const plain = responseRule('R2');
    expect(pendingResponseRule(matched(filtered, plain), '{"operationName":"GetTeam"}')).toBe(plain);
    expect(pendingResponseRule(matched(filtered, plain), undefined)).toBe(plain);
    expect(pendingResponseRule(matched(filtered, plain), '{"operationName":"GetUser"}')).toBe(filtered);
  });
});

describe('pendingOverrideBody', () => {
  it('gives a fixed body as text, with its size and the rule’s content type', () => {
    expect(pendingOverrideBody(responseRule('R1'), resolver, undefined)).toEqual({
      kind: 'fixed',
      state: { kind: 'text', content: '{"name":"Jane Doe"}' },
      mime: 'application/json',
      size: 19,
    });
  });

  it('resolves the body’s variables in the rule’s collection', () => {
    const rule = responseRule('R1', { responseBody: '{"name":"{{collection.NAME}}"}' });
    expect(pendingOverrideBody(rule, resolver, 'col-1')).toMatchObject({
      state: { kind: 'text', content: '{"name":"John Doe"}' },
    });
  });

  it('says a fixed body with nothing in it is empty', () => {
    expect(pendingOverrideBody(responseRule('R1', { responseBody: '' }), resolver, undefined)).toMatchObject({
      kind: 'fixed',
      state: { kind: 'empty' },
      size: 0,
    });
  });

  it('with no content type of its own, a mock answers as JSON and a modified reply keeps the request’s', () => {
    const mock = responseRule('R1', { contentType: '' });
    const modified = responseRule('R2', { contentType: '', responseSource: 'network' });
    expect(pendingOverrideBody(mock, resolver, undefined)).toMatchObject({ mime: 'application/json' });
    expect(pendingOverrideBody(modified, resolver, undefined)).toMatchObject({ mime: '' });
  });

  it('cannot give the body of a rule that works it out with a script, whichever its source', () => {
    const script = 'function buildResponse() { return { body: "{{collection.NAME}}" }; }';
    for (const responseSource of ['mock', 'network'] as const) {
      const rule = responseRule('R1', { bodyType: 'dynamic', responseBody: script, responseSource });
      expect(pendingOverrideBody(rule, resolver, 'col-1')).toEqual({ kind: 'script' });
    }
  });
});

describe('canMeetResponseRule', () => {
  it('holds for what a page fetches, of any kind', () => {
    expect(canMeetResponseRule(makeLifecycle({ resourceType: 'xmlhttprequest' }))).toBe(true);
    expect(canMeetResponseRule(makeLifecycle({ resourceType: 'fetch', statusCode: 204 }))).toBe(true);
    expect(canMeetResponseRule(makeLifecycle({ resourceType: 'eventsource' }))).toBe(true);
  });

  it('does not hold for a socket’s handshake or a preflight', () => {
    expect(canMeetResponseRule(makeLifecycle({ resourceType: 'websocket' }))).toBe(false);
    expect(canMeetResponseRule(makeLifecycle({ resourceType: 'WebSocket' }))).toBe(false);
    expect(canMeetResponseRule(makeLifecycle({ resourceType: 'other', statusCode: 101 }))).toBe(false);
    expect(canMeetResponseRule(makeLifecycle({ resourceType: 'preflight' }))).toBe(false);
  });
});
