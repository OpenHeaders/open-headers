// @vitest-environment jsdom
/**
 * A listed request as a copy to change by hand.
 *
 * The request a row would be sent again as opens as the request editor's
 * draft and is read back as the request to send. A copy nothing was changed
 * in is the request as it was read — its address, its headers and its body
 * byte for byte — and a change goes out as written: the address the bar
 * shows, the rows that are ticked, the body as typed.
 */

import type { EditedRequest, SendAgainRequest } from '@openheaders/core/request-lifecycle';
import {
  copyToEdit,
  editedRequestOf,
  sameEditedRequest,
} from '@openheaders/ui/panel/components/request-edit/request-copy';
import { requestSentSince } from '@openheaders/ui/panel/data/edit-and-send';
import { makeKvRow } from '@openheaders/ui/workbench/components/request-editor/KeyValueTable';
import { describe, expect, it } from 'vitest';
import { makeRow } from '../__factories__/lifecycle';

const ORIGIN = 'https://api.openheaders.io';

function asRead(over: Partial<SendAgainRequest> = {}): SendAgainRequest {
  return {
    url: `${ORIGIN}/v2/orders`,
    method: 'GET',
    headers: [['x-client', 'web']],
    body: null,
    credentials: 'same-origin',
    ...over,
  };
}

/** The request a copy sends when nothing in it was changed. */
function unchanged(request: SendAgainRequest) {
  const copy = copyToEdit(request);
  return editedRequestOf(copy.draft, copy);
}

describe('a copy nothing was changed in', () => {
  it.each([
    ['a plain address', `${ORIGIN}/v2/orders`],
    ['a query', `${ORIGIN}/v2/orders?state=open&page=2`],
    ['a query already encoded', `${ORIGIN}/v2/orders?q=John%20Doe&at=a%2Bb&plus=a+b`],
    ['a name with no value', `${ORIGIN}/v2/orders?flag&empty=&x=1`],
    ['an empty pair', `${ORIGIN}/v2/orders?a=1&&b=2&`],
    ['a name twice', `${ORIGIN}/v2/orders?id=1&id=2`],
    ['a segment that reads as a parameter', `${ORIGIN}/v2/:tenant/orders?x=1`],
    ['a colon inside a segment', `${ORIGIN}/v2/files:batchGet?x=1`],
  ])('keeps %s as it was read', (_name, url) => {
    expect(unchanged(asRead({ url })).url).toBe(url);
  });

  it('keeps the method and every header, in order, a name twice included', () => {
    const request = asRead({
      method: 'PROPFIND',
      headers: [
        ['Accept', 'application/json'],
        ['X-Trace', 'a'],
        ['X-Trace', 'b'],
      ],
    });
    const sent = unchanged(request);
    expect(sent.method).toBe('PROPFIND');
    expect(sent.headers).toEqual(request.headers);
  });

  it.each([
    ['JSON', 'application/json', '{"customer":"John Doe",  "total":129.5}'],
    ['a form', 'application/x-www-form-urlencoded', 'name=John%20Doe&note=a+b&bad=%zz'],
    [
      'a form of parts',
      'multipart/form-data; boundary=x',
      '--x\r\ncontent-disposition: form-data; name="a"\r\n\r\n1\r\n--x--',
    ],
    ['XML', 'application/xml', '<order id="1041"/>'],
    ['a text', 'text/plain', 'John Doe'],
    ['an empty text', 'text/plain', ''],
  ])('sends a body of %s byte for byte', (_name, contentType, content) => {
    const request = asRead({
      method: 'POST',
      headers: [['content-type', contentType]],
      body: { content, encoding: '' },
    });
    expect(unchanged(request).body).toEqual({ content, encoding: '' });
  });

  it('sends a body of bytes as it was read, and shows none of it', () => {
    const body = { content: 'AAEC/w==', encoding: 'base64' } as const;
    const copy = copyToEdit(asRead({ method: 'POST', body }));
    expect(copy.bodyIsBytes).toBe(true);
    expect(copy.draft.body).toEqual({ type: 'none' });
    expect(editedRequestOf(copy.draft, copy).body).toEqual(body);
  });

  it('is the request as read', () => {
    const request = asRead({
      url: `${ORIGIN}/v2/orders?state=open`,
      method: 'POST',
      body: { content: '{}', encoding: '' },
    });
    const copy = copyToEdit(request);
    expect(sameEditedRequest(editedRequestOf(copy.draft, copy), unchanged(request))).toBe(true);
  });
});

