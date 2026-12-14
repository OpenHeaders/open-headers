// @vitest-environment jsdom
/**
 * Settings › Backup and Sync › Roles and permissions — what each role
 * may do, with the reader's own role said from the acts they hold.
 *
 * Pins:
 *   - the page asks what is held on the workspace the workbench SHOWS,
 *     never the Active one, and names that workspace;
 *   - a standing that is a role's bundle is said as that role, on the
 *     first line and by a "You" on its column;
 *   - a standing that is no role's bundle, or one not known yet, gets no
 *     line and no mark, and the table reads the same;
 *   - "Anyone with the link" has one line, on the workspace's row;
 *   - "On this server" is folded at first, and marks the columns the
 *     person holds on the server that speaks for the workspace's place.
 */

import '@openheaders/ui/workbench/settings/categories';
import {
  DAEMON_ADMIN_FUNCTIONAL_ROLE,
  SERVER_ACTS,
  type ServerAct,
  WORKSPACE_ACTS,
  WORKSPACE_CREATE_FUNCTIONAL_ROLE,
  type WorkspaceAct,
  workspaceActsOfRole,
} from '@openheaders/core/identity';
import type { HeldServerActs } from '@openheaders/ui/shared/permissions/held-server-acts';
import { EditingScopeWorkspaceProvider } from '@openheaders/ui/workbench/hooks/EditingScopeWorkspaceContext';
import RolesPane from '@openheaders/ui/workbench/settings/components/roles/RolesPane';
import { getCategory } from '@openheaders/ui/workbench/settings/registry';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { aPersonWhoHolds } from '../../helpers/held-acts';

const { mockHeldActs, mockHeldServerActs } = vi.hoisted(() => ({
  mockHeldActs: vi.fn(),
  mockHeldServerActs: vi.fn(),
}));

const ACTIVE = 'ws-active';
const SHOWN = 'ws-shown';
const SHOWN_ORG = '01939c1e-0000-7000-8000-00000000000a';
const OTHER_ORG = '01939c1e-0000-7000-8000-00000000000b';

vi.mock('@openheaders/ui/shared/permissions/useHeldActs', () => ({
  useHeldActs: (workspaceId: string | null) => mockHeldActs(workspaceId),
}));

vi.mock('@openheaders/ui/shared/permissions/useHeldServerActs', () => ({
  useHeldServerActs: () => mockHeldServerActs(),
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useActiveWorkspaceId', () => ({
  useActiveWorkspaceId: () => 'ws-active',
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useWorkspaces', () => ({
  useWorkspaces: () => ({
    workspaces: [
      { id: 'ws-active', name: 'Personal', orgId: '01939c1e-0000-7000-8000-00000000000b' },
      { id: 'ws-shown', name: 'Team space', orgId: '01939c1e-0000-7000-8000-00000000000a' },
    ],
  }),
}));

const NOT_KNOWN = { key: '', known: false, holds: () => false, holdsEvery: () => false };

function onServer(held: readonly ServerAct[], orgId: string): HeldServerActs {
  return { key: `${orgId}=${held.join()}`, known: true, holds: (act, org) => org === orgId && held.includes(act) };
}

const ADMINISTERS = SERVER_ACTS.filter((act) => act !== 'workspace:create');
const allBut = (left: readonly WorkspaceAct[]): WorkspaceAct[] => WORKSPACE_ACTS.filter((act) => !left.includes(act));

function renderPane(): void {
  const category = getCategory('backendRoles');
  if (!category) throw new Error('backendRoles not registered');
  render(
    <EditingScopeWorkspaceProvider workspaceId={SHOWN}>
      <RolesPane category={category} defs={[]} />
    </EditingScopeWorkspaceProvider>,
  );
}

const workspaceTable = (): HTMLElement => screen.getByTestId('roles-summary-workspace');
const cell = (table: HTMLElement, thing: string, column: string): HTMLElement => {
  const found = table.querySelector<HTMLElement>(`[data-thing="${thing}"] [data-column="${column}"]`);
  if (!found) throw new Error(`no cell for ${thing} under ${column}`);
  return found;
};
const marked = (table: HTMLElement): Array<string | null> =>
  [...table.querySelectorAll('[role="columnheader"][data-mine]')].map((head) => head.getAttribute('data-column'));

beforeEach(() => {
  mockHeldActs.mockReset();
  mockHeldServerActs.mockReset();
  mockHeldActs.mockReturnValue(aPersonWhoHolds([...workspaceActsOfRole('editor')]));
  mockHeldServerActs.mockReturnValue(onServer([], SHOWN_ORG));
});

afterEach(cleanup);

