import { describe, expect, it } from 'vitest';

import {
  judgeStreamSend,
  type RequestLifecycle,
  readStreamSendMessage,
  streamSendAddress,
  streamSendKind,
} from '../../src/request-lifecycle';

function makeSocket(overrides: Partial<RequestLifecycle> = {}): RequestLifecycle {
  return {
    tabId: 7,
    requestId: 'page::41.2',
    url: 'wss://live.openheaders.io/orders',
    method: 'GET',
    resourceType: 'websocket',
    phase: 'headers-received',
    statusCode: 101,
    redirectHopCount: 0,
    redirectHops: [],
    startedAtMs: 1000,
    hopStartedAtMs: 1000,
    har: [{ startedDateTime: '2026-12-11T10:00:00.000Z', _ohEntrySource: 'cdp' }],
    harBodyByHop: [],
    ...overrides,
  };
}

describe('judgeStreamSend', () => {
  it('allows a socket the debugger saw open and has not seen close', () => {
    expect(judgeStreamSend(makeSocket())).toBeNull();
  });

  it.each(['fetch', 'xmlhttprequest', 'document'])(
    'refuses a %s row: it is no socket and no event stream',
    (resourceType) => {
      expect(judgeStreamSend(makeSocket({ resourceType }))).toBe('not-a-socket');
    },
  );

  it('refuses a service worker’s socket: no world of the page holds it', () => {
    expect(judgeStreamSend(makeSocket({ issuedByWorker: 'service-worker' }))).toBe('not-a-socket');
  });

  it.each(['completed', 'failed'] as const)('says a %s socket has closed', (phase) => {
    expect(judgeStreamSend(makeSocket({ phase, completedAtMs: 2000 }))).toBe('closed');
  });

  it('says a socket whose handshake has no answer yet is connecting', () => {
    expect(judgeStreamSend(makeSocket({ phase: 'pending', har: [] }))).toBe('connecting');
  });

  it('refuses a socket its debugger let go of: the one on the tab now did not see it open', () => {
    expect(judgeStreamSend(makeSocket({ unwatchedAtMs: 1500 }))).toBe('not-watched');
  });

  it.each(['devtools', 'webrequest-partial'] as const)('refuses a socket the %s capture listed', (source) => {
    const har = [{ startedDateTime: '2026-12-11T10:00:00.000Z', _ohEntrySource: source }];
    expect(judgeStreamSend(makeSocket({ requestId: '912', har }))).toBe('not-watched');
  });

  it('says closed before anything else of a socket that has closed', () => {
    expect(judgeStreamSend(makeSocket({ phase: 'completed', unwatchedAtMs: 1500 }))).toBe('closed');
  });
});

describe('an event stream the page opened', () => {
  const makeStream = (overrides: Partial<RequestLifecycle> = {}): RequestLifecycle =>
    makeSocket({
      url: 'https://live.openheaders.io/events',
      resourceType: 'eventsource',
      statusCode: 200,
      ...overrides,
    });

  it('is allowed while the debugger that saw it open has not seen it end', () => {
    expect(judgeStreamSend(makeStream())).toBeNull();
  });

  it.each([
    ['not answered yet', { phase: 'pending' as const, har: [] }, 'connecting'],
    ['ended', { phase: 'completed' as const, completedAtMs: 2000 }, 'closed'],
    ['failed', { phase: 'failed' as const, completedAtMs: 2000 }, 'closed'],
    ['let go of by its debugger', { unwatchedAtMs: 1500 }, 'not-watched'],
    ['a service worker’s', { issuedByWorker: 'service-worker' as const }, 'not-a-socket'],
  ])('is refused where it is %s', (_what, over, reason) => {
    expect(judgeStreamSend(makeStream(over))).toBe(reason);
  });

  it('is told from a socket by what the debugger called it, and from every other row', () => {
    expect(streamSendKind(makeStream())).toBe('event-stream');
    expect(streamSendKind(makeSocket())).toBe('socket');
    expect(streamSendKind(makeStream({ resourceType: 'fetch' }))).toBeNull();
    expect(streamSendKind(makeSocket({ issuedByWorker: 'service-worker' }))).toBeNull();
  });
});

