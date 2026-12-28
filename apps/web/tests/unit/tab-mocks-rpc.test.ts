/**
 * The web tab's own mock calls — the tab's seam into the shared mock
 * route (the mocks plan — handed over at Start): the tab owns exactly
 * the ten mock channels; a call leaves as one delegated frame up the
 * tab's one wire and the serving daemon's answer comes back as the
 * route's; no frame leaves while the wire is not past its welcome,
 * where the daemon stated no address for its mocks, or over the limit
 * the daemon stated; the wire's own failures read as a place that could
 * not be reached and the daemon's refusal in its own words; the two
 * frames the daemon tells its peers reach the tab's surfaces.
 */

import { resetBackendMockAddresses, setBackendMocksAddress } from '@openheaders/core/backends';
import { setHostLogger } from '@openheaders/core/logger';
import {
  DEFAULT_MAX_FRAME_BYTES,
  DELEGATED_MOCK_CALLS_CHANGED_FRAME,
  DELEGATED_MOCKS_CHANGED_FRAME,
} from '@openheaders/core/protocol';
import { setHostStorage } from '@openheaders/core/storage';
import { MOCK_RPC_TYPES } from '@openheaders/oracle/live/mock-route/route';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryHostStorage } from '@/host/memory-host-storage';
import {
  dispatchTabMocksRpc,
  handleIncomingMockFrame,
  isTabMocksChannel,
  setTabMockWireLink,
} from '@/host/tab-mocks-rpc';
import { WEB_DAEMON_BACKEND_ID } from '@/host/web-backend-id';
import { subscribeLocal } from '@/host/web-broadcast';
import { handleWireRpcResponseFrame, setWireRpcSender } from '@/host/wire-rpc';

const ADDRESS = 'https://mocks.openheaders.io';
const LIST = { type: 'listRunningMocks', workspaceId: 'ws-1' };

