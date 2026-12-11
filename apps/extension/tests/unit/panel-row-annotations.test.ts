import type { RequestLifecycle } from '@openheaders/core/request-lifecycle';
import { MATERIAL_DEBUG_PAUSE_MS } from '@openheaders/core/request-lifecycle';
import type { InspectorHarEntry } from '@openheaders/core/types';
import { getTranslator } from '@openheaders/i18n';
import type { SupersessionAnchor } from '@openheaders/ui/panel/data/request-state';
import {
  buildRowAnnotationMessages,
  classifyRowAnnotations,
  type RowAnnotationContext,
} from '@openheaders/ui/panel/data/row-annotations';
import { describe, expect, it } from 'vitest';

const messages = buildRowAnnotationMessages(getTranslator('en'));

function makeLifecycle(
  opts: Omit<Partial<RequestLifecycle>, 'har'> & { har?: Partial<InspectorHarEntry> | null } = {},
): RequestLifecycle {
  const url = opts.url ?? 'https://app.openheaders.io/';
  const har: InspectorHarEntry | null =
    opts.har === null
      ? null
      : ({
          startedDateTime: '2026-06-10T00:00:00.000Z',
          request: { method: 'GET', url, headers: [], queryString: [] },
          response: { status: 200, statusText: 'OK', headers: [], content: { size: 0, mimeType: 'text/html' } },
          ...(opts.har ?? {}),
        } as InspectorHarEntry);
  const { har: _ignored, ...rest } = opts;
  return {
    tabId: 1,
    requestId: 'req-1',
    url,
    method: 'GET',
    resourceType: 'main_frame',
    phase: 'completed',
    redirectHopCount: 0,
    redirectHops: [],
    startedAtMs: 1_000,
    hopStartedAtMs: 1_000,
    statusCode: 200,
    statusText: 'OK',
    har: [har],
    harBodyByHop: [],
    ...rest,
  };
}

const NO_NAV: SupersessionAnchor = { latestNavStartedAtMs: -1 };

function ctx(overrides: Partial<RowAnnotationContext> = {}): RowAnnotationContext {
  return { anchor: NO_NAV, source: 'heuristic', ...overrides };
}

function kinds(lc: RequestLifecycle, c: RowAnnotationContext): string[] {
  return classifyRowAnnotations(lc, c).map((a) => a.kind);
}

describe('classifyRowAnnotations — routine rows stay blank', () => {
  it('clean 200', () => {
    expect(kinds(makeLifecycle({ completedAtMs: 2_000 }), ctx())).toEqual([]);
  });

  it('clean 404 (visible in the parity cells)', () => {
    const lc = makeLifecycle({
      statusCode: 404,
      statusText: 'Not Found',
      completedAtMs: 2_000,
      har: { response: { status: 404, statusText: 'Not Found', headers: [], content: { size: 0, mimeType: '' } } },
    });
    expect(kinds(lc, ctx())).toEqual([]);
  });

  it('plain (canceled) with no status (visible in the parity cells)', () => {
    const lc = makeLifecycle({
      phase: 'failed',
      statusCode: undefined,
      statusText: undefined,
      error: { code: 'net::ERR_ABORTED', reason: 'canceled' },
      completedAtMs: 1_500,
      har: null,
    });
    expect(kinds(lc, ctx())).toEqual([]);
  });

  it('in-flight streaming row (no terminal, no frame stop)', () => {
    const lc = makeLifecycle({
      phase: 'headers-received',
      bytesReceivedSoFar: 4_096,
      lastActivityAtMs: 1_400,
      har: null,
    });
    expect(kinds(lc, ctx({ source: 'cdp' }))).toEqual([]);
  });
});

