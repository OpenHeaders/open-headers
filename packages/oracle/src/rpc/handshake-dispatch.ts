/**
 * Host-neutral handshake dispatcher.
 *
 * Owns the receive-side semantics of the four handshake messages
 * (HELLO / WELCOME / STATE_VECTOR / SYNCED) for the *responding* peer
 * — typically the desktop main process or the future LAN/WAN daemon.
 * The *initiating* peer (the extension SW today) lives in the app
 * package and drives its own state machine via the wire types in
 * `@openheaders/core/protocol`.
 *
 * Why this module is separate from {@link dispatchSyncRpc}:
 *
 *   - **Streaming output.** STATE_VECTOR's response is a stream of
 *     mutation frames terminated by SYNCED, not a single `:response`
 *     envelope. The sync-rpc dispatcher's `{ kind: 'sync' | 'async',
 *     response }` shape doesn't model that. Forcing it would either
 *     leak streaming into every other RPC's contract or hide the
 *     stream behind an opaque promise.
 *   - **Per-connection lifecycle.** HELLO produces a long-lived
 *     {@link PeerConnection}; SYNCED transitions that connection's
 *     phase. sync-rpc handlers are stateless per-message.
 *
 * The dispatcher is split into two top-level functions so the host's
 * message loop can drive the lifecycle in the natural order:
 *
 *   1. {@link evaluateHello} — pure, synchronous; returns either an
 *      accept directive (the host then builds the PeerConnection) or
 *      a reject directive (the host sends WELCOME and closes).
 *   2. {@link handleStateVector} — async; given the already-built
 *      PeerConnection, runs the responder and streams via
 *      `peerConn.reply`. Returns the post-stream telemetry.
 */

import {
  clientFactsFromHello,
  type DaemonPeerDisplayIdentity,
  emitAuditEntry,
  getIdentitySnapshot,
  hasAct,
  hasCapability,
  type IdentitySnapshot,
  isOperator,
  listDeliveredWorkspaceIds,
  markWorkspaceListDelivered,
  type ResolveDaemonPeerUserResult,
  readableWorkspaceIds,
  resolveDaemonPeerDisplayIdentity,
  resolveDaemonPeerIdentitySnapshot,
  resolveDaemonPeerUser,
  type ValidateDaemonAuthTokenOptions,
  type ValidateDaemonAuthTokenResult,
  validateDaemonAuthToken,
} from '@openheaders/core/identity';
import {
  type BackendReach,
  HANDSHAKE_REJECT_REASONS,
  HANDSHAKE_ROLES,
  type HandshakeRole,
  isCompatibleProtocol,
  PROTOCOL_VERSION,
  SYNC_HELLO_TYPE,
  SYNC_STATE_VECTOR_TYPE,
  SYNC_SYNCED_TYPE,
  SYNC_WELCOME_TYPE,
  type SyncHelloMessage,
  SyncHelloMessageSchema,
  type SyncStateVectorMessage,
  SyncStateVectorMessageSchema,
  type SyncSyncedMessage,
  type SyncWelcomeMessage,
  type SyncWelcomeMocks,
  type SyncWelcomeUser,
} from '@openheaders/core/protocol';
import { EXTENSION_WORKSPACE_GLOBAL_SCOPE } from '@openheaders/core/sync';
import { logger } from '@openheaders/core/utils';
import * as v from 'valibot';

import type { PeerClaims, PeerConnection } from '../host-runtime/peer-connection';
import { peekActiveWorkspaceId } from '../sync';
import {
  type RespondToStateVectorOptions,
  type RespondToStateVectorResult,
  respondToStateVector,
} from '../sync/handshake-responder';
import { holdsTheVaultOf } from '../sync/vault-holder';

const SCOPE = 'HandshakeDispatch';

/**
 * Identity the local host announces in WELCOME. Distinct from the
 * peer's HELLO identity carried on the {@link PeerConnection}.
 */
export interface LocalHandshakeIdentity {
  readonly role: HandshakeRole;
  readonly nodeId: string;
  readonly agent: string;
}