describe('tab-mocks-rpc', () => {
  let sent: Record<string, unknown>[];
  let wireUp: boolean;
  let maxFrameBytes: number;

  beforeAll(() => {
    setHostLogger({ error() {}, warn() {}, info() {}, debug() {} });
  });

  beforeEach(async () => {
    vi.useFakeTimers();
    setHostStorage(new MemoryHostStorage());
    await resetBackendMockAddresses();
    await setBackendMocksAddress(WEB_DAEMON_BACKEND_ID, { address: ADDRESS });
    sent = [];
    wireUp = true;
    maxFrameBytes = DEFAULT_MAX_FRAME_BYTES;
    setWireRpcSender((frame) => {
      sent.push(frame);
      return true;
    });
    setTabMockWireLink({ connected: () => wireUp, maxFrameBytes: () => maxFrameBytes });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('owns exactly the ten mock channels', () => {
    expect(MOCK_RPC_TYPES).toHaveLength(10);
    for (const type of MOCK_RPC_TYPES) expect(isTabMocksChannel(type)).toBe(true);
    expect(isTabMocksChannel('executeRequest')).toBe(false);
    expect(isTabMocksChannel('delegateMockList')).toBe(false);
  });

  it('a call leaves as one delegated frame up the tab’s wire, and the daemon’s answer is the route’s', async () => {
    const call = dispatchTabMocksRpc('listRunningMocks', LIST);
    await vi.advanceTimersByTimeAsync(0);
    expect(sent).toEqual([{ type: 'delegateMockList', workspaceId: 'ws-1' }]);
    expect(handleWireRpcResponseFrame({ type: 'delegateMockList:response', payload: { mocks: [] } })).toBe(true);
    await expect(call).resolves.toEqual({ mocks: [] });
  });

  it('no frame leaves while the wire is not past its welcome', async () => {
    wireUp = false;
    await expect(dispatchTabMocksRpc('listRunningMocks', LIST)).resolves.toEqual({
      mocks: [],
      refused: { reason: 'place-unreachable' },
    });
    await expect(
      dispatchTabMocksRpc('stopMock', { type: 'stopMock', workspaceId: 'ws-1', mockUid: 'm-1' }),
    ).resolves.toEqual({ success: false, reason: 'place-unreachable' });
    expect(sent).toEqual([]);
  });

  it('no frame leaves where the daemon stated no address for its mocks, or said nothing of them', async () => {
    await setBackendMocksAddress(WEB_DAEMON_BACKEND_ID, { address: null });
    await expect(dispatchTabMocksRpc('listRunningMocks', LIST)).resolves.toEqual({
      mocks: [],
      refused: { reason: 'no-place' },
    });
    await setBackendMocksAddress(WEB_DAEMON_BACKEND_ID, null);
    await expect(
      dispatchTabMocksRpc('stopMock', { type: 'stopMock', workspaceId: 'ws-1', mockUid: 'm-1' }),
    ).resolves.toEqual({ success: false, reason: 'no-place' });
    expect(sent).toEqual([]);
  });

  it('a frame over the limit the daemon stated never leaves, and both sizes are told', async () => {
    maxFrameBytes = 16;
    const answer = await dispatchTabMocksRpc('listRunningMocks', LIST);
    expect(answer).toEqual({
      mocks: [],
      refused: {
        reason: 'too-large',
        bytes: JSON.stringify({ type: 'delegateMockList', workspaceId: 'ws-1' }).length,
        maxBytes: 16,
      },
    });
    expect(sent).toEqual([]);
  });

  it('a wire that would not send, or a daemon that never answered, is a place that could not be reached', async () => {
    setWireRpcSender(() => false);
    await expect(dispatchTabMocksRpc('listRunningMocks', LIST)).resolves.toMatchObject({
      refused: { reason: 'place-unreachable' },
    });

    setWireRpcSender(() => true);
    const unanswered = dispatchTabMocksRpc('listRunningMocks', LIST);
    await vi.advanceTimersByTimeAsync(15_000);
    await expect(unanswered).resolves.toMatchObject({ refused: { reason: 'place-unreachable' } });
  });

  it('the daemon’s refusal is told in its own words', async () => {
    const call = dispatchTabMocksRpc('stopMock', { type: 'stopMock', workspaceId: 'ws-1', mockUid: 'm-1' });
    await vi.advanceTimersByTimeAsync(0);
    expect(sent).toEqual([{ type: 'delegateMockStop', workspaceId: 'ws-1', mockUid: 'm-1' }]);
    handleWireRpcResponseFrame({ type: 'delegateMockStop:response', __error: 'workspace:write required' });
    await expect(call).resolves.toEqual({
      success: false,
      reason: 'place-refused',
      error: 'workspace:write required',
    });
  });

  it('passes on what the daemon tells its peers: what runs changed, and a mock took calls', () => {
    const changed = vi.fn();
    const calls = vi.fn();
    const stops = [subscribeLocal('runningMocksChanged', changed), subscribeLocal('mockCallsChanged', calls)];
    const tick = { workspaceId: 'ws-1', mockUid: 'm-1', startedAt: 1_700_000_000_000, latestSeq: 4 };

    expect(handleIncomingMockFrame({ type: DELEGATED_MOCKS_CHANGED_FRAME, payload: {} })).toBe(true);
    expect(handleIncomingMockFrame({ type: DELEGATED_MOCK_CALLS_CHANGED_FRAME, payload: tick })).toBe(true);
    // A calls frame that names no mock is the tab's to drop, never another handler's.
    expect(handleIncomingMockFrame({ type: DELEGATED_MOCK_CALLS_CHANGED_FRAME, payload: { latestSeq: 4 } })).toBe(true);
    expect(handleIncomingMockFrame({ type: 'requestStreamEvent', payload: {} })).toBe(false);
    expect(handleIncomingMockFrame(null)).toBe(false);

    expect(changed).toHaveBeenCalledTimes(1);
    expect(calls).toHaveBeenCalledTimes(1);
    expect(calls).toHaveBeenCalledWith(tick);
    for (const stop of stops) stop();
  });
});
