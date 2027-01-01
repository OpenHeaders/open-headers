/**
 * Peer-facing request-execution plane — answers the workbench request
 * channels (`executeRequest` / `executeGrpcRequest` + the
 * `abortRequestSend` stop counterpart and the gRPC upstream riders
 * `sendGrpcStreamMessage` / `endGrpcClientStream`, the cookie-jar trio,
 * the script-posture fact, and the `getCliStatusSummary` probe) for WS
 * peers, with
 * the per-frame gating law the peer admin plane established: the PEER's
 * identity snapshot resolves fresh on every call (a revocation bites
 * the next frame), the decision gates on a workspace ACT as the
 * authenticated user, and every decision is audited under the act's
 * capability (`peer-act-gate.ts`).
 *
 * Tiering mirrors the MCP execute precedent, in order:
 *
 *   1. `executeRequest` / `executeGrpcRequest`: the daemon-side egress
 *      opt-in (`peer-execute-opt-in.ts` — two-tiered by the peer's
 *      loopback fact, read fresh per frame, the refusal naming the
 *      tier), shared with the DELEGATED family's plane
 *      (`delegated-requests-rpc.ts`).
 *   2. The act as the peer's user on the TARGET workspace —
 *      `request:run` for a send, `cookie:clear` for the destructive jar
 *      clear and per-entry delete, `cookie:read` for the value-free jar
 *      summary, `workspace:read` for the script fact. The jar channels
 *      carry no opt-in: they ride authenticated admission + this
 *      per-workspace RBAC.
 *
 * The gates live HERE, beside the channel table — the in-process
 * `dispatchRpc` reaches the same handlers ungated because its caller
 * is the operator by construction.
 *
 * This plane is the door for other hosts, and says so on every send it
 * hands on (`OTHER_HOST`): a peer's script runs in the Safe room or
 * not at all, whichever workspace its frame names — this host's active
 * one, another, or none — and whatever script mode a person chose here.
 * It names the peer's user on each send too: what that script writes is
 * the peer's write, in the workspace the send was judged on, and the
 * send's Stop and its stream's riders answer that user alone. And it
 * says whether the peer sits on another device: such a send reads no
 * vault entry of this host — the same-device law the sync planes hold
 * (`@openheaders/oracle/live/request-exec/vault-reach`).
 *
 * A send is held under the act it was sent with for as long as it runs
 * (`held-under-act.ts`): the act taken back, it is stopped as its own
 * Stop stops it — so an open stream ends with the role that opened it.
 */

import type { GrpcStreamEventWire, RequestStreamEventWire } from '@openheaders/core/bridge';
import { LOCAL_PEER_EXECUTE_DISABLED_MESSAGE, REMOTE_PEER_EXECUTE_DISABLED_MESSAGE } from '@openheaders/core/protocol';
import {
  endActiveGrpcClientStream,
  sendActiveGrpcStreamMessage,
} from '@openheaders/oracle/live/grpc-exec/stream-plane';
import { stopActiveSend } from '@openheaders/oracle/live/request-exec/send-stream';
import { getActiveWorkspaceId } from '@openheaders/oracle/workspace/extension-workspace-store';
import type { WsPeerRpcContext, WsPeerRpcHooks } from '../host-runtime/ws-server';
import { peekCookieJar } from '../live/cookie-jar';
import type { CliProvisionStatus } from './cli-provision';
import { handleExecuteGraphqlRequestRpc } from './execute-graphql-request-rpc';
import { type ExecuteGrpcRequestRpcResult, handleExecuteGrpcRequestRpc } from './execute-grpc-request-rpc';
import { type ExecuteRequestRpcResult, handleExecuteRequestRpc } from './execute-request-rpc';
import { daemonExecutedOn } from './executed-on';
import { createHeldUnderAct, type GrantedAct, type HeldUnderAct } from './held-under-act';
import { type PeerActGate, RUNS_A_REQUEST } from './peer-act-gate';
import { defaultPeerExecuteOptIn, type PeerExecuteOptIn } from './peer-execute-opt-in';
import { peerGrpcStreamFrameSink, peerStreamFrameSink } from './peer-stream-sinks';
import { type ExecuteAsker, getHostScriptCapability } from './script-capability';

