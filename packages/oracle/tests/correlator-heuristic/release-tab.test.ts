/**
 * `HeuristicCorrelator.releaseTab` — the tab passes to another correlator.
 *
 * webRequest goes on reporting a request whoever feeds the tab, so what this
 * correlator had begun it follows to its end; from the release on it begins
 * nothing for the tab, and of a finished-request feed it takes only the
 * entries of the requests it began.
 */

import type { RequestLifecycleUpdate } from '@openheaders/core/request-lifecycle';
import type { InspectorHarEntry } from '@openheaders/core/types';
import { describe, expect, it } from 'vitest';

import { HeuristicCorrelator } from '../../src/correlator-heuristic/correlator';
import type { WebRequestEvent, WebRequestEventSource } from '../../src/correlator-heuristic/events';
import type { HarEvent, HarEventSource } from '../../src/correlator-heuristic/har-events';

class TestSource<E> {
  private readonly listeners = new Set<(event: E) => void>();

  subscribe(listener: (event: E) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  emit(event: E): void {
    for (const fn of this.listeners) fn(event);
  }
}

const TAB = 11;
const URL_A = 'https://api.openheaders.io/orders';
const URL_B = 'https://api.openheaders.io/landed';
const T0 = 1_797_000_000_000;
const RELEASED_AT = T0 + 1_000;

const base = { tabId: TAB, method: 'GET', type: 'xmlhttprequest' } as const;

function start(requestId: string, url: string, atMs: number): WebRequestEvent {
  return { ...base, method_kind: 'onBeforeRequest', requestId, url, timeStamp: atMs };
}

function complete(requestId: string, url: string, atMs: number): WebRequestEvent {
  return { ...base, method_kind: 'onCompleted', requestId, url, timeStamp: atMs, statusCode: 200 };
}

function entry(url: string, startedAtMs: number, overrides?: Partial<InspectorHarEntry>): InspectorHarEntry {
  return {
    startedDateTime: new Date(startedAtMs).toISOString(),
    request: { method: 'GET', url, headers: [], queryString: [] },
    response: { status: 200, statusText: 'OK', headers: [], content: { size: 0, mimeType: 'text/plain' } },
    ...overrides,
  };
}

function rig() {
  const webRequest = new TestSource<WebRequestEvent>();
  const har = new TestSource<HarEvent>();
  const correlator = new HeuristicCorrelator({
    webRequest: webRequest satisfies WebRequestEventSource,
    har: har satisfies HarEventSource,
  });
  const seen: RequestLifecycleUpdate[] = [];
  correlator.subscribe((update) => seen.push(update));
  correlator.attachTab(TAB);
  const terminals = () =>
    seen.flatMap((update) => (update.kind === 'phase' && update.patch.phase === 'completed' ? [update.requestId] : []));
  const started = () => seen.flatMap((update) => (update.kind === 'started' ? [update.lifecycle.requestId] : []));
  const attached = () => seen.flatMap((update) => (update.kind === 'har-attached' ? [update.requestId] : []));
  return { webRequest, har, correlator, seen, terminals, started, attached };
}

describe('HeuristicCorrelator — a released tab', () => {
  it('a request begun before the release is followed to its end', () => {
    const { webRequest, correlator, terminals } = rig();
    webRequest.emit(start('wr-1', URL_A, T0));
    correlator.releaseTab(TAB, RELEASED_AT);
    webRequest.emit({
      ...base,
      method_kind: 'onHeadersReceived',
      requestId: 'wr-1',
      url: URL_A,
      timeStamp: RELEASED_AT + 500,
      statusCode: 200,
    });
    webRequest.emit(complete('wr-1', URL_A, RELEASED_AT + 900));
    expect(terminals()).toEqual(['wr-1']);
    correlator.dispose();
  });

  it('a request that fails after the release ends as failed', () => {
    const { webRequest, correlator, seen } = rig();
    webRequest.emit(start('wr-1', URL_A, T0));
    correlator.releaseTab(TAB, RELEASED_AT);
    webRequest.emit({
      ...base,
      method_kind: 'onErrorOccurred',
      requestId: 'wr-1',
      url: URL_A,
      timeStamp: RELEASED_AT + 900,
      error: 'net::ERR_ABORTED',
    });
    const failed = seen.filter((update) => update.kind === 'phase' && update.patch.phase === 'failed');
    expect(failed).toHaveLength(1);
    correlator.dispose();
  });

  it('a request that begins after the release is not taken', () => {
    const { webRequest, correlator, started } = rig();
    webRequest.emit(start('wr-1', URL_A, T0));
    correlator.releaseTab(TAB, RELEASED_AT);
    webRequest.emit(start('wr-2', URL_A, RELEASED_AT + 10));
    webRequest.emit(complete('wr-2', URL_A, RELEASED_AT + 20));
    expect(started()).toEqual(['wr-1']);
    correlator.dispose();
  });

  it('a redirect in flight at the release is followed through its next leg', () => {
    const { webRequest, correlator, seen, terminals } = rig();
    webRequest.emit(start('wr-1', URL_A, T0));
    correlator.releaseTab(TAB, RELEASED_AT);
    webRequest.emit({
      ...base,
      method_kind: 'onBeforeRedirect',
      requestId: 'wr-1',
      url: URL_A,
      timeStamp: RELEASED_AT + 100,
      statusCode: 302,
      redirectUrl: URL_B,
    });
    webRequest.emit(start('wr-1', URL_B, RELEASED_AT + 110));
    webRequest.emit(complete('wr-1', URL_B, RELEASED_AT + 200));
    expect(seen.filter((update) => update.kind === 'redirect')).toHaveLength(1);
    expect(terminals()).toEqual(['wr-1']);
    correlator.dispose();
  });

  it('nothing more is heard of a request once it has ended', () => {
    const { webRequest, correlator, seen } = rig();
    webRequest.emit(start('wr-1', URL_A, T0));
    correlator.releaseTab(TAB, RELEASED_AT);
    webRequest.emit(complete('wr-1', URL_A, RELEASED_AT + 900));
    const count = seen.length;
    // The browser reuses nothing here; a stray event under the ended id is not taken.
    webRequest.emit(start('wr-1', URL_A, RELEASED_AT + 2_000));
    expect(seen).toHaveLength(count);
    correlator.dispose();
  });

  it('a request ended before the release is not followed: the tab is forgotten', () => {
    const { webRequest, har, correlator, seen } = rig();
    webRequest.emit(start('wr-1', URL_A, T0));
    webRequest.emit(complete('wr-1', URL_A, T0 + 50));
    correlator.releaseTab(TAB, RELEASED_AT);
    const count = seen.length;
    har.emit({ kind: 'har-entry', tabId: TAB, entry: entry(URL_A, T0) });
    expect(seen).toHaveLength(count);
    correlator.dispose();
  });

  it('releasing a tab it is not attached to does nothing', () => {
    const { webRequest, correlator, seen } = rig();
    correlator.releaseTab(TAB + 1, RELEASED_AT);
    webRequest.emit(start('wr-9', URL_A, RELEASED_AT + 10));
    expect(seen.map((update) => update.kind)).toEqual(['started']);
    correlator.dispose();
  });

  it('attached again, the tab takes new requests and still ends the old one', () => {
    const { webRequest, correlator, started, terminals } = rig();
    webRequest.emit(start('wr-1', URL_A, T0));
    correlator.releaseTab(TAB, RELEASED_AT);
    correlator.attachTab(TAB);
    webRequest.emit(start('wr-2', URL_B, RELEASED_AT + 2_000));
    webRequest.emit(complete('wr-1', URL_A, RELEASED_AT + 2_100));
    webRequest.emit(complete('wr-2', URL_B, RELEASED_AT + 2_200));
    expect(started()).toEqual(['wr-1', 'wr-2']);
    expect(terminals()).toEqual(['wr-1', 'wr-2']);
    correlator.dispose();
  });

  it('a detach after the release stops the following', () => {
    const { webRequest, correlator, terminals } = rig();
    webRequest.emit(start('wr-1', URL_A, T0));
    correlator.releaseTab(TAB, RELEASED_AT);
    correlator.detachTab(TAB);
    webRequest.emit(complete('wr-1', URL_A, RELEASED_AT + 900));
    expect(terminals()).toEqual([]);
    correlator.dispose();
  });
});

describe('HeuristicCorrelator — a released tab and its finished-request feed', () => {
  it('the entry of a request begun before the release joins it', () => {
    const { webRequest, har, correlator, attached } = rig();
    webRequest.emit(start('wr-1', URL_A, T0));
    correlator.releaseTab(TAB, RELEASED_AT);
    webRequest.emit(complete('wr-1', URL_A, RELEASED_AT + 900));
    har.emit({ kind: 'har-entry', tabId: TAB, entry: entry(URL_A, T0) });
    expect(attached()).toEqual(['wr-1']);
    correlator.dispose();
  });

  it('an entry that began after the release is the next correlator’s, even to the same address', () => {
    const { webRequest, har, correlator, attached } = rig();
    webRequest.emit(start('wr-1', URL_A, T0));
    correlator.releaseTab(TAB, RELEASED_AT);
    har.emit({ kind: 'har-entry', tabId: TAB, entry: entry(URL_A, RELEASED_AT + 300) });
    expect(attached()).toEqual([]);
    // The request's own entry still finds its slot.
    webRequest.emit(complete('wr-1', URL_A, RELEASED_AT + 900));
    har.emit({ kind: 'har-entry', tabId: TAB, entry: entry(URL_A, T0) });
    expect(attached()).toEqual(['wr-1']);
    correlator.dispose();
  });

  it('an entry with no request begun here is neither held nor minted', () => {
    const { webRequest, har, correlator, seen, started } = rig();
    webRequest.emit(start('wr-1', URL_A, T0));
    correlator.releaseTab(TAB, RELEASED_AT);
    const count = seen.length;
    har.emit({ kind: 'har-entry', tabId: TAB, entry: entry(URL_B, T0 + 10) });
    har.emit({ kind: 'har-entry', tabId: TAB, entry: entry(URL_B, T0 + 20, { _fromCache: 'memory' }) });
    har.emit({
      kind: 'har-entry',
      tabId: TAB,
      entry: entry(URL_B, T0 + 30, {
        response: {
          status: 0,
          statusText: '',
          headers: [],
          content: { size: 0, mimeType: '' },
          _error: 'net::ERR_ABORTED',
        },
      }),
    });
    // Past every hold window: nothing was kept to mint a row from.
    correlator.gcTick(RELEASED_AT + 120_000);
    expect(seen).toHaveLength(count);
    expect(started()).toEqual(['wr-1']);
    correlator.dispose();
  });
});
