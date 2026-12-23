/**
 * Host-neutral capability resolver — the single code path every host runs
 * before applying a privileged action (the unified-oracle model §5.8).
 *
 * Reads from a synchronous snapshot of the identity rows persisted by
 * `ensureSyntheticIdentity` + `ensureWorkspaceRoleAssignments`. Synthetic
 * rows resolve to ALLOW via the same branches a real Org / real WRA would
 * — no `if (mode === ...)` checks, no `user.isStandalone` gating (the
 * `isStandalone` / `isPrivate` flags are informational per §5.3).
 */

import type { DaemonAdmin, Org, OrgMembership, Principal, User, WorkspaceRoleAssignment } from '../types';
import { DAEMON_ADMIN_FUNCTIONAL_ROLE, WORKSPACE_CREATE_FUNCTIONAL_ROLE } from './acts/functional-roles';
import { type Act, isServerAct, type ServerAct, type WorkspaceAct } from './acts/names';
import type { ServerActEntries } from './acts/server-entries';
import {
  isHeldByGrantAlone,
  serverActsOfDirectoryRole,
  serverActsOfFunctionalRole,
  WORKSPACE_ACTS_OF_A_READER,
  workspaceActsOfRole,
} from './acts/table';
import type { WorkspaceActEntries } from './acts/workspace-entries';

/**
 * The capability axis. Slice 1 ships the three privileges the renderer→SW
 * dispatch boundary needs to gate; finer-grained verbs (e.g. `vault.read`,
 * `rule.publish`) layer on top in later slices without changing the
 * resolver contract.
 */
export type Capability =
  | 'workspace.read'
  | 'workspace.write'
  | 'workspace.observe'
  | 'workspace.list'
  | 'workspace.create'
  | 'daemon.admin'
  | 'daemon.operator';

export interface CapabilityContext {
  /** Required for a capability judged on a workspace ({@link isJudgedOnAWorkspace}); ignored for every other. */
  workspaceId?: string;
}

export interface CapabilityDecision {
  allow: boolean;
  /** Stable kebab-case reason code; surfaced into the audit emit + RPC error frame. */
  reason?: CapabilityDenyReason;
}

export type CapabilityDenyReason =
  | 'no-current-user'
  | 'workspace-id-required'
  | 'no-workspace-role-assignment'
  | 'insufficient-workspace-role'
  | 'workspace-create-not-granted'
  | 'not-daemon-admin'
  | 'not-daemon-operator'
  | 'unknown-capability'
  | 'auth-required'
  | 'seat-limit-reached'
  | 'service-limit-reached'
  | 'personal-seats-disabled'
  | 'personal-license-invalid'
  | 'personal-license-identity-mismatch'
  | 'personal-license-no-identity';

/**
 * The view of identity state the resolver consults. The registry produces
 * one of these per `getIdentitySnapshot()` call; the resolver is pure over
 * it. No fields here are mode-conditional — synthetic and real rows
 * populate the same shape.
 */