describe('the address the page’s object answers to', () => {
  it('is the row’s own where nothing sent it on', () => {
    expect(streamSendAddress(makeSocket())).toBe('wss://live.openheaders.io/orders');
  });

  it('is the first one of a stream that was sent on to another', () => {
    const moved = makeSocket({
      url: 'https://live.openheaders.io/v2/events',
      resourceType: 'eventsource',
      redirectHopCount: 2,
      redirectHops: [
        {
          sourceUrl: 'https://live.openheaders.io/events',
          redirectUrl: 'https://live.openheaders.io/v1/events',
          statusCode: 307,
          timestampMs: 1100,
        },
        {
          sourceUrl: 'https://live.openheaders.io/v1/events',
          redirectUrl: 'https://live.openheaders.io/v2/events',
          statusCode: 307,
          timestampMs: 1200,
        },
      ],
    });
    expect(streamSendAddress(moved)).toBe('https://live.openheaders.io/events');
  });
});

describe('readStreamSendMessage', () => {
  it.each([[{ to: 'server', text: '{"type":"say"}' }], [{ to: 'page', text: '' }]])(
    'takes %j as written',
    (message) => {
      expect(readStreamSendMessage(message)).toEqual(message);
    },
  );

  it('keeps nothing but where it goes and its text', () => {
    expect(
      readStreamSendMessage({ to: 'page', text: 'tick', url: 'wss://elsewhere.openheaders.io', confirmed: true }),
    ).toEqual({
      to: 'page',
      text: 'tick',
    });
  });

  it.each([
    [{ to: 'page', text: '{"total":129.5}', event: { type: 'order', id: '7' } }],
    [{ to: 'page', text: 'tick', event: { type: '', id: '' } }],
  ])('takes an event’s type and id with it: %j', (message) => {
    expect(readStreamSendMessage(message)).toEqual(message);
  });

  it('keeps nothing of an event but its type and its id', () => {
    expect(readStreamSendMessage({ to: 'page', text: 'x', event: { type: 'order', id: '7', retry: 5 } })).toEqual({
      to: 'page',
      text: 'x',
      event: { type: 'order', id: '7' },
    });
  });

  it.each([
    [{ to: 'page', text: 'x', event: null }],
    [{ to: 'page', text: 'x', event: 'order' }],
    [{ to: 'page', text: 'x', event: { type: 'order' } }],
    [{ to: 'page', text: 'x', event: { type: 7, id: '' } }],
    [{ to: 'page', text: 'x', event: { type: 'order\ndata: more', id: '' } }],
    [{ to: 'page', text: 'x', event: { type: 'order', id: '7\r' } }],
    [{ to: 'page', text: 'x', event: { type: 'order', id: '7\u0000' } }],
  ])('reads %j as no message: no line of a stream carries such an event', (value) => {
    expect(readStreamSendMessage(value)).toBeNull();
  });

  it.each([[{ to: 'server', text: 'AP8QSm8=', encoding: 'base64' }], [{ to: 'page', text: '', encoding: 'base64' }]])(
    'takes the bytes of a binary message, spelled in base64: %j',
    (message) => {
      expect(readStreamSendMessage(message)).toEqual(message);
    },
  );

  it.each([
    [{ to: 'server', text: 'AP8QSm8=', encoding: 'hex' }],
    [{ to: 'server', text: 'AP8QSm8', encoding: 'base64' }],
    [{ to: 'server', text: 'AP8Q Sm8=', encoding: 'base64' }],
    [{ to: 'server', text: 'not base64!', encoding: 'base64' }],
    [{ to: 'page', text: 'AP8QSm8=', encoding: 'base64', event: { type: 'order', id: '7' } }],
  ])('reads %j as no message: it spells no bytes a socket could be given', (value) => {
    expect(readStreamSendMessage(value)).toBeNull();
  });

  it.each([
    [null],
    ['{"to":"server","text":"x"}'],
    [{ to: 'everyone', text: 'x' }],
    [{ to: 'server' }],
    [{ to: 'server', text: 12 }],
    [{ text: 'x' }],
  ])('reads %j as no message', (value) => {
    expect(readStreamSendMessage(value)).toBeNull();
  });
});
