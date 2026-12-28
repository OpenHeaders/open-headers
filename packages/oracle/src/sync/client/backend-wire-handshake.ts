import {
  clearBackendOrgConflict,
  getBackend,
  recordBackendIdentityChange,
  recordBackendOrgConflict,
  resolvePendingBackendIdentityChange,
  setBackendMocksAddress,
  setBackendReach,
  setBackendRunsMocks,
} from '@openheaders/core/backends';
import { claimJoinedOrg, getOrgBackendBindings } from '@openheaders/core/identity';
import { type HandshakeRejectReason, type HandshakeRole, isBackendEvictingReason } from '@openheaders/core/protocol';
import { type BrowserKind, logger, type PlatformKind } from '@openheaders/core/utils';
import {
  getWorkspace,
  listWorkspaces,
  peekActiveWorkspaceId,
  setActiveWorkspaceById,
} from '../../workspace/extension-workspace-store';
import { getOrCreateWorkspaceService, releaseWorkspaceService } from '../service';
import { applyWorkspaceSnapshot } from '../snapshot-applier';
import { recordWorkspaceSnapshotWatermark } from '../snapshot-watermark';
import { readWorkspaceStateVector } from '../state-vector-reader';
import { heedWelcomeTellsActs } from './acts-receiver';
import { type BackendWireHandle, setBackendMaxFrameBytes } from './backend-connection-manager';
import { applyPeerStateVectorToPendingOut, flushPendingOutToBackend } from './mutation-forwarder';
import { heedWelcomeServesPublicCopies } from './public-copies-welcome';
import { foldScopeGitHead, type ScopeGitHeadChange } from './scope-git-head-tracker';
import { createSyncHandshakeInitiator } from './sync-handshake-initiator';
import { reportBackendSyncStatus } from './sync-status-aggregate';

const SCOPE = 'BackendWireHandshake';

/**
 * The host-bound edges of the per-wire handshake wiring. Everything
 * else — workspace store, identity, pending-out flush, status slots —
 * is shared oracle/core state reached directly.
 */
export interface BackendWireHandshakeDeps {
  /** The role this host announces in HELLO (extension, desktop, …). */
  readonly role: HandshakeRole;
  /** Diagnostic agent string (e.g. `'@openheaders/extension@5.0.0'`). */
  readonly getAgent: () => string;
  /** The browser this host runs in, for HELLO's `browser`; only
   *  browser-page hosts set it. */
  readonly browser?: BrowserKind;
  /** The operating system this client runs on, for HELLO's `platform`. */
  readonly platform?: PlatformKind;
  /** The machine's own name, for HELLO's `deviceName`; a browser page has none. */
  readonly deviceName?: string;
  /**
   * Stable per-install identity for HELLO's `installId`, or null when
   * the host has none hydrated. Must not vary with the active
   * workspace — the server re-binds peer-scoped state (telemetry watch
   * partitions) to it across reconnects.
   */
  readonly getInstallId?: () => string | null;
  /**
   * Optional host hook fired after each scope's SYNCED, once the
   * pending-out queue has flushed. The extension pushes its current
   * awareness presence snapshot here so the peer folds this host's
   * surfaces immediately rather than on next activity; a host without
   * an awareness client plane omits it.
   */
  readonly onSyncedPresencePush?: () => void;
  /**
   * Optional host hook fired once per backend Org on its FIRST join
   * over a network wire — a share reached this install (the telemetry
   * v2 plan §4). The desktop app's own loopback wire is pairing, never
   * a share, and never fires it.
   */
  readonly onJoinedOrg?: (orgId: string) => void;
  /**
   * Optional host hook fired when a backend answers a workspace's
   * catch-up on a different checked-out HEAD than its previous answer
   * (the git-sync plan §3.5) — once per change, never on the first
   * SYNCED. The host fans it to its surfaces as the
   * `workspaceGitHeadChanged` broadcast; a host without a workbench
   * omits it.
   */
  readonly onScopeGitHeadChanged?: (change: ScopeGitHeadChange) => void;
}

export interface SyncHandshakeHandles {
  initiator: ReturnType<typeof createSyncHandshakeInitiator>;
  tryAdoptPendingWorkspace: () => void;
  /**
   * True when the backend has ACTIVELY REJECTED this peer (revoked/rotated
   * token → `auth-required`, or protocol mismatch) — as opposed to being
   * unreachable. Sticky: set on a rejecting `onRejected`, cleared only on a
   * clean `onSynced`, so it survives the reconnect-backoff flap that resets
   * the FSM's live `rejectReason()` to null on every attempt. The
   * offline-fallback election reads it (audit X-1) so a revoked peer treats
   * itself as *evicted, not offline* and banners instead of self-electing an
   * exclusive credential against the still-live backend.
   */
  isBackendEvicting: () => boolean;
}

/**
 * Build the handshake coordinator for one backend wire — one initiator
 * instance per connection (the multi-backend plan §3). Everything that
 * used to read the singular primary record reads the wire instead: the
 * send path, the auth token, the Org provenance stamp, and the fan-out
 * enumeration (only workspaces whose Org is bound to THIS backend).
 */