export interface IdentitySnapshot {
  user: User;
  principal: Principal;
  membership: OrgMembership;
  /** `LocalAdmin` if the user owns this install (per §9.4); absent otherwise. */
  localAdmin?: DaemonAdmin;
  /** Workspace-id → WRA for this user's principal. */
  wraByWorkspaceId: ReadonlyMap<string, WorkspaceRoleAssignment>;
  /**
   * Workspace-id → the acts the back end that speaks for the workspace
   * said the person holds there (the Permissions plan, section 2: one
   * record a workspace). An entry is the whole standing on its
   * workspace — no tier, no operator's branch, no grant. A workspace
   * with no entry is one the host itself speaks for; the field is absent
   * where no host handed the registry its workspaces.
   */
  saidActsByWorkspaceId?: WorkspaceActEntries;
  /**
   * Org-id → the acts of its server the back end bound to the Org said
   * the person holds: the acts that name no workspace. An entry is the
   * whole standing on that server. An Org with no entry is one the host
   * itself speaks for; the field is absent wherever
   * `saidActsByWorkspaceId` is.
   */
  saidServerActsByOrgId?: ServerActEntries;
  /**
   * The acting principal's resolved kind (`user` | `service`, plus any
   * future value verbatim). Stamped by the daemon peer-snapshot builder;
   * absent (local hosts, pre-F5 constructions) reads as `user` — the
   * directory's own defaulting law (`daemonUserPrincipalKind`).
   */
  principalKind?: string;
  /**
   * Ids of workspaces whose visibility resolves `internal` (the
   * access-foundation plan §8 F5), folded in by the daemon peer-snapshot
   * builder from the host's visibility provider. Absent = empty set —
   * hosts that never serve directory peers grant nothing through it.
   */
  internalReadWorkspaceIds?: ReadonlySet<string>;
  /**
   * Org-id → Org row for every Org this identity belongs to. V5 ships a
   * single private home Org; multi-org membership (real team Orgs
   * joined via a daemon) folds more rows in without changing the shape.
   * Consulted by the org-catalogue helpers that drive the workspace
   * org-binding UI (the unified-oracle model §6.2 / §6.4).
   */
  orgs: ReadonlyMap<string, Org>;
}

/**
 * Pure capability check. The caller resolves the snapshot via
 * `getIdentitySnapshot()` (or its async refresher) and threads it in.
 */
export function hasCapability(
  snapshot: IdentitySnapshot | null,
  capability: Capability,
  ctx: CapabilityContext = {},
): CapabilityDecision {
  if (!snapshot) {
    return { allow: false, reason: 'no-current-user' };
  }

  if (capability === 'daemon.admin') {
    // Administers the daemon: the operator, plus any directory user
    // holding the functional role. Note what this deliberately does NOT
    // do — it does not put `localAdmin` on the snapshot, so an admin
    // gains no workspace access they lack a WRA for. "Administers the
    // box" and "can read every workspace" are separable (§4.4 / O5).
    if (isOperator(snapshot)) {
      return { allow: true };
    }
    return snapshot.membership.functionalRoles.includes(DAEMON_ADMIN_FUNCTIONAL_ROLE)
      ? { allow: true }
      : { allow: false, reason: 'not-daemon-admin' };
  }

  if (capability === 'daemon.operator') {
    // Strictly the host's own operator — never widened by a functional
    // role (§4.4 / O6). Gates the powers that are larger than
    // administration and have no other path to them: vault plaintext
    // (the vault never syncs, so no grant reaches it), the host-global
    // runtime-active pointer, and subject-less global-scope writes.
    return isOperator(snapshot) ? { allow: true } : { allow: false, reason: 'not-daemon-operator' };
  }

  if (capability === 'workspace.list') {
    // Metadata-list read: any installed snapshot is allowed. The list is
    // scoped to "which workspaces exist on this host"; per-workspace
    // visibility is enforced by `workspace.read` downstream.
    return { allow: true };
  }

  if (capability === 'workspace.create') {
    // Org-scoped, not workspace-scoped — no WRA exists yet for the
    // workspace being minted. LocalAdmin and org owners/admins hold it
    // implicitly; a plain member needs the functional-role grant.
    //
    // The implication is a deliberate ALLOWLIST of exactly `owner` and
    // `admin` (the access-foundation plan §6): `guest` — a known
    // external who sees only explicit grants and is excluded from
    // `internal` visibility — and any future role fall through to the
    // functional-role check and deny by default.
    if (isOperator(snapshot)) {
      return { allow: true };
    }
    const { primaryRole, functionalRoles } = snapshot.membership;
    if (primaryRole === 'owner' || primaryRole === 'admin') {
      return { allow: true };
    }
    return functionalRoles.includes(WORKSPACE_CREATE_FUNCTIONAL_ROLE)
      ? { allow: true }
      : { allow: false, reason: 'workspace-create-not-granted' };
  }

  if (isJudgedOnAWorkspace(capability)) {
    const { workspaceId } = ctx;
    if (!workspaceId) {
      return { allow: false, reason: 'workspace-id-required' };
    }
    const standing = workspaceStanding(snapshot, workspaceId);
    if (standing.said !== undefined) {
      return heldAsSaid(standing.said, ACT_OF_WORKSPACE_CAPABILITY[capability]);
    }
    if (standing.operator) {
      return { allow: true };
    }
    if (standing.grant === undefined) {
      // Visibility never confers write or observe — read only.
      return capability === 'workspace.read' && standing.readsInternally
        ? { allow: true }
        : { allow: false, reason: 'no-workspace-role-assignment' };
    }
    if (capability === 'workspace.read') {
      return { allow: true };
    }
    // `workspace.observe` (the agent-traffic plan §4): live-traffic
    // observation is a categorically larger grant than a config read,
    // so a viewer's `workspace.read` deliberately does not carry it —
    // the same owner/editor floor as `workspace.write`.
    return standing.grant.role === 'owner' || standing.grant.role === 'editor'
      ? { allow: true }
      : { allow: false, reason: 'insufficient-workspace-role' };
  }

  return { allow: false, reason: 'unknown-capability' };
}

