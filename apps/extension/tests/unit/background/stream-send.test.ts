/**
 * Send message — the road from an ask that names a socket's row to the
 * page's own socket: what is refused before any page is reached, the
 * person's yes for a message to the server, and the listing of a message the
 * page was handed.
 */

import type { RequestLifecycle, StreamSendMessage } from '@openheaders/core/request-lifecycle';
import { describe, expect, it, vi } from 'vitest';
import type { PageSocketOutcome } from '@/background/stream-send/page-socket';
import { createStreamSend, type StreamSendDeps } from '@/background/stream-send/stream-send';

const TAB = 7;
const ROW = 'page::41.2';
const TO_SERVER: StreamSendMessage = { to: 'server', text: '{"type":"say","by":"John Doe"}' };
const TO_PAGE: StreamSendMessage = { to: 'page', text: '{"type":"tick"}' };

function makeSocket(overrides: Partial<RequestLifecycle> = {}): RequestLifecycle {
  return {
    tabId: TAB,
    requestId: ROW,
    url: 'wss://live.openheaders.io/orders',
    method: 'GET',
    resourceType: 'websocket',
    phase: 'headers-received',
    redirectHopCount: 0,
    redirectHops: [],
    startedAtMs: 1000,
    hopStartedAtMs: 1000,
    har: [{ startedDateTime: '2026-12-11T10:00:00.000Z', _ohEntrySource: 'cdp' }],
    harBodyByHop: [],
    ...overrides,
  };
}

function makeRoad(over: Partial<StreamSendDeps> = {}, outcome: PageSocketOutcome = 'done') {
  const act = vi.fn<StreamSendDeps['sockets']['act']>(async () => outcome);
  const listHanded = vi.fn<StreamSendDeps['listHanded']>();
  const send = createStreamSend({
    lifecycleOf: (tabId, requestId) => (tabId === TAB && requestId === ROW ? makeSocket() : undefined),
    debugged: () => true,
    sockets: { act },
    listHanded,
    ...over,
  });
  return { send, act, listHanded };
}

describe('a message to the server', () => {
  it('goes on the row’s socket with the person’s yes: its address from the record, its session from its id', async () => {
    const { send, act, listHanded } = makeRoad();
    await expect(send(TAB, ROW, TO_SERVER, true)).resolves.toEqual({ ok: true });
    expect(act).toHaveBeenCalledExactlyOnceWith(TAB, 'page', ROW, {
      url: 'wss://live.openheaders.io/orders',
      to: 'server',
      text: '{"type":"say","by":"John Doe"}',
    });
    expect(listHanded).not.toHaveBeenCalled();
  });

  it('is not sent without the person’s yes, and no page is reached', async () => {
    const { send, act } = makeRoad();
    await expect(send(TAB, ROW, TO_SERVER, false)).resolves.toEqual({ ok: false, reason: 'needs-asking' });
    expect(act).not.toHaveBeenCalled();
  });
});

describe('a message to the page', () => {
  it('is handed over with no yes asked, and listed for its row', async () => {
    const { send, act, listHanded } = makeRoad();
    await expect(send(TAB, ROW, TO_PAGE, false)).resolves.toEqual({ ok: true });
    expect(act).toHaveBeenCalledExactlyOnceWith(TAB, 'page', ROW, {
      url: 'wss://live.openheaders.io/orders',
      to: 'page',
      text: '{"type":"tick"}',
    });
    expect(listHanded).toHaveBeenCalledExactlyOnceWith(TAB, ROW, { text: '{"type":"tick"}' });
  });

  it('is not listed where the page was handed nothing', async () => {
    const { send, listHanded } = makeRoad({}, 'page-refused');
    await expect(send(TAB, ROW, TO_PAGE, false)).resolves.toEqual({ ok: false, reason: 'page-refused' });
    expect(listHanded).not.toHaveBeenCalled();
  });
});