export type EvaluateHelloOutcome =
  | {
      readonly kind: 'accept';
      readonly hello: SyncHelloMessage;
      readonly welcome: SyncWelcomeMessage;
      /**
       * The `DaemonAuthToken` id the peer authenticated with, or null
       * when `requireAuth` is off (the gate's no-op path — only reached
       * by tests now that the host requires auth on every connection).
       * The host stamps this onto the {@link PeerConnection} so the
       * admin "Known devices" surface can join live peers to the ledger.
       */
      readonly tokenId: string | null;
      /**
       * ms-since-epoch at which that token ends, or null for a token
       * that never expires. The host stamps it beside the token id so
       * the connection ends with its token.
       */
      readonly tokenExpiresAt: number | null;
      /**
       * The user the peer acts as, resolved from the token's directory
       * binding (unbound token → the daemon operator's own user). Null
       * only on the `requireAuth`-off test seam. `deviceId` is the
       * token id — tokens are per-device credentials; `capabilities`
       * stays empty until the RBAC vocabulary lands (Phase 5 slice 2).
       */
      readonly claims: PeerClaims | null;
    }
  | {
      readonly kind: 'reject';
      readonly welcome: SyncWelcomeMessage;
      readonly reason: (typeof HANDSHAKE_REJECT_REASONS)[keyof typeof HANDSHAKE_REJECT_REASONS];
    };

/**
 * Per-handshake gating options. When `requireAuth` is true (the host
 * sets it on every connection per the unified-oracle model §4.2), the
 * dispatcher hashes `hello.authToken` and constant-time-compares against
 * the persisted daemon auth-token ledger. A miss becomes a WELCOME with
 * `reason: 'auth-required'` — the peer surfaces "this daemon requires
 * pairing" rather than a generic protocol-incompatible close.
 *
 * `requireAuth: false` makes the gate a no-op — retained only as a test
 * seam; production hosts pass `true` for loopback and LAN alike, because
 * loopback is reachable cross-user on a shared box and TCP blocks OS
 * peer-cred.
 *
 * `validate` is an optional test seam — swap in a stubbed validator to
 * exercise dispatch wiring without round-tripping `hostStorage`.
 */
export interface EvaluateHelloOptions {
  readonly requireAuth?: boolean;
  readonly validate?: (
    token: string | undefined,
    options?: ValidateDaemonAuthTokenOptions,
  ) => Promise<ValidateDaemonAuthTokenResult>;
  /** Test seam — mirrors `validate`; defaults to `resolveDaemonPeerUser`. */
  readonly resolveUser?: (tokenUserId: string | undefined) => Promise<ResolveDaemonPeerUserResult>;
  /** Test seam — the WELCOME's `user` for a bound token; defaults to `resolveDaemonPeerDisplayIdentity`. */
  readonly resolveDisplayIdentity?: (userId: string) => Promise<DaemonPeerDisplayIdentity | null>;
  /**
   * This backend's reach tier, derived by the host from its own listen
   * binding (loopback vs lan) or deployment (wan). Stamped onto the
   * WELCOME so the joining peer can render accurate reach guidance.
   * Omitted → the WELCOME carries no `reach` and the joiner treats it
   * as unknown.
   */
  readonly reach?: BackendReach;
  /**
   * The largest frame this host accepts from a peer, in bytes — the
   * limit its socket server enforces. Stamped onto the WELCOME so the
   * joiner measures what it sends. Omitted → the WELCOME carries none
   * and the joiner assumes the default.
   */
  readonly maxFrameBytes?: number;
  /**
   * This host runs mocks a peer hands it. Stamped onto the WELCOME only
   * when true, so a joiner offers this host as a place for a mock;
   * omitted or false → the WELCOME says nothing.
   */
  readonly runsMocks?: boolean;
  /**
   * This host answers its mocks at one address of its own, or has none
   * stated for them. Stamped onto the WELCOME as it is given; omitted →
   * the WELCOME says nothing.
   */
  readonly mocks?: SyncWelcomeMocks;
  /**
   * This host tells each peer what its person may do. Stamped onto the
   * WELCOME only when true, so a joiner keeps what it is told; omitted
   * or false → the WELCOME says nothing and the joiner keeps nothing.
   */
  readonly tellsActs?: boolean;
  /**
   * Whether this host serves a published copy to anyone with its link.
   * Stamped onto the WELCOME as it is given, on or off; omitted → the
   * WELCOME says nothing and the joiner keeps nothing.
   */
  readonly servesPublicCopies?: boolean;
}

