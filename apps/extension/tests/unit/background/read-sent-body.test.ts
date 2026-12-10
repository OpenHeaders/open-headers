/**
 * The sent body, the background's part: only a body the row's own record
 * left with its debugger is asked for, and only one no larger than a body is
 * shown at.
 */

import type { InspectorOverrideBody, RequestLifecycle } from '@openheaders/core/request-lifecycle';
import type { InspectorHarEntry } from '@openheaders/core/types';
import { MAX_CDP_RESPONSE_BODY_CHARS } from '@openheaders/oracle/correlator-cdp';
import { describe, expect, it, vi } from 'vitest';
import { createReadSentBody, type ReadSentBodyDeps } from '@/background/sent-body/read-sent-body';

type HarRequest = NonNullable<InspectorHarEntry['request']>;

function makeEntry(request: Partial<HarRequest> = {}, marks: Partial<InspectorHarEntry> = {}): InspectorHarEntry {
  return {
    startedDateTime: '2026-12-10T10:00:00.000Z',
    request: {
      method: 'POST',
      url: 'https://api.openheaders.io/v2/upload',
      headers: [{ name: 'Content-Length', value: '5' }],
      queryString: [],
      ...request,
    },
    _ohEntrySource: 'cdp',
    _ohRequestHasBody: true,
    ...marks,
  };
}

function makeLifecycle(har: InspectorHarEntry[], overrides: Partial<RequestLifecycle> = {}): RequestLifecycle {
  return {
    tabId: 7,
    requestId: 'r1',
    url: 'https://api.openheaders.io/v2/upload',
    method: 'POST',
    resourceType: 'fetch',
    phase: 'completed',
    redirectHopCount: 0,
    redirectHops: [],
    startedAtMs: 1000,
    hopStartedAtMs: 1000,
    har,
    harBodyByHop: [],
    ...overrides,
  };
}

const HELLO: InspectorOverrideBody = { content: 'hello', encoding: '' };

function makeReader(rows: RequestLifecycle[], held: InspectorOverrideBody | null = HELLO) {
  const heldBody = vi.fn<ReadSentBodyDeps['heldBody']>(async () => held);
  const read = createReadSentBody({
    lifecycleOf: (tabId, requestId) => rows.find((row) => row.tabId === tabId && row.requestId === requestId),
    heldBody,
  });
  return { read, heldBody };
}

