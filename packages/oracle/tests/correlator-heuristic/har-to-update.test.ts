/**
 * Pure mapper tests for HAR-entry / HAR-body → lifecycle updates.
 *
 * The correlator owns the join itself; these helpers exist to keep
 * update minting host-neutral and inspectable from a single call site.
 */

import type { InspectorHarEntry } from '@openheaders/core/types';
import { describe, expect, it } from 'vitest';

import {
  bodyAttachedUpdate,
  harAttachedUpdate,
  harEntryJoinFields,
  harEntryTimestamp,
  isMemoryCacheHarEntry,
  memoryCacheHarLifecycleUpdates,
} from '../../src/correlator-heuristic/har-to-update';

const STARTED_AT_ISO = '2024-01-01T00:00:00.000Z';

const entry: InspectorHarEntry = {
  startedDateTime: STARTED_AT_ISO,
  request: {
    method: 'POST',
    url: 'https://api.openheaders.io/x',
    headers: [],
    queryString: [],
  },
  response: {
    status: 201,
    statusText: 'Created',
    headers: [],
    content: { size: 0, mimeType: 'text/plain' },
  },
};

describe('harEntryJoinFields', () => {
  it('extracts method + url, defaulting both to empty string when request is absent', () => {
    expect(harEntryJoinFields(entry)).toEqual({
      method: 'POST',
      url: 'https://api.openheaders.io/x',
    });
    expect(harEntryJoinFields({ startedDateTime: STARTED_AT_ISO })).toEqual({
      method: '',
      url: '',
    });
  });
});

describe('harEntryTimestamp', () => {
  it('parses an ISO startedDateTime into wall-clock ms', () => {
    expect(harEntryTimestamp(entry)).toBe(Date.parse(STARTED_AT_ISO));
  });

  it('returns null for a malformed startedDateTime', () => {
    expect(harEntryTimestamp({ ...entry, startedDateTime: 'not-a-date' })).toBeNull();
  });
});

describe('harAttachedUpdate', () => {
  it('stamps a wire-crossing entry effective/raw (wire request is post-rewrite, wire response pre-rewrite)', () => {
    const update = harAttachedUpdate({ tabId: 1, requestId: 'r1', hopIndex: 0, entry });
    expect(update).toEqual({
      kind: 'har-attached',
      tabId: 1,
      requestId: 'r1',
      hopIndex: 0,
      har: { ...entry, _ohHeaderCapture: { request: 'effective', response: 'raw' }, _ohEntrySource: 'devtools' },
    });
  });

  it('declares the devtools producer on every attached entry', () => {
    const update = harAttachedUpdate({ tabId: 1, requestId: 'r1', hopIndex: 0, entry });
    if (update.kind !== 'har-attached') throw new Error('expected har-attached');
    expect(update.har._ohEntrySource).toBe('devtools');
  });

  it('stamps a cache-read entry raw/effective (cooked pre-wire request, served post-rewrite response)', () => {
    const cached: InspectorHarEntry = { ...entry, _fromCache: 'disk' };
    const update = harAttachedUpdate({ tabId: 1, requestId: 'r1', hopIndex: 0, entry: cached });
    if (update.kind !== 'har-attached') throw new Error('expected har-attached');
    expect(update.har._ohHeaderCapture).toEqual({ request: 'raw', response: 'effective' });
  });

  it('reads the _servedFromCache boolean as the same cache-read signal', () => {
    const cached: InspectorHarEntry = { ...entry, _servedFromCache: true };
    const update = harAttachedUpdate({ tabId: 1, requestId: 'r1', hopIndex: 0, entry: cached });
    if (update.kind !== 'har-attached') throw new Error('expected har-attached');
    expect(update.har._ohHeaderCapture).toEqual({ request: 'raw', response: 'effective' });
  });
});

describe('isMemoryCacheHarEntry', () => {
  it('matches only the memory marker — disk reads and wire entries stay joinable', () => {
    expect(isMemoryCacheHarEntry({ ...entry, _fromCache: 'memory' })).toBe(true);
    expect(isMemoryCacheHarEntry({ ...entry, _fromCache: 'disk' })).toBe(false);
    expect(isMemoryCacheHarEntry(entry)).toBe(false);
    expect(isMemoryCacheHarEntry({ ...entry, _servedFromCache: true })).toBe(false);
  });
});

