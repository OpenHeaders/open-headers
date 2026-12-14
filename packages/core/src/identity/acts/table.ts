/**
 * The table — who holds each act (the Permissions plan, section 2). A
 * role is a bundle of names; the resolver is its one reader on the way
 * to a decision.
 */

import type { WorkspaceRole } from '../../types';
import { DAEMON_ADMIN_FUNCTIONAL_ROLE, WORKSPACE_CREATE_FUNCTIONAL_ROLE } from './functional-roles';
import { SERVER_ACTS, type ServerAct, WORKSPACE_ACTS, type WorkspaceAct } from './names';

const A_VIEWER_HOLDS: readonly WorkspaceAct[] = [
  'workspace:read',
  'activity:read',
  'cookie:read',
  'member:read',
  'git:read',
];

const AN_EDITOR_ADDS: readonly WorkspaceAct[] = [
  'workspace:update',
  'rule:create',
  'rule:update',
  'rule:delete',
  'rule:pause',
  'request:create',
  'request:update',
  'request:delete',
  'request:run',
  'template:create',
  'template:update',
  'template:delete',
  'environment:create',
  'environment:update',
  'environment:delete',
  'workflow:create',
  'workflow:update',
  'workflow:delete',
  'workflow:run',
  'workflow:stop',
  'workflow:pause',
  'mock:create',
  'mock:update',
  'mock:delete',
  'mock:run',
  'mock:calls',
  'spec:create',
  'spec:update',
  'spec:delete',
  'file:create',
  'file:update',
  'file:delete',
  'script:create',
  'script:update',
  'script:delete',
  'certificate:update',
  'activity:mark',
  'activity:revert',
  'cookie:clear',
  'git:commit',
  'git:sync',
];

/** A workspace's owner holds every act of the workspace. */
export const WORKSPACE_ACTS_BY_ROLE: Readonly<Record<WorkspaceRole, ReadonlySet<WorkspaceAct>>> = {
  viewer: new Set(A_VIEWER_HOLDS),
  editor: new Set([...A_VIEWER_HOLDS, ...AN_EDITOR_ADDS]),
  owner: new Set(WORKSPACE_ACTS),
};

/**
 * What reading a workspace confers, whatever let the person in: a
 * member through internal visibility holds it with no grant, and so
 * does a grant whose role this build has no name for.
 */
export const WORKSPACE_ACTS_OF_A_READER: ReadonlySet<WorkspaceAct> = WORKSPACE_ACTS_BY_ROLE.viewer;

const BUNDLE_BY_ROLE_AS_WRITTEN: ReadonlyMap<string, ReadonlySet<WorkspaceAct>> = new Map(
  Object.entries(WORKSPACE_ACTS_BY_ROLE),
);

/** The acts a grant holds, by its role as stored — a role from another build reads and nothing more. */
export function workspaceActsOfRole(role: string): ReadonlySet<WorkspaceAct> {
  return BUNDLE_BY_ROLE_AS_WRITTEN.get(role) ?? WORKSPACE_ACTS_OF_A_READER;
}

/** The roles of a workspace, each holding everything the one before it holds. */
export const WORKSPACE_ROLES: readonly WorkspaceRole[] = ['viewer', 'editor', 'owner'];

/**
 * The role whose bundle a standing is, act for act — what a page calls a
 * standing it knows only by its acts, where a back end said the acts and
 * named no role. `null` where the standing is no role's bundle; never a
 * way to decide what the person may do.
 */
export function workspaceRoleOfActs(holds: (act: WorkspaceAct) => boolean): WorkspaceRole | null {
  const isBundleOf = (role: WorkspaceRole): boolean =>
    WORKSPACE_ACTS.every((act) => holds(act) === WORKSPACE_ACTS_BY_ROLE[role].has(act));
  return WORKSPACE_ROLES.find(isBundleOf) ?? null;
}

/**
 * Acts the operator holds only through a grant of its own on the
 * workspace, like anyone else: operating the machine confers neither
 * the management of a workspace's members nor its public copy.
 */
const HELD_BY_GRANT_ALONE: ReadonlySet<WorkspaceAct> = new Set(['member:manage', 'workspace:share']);

export function isHeldByGrantAlone(act: WorkspaceAct): boolean {
  return HELD_BY_GRANT_ALONE.has(act);
}

/**
 * What `member:manage` reaches: its holder hands out and takes back the
 * roles below the owner's. An owner's grant is beyond it — assigned by
 * administering the server, never by another owner.
 */
const ASSIGNED_BY_MEMBER_MANAGE: ReadonlySet<string> = new Set<WorkspaceRole>(['editor', 'viewer']);
const BEYOND_MEMBER_MANAGE: ReadonlySet<string> = new Set<WorkspaceRole>(['owner']);

/** A role named by a caller is one `member:manage` hands out. */
export function isAssignedByMemberManage(role: string): role is Exclude<WorkspaceRole, 'owner'> {
  return ASSIGNED_BY_MEMBER_MANAGE.has(role);
}

/** A grant's role as stored is one `member:manage` neither changes nor revokes. */
export function isBeyondMemberManage(role: string): boolean {
  return BEYOND_MEMBER_MANAGE.has(role);
}

const CREATES_WORKSPACES: ReadonlySet<ServerAct> = new Set(['workspace:create']);
const ADMINISTERS_THE_SERVER: ReadonlySet<ServerAct> = new Set(SERVER_ACTS.filter((act) => act !== 'workspace:create'));
const NO_SERVER_ACT: ReadonlySet<ServerAct> = new Set();

const SERVER_ACTS_BY_FUNCTIONAL_ROLE: ReadonlyMap<string, ReadonlySet<ServerAct>> = new Map([
  [DAEMON_ADMIN_FUNCTIONAL_ROLE, ADMINISTERS_THE_SERVER],
  [WORKSPACE_CREATE_FUNCTIONAL_ROLE, CREATES_WORKSPACES],
]);

const SERVER_ACTS_BY_DIRECTORY_ROLE: ReadonlyMap<string, ReadonlySet<ServerAct>> = new Map([
  ['owner', CREATES_WORKSPACES],
  ['admin', CREATES_WORKSPACES],
]);

/** The server's acts a functional role confers; a role this build has no name for confers none. */
export function serverActsOfFunctionalRole(role: string): ReadonlySet<ServerAct> {
  return SERVER_ACTS_BY_FUNCTIONAL_ROLE.get(role) ?? NO_SERVER_ACT;
}

/** The server's acts a directory role implies — `member`, `guest` and any later role imply none. */
export function serverActsOfDirectoryRole(role: string): ReadonlySet<ServerAct> {
  return SERVER_ACTS_BY_DIRECTORY_ROLE.get(role) ?? NO_SERVER_ACT;
}
