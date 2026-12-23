/**
 * The Users page as a table whose row opens in place: the head counts
 * the directory, a directory with no user keeps its box and says so
 * inside it, the search and the columns' filters narrow it, a press opens
 * one user at a time, and the open row's cards hold every change. A
 * user's roles wait in the page's draft, marked unsaved, until the
 * Save of the editors' own header row sends them; the tab is told of
 * the draft and handed its save. A seat is taken into the pool at once. A deactivated record changes nothing; a service account
 * keeps its grants and its commit email alone; the reader's own row says
 * so. The admission dialog refuses an admission that names no workspace,
 * and shapes itself on the kind admitted.
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { personFill } from '@openheaders/ui/workbench/components/server-admin/person-colour';
import ServerAdminTab from '@openheaders/ui/workbench/components/server-admin/ServerAdminTab';
import { formatDay } from '@openheaders/ui/workbench/components/server-admin/section-chrome';
import type { TabSaveGate } from '@openheaders/ui/workbench/components/server-admin/tab-save/held-draft';
import { __resetServerAdminStatusForTests } from '@openheaders/ui/workbench/components/server-admin/use-server-admin-status';
import type { DirectoryUser } from '@openheaders/ui/workbench/components/server-admin/use-server-directory';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App as AntApp } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { funnel, pickValues, valuesOffered } from '../helpers/column-filter';
import { makeDirectoryUser } from '../helpers/directory-user';
import '../helpers/resize-observer';
// The page's Save names the save shortcut, read from the settings registry: the schema is imported for its effect.
import '@openheaders/ui/workbench/settings/schema';

// Ant's responsive observer probes matchMedia, which jsdom lacks; its Table measures itself by the helper above.
window.matchMedia = ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => undefined,
  removeListener: () => undefined,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  dispatchEvent: () => false,
})) as typeof window.matchMedia;

const SELF_EMAIL = 'john.doe@openheaders.io';

const { mockCall, mockSubscribe } = vi.hoisted(() => ({
  mockCall: vi.fn(),
  mockSubscribe: vi.fn(),
}));

vi.mock('@openheaders/core/bridge', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@openheaders/core/bridge')>();
  return {
    ...actual,
    hostBridge: { call: mockCall, subscribe: mockSubscribe, broadcast: vi.fn(), presence: vi.fn() },
  };
});

vi.mock('@openheaders/ui/workbench/components/server-admin/ServerAdminDevicesSection', () => ({
  default: () => null,
}));
vi.mock('@openheaders/ui/workbench/components/server-admin/ServerAdminGitSection', () => ({ default: () => null }));
vi.mock('@openheaders/ui/workbench/components/server-admin/ServerAdminAuditSection', () => ({ default: () => null }));
vi.mock('@openheaders/ui/workbench/components/server-admin/ServerAdminServerSection', () => ({
  default: () => null,
}));

const WORKSPACES = [
  { id: 'w-alpha', name: 'Alpha', color: 'blue', icon: 'RocketTwoTone' },
  { id: 'w-beta', name: 'Beta', color: 'green' },
  { id: 'w-gamma', name: 'Gamma' },
];

/** The channels that write a user's roles: none is called before Save. */
const WRITES = [
  'oh.daemon.users.grant',
  'oh.daemon.users.revokeGrant',
  'oh.daemon.users.setDaemonAdmin',
  'oh.daemon.users.setCreateWorkspaces',
];

let directory: DirectoryUser[];
/** Channels the stand-in server refuses, for a case that needs one. */
let refusals: Set<string>;

function standingDirectory(): DirectoryUser[] {
  return [
    makeDirectoryUser({
      userId: 'u-jane',
      displayName: 'Jane Doe',
      email: 'jane.doe@openheaders.io',
      createdAt: 400,
      hasPassword: true,
      grants: [
        { workspaceId: 'w-alpha', role: 'editor' },
        { workspaceId: 'w-beta', role: 'viewer', origin: 'idp' },
        { workspaceId: 'w-gamma', role: 'viewer' },
      ],
    }),
    makeDirectoryUser({
      userId: 'u-seat',
      displayName: 'Mary Major',
      email: 'mary.major@openheaders.io',
      createdAt: 300,
      admission: { licenseId: 'lic-7', status: 'licensed' },
      grants: [{ workspaceId: 'w-alpha', role: 'viewer' }],
    }),
    makeDirectoryUser({
      userId: 'svc-deploy',
      displayName: 'CI deploy',
      email: null,
      kind: 'service',
      createdAt: 200,
      grants: [{ workspaceId: 'w-beta', role: 'viewer' }],
    }),
    makeDirectoryUser({
      userId: 'u-gone',
      displayName: 'Richard Roe',
      email: 'richard.roe@openheaders.io',
      createdAt: 100,
      deactivatedAt: 150,
      grants: [{ workspaceId: 'w-alpha', role: 'viewer' }],
    }),
  ];
}

