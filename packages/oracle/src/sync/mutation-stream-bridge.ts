/**
 * Host-neutral inbound bridge for `oh.sync.mutation` /
 * `oh.sync.mutationBatch` frames (Phase C C8 / C9).
 *
 * Lives in oracle (not in either app) so the extension SW, desktop
 * main, and the future daemon share one source of truth for:
 *
 *   - **Dedup state** — the seen-mutationId set that breaks echo
 *     loops between two peers that both apply + re-broadcast every
 *     envelope they see.
 *   - **Apply contract** — single envelopes wrap into a synthetic
 *     one-mutation batch so the oracle's all-or-nothing semantics
 *     fire identically for both wire shapes.
 *
 * The seen-set is process-wide. That's correct because a single host
 * has a single oracle today and either everything routes through it
 * or nothing does. The cap is generous (10k entries ≈ 500 typical
 * gestures); eviction is FIFO via `Set` insertion order.
 *
 * **What this file does NOT do:**
 *   - parse the wire frame (the caller already did)
 *   - decide whether to forward the resulting broadcast back out
 *     over WS — that's the per-host forwarder's call, using
 *     {@link hasRecentlyApplied} to skip echoes
 *   - apply the seen-set to outbound. Outbound forwarders consult
 *     {@link hasRecentlyApplied} themselves.
 *
 * **C11 dedup contract:**
 *
 *   1. **The oracle's commit point** — the correctness layer. Before
 *      any store write it asks the durable mutation log which of the
 *      batch's ids it already holds; a known envelope is a duplicate
 *      (not applied, not appended, not broadcast, no intent derived)
 *      on every host and across every restart.
 *   2. **This bridge** — the in-flight echo filter. `SEEN_MUTATION_IDS`
 *      + `INBOUND_IN_FLIGHT` let the outbound forwarders recognize an
 *      inbound envelope while its own broadcast fires, and the early
 *      return below saves the round-trip into `applySyncRequest` for
 *      an envelope this process just applied. An optimization, never
 *      the correctness layer: both sets start empty on every boot.
 *   3. **Document store** (`core/sync/store`) — its own
 *      `appliedMutationIds` set, the in-batch guard behind the commit
 *      point.
 *
 * Any redelivery path — wire echo, multi-transport, reconnect replay,
 * snapshot+delta overlap — is a no-op at the commit point whichever
 * layer in front of it was bypassed. Non-negotiable per the design
 * doc; tests in `mutation-id-dedup.test.ts` pin the WS-redelivery path
 * across a simulated restart.
 */

import { workspaceListed, workspacesListed } from '@openheaders/core/arrival-trust';
import {
  authorizedOrgIds,
  emitAuditEntry,
  getIdentitySnapshot,
  grantWorkspaceRole,
  hasAct,
  hasCapability,
  type IdentitySnapshot,
  isOperator,
  isServerAloneKind,
  type WorkspaceAct,
} from '@openheaders/core/identity';
import { resolveWorkspaceVisibility } from '@openheaders/core/schemas';
import {
  computeInverseSpec,
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  EXTENSION_WORKSPACES_SET_PATH,
  filterEnvelopesByOrg,
  isHostLocalMutation,
  type MutationBatch,
  type MutationBody,
  type MutationEnvelope,
} from '@openheaders/core/sync';
import { logger } from '@openheaders/core/utils';

import { holdWorkspace } from '../entity/arrival-trust-store';
import { getWorkspace } from '../workspace/extension-workspace-store';
import { makeOracleInverseAccess } from './activity/activity-inverse-builder';
import { rememberPriorForMutation } from './activity/activity-priors';
import { getOracleHostHooks } from './host-hooks';
import { applySyncRequest } from './service';
import { getOracleForWorkspace } from './service/accessors';

const SEEN_MUTATION_IDS = new Set<string>();
const SEEN_CAP = 10_000;