describe('an event for an event stream', () => {
  const STREAM = 'https://live.openheaders.io/events';
  const makeStream = (overrides: Partial<RequestLifecycle> = {}): RequestLifecycle =>
    makeSocket({ url: STREAM, resourceType: 'eventsource', ...overrides });
  const EVENT: StreamSendMessage = { to: 'page', text: '{"total":129.5}', event: { type: 'order', id: '7' } };

  it('is handed to the page with its type and id, no yes asked, and listed with them', async () => {
    const { send, act, listHanded } = makeRoad({ lifecycleOf: () => makeStream() });
    await expect(send(TAB, ROW, EVENT, false)).resolves.toEqual({ ok: true });
    expect(act).toHaveBeenCalledExactlyOnceWith(TAB, 'page', ROW, {
      url: STREAM,
      to: 'page',
      text: '{"total":129.5}',
      event: { type: 'order', id: '7' },
    });
    expect(listHanded).toHaveBeenCalledExactlyOnceWith(TAB, ROW, {
      text: '{"total":129.5}',
      event: { type: 'order', id: '7' },
    });
  });

  it('written with neither a type nor an id is still an event: the stream is looked for, never a socket', async () => {
    const { send, act, listHanded } = makeRoad({ lifecycleOf: () => makeStream() });
    await expect(send(TAB, ROW, { to: 'page', text: 'tick' }, false)).resolves.toEqual({ ok: true });
    expect(act.mock.calls[0]?.[3]).toEqual({ url: STREAM, to: 'page', text: 'tick', event: { type: '', id: '' } });
    expect(listHanded).toHaveBeenCalledExactlyOnceWith(TAB, ROW, { text: 'tick', event: { type: '', id: '' } });
  });

  it('never goes to the server, whatever yes the ask carries: a stream only hears', async () => {
    const { send, act } = makeRoad({ lifecycleOf: () => makeStream() });
    await expect(send(TAB, ROW, { ...EVENT, to: 'server' }, true)).resolves.toEqual({
      ok: false,
      reason: 'unavailable',
    });
    expect(act).not.toHaveBeenCalled();
  });

  it('is looked for at the address the stream was opened at, where it was sent on to another', async () => {
    const moved = makeStream({
      url: 'https://live.openheaders.io/v2/events',
      redirectHopCount: 1,
      redirectHops: [
        { sourceUrl: STREAM, redirectUrl: 'https://live.openheaders.io/v2/events', statusCode: 307, timestampMs: 1100 },
      ],
    });
    const { send, act } = makeRoad({ lifecycleOf: () => moved });
    await send(TAB, ROW, EVENT, false);
    expect(act.mock.calls[0]?.[3].url).toBe(STREAM);
  });

  it('a stream that has ended is handed nothing', async () => {
    const { send, act } = makeRoad({ lifecycleOf: () => makeStream({ phase: 'completed' }) });
    await expect(send(TAB, ROW, EVENT, false)).resolves.toEqual({ ok: false, reason: 'closed' });
    expect(act).not.toHaveBeenCalled();
  });

  it('a socket’s message drops an event it was given: a socket has none', async () => {
    const { send, act, listHanded } = makeRoad();
    await send(TAB, ROW, { ...TO_PAGE, event: { type: 'order', id: '7' } }, false);
    expect(act.mock.calls[0]?.[3]).toEqual({ url: 'wss://live.openheaders.io/orders', to: 'page', text: TO_PAGE.text });
    expect(listHanded).toHaveBeenCalledExactlyOnceWith(TAB, ROW, { text: TO_PAGE.text });
  });

  it('is never bytes: an event’s data is text, and no page is reached', async () => {
    const { send, act, listHanded } = makeRoad({ lifecycleOf: () => makeStream() });
    await expect(send(TAB, ROW, { to: 'page', text: 'AP8QSm8=', encoding: 'base64' }, false)).resolves.toEqual({
      ok: false,
      reason: 'unavailable',
    });
    expect(act).not.toHaveBeenCalled();
    expect(listHanded).not.toHaveBeenCalled();
  });
});

