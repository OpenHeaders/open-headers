import type { RequestLifecycle } from '@openheaders/core/request-lifecycle';
import type { InspectorHarBody, InspectorHarEntry } from '@openheaders/core/types';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import {
  classifyBodyState,
  responseReadingMime,
  unavailableTitle,
} from '@openheaders/ui/panel/data/response-body-state';
import { describe, expect, it } from 'vitest';

function makeHar(overrides: Partial<InspectorHarEntry> = {}): InspectorHarEntry {
  return {
    startedDateTime: '2026-04-16T00:00:00.000Z',
    request: {
      method: 'GET',
      url: 'https://api.openheaders.io/v2/config',
      headers: [],
      queryString: [],
    },
    response: {
      status: 200,
      statusText: 'OK',
      headers: [],
      content: { size: 12, mimeType: 'application/json' },
    },
    ...overrides,
  } as InspectorHarEntry;
}

function makeBody(content: string, encoding = ''): InspectorHarBody {
  return {
    method: 'GET',
    url: 'https://api.openheaders.io/v2/config',
    startedDateTime: '2026-04-16T00:00:00.000Z',
    content,
    encoding,
  };
}

interface LifecycleOpts {
  method?: string;
  resourceType?: string;
  statusCode?: number | undefined;
  statusText?: string | undefined;
  body?: InspectorHarBody | null;
  har?: InspectorHarEntry;
  fromCache?: boolean;
  phase?: RequestLifecycle['phase'];
  error?: RequestLifecycle['error'];
}

function makeLifecycle(opts: LifecycleOpts = {}): RequestLifecycle {
  const har = opts.har ?? makeHar();
  const harBody = opts.body === undefined ? null : opts.body;
  return {
    tabId: 1,
    requestId: 'req-1',
    url: har.request?.url ?? 'https://api.openheaders.io/v2/config',
    method: opts.method ?? har.request?.method ?? 'GET',
    resourceType: opts.resourceType ?? 'xmlhttprequest',
    phase: opts.phase ?? 'completed',
    redirectHopCount: 0,
    redirectHops: [],
    startedAtMs: 0,
    hopStartedAtMs: 0,
    statusCode: 'statusCode' in opts ? opts.statusCode : (har.response?.status ?? 200),
    statusText: 'statusText' in opts ? opts.statusText : har.response?.statusText,
    fromCache: opts.fromCache,
    error: opts.error,
    har: [har],
    harBodyByHop: harBody ? [harBody] : [],
  };
}

describe('classifyBodyState — per-protocol no-body cases', () => {
  it('preflight OPTIONS returns not-applicable:preflight', () => {
    const lc = makeLifecycle({ method: 'OPTIONS', resourceType: 'preflight', body: makeBody('') });
    expect(classifyBodyState(lc)).toEqual({ kind: 'not-applicable', reason: 'preflight' });
  });

  it('HEAD request returns not-applicable:head', () => {
    const lc = makeLifecycle({ method: 'HEAD', body: makeBody('') });
    expect(classifyBodyState(lc)).toMatchObject({ kind: 'not-applicable', reason: 'head' });
  });

  it('CONNECT request returns not-applicable:connect', () => {
    const lc = makeLifecycle({ method: 'CONNECT', body: makeBody('') });
    expect(classifyBodyState(lc)).toMatchObject({ kind: 'not-applicable', reason: 'connect' });
  });

  it('status 204 returns not-applicable:status-204', () => {
    const lc = makeLifecycle({ statusCode: 204, body: makeBody('') });
    expect(classifyBodyState(lc)).toMatchObject({ kind: 'not-applicable', reason: 'status-204' });
  });

  it('status 205 returns not-applicable:status-205', () => {
    const lc = makeLifecycle({ statusCode: 205, body: makeBody('') });
    expect(classifyBodyState(lc)).toMatchObject({ kind: 'not-applicable', reason: 'status-205' });
  });

  it('status 304 returns not-applicable:status-304', () => {
    const lc = makeLifecycle({ statusCode: 304, body: makeBody('') });
    expect(classifyBodyState(lc)).toMatchObject({ kind: 'not-applicable', reason: 'status-304' });
  });

  it('1xx informational returns not-applicable:informational', () => {
    const lc = makeLifecycle({ statusCode: 103, body: makeBody('') });
    expect(classifyBodyState(lc)).toMatchObject({ kind: 'not-applicable', reason: 'informational' });
  });

  it('101 Switching Protocols routes to websocket', () => {
    const lc = makeLifecycle({ statusCode: 101, body: makeBody('') });
    expect(classifyBodyState(lc)).toMatchObject({ kind: 'not-applicable', reason: 'websocket' });
  });

  it('websocket resourceType routes to websocket', () => {
    const lc = makeLifecycle({ statusCode: 200, resourceType: 'websocket', body: makeBody('') });
    expect(classifyBodyState(lc)).toMatchObject({ kind: 'not-applicable', reason: 'websocket' });
  });
});

