/**
 * The web tab's single wire — the WS client joining the tab oracle to
 * the daemon that served it (Phase 4b slice B2).
 *
 * The tab knows its daemon: exactly one backend at
 * `wss://<location.host>` (scheme follows `location.protocol`). No
 * registry, no reconcile loop, no multi-wire aggregate — the transport
 * FSM, handshake coordinator, and catch-up driver are the same shared
 * client stack the extension runs per wire
 * (`@openheaders/oracle/sync/client`), instantiated once.
 *
 * Composition per socket lifetime:
 *
 *   transport open → initiator.start() → HELLO (token from the
 *   origin-scoped slot) → WELCOME accept folds the daemon's home Org
 *   under the fixed {@link WEB_DAEMON_BACKEND_ID} (consume-only join)
 *   → `__global__` catch-up → per-consumed-workspace fan-out → live
 *   mode. SYNCED prunes + flushes the pending-out queue; close resets
 *   the initiator so the next socket re-runs the handshake.
 *
 * Inbound frames route: handshake-flow → the initiator; migration pull
 * broadcasts → `wire-migration-mirror.ts`; a delegated send's or
 * socket's frames → `delegated-wire.ts`; live send-stream frames →
 * `wire-request-stream.ts`; what the daemon tells of its mocks →
 * `tab-mocks-rpc.ts`; mutation + awareness → `wire-inbound.ts`;
 * `pong` and anything else drop.
 */

import { setBackendMocksAddress } from '@openheaders/core/backends';
import { recordJoinedOrg } from '@openheaders/core/identity';
import { hostLogger as logger } from '@openheaders/core/logger';
import { HANDSHAKE_ROLES, type HandshakeRejectReason, type SyncWelcomeMocks } from '@openheaders/core/protocol';
import { EXTENSION_WORKSPACE_GLOBAL_SCOPE } from '@openheaders/core/sync';
import { detectBrowser, detectPlatform, readHostProbe } from '@openheaders/core/utils';
import {
  applyWorkspaceSnapshot,
  readWorkspaceStateVector,
  recordWorkspaceSnapshotWatermark,
  snapshotAwarenessPresence,
} from '@openheaders/oracle/sync';
import { heedWelcomeTellsActs } from '@openheaders/oracle/sync/client/acts-receiver';
import { heedWelcomeServesPublicCopies } from '@openheaders/oracle/sync/client/public-copies-welcome';
import { foldScopeGitHead } from '@openheaders/oracle/sync/client/scope-git-head-tracker';
import type { InitiatorState } from '@openheaders/oracle/sync/client/sync-handshake-initiator';
import { createSyncHandshakeInitiator } from '@openheaders/oracle/sync/client/sync-handshake-initiator';
import type { TransportState } from '@openheaders/oracle/sync/client/transport-connection';
import { createTransportConnection } from '@openheaders/oracle/sync/client/transport-connection';
import { getGlobalNodeId } from '@openheaders/oracle/sync/global-service';
import { getOrCreateWorkspaceService, releaseWorkspaceService } from '@openheaders/oracle/sync/service';
import { onWorkspaceStoreChange, peekActiveWorkspaceId } from '@openheaders/oracle/workspace/extension-workspace-store';
import { report } from '@openheaders/ui/shared/status';
import { peekDaemonToken } from './daemon-token';
import { handleIncomingDelegatedSocketFrame, handleIncomingDelegatedStreamFrame } from './delegated-wire';
import { reportServedBackendSlot } from './served-backend-slot';
import { handleIncomingMockFrame, setTabMockWireLink } from './tab-mocks-rpc';
import { WEB_DAEMON_BACKEND_ID } from './web-backend-id';
import { broadcastLocal } from './web-broadcast';
import { consumedWorkspaceIds, createWireAdoption } from './wire-adoption';
import { handleInboundWireFrame } from './wire-inbound';
import { handleIncomingMigrationPullFrame } from './wire-migration-mirror';
import { applyPeerVectorToPendingOut, flushPendingOut, forwardAwarenessOverWire, setWireSender } from './wire-outbound';
import { handleIncomingRequestStreamFrame } from './wire-request-stream';
import { handleWireRpcResponseFrame, setWireRpcSender } from './wire-rpc';

const SCOPE = 'DaemonWire';

const RECONNECT_DELAY_MS = 1000;
const MAX_RECONNECT_DELAY_MS = 6000;
const PING_INTERVAL_MS = 30_000;
const PROBE_TIMEOUT_MS = 1500;

