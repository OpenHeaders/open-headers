/**
 * Peer-facing DELEGATED mock plane (the mocks plan — handed over at
 * Start, one runner, two ways in). A surface whose engine runs no mocks
 * hands this host a mock and the values its references resolve to, and
 * this host's door runs it. Nothing here reads a workspace: a frame's
 * `workspaceId` is the gate's subject and the running mock's key.
 *
 * In order:
 *
 *   1. A frame that starts, changes or stops a mock passes the egress
 *      opt-in (`peer-execute-opt-in.ts`) — refused before any identity
 *      resolution, no audit row. A read rides admission and its
 *      capability alone, as the jar's reads do.
 *   2. The frame MUST name its workspace; none falls back to the active
 *      one.
 *   3. The capability as the peer's user on that workspace, audited:
 *      `workspace.write` to start, change or stop, `workspace.read` to
 *      read. A call opened raw shows what a caller sent, so it needs
 *      the tier that may start the mock.
 *   4. The frame held to its shape and the handed mock to the mock's
 *      schema — a peer's input. A frame that does not hold is refused
 *      in words and reaches no door.
 *   5. The door.
 *
 * A mock belongs to its workspace, not to the peer that started it: it
 * outlives that peer's connection, and any peer the gate admits may
 * update, read or stop it.
 */

import type { MockCallsChangedWire, MockRiderAnswer } from '@openheaders/core/bridge';
import {
  type Capability,
  emitAuditEntry,
  hasCapability,
  resolveDaemonPeerIdentitySnapshot,
} from '@openheaders/core/identity';
import {
  DELEGATE_MOCK_CALL_DETAIL_CHANNEL,
  DELEGATE_MOCK_CALLS_CHANNEL,
  DELEGATE_MOCK_CLEAR_CHANNEL,
  DELEGATE_MOCK_COMPARE_CHANNEL,
  DELEGATE_MOCK_LIST_CHANNEL,
  DELEGATE_MOCK_REFRESH_CHANNEL,
  DELEGATE_MOCK_START_CHANNEL,
  DELEGATE_MOCK_STATE_CHANNEL,
  DELEGATE_MOCK_STOP_CHANNEL,
  DELEGATE_MOCK_UPDATE_CHANNEL,
  DELEGATED_MOCK_CALLS_CHANGED_FRAME,
  DELEGATED_MOCK_WORKSPACE_REQUIRED_MESSAGE,
  DELEGATED_MOCK_WRITE_CHANNELS,
  DELEGATED_MOCKS_CHANGED_FRAME,
  type DelegatedMockFrame,
  isDelegatedMockChannel,
  parseDelegatedMockFrame,
} from '@openheaders/core/protocol';
import type { OracleWsServer, WsPeerRpcContext, WsPeerRpcHooks } from '../host-runtime/ws-server';
import type { MockDoor } from '../mock';
import { defaultPeerExecuteOptIn, type PeerExecuteOptIn } from './peer-execute-opt-in';
import { createFilteredPeerBroadcast } from './peer-read-filter';
import { getWsPeerServer } from './ws-peer-slot';

export interface DelegatedMocksRpcOptions {
  /** This host's door — the plane is composed only where one is. */
  door: MockDoor;
  /** The egress opt-in gate — the spine composes one per host posture;
   *  absent (test rigs) the desktop's remote-off default. */
  peerExecute?: PeerExecuteOptIn;
}

const WRITE_CHANNELS: ReadonlySet<string> = new Set(DELEGATED_MOCK_WRITE_CHANNELS);

const NOT_RUNNING: MockRiderAnswer = { success: false, reason: 'not-running' };

function riderAnswer(done: boolean): MockRiderAnswer {
  return done ? { success: true } : NOT_RUNNING;
}

function capabilityFor(message: Record<string, unknown>): Capability {
  if (WRITE_CHANNELS.has(String(message.type))) return 'workspace.write';
  if (message.type === DELEGATE_MOCK_CALL_DETAIL_CHANNEL && message.view === 'raw') return 'workspace.write';
  return 'workspace.read';
}

