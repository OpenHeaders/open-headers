/**
 * newerRequestWithContent — the request to read in place of one whose
 * content nothing kept: the latest later one with its method and address
 * whose content is not lost too.
 */

import type { InspectorHarBody, InspectorHarEntry } from '@openheaders/core/types';
import type { InspectorRowWithFires } from '@openheaders/ui/panel/data/inspector-row-projection';
import { newerRequestWithContent } from '@openheaders/ui/panel/data/newer-request';
import { describe, expect, it } from 'vitest';
import { makeHar, makeRow, type RowOverrides } from '../__factories__/lifecycle';

const ADDRESS = 'https://api.openheaders.io/v2/user';

const notKept = (): InspectorHarEntry => ({
  ...makeHar(ADDRESS),
  _ohEntrySource: 'webrequest-partial',
  _ohBodyUnavailable: true,
  _ohFeedClosed: true,
});
const byDebugger = (): InspectorHarEntry => ({ ...makeHar(ADDRESS), _ohEntrySource: 'cdp' });
const body = (content: string): InspectorHarBody => ({
  method: 'GET',
  url: ADDRESS,
  startedDateTime: new Date(0).toISOString(),
  content,
  encoding: '',
});

const rowAt = (startedAtMs: number, over: RowOverrides = {}): InspectorRowWithFires =>
  makeRow({ url: ADDRESS, startedAtMs, completedAtMs: startedAtMs + 5, statusCode: 200, har: [byDebugger()], ...over });

const old = rowAt(1_000, { har: [notKept()] });
const newerOf = (...later: InspectorRowWithFires[]): InspectorRowWithFires | null =>
  newerRequestWithContent([old, ...later], old.lifecycle, true);

describe('newerRequestWithContent', () => {
  it('finds none where the request stands alone', () => {
    expect(newerOf()).toBeNull();
  });

  it('finds a later request to the same address that the debugger built', () => {
    const later = rowAt(2_000);
    expect(newerOf(later)).toBe(later);
  });

  it('takes the latest of several, whatever their order in the list', () => {
    const second = rowAt(2_000);
    const third = rowAt(3_000);
    expect(newerOf(third, second)).toBe(third);
    expect(newerOf(second, third)).toBe(third);
  });

  it('passes over an earlier request, another method and another address', () => {
    const earlier = rowAt(500);
    const posted = rowAt(2_000, { method: 'POST' });
    const elsewhere = rowAt(2_000, { url: `${ADDRESS}?page=2` });
    expect(newerOf(earlier, posted, elsewhere)).toBeNull();
  });

  it('passes over a later one whose content nothing kept either, and one that failed', () => {
    const alsoLost = rowAt(2_000, { har: [notKept()] });
    const failed = rowAt(3_000, {
      completedAtMs: undefined,
      phase: 'failed',
      error: { code: 'net::ERR_ABORTED', reason: 'aborted' },
    });
    expect(newerOf(alsoLost, failed)).toBeNull();
  });

  it('with the debugger gone from the tab, offers a later one only where its body was read', () => {
    const unread = rowAt(2_000);
    const read = rowAt(3_000, { harBodyByHop: [body('{"name":"John Doe"}')] });
    expect(newerRequestWithContent([old, unread], old.lifecycle, false)).toBeNull();
    expect(newerRequestWithContent([old, unread, read], old.lifecycle, false)).toBe(read);
  });
});
