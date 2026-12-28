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
 *      resolution, no audit row. A read rides admission and its act
 *      alone, as the jar's reads do.
 *   2. The frame MUST name its workspace; none falls back to the active
 *      one.
 *   3. The act as the peer's user on that workspace, through the one
 *      gate (`peer-act-gate.ts`), audited under the capability it
 *      stands under: `mock:run` to start, change or stop, `mock:calls`
 *      to open a call raw — it shows what a caller sent — and
 *      `workspace:read` to read.
 *   4. The frame held to its shape and the handed mock to the mock's
 *      schema — a peer's input. A frame that does not hold is refused
 *      in words and reaches no door.
 *   5. The door.
 *
 * A mock belongs to its workspace, not to the peer that started it: it
 * outlives that peer's connection, and any peer the gate admits may
 * update, read or stop it. Whose values it answers with — the last
 * peer's user to start it, update it or refresh its values — is a fact
 * the door keeps, and a host that names its people says it on a running
 * row, to each reader in their own terms.
 */

import type { MockCallsChangedWire, MockRiderAnswer, RunningMockWire } from '@openheaders/core/bridge';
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
import { assertPeerAct, type PeerActGate } from './peer-act-gate';
import { defaultPeerExecuteOptIn, type PeerExecuteOptIn } from './peer-execute-opt-in';
import { createFilteredPeerBroadcast } from './peer-read-filter';
import { getWsPeerServer } from './ws-peer-slot';

export interface DelegatedMocksRpcOptions {
  /** This host's door — the plane is composed only where one is. */
  door: MockDoor;
  /** The egress opt-in gate — the spine composes one per host posture;
   *  absent (test rigs) the desktop's remote-off default. */
  peerExecute?: PeerExecuteOptIn;
  /**
   * A member of a workspace by name, `null` for a user who is none now
   * — handed by a host that judges each person (a server). With it a
   * running row says whose values the mock answers with; a host with
   * one person hands none and says nothing.
   */
  memberName?: (workspaceId: string, userId: string) => Promise<string | null>;
}

const WRITE_CHANNELS: ReadonlySet<string> = new Set(DELEGATED_MOCK_WRITE_CHANNELS);

const NOT_RUNNING: MockRiderAnswer = { success: false, reason: 'not-running' };

function riderAnswer(done: boolean): MockRiderAnswer {
  return done ? { success: true } : NOT_RUNNING;
}

const RUNS_A_MOCK: PeerActGate = { act: 'mock:run', capability: 'workspace.write' };
const OPENS_A_CALL_RAW: PeerActGate = { act: 'mock:calls', capability: 'workspace.write' };
const READS_WHAT_RUNS: PeerActGate = { act: 'workspace:read', capability: 'workspace.read' };

function gateFor(message: Record<string, unknown>): PeerActGate {
  if (WRITE_CHANNELS.has(String(message.type))) return RUNS_A_MOCK;
  if (message.type === DELEGATE_MOCK_CALL_DETAIL_CHANNEL && message.view === 'raw') return OPENS_A_CALL_RAW;
  return READS_WHAT_RUNS;
}

export function createDelegatedMocksRpc(options: DelegatedMocksRpcOptions): WsPeerRpcHooks {
  const { door, memberName } = options;
  const peerExecute = options.peerExecute ?? defaultPeerExecuteOptIn();

  /** The gate, in order; every refusal throws. */
  async function gate(message: Record<string, unknown>, peer: WsPeerRpcContext): Promise<void> {
    if (WRITE_CHANNELS.has(String(message.type))) await peerExecute.assert(peer);
    const workspaceId =
      typeof message.workspaceId === 'string' && message.workspaceId !== '' ? message.workspaceId : null;
    if (workspaceId === null) throw new Error(DELEGATED_MOCK_WORKSPACE_REQUIRED_MESSAGE);
    await assertPeerAct(peer, gateFor(message), workspaceId);
  }

  /**
   * The workspace's running mocks as this peer reads them. Where the
   * host names its people, each row says whose values the mock answers
   * with: the reader, or the person by name — one name read a person.
   */
  async function listFor(workspaceId: string, peer: WsPeerRpcContext): Promise<RunningMockWire[]> {
    const rows = door.list(workspaceId);
    if (memberName === undefined) return rows;
    const names = new Map<string, string | null>();
    const said: RunningMockWire[] = [];
    for (const row of rows) {
      const by = door.handedBy(workspaceId, row.mockUid);
      if (by === null) {
        said.push(row);
      } else if (by === peer.userId) {
        said.push({ ...row, valuesBy: { you: true } });
      } else {
        if (!names.has(by)) names.set(by, await memberName(workspaceId, by));
        const name = names.get(by) ?? null;
        said.push({ ...row, valuesBy: { you: false, ...(name !== null ? { name } : {}) } });
      }
    }
    return said;
  }

  async function answer(frame: DelegatedMockFrame, peer: WsPeerRpcContext): Promise<unknown> {
    switch (frame.type) {
      case DELEGATE_MOCK_START_CHANNEL: {
        const { workspaceId, mock, values } = frame;
        const started = await door.start({ workspaceId, mock, values }, frame.port, frame.otherDevices, peer.userId);
        if (!started.ok) return { success: false, reason: 'bind-refused', refusal: started.refusal };
        const { port, addresses, address } = started;
        return { success: true, port, addresses, ...(address !== undefined ? { address } : {}) };
      }
      case DELEGATE_MOCK_UPDATE_CHANNEL: {
        const { workspaceId, mock, values } = frame;
        return riderAnswer(door.update({ workspaceId, mock, values }, peer.userId));
      }
      case DELEGATE_MOCK_REFRESH_CHANNEL:
        return riderAnswer(door.refresh(frame.workspaceId, frame.mockUid, frame.values, peer.userId));
      case DELEGATE_MOCK_COMPARE_CHANNEL: {
        const compared = door.compare({ workspaceId: frame.workspaceId, mock: frame.mock, values: frame.values });
        return compared === null ? NOT_RUNNING : { success: true, ...compared };
      }
      case DELEGATE_MOCK_CLEAR_CHANNEL:
        return riderAnswer(door.clear(frame.workspaceId, frame.mockUid));
      case DELEGATE_MOCK_STOP_CHANNEL:
        return riderAnswer(await door.stop(frame.workspaceId, frame.mockUid));
      case DELEGATE_MOCK_LIST_CHANNEL:
        return { mocks: await listFor(frame.workspaceId, peer) };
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
      return answer(parsed.frame, peer);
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