/**
 * Does this snapshot hold an act of the table (the Permissions plan,
 * section 2)? A workspace's act is judged on `ctx.workspaceId`; the
 * server's acts name no workspace. The decision reads as
 * {@link hasCapability}'s does — same shape, same reason codes.
 */
export function hasAct(snapshot: IdentitySnapshot | null, act: Act, ctx: CapabilityContext = {}): CapabilityDecision {
  if (!snapshot) {
    return { allow: false, reason: 'no-current-user' };
  }

  if (isServerAct(act)) {
    if (holdsServerAct(snapshot, act)) {
      return { allow: true };
    }
    return { allow: false, reason: reasonAServerActIsNotHeld(act) };
  }

  const { workspaceId } = ctx;
  if (!workspaceId) {
    return { allow: false, reason: 'workspace-id-required' };
  }
  const standing = workspaceStanding(snapshot, workspaceId);
  if (standing.said !== undefined) {
    return heldAsSaid(standing.said, act);
  }
  if (standing.operator && !isHeldByGrantAlone(act)) {
    return { allow: true };
  }
  if (standing.grant === undefined) {
    return standing.readsInternally && WORKSPACE_ACTS_OF_A_READER.has(act)
      ? { allow: true }
      : { allow: false, reason: 'no-workspace-role-assignment' };
  }
  return workspaceActsOfRole(standing.grant.role).has(act)
    ? { allow: true }
    : { allow: false, reason: 'insufficient-workspace-role' };
}

/**
 * Does this snapshot hold one of the server's acts on the server that
 * speaks for an Org — what a host asks before it hands that server a
 * thing only it grants, a new workspace first. Where a back end is bound
 * to the Org its word is the whole standing; an Org no back end speaks
 * for is the host's own, judged as {@link hasAct} judges it.
 */
export function hasActOnServerOf(snapshot: IdentitySnapshot | null, act: ServerAct, orgId: string): CapabilityDecision {
  const said = snapshot?.saidServerActsByOrgId?.get(orgId);
  if (said === undefined) {
    return hasAct(snapshot, act);
  }
  return said.has(act) ? { allow: true } : { allow: false, reason: reasonAServerActIsNotHeld(act) };
}

function reasonAServerActIsNotHeld(act: ServerAct): CapabilityDenyReason {
  return act === 'workspace:create' ? 'workspace-create-not-granted' : 'not-daemon-admin';
}

/**
 * The role of the person's own grant on a workspace, as stored — what a
 * surface shows them as their role. `null` with no grant, whatever else
 * lets them read; never a way to decide what they may do: that is
 * {@link hasAct}'s.
 */
export function ownWorkspaceRole(snapshot: IdentitySnapshot | null, workspaceId: string): string | null {
  return snapshot?.wraByWorkspaceId.get(workspaceId)?.role ?? null;
}