/** Who asks through this plane — never anyone else. */
const OTHER_HOST: ExecuteAsker = 'other-host';

/** Honest opt-in refusals — canonical strings live in the protocol
 *  vocabulary (browser surfaces match them to render host-aware
 *  guidance); re-exported here for this plane's callers and tests. */
export { LOCAL_PEER_EXECUTE_DISABLED_MESSAGE, REMOTE_PEER_EXECUTE_DISABLED_MESSAGE };

const CLEARS_COOKIES: PeerActGate = { act: 'cookie:clear', capability: 'workspace.write' };

const GATE_BY_CHANNEL: Record<string, PeerActGate> = {
  executeRequest: RUNS_A_REQUEST,
  // The GraphqlRequest entity's Query compiles to an HTTP send — the
  // same egress, the same act.
  executeGraphqlRequest: RUNS_A_REQUEST,
  // The GrpcRequest entity's Invoke — network egress on a peer's
  // behalf like the HTTP send, so it shares the opt-in AND the act.
  executeGrpcRequest: RUNS_A_REQUEST,
  getCookieJarSummary: { act: 'cookie:read', capability: 'workspace.read' },
  clearCookieJar: CLEARS_COOKIES,
  deleteCookieJarEntry: CLEARS_COOKIES,
  // Value-free host fact (does a forwarded send run scripts, and in
  // which mode) — a read of the workspace: authenticated admission +
  // per-workspace RBAC, no opt-in.
  getScriptRuntimeInfo: { act: 'workspace:read', capability: 'workspace.read' },
};

/** The peer a send is run for, as this plane's door states it: its user,
 *  and whether it sits on another device — off loopback, the reading the
 *  sync planes withhold the vault by. */
export interface SendPeer {
  actsFor: string;
  offDevice: boolean;
}

export interface PeerRequestsRpcOptions {
  /** Injectable for tests; defaults to the real handler (shared transport singleton). */
  executeRequest?: (
    message: Record<string, unknown>,
    emitStreamFrame: (event: RequestStreamEventWire) => void,
    peer: SendPeer,
  ) => Promise<ExecuteRequestRpcResult>;
  /** Injectable for tests; defaults to the real GraphQL handler (the compile + the HTTP run leg). */
  executeGraphqlRequest?: (
    message: Record<string, unknown>,
    emitStreamFrame: (event: RequestStreamEventWire) => void,
    peer: SendPeer,
  ) => Promise<ExecuteRequestRpcResult>;
  /** Injectable for tests; defaults to the real gRPC handler. */
  executeGrpcRequest?: (
    message: Record<string, unknown>,
    emitStreamEvent: (event: GrpcStreamEventWire) => void,
    peer: SendPeer,
  ) => Promise<ExecuteGrpcRequestRpcResult>;
  /**
   * The `getCliStatusSummary` backing — the spine's CLI provisioning
   * service, derived live per call (same truth as the settings card).
   * Absent (test rigs composed without it) the probe answers
   * `{ state: null }` — unknown, never a fabricated state.
   */
  cliStatus?: () => Promise<CliProvisionStatus>;
  /** The egress opt-in gate — the spine composes one per host posture;
   *  absent (test rigs) the desktop's remote-off default. */
  peerExecute?: PeerExecuteOptIn;
  /** What this host holds open under an act — the spine's one; absent
   *  (test rigs) one of this plane's own. */
  heldUnderAct?: HeldUnderAct;
}

/**
 * Run a send held under its act: taken back, the send is stopped as its
 * own Stop stops it. A send that names no id has no Stop — one exchange,
 * answered whole — and is not held.
 */