export interface DaemonWire {
  /** Latch the connect intent on and begin dialing. Idempotent. */
  start(): void;
  /** Tear down + redial — the login gate calls this after a token change. */
  reconnect(): void;
  isConnected(): boolean;
  transportState(): TransportState;
  handshakeState(): InitiatorState;
  rejectReason(): HandshakeRejectReason | null;
  subscribeHandshake(cb: (state: InitiatorState) => void): () => void;
  subscribeTransport(cb: (state: TransportState) => void): () => void;
}

/** `wss://<location.host>` when served over TLS, `ws://` otherwise. */
function daemonWsUrl(): string {
  const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
  return `${scheme}://${location.host}`;
}

/** Same-origin `/healthz` probe — the daemon composes it on every bind. */
async function probeDaemonReachable(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
    const response = await fetch('/healthz', { method: 'GET', signal: controller.signal });
    clearTimeout(timeoutId);
    return response.ok;
  } catch {
    return false;
  }
}

// The aggregate `sync` subsystem for the status popover and the one
// per-backend slot for the "Synced with" row — the same fact, filed twice.
function reportWireStatus(state: InitiatorState, rejectReason: HandshakeRejectReason | null): void {
  switch (state) {
    case 'synced': {
      const slot = { state: 'green', message: 'Synced with the serving daemon' } as const;
      report({ subsystem: 'sync', ...slot });
      reportServedBackendSlot(slot);
      return;
    }
    case 'rejected': {
      const slot = {
        state: 'red',
        message:
          rejectReason === 'auth-required'
            ? 'The daemon requires a pairing token'
            : `Daemon refused the connection (${rejectReason ?? 'unknown'})`,
        context: { reason: rejectReason },
      } as const;
      report({ subsystem: 'sync', ...slot });
      reportServedBackendSlot(slot);
      return;
    }
    case 'failed':
    case 'timed-out': {
      const slot = { state: 'yellow', message: 'Daemon sync interrupted — retrying' } as const;
      report({ subsystem: 'sync', ...slot });
      reportServedBackendSlot(slot);
      return;
    }
    default:
      return;
  }
}

let installed: DaemonWire | null = null;