describe('classifyRowAnnotations — transfer interrupted', () => {
  it('heuristic canceled-mid-stream doc (abort terminal + 200, no bytes/body) → interrupted + fidelity gap', () => {
    const lc = makeLifecycle({
      phase: 'failed',
      error: { code: 'net::ERR_ABORTED', reason: 'canceled' },
      completedAtMs: 2_500,
      har: { response: { status: 200, statusText: 'OK', headers: [], content: { size: 0, mimeType: 'text/html' } } },
    });
    const annotations = classifyRowAnnotations(lc, ctx());
    expect(annotations.map((a) => a.kind)).toEqual(['interrupted', 'fidelity-gap']);
    expect(annotations[0].severity).toBe('warn');
  });

  it('document-teardown failure (bare ERR_FAILED on a frame hop with a wire status) → interrupted', () => {
    const lc = makeLifecycle({
      phase: 'failed',
      error: { code: 'net::ERR_FAILED', reason: 'net::ERR_FAILED' },
      completedAtMs: 2_500,
    });
    expect(kinds(lc, ctx())).toContain('interrupted');
  });

  it('CDP canceled-mid-stream doc (no terminal, frame-stop fact) → interrupted only', () => {
    const lc = makeLifecycle({
      phase: 'headers-received',
      loadingStoppedAtMs: 2_500,
      bytesReceivedSoFar: 131_072,
      lastActivityAtMs: 2_400,
      har: null,
    });
    expect(kinds(lc, ctx({ source: 'cdp' }))).toEqual(['interrupted']);
  });

  it('no interrupted annotation without a successful status', () => {
    const lc = makeLifecycle({
      phase: 'headers-received',
      statusCode: undefined,
      statusText: undefined,
      loadingStoppedAtMs: 2_500,
      har: null,
    });
    expect(kinds(lc, ctx({ source: 'cdp' }))).toEqual([]);
  });

  it('CDP path reports no fidelity gap (its bytes/body are recordable)', () => {
    const lc = makeLifecycle({
      phase: 'headers-received',
      loadingStoppedAtMs: 2_500,
      har: null,
    });
    expect(kinds(lc, ctx({ source: 'cdp' }))).toEqual(['interrupted']);
  });
});

describe('classifyRowAnnotations — never finished (preserved unknown)', () => {
  const NAV_ANCHOR: SupersessionAnchor = {
    latestNavStartedAtMs: 5_000,
    latestPageLoaderId: 'L-new',
    navStartsMs: [5_000],
    pageLoaderIds: ['L-old', 'L-new'],
  };

  it('superseded non-terminal row with no data → never-finished (+ fidelity gap on heuristic)', () => {
    const lc = makeLifecycle({ phase: 'headers-received', loaderId: 'L-old', har: null });
    expect(kinds(lc, ctx({ anchor: NAV_ANCHOR }))).toEqual(['never-finished', 'fidelity-gap']);
    expect(kinds(lc, ctx({ anchor: NAV_ANCHOR, source: 'cdp' }))).toEqual(['never-finished']);
  });

  it('navigation-abort with streamed data keeps its status → interrupted, not never-finished', () => {
    const lc = makeLifecycle({
      phase: 'failed',
      error: { code: 'net::ERR_ABORTED', reason: 'canceled' },
      completedAtMs: 6_000,
      lastActivityAtMs: 5_500,
      bytesReceivedSoFar: 2_048,
      har: { response: { status: 200, statusText: 'OK', headers: [], content: { size: 0, mimeType: 'text/html' } } },
    });
    expect(kinds(lc, ctx({ anchor: NAV_ANCHOR }))).toContain('interrupted');
    expect(kinds(lc, ctx({ anchor: NAV_ANCHOR }))).not.toContain('never-finished');
  });
});

describe('classifyRowAnnotations — let go of in flight (the debugger left the tab)', () => {
  it('a row with no answer yet → unwatched (info), with the sentence that says why', () => {
    const lc = makeLifecycle({
      phase: 'pending',
      statusCode: undefined,
      statusText: undefined,
      unwatchedAtMs: 1_500,
      har: null,
    });
    const annotations = classifyRowAnnotations(lc, ctx({ source: 'cdp' }));
    expect(annotations.map((a) => a.kind)).toEqual(['unwatched']);
    expect(annotations[0].severity).toBe('info');
    expect(annotations[0].section).toBe('headers');
    expect(messages.label(annotations[0])).toBe('Not followed to its end');
    expect(messages.detail(annotations[0])).toContain('Debug mode stopped watching this tab');
  });

  it('a row whose answer had begun is marked too: it reads as finished and is not', () => {
    const lc = makeLifecycle({ phase: 'headers-received', lastActivityAtMs: 1_400, unwatchedAtMs: 1_500 });
    expect(kinds(lc, ctx({ source: 'cdp' }))).toEqual(['unwatched']);
  });

  it('a row that ended later after all carries no mark', () => {
    const lc = makeLifecycle({ unwatchedAtMs: 1_500, completedAtMs: 2_000 });
    expect(kinds(lc, ctx({ source: 'cdp' }))).toEqual([]);
  });

  it('a row whose page is gone as well reads as never finished, once', () => {
    const anchor: SupersessionAnchor = {
      latestNavStartedAtMs: 5_000,
      latestPageLoaderId: 'L-new',
      navStartsMs: [5_000],
      pageLoaderIds: ['L-old', 'L-new'],
    };
    const lc = makeLifecycle({ phase: 'headers-received', loaderId: 'L-old', unwatchedAtMs: 5_500, har: null });
    expect(kinds(lc, ctx({ anchor, source: 'cdp' }))).toEqual(['never-finished']);
  });

  it('a document whose frame stopped keeps its interrupted mark alone', () => {
    const lc = makeLifecycle({ phase: 'headers-received', loadingStoppedAtMs: 1_400, unwatchedAtMs: 1_500 });
    expect(kinds(lc, ctx({ source: 'cdp' }))).toEqual(['interrupted']);
  });
});

