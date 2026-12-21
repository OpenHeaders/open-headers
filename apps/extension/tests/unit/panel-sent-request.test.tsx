// @vitest-environment jsdom
/**
 * The request a send made, as the list holds it, and why the page could not
 * send one.
 *
 * A send is found by its method, its address and its start since the press.
 * Where the page's own `fetch` failed, the reason is what the row of the
 * request it made says in the Status column, less a leading "(failed)": a
 * send that made no request, and a row that did not fail, give none. The row
 * lands with the host's answer or shortly after it, so the reason is waited
 * for, and no longer than the wait. The list is handed to who reads it as one
 * object for its whole life.
 */

import type { InspectorRowWithFires } from '@openheaders/ui/panel/data/inspector-row-projection';
import { sendAgainWhy } from '@openheaders/ui/panel/data/send-again';
import {
  type ListedRequests,
  lifecycleSentSince,
  ownSendOf,
  REFUSED_ROW_WAIT_MS,
  refusedSendOf,
  refusedSendWhenListed,
  type SentRequest,
  useListedRequestsSource,
} from '@openheaders/ui/panel/data/sent-request';
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeRow, type RowOverrides } from '../__factories__/lifecycle';

const ADDRESS = 'https://api.openheaders.io/v2/orders?state=open';
const PRESS: SentRequest = { method: 'GET', url: ADDRESS, sinceMs: 2_000 };
const MOVED_TO = 'https://api.openheaders.io/v3/orders';
/** A request the server sent on from the address to another. */
const MOVED: RowOverrides = {
  url: MOVED_TO,
  redirectHops: [{ sourceUrl: ADDRESS, redirectUrl: MOVED_TO, statusCode: 302, timestampMs: 2_020 }],
};

/** A request to the address, started after the press unless a case says when. */
const listed = (over: RowOverrides = {}): InspectorRowWithFires =>
  makeRow({ url: ADDRESS, requestId: 'made', startedAtMs: 2_010, ...over });

/** The row of a request the browser's cross-origin check refused, as the debugger reports it. */
function refusedByCors(over: RowOverrides = {}): InspectorRowWithFires {
  const row = listed({ error: { code: 'net::ERR_FAILED', reason: '' }, ...over });
  const error = { code: 'net::ERR_FAILED', reason: '', corsError: 'PreflightMissingAllowOriginHeader' };
  return { ...row, lifecycle: { ...row.lifecycle, error } };
}

const failed = (code: string, over: RowOverrides = {}): InspectorRowWithFires =>
  listed({ error: { code, reason: '' }, ...over });

