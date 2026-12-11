/**
 * Send message — the fixed functions as the page runs them.
 *
 * Each reaches the page as its own source text, so the cases run it from
 * that text: nothing of its module may be needed to find a socket or to act
 * on one.
 */

import {
  SOCKET_SEND_FUNCTIONS,
  type SocketActConfig,
  type SocketActOutcome,
} from '@openheaders/rule-engine/content-scripts';
import { afterEach, describe, expect, it, vi } from 'vitest';

const ADDRESS = 'wss://live.openheaders.io/orders';

/** A function as the debugger hands it over: made again from its text, called on what the debugger names. */
function fromText<Args extends unknown[], Result>(text: string): (on: unknown, ...args: Args) => Result {
  const made = new Function(`return (${text})`)() as (...args: Args) => Result;
  return (on, ...args) => made.apply(on, args);
}

const prototypeOf = fromText<[], unknown>(SOCKET_SEND_FUNCTIONS.prototype);
const openCount = fromText<[string], number>(SOCKET_SEND_FUNCTIONS.openCount);
const openOne = fromText<[string], unknown>(SOCKET_SEND_FUNCTIONS.openOne);
const act = fromText<[SocketActConfig], SocketActOutcome>(SOCKET_SEND_FUNCTIONS.act);

const socket = (url: string, readyState: number) => ({ url, readyState });

/** One that throws when read: the page may have put anything on what it made. */
const unreadable = () =>
  Object.defineProperty({}, 'url', {
    get() {
      throw new Error('not yours');
    },
  });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the prototype a world’s sockets have', () => {
  it('is the one of the world’s own WebSocket', () => {
    expect(prototypeOf(undefined)).toBe(WebSocket.prototype);
  });

  it('is nothing where the world has no WebSocket', () => {
    vi.stubGlobal('WebSocket', undefined);
    expect(prototypeOf(undefined)).toBeUndefined();
  });
});

describe('the sockets that stand open at an address', () => {
  const closed = socket(ADDRESS, 3);
  const open = socket(ADDRESS, 1);
  const elsewhere = socket('wss://live.openheaders.io/prices', 1);

  it('counts those at the address that are open, and no other', () => {
    expect(openCount([closed, open, elsewhere, socket(ADDRESS, 0), socket(ADDRESS, 2)], ADDRESS)).toBe(1);
    expect(openCount([open, socket(ADDRESS, 1)], ADDRESS)).toBe(2);
    expect(openCount([closed, elsewhere], ADDRESS)).toBe(0);
    expect(openCount([], ADDRESS)).toBe(0);
  });

  it('counts nothing for one that cannot be read, and goes on', () => {
    expect(openCount([unreadable(), null, undefined, open], ADDRESS)).toBe(1);
  });

  it('hands back the open one at the address itself', () => {
    expect(openOne([closed, elsewhere, open], ADDRESS)).toBe(open);
    expect(openOne([unreadable(), open], ADDRESS)).toBe(open);
  });

  it('hands back nothing where none is open there', () => {
    expect(openOne([closed, elsewhere], ADDRESS)).toBeUndefined();
  });
});

describe('the act on one socket', () => {
  function makeSocket(over: Partial<{ url: string; readyState: number }> = {}) {
    const heard: MessageEvent[] = [];
    const target = new EventTarget();
    target.addEventListener('message', (event) => heard.push(event as MessageEvent));
    const send = vi.fn<(data: string) => void>();
    const one = Object.assign(target, { url: ADDRESS, readyState: 1, send, ...over });
    return { one, send, heard };
  }

  it('has the socket send a message for the server, and hands the page nothing', () => {
    const { one, send, heard } = makeSocket();
    expect(act(one, { url: ADDRESS, to: 'server', text: '{"type":"say","by":"John Doe"}' })).toEqual({ done: true });
    expect(send).toHaveBeenCalledExactlyOnceWith('{"type":"say","by":"John Doe"}');
    expect(heard).toEqual([]);
  });

  it('hands the page a message of the socket, with the socket’s origin, and sends nothing', () => {
    const { one, send, heard } = makeSocket();
    expect(act(one, { url: ADDRESS, to: 'page', text: '{"type":"tick"}' })).toEqual({ done: true });
    expect(send).not.toHaveBeenCalled();
    expect(heard).toHaveLength(1);
    expect(heard[0]?.type).toBe('message');
    expect(heard[0]?.data).toBe('{"type":"tick"}');
    expect(heard[0]?.origin).toBe('wss://live.openheaders.io');
  });

  it.each([
    ['a socket that has closed since it was found', { readyState: 3 }],
    ['a socket that is closing', { readyState: 2 }],
    ['a socket at another address', { url: 'wss://live.openheaders.io/prices' }],
  ])('does nothing on %s', (_what, over) => {
    const { one, send, heard } = makeSocket(over);
    expect(act(one, { url: ADDRESS, to: 'server', text: 'x' })).toEqual({ done: false });
    expect(act(one, { url: ADDRESS, to: 'page', text: 'x' })).toEqual({ done: false });
    expect(send).not.toHaveBeenCalled();
    expect(heard).toEqual([]);
  });

  it('answers not done where the page’s own send throws', () => {
    const { one } = makeSocket();
    one.send.mockImplementation(() => {
      throw new Error('the page says no');
    });
    expect(act(one, { url: ADDRESS, to: 'server', text: 'x' })).toEqual({ done: false });
  });

  it('answers not done for a stand-in that can be handed no message', () => {
    const standIn = { url: ADDRESS, readyState: 1, send: vi.fn() };
    expect(act(standIn, { url: ADDRESS, to: 'page', text: 'x' })).toEqual({ done: false });
    expect(act(standIn, { url: ADDRESS, to: 'server', text: 'x' })).toEqual({ done: true });
    expect(standIn.send).toHaveBeenCalledExactlyOnceWith('x');
  });
});
