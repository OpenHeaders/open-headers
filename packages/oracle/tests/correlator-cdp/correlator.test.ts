/**
 * `CdpCorrelator` driven by an in-memory event source — attach /
 * subscribe / detach / dispose plumbing.
 */

import type { RequestLifecycleListener, RequestLifecycleUpdate } from '@openheaders/core/request-lifecycle';
import { describe, expect, it, vi } from 'vitest';

import { CdpCorrelator } from '../../src/correlator-cdp/correlator';
import type { CdpNetworkEvent } from '../../src/correlator-cdp/events';

import { InMemoryCdpSource } from './in-memory-source';

const TAB = 11;

const startEvent: CdpNetworkEvent = {
  method: 'Network.requestWillBeSent',
  tabId: TAB,
  sessionId: 'session-page',
  requestId: 'r-1',
  loaderId: 'L1',
  documentURL: 'https://app.openheaders.io/',
  request: { url: 'https://api.openheaders.io/x', method: 'GET' },
  timestamp: 1,
  wallTime: 1_700_000_000,
  type: 'XHR',
};

describe('CdpCorrelator — attach / subscribe / emit', () => {
  it('does not emit before any tab is attached', () => {
    const source = new InMemoryCdpSource();
    const correlator = new CdpCorrelator(source);
    const listener: RequestLifecycleListener = vi.fn();
    correlator.subscribe(listener);
    source.emit(startEvent);
    expect(listener).not.toHaveBeenCalled();
    correlator.dispose();
  });

  it('emits the mapped update for an attached tab', () => {
    const source = new InMemoryCdpSource();
    const correlator = new CdpCorrelator(source);
    const collected: RequestLifecycleUpdate[] = [];
    correlator.subscribe((u) => collected.push(u));
    correlator.attachTab(TAB);
    source.emit(startEvent);
    // `started` (lifecycle spine) is followed by the builder's request-header
    // patch — the current hop's cooked/provisional set, surfaced before any HAR.
    expect(collected).toHaveLength(2);
    expect(collected[0]?.kind).toBe('started');
    expect(collected[1]).toMatchObject({ kind: 'phase', patch: { requestHeadersProvisional: true } });
    correlator.dispose();
  });

  it('detachTab stops further emissions for that tab', () => {
    const source = new InMemoryCdpSource();
    const correlator = new CdpCorrelator(source);
    const fn = vi.fn();
    correlator.subscribe(fn);
    correlator.attachTab(TAB);
    source.emit(startEvent);
    correlator.detachTab(TAB);
    source.emit({ ...startEvent, requestId: 'r-2' });
    // One `requestWillBeSent` emits two updates (`started` + request headers);
    // after detach the second event emits nothing.
    expect(fn).toHaveBeenCalledTimes(2);
    correlator.dispose();
  });

  it('dispose unsubscribes from the source and clears state', () => {
    const source = new InMemoryCdpSource();
    const correlator = new CdpCorrelator(source);
    const fn = vi.fn();
    correlator.subscribe(fn);
    correlator.attachTab(TAB);
    correlator.dispose();
    source.emit(startEvent);
    expect(fn).not.toHaveBeenCalled();
  });
});

