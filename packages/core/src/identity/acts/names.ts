/**
 * The acts — every name a role may hold (the Permissions plan, section
 * 2). A name is a thing and a verb. A shipped name is never renamed,
 * reused or narrowed: acts are only added, and one that must be split
 * gets a new name beside the old.
 *
 * Each list is the plan's first list, frozen, then what was added after
 * it, oldest first. An act added later declares its fallback
 * (`fallbacks.ts`).
 */

const THE_FIRST_WORKSPACE_ACTS = [
  'workspace:read',
  'workspace:update',
  'workspace:delete',
  'workspace:visibility',
  'workspace:share',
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
  'activity:read',
  'activity:mark',
  'activity:revert',
  'cookie:read',
  'cookie:clear',
  'member:read',
  'member:manage',
  'git:read',
  'git:commit',
  'git:sync',
  'git:configure',
] as const;

const WORKSPACE_ACTS_ADDED_LATER = [] as const;

/** Held on a workspace, through a grant's tier. */
export const WORKSPACE_ACTS = [...THE_FIRST_WORKSPACE_ACTS, ...WORKSPACE_ACTS_ADDED_LATER] as const;

const THE_FIRST_SERVER_ACTS = [
  'user:read',
  'user:create',
  'user:update',
  'user:deactivate',
  'token:read',
  'token:create',
  'token:revoke',
  'audit:read',
  'license:read',
  'license:update',
  'cli:provision',
  'server:read',
  'server:update',
  'workspace:create',
  'workspace:administer',
] as const;

const SERVER_ACTS_ADDED_LATER = [] as const;

/** Held on the server, through the directory role and the functional roles — never through a tier. */
export const SERVER_ACTS = [...THE_FIRST_SERVER_ACTS, ...SERVER_ACTS_ADDED_LATER] as const;

export type WorkspaceAct = (typeof WORKSPACE_ACTS)[number];
export type ServerAct = (typeof SERVER_ACTS)[number];
export type Act = WorkspaceAct | ServerAct;

export type WorkspaceActAddedLater = (typeof WORKSPACE_ACTS_ADDED_LATER)[number];
export type ServerActAddedLater = (typeof SERVER_ACTS_ADDED_LATER)[number];

const WORKSPACE_ACT_NAMES: ReadonlySet<string> = new Set(WORKSPACE_ACTS);
const SERVER_ACT_NAMES: ReadonlySet<string> = new Set(SERVER_ACTS);

export function isWorkspaceAct(name: string): name is WorkspaceAct {
  return WORKSPACE_ACT_NAMES.has(name);
}

export function isServerAct(name: string): name is ServerAct {
  return SERVER_ACT_NAMES.has(name);
}

/** A name from another build is an act only if this build knows it; one it does not know is held by nobody. */
export function isAct(name: string): name is Act {
  return isWorkspaceAct(name) || isServerAct(name);
}