describe('classifyBodyState — request-level failure', () => {
  it('blocked request returns no-response', () => {
    const lc = makeLifecycle({ statusCode: 0, statusText: 'blocked', body: makeBody('') });
    expect(classifyBodyState(lc)).toEqual({ kind: 'no-response' });
  });

  it('negative status code returns no-response', () => {
    const lc = makeLifecycle({ statusCode: -1, statusText: '', body: makeBody('') });
    expect(classifyBodyState(lc)).toEqual({ kind: 'no-response' });
  });

  it('canceled before headers (no status) returns no-response', () => {
    const lc = makeLifecycle({
      statusCode: undefined,
      statusText: undefined,
      body: null,
      phase: 'failed',
      error: { code: 'net::ERR_ABORTED', reason: 'aborted' },
    });
    expect(classifyBodyState(lc)).toEqual({ kind: 'no-response' });
  });

  it('200 then aborted mid-body returns no-response, not loading (no infinite skeleton)', () => {
    const lc = makeLifecycle({
      statusCode: 200,
      statusText: 'OK',
      body: null,
      phase: 'failed',
      error: { code: 'net::ERR_ABORTED', reason: 'aborted' },
    });
    expect(classifyBodyState(lc)).toEqual({ kind: 'no-response' });
  });
});

describe('classifyBodyState — followed redirects (no readable body)', () => {
  const redirectHar = makeHar({
    response: {
      status: 301,
      statusText: 'Moved Permanently',
      headers: [{ name: 'Location', value: '/echo/redirected' }],
      content: { size: 0, mimeType: 'x-unknown' },
      redirectURL: '/echo/redirected',
    },
  });

  it('301 with no attached body returns unavailable:redirect, not loading (no infinite skeleton)', () => {
    const lc = makeLifecycle({ statusCode: 301, har: redirectHar, body: null });
    expect(classifyBodyState(lc)).toEqual({ kind: 'unavailable', reason: 'redirect' });
  });

  it.each([302, 303, 307, 308])('%d with no body returns unavailable:redirect', (status) => {
    const lc = makeLifecycle({ statusCode: status, body: null });
    expect(classifyBodyState(lc)).toMatchObject({ kind: 'unavailable', reason: 'redirect' });
  });

  it('304 stays not-applicable:status-304 — a cache validator, not a redirect', () => {
    const lc = makeLifecycle({ statusCode: 304, body: null });
    expect(classifyBodyState(lc)).toMatchObject({ kind: 'not-applicable', reason: 'status-304' });
  });

  it('un-followed 3xx that did carry a body still renders the body', () => {
    const lc = makeLifecycle({ statusCode: 302, body: makeBody('<html>Redirecting…</html>') });
    expect(classifyBodyState(lc)).toMatchObject({ kind: 'text', content: '<html>Redirecting…</html>' });
  });
});