describe('CdpCorrelator — releaseTab (the debugger leaves the tab)', () => {
  const RELEASED_AT = 1_797_000_000_000;

  function attachedWith(...events: CdpNetworkEvent[]) {
    const source = new InMemoryCdpSource();
    const correlator = new CdpCorrelator(source);
    const collected: RequestLifecycleUpdate[] = [];
    correlator.subscribe((u) => collected.push(u));
    correlator.attachTab(TAB);
    for (const event of events) source.emit(event);
    return { source, correlator, collected };
  }

  const unwatched = (collected: RequestLifecycleUpdate[]) =>
    collected.flatMap((u) => (u.kind === 'phase' && u.patch.unwatchedAtMs !== undefined ? [u] : []));

  it('stamps each request still in flight, with or without an answer begun, and no finished one', () => {
    const { correlator, collected } = attachedWith(
      startEvent,
      {
        method: 'Network.loadingFinished',
        tabId: TAB,
        sessionId: 'session-page',
        requestId: 'r-1',
        timestamp: 2,
        encodedDataLength: 10,
      },
      { ...startEvent, requestId: 'r-2', timestamp: 3 },
      { ...startEvent, requestId: 'r-3', timestamp: 4 },
      {
        method: 'Network.responseReceived',
        tabId: TAB,
        sessionId: 'session-page',
        requestId: 'r-3',
        timestamp: 4.5,
        type: 'XHR',
        response: { url: 'https://api.openheaders.io/x', status: 200, statusText: 'OK' },
      },
    );
    correlator.releaseTab(TAB, RELEASED_AT);
    expect(unwatched(collected)).toEqual([
      { kind: 'phase', tabId: TAB, requestId: 'session-page::r-2', patch: { unwatchedAtMs: RELEASED_AT } },
      { kind: 'phase', tabId: TAB, requestId: 'session-page::r-3', patch: { unwatchedAtMs: RELEASED_AT } },
    ]);
    correlator.dispose();
  });

  it('a request that failed before the release is not stamped', () => {
    const { correlator, collected } = attachedWith(startEvent, {
      method: 'Network.loadingFailed',
      tabId: TAB,
      sessionId: 'session-page',
      requestId: 'r-1',
      timestamp: 2,
      type: 'XHR',
      errorText: 'net::ERR_ABORTED',
    });
    correlator.releaseTab(TAB, RELEASED_AT);
    expect(unwatched(collected)).toEqual([]);
    correlator.dispose();
  });

  it('forgets the tab: nothing is taken for it after the release', () => {
    const { source, correlator, collected } = attachedWith(startEvent);
    correlator.releaseTab(TAB, RELEASED_AT);
    const count = collected.length;
    source.emit({ ...startEvent, requestId: 'r-2', timestamp: 5 });
    expect(collected).toHaveLength(count);
    // Attached and released again, the request the first release let go of is not stamped twice.
    correlator.attachTab(TAB);
    correlator.releaseTab(TAB, RELEASED_AT + 1);
    expect(unwatched(collected)).toHaveLength(1);
    correlator.dispose();
  });

  it('releasing a tab it is not attached to emits nothing', () => {
    const source = new InMemoryCdpSource();
    const correlator = new CdpCorrelator(source);
    const fn = vi.fn();
    correlator.subscribe(fn);
    correlator.releaseTab(TAB, RELEASED_AT);
    expect(fn).not.toHaveBeenCalled();
    correlator.dispose();
  });
});

