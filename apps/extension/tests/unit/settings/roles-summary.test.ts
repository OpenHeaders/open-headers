/**
 * The Roles and permissions pane's default view as data: one row a
 * thing, one cell a role, the cell the verbs of what the role holds —
 * read from the table of acts, a role that reads the workspace seeing
 * every thing in it.
 */

import {
  DAEMON_ADMIN_FUNCTIONAL_ROLE,
  SERVER_ACTS,
  type ServerAct,
  WORKSPACE_CREATE_FUNCTIONAL_ROLE,
} from '@openheaders/core/identity';
import type { MessageKey } from '@openheaders/i18n';
import {
  columnsHeldWhole,
  type RolesSummaryRow,
  SERVER_ROLES_SUMMARY,
  WORKSPACE_ROLES_SUMMARY,
} from '@openheaders/ui/workbench/settings/components/roles/roles-summary';
import { verbList } from '@openheaders/ui/workbench/settings/components/roles/verb-list';
import { translateEnglish } from '@openheaders/ui/workbench/settings/localize';
import { describe, expect, it } from 'vitest';

const line = (verbs: readonly MessageKey[]): string =>
  verbs.length === 0
    ? '–'
    : verbList(
        verbs.map((verb) => translateEnglish(verb)),
        'en',
      );

function rowOf(rows: readonly RolesSummaryRow[], thing: string): string[] {
  const row = rows.find((candidate) => candidate.thing === thing);
  if (!row) throw new Error(`no row for ${thing}`);
  return row.cells.map(line);
}

describe('what each role does with a thing of a workspace', () => {
  const { columns, rows } = WORKSPACE_ROLES_SUMMARY;

  it('has a column a role, from the one that holds least', () => {
    expect(columns.map((column) => translateEnglish(column.nameKey))).toEqual(['Viewer', 'Editor', 'Owner']);
    expect(columns.map((column) => column.id)).toEqual(['viewer', 'editor', 'owner']);
  });

  it('says the workspace itself in its own words', () => {
    expect(rowOf(rows, 'workspace')).toEqual([
      'See everything in it',
      'See everything in it, rename, recolor, move',
      'See everything in it, rename, recolor, move, delete, change who sees it, publish a link',
    ]);
  });

  it('opens with "see" for a thing that has no read act of its own', () => {
    expect(rowOf(rows, 'rule')).toEqual([
      'See',
      'See, create, edit, delete, pause',
      'See, create, edit, delete, pause',
    ]);
    expect(rowOf(rows, 'request')).toEqual([
      'See',
      'See, create, edit, delete, send',
      'See, create, edit, delete, send',
    ]);
    expect(rowOf(rows, 'workflow')[1]).toBe('See, create, edit, delete, run, stop, pause');
    expect(rowOf(rows, 'mock')[1]).toBe('See, create, edit, delete, run, open calls');
    expect(rowOf(rows, 'certificate')).toEqual(['See', 'See, change', 'See, change']);
  });

  it('says a thing with a read act of its own by that act alone', () => {
    expect(rowOf(rows, 'activity')).toEqual(['See', 'See, mark as read, revert', 'See, mark as read, revert']);
    expect(rowOf(rows, 'cookie')).toEqual(['See', 'See, clear', 'See, clear']);
    expect(rowOf(rows, 'member')).toEqual(['See', 'See', 'See, add, change, remove']);
    expect(rowOf(rows, 'git')).toEqual([
      'See history',
      'See history, commit, pull, push, branches',
      'See history, commit, pull, push, branches, set up',
    ]);
  });

  it('has a row for every thing, each with a cell a column', () => {
    expect(rows).toHaveLength(15);
    for (const row of rows) expect(row.cells).toHaveLength(columns.length);
  });
});

describe('what each role does with a thing of the server', () => {
  const { columns, rows } = SERVER_ROLES_SUMMARY;

  it('has the role that creates workspaces, then the administrator', () => {
    expect(columns.map((column) => translateEnglish(column.nameKey))).toEqual(['Create workspaces', 'Administrator']);
    expect(columns.map((column) => column.id)).toEqual([
      WORKSPACE_CREATE_FUNCTIONAL_ROLE,
      DAEMON_ADMIN_FUNCTIONAL_ROLE,
    ]);
  });

  it('gives the first the creation of a workspace alone, with no "see" of its own', () => {
    expect(rowOf(rows, 'workspace')).toEqual(['Create', 'Administer']);
    expect(rowOf(rows, 'user')).toEqual(['–', 'See, add, change, deactivate']);
    expect(rowOf(rows, 'token')).toEqual(['–', 'See, create, revoke']);
    expect(rowOf(rows, 'audit')).toEqual(['–', 'See']);
    expect(rowOf(rows, 'license')).toEqual(['–', 'See, change']);
    expect(rowOf(rows, 'cli')).toEqual(['–', 'Set up access']);
    expect(rowOf(rows, 'server')).toEqual(['–', 'See settings, change settings']);
    expect(rows).toHaveLength(7);
  });
});

describe('the columns a person holds whole', () => {
  const administers = SERVER_ACTS.filter((act) => act !== 'workspace:create');

  it('is each column whose every act is held', () => {
    const holdsOneOf =
      (held: readonly ServerAct[]) =>
      (act: ServerAct): boolean =>
        held.includes(act);
    expect([...columnsHeldWhole(SERVER_ROLES_SUMMARY, holdsOneOf(administers))]).toEqual([
      DAEMON_ADMIN_FUNCTIONAL_ROLE,
    ]);
    expect([...columnsHeldWhole(SERVER_ROLES_SUMMARY, holdsOneOf(['workspace:create']))]).toEqual([
      WORKSPACE_CREATE_FUNCTIONAL_ROLE,
    ]);
    expect(columnsHeldWhole(SERVER_ROLES_SUMMARY, holdsOneOf(SERVER_ACTS)).size).toBe(2);
    expect(columnsHeldWhole(SERVER_ROLES_SUMMARY, holdsOneOf(administers.slice(1))).size).toBe(0);
    expect(columnsHeldWhole(SERVER_ROLES_SUMMARY, () => false).size).toBe(0);
  });
});
