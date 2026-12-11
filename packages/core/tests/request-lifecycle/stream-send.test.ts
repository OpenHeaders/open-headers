import { describe, expect, it } from 'vitest';

import { judgeStreamSend, type RequestLifecycle, readStreamSendMessage } from '../../src/request-lifecycle';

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

  it.each(['fetch', 'eventsource', 'document'])('refuses a %s row: it is no socket', (resourceType) => {
    expect(judgeStreamSend(makeSocket({ resourceType }))).toBe('not-a-socket');
  });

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