export function createDelegatedMocksRpc(options: DelegatedMocksRpcOptions): WsPeerRpcHooks {
  const { door } = options;
  const peerExecute = options.peerExecute ?? defaultPeerExecuteOptIn();

  /** The gate, in order; every refusal throws. */
  async function gate(message: Record<string, unknown>, peer: WsPeerRpcContext): Promise<void> {
    if (WRITE_CHANNELS.has(String(message.type))) await peerExecute.assert(peer);
    const workspaceId =
      typeof message.workspaceId === 'string' && message.workspaceId !== '' ? message.workspaceId : null;
    if (workspaceId === null) throw new Error(DELEGATED_MOCK_WORKSPACE_REQUIRED_MESSAGE);
    const capability = capabilityFor(message);
    const snapshot = await resolveDaemonPeerIdentitySnapshot(peer.userId);
    const decision = hasCapability(snapshot, capability, { workspaceId });
    emitAuditEntry({ actorUserId: peer.userId, capability, workspaceId, decision });
    if (!decision.allow) {
      throw new Error(`permission denied: ${capability} on ${workspaceId} (${decision.reason ?? 'denied'})`);
    }
  }

  async function answer(frame: DelegatedMockFrame): Promise<unknown> {
    switch (frame.type) {
      case DELEGATE_MOCK_START_CHANNEL: {
        const { workspaceId, mock, values } = frame;
        const started = await door.start({ workspaceId, mock, values }, frame.port);
        return started.ok
          ? { success: true, port: started.port, addresses: started.addresses }
          : { success: false, reason: 'bind-refused', refusal: started.refusal };
      }
      case DELEGATE_MOCK_UPDATE_CHANNEL:
        return riderAnswer(door.update({ workspaceId: frame.workspaceId, mock: frame.mock, values: frame.values }));
      case DELEGATE_MOCK_REFRESH_CHANNEL:
        return riderAnswer(door.refresh(frame.workspaceId, frame.mockUid, frame.values));
      case DELEGATE_MOCK_COMPARE_CHANNEL: {
        const compared = door.compare({ workspaceId: frame.workspaceId, mock: frame.mock, values: frame.values });
        return compared === null ? NOT_RUNNING : { success: true, ...compared };
      }
      case DELEGATE_MOCK_CLEAR_CHANNEL:
        return riderAnswer(door.clear(frame.workspaceId, frame.mockUid));
      case DELEGATE_MOCK_STOP_CHANNEL:
        return riderAnswer(await door.stop(frame.workspaceId, frame.mockUid));
      case DELEGATE_MOCK_LIST_CHANNEL:
        return { mocks: door.list(frame.workspaceId) };
      case DELEGATE_MOCK_CALLS_CHANNEL:
        return door.calls(frame.workspaceId, frame.mockUid, frame.afterSeq ?? 0);
      case DELEGATE_MOCK_CALL_DETAIL_CHANNEL:
        return { detail: door.callDetail(frame.workspaceId, frame.mockUid, frame.seq, frame.view) };
      case DELEGATE_MOCK_STATE_CHANNEL:
        return { lists: door.state(frame.workspaceId, frame.mockUid) };
    }
  }

  return {
    owns: (type) => isDelegatedMockChannel(type),
    async dispatch(message: Record<string, unknown>, peer: WsPeerRpcContext): Promise<unknown> {
      await gate(message, peer);
      const parsed = parseDelegatedMockFrame(message);
      if (!parsed.ok) throw new Error(parsed.error);
      return answer(parsed.frame);
    },
  };
}

/** What a place tells the peers that hand it mocks. */
export interface MockPeerTeller {
  /** What runs here changed. Carries nothing: a peer reads the list again through the gate. */
  changed(): void;
  /** A mock took calls — told to the peers that may read its workspace. */
  calls(tick: MockCallsChangedWire): void;
}

/**
 * The place's two frames toward its peers. The server is read at send
 * time, so a bind swap flows through; with none bound nothing is told.
 */
export function createMockPeerTeller(getServer: () => OracleWsServer | null = getWsPeerServer): MockPeerTeller {
  const readers = createFilteredPeerBroadcast(getServer);
  return {
    changed: () => getServer()?.broadcast(DELEGATED_MOCKS_CHANGED_FRAME, {}),
    calls: (tick) => readers.enqueue({ type: DELEGATED_MOCK_CALLS_CHANGED_FRAME, payload: tick }, tick.workspaceId),
  };
}