function calls(channel: string): unknown[] {
  return mockCall.mock.calls.filter(([called]) => called === channel).map(([, message]) => message);
}

function rowIds(): Array<string | null> {
  return screen.queryAllByTestId(/^server-admin-user-(?!open-)/).map((row) => row.getAttribute('data-testid'));
}

function renderPage(gate: TabSaveGate = {}): void {
  // A change's toast rides antd's App context, which the tab expects its shell to provide.
  render(
    <AntApp>
      <ServerAdminTab section="users" {...gate} />
    </AntApp>,
  );
}

/** The editors' own Save, in the page's header row: it reads Saved at rest and Save with work pending. */
function saveButton(): HTMLButtonElement {
  const buttons = screen.getByTestId('server-admin-users').querySelectorAll('.rules-editor-header-actions button');
  const save = [...buttons].find((button) => /^Saved?$/.test(button.textContent ?? ''));
  if (!(save instanceof HTMLButtonElement)) throw new Error('the header row has no Save');
  return save;
}

/** The stand-in server takes a change as the real one does: the directory read after it has it. */
function land(channel: string, message: { userId: string; workspaceId?: string; allowed?: boolean }): void {
  directory = directory.map((user) => {
    if (user.userId !== message.userId) return user;
    if (channel === 'oh.daemon.users.revokeGrant') {
      return { ...user, grants: user.grants.filter((grant) => grant.workspaceId !== message.workspaceId) };
    }
    if (channel === 'oh.daemon.users.setCreateWorkspaces')
      return { ...user, mayCreateWorkspaces: message.allowed === true };
    if (channel === 'oh.daemon.users.setDaemonAdmin') return { ...user, isDaemonAdmin: message.allowed === true };
    return user;
  });
}

/** Whether a user's open part shows: the table keeps a closed one mounted, and hides its line. */
/** Whether a user's open part shows: the table draws the open one alone. */
function isOpen(userId: string): boolean {
  return screen.queryByTestId(`server-admin-user-open-${userId}`) !== null;
}

/** A row's cells, in the table's column order. */
function cells(userId: string): HTMLElement[] {
  return [...screen.getByTestId(`server-admin-user-${userId}`).querySelectorAll<HTMLElement>(':scope > [role="cell"]')];
}

/** A hex colour as the page's style reads it back. */
function rgbOf(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
  return `rgb(${r},${g},${b})`;
}

async function openRow(userId: string): Promise<HTMLElement> {
  fireEvent.click(await screen.findByTestId(`server-admin-user-${userId}`));
  return screen.findByTestId(`server-admin-user-open-${userId}`);
}

beforeEach(() => {
  __resetServerAdminStatusForTests();
  registerCapability('serverAdmin', () => true);
  directory = standingDirectory();
  refusals = new Set();
  mockSubscribe.mockReset();
  mockSubscribe.mockReturnValue(() => {});
  mockCall.mockReset();
  mockCall.mockImplementation((channel: string, message: { userId: string }) => {
    if (refusals.has(channel)) return Promise.resolve({ ok: false, error: 'refused by the server' });
    if (WRITES.includes(channel)) land(channel, message);
    switch (channel) {
      case 'oh.daemon.admin.status':
        // The server says who the reader is by the email they signed in with, in its own case.
        return Promise.resolve({ admin: true, user: { displayName: 'John Doe', email: 'John.Doe@openheaders.io' } });
      case 'oh.daemon.users.list':
        return Promise.resolve({ users: directory });
      case 'oh.daemon.workspaces.list':
        return Promise.resolve({ workspaces: WORKSPACES });
      case 'oh.daemon.auth.meta':
        return Promise.resolve({ passwordLogin: true, ssoProvider: null });
      default:
        return Promise.resolve({ ok: true });
    }
  });
});

