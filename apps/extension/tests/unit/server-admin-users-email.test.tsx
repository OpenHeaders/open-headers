/**
 * The server-admin Users tab's invite identity and credential (the client
 * sign-in plan D5): a User is admitted with an email or not at all —
 * the add dialog's required rule; the initial-password field appears
 * only where the server says a password is how a person signs in; an
 * email-less user's open row offers "Set email" first and holds its
 * password action back with the reason; one with an email keeps the
 * plain password action and no repair.
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import ServerAdminTab from '@openheaders/ui/workbench/components/server-admin/ServerAdminTab';
import { __resetServerAdminStatusForTests } from '@openheaders/ui/workbench/components/server-admin/use-server-admin-status';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App as AntApp } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

function directoryUser(overrides: Record<string, unknown>): Record<string, unknown> {
  return {
    displayName: 'John Doe',
    email: null,
    gitEmail: null,
    createdAt: 1756000000000,
    deactivatedAt: null,
    lastSeenAt: null,
    hasPassword: false,
    mayCreateWorkspaces: false,
    isDaemonAdmin: false,
    grants: [{ workspaceId: 'w-alpha', role: 'editor' }],
    ...overrides,
  };
}

const DIRECTORY = {
  users: [
    directoryUser({ userId: 'u-nomail', displayName: 'Jane Doe' }),
    directoryUser({ userId: 'u-mail', displayName: 'John Doe', email: 'john@openheaders.io' }),
  ],
};

let authMeta: { passwordLogin: boolean; ssoProvider: string | null } | null;

beforeEach(() => {
  __resetServerAdminStatusForTests();
  mockCall.mockReset();
  registerCapability('serverAdmin', () => true);
  mockSubscribe.mockReset();
  mockSubscribe.mockReturnValue(() => {});
  authMeta = { passwordLogin: true, ssoProvider: null };
  mockCall.mockImplementation((channel: string) => {
    switch (channel) {
      case 'oh.daemon.admin.status':
        return Promise.resolve({ admin: true });
      case 'oh.daemon.users.list':
        return Promise.resolve(DIRECTORY);
      case 'oh.daemon.workspaces.list':
        return Promise.resolve({ workspaces: [{ id: 'w-alpha', name: 'Alpha' }] });
      case 'oh.daemon.auth.meta':
        // An older server has no such channel: the call rejects.
        return authMeta ? Promise.resolve(authMeta) : Promise.reject(new Error('unknown channel'));
      case 'oh.daemon.users.setEmail':
        return Promise.resolve({ ok: true });
      default:
        return Promise.resolve({});
    }
  });
});

afterEach(() => {
  unregisterCapability('serverAdmin');
  cleanup();
  vi.restoreAllMocks();
});

/** Press the page's Add user button; the dialog's name field. */
async function openAddDialog(): Promise<HTMLElement> {
  fireEvent.click(await screen.findByTestId('server-admin-add-open'));
  return screen.findByTestId('server-admin-add-name');
}

describe('server-admin Users tab — the invite identity and credential', () => {
  it('refuses to admit a User without an email, and says why', async () => {
    render(<ServerAdminTab section="users" />);
    const name = await openAddDialog();
    expect(screen.getByText('They sign in with it.')).toBeTruthy();
    fireEvent.change(name, { target: { value: 'Alice' } });
    fireEvent.click(screen.getByTestId('server-admin-add-user'));
    expect(await screen.findByText('Email is required. Users sign in with it.')).toBeTruthy();
    expect(mockCall.mock.calls.some(([channel]) => channel === 'oh.daemon.users.create')).toBe(false);
  });

  it('offers the initial password only where a password is how the person signs in', async () => {
    render(<ServerAdminTab section="users" />);
    await openAddDialog();
    expect(screen.getByTestId('server-admin-add-password')).toBeTruthy();
    expect(screen.getByText('Initial password (optional)')).toBeTruthy();
    cleanup();
    authMeta = { passwordLogin: false, ssoProvider: 'Example SSO' };
    render(<ServerAdminTab section="users" />);
    await openAddDialog();
    expect(screen.queryByTestId('server-admin-add-password')).toBeNull();
    cleanup();
    authMeta = null;
    render(<ServerAdminTab section="users" />);
    await openAddDialog();
    expect(screen.queryByTestId('server-admin-add-password')).toBeNull();
  });

  it('an email-less open row offers Set email and holds the password action; one with an email does not', async () => {
    // The repair's toast rides antd's App context, which the tab
    // expects its shell to provide.
    render(
      <AntApp>
        <ServerAdminTab section="users" />
      </AntApp>,
    );
    fireEvent.click(await screen.findByTestId('server-admin-user-u-mail'));
    expect(screen.queryByTestId('server-admin-email-u-mail')).toBeNull();
    expect((screen.getByTestId('server-admin-password-u-mail') as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(screen.getByTestId('server-admin-user-u-nomail'));
    const repair = await screen.findByTestId('server-admin-email-u-nomail');
    expect((screen.getByTestId('server-admin-password-u-nomail') as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(repair);
    const input = await screen.findByTestId('server-admin-email-input');
    fireEvent.change(input, { target: { value: 'jane@openheaders.io' } });
    fireEvent.click(screen.getByTestId('server-admin-email-save'));
    await waitFor(() =>
      expect(mockCall).toHaveBeenCalledWith('oh.daemon.users.setEmail', {
        userId: 'u-nomail',
        email: 'jane@openheaders.io',
      }),
    );
    // The modal closes on success and the directory re-reads.
    await waitFor(() => expect(screen.queryByTestId('server-admin-email-input')).toBeNull());
    expect(mockCall.mock.calls.filter(([channel]) => channel === 'oh.daemon.users.list').length).toBeGreaterThan(1);
  });
});