describe('the Roles and permissions page, for the workspace the workbench shows', () => {
  it('asks what is held on the shown workspace and names it', () => {
    renderPane();

    expect(mockHeldActs).toHaveBeenCalledWith(SHOWN);
    expect(mockHeldActs).not.toHaveBeenCalledWith(ACTIVE);
    expect(screen.getByTestId('roles-own-role').textContent).toBe('Your role in "Team space":Editor');
  });

  it('says an editor by the acts they hold, and marks the column', () => {
    renderPane();

    const table = workspaceTable();
    expect(marked(table)).toEqual(['editor']);
    expect(within(table).getByRole('columnheader', { name: 'Editor You' })).toBeTruthy();
    expect(within(table).getAllByText('You')).toHaveLength(1);
    expect(cell(table, 'request', 'viewer').textContent).toBe('See');
    expect(cell(table, 'request', 'editor').textContent).toBe('See, create, edit, delete, send');
    expect(cell(table, 'member', 'editor').textContent).toBe('See');
    expect(cell(table, 'member', 'owner').textContent).toBe('See, add, change, remove');
    expect(within(table).getAllByRole('row')).toHaveLength(16);
  });

  it.each([
    ['a viewer', [...workspaceActsOfRole('viewer')], 'Viewer', 'viewer'],
    ['an owner', [...workspaceActsOfRole('owner')], 'Owner', 'owner'],
  ] as const)('says %s the same way', (_who, acts, name, column) => {
    mockHeldActs.mockReturnValue(aPersonWhoHolds(acts));
    renderPane();

    expect(screen.getByTestId('roles-own-role').textContent).toBe(`Your role in "Team space":${name}`);
    expect(marked(workspaceTable())).toEqual([column]);
  });

  it('says no role where the standing is no bundle, and draws the same table', () => {
    mockHeldActs.mockReturnValue(aPersonWhoHolds(allBut(['member:manage', 'workspace:share'])));
    renderPane();

    expect(screen.queryByTestId('roles-own-role')).toBeNull();
    const table = workspaceTable();
    expect(marked(table)).toEqual([]);
    expect(within(table).queryByText('You')).toBeNull();
    expect(cell(table, 'request', 'editor').textContent).toBe('See, create, edit, delete, send');
  });

  it('says no role until the page knows what is held', () => {
    mockHeldActs.mockReturnValue(NOT_KNOWN);
    renderPane();

    expect(screen.queryByTestId('roles-own-role')).toBeNull();
    expect(marked(workspaceTable())).toEqual([]);
  });

  it('gives "Anyone with the link" one line, on the workspace\'s row', () => {
    renderPane();

    const table = workspaceTable();
    expect(within(table).getByRole('columnheader', { name: 'Anyone with the link' })).toBeTruthy();
    expect(cell(table, 'workspace', 'link').textContent).toBe('Reads the published copy');
    expect(cell(table, 'rule', 'link').textContent).toBe('–');
    expect(cell(table, 'git', 'link').textContent).toBe('–');
    expect(cell(table, 'rule', 'link').closest('[data-mine]')).toBeNull();
  });
});

describe('"On this server"', () => {
  const open = (): HTMLElement => {
    fireEvent.click(screen.getByRole('button', { name: /On this server$/ }));
    return screen.getByTestId('roles-summary-server');
  };

  it('is folded at first, under the open workspace section', () => {
    renderPane();

    expect(screen.getByRole('button', { name: /In this workspace$/ }).getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('button', { name: /On this server$/ }).getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByTestId('roles-summary-server')).toBeNull();
  });

  it('says what the two roles of a server do, with no link column', () => {
    renderPane();

    const table = open();
    expect(cell(table, 'workspace', WORKSPACE_CREATE_FUNCTIONAL_ROLE).textContent).toBe('Create');
    expect(cell(table, 'user', WORKSPACE_CREATE_FUNCTIONAL_ROLE).textContent).toBe('–');
    expect(cell(table, 'user', DAEMON_ADMIN_FUNCTIONAL_ROLE).textContent).toBe('See, add, change, deactivate');
    expect(table.querySelector('[data-column="link"]')).toBeNull();
    expect(marked(table)).toEqual([]);
  });

  it("marks the administrator's column for a person who administers the workspace's server", () => {
    mockHeldServerActs.mockReturnValue(onServer(ADMINISTERS, SHOWN_ORG));
    renderPane();

    expect(marked(open())).toEqual([DAEMON_ADMIN_FUNCTIONAL_ROLE]);
  });

  it('marks both columns for a person who holds both roles', () => {
    mockHeldServerActs.mockReturnValue(onServer(SERVER_ACTS, SHOWN_ORG));
    renderPane();

    expect(marked(open())).toEqual([WORKSPACE_CREATE_FUNCTIONAL_ROLE, DAEMON_ADMIN_FUNCTIONAL_ROLE]);
  });

  it('marks none for what is held on another place, or not known yet', () => {
    mockHeldServerActs.mockReturnValue(onServer(SERVER_ACTS, OTHER_ORG));
    renderPane();
    expect(marked(open())).toEqual([]);
    cleanup();

    mockHeldServerActs.mockReturnValue({ key: '', known: false, holds: () => true });
    renderPane();
    expect(marked(open())).toEqual([]);
  });
});