async function whileHeld<T>(
  granted: GrantedAct,
  frame: Record<string, unknown>,
  userId: string,
  run: () => Promise<T>,
): Promise<T> {
  const { sendId } = frame;
  if (typeof sendId !== 'string') return run();
  const release = granted.hold(() => {
    stopActiveSend(sendId, userId);
  });
  try {
    return await run();
  } finally {
    release();
  }
}

export function createPeerRequestsRpc(options: PeerRequestsRpcOptions = {}): WsPeerRpcHooks {
  const peerExecute = options.peerExecute ?? defaultPeerExecuteOptIn();
  const heldUnderAct = options.heldUnderAct ?? createHeldUnderAct();
  const executeRequest =
    options.executeRequest ??
    ((message: Record<string, unknown>, emitStreamFrame: (event: RequestStreamEventWire) => void, peer: SendPeer) =>
      handleExecuteRequestRpc(message, { asker: OTHER_HOST, ...peer, emitStreamEvent: emitStreamFrame }));
  const executeGraphqlRequest =
    options.executeGraphqlRequest ??
    ((message: Record<string, unknown>, emitStreamFrame: (event: RequestStreamEventWire) => void, peer: SendPeer) =>
      handleExecuteGraphqlRequestRpc(message, { asker: OTHER_HOST, ...peer, emitStreamEvent: emitStreamFrame }));
  const executeGrpcRequest =
    options.executeGrpcRequest ??
    ((message: Record<string, unknown>, emitStreamEvent: (event: GrpcStreamEventWire) => void, peer: SendPeer) =>
      handleExecuteGrpcRequestRpc(message, { asker: OTHER_HOST, ...peer, emitStreamEvent }));

  return {
    owns(type: string): boolean {
      return (
        type === 'abortRequestSend' ||
        type === 'sendGrpcStreamMessage' ||
        type === 'endGrpcClientStream' ||
        type === 'getCliStatusSummary' ||
        type in GATE_BY_CHANNEL
      );
    },
    async dispatch(message: Record<string, unknown>, peer: WsPeerRpcContext): Promise<unknown> {
      const type = message.type as string;

      // Stop rides ahead of the act tier: the frame carries no
      // workspace to gate on. The `sendId` is the caller's own mint —
      // any string, a name within their sends — so it is asked as the
      // peer's user: it reaches a send run for that person and no
      // other (`@openheaders/oracle/live/owned-sends`), and another
      // person's id answers as one nobody registered. The action only
      // cancels the caller's own exchange, it reads nothing; no
      // capability decision is made, so no audit row (the opt-in tier
      // precedent).
      if (type === 'abortRequestSend') {
        return { success: typeof message.sendId === 'string' && stopActiveSend(message.sendId, peer.userId) };
      }
      // The gRPC upstream riders share that posture verbatim: asked as
      // the peer's user, they write into / half-close only that
      // person's open stream — no capability row.
      if (type === 'sendGrpcStreamMessage') {
        return typeof message.sendId === 'string' && typeof message.messageText === 'string'
          ? sendActiveGrpcStreamMessage(message.sendId, message.messageText, peer.userId)
          : { success: false, error: 'No stream id or message provided' };
      }
      if (type === 'endGrpcClientStream') {
        return {
          success: typeof message.sendId === 'string' && endActiveGrpcClientStream(message.sendId, peer.userId),
        };
      }

      // CLI-status probe — the extension Add-ons row's honest state.
      // Authenticated admission is the whole gate (the admin.status
      // probe posture): a question the UI asks on every popover open,
      // not an enforcement decision, so no identity resolution and no
      // audit row. The payload is the coarse state alone — configPath,
      // tokenId, label, daemonUrl, and parse-error text stay on this
      // machine. A missing backing or a failed read answers `null`
      // (unknown), never a fabricated state.
      if (type === 'getCliStatusSummary') {
        if (!options.cliStatus) return { state: null };
        try {
          return { state: (await options.cliStatus()).state };
        } catch {
          return { state: null };
        }
      }

      // Opt-in tier first — like the MCP tier gate it refuses before
      // any identity resolution and emits no audit row (no capability
      // decision was made). The tier is per trust boundary: the peer's
      // loopback fact picks which opt-in governs and which refusal
      // names it.
      if (type === 'executeRequest' || type === 'executeGraphqlRequest' || type === 'executeGrpcRequest') {
        await peerExecute.assert(peer);
      }

      // Act tier — the target workspace is the one the frame names; an
      // unstated one resolves to this host's active workspace, matching
      // the handlers' own fallback.
      const workspaceId =
        typeof message.workspaceId === 'string' ? message.workspaceId : (getActiveWorkspaceId() ?? 'default');
      const granted = await heldUnderAct.ask(peer, GATE_BY_CHANNEL[type], workspaceId);

      // A context send from a peer is answered HERE — a place the frame
      // names would make this host hop onward, which no surface asks
      // for (the delegated family is the other channel); dropped. The
      // frame handed on names the workspace just judged, so a frame
      // that named none runs there and never on whichever workspace is
      // active by the time its route reads the pointer.
      const { executionPlace: _peerNamedPlace, ...peerFrame } = message;
      const contextFrame = { ...peerFrame, workspaceId };
      // The same-device law: a peer off loopback is on another device,
      // and its send reads no vault entry of this host. A peer whose
      // socket says neither reads as one.
      const sendPeer: SendPeer = { actsFor: peer.userId, offDevice: peer.isLoopback !== true };

      switch (type) {
        case 'executeRequest': {
          // Egress attribution: THIS machine made (or attempted) the
          // connection on the peer's behalf — the target saw its IP and
          // network locale, not the calling surface's. Stamped at run
          // time on success and error snapshots alike; refusals throw
          // above and carry no snapshot to stamp.
          const result = await whileHeld(granted, contextFrame, peer.userId, () =>
            executeRequest(contextFrame, peerStreamFrameSink(peer.userId), sendPeer),
          );
          return result.snapshot
            ? { ...result, snapshot: { ...result.snapshot, executedOn: daemonExecutedOn() } }
            : result;
        }
        case 'executeGraphqlRequest': {
          // The compiled HTTP send — the HTTP branch's stamp verbatim.
          const result = await whileHeld(granted, contextFrame, peer.userId, () =>
            executeGraphqlRequest(contextFrame, peerStreamFrameSink(peer.userId), sendPeer),
          );
          return result.snapshot
            ? { ...result, snapshot: { ...result.snapshot, executedOn: daemonExecutedOn() } }
            : result;
        }
        case 'executeGrpcRequest': {
          // Same egress-attribution stamp as the HTTP branch — this
          // machine dialed the gRPC target on the peer's behalf.
          const result = await whileHeld(granted, contextFrame, peer.userId, () =>
            executeGrpcRequest(contextFrame, peerGrpcStreamFrameSink(peer.userId), sendPeer),
          );
          return result.snapshot
            ? { ...result, snapshot: { ...result.snapshot, executedOn: daemonExecutedOn() } }
            : result;
        }
        case 'getCookieJarSummary':
          return { cookies: peekCookieJar(workspaceId)?.list() ?? [] };
        case 'getScriptRuntimeInfo':
          // Another host's send only ever rides Safe — the answer is
          // the Safe capability's presence, never the mode slot.
          return { scriptRuntime: getHostScriptCapability('safe') !== null ? 'safe' : null };
        case 'clearCookieJar':
          peekCookieJar(workspaceId)?.clear();
          return { success: true };
        case 'deleteCookieJarEntry':
          if (
            typeof message.name === 'string' &&
            typeof message.domain === 'string' &&
            typeof message.path === 'string'
          ) {
            peekCookieJar(workspaceId)?.delete(message.name, message.domain, message.path);
          }
          return { success: true };
        default:
          // Unreachable by construction — `owns` gated entry.
          throw new Error(`peer-requests: unknown channel '${type}'`);
      }
    },
  };
}
