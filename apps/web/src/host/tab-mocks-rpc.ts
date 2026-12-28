/**
 * The web tab's own mock calls — the `tab-requests-rpc.ts` sibling for
 * the ten calls a mock's tab makes (the mocks plan — handed over at
 * Start). A mock runs in no browser: the tab is the CONTEXT — it reads
 * the mock from its own copy of the workspace and resolves the values
 * the mock names against its own vault — and hands both to the daemon
 * that serves it, the tab's one place, over its one wire. The route is
 * the host-neutral one every host runs
 * (`@openheaders/oracle/live/mock-route`); this module is the tab's seam
 * into it: the tab's own door is the door over that wire.
 *
 * Whether the place takes a mock is its own word, kept by the wire's
 * handshake under the tab's fixed backend id: a serving daemon that
 * stated no address for its mocks takes none, and the door answers so
 * before a frame leaves.
 *
 * The place tells its peers two things with frames of its own — what
 * runs there changed, a mock took calls — and both reach the tab's
 * surfaces on the names a surface already listens to.
 */

import { backendTakesMocks } from '@openheaders/core/backends';
import {
  DEFAULT_MAX_FRAME_BYTES,
  DELEGATED_MOCK_READ_CHANNELS,
  DELEGATED_MOCK_WRITE_CHANNELS,
} from '@openheaders/core/protocol';
import { createDelegatingMockDoor, type DelegatedMockWire } from '@openheaders/oracle/live/mock-route/delegating-door';
import { claimMockPlaceFrame, type MockPlaceFrameSink } from '@openheaders/oracle/live/mock-route/place-frames';
import { handleMockRpc, isMockRpc, type MockRpcType } from '@openheaders/oracle/live/mock-route/route';
import { WEB_DAEMON_BACKEND_ID } from './web-backend-id';
import { broadcastLocal } from './web-broadcast';
import { callWireRpc, registerWireRpcChannels, WireRpcFailure } from './wire-rpc';

/** A mock frame's wait — the place answers as soon as it took the frame. */
const MOCK_CALL_TIMEOUT_MS = 15_000;

registerWireRpcChannels([...DELEGATED_MOCK_WRITE_CHANNELS, ...DELEGATED_MOCK_READ_CHANNELS]);

/** What the door reads of the tab's one wire before a frame leaves. */
export interface TabMockWireLink {
  /** Whether the wire is past its welcome. */
  connected(): boolean;
  /** The largest frame the serving daemon takes, in bytes. */
  maxFrameBytes(): number;
}

let link: TabMockWireLink | null = null;

/** Wired once by `daemon-wire.ts`, beside the wire's senders. */
export function setTabMockWireLink(next: TabMockWireLink): void {
  link = next;
}

/** The mock wire toward the serving daemon — the tab's one place. */
export const webDelegatedMockWire: DelegatedMockWire = {
  connected: () => link?.connected() ?? false,
  runsMocks: () => backendTakesMocks(WEB_DAEMON_BACKEND_ID),
  maxFrameBytes: () => link?.maxFrameBytes() ?? DEFAULT_MAX_FRAME_BYTES,
  call: async (_type, serialized) => {
    const frame: Record<string, unknown> = JSON.parse(serialized);
    try {
      return await callWireRpc(frame, { timeoutMs: MOCK_CALL_TIMEOUT_MS });
    } catch (err) {
      // The door reads the wire's own failures by their kind; the daemon's refusal passes on in its own words.
      throw err instanceof WireRpcFailure ? new Error(err.kind) : err;
    }
  },
};

const tabDoor = createDelegatingMockDoor(webDelegatedMockWire);

export function isTabMocksChannel(type: unknown): type is MockRpcType {
  return isMockRpc(type);
}

/**
 * Dispatch one tab-answered mock channel. Only call for channels
 * {@link isTabMocksChannel} owns.
 */
export function dispatchTabMocksRpc(type: MockRpcType, message: Record<string, unknown>): Promise<unknown> {
  return handleMockRpc(type, message, tabDoor);
}

const tabSurfaces: MockPlaceFrameSink = {
  changed: () => broadcastLocal('runningMocksChanged', {}),
  calls: (tick) => broadcastLocal('mockCallsChanged', tick),
};

/**
 * Claim one inbound wire frame when it is one of the two the place
 * tells its peers, and pass it on to the tab's surfaces; every other
 * frame passes onward.
 */
export function handleIncomingMockFrame(raw: unknown): boolean {
  return claimMockPlaceFrame(raw, tabSurfaces);
}