describe('classifyBodyState — loading / empty / content', () => {
  it('no attached body returns loading', () => {
    const lc = makeLifecycle({ body: null });
    expect(classifyBodyState(lc).kind).toBe('loading');
  });

  it('legitimate empty body (Content-Length: 0) returns empty', () => {
    const har = makeHar({
      response: {
        status: 200,
        statusText: 'OK',
        headers: [{ name: 'Content-Length', value: '0' }],
        content: { size: 0, mimeType: 'text/plain' },
        bodySize: 0,
      },
    });
    const lc = makeLifecycle({ har, body: makeBody('') });
    expect(classifyBodyState(lc).kind).toBe('empty');
  });

  it('empty body with cache signal returns unavailable:cache', () => {
    const har = makeHar({ _fromCache: 'disk' });
    const lc = makeLifecycle({ har, body: makeBody('') });
    expect(classifyBodyState(lc)).toMatchObject({ kind: 'unavailable', reason: 'cache' });
  });

  it('empty body with no identifiable cause returns unavailable:unknown', () => {
    const lc = makeLifecycle({ body: makeBody('') });
    expect(classifyBodyState(lc)).toMatchObject({ kind: 'unavailable', reason: 'unknown' });
  });

  it('base64 encoded body returns binary', () => {
    const lc = makeLifecycle({ body: makeBody('SGVsbG8=', 'base64') });
    const state = classifyBodyState(lc);
    expect(state.kind).toBe('binary');
    if (state.kind === 'binary') expect(state.base64).toBe('SGVsbG8=');
  });

  it('plain text body returns text', () => {
    const lc = makeLifecycle({ body: makeBody('{"ok":true}') });
    const state = classifyBodyState(lc);
    expect(state.kind).toBe('text');
    if (state.kind === 'text') expect(state.content).toBe('{"ok":true}');
  });
});

describe('classifyBodyState — a host that never delivers bodies', () => {
  const marked = makeHar({ _ohBodyUnavailable: true });

  it('a marked entry with no attached body returns unavailable:host, not loading (no infinite skeleton)', () => {
    const lc = makeLifecycle({ har: marked, body: null });
    expect(classifyBodyState(lc)).toEqual({ kind: 'unavailable', reason: 'host' });
  });

  it('a followed redirect keeps its own reason', () => {
    const lc = makeLifecycle({ statusCode: 302, har: marked, body: null });
    expect(classifyBodyState(lc)).toEqual({ kind: 'unavailable', reason: 'redirect' });
  });

  it('a protocol no-body case keeps its own reason', () => {
    const lc = makeLifecycle({ statusCode: 304, har: marked, body: null });
    expect(classifyBodyState(lc)).toEqual({ kind: 'not-applicable', reason: 'status-304' });
  });

  it('a failed request stays no-response', () => {
    const lc = makeLifecycle({
      har: marked,
      body: null,
      phase: 'failed',
      error: { code: 'net::ERR_ABORTED', reason: 'aborted' },
    });
    expect(classifyBodyState(lc)).toEqual({ kind: 'no-response' });
  });

  it('a body that did attach still renders', () => {
    const lc = makeLifecycle({ har: marked, body: makeBody('{"ok":true}') });
    expect(classifyBodyState(lc)).toEqual({ kind: 'text', content: '{"ok":true}' });
  });
});

describe('classifyBodyState — a request that ran with its tab’s DevTools closed', () => {
  const feedClosed = makeHar({ _ohBodyUnavailable: true, _ohFeedClosed: true });

  it('a finished request returns unavailable:feed-closed, not loading (no infinite skeleton)', () => {
    const lc = makeLifecycle({ har: feedClosed, body: null });
    expect(classifyBodyState(lc)).toEqual({ kind: 'unavailable', reason: 'feed-closed' });
  });

  it('a response still arriving carries no mark and keeps loading', () => {
    const lc = makeLifecycle({ har: makeHar(), body: null, phase: 'headers-received' });
    expect(classifyBodyState(lc)).toEqual({ kind: 'loading' });
  });

  it('a request with no response yet keeps loading', () => {
    const lc: RequestLifecycle = { ...makeLifecycle({ body: null, phase: 'pending', statusCode: undefined }), har: [] };
    expect(classifyBodyState(lc)).toEqual({ kind: 'loading' });
  });

  it('a body declared empty reads as empty — it needs no one to read it', () => {
    const empty = makeHar({
      _ohBodyUnavailable: true,
      _ohFeedClosed: true,
      response: {
        status: 200,
        statusText: 'OK',
        headers: [{ name: 'Content-Length', value: '0' }],
        content: { size: 0, mimeType: 'text/plain' },
        bodySize: 0,
      },
    });
    expect(classifyBodyState(makeLifecycle({ har: empty, body: null }))).toEqual({ kind: 'empty' });
  });

  it('a followed redirect keeps its own reason', () => {
    const lc = makeLifecycle({ statusCode: 302, har: feedClosed, body: null });
    expect(classifyBodyState(lc)).toEqual({ kind: 'unavailable', reason: 'redirect' });
  });

  it.each([
    [204, 'status-204'],
    [304, 'status-304'],
  ] as const)('a %d keeps its protocol reason', (statusCode, reason) => {
    const lc = makeLifecycle({ statusCode, har: feedClosed, body: null });
    expect(classifyBodyState(lc)).toEqual({ kind: 'not-applicable', reason });
  });

  it('a HEAD request keeps its protocol reason', () => {
    const lc = makeLifecycle({ method: 'HEAD', har: feedClosed, body: null });
    expect(classifyBodyState(lc)).toEqual({ kind: 'not-applicable', reason: 'head' });
  });

  it('a failed request stays no-response', () => {
    const lc = makeLifecycle({
      har: feedClosed,
      body: null,
      phase: 'failed',
      error: { code: 'net::ERR_ABORTED', reason: 'aborted' },
    });
    expect(classifyBodyState(lc)).toEqual({ kind: 'no-response' });
  });

  it('a body that did attach still renders', () => {
    const lc = makeLifecycle({ har: feedClosed, body: makeBody('{"ok":true}') });
    expect(classifyBodyState(lc)).toEqual({ kind: 'text', content: '{"ok":true}' });
  });
});

