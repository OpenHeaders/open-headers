/**
 * `sendStreamMessage` — the ask names a row and carries a message; the
 * handler hands on the row, the message read as a stranger's word, and a
 * plain yes.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveBackgroundReady } from '@/background/bootstrap/background-ready';
import { navigationHandlers } from '@/background/modules/message-handler/handlers/navigation';
import { __resetStreamSendForTests, registerStreamSend } from '@/background/modules/net/stream-send';
import type { StreamSend } from '@/background/stream-send/stream-send';
import type { MessageHandlerContext } from '@/types/browser';

function dispatch(message: Record<string, unknown>): Promise<unknown> {
  return new Promise((resolve) => {
    navigationHandlers.sendStreamMessage({
      message: { type: 'sendStreamMessage', ...message },
      sender: {},
      respond: resolve,
      ctx: {} as MessageHandlerContext,
    });
  });
}

const SAY = { to: 'server', text: '{"type":"say","by":"John Doe"}' };

const turnEnds = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

afterEach(() => {
  __resetStreamSendForTests();
});

describe('sendStreamMessage handler', () => {
  // First: the barrier is one promise for the file, open from the second case on.
  it('an ask that reaches a background still starting waits for it, then reaches the sender', async () => {
    const answers: unknown[] = [];
    void dispatch({ tabId: 7, requestId: 'page::41.2', message: SAY, confirmed: true }).then((answer) =>
      answers.push(answer),
    );
    await turnEnds();
    expect(answers).toEqual([]);

    const sender = vi.fn<StreamSend>(async () => ({ ok: true }));
    registerStreamSend(sender);
    resolveBackgroundReady();
    await turnEnds();

    expect(sender).toHaveBeenCalledExactlyOnceWith(7, 'page::41.2', SAY, true);
    expect(answers).toEqual([{ ok: true }]);
  });

  it('hands the row and the message to the sender and answers what it answers', async () => {
    const sender = vi.fn<StreamSend>(async () => ({ ok: true }));
    registerStreamSend(sender);
    resolveBackgroundReady();
    await expect(dispatch({ tabId: 7, requestId: 'page::41.2', message: SAY, confirmed: true })).resolves.toEqual({
      ok: true,
    });
    expect(sender).toHaveBeenCalledExactlyOnceWith(7, 'page::41.2', SAY, true);
  });

  it('hands on nothing of the message but where it goes and its text', async () => {
    const sender = vi.fn<StreamSend>(async () => ({ ok: true }));
    registerStreamSend(sender);
    resolveBackgroundReady();
    await dispatch({
      tabId: 7,
      requestId: 'page::41.2',
      message: { to: 'page', text: 'tick', url: 'wss://elsewhere.openheaders.io/live' },
      url: 'wss://elsewhere.openheaders.io/live',
    });
    expect(sender).toHaveBeenCalledExactlyOnceWith(7, 'page::41.2', { to: 'page', text: 'tick' }, false);
  });

  it.each([
    [true, true],
    ['true', false],
    [1, false],
    [undefined, false],
  ])('reads confirmed %j as %j', async (confirmed, read) => {
    const sender = vi.fn<StreamSend>(async () => ({ ok: false, reason: 'needs-asking' }));
    registerStreamSend(sender);
    resolveBackgroundReady();
    await dispatch({ tabId: 7, requestId: 'page::41.2', message: SAY, confirmed });
    expect(sender).toHaveBeenCalledWith(7, 'page::41.2', SAY, read);
  });

  it.each([
    [{ tabId: -1, requestId: 'r1', message: SAY }],
    [{ tabId: '7', requestId: 'r1', message: SAY }],
    [{ requestId: 'r1', message: SAY }],
    [{ tabId: 7, message: SAY }],
    [{ tabId: 7, requestId: '', message: SAY }],
  ])('answers %j as no request it knows, without reaching the sender', async (message) => {
    const sender = vi.fn<StreamSend>(async () => ({ ok: true }));
    registerStreamSend(sender);
    await expect(dispatch(message)).resolves.toEqual({ ok: false, reason: 'unknown-request' });
    expect(sender).not.toHaveBeenCalled();
  });

  it.each([[undefined], ['{"type":"say"}'], [{ to: 'everyone', text: 'x' }], [{ to: 'server', text: 12 }]])(
    'answers a message of %j as nothing it can pass on, without reaching the sender',
    async (message) => {
      const sender = vi.fn<StreamSend>(async () => ({ ok: true }));
      registerStreamSend(sender);
      await expect(dispatch({ tabId: 7, requestId: 'page::41.2', message })).resolves.toEqual({
        ok: false,
        reason: 'unavailable',
      });
      expect(sender).not.toHaveBeenCalled();
    },
  );

  it('answers unavailable where no sender was registered', async () => {
    resolveBackgroundReady();
    await expect(dispatch({ tabId: 7, requestId: 'page::41.2', message: SAY })).resolves.toEqual({
      ok: false,
      reason: 'unavailable',
    });
  });

  it('answers unavailable where the sender throws', async () => {
    registerStreamSend(
      vi.fn<StreamSend>(async () => {
        throw new Error('boom');
      }),
    );
    resolveBackgroundReady();
    await expect(dispatch({ tabId: 7, requestId: 'page::41.2', message: SAY })).resolves.toEqual({
      ok: false,
      reason: 'unavailable',
    });
  });
});