/** A list a case changes by hand. */
function listOf(first: readonly InspectorRowWithFires[]) {
  let rows = first;
  const listeners = new Set<() => void>();
  const list: ListedRequests = {
    rows: () => rows,
    subscribe: (onChange) => {
      listeners.add(onChange);
      return () => {
        listeners.delete(onChange);
      };
    },
  };
  return {
    list,
    becomes: (next: readonly InspectorRowWithFires[]) => {
      rows = next;
      for (const onChange of [...listeners]) onChange();
    },
    listening: () => listeners.size,
  };
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('the request a send made', () => {
  it('is the first with that method and address started since the press', () => {
    const rows = [
      listed({ requestId: 'before', startedAtMs: 1_990 }),
      listed({ requestId: 'later', startedAtMs: 2_300 }),
      listed({ requestId: 'made', startedAtMs: 2_010 }),
      listed({ requestId: 'other-method', method: 'POST', startedAtMs: 2_001 }),
      listed({ requestId: 'elsewhere', url: 'https://api.openheaders.io/v2/users', startedAtMs: 2_002 }),
    ];
    expect(lifecycleSentSince(rows, PRESS)?.requestId).toBe('made');
  });

  it('is found whatever came of it, and by the address it first went to', () => {
    expect(lifecycleSentSince([failed('net::ERR_CONNECTION_REFUSED')], PRESS)?.requestId).toBe('made');
    expect(lifecycleSentSince([listed(MOVED)], { ...PRESS, url: `${ADDRESS}#part` })?.requestId).toBe('made');
  });

  it('is none while the list holds no such request, and for an address that is not one', () => {
    expect(lifecycleSentSince([], PRESS)).toBeNull();
    expect(lifecycleSentSince([listed()], { ...PRESS, url: 'not an address' })).toBeNull();
  });
});

describe('a listed request’s own send', () => {
  it('goes out under the row’s method and the address it first went to, from the press on', () => {
    const row = listed({ ...MOVED, requestId: 'r1', method: 'post' });
    expect(ownSendOf([listed({ requestId: 'r0' }), row], 'r1', 5_000)).toEqual({
      method: 'POST',
      url: ADDRESS,
      sinceMs: 5_000,
    });
  });

  it('is none for a row the list does not hold', () => {
    expect(ownSendOf([listed({ requestId: 'r0' })], 'r1', 5_000)).toBeNull();
  });
});

describe('why the page could not send a request', () => {
  it.each([
    ['the cross-origin check', refusedByCors(), 'CORS error'],
    ['the network', failed('net::ERR_INTERNET_DISCONNECTED'), 'net::ERR_INTERNET_DISCONNECTED'],
    ['nothing listening at the address', failed('net::ERR_CONNECTION_REFUSED'), 'net::ERR_CONNECTION_REFUSED'],
    ['a block with no named cause', failed('net::ERR_FAILED'), '(blocked:other)'],
    ['the page’s content policy', failed('net::ERR_BLOCKED_BY_CSP'), '(blocked:csp)'],
  ])('reads %s off the row of the request the send made', (_what, row, words) => {
    expect(refusedSendOf([row], PRESS)).toEqual({ requestId: 'made', words });
  });

  it('hands back the failed request with no words where its row names nothing', () => {
    expect(refusedSendOf([listed({ phase: 'failed' })], PRESS)).toEqual({ requestId: 'made', words: null });
  });

  it('gives none for a request that did not fail: answered, or still on its way', () => {
    expect(refusedSendOf([listed({ completedAtMs: 2_040, statusCode: 403 })], PRESS)).toBeNull();
    expect(refusedSendOf([listed()], PRESS)).toBeNull();
  });

  it('gives none where the send made no request, and takes none from a request made before the press', () => {
    expect(refusedSendOf([], PRESS)).toBeNull();
    expect(refusedSendOf([refusedByCors({ startedAtMs: 1_500 })], PRESS)).toBeNull();
  });
});

describe('the sentence of what the page refused', () => {
  const translate = ((key: string, values?: Record<string, string>) =>
    values ? `${key} ${JSON.stringify(values)}` : key) as Parameters<typeof sendAgainWhy>[0];

  it('ends with the reason where the failed request gives one', () => {
    expect(sendAgainWhy(translate, 'page-refused', null, 'CORS error')).toEqual({
      sentence: 'panel.inspector.sendAgain.pageRefusedWhy {"reason":"CORS error"}',
    });
  });

  it.each([[null], [undefined], ['']])('stays as it was with %j for a reason', (words) => {
    expect(sendAgainWhy(translate, 'page-refused', null, words)).toEqual({
      sentence: 'panel.inspector.sendAgain.pageRefused',
    });
  });

  it('takes no reason into the sentence of another refusal', () => {
    expect(sendAgainWhy(translate, 'page-gone', null, 'CORS error')).toEqual({
      sentence: 'panel.inspector.sendAgain.pageGone',
    });
  });
});

describe('waiting for the row of the failed request', () => {
  it('answers at once where the list holds it at the answer', async () => {
    const { list, listening } = listOf([refusedByCors()]);
    await expect(refusedSendWhenListed(list, PRESS)).resolves.toEqual({ requestId: 'made', words: 'CORS error' });
    expect(listening()).toBe(0);
  });

  it('answers when the row lands, and once it says the request failed', async () => {
    vi.useFakeTimers();
    const { list, becomes, listening } = listOf([]);
    const answered = vi.fn();
    void refusedSendWhenListed(list, PRESS).then(answered);

    becomes([listed()]);
    await vi.advanceTimersByTimeAsync(100);
    expect(answered).not.toHaveBeenCalled();

    becomes([failed('net::ERR_INTERNET_DISCONNECTED')]);
    await vi.advanceTimersByTimeAsync(0);
    expect(answered).toHaveBeenCalledExactlyOnceWith({ requestId: 'made', words: 'net::ERR_INTERNET_DISCONNECTED' });
    expect(listening()).toBe(0);

    await vi.advanceTimersByTimeAsync(REFUSED_ROW_WAIT_MS);
    expect(answered).toHaveBeenCalledTimes(1);
  });

  it('answers with none at the end of the wait, and listens no longer', async () => {
    vi.useFakeTimers();
    const { list, becomes, listening } = listOf([]);
    const answered = vi.fn();
    void refusedSendWhenListed(list, PRESS).then(answered);

    await vi.advanceTimersByTimeAsync(REFUSED_ROW_WAIT_MS - 1);
    expect(answered).not.toHaveBeenCalled();
    expect(listening()).toBe(1);

    await vi.advanceTimersByTimeAsync(1);
    expect(answered).toHaveBeenCalledExactlyOnceWith(null);
    expect(listening()).toBe(0);

    becomes([refusedByCors()]);
    await vi.advanceTimersByTimeAsync(0);
    expect(answered).toHaveBeenCalledTimes(1);
  });

  it('answers with none, and waits for nothing, with no list or no send to look for', async () => {
    const { list, listening } = listOf([]);
    await expect(refusedSendWhenListed(null, PRESS)).resolves.toBeNull();
    await expect(refusedSendWhenListed(list, null)).resolves.toBeNull();
    expect(listening()).toBe(0);
  });
});

describe('the list as a part away from it reads it', () => {
  it('is one object for its whole life, holds the rows as they stand and tells of each change', () => {
    const first = [listed({ requestId: 'r1' })];
    const second = [...first, listed({ requestId: 'r2' })];
    const hook = renderHook(({ rows }) => useListedRequestsSource(rows), { initialProps: { rows: first } });
    const list = hook.result.current;
    const onChange = vi.fn();
    const stop = list.subscribe(onChange);
    expect(list.rows()).toBe(first);

    hook.rerender({ rows: second });
    expect(hook.result.current).toBe(list);
    expect(list.rows()).toBe(second);
    expect(onChange).toHaveBeenCalledTimes(1);

    hook.rerender({ rows: second });
    expect(onChange).toHaveBeenCalledTimes(1);

    stop();
    hook.rerender({ rows: first });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(list.rows()).toBe(first);
  });
});