describe('how a request opens', () => {
  it('splits the query into rows as written, and lists the headers', () => {
    const { draft } = copyToEdit(asRead({ url: `${ORIGIN}/v2/orders?q=John%20Doe&flag&empty=` }));
    expect(draft.url).toBe(`${ORIGIN}/v2/orders`);
    expect(draft.params.map((row) => [row.key, row.value, row.hasEquals === true])).toEqual([
      ['q', 'John%20Doe', false],
      ['flag', '', false],
      ['empty', '', true],
    ]);
    expect(draft.headers.map((row) => [row.key, row.value, row.enabled])).toEqual([['x-client', 'web', true]]);
    expect(draft.auth).toEqual({ type: 'none' });
  });

  it('keeps an Authorization header a row of its own, to be typed over', () => {
    const { draft } = copyToEdit(asRead({ headers: [['Authorization', 'Bearer abc']] }));
    expect(draft.headers.map((row) => [row.key, row.value])).toEqual([['Authorization', 'Bearer abc']]);
    expect(draft.auth).toEqual({ type: 'none' });
  });

  it.each([
    ['application/json; charset=utf-8', '{"a":1}', { type: 'json', content: '{"a":1}' }],
    ['text/xml', '<a/>', { type: 'xml', content: '<a/>' }],
    ['text/plain', 'a', { type: 'text', content: 'a' }],
    ['multipart/form-data; boundary=x', '--x--', { type: 'text', content: '--x--' }],
  ])('types a body sent as %s', (contentType, content, typed) => {
    const { draft } = copyToEdit(
      asRead({ method: 'POST', headers: [['Content-Type', contentType]], body: { content, encoding: '' } }),
    );
    expect(draft.body).toEqual(typed);
  });

  it('lists the fields of a form', () => {
    const { draft } = copyToEdit(
      asRead({
        method: 'POST',
        headers: [['content-type', 'application/x-www-form-urlencoded']],
        body: { content: 'name=John+Doe&state=open', encoding: '' },
      }),
    );
    expect(draft.body.type).toBe('form');
    const fields = draft.body.type === 'form' ? draft.body.formParts.map((part) => [part.key, part.value]) : [];
    expect(fields).toEqual([
      ['name', 'John Doe'],
      ['state', 'open'],
    ]);
  });
});

describe('a copy changed by hand', () => {
  const POST = asRead({
    url: `${ORIGIN}/v2/orders?state=open`,
    method: 'POST',
    headers: [
      ['content-type', 'application/json'],
      ['x-client', 'web'],
    ],
    body: { content: '{"total":129.5}', encoding: '' },
  });

  it('sends the address its bar shows: a row changed, a row unticked, a row added', () => {
    const copy = copyToEdit(POST);
    const [state] = copy.draft.params;
    const draft = {
      ...copy.draft,
      params: [
        { ...state, value: 'closed' },
        makeKvRow({ key: 'off', value: '1', enabled: false }),
        makeKvRow({ key: 'page', value: '2' }),
      ],
    };
    expect(editedRequestOf(draft, copy).url).toBe(`${ORIGIN}/v2/orders?state=closed&page=2`);
  });

  it('fills a /:name segment from its row, and leaves one with no value as written', () => {
    const copy = copyToEdit(asRead({ url: `${ORIGIN}/v2/:tenant/orders/:id` }));
    const draft = {
      ...copy.draft,
      pathParams: copy.draft.pathParams.map((row) => (row.key === 'id' ? { ...row, value: 'a/b' } : row)),
    };
    expect(editedRequestOf(draft, copy).url).toBe(`${ORIGIN}/v2/:tenant/orders/a%2Fb`);
  });

  it('sends the ticked headers that have a name, the name without the space around it', () => {
    const copy = copyToEdit(POST);
    const [contentType, client] = copy.draft.headers;
    const draft = {
      ...copy.draft,
      headers: [
        contentType,
        { ...client, enabled: false },
        makeKvRow({ key: ' x-edit ', value: 'by hand' }),
        makeKvRow(),
      ],
    };
    expect(editedRequestOf(draft, copy).headers).toEqual([
      ['content-type', 'application/json'],
      ['x-edit', 'by hand'],
    ]);
  });

  it('sends a body as typed', () => {
    const copy = copyToEdit(POST);
    const sent = editedRequestOf({ ...copy.draft, body: { type: 'json', content: '{"total":1}' } }, copy);
    expect(sent.body).toEqual({ content: '{"total":1}', encoding: '' });
    expect(sameEditedRequest(sent, editedRequestOf(copy.draft, copy))).toBe(false);
  });

  it('sends a body typed back to what it was as it was read', () => {
    const copy = copyToEdit(POST);
    const sent = editedRequestOf({ ...copy.draft, body: { type: 'json', content: '{"total":129.5}' } }, copy);
    expect(sameEditedRequest(sent, editedRequestOf(copy.draft, copy))).toBe(true);
  });

  it('sends a form whose fields were typed back to what they were as it was read', () => {
    const content = 'name=John%20Doe&note=a+b';
    const copy = copyToEdit(
      asRead({
        method: 'POST',
        headers: [['content-type', 'application/x-www-form-urlencoded']],
        body: { content, encoding: '' },
      }),
    );
    if (copy.draft.body.type !== 'form') throw new Error('the body did not open as a form');
    const typedBack = { ...copy.draft.body, formParts: copy.draft.body.formParts.map((part) => ({ ...part })) };
    expect(editedRequestOf({ ...copy.draft, body: typedBack }, copy).body).toEqual({ content, encoding: '' });
  });

  it('sends no body once its mode is none', () => {
    const copy = copyToEdit(POST);
    expect(editedRequestOf({ ...copy.draft, body: { type: 'none' } }, copy).body).toBeNull();
  });

  it('writes the ticked fields of a form as a form', () => {
    const copy = copyToEdit(POST);
    const body = {
      type: 'form' as const,
      formParts: [
        { uid: 'f0000001', key: 'name', value: 'John Doe' },
        { uid: 'f0000002', key: 'off', value: '1', enabled: false },
        { uid: 'f0000003', key: 'a&b', value: '=' },
      ],
    };
    expect(editedRequestOf({ ...copy.draft, body }, copy).body).toEqual({
      content: 'name=John+Doe&a%26b=%3D',
      encoding: '',
    });
  });

  it('writes a GraphQL body as its query and variables', () => {
    const copy = copyToEdit(POST);
    const body = { type: 'graphql' as const, content: '{ orders { id } }', graphqlVariables: '{"first":1}' };
    expect(editedRequestOf({ ...copy.draft, body }, copy).body).toEqual({
      content: '{"query":"{ orders { id } }","variables":{"first":1}}',
      encoding: '',
    });
  });

  it('keeps a body of bytes whatever else changed', () => {
    const body = { content: 'AAEC/w==', encoding: 'base64' } as const;
    const copy = copyToEdit(asRead({ method: 'POST', body }));
    const sent = editedRequestOf({ ...copy.draft, method: 'PUT', url: `${ORIGIN}/v2/other` }, copy);
    expect(sent).toEqual({ url: `${ORIGIN}/v2/other`, method: 'PUT', headers: [['x-client', 'web']], body });
  });
});

