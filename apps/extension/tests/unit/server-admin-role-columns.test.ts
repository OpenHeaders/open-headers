/**
 * The roles the Roles and permissions pane reads, each with the acts it
 * holds — the same columns under every view — and which of them a
 * person holds whole.
 */

import {
  DAEMON_ADMIN_FUNCTIONAL_ROLE,
  SERVER_ACTS,
  type ServerAct,
  WORKSPACE_ACTS,
  WORKSPACE_CREATE_FUNCTIONAL_ROLE,
} from '@openheaders/core/identity';
import {
  columnsHeldWhole,
  SERVER_ROLE_COLUMNS,
  WORKSPACE_ROLE_COLUMNS,
} from '@openheaders/ui/workbench/components/server-admin/roles/role-columns';
import { translateEnglish } from '@openheaders/ui/workbench/settings/localize';
import { describe, expect, it } from 'vitest';

describe('the roles of a workspace', () => {
  it('are a viewer, an editor and an owner, from the one that holds least', () => {
    expect(WORKSPACE_ROLE_COLUMNS.map((column) => column.id)).toEqual(['viewer', 'editor', 'owner']);
    expect(WORKSPACE_ROLE_COLUMNS.map((column) => translateEnglish(column.nameKey))).toEqual([
      'Viewer',
      'Editor',
      'Owner',
    ]);
  });

  it('each hold every act of the one before, an owner every act there is', () => {
    const [viewer, editor, owner] = WORKSPACE_ROLE_COLUMNS;
    expect([...viewer.acts].every((act) => editor.acts.has(act))).toBe(true);
    expect([...editor.acts].every((act) => owner.acts.has(act))).toBe(true);
    expect(viewer.acts.size).toBeLessThan(editor.acts.size);
    expect(editor.acts.size).toBeLessThan(owner.acts.size);
    expect(owner.acts.size).toBe(WORKSPACE_ACTS.length);
  });
});

describe('the roles of a server', () => {
  it('are the one that creates workspaces, then the administrator, neither holding an act of the other', () => {
    expect(SERVER_ROLE_COLUMNS.map((column) => column.id)).toEqual([
      WORKSPACE_CREATE_FUNCTIONAL_ROLE,
      DAEMON_ADMIN_FUNCTIONAL_ROLE,
    ]);
    expect(SERVER_ROLE_COLUMNS.map((column) => translateEnglish(column.nameKey))).toEqual([
      'Create workspaces',
      'Administrator',
    ]);
    const [creates, administers] = SERVER_ROLE_COLUMNS;
    expect([...creates.acts].some((act) => administers.acts.has(act))).toBe(false);
    expect(creates.acts.size + administers.acts.size).toBe(SERVER_ACTS.length);
  });
});

describe('the columns a person holds whole', () => {
  const administers = SERVER_ACTS.filter((act) => act !== 'workspace:create');
  const holdsOneOf =
    (held: readonly ServerAct[]) =>
    (act: ServerAct): boolean =>
      held.includes(act);

  it('is each column whose every act is held', () => {
    expect([...columnsHeldWhole(SERVER_ROLE_COLUMNS, holdsOneOf(administers))]).toEqual([DAEMON_ADMIN_FUNCTIONAL_ROLE]);
    expect([...columnsHeldWhole(SERVER_ROLE_COLUMNS, holdsOneOf(['workspace:create']))]).toEqual([
      WORKSPACE_CREATE_FUNCTIONAL_ROLE,
    ]);
    expect(columnsHeldWhole(SERVER_ROLE_COLUMNS, holdsOneOf(SERVER_ACTS)).size).toBe(2);
  });

  it('is none where one act of a column is missing, or nothing is held', () => {
    expect(columnsHeldWhole(SERVER_ROLE_COLUMNS, holdsOneOf(administers.slice(1))).size).toBe(0);
    expect(columnsHeldWhole(SERVER_ROLE_COLUMNS, () => false).size).toBe(0);
  });
});
