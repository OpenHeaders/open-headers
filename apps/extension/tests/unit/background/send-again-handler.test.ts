/**
 * `sendRequestAgain` — the ask names a row; the handler hands on the row
 * and a plain yes, and nothing else the message carries.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveBackgroundReady } from '@/background/bootstrap/background-ready';
import { navigationHandlers } from '@/background/modules/message-handler/handlers/navigation';
import { __resetSendAgainForTests, registerSendAgain } from '@/background/modules/net/send-again';
import type { SendAgain } from '@/background/send-again/send-again';
import type { MessageHandlerContext } from '@/types/browser';

function dispatch(message: Record<string, unknown>): Promise<unknown> {
  return new Promise((resolve) => {
    navigationHandlers.sendRequestAgain({
      message: { type: 'sendRequestAgain', ...message },
      sender: {},
      respond: resolve,
      ctx: {} as MessageHandlerContext,
    });
  });
}

const turnEnds = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

afterEach(() => {
  __resetSendAgainForTests();
});

describe('sendRequestAgain handler', () => {
  // First: the barrier is one promise for the file, open from the second case on.
  it('an ask that reaches a background still starting waits for it, then reaches the sender', async () => {
    const answers: unknown[] = [];
    void dispatch({ tabId: 7, requestId: 'r1', confirmed: true }).then((answer) => answers.push(answer));
    await turnEnds();
    expect(answers).toEqual([]);

    const sender = vi.fn<SendAgain>(async () => ({ ok: true, status: 200 }));
    registerSendAgain(sender);
    resolveBackgroundReady();
    await turnEnds();

    expect(sender).toHaveBeenCalledExactlyOnceWith(7, 'r1', true);
    expect(answers).toEqual([{ ok: true, status: 200 }]);
  });

  it('hands the row to the sender and answers what it answers', async () => {
    const sender = vi.fn<SendAgain>(async () => ({ ok: true, status: 200 }));
    registerSendAgain(sender);
    resolveBackgroundReady();
    await expect(dispatch({ tabId: 7, requestId: 'r1' })).resolves.toEqual({ ok: true, status: 200 });
    expect(sender).toHaveBeenCalledExactlyOnceWith(7, 'r1', false);
  });

  it('hands on nothing but the row: an address, a method or a body in the ask goes nowhere', async () => {
    const sender = vi.fn<SendAgain>(async () => ({ ok: true, status: 200 }));
    registerSendAgain(sender);
    resolveBackgroundReady();
    await dispatch({
      tabId: 7,
      requestId: 'r1',
      url: 'https://elsewhere.openheaders.io/delete',
      method: 'DELETE',
      body: '{}',
      headers: [['Cookie', 'sid=1']],
    });
    expect(sender).toHaveBeenCalledExactlyOnceWith(7, 'r1', false);
  });

  it.each([
    [true, true],
    ['true', false],
    [1, false],
    [undefined, false],
  ])('reads confirmed %j as %j', async (confirmed, read) => {
    const sender = vi.fn<SendAgain>(async () => ({ ok: false, reason: 'needs-asking' }));
    registerSendAgain(sender);
    resolveBackgroundReady();
    await dispatch({ tabId: 7, requestId: 'r1', confirmed });
    expect(sender).toHaveBeenCalledWith(7, 'r1', read);
  });

  it.each([
    [{ tabId: -1, requestId: 'r1' }],
    [{ tabId: '7', requestId: 'r1' }],
    [{ requestId: 'r1' }],
    [{ tabId: 7 }],
    [{ tabId: 7, requestId: '' }],
    [{ tabId: 7, requestId: 12 }],
  ])('answers %j as no request it knows, without reaching the sender', async (message) => {
    const sender = vi.fn<SendAgain>(async () => ({ ok: true, status: 200 }));
    registerSendAgain(sender);
    await expect(dispatch(message)).resolves.toEqual({ ok: false, reason: 'unknown-request' });
    expect(sender).not.toHaveBeenCalled();
  });

  it('answers unavailable where no sender was registered', async () => {
    resolveBackgroundReady();
    await expect(dispatch({ tabId: 7, requestId: 'r1' })).resolves.toEqual({ ok: false, reason: 'unavailable' });
  });

  it('answers unavailable where the sender throws', async () => {
    registerSendAgain(
      vi.fn<SendAgain>(async () => {
        throw new Error('boom');
      }),
    );
    resolveBackgroundReady();
    await expect(dispatch({ tabId: 7, requestId: 'r1' })).resolves.toEqual({ ok: false, reason: 'unavailable' });
  });
});