/**
 * Inbound ids whose apply is in flight. The oracle publishes each
 * broadcast synchronously INSIDE the apply — before the seen-set write
 * lands — so the outbound forwarders' echo check must also see the
 * batch currently being applied, or every inbound envelope re-forwards
 * to the backend once (audit-log spam; store-level dedup absorbs
 * correctness). Bracketed add/remove around `applySyncRequest`; a
 * failed apply leaves no trace here, preserving the redelivery-retry
 * contract of the seen set.
 */
const INBOUND_IN_FLIGHT = new Set<string>();

function rememberApplied(envelope: MutationEnvelope): void {
  SEEN_MUTATION_IDS.add(envelope.mutationId);
  if (SEEN_MUTATION_IDS.size > SEEN_CAP) {
    const first = SEEN_MUTATION_IDS.values().next().value;
    if (first !== undefined) SEEN_MUTATION_IDS.delete(first);
  }
}

/**
 * True if this mutationId is in the per-host receive-side seen set or
 * its inbound apply is currently in flight. The in-flight half is what
 * lets the forwarders (which run during the apply's own synchronous
 * broadcast) recognize the echo.
 */
export function hasRecentlyApplied(mutationId: string): boolean {
  return SEEN_MUTATION_IDS.has(mutationId) || INBOUND_IN_FLIGHT.has(mutationId);
}

/**
 * Drop ids from the receive-side seen set — the wire-level third of a
 * workspace eviction's dedup teardown (log purge + store forget are
 * the other two). Without this, a same-session re-join's redelivery
 * of the backend's ORIGINAL envelopes early-returns here and the
 * evicted data can never sync back down.
 */
export function forgetRecentlyApplied(mutationIds: Iterable<string>): void {
  for (const id of mutationIds) SEEN_MUTATION_IDS.delete(id);
}

/**
 * The identity an inbound batch is applied AS (Phase 5 slice 2). Absent
 * on client hosts (extension SW / desktop-as-client / web tab consuming
 * a backend) — there the local user's own snapshot gates the receive,
 * today's behavior. A hub host (the daemon) resolves the SENDING peer's
 * snapshot per frame and threads it here, so a viewer-grant peer cannot
 * write through the daemon's own LocalAdmin.
 */
export interface InboundMutationActor {
  /** The peer user's capability snapshot; null denies fail-closed. */
  readonly snapshot: IdentitySnapshot | null;
  /** Audit subject — the peer user's id. */
  readonly userId: string;
}

/** What a client's own person is asked before the host applies a batch its back end sent. */
const RECEIVED_BY_ITS_OWN_PERSON: WorkspaceAct = 'workspace:read';

/** What a peer is asked before a hub removes a workspace's row from the list. */
const REMOVED_BY_A_PEER: WorkspaceAct = 'workspace:delete';

/**
 * Per-batch inbound gate (Phase U2.3 / Phase 5 slice 2), audited as
 * `workspace.write` on the envelope's workspaceId. Who is judged decides
 * what is asked:
 *
 *   - a hub gating a peer (the caller resolved an `actor`) asks whether
 *     the peer may WRITE the workspace — LocalAdmin allows; a directory
 *     user resolves through their WRA grants;
 *   - a client taking its back end's batch (no actor) asks whether its
 *     own person READS the workspace (the Permissions plan, section 2):
 *     what the server sends down is theirs to receive whether or not
 *     they may write it.
 *
 * Deny is silent + audited — a single disallowed batch never tears the
 * socket down (a future newer-protocol sender may ship a workspace the
 * local user no longer has access to mid-revocation). The audit log is
 * the forensic record.
 */
function isReceiveAllowed(workspaceId: string, actor?: InboundMutationActor): boolean {
  const snapshot = actor ? actor.snapshot : getIdentitySnapshot();
  const decision = actor
    ? hasCapability(snapshot, 'workspace.write', { workspaceId })
    : hasAct(snapshot, RECEIVED_BY_ITS_OWN_PERSON, { workspaceId });
  emitAuditEntry({
    actorUserId: actor?.userId ?? snapshot?.user.id ?? 'unknown',
    capability: 'workspace.write',
    ...(actor ? {} : { act: RECEIVED_BY_ITS_OWN_PERSON }),
    workspaceId,
    decision,
  });
  if (!decision.allow) {
    logger.info('MutationStreamBridge', `inbound batch dropped: ${decision.reason ?? 'denied'} on ws ${workspaceId}`);
    return false;
  }
  return true;
}

