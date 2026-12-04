/**
 * The SW message router's script traffic, from the offscreen document's
 * rooms: a script's `oh.*` call is answered with the servicing's
 * response, a call the host failed under with no answer and none of the
 * failure's words, a fault is noted in the log and answered nothing —
 * and none of it is reachable from a tab realm.
 */

import type { ScriptHostRequest, ScriptHostResponse } from '@openheaders/core/scripts';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  answer: vi.fn(async (_request: unknown): Promise<unknown> => ({})),
  noteFault: vi.fn((_detail: string): void => undefined),
}));

vi.mock('@/background/modules/offscreen-host', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  answerRoomCall: (request: unknown) => h.answer(request),
  noteRoomFault: (detail: string) => h.noteFault(detail),
}));

import { handleGeneralMessage } from '@/background/modules/message-handler';
import type { MessageHandlerContext } from '@/types/browser';

const ctx: MessageHandlerContext = {
  isWebSocketConnected: () => false,
  sendViaWebSocket: () => false,
  scheduleUpdate: () => {},
  revalidateTrackedRequests: async () => {},
  updateBadgeCallback: () => {},
};

const offscreenDocument: chrome.runtime.MessageSender = { url: 'chrome-extension://test-id/offscreen.html' };
const aTab: chrome.runtime.MessageSender = { url: 'https://openheaders.io/app' };

const request: ScriptHostRequest = { executionId: 'exec-1', rpcId: 'rpc-1', op: 'variables.get', name: 'region' };
const call = { target: 'background', type: 'script.host-request', request };

beforeEach(() => {
  h.answer.mockReset();
  h.noteFault.mockReset();
});

describe("the SW router — a script's call from the document's rooms", () => {
  it("answers it with the servicing's response, and keeps the channel open for it", async () => {
    const response: ScriptHostResponse = { executionId: 'exec-1', rpcId: 'rpc-1', ok: true, value: 'eu' };
    h.answer.mockResolvedValue(response);
    const respond = vi.fn();
    expect(handleGeneralMessage(call, offscreenDocument, respond, ctx)).toBe(true);
    await vi.waitFor(() => expect(respond).toHaveBeenCalledOnce());
    expect(respond).toHaveBeenCalledWith({ answered: true, response });
    expect(h.answer).toHaveBeenCalledWith(request);
  });

  it('answers a refusal the host means as the answer it is', async () => {
    const refusal: ScriptHostResponse = {
      executionId: 'exec-1',
      rpcId: 'rpc-1',
      ok: false,
      error: 'oh.variables.set: empty variable name',
    };
    h.answer.mockResolvedValue(refusal);
    const respond = vi.fn();
    handleGeneralMessage(call, offscreenDocument, respond, ctx);
    await vi.waitFor(() => expect(respond).toHaveBeenCalledWith({ answered: true, response: refusal }));
  });

  it("answers a call the host failed under as not answered, with none of the failure's words", async () => {
    h.answer.mockRejectedValue(new Error('the workspace database connection is closing'));
    const respond = vi.fn();
    expect(handleGeneralMessage(call, offscreenDocument, respond, ctx)).toBe(true);
    await vi.waitFor(() => expect(respond).toHaveBeenCalledOnce());
    expect(respond).toHaveBeenCalledWith({ answered: false });
  });

  it('never reaches the servicing from a tab realm', () => {
    const respond = vi.fn();
    expect(handleGeneralMessage(call, aTab, respond, ctx)).toBe(false);
    expect(h.answer).not.toHaveBeenCalled();
    expect(respond).not.toHaveBeenCalled();
  });
});

describe("the SW router — a fault on the host's side of a room's wall", () => {
  const fault = { target: 'background', type: 'script.fault', detail: "the room's worker failed: out of memory" };

  it('notes it in the log and answers nothing', () => {
    const respond = vi.fn();
    expect(handleGeneralMessage(fault, offscreenDocument, respond, ctx)).toBe(false);
    expect(h.noteFault).toHaveBeenCalledWith("the room's worker failed: out of memory");
    expect(respond).not.toHaveBeenCalled();
  });

  it('notes nothing a tab realm sent', () => {
    handleGeneralMessage(fault, aTab, vi.fn(), ctx);
    expect(h.noteFault).not.toHaveBeenCalled();
  });
});
