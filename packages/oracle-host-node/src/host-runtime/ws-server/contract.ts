// ── Public contract — options + server API + peer snapshots ────────

import type { IncomingMessage } from 'node:http';
import type { SyncWelcomeMocks } from '@openheaders/core/protocol';
import type { BrowserKind } from '@openheaders/core/utils';
import type { LocalHandshakeIdentity } from '@openheaders/oracle/rpc';
import type { PairingHttpHandler } from '../pairing-http';

export type WsUpgradeVerdict = { readonly ok: true } | { readonly ok: false; readonly reason: string };

/**
 * Admission seam for accepted upgrades — declared structurally here so
 * the transport stays independent of the daemon spine's admission
 * module (same discipline as `SpineStatusStore`). When present, every
 * accepted socket is admitted before its HELLO gate runs, and
 * `auth-required` HELLO rejects feed the caller's brute-force limiter.
 */
export interface WsAdmissionHooks {
  /** Refuse (close 1008) or admit one accepted upgrade before HELLO. */
  admitUpgrade(request: IncomingMessage): WsUpgradeVerdict;
  /** Count one failed HELLO authentication for this peer. */
  recordAuthFailure(request: IncomingMessage): void;
  /** Peer address for log lines — trusted-proxy-aware when configured. */
  resolvePeer(request: IncomingMessage): string;
}

/** The authenticated subject a peer-plane RPC runs as — the HELLO
 *  claims' user + device (token) identity, plus the socket's loopback
 *  classification for planes whose action is same-device-only (the
 *  companion-reveal plane fronting this machine's window). */
export interface WsPeerRpcContext {
  readonly userId: string;
  readonly deviceId?: string;
  readonly isLoopback?: boolean;
}

/**
 * Peer-facing RPC seam — declared structurally here (same discipline
 * as {@link WsAdmissionHooks}) so the transport stays independent of
 * the daemon spine's admin plane. Consulted for post-handshake frames
 * the sync dispatcher does not own, BEFORE the silently-ignore
 * fallback: when `owns(type)` answers true the frame is dispatched as
 * the peer's authenticated user and the result (or a thrown error)
 * rides the standard `<type>:response` reply. Claims-less connections
 * (the `requireAuth`-off test seam) never reach this seam — an
 * unauthenticated peer has no subject to gate as.
 */
export interface WsPeerRpcHooks {
  /** Does this seam own `type`? Unowned frames stay silently ignored. */
  owns(type: string): boolean;
  /** Gate + dispatch one owned frame as the authenticated peer. */
  dispatch(message: Record<string, unknown>, peer: WsPeerRpcContext): Promise<unknown>;
}

/**
 * Peer-facing PUSH seam — one-way inbound frames that never get a
 * `<type>:response` reply (the telemetry plane's lifecycle batches,
 * request/response correlation frames the consumer resolves itself).
 * Declared structurally like {@link WsPeerRpcHooks}; consulted for
 * post-handshake frames the sync dispatcher does not own, BEFORE the
 * RPC seam — a hot streaming path must not pay for (or trigger) the
 * RPC reply machinery. The handler receives the delivering peer's
 * registry summary so it can route by authenticated identity
 * (`nodeId`), never by anything the frame claims about itself.
 */
export interface WsPeerPushHooks {
  /** Does this seam own `type`? Unowned frames fall through to the RPC seam. */
  owns(type: string): boolean;
  /** Consume one owned frame from the identified peer. Must not throw. */
  handle(message: Record<string, unknown>, peer: PeerSummary): void;
}

