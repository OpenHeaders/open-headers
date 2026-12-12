/**
 * `readRequestToEdit` and `sendEditedRequest` — each ask names a row; the
 * send carries a request changed by hand, handed on only where it reads as
 * one, with a plain yes and nothing else the message carries.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveBackgroundReady } from '@/background/bootstrap/background-ready';
import { navigationHandlers } from '@/background/modules/message-handler/handlers/navigation';
import { __resetEditAndSendForTests, registerEditAndSend } from '@/background/modules/net/edit-and-send';
import type { EditAndSend } from '@/background/send-again/edit-and-send';
import type { MessageHandlerContext } from '@/types/browser';

type Ask = 'readRequestToEdit' | 'sendEditedRequest';

function dispatch(type: Ask, message: Record<string, unknown>): Promise<unknown> {
  return new Promise((resolve) => {
    navigationHandlers[type]?.({
      message: { type, ...message },
      sender: {},
      respond: resolve,
      ctx: {} as MessageHandlerContext,
    });
  });
}

const FIRST = {
  url: 'https://api.openheaders.io/v2/orders',
  method: 'GET',
  headers: [],
  body: null,
  credentials: 'same-origin',
} as const;

const CHANGED = {
  url: 'https://api.openheaders.io/v2/orders?state=closed',
  method: 'POST',
  headers: [['X-App', '2']],
  body: { content: '{"total":0}', encoding: '' },
};

/** How the sender says a send went, with the address it went to. */
const SENT = { ok: true, status: 201, url: CHANGED.url } as const;

function register() {
  const acts = {
    read: vi.fn<EditAndSend['read']>(async () => ({ ok: true, request: FIRST })),
    send: vi.fn<EditAndSend['send']>(async () => SENT),
  };
  registerEditAndSend(acts);
  return acts;
}

const turnEnds = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

afterEach(() => {
  __resetEditAndSendForTests();
});

const NO_ROW: [Record<string, unknown>][] = [
  [{ tabId: -1, requestId: 'r1' }],
  [{ tabId: '7', requestId: 'r1' }],
  [{ requestId: 'r1' }],
  [{ tabId: 7 }],
  [{ tabId: 7, requestId: '' }],
  [{ tabId: 7, requestId: 12 }],
];

describe('readRequestToEdit handler', () => {
  // First: the barrier is one promise for the file, open from the second case on.
  it('both asks, reaching a background still starting, wait for it and then reach the acts', async () => {
    const answers: unknown[] = [];
    const answered = (answer: unknown) => answers.push(answer);
    void dispatch('readRequestToEdit', { tabId: 7, requestId: 'r1' }).then(answered);
    void dispatch('sendEditedRequest', { tabId: 7, requestId: 'r1', request: CHANGED, confirmed: true }).then(answered);
    await turnEnds();
    expect(answers).toEqual([]);

    const acts = register();
    resolveBackgroundReady();
    await turnEnds();

    expect(acts.read).toHaveBeenCalledExactlyOnceWith(7, 'r1');
    expect(acts.send).toHaveBeenCalledExactlyOnceWith(7, 'r1', CHANGED, true);
    expect(answers).toEqual([{ ok: true, request: FIRST }, SENT]);
  });

  it('hands the row to the reader and answers what it answers', async () => {
    const acts = register();
    resolveBackgroundReady();
    await expect(dispatch('readRequestToEdit', { tabId: 7, requestId: 'r1' })).resolves.toEqual({
      ok: true,
      request: FIRST,
    });
    expect(acts.read).toHaveBeenCalledExactlyOnceWith(7, 'r1');
  });

  it.each(NO_ROW)('answers %j as no request it knows, without reaching the reader', async (message) => {
    const acts = register();
    await expect(dispatch('readRequestToEdit', message)).resolves.toEqual({ ok: false, reason: 'unknown-request' });
    expect(acts.read).not.toHaveBeenCalled();
  });

  it('answers unavailable where nothing was registered', async () => {
    resolveBackgroundReady();
    await expect(dispatch('readRequestToEdit', { tabId: 7, requestId: 'r1' })).resolves.toEqual({
      ok: false,
      reason: 'unavailable',
    });
  });

  it('answers unavailable where the reader throws', async () => {
    registerEditAndSend({
      read: vi.fn<EditAndSend['read']>(async () => {
        throw new Error('boom');
      }),
      send: vi.fn<EditAndSend['send']>(),
    });
    resolveBackgroundReady();
    await expect(dispatch('readRequestToEdit', { tabId: 7, requestId: 'r1' })).resolves.toEqual({
      ok: false,
      reason: 'unavailable',
    });
  });
});

