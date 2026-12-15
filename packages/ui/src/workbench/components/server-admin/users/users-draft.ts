/**
 * The Users page's unsaved work: what the reader wants each user's
 * workspace roles and organization roles to be, held until Save. The
 * draft keeps only what differs from the directory — a change put back
 * by hand is no change — so whether anything is unsaved is read off it,
 * never tracked beside it.
 */

import type { DirectoryUser } from '../use-server-directory';
import type { DirectoryRole } from './directory-roles';
import { isDeactivated } from './user-facts';

export type OrganizationFlag = 'admin' | 'createWorkspaces';

export interface UserDraft {
  /** Workspace id → the role wanted there; `null` is off that workspace. */
  readonly roles: Readonly<Record<string, DirectoryRole | null>>;
  readonly admin?: boolean;
  readonly createWorkspaces?: boolean;
}

/** User id → what is wanted of that user. A user with nothing wanted has no entry. */
export type UsersDraft = Readonly<Record<string, UserDraft>>;

export const EMPTY_DRAFT: UsersDraft = {};

/** One workspace line of a user as the draft leaves it, and what the draft did to it. */
export interface DraftedGrant {
  readonly workspaceId: string;
  readonly role: string;
  readonly origin?: string;
  readonly state: 'kept' | 'changed' | 'added' | 'removed';
}

/** One call a Save makes. `added` tells a new workspace for the user from a changed role on one. */
export type DraftChange =
  | { readonly kind: 'revoke'; readonly userId: string; readonly workspaceId: string }
  | {
      readonly kind: 'grant';
      readonly userId: string;
      readonly workspaceId: string;
      readonly role: DirectoryRole;
      readonly added: boolean;
    }
  | { readonly kind: OrganizationFlag; readonly userId: string; readonly allowed: boolean };

function serverFlag(user: DirectoryUser, flag: OrganizationFlag): boolean {
  return flag === 'admin' ? user.isDaemonAdmin : user.mayCreateWorkspaces;
}

function serverRole(user: DirectoryUser, workspaceId: string): string | null {
  return user.grants.find((grant) => grant.workspaceId === workspaceId)?.role ?? null;
}

/** The entry with everything the directory already says taken out; `null` when nothing is left. */
function settle(user: DirectoryUser, entry: UserDraft): UserDraft | null {
  const roles: Record<string, DirectoryRole | null> = {};
  for (const [workspaceId, role] of Object.entries(entry.roles)) {
    if (role !== serverRole(user, workspaceId)) roles[workspaceId] = role;
  }
  const admin = entry.admin !== undefined && entry.admin !== user.isDaemonAdmin ? entry.admin : undefined;
  const createWorkspaces =
    entry.createWorkspaces !== undefined && entry.createWorkspaces !== user.mayCreateWorkspaces
      ? entry.createWorkspaces
      : undefined;
  if (Object.keys(roles).length === 0 && admin === undefined && createWorkspaces === undefined) return null;
  return {
    roles,
    ...(admin === undefined ? {} : { admin }),
    ...(createWorkspaces === undefined ? {} : { createWorkspaces }),
  };
}

function withEntry(draft: UsersDraft, user: DirectoryUser, entry: UserDraft): UsersDraft {
  const settled = settle(user, entry);
  const { [user.userId]: _before, ...others } = draft;
  return settled === null ? others : { ...others, [user.userId]: settled };
}

/** Want a role for the user on a workspace, or `null` to take them off it. */
export function draftRole(
  draft: UsersDraft,
  user: DirectoryUser,
  workspaceId: string,
  role: DirectoryRole | null,
): UsersDraft {
  const entry = draft[user.userId] ?? { roles: {} };
  return withEntry(draft, user, { ...entry, roles: { ...entry.roles, [workspaceId]: role } });
}