/**
 * The workspace a `__global__`-scope body writes, when one is nameable.
 * The workspace-list singleton's set entries are keyed by workspace id,
 * so a slot replace (rename/recolor) or removal names its subject via
 * `itemId`. Scalar writes on the singleton (the `activeId` pointer) and
 * anything else in the global scope have no per-workspace subject.
 */
function globalScopeWriteSubject(body: MutationBody): string | null {
  if (body.type !== EXTENSION_WORKSPACE_ENTITY_TYPE) return null;
  if (body.kind !== 'addToSet' && body.kind !== 'removeFromSet' && body.kind !== 'moveBefore') return null;
  if (body.path !== EXTENSION_WORKSPACES_SET_PATH) return null;
  return body.itemId;
}

/**
 * True when a workspace-list slot write mints a workspace this host does
 * not yet hold — a CREATE, gated on `workspace.create` (org-scoped, no
 * WRA can exist yet) instead of `workspace.write` on the slotted id.
 */
function isGlobalScopeCreate(body: MutationBody, subject: string): boolean {
  return workspaceListed(body) === subject && getWorkspace(subject) === null;
}

/**
 * The workspaces a batch brings to a device that keeps trust at arrival
 * (`@openheaders/core/arrival-trust`): each one it lists that this host
 * does not hold — joined from a server, or made in the person's other
 * app on this machine. A row for a workspace held here (a rename, the
 * echo of an own create) brings none, and a host that keeps no trust (a
 * server by itself) is brought none to hold.
 */
function workspacesToHold(batch: MutationBatch): string[] {
  if (getOracleHostHooks().keepsArrivalTrust !== true) return [];
  return workspacesListed(batch.mutations).filter((workspaceId) => getWorkspace(workspaceId) === null);
}

interface GlobalScopeGateResult {
  readonly allowed: boolean;
  /** Workspace ids this batch mints — the post-apply owner-WRA subjects. */
  readonly createdWorkspaceIds: readonly string[];
  /** Workspace ids whose visibility this batch flips — the post-apply hook subjects. */
  readonly visibilityChangedWorkspaceIds: readonly string[];
}

/** The `visibility` string a workspace-list slot payload carries, if any. */
function slotVisibility(item: unknown): string | undefined {
  if (item === null || typeof item !== 'object') return undefined;
  const value = (item as Record<string, unknown>).visibility;
  return typeof value === 'string' ? value : undefined;
}

/**
 * Peer write gate for the `__global__` scope (Phase 5 slice 2). The
 * scope itself carries no WRA, so a batch-level `workspace.write` check
 * against `'__global__'` would deny every directory user — including an
 * editor renaming a workspace they hold a grant on. Instead each body
 * resolves to its real subject: a slot write minting an unknown
 * workspace gates on `workspace.create` (there is no WRA to judge yet);
 * a slot write on a known workspace gates on `workspace.write` for that
 * id; a row's removal is the workspace's delete and asks that act alone
 * (the Permissions plan, section 2 — an owner's, where every other write
 * of a held row is an editor's); subject-less bodies (the `activeId`
 * pointer, unknown global entities) stay operator-only via
 * `daemon.operator` — deliberately not
 * `daemon.admin`, which became a grantable role in the front-door plan
 * §4.4 / O6 and would have widened this without anyone asking. The
 * batch applies all-or-nothing, so one denied body refuses the batch.
 */
