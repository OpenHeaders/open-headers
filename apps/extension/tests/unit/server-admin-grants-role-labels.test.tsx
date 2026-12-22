/**
 * The server-admin Users tab grants rendering — the forward-tolerant decode law
 * (the access-foundation plan §6): a grant role outside the console's
 * authoring vocabulary (a newer server's value) renders VERBATIM beside
 * the translated known roles — the row is never refused or blanked, at
 * a glance in the table and in the open row's role box alike.
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import ServerAdminTab from '@openheaders/ui/workbench/components/server-admin/ServerAdminTab';
import { __resetServerAdminStatusForTests } from '@openheaders/ui/workbench/components/server-admin/use-server-admin-status';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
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

// The console's sibling sections (tokens, git, audit, release notes)
// drive their own channels; the grants seam under test needs none of
// them mounted.
vi.mock('@openheaders/ui/workbench/components/server-admin/ServerAdminDevicesSection', () => ({
  default: () => null,
}));
vi.mock('@openheaders/ui/workbench/components/server-admin/ServerAdminGitSection', () => ({ default: () => null }));
vi.mock('@openheaders/ui/workbench/components/server-admin/ServerAdminAuditSection', () => ({ default: () => null }));
vi.mock('@openheaders/ui/workbench/components/server-admin/ServerAdminServerSection', () => ({
  default: () => null,
}));

/** One directory user whose grants mix a known role with a newer server's unknown one. */
const DIRECTORY = {
  users: [
    {
      userId: 'u1',
      displayName: 'John Doe',
      email: 'john.doe@openheaders.io',
      gitEmail: null,
      createdAt: 1756000000000,
      deactivatedAt: null,
      hasPassword: false,
      mayCreateWorkspaces: false,
      isDaemonAdmin: false,
      grants: [
        { workspaceId: 'w-alpha', role: 'publisher' },
        { workspaceId: 'w-beta', role: 'viewer' },
      ],
    },
  ],
};

beforeEach(() => {
  __resetServerAdminStatusForTests();
  mockCall.mockReset();
  registerCapability('serverAdmin', () => true);
  mockSubscribe.mockReset();
  mockSubscribe.mockReturnValue(() => {});
  mockCall.mockImplementation((channel: string) => {
    switch (channel) {
      case 'oh.daemon.admin.status':
        return Promise.resolve({ admin: true });
      case 'oh.daemon.users.list':
        return Promise.resolve(DIRECTORY);
      case 'oh.daemon.workspaces.list':
        return Promise.resolve({
          workspaces: [
            { id: 'w-alpha', name: 'Alpha' },
            { id: 'w-beta', name: 'Beta' },
          ],
        });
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

describe('server-admin Users tab grant role labels', () => {
  it('renders an unknown role verbatim and a known role through its label', async () => {
    render(<ServerAdminTab section="users" />);
    // The unknown role from a newer server rides through untranslated —
    // never a blank tag, never a dropped row.
    expect(await screen.findByText('Alpha · publisher')).toBeTruthy();
    // The known role keeps its translated label.
    expect(await screen.findByText('Beta · Viewer')).toBeTruthy();

    // Open, the role box holds the same: the unknown role as the server said it.
    fireEvent.click(screen.getByTestId('server-admin-user-u1'));
    const alpha = within(await screen.findByTestId('server-admin-grant-u1-w-alpha'));
    expect(alpha.getByText('publisher')).toBeTruthy();
    expect(within(screen.getByTestId('server-admin-grant-u1-w-beta')).getByText('Viewer')).toBeTruthy();
  });
});
