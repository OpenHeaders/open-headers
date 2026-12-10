/**
 * `readSentBody` — the ask names a row; the handler hands on the row and
 * nothing else the message carries.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveBackgroundReady } from '@/background/bootstrap/background-ready';
import { navigationHandlers } from '@/background/modules/message-handler/handlers/navigation';
import { __resetReadSentBodyForTests, registerReadSentBody } from '@/background/modules/net/sent-body';
import type { ReadSentBody } from '@/background/sent-body/read-sent-body';
import type { MessageHandlerContext } from '@/types/browser';

function dispatch(message: Record<string, unknown>): Promise<unknown> {
  return new Promise((resolve) => {
    navigationHandlers.readSentBody({
      message: { type: 'readSentBody', ...message },
      sender: {},
      respond: resolve,
      ctx: {} as MessageHandlerContext,
    });
  });
}

const HELD = { ok: true, body: { content: 'hello', encoding: '' } } as const;

afterEach(() => {
  __resetReadSentBodyForTests();
});

describe('readSentBody handler', () => {
  it('hands the row to the reader and answers what it answers', async () => {
    const reader = vi.fn<ReadSentBody>(async () => HELD);
    registerReadSentBody(reader);
    resolveBackgroundReady();
    await expect(dispatch({ tabId: 7, requestId: 'r1' })).resolves.toEqual(HELD);
    expect(reader).toHaveBeenCalledExactlyOnceWith(7, 'r1');
  });

  it('hands on nothing but the row: an address or an id of the debugger in the ask goes nowhere', async () => {
    const reader = vi.fn<ReadSentBody>(async () => HELD);
    registerReadSentBody(reader);
    resolveBackgroundReady();
    await dispatch({ tabId: 7, requestId: 'r1', url: 'https://elsewhere.openheaders.io/', rawRequestId: '1234.5' });
    expect(reader).toHaveBeenCalledExactlyOnceWith(7, 'r1');
  });

  it.each([
    [{ tabId: -1, requestId: 'r1' }],
    [{ tabId: '7', requestId: 'r1' }],
    [{ requestId: 'r1' }],
    [{ tabId: 7 }],
    [{ tabId: 7, requestId: '' }],
    [{ tabId: 7, requestId: 12 }],
  ])('answers %j as no request it knows, without reaching the reader', async (message) => {
    const reader = vi.fn<ReadSentBody>(async () => HELD);
    registerReadSentBody(reader);
    await expect(dispatch(message)).resolves.toEqual({ ok: false, reason: 'unknown-request' });
    expect(reader).not.toHaveBeenCalled();
  });

  it('answers unavailable where no reader was registered', async () => {
    resolveBackgroundReady();
    await expect(dispatch({ tabId: 7, requestId: 'r1' })).resolves.toEqual({ ok: false, reason: 'unavailable' });
  });

  it('answers unavailable where the reader throws', async () => {
    registerReadSentBody(
      vi.fn<ReadSentBody>(async () => {
        throw new Error('boom');
      }),
    );
    resolveBackgroundReady();
    await expect(dispatch({ tabId: 7, requestId: 'r1' })).resolves.toEqual({ ok: false, reason: 'unavailable' });
  });
});
