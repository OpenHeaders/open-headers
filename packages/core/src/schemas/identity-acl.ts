/**
 * Identity-ACL valibot validators — membership, principal, workspace-role,
 * and daemon-admin rows. Sit alongside the entity-level shapes in
 * `./identity.ts` (User, Org, UserIdentity, Session).
 *
 * Per the unified-oracle model §5.2, every host materializes one
 * `OrgMembership(synthetic-user, synthetic-org, role='owner')`, one
 * `Principal(synthetic-user-in-synthetic-org)`, one `WRA` per workspace
 * (owner role on the synthetic principal), and a `DaemonAdmin` row whose
 * scope is "LocalAdmin" when the user owns the install (per §9.4 —
 * `LocalAdmin` is a logical role distinction, not a separate table).
 */

import * as v from 'valibot';
import { UuidV7Schema } from './common';

/**
 * Primary org-membership role. Functional roles (a future axis) ride on
 * top via the `functionalRoles` array; left empty on synthetic bootstrap.
 *
 * `guest` (the access-foundation plan §6) is a KNOWN external — a
 * contractor or partner admitted to the directory: sees only workspaces
 * explicitly granted to them, is excluded from `internal` workspace
 * visibility, and carries NO `workspace.create` implication (the
 * resolver implies the verb for `owner`/`admin` only; every other role
 * falls through to the functional-role grant).
 *
 * The forward-tolerant decode law (ibid. §6): these picklists are the
 * AUTHORING vocabulary — what this build mints and enforces. A seam
 * that DECODES a role string from another build (an RPC projection, a
 * persisted row, a sync payload) must never refuse an unknown value:
 * render it verbatim, deny-by-default on enforcement. A strict parse
 * of a peer-supplied role would force lockstep upgrades the day the
 * vocabulary grows again.
 */
export const OrgPrimaryRoleSchema = v.picklist(['owner', 'admin', 'member', 'guest']);

/**
 * Workspace-scoped role granted to a Principal. Mirrors the identity-doc
 * three-tier model; finer functional axes layer on top later.
 *
 * `owner` MEANS membership management (the access-foundation plan §6):
 * a workspace owner manages that workspace's grants — add existing
 * directory principals, change roles below owner — without holding
 * `daemon.admin`. The semantic is settled here; the self-service RPC
 * plane and console surface ship at the epic's F4 slice.
 */
export const WorkspaceRoleSchema = v.picklist(['owner', 'editor', 'viewer']);

/**
 * `OrgMembership` — anchors a User in an Org with a primary role.
 * `functionalRoles` is the open-ended axis (e.g., `'billing-admin'`,
 * `'security-reviewer'`); empty on synthetic bootstrap.
 */
export const OrgMembershipSchema = v.object({
  id: UuidV7Schema,
  userId: UuidV7Schema,
  orgId: UuidV7Schema,
  primaryRole: OrgPrimaryRoleSchema,
  functionalRoles: v.array(v.string()),
});

/**
 * `Principal` — (User, Org) binding used as the subject of every
 * `WorkspaceRoleAssignment`. Decoupling principals from raw user ids lets
 * the same User have distinct WRAs in distinct Orgs without ambiguity
 * (identity doc §3 / the unified-oracle model §5.2).
 */
export const PrincipalSchema = v.object({
  id: UuidV7Schema,
  userId: UuidV7Schema,
  orgId: UuidV7Schema,
});

/**
 * Provenance of a workspace grant. Absent = a manual operator act
 * (sticky — never touched by automated reconciles); `'idp'` = minted by
 * the OIDC claims→grant mapping, owned by the per-login reconcile: the
 * IdP is authoritative for these rows, so one that no longer follows
 * from the user's claims is dropped on their next login.
 */
export const WorkspaceRoleOriginSchema = v.picklist(['idp']);

/**
 * `WorkspaceRoleAssignment` — per-workspace grant. `workspaceId` keys to
 * the canonical workspace id (UUIDv7 per
 * `packages/core/src/utils/workspace-id.ts` — the value that travels on
 * the wire in `oh.sync.hello`, not the 8-char manifest uid). Minted on
 * every workspace creation (U1.8) with `role='owner'` for the synthetic
 * principal.
 */
export const WorkspaceRoleAssignmentSchema = v.object({
  id: UuidV7Schema,
  principalId: UuidV7Schema,
  workspaceId: UuidV7Schema,
  role: WorkspaceRoleSchema,
  origin: v.optional(WorkspaceRoleOriginSchema),
});

/**
 * `DaemonAdmin` — operator-of-the-install role. Per the unified-oracle model
 * §9.4 the same row schema covers two logical scopes:
 *
 *   - `LocalAdmin`  — auto-assigned to the synthetic user on every host;
 *                     `isLocal: true`.
 *   - `DaemonAdmin` — operator of a real multi-user daemon;
 *                     `isLocal: false`.
 *
 * The flag carries the distinction in-band; resolvers can branch on it
 * without consulting a separate table.
 */
export const DaemonAdminSchema = v.object({
  id: UuidV7Schema,
  userId: UuidV7Schema,
  isLocal: v.boolean(),
});

