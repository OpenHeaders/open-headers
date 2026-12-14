/**
 * roles-permissions — the Roles and permissions pane's "Every
 * permission" view as data: the things in the page's order, under each a
 * row for every act of it in the table's order, a row saying which roles
 * hold the act. Read from the table every server enforces; kept free of
 * React so the page's shape is tested without rendering.
 */

import type { Act, ServerAct, WorkspaceAct } from '@openheaders/core/identity';
import type { MessageKey } from '@openheaders/i18n';
import { type RoleColumn, SERVER_ROLE_COLUMNS, WORKSPACE_ROLE_COLUMNS } from './role-columns';
import { SERVER_THINGS, serverActsOf, WORKSPACE_THINGS, workspaceActsOf } from './role-things';
import { ACT_PERMISSION, SERVER_THING_NAME, WORKSPACE_THING_NAME } from './role-words';

export interface RolePermissionRow {
  readonly act: Act;
  readonly phraseKey: MessageKey;
  /** Whether each role holds the act, in the columns' order. */
  readonly held: readonly boolean[];
}

export interface RolePermissionGroup {
  readonly thing: string;
  readonly nameKey: MessageKey;
  readonly rows: readonly RolePermissionRow[];
}

export interface RolesPermissions<A extends Act> {
  readonly columns: ReadonlyArray<RoleColumn<A>>;
  readonly groups: readonly RolePermissionGroup[];
}

function rowsOf<A extends Act>(acts: readonly A[], columns: ReadonlyArray<RoleColumn<A>>): RolePermissionRow[] {
  return acts.map((act) => ({
    act,
    phraseKey: ACT_PERMISSION[act],
    held: columns.map((column) => column.acts.has(act)),
  }));
}

/** Every act of a workspace, and which of a viewer, an editor and an owner holds it. */
export const WORKSPACE_ROLES_PERMISSIONS: RolesPermissions<WorkspaceAct> = {
  columns: WORKSPACE_ROLE_COLUMNS,
  groups: WORKSPACE_THINGS.map((thing) => ({
    thing,
    nameKey: WORKSPACE_THING_NAME[thing],
    rows: rowsOf(workspaceActsOf(thing), WORKSPACE_ROLE_COLUMNS),
  })),
};

/** Every act of a server, and which of its two roles holds it. */
export const SERVER_ROLES_PERMISSIONS: RolesPermissions<ServerAct> = {
  columns: SERVER_ROLE_COLUMNS,
  groups: SERVER_THINGS.map((thing) => ({
    thing,
    nameKey: SERVER_THING_NAME[thing],
    rows: rowsOf(serverActsOf(thing), SERVER_ROLE_COLUMNS),
  })),
};