describe('classifyBodyState — an event stream', () => {
  const streamOf = (mimeType: string): InspectorHarEntry =>
    makeHar({ response: { status: 200, statusText: 'OK', headers: [], content: { size: 0, mimeType } } });
  const pointsToItsTab = { kind: 'not-applicable', reason: 'event-stream' };

  it('points to its EventStream tab while it runs', () => {
    const lc = makeLifecycle({
      har: streamOf('text/event-stream'),
      body: null,
      phase: 'headers-received',
      resourceType: 'eventsource',
    });
    expect(classifyBodyState(lc, true)).toEqual(pointsToItsTab);
  });

  it('points there too with what had arrived attached as text, and with a charset on its type', () => {
    const lc = makeLifecycle({ har: streamOf('text/event-stream; charset=utf-8'), body: makeBody('data: tick\n\n') });
    expect(classifyBodyState(lc)).toEqual(pointsToItsTab);
  });

  it('does so whoever kept it, or nobody', () => {
    const unwatched: InspectorHarBody = { ...makeBody(''), omitted: 'unwatched' };
    expect(classifyBodyState(makeLifecycle({ har: streamOf('text/event-stream'), body: unwatched }), true)).toEqual(
      pointsToItsTab,
    );
  });

  it('a stream that failed stays no-response', () => {
    const lc = makeLifecycle({
      har: streamOf('text/event-stream'),
      body: null,
      phase: 'failed',
      error: { code: 'net::ERR_ABORTED', reason: 'aborted' },
    });
    expect(classifyBodyState(lc)).toEqual({ kind: 'no-response' });
  });

  it('an EventSource answered with another type shows that body', () => {
    const lc = makeLifecycle({ resourceType: 'eventsource', body: makeBody('{"error":"nope"}') });
    expect(classifyBodyState(lc)).toEqual({ kind: 'text', content: '{"error":"nope"}' });
  });
});

