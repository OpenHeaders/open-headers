/**
 * The Roles and permissions pane's "Every permission" view as data: a
 * row for every act of the table under its thing, saying which roles
 * hold it, in words and never by the act's name.
 */

import {
  DAEMON_ADMIN_FUNCTIONAL_ROLE,
  SERVER_ACTS,
  WORKSPACE_ACTS,
  WORKSPACE_CREATE_FUNCTIONAL_ROLE,
} from '@openheaders/core/identity';
import type { MessageKey } from '@openheaders/i18n';
import { ACT_PERMISSION } from '@openheaders/ui/workbench/components/server-admin/roles/role-words';
import {
  type RolePermissionGroup,
  SERVER_ROLES_PERMISSIONS,
  WORKSPACE_ROLES_PERMISSIONS,
} from '@openheaders/ui/workbench/components/server-admin/roles/roles-permissions';
import { raised } from '@openheaders/ui/workbench/components/server-admin/roles/verb-list';
import { translateEnglish } from '@openheaders/ui/workbench/settings/localize';
import { describe, expect, it } from 'vitest';

const phrase = (key: MessageKey): string => raised(translateEnglish(key), 'en');

function groupOf(groups: readonly RolePermissionGroup[], thing: string): RolePermissionGroup {
  const group = groups.find((candidate) => candidate.thing === thing);
  if (!group) throw new Error(`no group for ${thing}`);
  return group;
}

/** A group's rows as the page reads them: the line, then a mark a role. */
const rowsOf = (groups: readonly RolePermissionGroup[], thing: string): string[] =>
  groupOf(groups, thing).rows.map(
    (row) => `${phrase(row.phraseKey)} | ${row.held.map((held) => (held ? 'yes' : '–')).join(' ')}`,
  );

describe('every permission of a workspace', () => {
  const { columns, groups } = WORKSPACE_ROLES_PERMISSIONS;

  it("has a row for every act of the table, once, under the things in the page's order", () => {
    const acts = groups.flatMap((group) => group.rows.map((row) => row.act));
    expect(acts).toHaveLength(WORKSPACE_ACTS.length);
    expect([...acts].sort()).toEqual([...WORKSPACE_ACTS].sort());
    expect(groups.map((group) => translateEnglish(group.nameKey))).toEqual([
      'Workspace',
      'Rules',
      'Requests',
      'Templates',
      'Environments',
      'Workflows',
      'Mocks',
      'Specs',
      'Files',
      'Scripts',
      'Certificates',
      'Activity',
      'Cookies',
      'Members',
      'Git',
    ]);
    for (const group of groups) for (const row of group.rows) expect(row.held).toHaveLength(columns.length);
  });

  it('says the workspace itself in lines of its own, a viewer the first alone, an owner all', () => {
    expect(rowsOf(groups, 'workspace')).toEqual([
      'See the workspace and everything in it | yes yes yes',
      'Change its name, color, icon and place in the list | – yes yes',
      'Delete it | – – yes',
      'Change who can see it | – – yes',
      'Publish a link to a copy of it | – – yes',
    ]);
  });

  it('says a thing a person makes by the verbs, with what more is done to it', () => {
    expect(rowsOf(groups, 'rule')).toEqual([
      'Create | – yes yes',
      'Edit | – yes yes',
      'Delete | – yes yes',
      'Pause and resume | – yes yes',
    ]);
    expect(rowsOf(groups, 'request')[3]).toBe('Send | – yes yes');
    expect(rowsOf(groups, 'workflow').slice(3)).toEqual(['Run | – yes yes', 'Stop | – yes yes', 'Pause | – yes yes']);
    expect(rowsOf(groups, 'mock').slice(3)).toEqual(['Run | – yes yes', 'Open a call it received | – yes yes']);
    expect(rowsOf(groups, 'certificate')).toEqual(['Change the trusted certificates | – yes yes']);
  });

  it('says what a viewer reads, and what an owner alone does', () => {
    expect(rowsOf(groups, 'activity')).toEqual([
      'See | yes yes yes',
      'Mark as read, mute | – yes yes',
      'Revert a change | – yes yes',
    ]);
    expect(rowsOf(groups, 'cookie')).toEqual(['See | yes yes yes', 'Clear | – yes yes']);
    expect(rowsOf(groups, 'member')).toEqual(['See who is in | yes yes yes', 'Add, change and remove | – – yes']);
    expect(rowsOf(groups, 'git')).toEqual([
      'See the history | yes yes yes',
      'Commit | – yes yes',
      'Pull, push and switch branches | – yes yes',
      'Set up the repository | – – yes',
    ]);
  });
});

describe('every permission of a server', () => {
  const { groups } = SERVER_ROLES_PERMISSIONS;

  it('has a row for every act of the table, once', () => {
    const acts = groups.flatMap((group) => group.rows.map((row) => row.act));
    expect(acts).toHaveLength(SERVER_ACTS.length);
    expect([...acts].sort()).toEqual([...SERVER_ACTS].sort());
    expect(SERVER_ROLES_PERMISSIONS.columns.map((column) => column.id)).toEqual([
      WORKSPACE_CREATE_FUNCTIONAL_ROLE,
      DAEMON_ADMIN_FUNCTIONAL_ROLE,
    ]);
  });

  it('gives the first role the creation of a workspace alone, and the administrator the rest', () => {
    expect(rowsOf(groups, 'workspace')).toEqual(['Create | yes –', 'Administer | – yes']);
    expect(rowsOf(groups, 'user')).toEqual(['See | – yes', 'Add | – yes', 'Change | – yes', 'Deactivate | – yes']);
    expect(rowsOf(groups, 'server')).toEqual(['See its settings | – yes', 'Change its settings | – yes']);
    expect(rowsOf(groups, 'cli')).toEqual(['Set up access | – yes']);
  });
});

describe('the line of an act on a row of its own', () => {
  it.each([...WORKSPACE_ACTS, ...SERVER_ACTS])('%s reads as plain words', (act) => {
    const line = translateEnglish(ACT_PERMISSION[act]);
    expect(line).not.toBe(ACT_PERMISSION[act]);
    expect(line).not.toContain(':');
  });
});