describe('classifyRowAnnotations — debug-mode interception hold', () => {
  it('material hold on a clean 200 → debug-paused (info); detail names the ms, click lands on timing', () => {
    const lc = makeLifecycle({ completedAtMs: 2_000, pausedByDebugMs: 42 });
    const annotations = classifyRowAnnotations(lc, ctx({ source: 'cdp' }));
    expect(annotations.map((a) => a.kind)).toEqual(['debug-paused']);
    expect(annotations[0].severity).toBe('info');
    expect(annotations[0].message).toBe('debug-paused');
    expect(annotations[0].pausedMs).toBe(42);
    expect(messages.detail(annotations[0])).toContain('42 ms');
    expect(annotations[0].section).toBe('timing');
  });

  it('immaterial sub-threshold hold → no annotation', () => {
    const lc = makeLifecycle({ completedAtMs: 2_000, pausedByDebugMs: MATERIAL_DEBUG_PAUSE_MS - 1 });
    expect(kinds(lc, ctx({ source: 'cdp' }))).toEqual([]);
  });

  it('no hold recorded → no annotation', () => {
    expect(kinds(makeLifecycle({ completedAtMs: 2_000 }), ctx({ source: 'cdp' }))).toEqual([]);
  });

  it('rides alongside a warn annotation — interrupted keeps the lead glyph', () => {
    const lc = makeLifecycle({
      phase: 'headers-received',
      loadingStoppedAtMs: 2_500,
      pausedByDebugMs: 30,
      har: null,
    });
    expect(kinds(lc, ctx({ source: 'cdp' }))).toEqual(['interrupted', 'debug-paused']);
  });
});

describe('classifyRowAnnotations — synthesized rows', () => {
  it('oh-har: synthesized (canceled) row', () => {
    const lc = makeLifecycle({
      requestId: 'oh-har:3',
      phase: 'failed',
      statusCode: undefined,
      statusText: undefined,
      error: { code: 'net::ERR_ABORTED', reason: 'canceled' },
      completedAtMs: 2_000,
      har: null,
    });
    const annotations = classifyRowAnnotations(lc, ctx());
    expect(annotations.map((a) => a.kind)).toEqual(['synthetic']);
    expect(annotations[0].message).toBe('synthetic-har');
    expect(messages.detail(annotations[0])).toContain('never joined');
  });

  it('oh-mem: memory-cache row', () => {
    const lc = makeLifecycle({ requestId: 'oh-mem:1', completedAtMs: 1_200 });
    const annotations = classifyRowAnnotations(lc, ctx());
    expect(annotations.map((a) => a.kind)).toEqual(['synthetic']);
    expect(annotations[0].message).toBe('synthetic-memory');
    expect(messages.detail(annotations[0])).toContain('Resource Timing');
  });
});

describe('classifyRowAnnotations — rule-induced redirect hops', () => {
  // The synthetic 307 hop a query-param/redirect rule produces — completed, with
  // its status and no body — would otherwise stay blank in the parity cells.
  const hop = makeLifecycle({ requestId: 'oh-redir:42#0', statusCode: 307, statusText: '', completedAtMs: 1_050 });

  it('query-param rewrite → rule-rewrite (info), click lands on headers', () => {
    const annotations = classifyRowAnnotations(hop, ctx(), 'query-param');
    expect(annotations.map((a) => a.kind)).toEqual(['rule-rewrite']);
    expect(annotations[0].severity).toBe('info');
    expect(annotations[0].message).toBe('query-param-rewrite');
    expect(messages.label(annotations[0])).toBe('Query-param rewrite');
    expect(messages.detail(annotations[0])).toContain('query-param rule, not the server');
    expect(annotations[0].section).toBe('headers');
  });

  it('redirect rule → rule-rewrite with the redirect-rule copy', () => {
    const annotations = classifyRowAnnotations(hop, ctx(), 'redirect');
    expect(annotations.map((a) => a.kind)).toEqual(['rule-rewrite']);
    expect(annotations[0].message).toBe('redirect-rule');
    expect(messages.label(annotations[0])).toBe('Redirect rule');
  });

  it('no rewrite kind → no annotation (a server redirect hop stays blank)', () => {
    expect(kinds(hop, ctx())).toEqual([]);
  });
});
