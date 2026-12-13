import { describe, expect, it } from 'vitest';

import {
  declaredSentBodyBytes,
  declaredUnansweredBodyBytes,
  type RequestLifecycle,
  sentBodyStanding,
  unansweredBodyStanding,
} from '../../src/request-lifecycle';
import type { InspectorHarEntry } from '../../src/types/har-source';

type HarRequest = NonNullable<InspectorHarEntry['request']>;

function makeEntry(request: Partial<HarRequest> = {}, marks: Partial<InspectorHarEntry> = {}): InspectorHarEntry {
  return {
    startedDateTime: '2026-12-10T10:00:00.000Z',
    request: {
      method: 'POST',
      url: 'https://api.openheaders.io/v2/orders',
      headers: [],
      queryString: [],
      ...request,
    },
    _ohEntrySource: 'cdp',
    ...marks,
  };
}

describe('sentBodyStanding', () => {
  it('reads a body the record holds as recorded, whatever else the entry says', () => {
    const postData = { mimeType: 'application/json', text: '{"buyer":"John Doe"}' };
    expect(sentBodyStanding(makeEntry({ postData }))).toBe('recorded');
    expect(sentBodyStanding(makeEntry({ postData }, { _ohRequestHasBody: true }))).toBe('recorded');
    expect(sentBodyStanding(makeEntry({ postData }, { _ohEntrySource: 'webrequest-partial' }))).toBe('recorded');
  });

  it('reads a body its request event announced and left out as one with the debugger', () => {
    expect(sentBodyStanding(makeEntry({}, { _ohRequestHasBody: true }))).toBe('with-debugger');
  });

  it('reads an announced body with an empty text beside it as one with the debugger', () => {
    const postData = { mimeType: 'multipart/form-data', text: '' };
    expect(sentBodyStanding(makeEntry({ postData }, { _ohRequestHasBody: true }))).toBe('with-debugger');
  });

  it.each(['POST', 'PUT', 'PATCH', 'DELETE', 'post'])(
    'reads a %s the capture with no feed built as one whose body was never kept',
    (method) => {
      expect(sentBodyStanding(makeEntry({ method }, { _ohEntrySource: 'webrequest-partial' }))).toBe('never-kept');
    },
  );

  it.each(['GET', 'HEAD', 'get'])('knows of no body for a %s the capture with no feed built', (method) => {
    expect(sentBodyStanding(makeEntry({ method }, { _ohEntrySource: 'webrequest-partial' }))).toBe('none');
  });

  it('knows of no body where the debugger announced none', () => {
    expect(sentBodyStanding(makeEntry())).toBe('none');
  });

  it('knows of no body for an entry with no request, and for none at all', () => {
    expect(sentBodyStanding({ startedDateTime: '2026-12-10T10:00:00.000Z', _ohRequestHasBody: true })).toBe('none');
    expect(sentBodyStanding(null)).toBe('none');
    expect(sentBodyStanding(undefined)).toBe('none');
  });
});

describe('declaredSentBodyBytes', () => {
  const withLength = (value: string) => makeEntry({ headers: [{ name: 'Content-Length', value }] });

  it('reads the length the wire declared, by any casing of the header', () => {
    expect(declaredSentBodyBytes(withLength('100029'))).toBe(100029);
    expect(declaredSentBodyBytes(makeEntry({ headers: [{ name: 'content-length', value: '0' }] }))).toBe(0);
  });

  it.each(['', 'many', '-1', '1.5'])('reads %j as no length', (value) => {
    expect(declaredSentBodyBytes(withLength(value))).toBeUndefined();
  });

  it('reads none where the headers declare none', () => {
    expect(declaredSentBodyBytes(makeEntry())).toBeUndefined();
  });
});

