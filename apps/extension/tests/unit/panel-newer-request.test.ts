/**
 * newerRequestWithContent — the request to read in place of one whose
 * content nothing kept: the latest later one with its method and address
 * whose content is not lost too, and failing that the latest one to its
 * path, said to differ in its query.
 *
 * newerRequestFiredBy — the same search for the later request a rule fired
 * on, where a comparison made ahead of time is the real one.
 *
 * newerRequestWithSentBody — the same search for the later copy whose sent
 * body is shown: one to the same address alone, its body in its record or
 * with the debugger on the tab now.
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import type { InspectorHarBody, InspectorHarEntry } from '@openheaders/core/types';
import type { InspectorRowWithFires } from '@openheaders/ui/panel/data/inspector-row-projection';
import {
  newerRequestFiredBy,
  newerRequestWithContent,
  newerRequestWithSentBody,
} from '@openheaders/ui/panel/data/newer-request';
import type { TabDebugStanding } from '@openheaders/ui/panel/data/tab-debug-standing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { makeFire, makeHar, makeRow, type RowOverrides } from '../__factories__/lifecycle';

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

describe('newerRequestFiredBy', () => {
  const shown = rowAt(1_000);
  const firedBy = (...later: InspectorRowWithFires[]) => newerRequestFiredBy([shown, ...later], shown.lifecycle, 'R1');

  it('finds none while the page has not made the request again, nor where the rule did not fire on it', () => {
    expect(firedBy()).toBeNull();
    expect(firedBy(rowAt(2_000), rowAt(3_000, { fires: [makeFire('R2')] }))).toBeNull();
  });

  it('finds the latest later request to the same address that the rule fired on', () => {
    const second = rowAt(2_000, { fires: [makeFire('R1')] });
    const third = rowAt(3_000, { fires: [makeFire('R2'), makeFire('R1')] });
    const untouched = rowAt(4_000);
    expect(firedBy(untouched, third, second)).toEqual({ row: third, sameAddress: true });
  });

  it('passes over an earlier request, another method and another path the rule fired on', () => {
    const fires = [makeFire('R1')];
    const earlier = rowAt(500, { fires });
    const posted = rowAt(2_000, { method: 'POST', fires });
    const elsewhere = rowAt(2_000, { url: `${ADDRESS}/settings`, fires });
    expect(firedBy(earlier, posted, elsewhere)).toBeNull();
  });

  it('with none to the same address, offers one to the same path and says its query differs', () => {
    const otherQuery = rowAt(2_000, { url: `${ADDRESS}?page=2`, fires: [makeFire('R1')] });
    expect(firedBy(otherQuery)).toEqual({ row: otherQuery, sameAddress: false });
    const again = rowAt(1_500, { fires: [makeFire('R1')] });
    expect(firedBy(otherQuery, again)).toEqual({ row: again, sameAddress: true });
  });

  it('takes a request the rule fired on whatever became of its content', () => {
    const lost = rowAt(2_000, { har: [notKept()], fires: [makeFire('R1')] });
    expect(firedBy(lost)?.row).toBe(lost);
  });
});

describe('newerRequestWithSentBody', () => {
  /** The debugger has been on the tab since 1,500 ms. */
  const debugged: TabDebugStanding = { keeping: 'debug-mode', debuggerSinceMs: 1_500 };
  const postedAt = (startedAtMs: number, entry: Partial<InspectorHarEntry>, over: RowOverrides = {}) => {
    const base = makeHar(ADDRESS, { method: 'POST' });
    return rowAt(startedAtMs, { method: 'POST', har: [{ ...base, _ohEntrySource: 'cdp', ...entry }], ...over });
  };
  const recorded = (text: string): Partial<InspectorHarEntry> => ({
    request: makeHar(ADDRESS, { method: 'POST', postDataText: text }).request,
  });
  const leftOut: Partial<InspectorHarEntry> = { _ohRequestHasBody: true };
  const neverKept: Partial<InspectorHarEntry> = { _ohEntrySource: 'webrequest-partial' };
  const first = postedAt(1_000, neverKept);
  const newerSent = (standing: TabDebugStanding, ...later: InspectorRowWithFires[]) =>
    newerRequestWithSentBody([first, ...later], first.lifecycle, standing);

  beforeEach(() => {
    registerCapability('readSentBody', async () => ({ ok: false, reason: 'not-kept' }));
  });
  afterEach(() => {
    unregisterCapability('readSentBody');
  });

  it('finds none where the request stands alone', () => {
    expect(newerSent(debugged)).toBeNull();
  });

  it('finds a later copy whose record holds its body', () => {
    const later = postedAt(2_000, recorded('{"buyer":"John Doe"}'));
    expect(newerSent(debugged, later)).toEqual({ row: later, sameAddress: true });
    expect(newerSent({ keeping: 'nothing' }, later)).toEqual({ row: later, sameAddress: true });
  });

  it('finds a later copy whose body is with the debugger on the tab now', () => {
    const later = postedAt(2_000, leftOut);
    expect(newerSent(debugged, later)).toEqual({ row: later, sameAddress: true });
  });

  it('passes over a copy whose body stayed with a debugger that has left, and one that never kept it', () => {
    const before = postedAt(1_200, leftOut);
    const unkept = postedAt(2_000, neverKept);
    expect(newerSent(debugged, before, unkept)).toBeNull();
    expect(newerSent({ keeping: 'nothing' }, postedAt(2_000, leftOut))).toBeNull();
  });

  it('takes the latest copy that has its body, and passes over another method', () => {
    const second = postedAt(2_000, recorded('{"page":2}'));
    const third = postedAt(3_000, recorded('{"page":3}'));
    const fetched = rowAt(4_000);
    expect(newerSent(debugged, third, second, fetched)?.row).toBe(third);
  });

  it('offers no copy whose query differs: its body is another request’s', () => {
    const otherQuery = postedAt(2_000, recorded('{"buyer":"John Doe"}'), { url: `${ADDRESS}?page=2` });
    expect(newerSent(debugged, otherQuery)).toBeNull();
  });
});