describe('memoryCacheHarLifecycleUpdates', () => {
  it('mints started → headers → har-attached → completed with fromCache', () => {
    const cached: InspectorHarEntry = {
      ...entry,
      _fromCache: 'memory',
      request: { ...entry.request!, headers: [{ name: 'Accept', value: 'image/*' }] },
    };
    const updates = memoryCacheHarLifecycleUpdates({ tabId: 3, requestId: 'oh-har:9', entry: cached });
    expect(updates.map((u) => u.kind)).toEqual(['started', 'phase', 'har-attached', 'phase']);
    const terminal = updates.at(-1);
    if (terminal?.kind !== 'phase') throw new Error('expected phase');
    expect(terminal.patch.phase).toBe('completed');
    expect(terminal.patch.fromCache).toBe(true);
    expect(terminal.patch.statusCode).toBe(201);
    expect(terminal.patch.statusText).toBe('Created');
  });

  it('returns nothing for an entry without url or timestamp', () => {
    expect(
      memoryCacheHarLifecycleUpdates({ tabId: 3, requestId: 'oh-har:9', entry: { startedDateTime: 'not-a-date' } }),
    ).toEqual([]);
    expect(
      memoryCacheHarLifecycleUpdates({ tabId: 3, requestId: 'oh-har:9', entry: { startedDateTime: STARTED_AT_ISO } }),
    ).toEqual([]);
  });
});

describe('bodyAttachedUpdate', () => {
  it('produces a well-formed body-attached update', () => {
    const update = bodyAttachedUpdate({
      tabId: 2,
      requestId: 'r2',
      hopIndex: 0,
      body: {
        method: 'GET',
        url: 'https://api.openheaders.io/y',
        startedDateTime: STARTED_AT_ISO,
        content: 'hello',
        encoding: '',
      },
    });
    expect(update.kind).toBe('body-attached');
    if (update.kind !== 'body-attached') throw new Error('expected body-attached');
    expect(update.tabId).toBe(2);
    expect(update.requestId).toBe('r2');
    expect(update.hopIndex).toBe(0);
    expect(update.body.content).toBe('hello');
  });
});

describe('harAttachedUpdate — the request headers only the wire holds', () => {
  /** A devtools entry's request headers: the wire's own, a cache mode's header among them. */
  const WIRE = [
    { name: 'Accept', value: '*/*' },
    { name: 'Accept-Encoding', value: 'gzip, deflate, br, zstd' },
    { name: 'Accept-Language', value: 'en-US,en;q=0.9' },
    { name: 'Cache-Control', value: 'max-age=0' },
    { name: 'Connection', value: 'keep-alive' },
    { name: 'Content-Type', value: 'text/plain; charset=UTF-8' },
    { name: 'Host', value: 'api.openheaders.io' },
    { name: 'Origin', value: 'https://app.openheaders.io' },
    { name: 'X-App', value: '1' },
  ];
  const wireEntry = (over: Partial<InspectorHarEntry> = {}): InspectorHarEntry => ({
    ...entry,
    request: { method: 'POST', url: 'https://api.openheaders.io/x', headers: WIRE, queryString: [] },
    ...over,
  });
  /** What the request events hand under the headers opt-in: everything but what the network stack writes last. */
  const UNDER_OPT_IN = ['Content-Type', 'X-App', 'Accept', 'Origin', 'Accept-Encoding', 'Accept-Language'];
  /** What they hand without it. */
  const PLAIN = ['Content-Type', 'X-App', 'Accept'];
  const handed = (names: readonly string[]) => names.map((name) => ({ name, value: 'handed' }));
  const stampOf = (args: Parameters<typeof harAttachedUpdate>[0]): string[] | undefined => {
    const update = harAttachedUpdate(args);
    if (update.kind !== 'har-attached') throw new Error('expected a har-attached update');
    return update.har._ohWireOnlyRequestHeaders;
  };
  const AT = { tabId: 1, requestId: 'r1', hopIndex: 0 };

  it('names the wire’s headers the request events did not hand for the hop', () => {
    expect(stampOf({ ...AT, entry: wireEntry(), handedRequestHeaders: handed(UNDER_OPT_IN) })).toEqual([
      'cache-control',
      'connection',
      'host',
    ]);
  });

  it('names none of the headers a reading without the opt-in is never handed: their absence says nothing', () => {
    expect(stampOf({ ...AT, entry: wireEntry(), handedRequestHeaders: handed(PLAIN) })).toEqual([
      'cache-control',
      'connection',
      'host',
    ]);
  });

  it('carries no names where the request events handed nothing for the hop', () => {
    expect(stampOf({ ...AT, entry: wireEntry() })).toBeUndefined();
    expect(stampOf({ ...AT, entry: wireEntry(), handedRequestHeaders: [] })).toBeUndefined();
    const plain = harAttachedUpdate({ ...AT, entry: wireEntry() });
    expect(plain.kind === 'har-attached' && '_ohWireOnlyRequestHeaders' in plain.har).toBe(false);
  });

  it('carries no names for a cache read: the entry’s headers are not the wire’s', () => {
    const cached = wireEntry({ _fromCache: 'disk' });
    expect(stampOf({ ...AT, entry: cached, handedRequestHeaders: handed(UNDER_OPT_IN) })).toBeUndefined();
  });

  it('carries no names for an entry with no request', () => {
    const bare: InspectorHarEntry = { startedDateTime: STARTED_AT_ISO };
    expect(stampOf({ ...AT, entry: bare, handedRequestHeaders: handed(UNDER_OPT_IN) })).toBeUndefined();
  });
});