describe('sendEditedRequest handler', () => {
  it('hands the row and the request as changed to the sender, and answers what it answers', async () => {
    const acts = register();
    resolveBackgroundReady();
    await expect(
      dispatch('sendEditedRequest', { tabId: 7, requestId: 'r1', request: CHANGED, confirmed: true }),
    ).resolves.toEqual(SENT);
    expect(acts.send).toHaveBeenCalledExactlyOnceWith(7, 'r1', CHANGED, true);
  });

  it('hands on nothing the request does not hold: a document or a say on cookies in the ask goes nowhere', async () => {
    const acts = register();
    resolveBackgroundReady();
    await dispatch('sendEditedRequest', {
      tabId: 7,
      requestId: 'r1',
      documentId: 'DOC-ELSEWHERE',
      request: { ...CHANGED, credentials: 'include', documentId: 'DOC-ELSEWHERE' },
    });
    expect(acts.send).toHaveBeenCalledExactlyOnceWith(7, 'r1', CHANGED, false);
  });

  it.each([
    [true, true],
    ['true', false],
    [1, false],
    [undefined, false],
  ])('reads confirmed %j as %j', async (confirmed, read) => {
    const acts = register();
    resolveBackgroundReady();
    await dispatch('sendEditedRequest', { tabId: 7, requestId: 'r1', request: CHANGED, confirmed });
    expect(acts.send).toHaveBeenCalledWith(7, 'r1', CHANGED, read);
  });

  it.each(NO_ROW)('answers %j as no request it knows, without reaching the sender', async (message) => {
    const acts = register();
    await expect(dispatch('sendEditedRequest', { ...message, request: CHANGED })).resolves.toEqual({
      ok: false,
      reason: 'unknown-request',
    });
    expect(acts.send).not.toHaveBeenCalled();
  });

  it.each([
    [undefined],
    ['https://api.openheaders.io/v2/orders'],
    [{ url: 'https://api.openheaders.io/v2/orders', method: 'GET' }],
    [{ ...CHANGED, headers: { 'X-App': '2' } }],
    [{ ...CHANGED, body: 'a text' }],
  ])('answers a request of %j as one that cannot be sent, without reaching the sender', async (request) => {
    const acts = register();
    await expect(
      dispatch('sendEditedRequest', { tabId: 7, requestId: 'r1', request, confirmed: true }),
    ).resolves.toEqual({ ok: false, reason: 'edit-not-sendable' });
    expect(acts.send).not.toHaveBeenCalled();
  });

  it('answers unavailable where nothing was registered', async () => {
    resolveBackgroundReady();
    await expect(dispatch('sendEditedRequest', { tabId: 7, requestId: 'r1', request: CHANGED })).resolves.toEqual({
      ok: false,
      reason: 'unavailable',
    });
  });

  it('answers unavailable where the sender throws', async () => {
    registerEditAndSend({
      read: vi.fn<EditAndSend['read']>(),
      send: vi.fn<EditAndSend['send']>(async () => {
        throw new Error('boom');
      }),
    });
    resolveBackgroundReady();
    await expect(dispatch('sendEditedRequest', { tabId: 7, requestId: 'r1', request: CHANGED })).resolves.toEqual({
      ok: false,
      reason: 'unavailable',
    });
  });
});