/**
 * Inspect a parsed inbound frame against {@link SyncHelloMessageSchema}
 * and the local protocol compatibility band. Pure: no I/O, no socket
 * interaction. The host applies the outcome — sends the welcome frame,
 * builds the PeerConnection on accept, closes on reject.
 *
 * Throws if `frame.type` isn't `oh.sync.hello`. The host's message loop
 * is expected to route only matching frames here; any miss is a wiring
 * bug at the host level, not a runtime protocol error.
 */
export async function evaluateHello(
  frame: Record<string, unknown>,
  identity: LocalHandshakeIdentity,
  options: EvaluateHelloOptions = {},
): Promise<EvaluateHelloOutcome> {
  if (frame.type !== SYNC_HELLO_TYPE) {
    throw new Error(`evaluateHello: expected ${SYNC_HELLO_TYPE}, got ${String(frame.type)}`);
  }
  const parseResult = v.safeParse(SyncHelloMessageSchema, frame);
  if (!parseResult.success) {
    logger.warn(SCOPE, 'malformed HELLO; closing', parseResult.issues);
    const welcome: SyncWelcomeMessage = {
      type: SYNC_WELCOME_TYPE,
      accepted: false,
      reason: HANDSHAKE_REJECT_REASONS.PROTOCOL_TOO_OLD,
      protocolVersion: PROTOCOL_VERSION,
      detail: 'HELLO failed schema validation',
    };
    return { kind: 'reject', welcome, reason: HANDSHAKE_REJECT_REASONS.PROTOCOL_TOO_OLD };
  }
  const hello = parseResult.output;
  if (!isCompatibleProtocol(hello.protocolVersion)) {
    const reason =
      hello.protocolVersion > PROTOCOL_VERSION
        ? HANDSHAKE_REJECT_REASONS.PROTOCOL_TOO_NEW
        : HANDSHAKE_REJECT_REASONS.PROTOCOL_TOO_OLD;
    const welcome: SyncWelcomeMessage = {
      type: SYNC_WELCOME_TYPE,
      accepted: false,
      reason,
      protocolVersion: PROTOCOL_VERSION,
    };
    return { kind: 'reject', welcome, reason };
  }
  let tokenId: string | null = null;
  let tokenExpiresAt: number | null = null;
  let claims: PeerClaims | null = null;
  let user: SyncWelcomeUser | undefined;
  if (options.requireAuth) {
    const snapshot = getIdentitySnapshot();
    const validate = options.validate ?? validateDaemonAuthToken;
    // What the client says of itself rides the same ledger write as the
    // token's last-used stamp — display facts for the device list.
    const result = await validate(hello.authToken, { client: clientFactsFromHello(hello) });
    // The token proves the credential; the user resolution proves the
    // credential still maps to an admitted identity — a bound token
    // whose directory user was deactivated (or wiped) fails here even
    // though its hash still matches the ledger.
    const resolveUser = options.resolveUser ?? resolveDaemonPeerUser;
    const resolved: ResolveDaemonPeerUserResult | null = result.ok ? await resolveUser(result.userId) : null;
    const admittedUserId = resolved?.ok ? resolved.userId : null;
    // Audit the gate decision under the `daemon.admission` audit
    // vocabulary — a per-connect admission stamp, distinguishable from
    // the peer-admin plane's `daemon.admin` enforcement rows so report
    // surfaces can label it "admission" rather than an enforcement
    // decision. A miss is a refusal recorded against the local
    // synthetic actor for ledger continuity. On admit the actor IS the
    // resolved peer user — the gate is the first point where the
    // peer's identity is known.
    emitAuditEntry({
      actorUserId: admittedUserId ?? snapshot?.user.id ?? 'unknown',
      capability: 'daemon.admission',
      decision: admittedUserId !== null ? { allow: true } : { allow: false, reason: 'auth-required' },
    });
    if (!result.ok || !resolved?.ok) {
      const detail = !result.ok ? result.reason : resolved && !resolved.ok ? resolved.reason : 'unknown-user';
      logger.info(SCOPE, `HELLO rejected: auth required (${detail})`);
      const welcome: SyncWelcomeMessage = {
        type: SYNC_WELCOME_TYPE,
        accepted: false,
        reason: HANDSHAKE_REJECT_REASONS.AUTH_REQUIRED,
        protocolVersion: PROTOCOL_VERSION,
        // Never echo the presented secret. `reason` is a coarse enum
        // safe for the client to render ("paired token revoked",
        // "unknown token", "no token presented", "user deactivated").
        detail,
      };
      return { kind: 'reject', welcome, reason: HANDSHAKE_REJECT_REASONS.AUTH_REQUIRED };
    }
    tokenId = result.tokenId;
    tokenExpiresAt = result.expiresAt ?? null;
    claims = { userId: resolved.userId, deviceId: result.tokenId, capabilities: new Set() };
    // The person a BOUND token acts as (the client sign-in plan F0-c) —
    // display fields the joiner's "Signed in as …" line reads. An
    // unbound token is the operator's machine credential and names
    // nobody; a person the directory cannot describe names nobody too.
    if (result.userId !== undefined) {
      const resolveDisplayIdentity = options.resolveDisplayIdentity ?? resolveDaemonPeerDisplayIdentity;
      const identity = await resolveDisplayIdentity(resolved.userId);
      if (identity) user = { displayName: identity.displayName, email: identity.email };
    }
  }

  // U5.2 — carry this backend's home `Org` so the joining peer folds it
  // into its authorized Org set ("consume-first join", §6.2). Absent
  // when no identity snapshot is hydrated yet (pre-bootstrap); the
  // joiner simply skips the fold. The home-org is the right grain:
  // trust-zone-scoped workspaces bind to it, so authorizing it lets the
  // backend's synced workspaces — but not its local-org-pinned ones —
  // reach the joiner.
  const localSnapshot = getIdentitySnapshot();
  const homeOrg = localSnapshot?.orgs.get(localSnapshot.user.homeOrgId);
  // U5.9 — carry this backend's active workspace so a consume-only join
  // can adopt it (switch the joiner's active workspace once it has
  // synced down). Absent when no workspace is active on this host.
  const backendActiveWorkspaceId = peekActiveWorkspaceId();
  const welcome: SyncWelcomeMessage = {
    type: SYNC_WELCOME_TYPE,
    accepted: true,
    protocolVersion: PROTOCOL_VERSION,
    role: identity.role,
    nodeId: identity.nodeId,
    workspaceId: hello.workspaceId,
    agent: identity.agent,
    ...(homeOrg ? { org: homeOrg } : {}),
    ...(backendActiveWorkspaceId ? { activeWorkspaceId: backendActiveWorkspaceId } : {}),
    ...(options.reach ? { reach: options.reach } : {}),
    ...(user ? { user } : {}),
    ...(options.maxFrameBytes !== undefined ? { maxFrameBytes: options.maxFrameBytes } : {}),
    ...(options.runsMocks === true ? { runsMocks: true } : {}),
    ...(options.mocks !== undefined ? { mocks: options.mocks } : {}),
    ...(options.tellsActs === true ? { tellsActs: true } : {}),
    ...(options.servesPublicCopies !== undefined ? { servesPublicCopies: options.servesPublicCopies } : {}),
  };
  return { kind: 'accept', hello, welcome, tokenId, tokenExpiresAt, claims };
}