/**
 * Is this the host's own operator — a standing no grant confers and no
 * list of grants enumerates. A fact about the snapshot, for a caller
 * that serves the operator differently; never a way to decide what
 * they may do: that is {@link hasCapability}'s and {@link hasAct}'s.
 */
export function isOperator(snapshot: IdentitySnapshot): boolean {
  return Boolean(snapshot.localAdmin);
}

/**
 * Is this host the person's own device for a workspace — they are its
 * own operator, and a back end speaks for the workspace. A fact about
 * the snapshot, for a caller that asks nothing of the table for what a
 * person's own device does for them; never a way to decide what they may
 * do: that is {@link hasCapability}'s and {@link hasAct}'s.
 */
export function isOwnDeviceFor(snapshot: IdentitySnapshot, workspaceId: string): boolean {
  const standing = workspaceStanding(snapshot, workspaceId);
  return standing.operator && standing.said !== undefined;
}

/**
 * The act a workspace's capability reads as where a back end speaks for
 * the workspace: its word is acts, so a capability asked there is asked
 * as one.
 */
const ACT_OF_WORKSPACE_CAPABILITY = {
  'workspace.read': 'workspace:read',
  'workspace.write': 'workspace:update',
  'workspace.observe': 'workspace:update',
} as const satisfies Partial<Record<Capability, WorkspaceAct>>;

/**
 * Is a capability judged on a workspace — the ones {@link hasCapability}
 * reads `ctx.workspaceId` for. Every other is answered the same whatever
 * workspace is named. A fact about the capability, for a caller that asks
 * what a person holds wherever they stand; never a way to decide what
 * they may do: that is {@link hasCapability}'s.
 */
export function isJudgedOnAWorkspace(capability: Capability): capability is keyof typeof ACT_OF_WORKSPACE_CAPABILITY {
  return capability in ACT_OF_WORKSPACE_CAPABILITY;
}

/** The decision where a back end's word is the whole standing: held as said, and nothing else consulted. */
function heldAsSaid(said: ReadonlySet<WorkspaceAct>, act: WorkspaceAct): CapabilityDecision {
  return said.has(act) ? { allow: true } : { allow: false, reason: 'insufficient-workspace-role' };
}

/**
 * What a snapshot stands on for one workspace — the one place the back
 * end's word, the operator's flag, the person's own grant and internal
 * visibility are read, for a capability and for an act alike.
 */
interface WorkspaceStanding {
  /** What the back end that speaks for the workspace said; where present, the whole standing. */
  readonly said: ReadonlySet<WorkspaceAct> | undefined;
  /** The host's own operator. */
  readonly operator: boolean;
  /** The person's own grant on the workspace; absent with none. */
  readonly grant: WorkspaceRoleAssignment | undefined;
  /** Holds no grant and reads through the workspace's internal visibility. */
  readonly readsInternally: boolean;
}

function workspaceStanding(snapshot: IdentitySnapshot, workspaceId: string): WorkspaceStanding {
  const grant = snapshot.wraByWorkspaceId.get(workspaceId);
  return {
    said: snapshot.saidActsByWorkspaceId?.get(workspaceId),
    operator: isOperator(snapshot),
    grant,
    readsInternally: grant === undefined && readsThroughInternalVisibility(snapshot, workspaceId),
  };
}

/**
 * `internal` visibility (the access-foundation plan §8 F5): a signed-in
 * directory member reads WITHOUT a WRA row. A double allowlist: org
 * role must be member-or-above (`guest` and unknown future roles fall
 * through — F1's guest semantics) and the principal must be a human
 * (`kind: 'user'` exactly — service principals and unknown kinds never
 * inherit internal read, F3's gate law).
 */
function readsThroughInternalVisibility(snapshot: IdentitySnapshot, workspaceId: string): boolean {
  if (!snapshot.internalReadWorkspaceIds?.has(workspaceId)) return false;
  const { primaryRole } = snapshot.membership;
  const memberOrAbove = primaryRole === 'owner' || primaryRole === 'admin' || primaryRole === 'member';
  return memberOrAbove && (snapshot.principalKind ?? 'user') === 'user';
}