describe('the bytes of a binary message', () => {
  const BYTES = { text: 'AP8QSm8=', encoding: 'base64' } as const;

  it('go to the server as spelled, on the person’s yes alone', async () => {
    const { send, act, listHanded } = makeRoad();
    await expect(send(TAB, ROW, { to: 'server', ...BYTES }, false)).resolves.toEqual({
      ok: false,
      reason: 'needs-asking',
    });
    expect(act).not.toHaveBeenCalled();
    await expect(send(TAB, ROW, { to: 'server', ...BYTES }, true)).resolves.toEqual({ ok: true });
    expect(act).toHaveBeenCalledExactlyOnceWith(TAB, 'page', ROW, {
      url: 'wss://live.openheaders.io/orders',
      to: 'server',
      ...BYTES,
    });
    expect(listHanded).not.toHaveBeenCalled();
  });

  it('are handed to the page as spelled, and listed as bytes', async () => {
    const { send, act, listHanded } = makeRoad();
    await expect(send(TAB, ROW, { to: 'page', ...BYTES }, false)).resolves.toEqual({ ok: true });
    expect(act).toHaveBeenCalledExactlyOnceWith(TAB, 'page', ROW, {
      url: 'wss://live.openheaders.io/orders',
      to: 'page',
      ...BYTES,
    });
    expect(listHanded).toHaveBeenCalledExactlyOnceWith(TAB, ROW, BYTES);
  });
});

describe('what is refused before any page is reached', () => {
  it('a row the record does not hold', async () => {
    const { send, act } = makeRoad();
    await expect(send(TAB, 'page::99.9', TO_SERVER, true)).resolves.toEqual({ ok: false, reason: 'unknown-request' });
    expect(act).not.toHaveBeenCalled();
  });

  it.each([
    ['a row that is no socket', { resourceType: 'fetch' }, 'not-a-socket'],
    ['a socket that has closed', { phase: 'completed' as const }, 'closed'],
    ['a socket still connecting', { phase: 'pending' as const, har: [] }, 'connecting'],
    ['a socket its debugger let go of', { unwatchedAtMs: 1500 }, 'not-watched'],
  ])('%s', async (_what, row, reason) => {
    const { send, act } = makeRoad({ lifecycleOf: () => makeSocket(row) });
    await expect(send(TAB, ROW, TO_SERVER, true)).resolves.toEqual({ ok: false, reason });
    expect(act).not.toHaveBeenCalled();
  });

  it('a tab with no debugger on it', async () => {
    const { send, act } = makeRoad({ debugged: () => false });
    await expect(send(TAB, ROW, TO_PAGE, false)).resolves.toEqual({ ok: false, reason: 'debugger-off' });
    expect(act).not.toHaveBeenCalled();
  });

  it('a row whose id names no session', async () => {
    const { send, act } = makeRoad({ lifecycleOf: () => makeSocket({ requestId: '912' }) });
    await expect(send(TAB, '912', TO_PAGE, false)).resolves.toEqual({ ok: false, reason: 'not-watched' });
    expect(act).not.toHaveBeenCalled();
  });
});

describe('what the page’s side answers', () => {
  it.each(['socket-not-found', 'several-sockets', 'page-refused'] as const)(
    '%s is why nothing was passed on',
    async (outcome) => {
      const { send } = makeRoad({}, outcome);
      await expect(send(TAB, ROW, TO_SERVER, true)).resolves.toEqual({ ok: false, reason: outcome });
    },
  );

  it('a socket made on a child session is looked for on that session', async () => {
    const row = 'A1B2C3D4::8.1';
    const { send, act } = makeRoad({ lifecycleOf: () => makeSocket({ requestId: row }) });
    await send(TAB, row, TO_PAGE, false);
    expect(act.mock.calls[0]?.[1]).toBe('A1B2C3D4');
  });
});