afterEach(() => {
  unregisterCapability('serverAdmin');
  cleanup();
  vi.restoreAllMocks();
});

describe('the Users page — the table', () => {
  it('counts the directory in its head and lists the newest admission first, with access at a glance', async () => {
    renderPage();
    expect((await screen.findByTestId('administration-page-count')).textContent).toBe('4');
    expect(rowIds()).toEqual([
      'server-admin-user-u-jane',
      'server-admin-user-u-seat',
      'server-admin-user-svc-deploy',
      'server-admin-user-u-gone',
    ]);
    const jane = within(screen.getByTestId('server-admin-user-u-jane'));
    expect(jane.getByText('Alpha · Editor')).toBeTruthy();
    expect(jane.getByText('Beta · Viewer')).toBeTruthy();
    expect(jane.getByText('+1')).toBeTruthy();
    expect(jane.getByText('Never signed in')).toBeTruthy();
    expect(within(screen.getByTestId('server-admin-user-u-gone')).getByText('Deactivated')).toBeTruthy();
    expect(within(screen.getByTestId('server-admin-user-u-seat')).getByText('Individual seat')).toBeTruthy();
  });

  it('sits in a box the page’s head names, its rows hovered as the Paired devices rows are', async () => {
    renderPage();
    const box = within(await screen.findByTestId('server-admin-users-list'));
    expect(box.queryByRole('heading')).toBeNull();
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Users');
    expect(box.getByTestId('server-admin-user-u-jane').className).toContain('oh-admin-row');
  });

  it('keeps the box of a directory with no user and says so inside it, under heads that are their names alone', async () => {
    directory = [];
    renderPage();
    const box = within(await screen.findByTestId('server-admin-users-list'));
    expect(box.getByTestId('server-admin-empty-list').textContent).toBe(
      'No directory users yetThe server runs in its solo tier. Add a user to open the team tier.',
    );
    expect(box.getAllByRole('columnheader').map((head) => head.textContent)).toEqual([
      'User',
      'Workspace access',
      'Last seen',
    ]);
    expect(screen.queryAllByTestId(/^server-admin-filter-/)).toEqual([]);
    expect(screen.getByTestId('administration-page-count').textContent).toBe('0');
    expect(screen.getByTestId('server-admin-add-open')).toBeTruthy();
  });

  it('says what stands out about a record on the name line, after the name, in no column of its own', async () => {
    renderPage();
    await screen.findByTestId('server-admin-user-u-jane');
    expect(screen.getAllByRole('columnheader').map((head) => head.textContent)).toEqual([
      'User',
      'Workspace access',
      'Last seen',
    ]);
    const nameLine = (userId: string): string =>
      within(cells(userId)[0]).getByText(directory.find((user) => user.userId === userId)?.displayName ?? '')
        .parentElement?.textContent ?? '';
    expect(nameLine('u-seat')).toBe('Mary MajorIndividual seat');
    expect(nameLine('svc-deploy')).toBe('CI deployService account');
    expect(nameLine('u-gone')).toBe('Richard RoeDeactivated');
    expect(nameLine('u-jane')).toBe('Jane Doe');
  });

  it('says when a person was last seen as how long ago over the day', async () => {
    const seenAt = Date.now() - 2 * 60 * 60 * 1000;
    directory = [
      ...directory,
      makeDirectoryUser({ userId: 'u-seen', displayName: 'Sam Seen', createdAt: 500, lastSeenAt: seenAt }),
    ];
    renderPage();
    await screen.findByTestId('server-admin-user-u-seen');
    const lastSeen = within(cells('u-seen')[2]);
    expect(lastSeen.getByText('2h ago')).toBeTruthy();
    expect(lastSeen.getByText(formatDay('en', seenAt))).toBeTruthy();
  });

  it('draws a person in their own colour, and a service account or a deactivated record in grey', async () => {
    renderPage();
    await screen.findByTestId('server-admin-user-u-jane');
    const fill = (userId: string): string =>
      (cells(userId)[0].querySelector<HTMLElement>('.ant-avatar')?.style.background ?? '').replace(/\s/g, '');
    expect(fill('u-jane')).toBe(rgbOf(personFill('u-jane')));
    expect(fill('u-seat')).toBe(rgbOf(personFill('u-seat')));
    expect(cells('svc-deploy')[0].querySelector('.ant-avatar-square .anticon-api')).not.toBeNull();
    expect(fill('svc-deploy')).not.toBe(rgbOf(personFill('svc-deploy')));
    expect(fill('u-gone')).not.toBe(rgbOf(personFill('u-gone')));
  });

  it('leads each workspace in the access column with its prefix: its icon, or its colour where it set none', async () => {
    renderPage();
    const jane = within(await screen.findByTestId('server-admin-user-u-jane'));
    const alpha = jane.getByText('Alpha · Editor').closest('.ant-tag');
    expect(alpha?.querySelector('.anticon-rocket')).not.toBeNull();
    const beta = jane.getByText('Beta · Viewer').closest('.ant-tag');
    expect(beta?.querySelector('.anticon')).toBeNull();
    expect(beta?.querySelector('span[aria-hidden="true"] > span')).not.toBeNull();
  });

  it('narrows by the search, and says so when no one is left', async () => {
    renderPage();
    const search = await screen.findByTestId('server-admin-users-search');
    fireEvent.change(search, { target: { value: 'major' } });
    expect(rowIds()).toEqual(['server-admin-user-u-seat']);
    expect(screen.getByTestId('administration-page-count').textContent).toBe('1 of 4');
    fireEvent.change(search, { target: { value: 'nobody' } });
    expect(screen.queryAllByTestId(/^server-admin-user-/)).toEqual([]);
    expect(screen.getByText('No user matches.')).toBeTruthy();
  });

  it('filters by the kind of record and by the role, and lets both go at once where no one is left', async () => {
    renderPage();
    await screen.findByTestId('server-admin-user-u-jane');
    fireEvent.click(funnel('user'));
    expect(valuesOffered('user')).toEqual(['People 2', 'Service accounts 1', 'Deactivated 1']);
    fireEvent.click(screen.getByTestId('server-admin-filter-user-value-services'));
    expect(rowIds()).toEqual(['server-admin-user-svc-deploy']);
    fireEvent.click(funnel('user'));
    pickValues('access', 'editor');
    expect(rowIds()).toEqual([]);
    fireEvent.click(screen.getByTestId('server-admin-clear-filters'));
    expect(rowIds()).toHaveLength(4);
    expect(screen.getByTestId('administration-page-count').textContent).toBe('4');
  });

  it('orders by the name, and by the highest role a user has', async () => {
    renderPage();
    await screen.findByTestId('server-admin-user-u-jane');
    const heads = screen.getAllByRole('columnheader');
    fireEvent.click(heads[0]);
    expect(rowIds()).toEqual([
      'server-admin-user-svc-deploy',
      'server-admin-user-u-jane',
      'server-admin-user-u-seat',
      'server-admin-user-u-gone',
    ]);
    fireEvent.click(heads[1]);
    expect(rowIds()[0]).toBe('server-admin-user-u-jane');
    expect(heads[1].getAttribute('aria-sort')).toBe('ascending');
    expect(heads[0].getAttribute('aria-sort')).toBeNull();
  });

  it("marks the reader's own row, and no other — not a deactivated record that once held their email", async () => {
    directory = [
      ...directory,
      makeDirectoryUser({ userId: 'u-self', email: SELF_EMAIL, createdAt: 50 }),
      makeDirectoryUser({ userId: 'u-self-before', email: SELF_EMAIL, createdAt: 40, deactivatedAt: 45 }),
    ];
    renderPage();
    const own = await screen.findByTestId('server-admin-user-u-self');
    // After the name, a pill whose border is dashed: it reads apart from a fact about the record.
    expect(within(own).getByText('You').style.borderStyle).toBe('dashed');
    expect(screen.getAllByText('You')).toHaveLength(1);
  });

  it('opens one user at a time under their row, by a press or by the keyboard, and closes on a second', async () => {
    renderPage();
    const jane = await screen.findByTestId('server-admin-user-u-jane');
    expect(jane.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(jane);
    expect(await screen.findByTestId('server-admin-user-open-u-jane')).toBeTruthy();
    expect(jane.getAttribute('aria-expanded')).toBe('true');

    fireEvent.keyDown(screen.getByTestId('server-admin-user-u-seat'), { key: 'Enter' });
    expect(await screen.findByTestId('server-admin-user-open-u-seat')).toBeTruthy();
    expect(isOpen('u-seat')).toBe(true);
    expect(isOpen('u-jane')).toBe(false);
    expect(jane.getAttribute('aria-expanded')).toBe('false');

    fireEvent.keyDown(screen.getByTestId('server-admin-user-u-seat'), { key: ' ' });
    expect(isOpen('u-seat')).toBe(false);
  });
});

describe('the Users page — an open row', () => {
  it('lists every workspace with where it came from; a removed one waits, struck through, and can be taken back', async () => {
    renderPage();
    const open = within(await openRow('u-jane'));
    expect(open.getByTestId('server-admin-grant-u-jane-w-gamma').getAttribute('data-draft')).toBe('kept');
    expect(within(open.getByTestId('server-admin-grant-u-jane-w-beta')).getByText('IdP')).toBeTruthy();
    expect(within(open.getByTestId('server-admin-grant-u-jane-w-alpha')).queryByText('IdP')).toBeNull();
    expect(saveButton().textContent).toBe('Saved');
    expect(saveButton().disabled).toBe(true);

    fireEvent.click(open.getByTestId('server-admin-grant-remove-u-jane-w-gamma'));
    expect(open.getByTestId('server-admin-grant-u-jane-w-gamma').getAttribute('data-draft')).toBe('removed');
    expect(calls('oh.daemon.users.revokeGrant')).toEqual([]);
    // The row says it holds unsaved work, and its glance is what a Save would make true.
    const jane = within(screen.getByTestId('server-admin-user-u-jane'));
    expect(jane.getByTestId('oh-setting-unsaved-dot')).toBeTruthy();
    expect(jane.queryByText('+1')).toBeNull();
    expect(saveButton().textContent).toBe('Save');
    expect(saveButton().disabled).toBe(false);

    fireEvent.click(open.getByTestId('server-admin-grant-undo-u-jane-w-gamma'));
    expect(open.getByTestId('server-admin-grant-u-jane-w-gamma').getAttribute('data-draft')).toBe('kept');
    expect(jane.queryByTestId('oh-setting-unsaved-dot')).toBeNull();
    expect(saveButton().textContent).toBe('Saved');
    expect(mockCall.mock.calls.every(([channel]) => !WRITES.includes(channel))).toBe(true);
  });

  it('leads each workspace with its prefix, in its line and in the picker that adds one, struck through when removed', async () => {
    renderPage();
    const open = within(await openRow('u-seat'));
    const alpha = open.getByTestId('server-admin-grant-u-seat-w-alpha');
    expect(alpha.querySelector('.anticon-rocket')).not.toBeNull();
    fireEvent.click(open.getByTestId('server-admin-grant-remove-u-seat-w-alpha'));
    expect(within(alpha).getByText('Alpha').style.textDecoration).toBe('line-through');

    const picker = open.getByTestId('server-admin-grant-add-workspace-u-seat');
    const combobox = picker.matches('[role="combobox"]') ? picker : picker.querySelector('[role="combobox"]');
    if (combobox === null) throw new Error('the picker holds no combobox');
    fireEvent.mouseDown(combobox);
    fireEvent.click(combobox);
    const beta = await waitFor(() => {
      const found = document.querySelector<HTMLElement>('.ant-select-item-option[title="Beta"]');
      if (found === null) throw new Error('the picker offers no Beta');
      return found;
    });
    expect(beta.querySelector('span[aria-hidden="true"] > span')).not.toBeNull();
  });

  it('a switch moved waits too, under its own unsaved dot, with each role said beside its switch', async () => {
    renderPage();
    const open = within(await openRow('u-jane'));
    expect(open.getByText('Manages users, devices and reports. It opens no workspace on its own.')).toBeTruthy();
    expect(open.getByText('May create new workspaces in this organization.')).toBeTruthy();
    expect(open.queryByTestId('oh-setting-unsaved-dot')).toBeNull();
    fireEvent.click(open.getByTestId('server-admin-role-create-u-jane'));
    expect(open.getByTestId('server-admin-role-create-u-jane').getAttribute('aria-checked')).toBe('true');
    expect(open.getAllByTestId('oh-setting-unsaved-dot')).toHaveLength(1);
    expect(calls('oh.daemon.users.setCreateWorkspaces')).toEqual([]);
    // Moved back by hand, nothing is unsaved.
    fireEvent.click(open.getByTestId('server-admin-role-create-u-jane'));
    expect(saveButton().textContent).toBe('Saved');
  });

  it('Save sends the draft, a call a change, reads the directory again, and what landed is no longer unsaved', async () => {
    const onDirtyChange = vi.fn();
    renderPage({ onDirtyChange });
    const open = within(await openRow('u-jane'));
    fireEvent.click(open.getByTestId('server-admin-grant-remove-u-jane-w-gamma'));
    fireEvent.click(open.getByTestId('server-admin-role-create-u-jane'));
    await waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(true));

    fireEvent.click(saveButton());
    await waitFor(() =>
      expect(calls('oh.daemon.users.revokeGrant')).toEqual([{ userId: 'u-jane', workspaceId: 'w-gamma' }]),
    );
    await waitFor(() => expect(saveButton().textContent).toBe('Saved'));
    expect(calls('oh.daemon.users.setCreateWorkspaces')).toEqual([{ userId: 'u-jane', allowed: true }]);
    expect(await screen.findByText('Changes saved.')).toBeTruthy();
    expect(screen.queryByTestId('server-admin-grant-u-jane-w-gamma')).toBeNull();
    expect(screen.queryByTestId('oh-setting-unsaved-dot')).toBeNull();
    expect(onDirtyChange).toHaveBeenLastCalledWith(false);
  });

  it('a change the server refuses stays unsaved, and what it said is told', async () => {
    refusals.add('oh.daemon.users.setDaemonAdmin');
    renderPage();
    const open = within(await openRow('u-jane'));
    fireEvent.click(open.getByTestId('server-admin-role-admin-u-jane'));
    fireEvent.click(open.getByTestId('server-admin-grant-remove-u-jane-w-gamma'));
    fireEvent.click(saveButton());
    expect(await screen.findByText('Some changes were not saved: refused by the server')).toBeTruthy();
    // The removal landed; the refused switch is still wanted.
    await waitFor(() => expect(screen.queryByTestId('server-admin-grant-u-jane-w-gamma')).toBeNull());
    expect(saveButton().textContent).toBe('Save');
    expect(open.getAllByTestId('oh-setting-unsaved-dot')).toHaveLength(1);
  });

  it('hands the tab its save, as an editor does: the save shortcut and the close prompt run the page’s', async () => {
    const registerSaveRef = vi.fn<(save: () => void) => () => void>(() => () => {});
    renderPage({ registerSaveRef });
    const open = within(await openRow('u-jane'));
    fireEvent.click(open.getByTestId('server-admin-role-create-u-jane'));
    await waitFor(() => expect(registerSaveRef).toHaveBeenCalled());
    registerSaveRef.mock.calls.at(-1)?.[0]();
    await waitFor(() =>
      expect(calls('oh.daemon.users.setCreateWorkspaces')).toEqual([{ userId: 'u-jane', allowed: true }]),
    );
  });

  it('says how a person signs in, a fact a line with its action', async () => {
    renderPage();
    const open = within(await openRow('u-jane'));
    expect(open.getByTestId('server-admin-password-u-jane').textContent).toBe('Reset password');
    expect(open.getByTestId('server-admin-git-email-u-jane').textContent).toBe('Set Git email');
    expect(open.getByText('Same as email')).toBeTruthy();
    expect(open.queryByTestId('server-admin-email-u-jane')).toBeNull();
    expect(open.queryByTestId('server-admin-seat-absorb-u-jane')).toBeNull();
  });

  it('shows a seat of their own on the organization card, with the way into the pool', async () => {
    renderPage();
    const open = within(await openRow('u-seat'));
    expect(open.getByText(/Admitted by their own individual seat \(lic-7\)/)).toBeTruthy();
    expect(open.getByTestId('server-admin-seat-absorb-u-seat').textContent).toBe('Absorb into pool');
  });

  it("keeps a service account's grants and commit email, and nothing a person alone has", async () => {
    renderPage();
    const open = within(await openRow('svc-deploy'));
    expect(open.getByTestId('server-admin-grant-svc-deploy-w-beta')).toBeTruthy();
    expect(open.getByText('Signs in with a token')).toBeTruthy();
    expect(open.getByTestId('server-admin-git-email-svc-deploy')).toBeTruthy();
    // No directory email stands behind a service account's commits.
    expect(open.getByText('None')).toBeTruthy();
    expect(open.queryByTestId('server-admin-password-svc-deploy')).toBeNull();
    expect(open.queryByTestId('server-admin-role-admin-svc-deploy')).toBeNull();
    expect(open.getByTestId('server-admin-deactivate-svc-deploy')).toBeTruthy();
  });

  it('shows what a deactivated record held and changes nothing on it', async () => {
    renderPage();
    const open = within(await openRow('u-gone'));
    for (const id of [
      'server-admin-grant-remove-u-gone-w-alpha',
      'server-admin-grant-add-u-gone',
      'server-admin-role-admin-u-gone',
      'server-admin-role-create-u-gone',
      'server-admin-password-u-gone',
      'server-admin-git-email-u-gone',
    ]) {
      expect((open.getByTestId(id) as HTMLButtonElement).disabled, id).toBe(true);
    }
    expect(open.queryByTestId('server-admin-deactivate-u-gone')).toBeNull();
    expect(open.getByText(/^Deactivated .+ · added /)).toBeTruthy();
  });
});