/**
 * Capability key + deny-reason wire-shapes. Mirror the runtime
 * `Capability` / `CapabilityDenyReason` unions from
 * `../identity/resolver.ts`; the schema-side picklists let persisted
 * audit rows be re-parsed back into the same TypeScript types.
 *
 * Kept here (not in `identity.ts`) because audit log entries live on the
 * ACL axis — they're the forensic record of permission decisions.
 *
 * `daemon.admission` is audit-vocabulary only — the HELLO admission
 * gate's per-connect stamp (admit or auth-required refusal). It is not
 * grantable and never reaches the resolver, so it stays out of the
 * runtime `Capability` union; report surfaces render it as "admission"
 * rather than an enforcement decision.
 *
 * `daemon.sso-grant` / `daemon.sso-revoke` are likewise audit-vocabulary
 * only — one row per workspace grant the OIDC claims→grant mapping adds
 * (or re-roles) / removes at login, stamped with the logging-in user as
 * the actor and the affected workspace. `daemon.sso-admin` is the same
 * axis for the admin declaration (the server-access plan A3): one row
 * when a login's declared-admin match confers `daemon.admin`, stamped
 * with the promoted user as the actor.
 *
 * `daemon.workspace-leave` is the self-service leave verb's stamp (the
 * access-foundation plan §8 F2, QD) — one row per workspace a directory
 * user leaves, stamped with the leaving user as the actor and the left
 * workspace. Audit-vocabulary only.
 *
 * `daemon.workspace-grant` / `daemon.workspace-revoke` are the owner
 * self-service member plane's stamps (the access-foundation plan §8
 * F4): one row per grant/revoke frame on the peer members plane,
 * carrying the OWNER-gate decision — allow when the caller holds the
 * owner role on the named workspace, deny otherwise — with the caller
 * as the actor and the managed workspace. Audit-vocabulary only.
 *
 * `daemon.workspace-visibility` is the visibility flip's stamp (the
 * access-foundation plan §8 F5): one row per inbound workspace-list
 * slot write whose visibility differs from the stored record — allow
 * when the acting peer holds the OWNER role on that workspace (flips
 * are owner-gated on top of the slot's ordinary `workspace.write`),
 * deny otherwise — with the actor and the flipped workspace.
 * Audit-vocabulary only.
 *
 * `daemon.workspace-publish` / `daemon.workspace-unpublish` are the
 * public snapshot plane's stamps (the access-foundation plan §8 F5b):
 * one row per publish / unpublish frame, carrying the OWNER-gate
 * decision with the caller as the actor and the workspace — plus one
 * `daemon.workspace-unpublish` allow row when a visibility flip away
 * from `public` cascades the stored snapshot away. Audit-vocabulary
 * only.
 *
 * `daemon.device-login` is the device flow's stamp (the client sign-in
 * plan §6.4): one allow row per device a person approves on the
 * server's own page, with the approving person as the actor — the
 * `daemon.sso-admin` idiom. A refused approval is the password
 * service's own warn line, never a row. Audit-vocabulary only.
 *
 * `daemon.seat-admit` is the seat gate's stamp (the licensing plan §4)
 * — a deny row per directory-user admission refused at the seat limit
 * (including the personal-seat refusal reasons), and an allow row when
 * a personal-seat license admits past it (the exceptional admission is
 * the forensic event; pool admissions under the limit stay unstamped).
 * `daemon.service-admit` is the service-account cap's twin (the
 * access-foundation plan decision e): a deny row per service-account
 * admission refused at the free cap; admissions under it stay
 * unstamped, and no allow row exists — nothing admits past this cap.
 * `daemon.license-install` / `daemon.license-remove` are the
 * license slot's lifecycle stamps; `daemon.license-refresh` is the
 * refresh agent's automatic-renewal stamp, distinct so operator
 * installs and self-serve renewals stay tellable apart. All four are
 * audit-vocabulary only.
 */
export const CapabilitySchema = v.picklist([
  'workspace.read',
  'workspace.write',
  'workspace.observe',
  'workspace.list',
  'workspace.create',
  'daemon.admin',
  'daemon.operator',
  'daemon.admission',
  'daemon.sso-grant',
  'daemon.sso-revoke',
  'daemon.sso-admin',
  'daemon.workspace-leave',
  'daemon.workspace-grant',
  'daemon.workspace-revoke',
  'daemon.workspace-visibility',
  'daemon.workspace-publish',
  'daemon.workspace-unpublish',
  'daemon.device-login',
  'daemon.seat-admit',
  'daemon.service-admit',
  'daemon.license-install',
  'daemon.license-refresh',
  'daemon.license-remove',
]);

export const CapabilityDenyReasonSchema = v.picklist([
  'no-current-user',
  'workspace-id-required',
  'no-workspace-role-assignment',
  'insufficient-workspace-role',
  'workspace-create-not-granted',
  'not-daemon-admin',
  'not-daemon-operator',
  'unknown-capability',
  'auth-required',
  'seat-limit-reached',
  'service-limit-reached',
  'personal-seats-disabled',
  'personal-license-invalid',
  'personal-license-identity-mismatch',
  'personal-license-no-identity',
]);

export const AuditDecisionSchema = v.object({
  allow: v.boolean(),
  reason: v.optional(CapabilityDenyReasonSchema),
});

/**
 * `AuditLogEntry` — one row per capability check, gapless within an Org
 * (the unified-oracle model §9.5). `seq` is the per-Org sequence number;
 * `id` is `${orgId}:${seq}` so the row's key is content-addressable.
 *
 * `actorUserId` is immutable — the display layer always resolves
 * through `User.displayName` at view time (§9.3).
 *
 * `act` is the act the resolver was asked, on a row whose decision was
 * made by act (the Permissions plan, section 2). Open text, not the
 * list of names: acts are only ever added, and a row a newer build
 * wrote reads as written.
 */
export const AuditLogEntrySchema = v.object({
  id: v.pipe(v.string(), v.minLength(1)),
  orgId: UuidV7Schema,
  seq: v.pipe(v.number(), v.integer(), v.minValue(1)),
  actorUserId: v.pipe(v.string(), v.minLength(1)),
  capability: CapabilitySchema,
  act: v.optional(v.pipe(v.string(), v.minLength(1))),
  workspaceId: v.optional(UuidV7Schema),
  decision: AuditDecisionSchema,
  occurredAt: v.string(),
});