/** Install the single wire. Idempotent — one wire per tab lifetime. */
export function installDaemonWire(): DaemonWire {
  if (installed) return installed;

  let wanted = false;
  const transportSubscribers = new Set<(state: TransportState) => void>();
  const hostProbe = readHostProbe(navigator);
  /** The frame limit the daemon stated at its welcome; null while it stated none. */
  let statedMaxFrameBytes: number | null = null;

  /** Keep what the daemon said of its address for mocks; `null` — it said nothing, or the wire closed — keeps no entry. */
  function keepMocksWord(said: SyncWelcomeMocks | null): void {
    void setBackendMocksAddress(WEB_DAEMON_BACKEND_ID, said).catch((err: unknown) =>
      logger.warn(SCOPE, 'backendMockAddresses write failed', err),
    );
  }

  const initiator = createSyncHandshakeInitiator({
    send: (frame) => transport.send(frame as Record<string, unknown>),
    role: HANDSHAKE_ROLES.WEB,
    // An empty boot (seedOnEmpty: false, nothing synced yet) still
    // joins: the HELLO announces the `__global__` scope — the
    // connection's only certain scope, and the one whose catch-up
    // delivers the workspace list a granted user is waiting on. The
    // daemon binds the connection to the HELLO workspace for
    // diagnostics only; catch-up is per-STATE_VECTOR scope.
    getActiveWorkspaceId: () => peekActiveWorkspaceId() ?? EXTENSION_WORKSPACE_GLOBAL_SCOPE,
    getNodeId: (workspaceId) => {
      if (workspaceId === EXTENSION_WORKSPACE_GLOBAL_SCOPE) {
        const nodeId = getGlobalNodeId();
        if (nodeId === null) {
          throw new Error('DaemonWire: global sync service not initialized before HELLO');
        }
        return nodeId;
      }
      const svc = getOrCreateWorkspaceService(workspaceId);
      try {
        return svc.context.nodeId;
      } finally {
        releaseWorkspaceService(workspaceId);
      }
    },
    getAgent: () => `@openheaders/web@${__APP_VERSION__}`,
    browser: detectBrowser(hostProbe),
    platform: detectPlatform(hostProbe),
    getAuthToken: () => peekDaemonToken(),
    readStateVector: (workspaceId) => readWorkspaceStateVector(workspaceId),
    // The watermark logged after the apply is what the next
    // STATE_VECTOR presents, so the daemon streams the delta above the
    // snapshot on the next join instead of a snapshot every time.
    applySnapshot: async (snapshot) => {
      const svc = getOrCreateWorkspaceService(snapshot.workspaceId);
      try {
        await svc.hydrated;
        const makeContext = () => svc.context.next();
        await applyWorkspaceSnapshot(snapshot, { makeContext });
        await recordWorkspaceSnapshotWatermark(snapshot, { makeContext });
      } finally {
        releaseWorkspaceService(snapshot.workspaceId);
      }
    },
    // Only workspaces whose Org is bound to the serving daemon; the
    // adoption target is sequenced first so an interrupted fan-out
    // still leaves the user on a synced workspace.
    listConsumedWorkspaceIds: () => {
      const ids = consumedWorkspaceIds();
      const priority = adoption.priorityWorkspaceId();
      if (priority && ids.includes(priority)) {
        return [priority, ...ids.filter((id) => id !== priority)];
      }
      return ids;
    },
    onSynced: async (scope, peerVector, gitHead) => {
      await applyPeerVectorToPendingOut(peerVector);
      await flushPendingOut();
      // The daemon moved its checked-out branch between two of this
      // tab's connects — the workbench toasts it once (§3.5).
      const headChange = foldScopeGitHead(scope, gitHead);
      if (headChange) {
        broadcastLocal('workspaceGitHeadChanged', { workspaceId: headChange.workspaceId, gitHead: headChange.gitHead });
      }
      if (scope === EXTENSION_WORKSPACE_GLOBAL_SCOPE) adoption.markGlobalSynced();
      // Push the current presence snapshot so the daemon folds this
      // tab's surfaces immediately rather than on next activity.
      const workspaceId = peekActiveWorkspaceId();
      if (workspaceId) {
        forwardAwarenessOverWire({ workspaceId, presence: [...snapshotAwarenessPresence()] });
      }
    },
    onRejected: (reason, detail) => {
      logger.warn(SCOPE, `handshake rejected: ${reason}${detail ? ` — ${detail}` : ''}`);
    },
    onTellsActs: (tells) => heedWelcomeTellsActs(WEB_DAEMON_BACKEND_ID, tells),
    onServesPublicCopies: (serves) => heedWelcomeServesPublicCopies(WEB_DAEMON_BACKEND_ID, serves),
    // A server's own word on mocks, kept under the tab's one backend:
    // the address its mocks answer at, or that none is stated. The yes
    // of a place that answers a mock at a port of its own is not kept:
    // such a port is that computer's, and a tab may be open on another.
    onMocksAddress: (said) => keepMocksWord(said),
    // What a mock's frame is held to before it leaves; a daemon that
    // states no limit leaves the one the wire opened with.
    onMaxFrameBytes: (bytes) => {
      statedMaxFrameBytes = bytes;
    },
    // First-join only — a reconnect must not re-adopt over a local
    // active-workspace switch the user made since. The WELCOME pointer
    // is the operator's host-global active — a HINT, not the target
    // (A10): the adoption controller prefers it when it syncs down and
    // falls back to the first workspace the user can read.
    onJoinedOrg: async (org, backendActiveWorkspaceId) => {
      const result = await recordJoinedOrg(org, WEB_DAEMON_BACKEND_ID);
      if (result.firstJoin) adoption.arm(backendActiveWorkspaceId ?? null);
      logger.info(SCOPE, `joined the daemon's Org ${org.id} — its workspaces will sync down`);
    },
  });

  const adoption = createWireAdoption();

  // Tail of the inbound processing chain — see onMessage below.
  let inboundTail: Promise<void> = Promise.resolve();

  async function routeFrame(frame: unknown): Promise<void> {
    try {
      if (initiator.handles(frame)) {
        await initiator.handle(frame);
        return;
      }
      // Wire RPC responses (admin + request channels) — synchronous
      // by-channel correlation, so check before the async
      // mutation/awareness path.
      if (handleWireRpcResponseFrame(frame)) return;
      // Migration pull broadcasts — synchronous claim into the in-tab
      // fan-out, same posture as the RPC responses.
      if (handleIncomingMigrationPullFrame(frame)) return;
      // Live frames of a DELEGATED send this tab's transport minted —
      // routed to that transport's observer before the generic mirror.
      if (handleIncomingDelegatedStreamFrame(frame)) return;
      // Events of a DELEGATED socket this tab's session transport
      // minted — the same posture; another tab's socket passes onward.
      if (handleIncomingDelegatedSocketFrame(frame)) return;
      // Live send-stream frames for a forwarded Send — same posture.
      if (handleIncomingRequestStreamFrame(frame)) return;
      // What the daemon tells the peers that hand it mocks: what runs
      // there changed, a mock took calls — passed on to the surfaces.
      if (handleIncomingMockFrame(frame)) return;
      const claimed = await handleInboundWireFrame(frame);
      if (claimed) return;
      const type = (frame as { type?: unknown })?.type;
      if (type !== 'pong') logger.debug(SCOPE, `unhandled frame ${String(type)}`);
    } catch (err) {
      logger.warn(SCOPE, 'inbound frame processing threw', err);
    }
  }

  const transport = createTransportConnection({
    getUrl: () => daemonWsUrl(),
    shouldConnect: () => wanted,
    getReconnectDelayMs: () => RECONNECT_DELAY_MS,
    getMaxReconnectDelayMs: () => MAX_RECONNECT_DELAY_MS,
    getPingIntervalMs: () => PING_INTERVAL_MS,
    probeReachable: () => probeDaemonReachable(),
    createSocket: (url) => new WebSocket(url),
    onOpen: () => {
      // A fresh socket is a fresh handshake session.
      initiator.reset();
      void initiator.start();
    },
    onClose: () => {
      initiator.reset();
      // What the daemon said of mocks rode this socket: the next welcome says it again.
      statedMaxFrameBytes = null;
      keepMocksWord(null);
    },
    onMessage: (data) => {
      let frame: unknown;
      try {
        frame = JSON.parse(data);
      } catch (err) {
        logger.warn(SCOPE, 'dropping unparseable frame', err);
        return;
      }
      // Frames are processed strictly in arrival order: a catch-up
      // replay streams one frame per logged mutation, and dispatching
      // them concurrently races every apply for the same entity onto
      // one FIFO Web Lock — anything queued past the lock timeout
      // throws and that mutation is dropped until a reconnect
      // redelivers it. routeFrame absorbs its own errors, so the chain
      // cannot latch into a failed state.
      inboundTail = inboundTail.then(() => routeFrame(frame));
    },
    onStateChange: (state) => {
      for (const cb of [...transportSubscribers]) {
        try {
          cb(state);
        } catch (err) {
          logger.warn(SCOPE, 'transport subscriber threw', err);
        }
      }
    },
  });

  setWireSender((frame) => transport.send(frame));
  // A wire RPC must never ride a pre-welcome socket: the daemon closes
  // any non-HELLO frame that beats the handshake (1002), taking the
  // whole wire down with the errant probe — which then also holds its
  // caller hostage until the response timeout. Refusing here turns the
  // race into the fast 'daemon wire is not connected' rejection, and
  // callers re-ask off the handshake signal.
  const welcomed = (): boolean => {
    const state = initiator.state();
    return state === 'welcomed' || state === 'catching-up' || state === 'synced';
  };
  setWireRpcSender((frame) => (welcomed() ? transport.send(frame) : false));
  // A mock's frame asks the same of the wire before it leaves, and is
  // held to the limit the daemon stated.
  setTabMockWireLink({
    connected: welcomed,
    maxFrameBytes: () => statedMaxFrameBytes ?? transport.maxFrameBytes(),
  });

  initiator.subscribe((state) => {
    reportWireStatus(state, initiator.rejectReason());
  });

  // The `__global__` workspace list lands as MUTATION frames applied
  // asynchronously — re-enumerate consumed workspaces (and re-check the
  // deferred adoption) on every store change so a late-arriving
  // workspace still gets its catch-up on the current socket.
  onWorkspaceStoreChange(() => {
    adoption.recheck();
    initiator.refreshFanOut();
  });

  installed = {
    start: () => {
      wanted = true;
      transport.ensureConnected();
    },
    reconnect: () => {
      wanted = true;
      transport.reconnect();
    },
    isConnected: () => transport.isConnected(),
    transportState: () => transport.state(),
    handshakeState: () => initiator.state(),
    rejectReason: () => initiator.rejectReason(),
    subscribeHandshake: (cb) => initiator.subscribe(cb),
    subscribeTransport: (cb) => {
      transportSubscribers.add(cb);
      return () => {
        transportSubscribers.delete(cb);
      };
    },
  };
  return installed;
}
