/**
 * newerRequestWithContent — the request to read in place of one whose
 * content nothing kept: the latest later one with its method and address
 * whose content is not lost too, and failing that the latest one to its
 * path, said to differ in its query.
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
const newerOf = (...later: InspectorRowWithFires[]) => newerRequestWithContent([old, ...later], old.lifecycle, true);

describe('newerRequestWithContent', () => {
  it('finds none where the request stands alone', () => {
    expect(newerOf()).toBeNull();
  });

  it('finds a later request to the same address that the debugger built', () => {
    const later = rowAt(2_000);
    expect(newerOf(later)).toEqual({ row: later, sameAddress: true });
  });

  it('takes the latest of several, whatever their order in the list', () => {
    const second = rowAt(2_000);
    const third = rowAt(3_000);
    expect(newerOf(third, second)?.row).toBe(third);
    expect(newerOf(second, third)?.row).toBe(third);
  });

  it('passes over an earlier request, another method and another path', () => {
    const earlier = rowAt(500);
    const posted = rowAt(2_000, { method: 'POST' });
    const elsewhere = rowAt(2_000, { url: `${ADDRESS}/settings` });
    const otherHost = rowAt(2_000, { url: 'https://cdn.openheaders.io/v2/user' });
    expect(newerOf(earlier, posted, elsewhere, otherHost)).toBeNull();
  });

  it('with none to the same address, offers the latest to the same path and says its query differs', () => {
    const pageTwo = rowAt(2_000, { url: `${ADDRESS}?page=2` });
    const pageThree = rowAt(3_000, { url: `${ADDRESS}?page=3#top` });
    expect(newerOf(pageTwo, pageThree)).toEqual({ row: pageThree, sameAddress: false });
  });

  it('prefers the same address over a later request that shares the path alone', () => {
    const again = rowAt(2_000);
    const otherQuery = rowAt(3_000, { url: `${ADDRESS}?page=2` });
    expect(newerOf(otherQuery, again)).toEqual({ row: again, sameAddress: true });
  });

  it('passes over a same-path request whose content nothing kept either', () => {
    const lost = rowAt(2_000, { url: `${ADDRESS}?page=2`, har: [notKept()] });
    expect(newerOf(lost)).toBeNull();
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
    expect(newerRequestWithContent([old, unread, read], old.lifecycle, false)?.row).toBe(read);
  });
});