export interface OracleWsServerOptions {
  /** Bind address — `127.0.0.1` for local-only, `0.0.0.0` for LAN. */
  host?: string;
  /** TCP port; defaults to `WS_PORT` so all components agree. */
  port?: number;
  /**
   * Identity this server announces in WELCOME frames. The host
   * typically passes `{ role: 'desktop', nodeId, agent: '@openheaders/desktop@<ver>' }`.
   * Required — without it the server has no identity to advertise and
   * the state-vector handshake can't run.
   */
  handshakeIdentity: LocalHandshakeIdentity;
  /**
   * Optional sibling HTTP handler — invoked on every non-upgrade
   * request that hits the bound socket. The handler must return
   * `true` when it owns the response (sync or pending async); the
   * server emits a bare 400 fallback when it returns `false`. Used
   * by the pairing device-flow surface (U3.3) to expose `/pair/<code>`
   * without spinning a second port. See {@link createPairingHttpHandler}.
   */
  httpRequestHandler?: PairingHttpHandler;
  /**
   * Optional admission seam — Origin/Host matrix + brute-force limiter
   * evaluated per accepted upgrade, before the HELLO gate. Absent (test
   * harnesses, legacy callers) every upgrade is admitted, matching the
   * pre-Phase-3 behavior.
   */
  admission?: WsAdmissionHooks;
  /**
   * Optional peer-facing RPC seam (admin-console slice) — see
   * {@link WsPeerRpcHooks}. Absent = every non-sync channel keeps the
   * silently-ignore posture.
   */
  peerRpc?: WsPeerRpcHooks;
  /**
   * Optional peer-facing push seam (telemetry plane) — see
   * {@link WsPeerPushHooks}. Consulted before `peerRpc`; absent =
   * push-shaped channels keep the silently-ignore posture.
   */
  peerPush?: WsPeerPushHooks;
  /**
   * The checked-out HEAD stamp of the git working tree a scope's
   * workspace is bound to, or null when it is not bound (the git-sync
   * plan §3.5). Consulted per STATE_VECTOR and stamped onto that
   * scope's SYNCED so a peer can tell the person when this host moved
   * between two of its connects. Absent = no SYNCED carries a head.
   */
  scopeGitHead?: (workspaceId: string) => string | null;
  /**
   * This host runs mocks a peer hands it — stated to each peer on its
   * WELCOME. Set only by a host composed with a door for mocks; absent
   * = the WELCOME says nothing and no peer offers this host as a place.
   */
  runsMocks?: boolean;
  /**
   * This host answers its mocks at one address of its own, or has none
   * stated for them — stated to each peer on its WELCOME. Set only by a
   * server; absent = the WELCOME says nothing.
   */
  mocks?: SyncWelcomeMocks;
  /**
   * This host tells each peer what its person may do — stated to each
   * peer on its WELCOME. Set only by a host composed with the module
   * that tells; absent = the WELCOME says nothing and a peer keeps none.
   */
  tellsActs?: boolean;
  /**
   * Whether this host serves a published copy to anyone with its link —
   * stated to each peer on its WELCOME, on or off. Set only by a host
   * that knows its own switch; absent = the WELCOME says nothing and a
   * peer keeps none.
   */
  servesPublicCopies?: boolean;
  /**
   * Override the per-connection loopback classification. Defaults to
   * `isLoopbackRemote` over the socket's remote address. A real
   * bind always sees `127.0.0.1` for same-host clients, so this seam
   * lets fault-injection tests simulate an off-device (LAN/WAN) peer to
   * exercise the WS-B reach gate (plan §10). Production never sets it.
   */
  classifyLoopback?: (remoteAddress: string | undefined) => boolean;
  /**
   * Override the server-driven heartbeat sweep cadence (ms). Defaults to
   * `HEARTBEAT_INTERVAL_MS`; tests set a short interval to exercise
   * dead-peer eviction without a 30s wait. Production never sets it.
   */
  heartbeatIntervalMs?: number;
  /**
   * Override the concurrent-connection cap. Defaults to
   * `MAX_CONCURRENT_CONNECTIONS`; tests set a tiny cap to exercise the
   * over-capacity refusal without opening hundreds of sockets.
   * Production never sets it.
   */
  maxConnections?: number;
}

/**
 * Lightweight snapshot of a connected peer — what status reporters and
 * admin surfaces need to know without holding a reference to the
 * underlying `PeerConnection`.
 *
 * `isLoopback` classifies the socket's origin for reporting + reach
 * decisions (e.g. same-device secret sync). It no longer gates auth —
 * every peer authenticates regardless of origin — but admin surfaces
 * still distinguish a same-device peer from a LAN one.
 */
export interface PeerSummary {
  readonly peerId: string;
  readonly role: string;
  readonly agent: string;
  /** The browser the peer announced at HELLO; absent on hosts that are
   *  not a browser page and on clients that predate the field. */
  readonly browser?: BrowserKind;
  readonly workspaceId: string;
  /** The peer's HELLO nodeId — its HLC minting identity. Broadcast
   *  exclusion matches an envelope's `hlc.nodeId` against this so a
   *  relayed mutation never bounces straight back to its sender. */
  readonly nodeId: string;
  /** The peer's HELLO installId — its stable per-install identity,
   *  invariant across reconnects and active-workspace changes (unlike
   *  `nodeId`). Null on older clients that don't send one; peer-scoped
   *  server state (telemetry watch partitions) falls back to `nodeId`. */
  readonly installId: string | null;
  readonly tokenId: string | null;
  /** The user the peer acts as (resolved at HELLO from the token's
   *  directory binding; unbound tokens resolve to the daemon operator).
   *  Null only on the `requireAuth`-off test seam. */
  readonly userId: string | null;
  readonly isLoopback: boolean;
}