export type HandleStateVectorOutcome =
  | {
      readonly kind: 'ok';
      readonly message: SyncStateVectorMessage;
      readonly result: RespondToStateVectorResult;
    }
  | {
      readonly kind: 'rejected';
      readonly reason: 'schema-invalid' | 'connection-closed' | 'permission-denied';
      readonly detail?: string;
    };

export interface HandleStateVectorOptions {
  /** Forwarded to {@link respondToStateVector}; mirrors its options surface. */
  readonly responder?: RespondToStateVectorOptions;
  /** Test seam — swap out the responder for unit coverage of dispatch wiring. */
  readonly respond?: typeof respondToStateVector;
  /** Test seam — mirrors `respond`; defaults to `resolveDaemonPeerIdentitySnapshot`. */
  readonly resolveSnapshot?: (userId: string) => Promise<IdentitySnapshot | null>;
  /** Test seam — the delivered-row ledger's read; defaults to `listDeliveredWorkspaceIds`. */
  readonly readDeliveredWorkspaceIds?: (principalId: string) => Promise<ReadonlySet<string>>;
  /** Test seam — the delivered-row ledger's mark; defaults to `markWorkspaceListDelivered`. */
  readonly markDeliveredWorkspaceIds?: (principalId: string, workspaceIds: Iterable<string>) => Promise<void>;
}