describe('whether two requests to send are the same', () => {
  const request: EditedRequest = {
    url: `${ORIGIN}/v2/orders`,
    method: 'POST',
    headers: [['x-client', 'web']],
    body: { content: 'a', encoding: '' },
  };

  it.each<[string, Partial<EditedRequest>]>([
    ['another address', { url: `${ORIGIN}/v2/other` }],
    ['another method', { method: 'PUT' }],
    ['a header more', { headers: [...request.headers, ['x-edit', 'by hand']] }],
    ['another header name', { headers: [['x-edit', 'web']] }],
    ['another header value', { headers: [['x-client', 'app']] }],
    ['no body', { body: null }],
    ['the same body as bytes', { body: { content: 'a', encoding: 'base64' } }],
  ])('they are not, with %s', (_name, change) => {
    const other = { ...request, ...change };
    expect(sameEditedRequest(request, other)).toBe(false);
    expect(sameEditedRequest(other, request)).toBe(false);
  });
});

describe('the row a send made', () => {
  const SENT = { method: 'POST', url: `${ORIGIN}/v2/orders?state=open#top`, sinceMs: 5000 };
  const row = (requestId: string, startedAtMs: number, over: { method?: string; url?: string } = {}) =>
    makeRow({
      requestId,
      startedAtMs,
      method: over.method ?? 'POST',
      url: over.url ?? `${ORIGIN}/v2/orders?state=open`,
    });

  it('is the first request with that method and address started since the press', () => {
    const rows = [row('before', 4000), row('later', 7000), row('first', 5200), row('get', 5100, { method: 'GET' })];
    expect(requestSentSince(rows, SENT)).toBe('first');
  });

  it('is the first started whichever way the list holds them, its method in any letters', () => {
    expect(requestSentSince([row('first', 5200), row('later', 7000)], SENT)).toBe('first');
    expect(requestSentSince([row('small', 6000, { method: 'post' })], SENT)).toBe('small');
  });

  it('is none while the list holds no such request', () => {
    expect(
      requestSentSince([row('before', 4000), row('other', 6000, { url: `${ORIGIN}/v2/orders` })], SENT),
    ).toBeNull();
    expect(requestSentSince([row('any', 6000)], { ...SENT, url: 'not an address' })).toBeNull();
  });

  it('reads a request that was sent on by its first address', () => {
    const moved = makeRow({
      requestId: 'moved',
      startedAtMs: 6000,
      method: 'POST',
      url: `${ORIGIN}/v3/orders`,
      redirectHops: [
        {
          sourceUrl: `${ORIGIN}/v2/orders?state=open`,
          redirectUrl: `${ORIGIN}/v3/orders`,
          statusCode: 307,
          timestampMs: 6100,
        },
      ],
    });
    expect(requestSentSince([moved], SENT)).toBe('moved');
  });
});