describe('the Users page — the admission dialog', () => {
  async function admit(name: string, email: string): Promise<void> {
    fireEvent.click(await screen.findByTestId('server-admin-add-open'));
    fireEvent.change(await screen.findByTestId('server-admin-add-name'), { target: { value: name } });
    fireEvent.change(screen.getByTestId('server-admin-add-email'), { target: { value: email } });
  }

  it('offers each workspace with its prefix, and shows the one picked with it', async () => {
    renderPage();
    await admit('Joe Bloggs', 'joe.bloggs@openheaders.io');
    const picker = screen.getByTestId('server-admin-add-workspace');
    const combobox = picker.matches('[role="combobox"]') ? picker : picker.querySelector('[role="combobox"]');
    if (combobox === null) throw new Error('the picker holds no combobox');
    fireEvent.mouseDown(combobox);
    fireEvent.click(combobox);
    const option = await waitFor(() => {
      const found = document.querySelector<HTMLElement>('.ant-select-item-option[title="Alpha"]');
      if (found === null) throw new Error('the picker offers no Alpha');
      return found;
    });
    expect(option.querySelector('.anticon-rocket')).not.toBeNull();
    fireEvent.click(option);
    await waitFor(() => expect(picker.closest('.ant-select')?.querySelector('.anticon-rocket')).not.toBeNull());
  });

  it('refuses an admission that names no workspace, and calls nothing', async () => {
    renderPage();
    await admit('Joe Bloggs', 'joe.bloggs@openheaders.io');
    fireEvent.click(screen.getByTestId('server-admin-add-user'));
    expect(await screen.findByText('Grant at least one workspace')).toBeTruthy();
    expect(calls('oh.daemon.users.create')).toEqual([]);
  });

  it('offers no seat-key field until an admission meets the seat wall', async () => {
    renderPage();
    await admit('Joe Bloggs', 'joe.bloggs@openheaders.io');
    expect(screen.queryByTestId('server-admin-personal-license')).toBeNull();
    expect(screen.getByText('More workspaces can be added after.')).toBeTruthy();
  });

  it('admits a service account with no email and no password field', async () => {
    renderPage();
    fireEvent.click(await screen.findByTestId('server-admin-add-open'));
    await screen.findByTestId('server-admin-add-name');
    expect(screen.getByTestId('server-admin-add-password')).toBeTruthy();
    fireEvent.click(within(screen.getByTestId('server-admin-add-kind')).getByText('Service account'));
    expect(screen.queryByTestId('server-admin-add-email')).toBeNull();
    expect(screen.queryByTestId('server-admin-add-password')).toBeNull();
    expect(screen.getByTestId('server-admin-add-user').textContent).toBe('Add service account');
  });
});