/**
 * Validate + dispatch a STATE_VECTOR frame for an already-connected
 * peer. Returns `rejected` on schema/workspace/connection failures so
 * the host can log + decide whether to close the socket; returns `ok`
 * with the responder's telemetry on a clean run (including
 * `syncedSent: false` if the peer closed mid-stream).
 */
export async function handleStateVector(
  frame: Record<string, unknown>,
  peerConn: PeerConnection,
  options: HandleStateVectorOptions = {},
): Promise<HandleStateVectorOutcome> {
  if (frame.type !== SYNC_STATE_VECTOR_TYPE) {
    throw new Error(`handleStateVector: expected ${SYNC_STATE_VECTOR_TYPE}, got ${String(frame.type)}`);
  }
  if (!peerConn.isOpen()) {
    return { kind: 'rejected', reason: 'connection-closed' };
  }
  const parseResult = v.safeParse(SyncStateVectorMessageSchema, frame);
  if (!parseResult.success) {
    logger.warn(SCOPE, `malformed STATE_VECTOR from peer ${peerConn.peerId}`, parseResult.issues);
    return { kind: 'rejected', reason: 'schema-invalid', detail: 'state-vector schema validation failed' };
  }
  // The PeerConnection is bound to the workspace named in HELLO, but a
  // single socket carries catch-up for many scopes (U6.3): `__global__`
  // then each consumed workspace. Each STATE_VECTOR names its own
  // scope; the responder reads + streams that scope's log directly, so
  // the guard is per-frame (the scope on the message) — never the
  // connection's HELLO workspace.
  const message = parseResult.output;

  // Per-scope read gate (Phase 5 slice 2). The catch-up subject is the
  // user the peer acts as — resolved fresh per frame so a revoked grant
  // bites the NEXT scope request, not just the next connection. The
  // `__global__` scope carries workspace-list metadata and gates on
  // `workspace.list` (any admitted user); real scopes need a
  // `workspace.read` grant. `claims` is null only on the
  // `requireAuth`-off test seam, which keeps its ungated behavior. A
  // deny answers SYNCED with an EMPTY vector — "caught up against an
  // empty workspace" — mirroring the cross-org shape, so the peer's
  // scope loop proceeds without stalling and without learning the
  // scope's node ids or history depth.
  let responderOptions = options.responder;
  // Set when the `__global__` catch-up runs row-filtered: the ledger is
  // marked for this principal once the responder's SYNCED is on the wire.
  let markDeliveredFor: string | null = null;
  const resolveSnapshot = options.resolveSnapshot ?? resolveDaemonPeerIdentitySnapshot;
  if (peerConn.claims) {
    const snapshot = await resolveSnapshot(peerConn.claims.userId);
    const isGlobalScope = message.workspaceId === EXTENSION_WORKSPACE_GLOBAL_SCOPE;
    const capability = isGlobalScope ? ('workspace.list' as const) : ('workspace.read' as const);
    const decision = isGlobalScope
      ? hasCapability(snapshot, capability)
      : hasAct(snapshot, 'workspace:read', { workspaceId: message.workspaceId });
    emitAuditEntry({
      actorUserId: peerConn.claims.userId,
      capability,
      ...(isGlobalScope ? {} : { act: 'workspace:read' as const, workspaceId: message.workspaceId }),
      decision,
    });
    if (!decision.allow) {
      const syncedFrame: SyncSyncedMessage = {
        type: SYNC_SYNCED_TYPE,
        workspaceId: message.workspaceId,
        stateVectorAfter: {},
      };
      peerConn.reply(syncedFrame);
      return { kind: 'rejected', reason: 'permission-denied', detail: decision.reason };
    }
    // The person's half of the vault's reach: reading a workspace is
    // not reading its vault, so a peer whose person does not hold it is
    // caught up without it on the host's own device too — whatever the
    // transport said of where the peer sits.
    if (!isGlobalScope && !holdsTheVaultOf(snapshot, message.workspaceId)) {
      responderOptions = { ...responderOptions, withholdSameDeviceOnly: true };
    }
    // Per-row read gate on the `__global__` workspace-list scope
    // (Phase 5 slice 2): `workspace.list` admits any directory user to
    // the scope, but each ROW is a workspace's metadata — stream only
    // the rows the peer holds `workspace.read` on. The operator
    // (LocalAdmin) reads every row through the same resolver branch, so
    // the filter stays unset and the solo tier keeps its exact catch-up
    // shape.
    //
    // The replay resumes from the presented vector; a granted workspace
    // the delivered-row ledger has not marked for this principal (a
    // grant that landed while they were away, a re-grant after a
    // revoke, a first join since the ledger exists) streams its full
    // row history on top (the workspace-list scope plan, Part 4), and
    // the ledger marks what the user then holds once SYNCED went out.
    if (isGlobalScope && snapshot && !isOperator(snapshot)) {
      const readDelivered = options.readDeliveredWorkspaceIds ?? listDeliveredWorkspaceIds;
      const delivered = await readDelivered(snapshot.principal.id);
      const reveal = new Set(readableWorkspaceIds(snapshot).filter((workspaceId) => !delivered.has(workspaceId)));
      markDeliveredFor = snapshot.principal.id;
      responderOptions = {
        ...responderOptions,
        workspaceListRowFilter: (rowWorkspaceId) =>
          hasAct(snapshot, 'workspace:read', { workspaceId: rowWorkspaceId }).allow,
        workspaceListRevealIds: reveal,
      };
    }
  }

  const respond = options.respond ?? respondToStateVector;
  const result = await respond(message, { send: (f) => peerConn.reply(f) }, responderOptions);
  if (markDeliveredFor !== null && result.syncedSent && peerConn.claims) {
    // SYNCED on the wire means the peer holds every admitted row up to
    // the hub's vector. The set is re-judged against a fresh snapshot
    // so a grant revoked during the stream is not marked as held — the
    // offer's own re-judge posture. A failed write leaves the pair
    // unmarked, which only costs the next join a redundant reveal.
    try {
      const fresh = await resolveSnapshot(peerConn.claims.userId);
      const held =
        fresh && !isOperator(fresh) && fresh.principal.id === markDeliveredFor ? readableWorkspaceIds(fresh) : [];
      if (held.length > 0) {
        const markDelivered = options.markDeliveredWorkspaceIds ?? markWorkspaceListDelivered;
        await markDelivered(markDeliveredFor, held);
      }
    } catch (err) {
      logger.warn(SCOPE, `delivered-row ledger mark failed for peer ${peerConn.peerId}`, err);
    }
  }
  return { kind: 'ok', message, result };
}

/** Self-document the set of handshake message types this dispatcher recognizes. */
export const HANDSHAKE_MESSAGE_TYPES: ReadonlySet<string> = new Set([
  SYNC_HELLO_TYPE,
  SYNC_WELCOME_TYPE,
  SYNC_STATE_VECTOR_TYPE,
  SYNC_SYNCED_TYPE,
]);

export { HANDSHAKE_ROLES };
