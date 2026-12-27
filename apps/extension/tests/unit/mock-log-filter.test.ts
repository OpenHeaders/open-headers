/**
 * What narrows a mock's Log, with no page: a call is listed while its
 * path holds the box's text and every menu holds it; a menu offers what
 * the log holds — the methods in their usual order, the statuses
 * rising, the spans of time a call is in, the names of the headers the
 * calls carried — each with how many calls it
 * would list beside the box and the other menus; a span is one pick,
 * read at the moment given.
 */

import type { MockCallRowWire } from '@openheaders/core/bridge';
import { getTranslator } from '@openheaders/i18n';
import {
  isLogFiltered,
  isLogFilteredByTime,
  type MockLogFilter,
  type MockLogMenu,
  NO_LOG_FILTER,
  narrowMockLog,
} from '@openheaders/ui/workbench/components/mock/mock-log-filter';
import { describe, expect, it } from 'vitest';

const t = getTranslator('en');
const NOW = 1_700_000_000_000;

function makeRow(seq: number, overrides: Partial<MockCallRowWire> = {}): MockCallRowWire {
  return {
    seq,
    at: NOW - 10_000,
    method: 'GET',
    path: '/notes',
    status: 200,
    routeUid: 'route001',
    answerUid: 'answer01',
    ...overrides,
  };
}

const SIGNED = ['host', 'content-type', 'authorization'];

const CALLS: MockCallRowWire[] = [
  makeRow(1, { method: 'POST', path: '/auth/token', status: 401, at: NOW - 7_200_000, headerNames: SIGNED }),
  makeRow(2, { method: 'POST', path: '/auth/token', at: NOW - 1_800_000, headerNames: SIGNED }),
  makeRow(3, { path: '/notes/archived', at: NOW - 200_000, headerNames: ['host'] }),
  makeRow(4, { path: '/Note', status: 404, at: NOW - 30_000, headerNames: ['host', 'x-trace'] }),
  makeRow(5, { method: 'POST', status: 201, headerNames: ['host', 'content-type'] }),
  makeRow(6, { method: 'PURGE', status: 204, headerNames: ['host'] }),
];

const filterOf = (overrides: Partial<MockLogFilter>): MockLogFilter => ({ ...NO_LOG_FILTER, ...overrides });
const seqs = (rows: readonly MockCallRowWire[]): number[] => rows.map((row) => row.seq);
const narrow = (filter: MockLogFilter, calls: readonly MockCallRowWire[] = CALLS) =>
  narrowMockLog(calls, filter, NOW, t);
const offered = (filter: MockLogFilter, menu: MockLogMenu) =>
  narrow(filter)
    .offered(menu)
    .map(({ label, count }) => `${label} ${count}`);

describe('whether anything narrows the Log', () => {
  it('nothing does while the box holds no text and no menu a pick', () => {
    expect(isLogFiltered(NO_LOG_FILTER)).toBe(false);
    expect(isLogFiltered(filterOf({ path: '   ' }))).toBe(false);
    expect(isLogFiltered(filterOf({ picks: { method: [] } }))).toBe(false);
  });

  it('a text or a pick does; a span of time is told apart', () => {
    expect(isLogFiltered(filterOf({ path: 'notes' }))).toBe(true);
    expect(isLogFiltered(filterOf({ picks: { status: ['404'] } }))).toBe(true);
    expect(isLogFilteredByTime(filterOf({ picks: { status: ['404'] } }))).toBe(false);
    expect(isLogFilteredByTime(filterOf({ picks: { time: ['minute'] } }))).toBe(true);
  });
});

describe('the calls a filter leaves', () => {
  it('is every call while nothing narrows the Log, the same list handed back', () => {
    expect(narrow(NO_LOG_FILTER).shown).toBe(CALLS);
  });

  it('the box holds a call whose path has its text anywhere, in any case, the text trimmed', () => {
    expect(seqs(narrow(filterOf({ path: 'note' })).shown)).toEqual([3, 4, 5, 6]);
    expect(seqs(narrow(filterOf({ path: '  /NOTES ' })).shown)).toEqual([3, 5, 6]);
    expect(seqs(narrow(filterOf({ path: 'nothing' })).shown)).toEqual([]);
  });

  it('a menu holds a call that has any of its picks; the box and the menus hold together', () => {
    expect(seqs(narrow(filterOf({ picks: { method: ['POST', 'PURGE'] } })).shown)).toEqual([1, 2, 5, 6]);
    expect(seqs(narrow(filterOf({ picks: { method: ['POST'], status: ['200', '201'] } })).shown)).toEqual([2, 5]);
    expect(seqs(narrow(filterOf({ path: 'auth', picks: { method: ['POST'], status: ['201'] } })).shown)).toEqual([]);
  });

  it('a header’s name holds the calls that carried it, any of the names picked, beside the other menus', () => {
    expect(seqs(narrow(filterOf({ picks: { header: ['authorization'] } })).shown)).toEqual([1, 2]);
    expect(seqs(narrow(filterOf({ picks: { header: ['authorization', 'x-trace'] } })).shown)).toEqual([1, 2, 4]);
    expect(seqs(narrow(filterOf({ picks: { header: ['content-type'], status: ['200', '201'] } })).shown)).toEqual([
      2, 5,
    ]);
    expect(isLogFiltered(filterOf({ picks: { header: ['x-trace'] } }))).toBe(true);
  });

  it('a span of time holds the calls that came in it, at the moment given', () => {
    expect(seqs(narrow(filterOf({ picks: { time: ['minute'] } })).shown)).toEqual([4, 5, 6]);
    expect(seqs(narrow(filterOf({ picks: { time: ['five'] } })).shown)).toEqual([3, 4, 5, 6]);
    expect(seqs(narrow(filterOf({ picks: { time: ['hour'] } })).shown)).toEqual([2, 3, 4, 5, 6]);
    expect(seqs(narrowMockLog(CALLS, filterOf({ picks: { time: ['minute'] } }), NOW + 40_000, t).shown)).toEqual([
      5, 6,
    ]);
  });
});

