/**
 * The request "Open in new request" starts from a mock: a route's
 * method and path at the mock's address, a list at its own path, the
 * bare address where no route is named; the caller key's reference in
 * the header the mock reads; nothing for a route of a kind this build
 * does not know. And from a call the Log holds: its method, path, query
 * and body at the address, none of its own headers.
 */

import { MOCK_CALLER_KEY_HEADER } from '@openheaders/core/mock';
import { RequestSchema } from '@openheaders/core/schemas';
import type { Mock, MockRoute } from '@openheaders/core/types';
import {
  type MockCallToSend,
  requestOfMockCall,
  requestOfMockRoute,
} from '@openheaders/ui/workbench/components/mock/route-request';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

const ADDRESS = 'http://127.0.0.1:8141';
const MOCK: Pick<Mock, 'name' | 'callerKey'> = { name: 'Notes' };

const LIST: MockRoute = { uid: 'list0001', kind: 'list', path: '/notes', seedRows: '[]' };
const CREATE: MockRoute = { uid: 'route001', kind: 'answers', method: 'POST', path: '/auth/token', answers: [] };
const READ: MockRoute = { uid: 'route002', kind: 'answers', method: 'GET', path: '/notes/:id', answers: [] };
const LATER: MockRoute = { uid: 'route003', kind: 'stream' };

describe('the request a mock opens', () => {
  it('is a route’s method and path at the mock’s address, named by the two', () => {
    expect(requestOfMockRoute(MOCK, ADDRESS, CREATE)).toEqual({
      name: 'POST /auth/token',
      method: 'POST',
      url: 'http://127.0.0.1:8141/auth/token',
      headers: [],
      params: [],
      auth: { type: 'inherit' },
      body: { type: 'none' },
    });
    // A path value stays as the route writes it: the request's own path parameter.
    expect(requestOfMockRoute(MOCK, ADDRESS, READ)?.url).toBe('http://127.0.0.1:8141/notes/:id');
  });

  it('reads a list at its own path', () => {
    expect(requestOfMockRoute(MOCK, ADDRESS, LIST)).toMatchObject({
      name: 'GET /notes',
      method: 'GET',
      url: 'http://127.0.0.1:8141/notes',
    });
  });

  it('is the bare address, named like the mock, where no route is named', () => {
    expect(requestOfMockRoute(MOCK, ADDRESS, null)).toMatchObject({ name: 'Notes', method: 'GET', url: ADDRESS });
  });

  it('puts a route after an address that ends in a path of its own', () => {
    const served = 'https://mocks.openheaders.io/notes-mock0001/';
    expect(requestOfMockRoute(MOCK, served, LIST)?.url).toBe('https://mocks.openheaders.io/notes-mock0001/notes');
  });

  it('carries the mock’s reference to its caller key in the header the mock reads', () => {
    const request = requestOfMockRoute({ ...MOCK, callerKey: '{{vault.mockKey}}' }, ADDRESS, LIST);
    expect(request?.headers.map(({ key, value }) => [key, value])).toEqual([
      [MOCK_CALLER_KEY_HEADER, '{{vault.mockKey}}'],
    ]);
  });

  it('is a request its schema accepts', () => {
    const request = requestOfMockRoute({ ...MOCK, callerKey: '{{vault.mockKey}}' }, ADDRESS, READ);
    const identity = { schemaVersion: 5, uid: 'req00001', path: 'requests/notes-col00001/read-req00001' };
    expect(v.safeParse(RequestSchema, { ...identity, ...request }).issues ?? []).toEqual([]);
  });

  it('is nothing for a route of a kind this build does not know', () => {
    expect(requestOfMockRoute(MOCK, ADDRESS, LATER)).toBeNull();
  });
});

describe('the request a call of the Log opens', () => {
  const CALL: MockCallToSend = {
    method: 'POST',
    path: '/notes',
    query: [
      { key: 'tag', value: 'release' },
      { key: 'tag', value: 'draft' },
    ],
    body: { text: '{"title":"Release checklist"}', format: 'json' },
  };

  it('is the call’s method, path and query at the mock’s address, with its body', () => {
    const request = requestOfMockCall(MOCK, ADDRESS, CALL);
    expect(request).toMatchObject({
      name: 'POST /notes',
      method: 'POST',
      url: 'http://127.0.0.1:8141/notes',
      headers: [],
      auth: { type: 'inherit' },
      body: { type: 'json', content: '{"title":"Release checklist"}' },
    });
    // A name the call carried twice stays two rows, in the call's order.
    expect(request?.params.map(({ key, value, hasEquals }) => [key, value, hasEquals])).toEqual([
      ['tag', 'release', true],
      ['tag', 'draft', true],
    ]);
  });

  it('takes a body by the grammar its Content-Type names, and none where it was not read', () => {
    const body = (held: MockCallToSend['body']) => requestOfMockCall(MOCK, ADDRESS, { ...CALL, body: held })?.body;
    expect(body({ text: '<note/>', format: 'xml' })).toEqual({ type: 'xml', content: '<note/>' });
    expect(body({ text: 'title=Release', format: 'text' })).toEqual({ type: 'text', content: 'title=Release' });
    expect(body({ text: '', format: 'json' })).toEqual({ type: 'none' });
    expect(body(null)).toEqual({ type: 'none' });
  });

  it('carries the mock’s reference to its caller key, and none of the call’s own headers', () => {
    const request = requestOfMockCall({ callerKey: '{{vault.mockKey}}' }, ADDRESS, CALL);
    expect(request?.headers.map(({ key, value }) => [key, value])).toEqual([
      [MOCK_CALLER_KEY_HEADER, '{{vault.mockKey}}'],
    ]);
  });

  it('puts the call after an address that ends in a path of its own', () => {
    const served = 'https://mocks.openheaders.io/notes-mock0001';
    expect(requestOfMockCall(MOCK, served, CALL)?.url).toBe('https://mocks.openheaders.io/notes-mock0001/notes');
  });

  it('is a request its schema accepts', () => {
    const request = requestOfMockCall({ callerKey: '{{vault.mockKey}}' }, ADDRESS, CALL);
    const identity = { schemaVersion: 5, uid: 'req00001', path: 'requests/notes-col00001/create-req00001' };
    expect(v.safeParse(RequestSchema, { ...identity, ...request }).issues ?? []).toEqual([]);
  });

  it('is nothing for a method no request holds', () => {
    expect(requestOfMockCall(MOCK, ADDRESS, { ...CALL, method: 'TRACE' })).toBeNull();
    expect(requestOfMockCall(MOCK, ADDRESS, { ...CALL, method: 'get' })).toBeNull();
  });
});