describe('CdpCorrelator — requestBody (lazy on-demand body fetch)', () => {
  const STORE_ID = 'session-page::r-1';

  const responseEvent: CdpNetworkEvent = {
    method: 'Network.responseReceived',
    tabId: TAB,
    sessionId: 'session-page',
    requestId: 'r-1',
    timestamp: 1.5,
    type: 'XHR',
    response: { url: 'https://api.openheaders.io/x', status: 200, statusText: 'OK' },
  };

  const finishedEvent: CdpNetworkEvent = {
    method: 'Network.loadingFinished',
    tabId: TAB,
    sessionId: 'session-page',
    requestId: 'r-1',
    timestamp: 2,
    encodedDataLength: 1024,
  };

  function attachedWith(...events: CdpNetworkEvent[]) {
    const source = new InMemoryCdpSource();
    const correlator = new CdpCorrelator(source);
    const collected: RequestLifecycleUpdate[] = [];
    correlator.subscribe((u) => collected.push(u));
    correlator.attachTab(TAB);
    // requestWillBeSent records the body ref the fetch resolves against.
    source.emit(startEvent);
    for (const event of events) source.emit(event);
    return { source, correlator, collected };
  }

  function attachedFinished() {
    return attachedWith(responseEvent, finishedEvent);
  }

  function bodyAttached(updates: RequestLifecycleUpdate[]) {
    return updates.find((u) => u.kind === 'body-attached');
  }

  it('resolves the raw (sessionId, rawRequestId) and emits body-attached at the hop', async () => {
    const { source, correlator, collected } = attachedFinished();
    source.bodyResponder = () => Promise.resolve({ body: '{"ok":true}', base64Encoded: false });
    await correlator.requestBody(TAB, STORE_ID, 0);
    expect(source.bodyCalls).toEqual([{ tabId: TAB, sessionId: 'session-page', rawRequestId: 'r-1' }]);
    expect(source.streamCalls).toHaveLength(0);
    const body = bodyAttached(collected);
    expect(body).toMatchObject({ kind: 'body-attached', tabId: TAB, requestId: STORE_ID, hopIndex: 0 });
    if (body?.kind === 'body-attached') {
      expect(body.body.content).toBe('{"ok":true}');
      expect(body.body.encoding).toBe('');
    }
    correlator.dispose();
  });

  it('maps a base64 body through to encoding base64', async () => {
    const { source, correlator, collected } = attachedFinished();
    source.bodyResponder = () => Promise.resolve({ body: 'AQID', base64Encoded: true });
    await correlator.requestBody(TAB, STORE_ID, 0);
    const body = bodyAttached(collected);
    if (body?.kind === 'body-attached') expect(body.body.encoding).toBe('base64');
    correlator.dispose();
  });

  it('answers a body the browser refuses as unwatched — it let go of it, nothing failed', async () => {
    const { source, correlator, collected } = attachedFinished();
    source.bodyResponder = () => Promise.resolve(null);
    await correlator.requestBody(TAB, STORE_ID, 0);
    expect(source.bodyCalls).toHaveLength(1);
    const body = bodyAttached(collected);
    expect(body?.kind).toBe('body-attached');
    if (body?.kind === 'body-attached') {
      expect(body.body.content).toBe('');
      expect(body.body.omitted).toBe('unwatched');
      expect(body.body.url).toBe('https://api.openheaders.io/x');
    }
    correlator.dispose();
  });

  it('emits an empty body, with no reason, when the ask itself fails', async () => {
    const { source, correlator, collected } = attachedFinished();
    source.bodyResponder = () => Promise.reject(new Error('Network.getResponseBody returned an unexpected shape'));
    await correlator.requestBody(TAB, STORE_ID, 0);
    const body = bodyAttached(collected);
    expect(body?.kind).toBe('body-attached');
    if (body?.kind === 'body-attached') {
      expect(body.body.content).toBe('');
      expect(body.body.omitted).toBeUndefined();
    }
    correlator.dispose();
  });

  it('answers a request it is not watching as unwatched, without hitting the seam', async () => {
    const { source, correlator, collected } = attachedFinished();
    await correlator.requestBody(TAB, 'session-page::missing', 0);
    expect(source.bodyCalls).toHaveLength(0);
    expect(source.streamCalls).toHaveLength(0);
    const body = bodyAttached(collected);
    expect(body?.kind).toBe('body-attached');
    if (body?.kind === 'body-attached') {
      expect(body.body.content).toBe('');
      expect(body.body.omitted).toBe('unwatched');
    }
    correlator.dispose();
  });

  it('is a no-op for a tab not attached to this correlator', async () => {
    const { source, correlator, collected } = attachedFinished();
    correlator.detachTab(TAB);
    await correlator.requestBody(TAB, STORE_ID, 0);
    expect(source.bodyCalls).toHaveLength(0);
    expect(bodyAttached(collected)).toBeUndefined();
    correlator.dispose();
  });

  it('routes an in-flight request (no terminal event) to the streamed-body seam', async () => {
    const { source, correlator, collected } = attachedWith();
    source.streamResponder = () => Promise.resolve({ bufferedData: 'AQID' });
    await correlator.requestBody(TAB, STORE_ID, 0);
    expect(source.streamCalls).toEqual([{ tabId: TAB, sessionId: 'session-page', rawRequestId: 'r-1' }]);
    expect(source.bodyCalls).toHaveLength(0);
    const body = bodyAttached(collected);
    // No response yet → no MIME type → the raw bytes stay base64.
    if (body?.kind === 'body-attached') {
      expect(body.body.content).toBe('AQID');
      expect(body.body.encoding).toBe('base64');
    }
    correlator.dispose();
  });

  it('decodes a streamed text-MIME body with its charset (a doc canceled mid-stream)', async () => {
    // The canceled-mid-stream document shape: headers + body chunks arrived,
    // then the load was stopped — no terminal event ever fires, so only the
    // streamed buffer can serve the bytes received so far.
    const htmlResponse: CdpNetworkEvent = {
      ...responseEvent,
      response: {
        url: 'https://api.openheaders.io/x',
        status: 200,
        statusText: 'OK',
        mimeType: 'text/html',
        charset: 'utf-8',
      },
    };
    const { source, correlator, collected } = attachedWith(htmlResponse);
    // 'PCFkb2N0eXBlIGh0bWw+' === base64('<!doctype html>')
    source.streamResponder = () => Promise.resolve({ bufferedData: 'PCFkb2N0eXBlIGh0bWw+' });
    await correlator.requestBody(TAB, STORE_ID, 0);
    expect(source.streamCalls).toHaveLength(1);
    expect(source.bodyCalls).toHaveLength(0);
    const body = bodyAttached(collected);
    if (body?.kind === 'body-attached') {
      expect(body.body.content).toBe('<!doctype html>');
      expect(body.body.encoding).toBe('');
    }
    correlator.dispose();
  });

  it('routes a failed request (terminal loadingFailed) to getResponseBody, not streaming', async () => {
    const failedEvent: CdpNetworkEvent = {
      method: 'Network.loadingFailed',
      tabId: TAB,
      sessionId: 'session-page',
      requestId: 'r-1',
      timestamp: 2,
      type: 'XHR',
      errorText: 'net::ERR_ABORTED',
      canceled: true,
    };
    const { source, correlator } = attachedWith(responseEvent, failedEvent);
    source.bodyResponder = () => Promise.resolve({ body: '', base64Encoded: false });
    await correlator.requestBody(TAB, STORE_ID, 0);
    expect(source.bodyCalls).toHaveLength(1);
    expect(source.streamCalls).toHaveLength(0);
    correlator.dispose();
  });

  it('emits an empty body, with no reason, when the streamed ask itself fails', async () => {
    const { source, correlator, collected } = attachedWith();
    source.streamResponder = () =>
      Promise.reject(new Error('Network.streamResourceContent returned an unexpected shape'));
    await correlator.requestBody(TAB, STORE_ID, 0);
    const body = bodyAttached(collected);
    expect(body?.kind).toBe('body-attached');
    if (body?.kind === 'body-attached') {
      expect(body.body.content).toBe('');
      expect(body.body.omitted).toBeUndefined();
    }
    correlator.dispose();
  });

  it('answers a stream the browser refuses, the request still in flight, as unwatched', async () => {
    const { source, correlator, collected } = attachedWith(responseEvent);
    source.streamResponder = () => Promise.resolve(null);
    await correlator.requestBody(TAB, STORE_ID, 0);
    expect(source.streamCalls).toHaveLength(1);
    expect(source.bodyCalls).toHaveLength(0);
    const body = bodyAttached(collected);
    expect(body?.kind).toBe('body-attached');
    if (body?.kind === 'body-attached') expect(body.body.omitted).toBe('unwatched');
    correlator.dispose();
  });

  it('reads a request that finished while its stream was asked for as the finished request it now is', async () => {
    const { source, correlator, collected } = attachedWith(responseEvent);
    source.streamResponder = () => {
      source.emit(finishedEvent);
      return Promise.resolve(null);
    };
    source.bodyResponder = () => Promise.resolve({ body: '{"name":"John Doe"}', base64Encoded: false });
    await correlator.requestBody(TAB, STORE_ID, 0);
    expect(source.streamCalls).toHaveLength(1);
    expect(source.bodyCalls).toEqual([{ tabId: TAB, sessionId: 'session-page', rawRequestId: 'r-1' }]);
    const body = bodyAttached(collected);
    expect(body?.kind).toBe('body-attached');
    if (body?.kind === 'body-attached') {
      expect(body.body.content).toBe('{"name":"John Doe"}');
      expect(body.body.omitted).toBeUndefined();
    }
    correlator.dispose();
  });

  const bodies = (updates: RequestLifecycleUpdate[]) =>
    updates.flatMap((u) => (u.kind === 'body-attached' ? [u.body] : []));

  it('marks a body read in flight as the bytes so far, and the body read after the end as whole', async () => {
    const { source, correlator, collected } = attachedWith(responseEvent);
    source.streamResponder = () => Promise.resolve({ bufferedData: 'AQID' });
    await correlator.requestBody(TAB, STORE_ID, 0);
    expect(bodies(collected)).toMatchObject([{ content: 'AQID', soFar: true }]);

    source.emit(finishedEvent);
    source.bodyResponder = () => Promise.resolve({ body: '{"name":"John Doe"}', base64Encoded: false });
    await correlator.requestBody(TAB, STORE_ID, 0);
    const [, whole] = bodies(collected);
    expect(whole?.content).toBe('{"name":"John Doe"}');
    expect(whole?.soFar).toBeUndefined();
    correlator.dispose();
  });

  it('a body read after the end is never marked as the bytes so far', async () => {
    const { source, correlator, collected } = attachedFinished();
    source.bodyResponder = () => Promise.resolve({ body: '{"ok":true}', base64Encoded: false });
    await correlator.requestBody(TAB, STORE_ID, 0);
    expect(bodies(collected)[0]?.soFar).toBeUndefined();
    correlator.dispose();
  });

  it('keeps the bytes so far where the later ask for the whole finds nothing', async () => {
    const { source, correlator, collected } = attachedWith(responseEvent);
    source.streamResponder = () => Promise.resolve({ bufferedData: 'AQID' });
    await correlator.requestBody(TAB, STORE_ID, 0);
    source.emit(finishedEvent);

    // The browser refuses the whole, then the ask itself fails: neither takes the shown bytes away.
    source.bodyResponder = () => Promise.resolve(null);
    await correlator.requestBody(TAB, STORE_ID, 0);
    source.bodyResponder = () => Promise.reject(new Error('no body'));
    await correlator.requestBody(TAB, STORE_ID, 0);
    expect(source.bodyCalls).toHaveLength(2);
    expect(bodies(collected)).toMatchObject([{ content: 'AQID', soFar: true }]);
    correlator.dispose();
  });

  it('forgets which bytes it handed over with the tab', async () => {
    const { source, correlator, collected } = attachedWith(responseEvent);
    source.streamResponder = () => Promise.resolve({ bufferedData: 'AQID' });
    await correlator.requestBody(TAB, STORE_ID, 0);
    correlator.detachTab(TAB);
    correlator.attachTab(TAB);
    // Attached anew it watches nothing of the request: the answer says so, as for any other.
    await correlator.requestBody(TAB, STORE_ID, 0);
    expect(bodies(collected)).toMatchObject([{ soFar: true }, { content: '', omitted: 'unwatched' }]);
    correlator.dispose();
  });
});