describe('what a menu offers', () => {
  it('the methods the log holds, the usual ones in their usual order and then any other, each with its count', () => {
    expect(offered(NO_LOG_FILTER, 'method')).toEqual(['GET 2', 'POST 3', 'PURGE 1']);
  });

  it('the statuses the log holds, rising', () => {
    expect(offered(NO_LOG_FILTER, 'status')).toEqual(['200 2', '201 1', '204 1', '401 1', '404 1']);
  });

  it('the spans a call is in, in the catalog’s words, one pick at a time', () => {
    expect(offered(NO_LOG_FILTER, 'time')).toEqual(['Last minute 3', 'Last 5 minutes 4', 'Last hour 5']);
    expect(narrow(NO_LOG_FILTER).single('time')).toBe(true);
    expect(narrow(NO_LOG_FILTER).single('method')).toBe(false);
    expect(narrow(NO_LOG_FILTER).single('status')).toBe(false);
  });

  it('the header names the log holds, by name: one every call carried reads the log’s whole count', () => {
    expect(offered(NO_LOG_FILTER, 'header')).toEqual(['authorization 2', 'content-type 3', 'host 6', 'x-trace 1']);
    expect(offered(filterOf({ picks: { method: ['GET'], header: ['host'] } }), 'header')).toEqual([
      'authorization 0',
      'content-type 0',
      'host 2',
      'x-trace 1',
    ]);
    expect(narrow(NO_LOG_FILTER).single('header')).toBe(false);
  });

  it('no header name from a place that names none: the menu has nothing to offer, unless one is picked', () => {
    const unnamed = [makeRow(1), makeRow(2, { method: 'POST' })];
    expect(narrow(NO_LOG_FILTER, unnamed).offers('header')).toBe(false);
    expect(narrow(NO_LOG_FILTER, unnamed).offered('header')).toEqual([]);
    expect(narrow(NO_LOG_FILTER).offers('header')).toBe(true);
    const picked = narrow(filterOf({ picks: { header: ['authorization'] } }), unnamed);
    expect(picked.offers('header')).toBe(true);
    expect(picked.offered('header').map((each) => `${each.value} ${each.count}`)).toEqual(['authorization 0']);
    expect(picked.shown).toEqual([]);
  });

  it('counts beside the box and the other menus, never beside its own picks', () => {
    const filter = filterOf({ path: 'auth', picks: { method: ['POST'], status: ['401'] } });
    expect(offered(filter, 'method')).toEqual(['GET 0', 'POST 1', 'PURGE 0']);
    expect(offered(filter, 'status')).toEqual(['200 1', '201 0', '204 0', '401 1', '404 0']);
  });

  it('a value picked that no call holds stays offered, so it can be let go', () => {
    const calls = [makeRow(1)];
    const filter = filterOf({ picks: { method: ['DELETE'], status: ['500'], time: ['hour'] } });
    const narrowed = narrowMockLog(calls, filter, NOW + 7_200_000, t);
    expect(narrowed.offered('method').map((each) => each.value)).toEqual(['GET', 'DELETE']);
    expect(narrowed.offered('status').map((each) => each.value)).toEqual(['200', '500']);
    expect(narrowed.offered('time').map((each) => each.value)).toEqual(['hour']);
  });

  it('a menu with nothing to offer says so: no span for a log whose calls are all older, unless one is picked', () => {
    const old = [makeRow(1, { at: NOW - 7_200_000 })];
    expect(narrow(NO_LOG_FILTER, old).offers('time')).toBe(false);
    expect(narrow(NO_LOG_FILTER, old).offers('method')).toBe(true);
    expect(narrow(filterOf({ picks: { time: ['minute'] } }), old).offers('time')).toBe(true);
    expect(narrow(NO_LOG_FILTER, []).offers('method')).toBe(false);
  });

  it('words a value as its menu does', () => {
    expect(narrow(NO_LOG_FILTER).labelOf('time', 'five')).toBe('Last 5 minutes');
    expect(narrow(NO_LOG_FILTER).labelOf('method', 'POST')).toBe('POST');
    expect(narrow(NO_LOG_FILTER).labelOf('status', '404')).toBe('404');
  });
});