/** The operator holds every act of the server; a directory user holds what their roles confer. */
function holdsServerAct(snapshot: IdentitySnapshot, act: ServerAct): boolean {
  if (isOperator(snapshot)) return true;
  const { primaryRole, functionalRoles } = snapshot.membership;
  return (
    serverActsOfDirectoryRole(primaryRole).has(act) ||
    functionalRoles.some((role) => serverActsOfFunctionalRole(role).has(act))
  );
}

/**
 * The workspace ids a snapshot can be enumerated as reading: explicit
 * grants and internal visibility, each judged by {@link hasCapability}
 * so the resolver's own rules (the member-and-human arm, the
 * fail-closed defaults) decide every id. LocalAdmin reads every
 * workspace through a branch no list can enumerate and is not a
 * subject of this helper — its callers (the row-filtered catch-up) are
 * the directory-user branches that never see a LocalAdmin snapshot.
 */
export function readableWorkspaceIds(snapshot: IdentitySnapshot): string[] {
  const candidates = new Set<string>(snapshot.wraByWorkspaceId.keys());
  for (const workspaceId of snapshot.internalReadWorkspaceIds ?? []) candidates.add(workspaceId);
  const readable: string[] = [];
  for (const workspaceId of candidates) {
    if (hasCapability(snapshot, 'workspace.read', { workspaceId }).allow) readable.push(workspaceId);
  }
  return readable;
}

/**
 * The set of org ids this host is authorized to read envelopes for —
 * both at the sender-side transport readers and at the receiver-side
 * ingest filter (the unified-oracle model §6.1, §8.2, §10.2 — "one sync
 * filter"). State-vector reader, delta-stream reader, snapshot builder,
 * and the inbound `applyInboundMutationBatch` ingest path all enforce
 * `envelope.orgId ∈ authorizedOrgIds(...)`.
 *
 * The authorized set is **every Org the identity belongs to** —
 * `snapshot.orgs`, which the registry keeps in lockstep with the
 * persisted membership rows. A fresh V5 install carries exactly one
 * (the private home Org). Joining another backend adds that backend's
 * Org to `snapshot.orgs` (Phase U5), and this helper folds it in with
 * no change at the call sites — that is what lets a joined backend's
 * workspaces sync down while the joiner's own Org stays unauthorized on
 * the target.
 *
 * Pre-bootstrap / null snapshot → empty set → deny-all. Matches the
 * resolver's `no-current-user` branch; envelopes minted before identity
 * hydration carry the {@link PRE_BOOTSTRAP_ORG_ID} sentinel from
 * `@openheaders/core/sync` and are filtered out by the empty set
 * without a special case.
 */
export function authorizedOrgIds(snapshot: IdentitySnapshot | null): ReadonlySet<string> {
  if (!snapshot) return new Set();
  return new Set(snapshot.orgs.keys());
}

/**
 * The subset of {@link authorizedOrgIds} this identity *consumes* from a
 * joined backend — every authorized Org minus the identity's own home Org
 * (the unified-oracle model §6.5, Phase U6).
 *
 * A fresh V5 install carries only its private home Org, so this set is
 * empty — nothing is consumed, nothing syncs down. After a join (U5.2)
 * the backend's Org folds into `snapshot.orgs`; it is authorized but not
 * the home Org, so it appears here.
 *
 * This is the Phase U6 outbound filter's allow-set: the joiner emits an
 * envelope onto the wire only when its `orgId` is a consumed Org. Own-Org
 * envelopes never go up (the backend would drop them anyway — U6 stops
 * the wasteful send at the source).
 *
 * Pre-bootstrap / null snapshot → empty set.
 */
export function consumedOrgIds(snapshot: IdentitySnapshot | null): ReadonlySet<string> {
  if (!snapshot) return new Set();
  const homeOrgId = snapshot.user.homeOrgId;
  const consumed = new Set<string>();
  for (const orgId of snapshot.orgs.keys()) {
    if (orgId !== homeOrgId) consumed.add(orgId);
  }
  return consumed;
}