describe('unansweredBodyStanding', () => {
  /** A POST with no answer yet: its record holds no entry. */
  function unanswered(over: Partial<RequestLifecycle> = {}): RequestLifecycle {
    return {
      tabId: 7,
      requestId: 'r1',
      url: 'https://api.openheaders.io/v2/orders',
      method: 'POST',
      resourceType: 'fetch',
      phase: 'pending',
      redirectHopCount: 0,
      redirectHops: [],
      startedAtMs: 1000,
      hopStartedAtMs: 1000,
      har: [],
      harBodyByHop: [],
      ...over,
    };
  }
  /** What the debugger's row holds once the request has left: the wire's own headers. */
  const wire = (bytes?: number): Partial<RequestLifecycle> => ({
    loaderId: 'LOADER-1',
    requestHeaders: bytes === undefined ? [] : [{ name: 'Content-Length', value: String(bytes) }],
    requestHeadersProvisional: false,
  });
  /** What the row of the capture with no feed holds once the request is sent. */
  const plain: Partial<RequestLifecycle> = {
    documentId: 'DOC-1',
    requestHeaders: [{ name: 'Content-Type', value: 'application/json' }],
    requestHeadersProvisional: true,
  };

  it('reads a body the wire declared a length for as one with the debugger', () => {
    expect(unansweredBodyStanding(unanswered(wire(19)))).toBe('with-debugger');
    expect(declaredUnansweredBodyBytes(unanswered(wire(19)))).toBe(19);
  });

  it.each([[undefined], [0]])('knows of no body where the wire declared none', (bytes) => {
    expect(unansweredBodyStanding(unanswered(wire(bytes)))).toBe('none');
  });

  it('knows of none until the debugger’s row holds the wire’s own headers', () => {
    const cooked = unanswered({ ...wire(19), requestHeadersProvisional: true });
    expect(unansweredBodyStanding(cooked)).toBe('none');
    expect(declaredUnansweredBodyBytes(cooked)).toBeUndefined();
    expect(unansweredBodyStanding(unanswered({ loaderId: 'LOADER-1' }))).toBe('none');
  });

  it('reads a dedicated worker’s row as the debugger’s: it names its worker, and no loader', () => {
    const byWorker = (bytes?: number): RequestLifecycle =>
      unanswered({
        workerTargetId: 'WORKER-1',
        requestHeaders: bytes === undefined ? [] : [{ name: 'Content-Length', value: String(bytes) }],
        requestHeadersProvisional: false,
      });
    expect(unansweredBodyStanding(byWorker(19))).toBe('with-debugger');
    expect(unansweredBodyStanding(byWorker())).toBe('none');
    expect(unansweredBodyStanding({ ...byWorker(19), requestHeadersProvisional: true })).toBe('none');
  });

  it.each(['POST', 'PUT', 'PATCH', 'DELETE', 'post'])(
    'reads a %s the capture with no feed lists as one whose body was never kept',
    (method) => {
      expect(unansweredBodyStanding(unanswered({ ...plain, method }))).toBe('never-kept');
    },
  );

  it.each(['GET', 'HEAD'])('knows of no body for a %s the capture with no feed lists', (method) => {
    expect(unansweredBodyStanding(unanswered({ ...plain, method }))).toBe('none');
  });

  it('knows of none for a request that has not left, and for one that has ended', () => {
    expect(unansweredBodyStanding(unanswered({ documentId: 'DOC-1' }))).toBe('none');
    expect(unansweredBodyStanding(unanswered({ ...wire(19), phase: 'failed' }))).toBe('none');
    expect(unansweredBodyStanding(unanswered({ ...plain, phase: 'completed' }))).toBe('none');
  });

  it('leaves a body a rule rewrote on the way out to its entry', () => {
    const rewritten = unanswered({
      ...wire(15),
      requestOverride: {
        ruleUid: 'rb000001',
        sent: { body: { content: '{"rewritten":1}', encoding: '' } },
        original: { body: { content: '{"from":"the page"}', encoding: '' } },
      },
    });
    expect(unansweredBodyStanding(rewritten)).toBe('none');
  });
});