function gateGlobalScopeBatch(batch: MutationBatch, actor: InboundMutationActor): GlobalScopeGateResult {
  const createdWorkspaceIds: string[] = [];
  const visibilityChangedWorkspaceIds: string[] = [];
  for (const env of batch.mutations) {
    const subject = globalScopeWriteSubject(env.body);
    const isCreate = subject !== null && isGlobalScopeCreate(env.body, subject);
    const isRemoval = env.body.kind === 'removeFromSet';
    const capability = subject ? (isCreate ? 'workspace.create' : 'workspace.write') : 'daemon.operator';
    const decision =
      subject && isRemoval
        ? hasAct(actor.snapshot, REMOVED_BY_A_PEER, { workspaceId: subject })
        : hasCapability(actor.snapshot, capability, subject ? { workspaceId: subject } : {});
    emitAuditEntry({
      actorUserId: actor.userId,
      capability,
      ...(subject && isRemoval ? { act: REMOVED_BY_A_PEER } : {}),
      ...(subject ? { workspaceId: subject } : {}),
      decision,
    });
    if (!decision.allow) {
      logger.info(
        'MutationStreamBridge',
        `inbound global-scope batch dropped: ${decision.reason ?? 'denied'} (subject=${subject ?? 'operator-only'})`,
      );
      return { allowed: false, createdWorkspaceIds: [], visibilityChangedWorkspaceIds: [] };
    }
    // Visibility flips are OWNER-gated on top of the slot's ordinary
    // `workspace.write` (the access-foundation plan §8 F5, "owner-
    // flipped, audited"): an editor's rename must keep working while an
    // editor's crafted slot write cannot widen who reads the workspace.
    // Both sides narrow through `resolveWorkspaceVisibility`, so an
    // unknown future value neither slips a flip through unjudged nor
    // trips the gate when the resolved meaning is unchanged.
    if (!isCreate && subject && env.body.kind === 'addToSet') {
      const next = resolveWorkspaceVisibility(slotVisibility(env.body.item));
      const prev = resolveWorkspaceVisibility(getWorkspace(subject)?.visibility);
      if (next !== prev) {
        const flip = hasAct(actor.snapshot, 'workspace:visibility', { workspaceId: subject });
        emitAuditEntry({
          actorUserId: actor.userId,
          capability: 'daemon.workspace-visibility',
          act: 'workspace:visibility',
          workspaceId: subject,
          decision: flip,
        });
        if (!flip.allow) {
          logger.info(
            'MutationStreamBridge',
            `inbound global-scope batch dropped: visibility flip requires owner (subject=${subject})`,
          );
          return { allowed: false, createdWorkspaceIds: [], visibilityChangedWorkspaceIds: [] };
        }
        if (!visibilityChangedWorkspaceIds.includes(subject)) visibilityChangedWorkspaceIds.push(subject);
      }
    }
    if (isCreate && subject && !createdWorkspaceIds.includes(subject)) createdWorkspaceIds.push(subject);
  }
  return { allowed: true, createdWorkspaceIds, visibilityChangedWorkspaceIds };
}

/**
 * Owner grant for a peer-created workspace. Without it the creating
 * directory user could not even read the workspace back — the read
 * filter hides ungranted rows — so the mint is a correctness step of an
 * accepted create, not a policy nicety. LocalAdmin actors skip it (the
 * operator needs no WRA); the boot reconcile separately mints the
 * operator's own owner row for every live workspace. Best-effort: a
 * failed grant logs and the apply stands — the operator can re-grant.
 */
async function grantOwnerOnCreatedWorkspaces(
  actor: InboundMutationActor,
  createdWorkspaceIds: readonly string[],
): Promise<void> {
  if (!actor.snapshot || isOperator(actor.snapshot) || createdWorkspaceIds.length === 0) return;
  for (const workspaceId of createdWorkspaceIds) {
    try {
      await grantWorkspaceRole({ principalId: actor.snapshot.principal.id, workspaceId, role: 'owner' });
    } catch (err) {
      logger.warn('MutationStreamBridge', `owner grant for created workspace ${workspaceId} failed`, err);
    }
  }
}

/** Test-only — clear state between cases. */
export function __resetMutationStreamBridgeForTests(): void {
  SEEN_MUTATION_IDS.clear();
  INBOUND_IN_FLIGHT.clear();
}

/** Test-only — peek the seen set. */
export function __seenMutationStreamCountForTests(): number {
  return SEEN_MUTATION_IDS.size;
}

/**
 * Apply a peer-sourced single envelope. Idempotent: a second call
 * with the same mutationId is a no-op (the oracle's commit path is
 * also idempotent at apply time, but the early return saves the
 * round-trip + redundant broadcast).
 */