/** Take back whatever the draft wants on one workspace: the line reads as the directory has it. */
export function undraftRole(draft: UsersDraft, user: DirectoryUser, workspaceId: string): UsersDraft {
  const entry = draft[user.userId];
  if (entry === undefined) return draft;
  const { [workspaceId]: _wanted, ...roles } = entry.roles;
  return withEntry(draft, user, { ...entry, roles });
}

export function draftFlag(
  draft: UsersDraft,
  user: DirectoryUser,
  flag: OrganizationFlag,
  allowed: boolean,
): UsersDraft {
  const entry = draft[user.userId] ?? { roles: {} };
  return withEntry(draft, user, { ...entry, [flag]: allowed });
}

export function isDraftDirty(draft: UsersDraft): boolean {
  return Object.keys(draft).length > 0;
}

export function isUserDrafted(draft: UsersDraft, userId: string): boolean {
  return draft[userId] !== undefined;
}

/** A user's organization role as the draft leaves it, and whether the draft changed it. */
export function draftedFlag(
  draft: UsersDraft,
  user: DirectoryUser,
  flag: OrganizationFlag,
): { allowed: boolean; changed: boolean } {
  const wanted = draft[user.userId]?.[flag];
  const held = serverFlag(user, flag);
  return wanted === undefined || wanted === held
    ? { allowed: held, changed: false }
    : { allowed: wanted, changed: true };
}

/** A user's workspace lines as the draft leaves them: the directory's own in their order, then the added. */
export function draftedGrants(draft: UsersDraft, user: DirectoryUser): DraftedGrant[] {
  const wanted = draft[user.userId]?.roles ?? {};
  const lines: DraftedGrant[] = user.grants.map((grant) => {
    const role = wanted[grant.workspaceId];
    if (role === undefined || role === grant.role) return { ...grant, state: 'kept' };
    if (role === null) return { ...grant, state: 'removed' };
    // A role the reader chose is theirs, wherever the line first came from.
    return { workspaceId: grant.workspaceId, role, state: 'changed' };
  });
  for (const [workspaceId, role] of Object.entries(wanted)) {
    if (role !== null && serverRole(user, workspaceId) === null) lines.push({ workspaceId, role, state: 'added' });
  }
  return lines;
}

/**
 * The draft against a directory read again: what has landed, or was
 * done elsewhere meanwhile, is no longer wanted, and nothing is wanted
 * of a user who is gone or deactivated. The same draft is handed back
 * when nothing fell out.
 */
export function pruneDraft(draft: UsersDraft, users: readonly DirectoryUser[]): UsersDraft {
  let pruned: UsersDraft = draft;
  for (const [userId, entry] of Object.entries(draft)) {
    const user = users.find((candidate) => candidate.userId === userId);
    const settled = user === undefined || isDeactivated(user) ? null : settle(user, entry);
    if (settled !== null && JSON.stringify(settled) === JSON.stringify(entry)) continue;
    const { [userId]: _before, ...others } = pruned;
    pruned = settled === null ? others : { ...others, [userId]: settled };
  }
  return pruned;
}

/** The calls a Save makes, a user at a time: what is taken away first, then what is given. */
export function draftChanges(draft: UsersDraft, users: readonly DirectoryUser[]): DraftChange[] {
  const changes: DraftChange[] = [];
  for (const user of users) {
    const entry = draft[user.userId];
    if (entry === undefined || isDeactivated(user)) continue;
    const { userId } = user;
    const roles = Object.entries(entry.roles);
    for (const [workspaceId, role] of roles) {
      if (role === null && serverRole(user, workspaceId) !== null)
        changes.push({ kind: 'revoke', userId, workspaceId });
    }
    for (const [workspaceId, role] of roles) {
      const held = serverRole(user, workspaceId);
      if (role !== null && role !== held)
        changes.push({ kind: 'grant', userId, workspaceId, role, added: held === null });
    }
    for (const flag of ['admin', 'createWorkspaces'] as const) {
      const allowed = entry[flag];
      if (allowed !== undefined && allowed !== serverFlag(user, flag)) changes.push({ kind: flag, userId, allowed });
    }
  }
  return changes;
}
