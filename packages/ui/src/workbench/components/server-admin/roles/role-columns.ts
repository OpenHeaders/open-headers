/**
 * role-columns — the roles the Roles and permissions pane reads, each
 * with the acts it holds: a workspace's three, from the one that holds
 * least, and a server's two. Every view of the pane lays these same
 * columns out, so a role holds the same acts whichever view says it.
 */

import {
  type Act,
  DAEMON_ADMIN_FUNCTIONAL_ROLE,
  type ServerAct,
  serverActsOfFunctionalRole,
  WORKSPACE_CREATE_FUNCTIONAL_ROLE,
  WORKSPACE_ROLES,
  type WorkspaceAct,
  workspaceActsOfRole,
} from '@openheaders/core/identity';
import type { WorkspaceRole } from '@openheaders/core/types';
import type { MessageKey } from '@openheaders/i18n';

export interface RoleColumn<A extends Act> {
  /** The role as the table names it. */
  readonly id: string;
  readonly nameKey: MessageKey;
  /** Every act the role holds. */
  readonly acts: ReadonlySet<A>;
}

const WORKSPACE_ROLE_NAME: Readonly<Record<WorkspaceRole, MessageKey>> = {
  viewer: 'workbench.serverAdmin.grants.roleViewer',
  editor: 'workbench.serverAdmin.grants.roleEditor',
  owner: 'workbench.serverAdmin.grants.roleOwner',
};

/** A viewer, an editor and an owner: each holds every act of the one before. */
export const WORKSPACE_ROLE_COLUMNS: ReadonlyArray<RoleColumn<WorkspaceAct>> = WORKSPACE_ROLES.map((role) => ({
  id: role,
  nameKey: WORKSPACE_ROLE_NAME[role],
  acts: workspaceActsOfRole(role),
}));

/** The role that creates workspaces and the administrator: two roles apart, neither holding the other's acts. */
export const SERVER_ROLE_COLUMNS: ReadonlyArray<RoleColumn<ServerAct>> = [
  {
    id: WORKSPACE_CREATE_FUNCTIONAL_ROLE,
    nameKey: 'workbench.serverAdmin.roles.createWorkspaces',
    acts: serverActsOfFunctionalRole(WORKSPACE_CREATE_FUNCTIONAL_ROLE),
  },
  {
    id: DAEMON_ADMIN_FUNCTIONAL_ROLE,
    nameKey: 'workbench.serverAdmin.roles.daemonAdmin',
    acts: serverActsOfFunctionalRole(DAEMON_ADMIN_FUNCTIONAL_ROLE),
  },
];

/** The columns whose every act is held — the ones a page marks as the reader's own. */
export function columnsHeldWhole<A extends Act>(
  columns: ReadonlyArray<RoleColumn<A>>,
  holds: (act: A) => boolean,
): Set<string> {
  return new Set(columns.filter((column) => [...column.acts].every(holds)).map((column) => column.id));
}
