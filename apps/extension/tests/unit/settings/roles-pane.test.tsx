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
 *   - "Anyone with the link" has one line, on the workspace's row: what a
 *     visitor reads, or that public links are off where the server of the
 *     shown workspace's place said so, in every view;
 *   - "On this server" is folded at first, and marks the columns the
 *     person holds on the server that speaks for the workspace's place;
 *   - the "View" switch stands at the end of the first line with the
 *     three views, with or without a role line; a press shows that view
 *     on both sides, the mark and the link's one line going with it, and
 *     the choice is the person's setting: the page opens on it.
 */

import '@openheaders/ui/workbench/settings/categories';
import '@openheaders/ui/workbench/settings/schema/roles';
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
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  initSettingsStore,
  get as storeGet,
  set as storeSet,
} from '@openheaders/ui/workbench/settings/store';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { aPersonWhoHolds } from '../../helpers/held-acts';

const { mockHeldActs, mockHeldServerActs, mockServesPublicCopies } = vi.hoisted(() => ({
  mockHeldActs: vi.fn(),
  mockHeldServerActs: vi.fn(),
  mockServesPublicCopies: vi.fn(),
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

vi.mock('@openheaders/ui/shared/workspace-org/use-org-public-copies', () => ({
  useOrgServesPublicCopies: (orgId: string | null) => mockServesPublicCopies(orgId),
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

class MemoryDictStorage implements DictStorage {
  state = new Map<SettingScope, Record<string, unknown>>();

  async load(scope: SettingScope): Promise<Record<string, unknown>> {
    return { ...(this.state.get(scope) ?? {}) };
  }

  async save(scope: SettingScope, values: Record<string, unknown>): Promise<void> {
    this.state.set(scope, { ...values });
  }

  subscribe(): () => void {
    return () => {};
  }
}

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

beforeEach(async () => {
  __resetStoreForTests();
  configureSettingsStorage(new MemoryDictStorage());
  await initSettingsStore();
  mockHeldActs.mockReset();
  mockHeldServerActs.mockReset();
  mockHeldActs.mockReturnValue(aPersonWhoHolds([...workspaceActsOfRole('editor')]));
  mockHeldServerActs.mockReturnValue(onServer([], SHOWN_ORG));
  mockServesPublicCopies.mockReset();
  mockServesPublicCopies.mockReturnValue(null);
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

  it("asks the server of the shown workspace's place whether it serves a published copy", () => {
    renderPane();

    expect(mockServesPublicCopies).toHaveBeenCalledWith(SHOWN_ORG);
    expect(mockServesPublicCopies).not.toHaveBeenCalledWith(OTHER_ORG);
  });

  it.each([
    ['said its public links are on', true],
    ['said nothing of them', null],
  ] as const)('reads what a visitor reads where the server %s', (_said, serves) => {
    mockServesPublicCopies.mockReturnValue(serves);
    renderPane();

    expect(cell(workspaceTable(), 'workspace', 'link').textContent).toBe('Reads the published copy');
  });

  it('says public links are off where the server said so, on the same one line', () => {
    mockServesPublicCopies.mockReturnValue(false);
    renderPane();

    const table = workspaceTable();
    expect(within(table).getByRole('columnheader', { name: 'Anyone with the link' })).toBeTruthy();
    expect(cell(table, 'workspace', 'link').textContent).toBe('Public links are off on this server');
    expect(cell(table, 'rule', 'link').textContent).toBe('–');
    expect(table.textContent).not.toContain('Reads the published copy');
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

describe('the "View" switch', () => {
  const viewSwitch = (): HTMLElement => screen.getByTestId('roles-view');
  const radios = (): HTMLInputElement[] => within(viewSwitch()).getAllByRole('radio') as HTMLInputElement[];
  const members = (): Array<string | null> =>
    [...viewSwitch().querySelectorAll('[data-view-option]')].map((option) => option.textContent);
  const press = (view: string): void => {
    fireEvent.click(radios()[members().indexOf(view)]);
  };
  const rolesOf = (among: HTMLElement, selector: string): Array<string | null> =>
    [...among.querySelectorAll(selector)].map((found) => found.getAttribute('data-role'));

  it('stands on the first line after the role, the three views whole and the summary marked', () => {
    renderPane();

    expect(viewSwitch().textContent).toBe('ViewSummaryEvery permissionBy role');
    expect(members()).toEqual(['Summary', 'Every permission', 'By role']);
    expect(radios().map((radio) => radio.checked)).toEqual([true, false, false]);
    expect(viewSwitch().getAttribute('data-setting-key')).toBe('roles.view');
    const ownRole = screen.getByTestId('roles-own-role');
    expect(ownRole.parentElement).toBe(viewSwitch().parentElement);
    expect(ownRole.compareDocumentPosition(viewSwitch())).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('stands the same where the standing is no role, with no role line before it', () => {
    mockHeldActs.mockReturnValue(aPersonWhoHolds(allBut(['member:manage', 'workspace:share'])));
    renderPane();

    expect(screen.queryByTestId('roles-own-role')).toBeNull();
    expect(members()).toEqual(['Summary', 'Every permission', 'By role']);
  });

  it('shows every permission as a row at a press, a tick where a role holds it', () => {
    renderPane();
    press('Every permission');

    expect(screen.queryByTestId('roles-summary-workspace')).toBeNull();
    const table = screen.getByTestId('roles-permissions-workspace');
    expect(table.querySelectorAll('[role="row"][data-act]')).toHaveLength(WORKSPACE_ACTS.length);
    const row = (name: string): HTMLElement => {
      const found = table.querySelector<HTMLElement>(`[role="row"][data-act="${name}"]`);
      if (!found) throw new Error(`no row for ${name}`);
      return found;
    };
    const mark = (name: string, column: string): HTMLElement => {
      const found = row(name).querySelector<HTMLElement>(`[data-column="${column}"]`);
      if (!found) throw new Error(`no mark for ${name} under ${column}`);
      return found;
    };
    const ticked = (name: string): boolean[] =>
      ['viewer', 'editor', 'owner'].map((column) => within(mark(name, column)).queryByLabelText('Yes') !== null);

    expect(within(row('request:run')).getByRole('rowheader').textContent).toBe('Send');
    expect(ticked('request:run')).toEqual([false, true, true]);
    expect(mark('request:run', 'viewer').textContent).toBe('–');
    expect(within(row('workspace:read')).getByRole('rowheader').textContent).toBe(
      'See the workspace and everything in it',
    );
    expect(ticked('workspace:read')).toEqual([true, true, true]);
    expect(ticked('member:manage')).toEqual([false, false, true]);
    expect(marked(table)).toEqual(['editor']);
    expect(within(table).getAllByText('You')).toHaveLength(1);
    expect(mark('workspace:read', 'link').textContent).toBe('Reads the published copy');
    expect(mark('workspace:update', 'link').textContent).toBe('–');
    expect(table.textContent).not.toContain(':');
  });

  it("shows a card a role at a press, each saying what it adds, the reader's own marked", () => {
    renderPane();
    press('By role');

    expect(screen.queryByTestId('roles-summary-workspace')).toBeNull();
    const cards = screen.getByTestId('roles-by-role-workspace');
    const card = (role: string): HTMLElement => {
      const found = cards.querySelector<HTMLElement>(`[data-role="${role}"]`);
      if (!found) throw new Error(`no card for ${role}`);
      return found;
    };
    expect(rolesOf(cards, '[data-role]')).toEqual(['viewer', 'editor', 'owner', 'link']);
    expect(within(card('viewer')).getByRole('heading').textContent).toBe('Viewer');
    expect(card('viewer').querySelector('[data-builds-on]')).toBeNull();
    expect(card('viewer').querySelector('[data-thing="member"]')?.textContent).toBe('MembersSee');
    expect(within(card('editor')).getByRole('heading').textContent).toBe('EditorYour role');
    expect(card('editor').querySelector('[data-builds-on]')?.textContent).toBe('Everything a Viewer may, and:');
    expect(card('editor').querySelector('[data-thing="request"]')?.textContent).toBe(
      'RequestsCreate, edit, delete, send',
    );
    expect(card('editor').querySelector('[data-thing="member"]')).toBeNull();
    expect(card('owner').querySelector('[data-builds-on]')?.textContent).toBe('Everything an Editor may, and:');
    expect(card('owner').querySelector('[data-thing="member"]')?.textContent).toBe('MembersAdd, change, remove');
    expect(rolesOf(cards, '[data-mine]')).toEqual(['editor']);
    expect(card('link').textContent).toBe('Anyone with the linkReads the published copy');
  });

  it('says public links are off in the other two views too, where the server said so', () => {
    mockServesPublicCopies.mockReturnValue(false);
    renderPane();

    press('Every permission');
    const table = screen.getByTestId('roles-permissions-workspace');
    const first = table.querySelector<HTMLElement>('[role="row"][data-act="workspace:read"] [data-column="link"]');
    expect(first?.textContent).toBe('Public links are off on this server');
    expect(table.textContent).not.toContain('Reads the published copy');

    press('By role');
    const link = screen.getByTestId('roles-by-role-workspace').querySelector<HTMLElement>('[data-role="link"]');
    expect(link?.textContent).toBe('Anyone with the linkPublic links are off on this server');
  });

  it("shows the server's side in the same view", () => {
    mockHeldServerActs.mockReturnValue(onServer(ADMINISTERS, SHOWN_ORG));
    renderPane();
    fireEvent.click(screen.getByRole('button', { name: /On this server$/ }));
    expect(screen.getByTestId('roles-summary-server')).toBeTruthy();

    press('Every permission');
    const table = screen.getByTestId('roles-permissions-server');
    expect(screen.queryByTestId('roles-summary-server')).toBeNull();
    expect(table.querySelectorAll('[role="row"][data-act]')).toHaveLength(SERVER_ACTS.length);
    expect(marked(table)).toEqual([DAEMON_ADMIN_FUNCTIONAL_ROLE]);
    expect(table.querySelector('[data-column="link"]')).toBeNull();

    press('By role');
    const cards = screen.getByTestId('roles-by-role-server');
    expect(rolesOf(cards, '[data-role]')).toEqual([WORKSPACE_CREATE_FUNCTIONAL_ROLE, DAEMON_ADMIN_FUNCTIONAL_ROLE]);
    expect(cards.querySelector('[data-builds-on]')).toBeNull();
    expect(rolesOf(cards, '[data-mine]')).toEqual([DAEMON_ADMIN_FUNCTIONAL_ROLE]);
  });

  it("keeps the choice as the person's setting, and opens on it", () => {
    renderPane();
    expect(storeGet('roles.view')).toBe('summary');
    press('By role');
    expect(storeGet('roles.view')).toBe('byRole');
    expect(viewSwitch().getAttribute('data-view')).toBe('byRole');
    cleanup();

    renderPane();
    expect(radios().map((radio) => radio.checked)).toEqual([false, false, true]);
    expect(screen.getByTestId('roles-by-role-workspace')).toBeTruthy();
    expect(screen.queryByTestId('roles-summary-workspace')).toBeNull();
  });

  it('follows the setting changed from elsewhere while the page stands open', () => {
    renderPane();
    act(() => storeSet('roles.view', 'permissions'));

    expect(screen.getByTestId('roles-permissions-workspace')).toBeTruthy();
    expect(radios().map((radio) => radio.checked)).toEqual([false, true, false]);
  });
});