export type PeerChangeKind = 'connect' | 'disconnect';

export interface PeerChangeEvent {
  readonly kind: PeerChangeKind;
  readonly peer: PeerSummary;
  /**
   * On a `disconnect`: why the server itself closed the socket.
   * `frame-too-large` — the peer sent a frame over the inbound limit.
   * Absent for every other close.
   */
  readonly cause?: 'frame-too-large';
}

export type PeerChangeListener = (event: PeerChangeEvent) => void;

export interface OracleWsServer {
  /** Fan a typed broadcast to every connected peer past handshake. */
  broadcast(type: string, payload: unknown): void;
  /**
   * Fan a pre-shaped JSON-serializable frame to every connected peer
   * past handshake — used by senders whose wire shape is NOT a
   * `{ type, payload }` envelope (e.g. mutation-stream frames carry
   * `workspaceId` + `envelope` at the top level). The frame must
   * already include a top-level `type` field; this method does not
   * wrap or rename anything.
   *
   * `opts.loopbackOnly` restricts the fan-out to same-device (loopback)
   * peers — the WS-B reach gate for frames carrying a same-device-only
   * secret (vault mutations). Off-device (LAN/WAN) peers are skipped.
   * Defaults to all peers; the caller classifies the frame (it owns the
   * typed envelope) and this transport enforces per-socket reach.
   *
   * `opts.excludeNodeId` skips the peer whose HELLO nodeId matches —
   * the hub relay's "don't bounce a mutation back to its sender" gate.
   * A nodeId that matches no peer (e.g. this host's own) is a no-op.
   *
   * `opts.filterPeer` is the per-peer authorization filter (Phase 5
   * slice 2): the caller classifies the frame (it owns the typed
   * envelope + capability resolution) and this transport applies the
   * verdict per socket. A peer whose summary returns `false` is
   * skipped. Absent = every ready peer receives the frame.
   */
  broadcastFrame(
    frame: Record<string, unknown>,
    opts?: { loopbackOnly?: boolean; excludeNodeId?: string; filterPeer?: (peer: PeerSummary) => boolean },
  ): void;
  /** Number of connected peers past handshake — used for status logs. */
  connectedCount(): number;
  /**
   * The set of `DaemonAuthToken` ids that map to a peer connected
   * right now. Derived live from the peer registry — no independent
   * bookkeeping. Every authenticated peer carries a tokenId now that
   * auth is mandatory; a null tokenId only arises on the `requireAuth`-
   * off test seam and is excluded. Feeds the admin "Known devices"
   * surface (U3.4).
   */
  connectedTokenIds(): ReadonlySet<string>;
  /**
   * Force-disconnect every connected peer authenticated with the given
   * `DaemonAuthToken` id. Returns the number of sockets closed. Called
   * when a token is revoked so the kill-switch takes effect on the *live*
   * connection — not just on the peer's next HELLO. Without this a revoked
   * peer keeps receiving broadcasts + issuing RPCs until it voluntarily
   * disconnects (which a malicious peer never does). The close fires each
   * socket's `'close'` handler, reusing the same registry cleanup +
   * `disconnect` emission as any other drop; the peer's reconnect attempt
   * then re-validates against the now-revoked ledger and gets
   * `auth-required` (→ re-pair UX).
   */
  closePeersByTokenId(tokenId: string): number;
  /**
   * Snapshot of every connected peer past handshake. Used by status
   * reporters that bootstrap from the current state before subscribing.
   */
  listConnectedPeers(): readonly PeerSummary[];
  /**
   * Subscribe to peer connect/disconnect events. Fired AFTER the peer
   * registry update so a `listConnectedPeers()` call inside the listener
   * reflects the post-event state. Returns an unsubscribe function.
   */
  subscribePeerChange(listener: PeerChangeListener): () => void;
  /** Stop accepting connections and close all open ones. Idempotent. */
  close(): Promise<void>;
}