export async function applyInboundMutationEnvelope(
  envelope: MutationEnvelope,
  actor?: InboundMutationActor,
): Promise<void> {
  if (SEEN_MUTATION_IDS.has(envelope.mutationId)) return;
  const batch: MutationBatch = { batchId: `wire-${envelope.mutationId}`, mutations: [envelope] };
  await applyInboundMutationBatch(batch, actor);
}

/**
 * Apply a peer-sourced batch. Short-circuits when every envelope is
 * already known. Successful apply records each envelope in the seen
 * set; a failed apply leaves the seen set untouched so a subsequent
 * redelivery can retry.
 *
 * **Receiver-side org filter (the unified-oracle model §6.1 / §6.3).**
 * The sender-side transport readers (state-vector / delta-stream /
 * snapshot-threshold) filter the *sender's own* log by the *sender's
 * own* authorized Org set — a no-op for cross-host isolation, since a
 * host's log always carries its own Orgs. Cross-host isolation is
 * enforced HERE, on ingest: every envelope whose `orgId` is outside
 * THIS host's authorized set is dropped before apply. This covers both
 * the handshake snapshot-bootstrap tail and the live delta stream —
 * both arrive as {@link MutationEnvelope}s through this one path — and
 * in particular the `__global__` workspace-list singleton, whose row
 * is what would otherwise materialize a peer's workspace as a bare
 * duplicate on a Coexist "keep both" mode-switch.
 *
 * **Receiver-side gate (Phase U2.3).** After the org filter, the
 * surviving batch is gated for its workspace as {@link isReceiveAllowed}
 * says: a peer's write on a hub, the own person's read on a client.
 *
 * The highest inbound HLC folds into the scope's sequencer at the
 * oracle's commit point (`onBatchApplied`, Phase C C12), for the
 * per-workspace and the global oracle alike, so the NEXT local mint
 * strictly exceeds every envelope this peer has observed — the bridge
 * adds no fold of its own.
 */