describe('classifyBodyState — a request no debugger holds', () => {
  const unwatched: InspectorHarBody = { ...makeBody(''), omitted: 'unwatched' };
  const plainBuilt = makeHar({ _ohEntrySource: 'webrequest-partial' });
  const debuggerBuilt = makeHar({ _ohEntrySource: 'cdp' });

  it('a request the plain capture built, asked of a debugger attached after it, is unwatched', () => {
    const lc = makeLifecycle({ har: plainBuilt, body: unwatched, phase: 'headers-received' });
    expect(classifyBodyState(lc, true)).toEqual({ kind: 'unavailable', reason: 'unwatched' });
  });

  it('a request with no response yet, asked the same way, is unwatched, not an opaque response', () => {
    const lc: RequestLifecycle = {
      ...makeLifecycle({ body: unwatched, phase: 'pending', statusCode: undefined, statusText: undefined }),
      har: [],
    };
    expect(classifyBodyState(lc, true)).toEqual({ kind: 'unavailable', reason: 'unwatched' });
  });

  it('a request the debugger built and no longer keeps is released', () => {
    const lc = makeLifecycle({ har: debuggerBuilt, body: unwatched });
    expect(classifyBodyState(lc, true)).toEqual({ kind: 'unavailable', reason: 'released' });
  });

  it('a debugger-built request never read is released once its debugger has left the tab, not loading', () => {
    const lc = makeLifecycle({ har: debuggerBuilt, body: null });
    expect(classifyBodyState(lc, false)).toEqual({ kind: 'unavailable', reason: 'released' });
  });

  it('the same request keeps loading while someone can still be asked, and where nobody said', () => {
    const lc = makeLifecycle({ har: debuggerBuilt, body: null });
    expect(classifyBodyState(lc, true)).toEqual({ kind: 'loading' });
    expect(classifyBodyState(lc)).toEqual({ kind: 'loading' });
  });

  it('a plain-built response still arriving keeps loading with nobody to ask', () => {
    const lc = makeLifecycle({ har: plainBuilt, body: null, phase: 'headers-received' });
    expect(classifyBodyState(lc, false)).toEqual({ kind: 'loading' });
  });

  it('a body declared empty stays empty', () => {
    const empty = makeHar({
      _ohEntrySource: 'webrequest-partial',
      response: {
        status: 200,
        statusText: 'OK',
        headers: [{ name: 'Content-Length', value: '0' }],
        content: { size: 0, mimeType: 'application/json' },
      },
    });
    expect(classifyBodyState(makeLifecycle({ har: empty, body: unwatched }), true)).toEqual({ kind: 'empty' });
  });

  it('a body that was read still renders after its debugger has left', () => {
    const lc = makeLifecycle({ har: debuggerBuilt, body: makeBody('{"ok":true}') });
    expect(classifyBodyState(lc, false)).toEqual({ kind: 'text', content: '{"ok":true}' });
  });
});

describe('unavailableTitle', () => {
  const t: Translate = (key) => key;

  it('names the missing body plainly when the host never delivers one', () => {
    expect(unavailableTitle(t, 'host')).toBe('panel.inspector.bodyState.notAvailableTitle');
  });

  it('names it plainly too when nothing was open to read it', () => {
    expect(unavailableTitle(t, 'feed-closed')).toBe('panel.inspector.bodyState.notAvailableTitle');
  });

  it.each(['unwatched', 'released'] as const)('names it plainly when no debugger holds it: %s', (reason) => {
    expect(unavailableTitle(t, reason)).toBe('panel.inspector.bodyState.notAvailableTitle');
  });

  it.each(['opaque', 'cache', 'redirect', 'unknown'] as const)('%s keeps the failed-to-load title', (reason) => {
    expect(unavailableTitle(t, reason)).toBe('panel.inspector.bodyState.failedTitle');
  });
});

describe('classifyBodyState — precedence', () => {
  it('preflight trumps empty-body classification even when body is present', () => {
    const lc = makeLifecycle({ resourceType: 'preflight', body: makeBody('') });
    expect(classifyBodyState(lc).kind).toBe('not-applicable');
  });

  it('blocked request with HEAD method prefers head (spec trumps transport)', () => {
    const lc = makeLifecycle({ method: 'HEAD', statusCode: 0, statusText: 'blocked', body: makeBody('') });
    expect(classifyBodyState(lc)).toMatchObject({ kind: 'not-applicable', reason: 'head' });
  });
});

describe('responseReadingMime — the type a response body is read as', () => {
  const answered = (browsers: string, contentType?: string): RequestLifecycle =>
    makeLifecycle({
      har: makeHar({
        response: {
          status: 200,
          statusText: 'OK',
          headers: contentType === undefined ? [] : [{ name: 'Content-Type', value: contentType }],
          content: { size: 12, mimeType: browsers },
        },
      } as Partial<InspectorHarEntry>),
    });

  it('is the browser’s own where that names a format', () => {
    expect(responseReadingMime(answered('application/json', 'text/html'))).toBe('application/json');
    expect(responseReadingMime(answered('image/png'))).toBe('image/png');
  });

  it('is the response’s own Content-Type where the browser files it under plain text, as it does a feed', () => {
    expect(responseReadingMime(answered('text/plain', 'application/rss+xml; charset=utf-8'))).toBe(
      'application/rss+xml',
    );
    expect(responseReadingMime(answered('', 'application/atom+xml'))).toBe('application/atom+xml');
  });

  it('stays the browser’s where the response says nothing more', () => {
    expect(responseReadingMime(answered('text/plain', 'text/plain; charset=utf-8'))).toBe('text/plain');
    expect(responseReadingMime(answered('text/plain'))).toBe('text/plain');
    expect(responseReadingMime(answered(''))).toBe('');
  });
});
