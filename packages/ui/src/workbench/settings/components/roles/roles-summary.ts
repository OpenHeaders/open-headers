/**
 * roles-summary — the Roles and permissions pane's default view as
 * data: one row a thing, one cell a role, a cell the verbs of the acts
 * that role holds on the thing, in the table's order. Read from the
 * table every server enforces; kept free of React so the page's shape is
 * tested without rendering.
 *
 * A role that reads a workspace sees every thing in it, so on a thing
 * with no read act of its own such a role's cell opens with "see".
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
import { SERVER_THINGS, serverActsOf, WORKSPACE_THINGS, workspaceActsOf } from './role-things';
import { ACT_VERB, SERVER_THING_NAME, WORKSPACE_THING_NAME } from './role-words';

export interface RolesSummaryColumn<A extends Act> {
  /** The role as the table names it. */
  readonly id: string;
  readonly nameKey: MessageKey;
  /** Every act the role holds. */
  readonly acts: ReadonlySet<A>;
}

export interface RolesSummaryRow {
  readonly thing: string;
  readonly nameKey: MessageKey;
  /** One list of verbs a column, in the columns' order; an empty list where the role does nothing with the thing. */
  readonly cells: ReadonlyArray<readonly MessageKey[]>;
}

export interface RolesSummary<A extends Act> {
  readonly columns: ReadonlyArray<RolesSummaryColumn<A>>;
  readonly rows: readonly RolesSummaryRow[];
}

const SEE: MessageKey = 'workbench.settings.rolesPane.verb.see';
const READS_THE_WORKSPACE: WorkspaceAct = 'workspace:read';

const WORKSPACE_ROLE_NAME: Readonly<Record<WorkspaceRole, MessageKey>> = {
  viewer: 'workbench.serverAdmin.grants.roleViewer',
  editor: 'workbench.serverAdmin.grants.roleEditor',
  owner: 'workbench.serverAdmin.grants.roleOwner',
};

function verbsOf<A extends Act>(acts: readonly A[], held: ReadonlySet<A>): MessageKey[] {
  return acts.filter((act) => held.has(act)).map((act) => ACT_VERB[act]);
}

function workspaceCell(acts: readonly WorkspaceAct[], held: ReadonlySet<WorkspaceAct>): MessageKey[] {
  const verbs = verbsOf(acts, held);
  const readsItsOwn = acts.some((act) => act.endsWith(':read'));
  return held.has(READS_THE_WORKSPACE) && !readsItsOwn ? [SEE, ...verbs] : verbs;
}

const WORKSPACE_COLUMNS: ReadonlyArray<RolesSummaryColumn<WorkspaceAct>> = WORKSPACE_ROLES.map((role) => ({
  id: role,
  nameKey: WORKSPACE_ROLE_NAME[role],
  acts: workspaceActsOfRole(role),
}));

const SERVER_COLUMNS: ReadonlyArray<RolesSummaryColumn<ServerAct>> = [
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

/** What a viewer, an editor and an owner each do with every thing of a workspace. */
export const WORKSPACE_ROLES_SUMMARY: RolesSummary<WorkspaceAct> = {
  columns: WORKSPACE_COLUMNS,
  rows: WORKSPACE_THINGS.map((thing) => {
    const acts = workspaceActsOf(thing);
    return {
      thing,
      nameKey: WORKSPACE_THING_NAME[thing],
      cells: WORKSPACE_COLUMNS.map((column) => workspaceCell(acts, column.acts)),
    };
  }),
};

/** What the role that creates workspaces and the administrator each do with every thing of a server. */
export const SERVER_ROLES_SUMMARY: RolesSummary<ServerAct> = {
  columns: SERVER_COLUMNS,
  rows: SERVER_THINGS.map((thing) => {
    const acts = serverActsOf(thing);
    return {
      thing,
      nameKey: SERVER_THING_NAME[thing],
      cells: SERVER_COLUMNS.map((column) => verbsOf(acts, column.acts)),
    };
  }),
};

/** The columns whose every act is held — the ones a page marks as the reader's own. */
export function columnsHeldWhole<A extends Act>(summary: RolesSummary<A>, holds: (act: A) => boolean): Set<string> {
  return new Set(summary.columns.filter((column) => [...column.acts].every(holds)).map((column) => column.id));
}
