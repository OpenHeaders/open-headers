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

import type { Act, ServerAct, WorkspaceAct } from '@openheaders/core/identity';
import type { MessageKey } from '@openheaders/i18n';
import { type RoleColumn, SERVER_ROLE_COLUMNS, WORKSPACE_ROLE_COLUMNS } from './role-columns';
import { SERVER_THINGS, serverActsOf, WORKSPACE_THINGS, workspaceActsOf } from './role-things';
import { ACT_VERB, SERVER_THING_NAME, WORKSPACE_THING_NAME } from './role-words';

export interface RolesSummaryRow {
  readonly thing: string;
  readonly nameKey: MessageKey;
  /** One list of verbs a column, in the columns' order; an empty list where the role does nothing with the thing. */
  readonly cells: ReadonlyArray<readonly MessageKey[]>;
}

export interface RolesSummary<A extends Act> {
  readonly columns: ReadonlyArray<RoleColumn<A>>;
  readonly rows: readonly RolesSummaryRow[];
}

const SEE: MessageKey = 'workbench.settings.rolesPane.verb.see';
const READS_THE_WORKSPACE: WorkspaceAct = 'workspace:read';

function verbsOf<A extends Act>(acts: readonly A[], held: ReadonlySet<A>): MessageKey[] {
  return acts.filter((act) => held.has(act)).map((act) => ACT_VERB[act]);
}

function workspaceCell(acts: readonly WorkspaceAct[], held: ReadonlySet<WorkspaceAct>): MessageKey[] {
  const verbs = verbsOf(acts, held);
  const readsItsOwn = acts.some((act) => act.endsWith(':read'));
  return held.has(READS_THE_WORKSPACE) && !readsItsOwn ? [SEE, ...verbs] : verbs;
}

/** What a viewer, an editor and an owner each do with every thing of a workspace. */
export const WORKSPACE_ROLES_SUMMARY: RolesSummary<WorkspaceAct> = {
  columns: WORKSPACE_ROLE_COLUMNS,
  rows: WORKSPACE_THINGS.map((thing) => {
    const acts = workspaceActsOf(thing);
    return {
      thing,
      nameKey: WORKSPACE_THING_NAME[thing],
      cells: WORKSPACE_ROLE_COLUMNS.map((column) => workspaceCell(acts, column.acts)),
    };
  }),
};

/** What the role that creates workspaces and the administrator each do with every thing of a server. */
export const SERVER_ROLES_SUMMARY: RolesSummary<ServerAct> = {
  columns: SERVER_ROLE_COLUMNS,
  rows: SERVER_THINGS.map((thing) => {
    const acts = serverActsOf(thing);
    return {
      thing,
      nameKey: SERVER_THING_NAME[thing],
      cells: SERVER_ROLE_COLUMNS.map((column) => verbsOf(acts, column.acts)),
    };
  }),
};