export function createSyncHandshakeForWire(
  wire: BackendWireHandle,
  deps: BackendWireHandshakeDeps,
): SyncHandshakeHandles {
  // Backend's active workspace id from WELCOME, held until that workspace
  // syncs down. The handshake fires before the joined Org's workspaces
  // arrive, so adoption is deferred to a later workspace-store change.
  let pendingAdoptWorkspaceId: string | null = null;

  // Sticky most-recent reject reason (audit X-1). The FSM's `rejectReason()`
  // is reset to null on every reconnect attempt, so a peer being repeatedly
  // kicked flaps auth-required → null → auth-required — too flaky for the
  // election's safety gate. This survives until a clean `onSynced` proves
  // the backend accepted us again (e.g. after re-pairing).
  let lastRejectReason: HandshakeRejectReason | null = null;

  const tryAdoptPendingWorkspace = (): void => {
    if (!pendingAdoptWorkspaceId) return;
    if (!getWorkspace(pendingAdoptWorkspaceId)) return;
    const id = pendingAdoptWorkspaceId;
    pendingAdoptWorkspaceId = null;
    void setActiveWorkspaceById(id).catch((err: unknown) => {
      logger.warn(SCOPE, 'join → adopt: could not promote the backend workspace to active', err);
    });
  };

  const initiator = createSyncHandshakeInitiator({
    send: (frame) => wire.send(frame as Record<string, unknown>),
    role: deps.role,
    getActiveWorkspaceId: () => peekActiveWorkspaceId(),
    getNodeId: (workspaceId) => {
      const svc = getOrCreateWorkspaceService(workspaceId);
      try {
        return svc.context.nodeId;
      } finally {
        releaseWorkspaceService(workspaceId);
      }
    },
    getAgent: deps.getAgent,
    browser: deps.browser,
    platform: deps.platform,
    deviceName: deps.deviceName,
    getInstallId: deps.getInstallId,
    getAuthToken: () => {
      const raw = wire.record().authToken;
      return raw && raw.length > 0 ? raw : null;
    },
    readStateVector: (workspaceId) => readWorkspaceStateVector(workspaceId),
    // Only workspaces whose Org is bound to THIS backend — the fan-out
    // never pulls another backend's scopes over this wire (routing
    // invariant 1's read-side mirror). Adopted workspace is sequenced
    // first so a mid-fan-out host death still leaves the user on a
    // synced workspace.
    listConsumedWorkspaceIds: () => {
      const bindings = getOrgBackendBindings();
      const ids = listWorkspaces()
        .filter((ws) => bindings.get(ws.orgId) === wire.backendId)
        .map((ws) => ws.id);
      if (pendingAdoptWorkspaceId && ids.includes(pendingAdoptWorkspaceId)) {
        const adopt = pendingAdoptWorkspaceId;
        return [adopt, ...ids.filter((id) => id !== adopt)];
      }
      return ids;
    },
    // A snapshot re-materializes the sender's state as this host's own
    // commits, so the rows alone never cover the sender's nodes; the
    // watermark logged after them is what the next STATE_VECTOR
    // presents, and the sender then streams only the delta above the
    // snapshot instead of answering with a snapshot on every join.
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
    onSynced: async (scope, peerVector, gitHead) => {
      // A clean sync proves the backend accepted us — clear any sticky
      // eviction so the offline election treats a later partition as a
      // genuine outage again (audit X-1).
      lastRejectReason = null;
      await applyPeerStateVectorToPendingOut(wire.backendId, peerVector);
      await flushPendingOutToBackend(wire.backendId);
      // The host moved its checked-out HEAD since this workspace's last
      // catch-up — the edits just flushed landed on the branch it is on
      // NOW (§3.5); the person hears it once.
      const headChange = foldScopeGitHead(scope, gitHead);
      if (headChange) deps.onScopeGitHeadChanged?.(headChange);
      tryAdoptPendingWorkspace();
      // Awareness is ephemeral and only flows on local publish events.
      // The host pushes its current snapshot now so the peer folds this
      // host's surfaces into its store immediately rather than waiting
      // for next activity.
      deps.onSyncedPresencePush?.();
    },
    onRejected: (reason, detail) => {
      // Remember the rejection (audit X-1) so the offline-fallback election
      // can tell "backend evicted me" from "backend is down."
      lastRejectReason = reason;
      logger.warn(SCOPE, `sync handshake rejected: ${reason}${detail ? ` — ${detail}` : ''}`);
    },
    onReach: (reach) => {
      // Keyed by THIS wire's record — each backend's WELCOME owns only
      // its own entry, so two backends' tiers never clobber each other.
      void setBackendReach(wire.backendId, reach).catch((err: unknown) =>
        logger.warn(SCOPE, 'backendReach write failed', err),
      );
    },
    // A backend that states no limit keeps the one the wire opened with.
    onMaxFrameBytes: (bytes) => {
      if (bytes !== null) setBackendMaxFrameBytes(wire.backendId, bytes);
    },
    // Kept by THIS wire's record, as the reach is: a backend that does
    // not say it runs mocks holds no entry.
    onRunsMocks: (runs) => {
      void setBackendRunsMocks(wire.backendId, runs).catch((err: unknown) =>
        logger.warn(SCOPE, 'backendMockPlaces write failed', err),
      );
    },
    // A server's own word, kept beside the yes: the address its mocks
    // answer at, or that none is stated; a backend that says nothing
    // holds no entry.
    onMocksAddress: (said) => {
      void setBackendMocksAddress(wire.backendId, said).catch((err: unknown) =>
        logger.warn(SCOPE, 'backendMockAddresses write failed', err),
      );
    },
    onTellsActs: (tells) => heedWelcomeTellsActs(wire.backendId, tells),
    onServesPublicCopies: (serves) => heedWelcomeServesPublicCopies(wire.backendId, serves),
    // First-join only — a reconnect must NOT re-adopt, otherwise the
    // re-sent WELCOME would overwrite a local active-workspace switch
    // the user made since.
    onJoinedOrg: async (org, backendActiveWorkspaceId) => {
      // Provenance: the WELCOME rode this wire, so the Org binds to its
      // registry record (the multi-backend plan §2). The claim enforces
      // Org uniqueness: an Org already bound to a different, still-
      // present backend is refused — never re-bound, never
      // double-consumed. Its mirror, one record one Org, resolves by
      // the wire's trust posture: on loopback whatever answers is this
      // device's own installation and replaces the previous binding;
      // over the network a different identity behind a still-valid
      // credential is shown and accepted by the person, never absorbed.
      const result = await claimJoinedOrg(org, wire.backendId, {
        onIdentityChange: wire.isLoopback() ? 'replace' : 'refuse',
      });
      if (result.outcome === 'identity-changed') {
        const [previous] = result.previousOrgs;
        reportBackendSyncStatus(wire.backendId, {
          state: 'yellow',
          message: `A different server answers here — "${org.name}" now, "${previous.name}" before — not joined until you accept it`,
          context: { reason: 'identity-changed', orgId: org.id, previousOrgId: previous.id },
        });
        await recordBackendIdentityChange({
          backendId: wire.backendId,
          previousOrgId: previous.id,
          previousOrgName: previous.name,
          nextOrgId: org.id,
          nextOrgName: org.name,
          resolution: 'pending',
        });
        logger.warn(
          SCOPE,
          `backend ${wire.backendId} answers as Org ${org.id}, bound to Org ${previous.id} — join held for the person's accept`,
        );
        return;
      }
      if (result.outcome === 'refused') {
        // Surface the conflict on this backend's row (dot + tooltip).
        // Temporal like every slot write — a later synced report for the
        // wire's own Orgs overwrites it; the refused Org simply never
        // appears among the row's consumed Orgs.
        const provider = getBackend(result.boundBackendId);
        const providerLabel = provider ? provider.label.trim() || provider.url : 'another back-end';
        reportBackendSyncStatus(wire.backendId, {
          state: 'yellow',
          message: `Org "${org.name}" is already provided by ${providerLabel} — not joined`,
          context: { reason: 'org-conflict', orgId: org.id, boundBackendId: result.boundBackendId },
        });
        // Durable twin of the slot report — persists until this backend
        // successfully claims the Org or its record is removed, so the
        // connections list keeps the conflict visible under the row.
        await recordBackendOrgConflict({
          backendId: wire.backendId,
          orgId: org.id,
          orgName: org.name,
          boundBackendId: result.boundBackendId,
        });
        logger.warn(
          SCOPE,
          `backend ${wire.backendId} claims Org ${org.id}, already provided by backend ${result.boundBackendId} — join refused`,
        );
        return;
      }
      // Accepted — a durable conflict row for this (backend, Org) pair is
      // resolved (the old binding was stale, or the provider was removed).
      await clearBackendOrgConflict(wire.backendId, org.id);
      const [replaced] = result.replaced;
      if (replaced) {
        // The loopback replacement: the row tells the person what
        // happened under the connection and stays until dismissed.
        await recordBackendIdentityChange({
          backendId: wire.backendId,
          previousOrgId: replaced.id,
          previousOrgName: replaced.name,
          nextOrgId: org.id,
          nextOrgName: org.name,
          resolution: 'replaced',
        });
        logger.info(
          SCOPE,
          `backend ${wire.backendId} answers as Org ${org.id} — Org ${replaced.id} answered before; the previous binding was replaced`,
        );
      } else {
        // A join that follows the person's accept resolves the pending row.
        await resolvePendingBackendIdentityChange(wire.backendId);
      }
      if (result.firstJoin && backendActiveWorkspaceId) {
        pendingAdoptWorkspaceId = backendActiveWorkspaceId;
        tryAdoptPendingWorkspace();
      }
      if (result.firstJoin && !wire.isLoopback()) deps.onJoinedOrg?.(org.id);
      logger.info(SCOPE, `joined backend Org ${org.id} — its workspaces will sync down`);
    },
  });

  return {
    initiator,
    tryAdoptPendingWorkspace,
    isBackendEvicting: () => isBackendEvictingReason(lastRejectReason),
  };
}