describe('CdpCorrelator — requestSentBody (the body a request was sent with, on demand)', () => {
  const STORE_ID = 'session-page::r-1';

  const uploadEvent: CdpNetworkEvent = {
    method: 'Network.requestWillBeSent',
    tabId: TAB,
    sessionId: 'session-page',
    requestId: 'r-1',
    loaderId: 'L1',
    documentURL: 'https://app.openheaders.io/',
    request: { url: 'https://api.openheaders.io/x', method: 'POST', hasPostData: true },
    timestamp: 1,
    wallTime: 1_700_000_000,
    type: 'XHR',
  };

  function watching() {
    const source = new InMemoryCdpSource();
    const correlator = new CdpCorrelator(source);
    correlator.attachTab(TAB);
    source.emit(uploadEvent);
    return { source, correlator };
  }

  it('asks on the request’s own session and hands the answer over as it came', async () => {
    const { source, correlator } = watching();
    source.sentBodyResponder = () => Promise.resolve({ postData: 'AP8QgEpvaG4gRG9l', base64Encoded: true });
    await expect(correlator.requestSentBody(TAB, STORE_ID)).resolves.toEqual({
      postData: 'AP8QgEpvaG4gRG9l',
      base64Encoded: true,
    });
    expect(source.sentBodyCalls).toEqual([{ tabId: TAB, sessionId: 'session-page', rawRequestId: 'r-1' }]);
    correlator.dispose();
  });

  it('hands over nothing where the browser refuses, or the ask itself fails', async () => {
    const { source, correlator } = watching();
    source.sentBodyResponder = () => Promise.resolve(null);
    await expect(correlator.requestSentBody(TAB, STORE_ID)).resolves.toBeNull();
    source.sentBodyResponder = () => Promise.reject(new Error('CDP transport unavailable'));
    await expect(correlator.requestSentBody(TAB, STORE_ID)).resolves.toBeNull();
    correlator.dispose();
  });

  it('never asks for a request it did not watch', async () => {
    const { source, correlator } = watching();
    await expect(correlator.requestSentBody(TAB, 'session-page::missing')).resolves.toBeNull();
    expect(source.sentBodyCalls).toHaveLength(0);
    correlator.dispose();
  });

  it('never asks for a request an earlier attachment watched: the browser let go of its body with it', async () => {
    const { source, correlator } = watching();
    source.sentBodyResponder = () => Promise.resolve({ postData: '{"name":"John Doe"}', base64Encoded: false });
    correlator.detachTab(TAB);
    await expect(correlator.requestSentBody(TAB, STORE_ID)).resolves.toBeNull();
    correlator.attachTab(TAB);
    await expect(correlator.requestSentBody(TAB, STORE_ID)).resolves.toBeNull();
    expect(source.sentBodyCalls).toHaveLength(0);
    correlator.dispose();
  });
});