export async function applyInboundMutationBatch(input: MutationBatch, actor?: InboundMutationActor): Promise<void> {
  const allKnown = input.mutations.every((e) => SEEN_MUTATION_IDS.has(e.mutationId));
  if (allKnown) return;

  const authorized = authorizedOrgIds(getIdentitySnapshot());
  const orgAccepted = [...filterEnvelopesByOrg(input.mutations, authorized)];
  if (orgAccepted.length < input.mutations.length) {
    const dropped = input.mutations.length - orgAccepted.length;
    logger.info(
      'MutationStreamBridge',
      `inbound batch ${input.batchId}: dropped ${dropped}/${input.mutations.length} envelope(s) outside the host's authorized Org set`,
    );
  }
  // Host-local UI state (layout) never rides the wire — mirror of the
  // outbound gate's floor, so a peer that predates the rule (or a
  // hostile one) can't overwrite this host's layout.
  const wireAccepted = orgAccepted.filter((env) => !isHostLocalMutation(env));
  if (wireAccepted.length < orgAccepted.length) {
    logger.info(
      'MutationStreamBridge',
      `inbound batch ${input.batchId}: dropped ${orgAccepted.length - wireAccepted.length} host-local envelope(s)`,
    );
  }
  // A record the server writes by itself is no peer's to write, the
  // operator's included. A client host is handed no actor and takes
  // the record from its back end as sent.
  const accepted = actor ? wireAccepted.filter((env) => !isServerAloneKind(env.body.type)) : wireAccepted;
  if (accepted.length < wireAccepted.length) {
    logger.info(
      'MutationStreamBridge',
      `inbound batch ${input.batchId}: dropped ${wireAccepted.length - accepted.length} envelope(s) of a record the server writes by itself`,
    );
  }
  if (accepted.length === 0) return;
  // Stamp-at-ingest (the sync-engine design §23.6): when a hub gates a
  // peer, every accepted envelope's `origin.userId` is overwritten from
  // the authenticated actor — attribution comes from the credential,
  // not the frame, mirroring the awareness-presence stamp. Client hosts
  // (no actor) apply envelopes verbatim.
  const attributed = actor
    ? accepted.map((env) => ({ ...env, origin: { ...env.origin, userId: actor.userId } }))
    : accepted;
  const batch: MutationBatch =
    !actor && accepted.length === input.mutations.length ? input : { batchId: input.batchId, mutations: attributed };

  // All envelopes in a batch share one workspaceId per the mutation-log
  // invariant; gate the batch on the first. The global scope resolves
  // per-body subjects when a peer actor is being gated — see
  // `gateGlobalScopeBatch`; without an actor (client hosts) the
  // local user's LocalAdmin covers the scope as before.
  const ws = batch.mutations[0]?.workspaceId;
  let createdWorkspaceIds: readonly string[] = [];
  let visibilityChangedWorkspaceIds: readonly string[] = [];
  if (ws && actor && ws === EXTENSION_WORKSPACE_GLOBAL_SCOPE) {
    const gate = gateGlobalScopeBatch(batch, actor);
    if (!gate.allowed) return;
    createdWorkspaceIds = gate.createdWorkspaceIds;
    visibilityChangedWorkspaceIds = gate.visibilityChangedWorkspaceIds;
  } else if (ws && !isReceiveAllowed(ws, actor)) {
    return;
  }

  // A workspace that arrives is held whole on this device before its row
  // lands. A mark that cannot be kept throws: the batch is not applied,
  // the seen set is untouched, and a redelivery tries again.
  for (const workspaceId of workspacesToHold(batch)) await holdWorkspace(workspaceId);

  capturePriorsForActivity(batch);
  // Side effects are HOST-LOCAL runtime concerns (active-flip →
  // per-workspace store swap; workspace remove → per-workspace data
  // purge; a rule edit → DNR recompile). The wire frame carries only
  // the envelope; the oracle derives the intents from the envelopes it
  // commits, so a replayed frame enqueues nothing.
  for (const env of batch.mutations) INBOUND_IN_FLIGHT.add(env.mutationId);
  try {
    const response = await applySyncRequest({ type: 'oh.sync.apply', batch }, 'inbound');
    if (!response.ok) return;
    for (const env of batch.mutations) rememberApplied(env);
    if (actor && createdWorkspaceIds.length > 0) {
      await grantOwnerOnCreatedWorkspaces(actor, createdWorkspaceIds);
    }
    // F5: an applied visibility flip re-judges connected tabs — the
    // serving host's hook runs the retraction fan-out for peers the
    // flip narrowed out (the widening direction rides the slot
    // mutation's own read-filtered broadcast).
    for (const workspaceId of visibilityChangedWorkspaceIds) {
      getOracleHostHooks().onWorkspaceVisibilityChanged?.(workspaceId, actor?.userId);
    }
  } finally {
    for (const env of batch.mutations) INBOUND_IN_FLIGHT.delete(env.mutationId);
  }
}

/**
 * Per-envelope: read the materialized entity from the local oracle
 * BEFORE {@link applySyncRequest} mutates it, and stash it by
 * mutationId for the Activity Feed classifier. Read is lock-free
 * (`materializeOne` walks the in-memory store; no `acquire`), so this
 * step adds no apply-path latency.
 *
 * Skipped silently when no oracle is materialized for the workspace
 * (e.g. inbound for a workspace that hasn't been touched yet — the
 * apply will create it). In that case the classifier sees `prior:
 * null`, which is correct: there was no prior state to compare.
 */
function capturePriorsForActivity(batch: MutationBatch): void {
  for (const env of batch.mutations) {
    if (SEEN_MUTATION_IDS.has(env.mutationId)) continue;
    const oracle = getOracleForWorkspace(env.workspaceId);
    const prior = oracle ? oracle.materializeOne(env.body.type, env.body.id) : null;
    const access = makeOracleInverseAccess({
      oracle,
      entityType: env.body.type,
      entityId: env.body.id,
      prior,
    });
    const spec = computeInverseSpec(env.body, access);
    const inverse = spec === null ? null : { mutatorVersion: env.mutatorVersion, spec };
    rememberPriorForMutation(env.mutationId, env.workspaceId, prior, inverse);
  }
}
