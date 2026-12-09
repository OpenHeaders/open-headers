/**
 * Trust at arrival at the browser host's door: one of the extension's
 * own pages changes what this browser holds back of a workspace, and a
 * tab realm reaches none of the four channels.
 *
 * The suite sees the record as the browser's storage has it.
 */

import { wsKeys } from '@openheaders/core/storage';
import { ARRIVAL_TRUST_RPC_TYPES } from '@openheaders/oracle/rpc';
import { setOracleHostHooks } from '@openheaders/oracle/sync';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleGeneralMessage } from '@/background/modules/message-handler';
import type { MessageHandlerContext } from '@/types/browser';
import {
  installBackingStorage,
  installHostStorage,
  readStorage,
  seedStorage,
} from '../../helpers/chrome-storage-backing';

const JOINED = 'ws-joined';
const RECORD_KEY = wsKeys(JOINED).arrivalTrust.key;
const HELD = { workspaceHeld: true, heldCollections: ['col00001'] };

const ctx = {
  isWebSocketConnected: vi.fn(() => false),
  sendViaWebSocket: vi.fn(),
  scheduleUpdate: vi.fn(),
  revalidateTrackedRequests: vi.fn(),
  updateBadgeCallback: vi.fn(),
} as unknown as MessageHandlerContext;

const aTab: chrome.runtime.MessageSender = { url: 'https://openheaders.io/app', tab: { id: 7 } as chrome.tabs.Tab };
const ownPage: chrome.runtime.MessageSender = { url: 'chrome-extension://test-id/workbench.html' };

/** Each of the four, asked in full. */
const ASKED_IN_FULL = ARRIVAL_TRUST_RPC_TYPES.map((type) => ({ type, workspaceId: JOINED, uid: 'col00001' }));

beforeEach(async () => {
  installBackingStorage();
  await installHostStorage();
  seedStorage(RECORD_KEY, HELD);
  setOracleHostHooks({ keepsArrivalTrust: true });
});

afterEach(() => {
  setOracleHostHooks({});
});

describe('the four channels, from a tab realm', () => {
  it.each(ASKED_IN_FULL)('$type is dropped, and the record stands', async (message) => {
    const respond = vi.fn();
    expect(handleGeneralMessage(message, aTab, respond, ctx)).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(respond).not.toHaveBeenCalled();
    expect(readStorage(RECORD_KEY)).toEqual(HELD);
  });
});

describe('the four channels, from one of the extension’s own pages', () => {
  it('trusts the workspace', async () => {
    const respond = vi.fn();
    expect(
      handleGeneralMessage({ type: 'oh.arrivalTrust.trustWorkspace', workspaceId: JOINED }, ownPage, respond, ctx),
    ).toBe(true);
    await vi.waitFor(() => expect(respond).toHaveBeenCalledWith({ success: true }));
    expect(readStorage(RECORD_KEY)).toEqual({ workspaceHeld: false, heldCollections: ['col00001'] });
  });

  it('answers each of the four, each change landing in the record', async () => {
    const afterEachChange = [
      { workspaceHeld: true, heldCollections: [] },
      { workspaceHeld: false, heldCollections: [] },
      { workspaceHeld: false, heldCollections: ['col00001'] },
      { workspaceHeld: true, heldCollections: ['col00001'] },
    ];
    for (const [index, message] of ASKED_IN_FULL.entries()) {
      const respond = vi.fn();
      expect(handleGeneralMessage(message, ownPage, respond, ctx)).toBe(true);
      await vi.waitFor(() => expect(respond).toHaveBeenCalledWith({ success: true }));
      expect(readStorage(RECORD_KEY)).toEqual(afterEachChange[index]);
    }
  });

  it('answers a refusal for a call that names no workspace', async () => {
    const respond = vi.fn();
    handleGeneralMessage({ type: 'oh.arrivalTrust.trustWorkspace' }, ownPage, respond, ctx);
    await vi.waitFor(() => expect(respond).toHaveBeenCalledWith({ success: false, error: 'missing workspaceId' }));
    expect(readStorage(RECORD_KEY)).toEqual(HELD);
  });
});