describe('createReadSentBody', () => {
  it('hands back the body the debugger holds for a row whose record left it there', async () => {
    const { read, heldBody } = makeReader([makeLifecycle([makeEntry()])]);
    await expect(read(7, 'r1')).resolves.toEqual({ ok: true, body: HELLO });
    expect(heldBody).toHaveBeenCalledExactlyOnceWith(7, 'r1');
  });

  it('hands back bytes as the debugger hands them', async () => {
    const bytes: InspectorOverrideBody = { content: 'AP8QgA==', encoding: 'base64' };
    const { read } = makeReader([makeLifecycle([makeEntry()])], bytes);
    await expect(read(7, 'r1')).resolves.toEqual({ ok: true, body: bytes });
  });

  it('knows no request for a row it holds no record of, in the tab asked or in another', async () => {
    const { read, heldBody } = makeReader([makeLifecycle([makeEntry()])]);
    await expect(read(7, 'r2')).resolves.toEqual({ ok: false, reason: 'unknown-request' });
    await expect(read(8, 'r1')).resolves.toEqual({ ok: false, reason: 'unknown-request' });
    expect(heldBody).not.toHaveBeenCalled();
  });

  it.each([
    ['holds the body itself', makeEntry({ postData: { mimeType: 'text/plain', text: 'hello' } })],
    ['announced no body', makeEntry({}, { _ohRequestHasBody: undefined })],
    [
      'was built by the capture with no feed',
      makeEntry({}, { _ohEntrySource: 'webrequest-partial', _ohRequestHasBody: undefined }),
    ],
  ])('asks no debugger for a row whose record %s', async (_what, entry) => {
    const { read, heldBody } = makeReader([makeLifecycle([entry])]);
    await expect(read(7, 'r1')).resolves.toEqual({ ok: false, reason: 'not-kept' });
    expect(heldBody).not.toHaveBeenCalled();
  });

  it('says the body is not kept where the debugger hands none back', async () => {
    const { read } = makeReader([makeLifecycle([makeEntry()])], null);
    await expect(read(7, 'r1')).resolves.toEqual({ ok: false, reason: 'not-kept' });
  });

  it('refuses a body the wire declared larger than one is shown at, before the debugger is asked', async () => {
    const bytes = MAX_CDP_RESPONSE_BODY_CHARS + 1;
    const entry = makeEntry({ headers: [{ name: 'content-length', value: String(bytes) }] });
    const { read, heldBody } = makeReader([makeLifecycle([entry])]);
    await expect(read(7, 'r1')).resolves.toEqual({ ok: false, reason: 'too-large', bytes });
    expect(heldBody).not.toHaveBeenCalled();
  });

  it('asks for a body the wire declared exactly as large as one is shown at', async () => {
    const entry = makeEntry({ headers: [{ name: 'Content-Length', value: String(MAX_CDP_RESPONSE_BODY_CHARS) }] });
    const { read, heldBody } = makeReader([makeLifecycle([entry])]);
    await expect(read(7, 'r1')).resolves.toEqual({ ok: true, body: HELLO });
    expect(heldBody).toHaveBeenCalledTimes(1);
  });

  it('refuses what the debugger hands back where that is longer than a body is shown at', async () => {
    const long: InspectorOverrideBody = { content: 'A'.repeat(MAX_CDP_RESPONSE_BODY_CHARS + 4), encoding: 'base64' };
    const bytes = 9_000_000;
    const entry = makeEntry({ headers: [{ name: 'Content-Length', value: String(bytes) }] });
    const { read } = makeReader([makeLifecycle([entry])], long);
    await expect(read(7, 'r1')).resolves.toEqual({ ok: false, reason: 'too-large', bytes });
  });

  it('refuses a long body with no size to say where the wire declared no length', async () => {
    const long: InspectorOverrideBody = { content: 'x'.repeat(MAX_CDP_RESPONSE_BODY_CHARS + 1), encoding: '' };
    const { read } = makeReader([makeLifecycle([makeEntry({ headers: [] })])], long);
    await expect(read(7, 'r1')).resolves.toEqual({ ok: false, reason: 'too-large' });
  });

  it('reads the hop the row shows: the request a redirect led to', async () => {
    const first = makeEntry({ postData: { mimeType: 'text/plain', text: 'hello' } });
    const { read, heldBody } = makeReader([makeLifecycle([first, makeEntry()], { redirectHopCount: 1 })]);
    await expect(read(7, 'r1')).resolves.toEqual({ ok: true, body: HELLO });
    expect(heldBody).toHaveBeenCalledTimes(1);
  });
});

describe('createReadSentBody, for a request with no answer yet', () => {
  /** The debugger's row once the request has left: no entry, and the wire's own headers. */
  const unanswered = (overrides: Partial<RequestLifecycle> = {}): RequestLifecycle =>
    makeLifecycle([], {
      phase: 'pending',
      loaderId: 'LOADER-1',
      requestHeaders: [{ name: 'Content-Length', value: '5' }],
      requestHeadersProvisional: false,
      ...overrides,
    });

  it('hands back the body the debugger holds for a row that declares one', async () => {
    const { read, heldBody } = makeReader([unanswered()]);
    await expect(read(7, 'r1')).resolves.toEqual({ ok: true, body: HELLO });
    expect(heldBody).toHaveBeenCalledExactlyOnceWith(7, 'r1');
  });

  it.each<[string, Partial<RequestLifecycle>]>([
    ['declares no body', { requestHeaders: [] }],
    ['does not hold the wire’s own headers yet', { requestHeadersProvisional: true }],
    ['was captured with no debugger', { loaderId: undefined, documentId: 'DOC-1', requestHeadersProvisional: true }],
  ])('asks the debugger for nothing where the row %s', async (_what, overrides) => {
    const { read, heldBody } = makeReader([unanswered(overrides)]);
    await expect(read(7, 'r1')).resolves.toEqual({ ok: false, reason: 'not-kept' });
    expect(heldBody).not.toHaveBeenCalled();
  });

  it('refuses a body too large to show by the length the wire declared, before the debugger is asked', async () => {
    const bytes = MAX_CDP_RESPONSE_BODY_CHARS + 1;
    const { read, heldBody } = makeReader([
      unanswered({ requestHeaders: [{ name: 'Content-Length', value: String(bytes) }] }),
    ]);
    await expect(read(7, 'r1')).resolves.toEqual({ ok: false, reason: 'too-large', bytes });
    expect(heldBody).not.toHaveBeenCalled();
  });
});
