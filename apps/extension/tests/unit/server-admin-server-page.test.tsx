/**
 * The Administration Server page — the server itself under the family's
 * head: the build it runs over the switch for requests from joined
 * devices, beside the release notes of its build. A host that embeds no
 * `changelog/daemon` entry (the desktop, an entry-less build) answers
 * null notes: the notes' box stays and says so inside it.
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { setCurrentHost } from '@openheaders/ui/shared/host-vocabulary';
import ServerAdminTab from '@openheaders/ui/workbench/components/server-admin/ServerAdminTab';
import { __resetServerAdminStatusForTests } from '@openheaders/ui/workbench/components/server-admin/use-server-admin-status';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App as AntApp } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
// The header row names the save shortcut, read from the settings registry: the schema is imported for its effect.
import '@openheaders/ui/workbench/settings/schema';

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

// The code editors stay out of jsdom: the tab reaches them only through its Git section's conflict dialogs.
vi.mock('@openheaders/ui/shared/merge-editor', () => ({ MergeConflictModal: () => null }));

/** The server's switch state the rig answers — flipped by the set channel like the daemon's record. */
let remote = true;
let hostKind: 'daemon' | 'desktop' = 'daemon';
/** What the server answers a write with: its record written, or why it was not. */
let refusal: string | null = null;
const setCalls: boolean[] = [];

function answerChangelog(resp: { version: string | null; notes: string | null }): void {
  mockCall.mockImplementation((channel: string, payload?: { remote?: boolean }) => {
    switch (channel) {
      case 'oh.daemon.admin.status':
        return Promise.resolve({ admin: true });
      case 'oh.daemon.changelog.get':
        return Promise.resolve(resp);
      case 'oh.daemon.peerExecute.get':
        return Promise.resolve({ remote, hostKind });
      case 'oh.daemon.peerExecute.set':
        setCalls.push(payload?.remote === true);
        if (refusal !== null) return Promise.resolve({ ok: false, error: refusal });
        remote = payload?.remote === true;
        return Promise.resolve({ ok: true });
      default:
        return Promise.resolve({});
    }
  });
}

/** Whether `first` stands before `second` in the page. */
function standsBefore(first: HTMLElement, second: HTMLElement): boolean {
  return (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}

beforeEach(() => {
  setCurrentHost('web');
  remote = true;
  hostKind = 'daemon';
  refusal = null;
  setCalls.length = 0;
  __resetServerAdminStatusForTests();
  mockCall.mockReset();
  registerCapability('serverAdmin', () => true);
  mockSubscribe.mockReset();
  mockSubscribe.mockReturnValue(() => {});
});

afterEach(() => {
  unregisterCapability('serverAdmin');
  cleanup();
  vi.restoreAllMocks();
});

describe('Administration Server page', () => {
  it('stands under the family’s head: where it is in the nav, its name and one sentence', async () => {
    answerChangelog({ version: '2026.9.2', notes: null });
    render(<ServerAdminTab section="server" />);
    const page = await screen.findByTestId('server-admin-server');
    await screen.findByTestId('server-admin-build');
    expect(within(page).getByText('Organization › Server')).toBeTruthy();
    expect(within(page).getByRole('heading', { level: 2 }).textContent).toBe('Server');
    expect(
      within(page).getByText('What joined devices may do on this server, the build it runs and what shipped in it.'),
    ).toBeTruthy();
    expect(screen.queryByTestId('administration-page-count')).toBeNull();
  });

  it('shows the version, and keeps the notes’ box saying inside it that the build ships none', async () => {
    answerChangelog({ version: '2026.9.2', notes: null });
    render(<ServerAdminTab section="server" />);
    expect((await screen.findByTestId('server-admin-build-version')).textContent).toBe('2026.9.2');
    const notes = screen.getByTestId('server-admin-release-notes');
    expect(within(notes).getByText('Release notes')).toBeTruthy();
    expect(
      within(within(notes).getByTestId('server-admin-empty-list')).getByText('This build ships no release notes.'),
    ).toBeTruthy();
  });

  it('renders the embedded release notes beside the build', async () => {
    answerChangelog({ version: '2026.9.2', notes: '## Shipped\n\nFaster sync on openheaders.io.' });
    render(<ServerAdminTab section="server" />);
    expect((await screen.findByTestId('server-admin-build-version')).textContent).toBe('2026.9.2');
    const notes = screen.getByTestId('server-admin-release-notes');
    expect(await within(notes).findByText('Shipped')).toBeTruthy();
    expect(screen.queryByText('This build ships no release notes.')).toBeNull();
    expect(screen.queryByTestId('server-admin-empty-list')).toBeNull();
  });

  it('falls back to Unknown when the host answers no version', async () => {
    answerChangelog({ version: null, notes: null });
    render(<ServerAdminTab section="server" />);
    expect((await screen.findByTestId('server-admin-build-version')).textContent).toBe('Unknown');
  });

  it('reads a call that failed as a build that said neither', async () => {
    answerChangelog({ version: '2026.9.2', notes: '## Shipped' });
    const answered = mockCall.getMockImplementation();
    mockCall.mockImplementation((channel: string, payload?: { remote?: boolean }) =>
      channel === 'oh.daemon.changelog.get' ? Promise.reject(new Error('no wire')) : answered?.(channel, payload),
    );
    render(<ServerAdminTab section="server" />);
    expect((await screen.findByTestId('server-admin-build-version')).textContent).toBe('Unknown');
    expect(screen.getByTestId('server-admin-empty-list')).toBeTruthy();
  });
});

describe('Administration Server page — requests from devices', () => {
  it('stands under the build and before the notes, reads the server’s value and writes a press through the set channel', async () => {
    answerChangelog({ version: '2026.9.3', notes: null });
    render(
      <AntApp>
        <ServerAdminTab section="server" />
      </AntApp>,
    );
    const requests = await screen.findByTestId('server-admin-requests');
    expect(requests.textContent).toContain('Let connected devices run requests on this server');
    expect(standsBefore(screen.getByTestId('server-admin-build'), requests)).toBe(true);
    expect(standsBefore(requests, screen.getByTestId('server-admin-release-notes'))).toBe(true);
    const toggle = screen.getByTestId('server-admin-requests-switch');
    await waitFor(() => expect(toggle.getAttribute('aria-checked')).toBe('true'));
    fireEvent.click(toggle);
    await waitFor(() => expect(setCalls).toEqual([false]));
    await waitFor(() => expect(toggle.getAttribute('aria-checked')).toBe('false'));
    expect(await screen.findByText('Requests from devices turned off.')).toBeTruthy();
  });

  it('shows the switch off when the server says so', async () => {
    remote = false;
    answerChangelog({ version: '2026.9.3', notes: null });
    render(<ServerAdminTab section="server" />);
    const toggle = await screen.findByTestId('server-admin-requests-switch');
    await waitFor(() => expect(toggle.getAttribute('aria-checked')).toBe('false'));
  });

  it('says why a write was refused and shows the value the server still holds', async () => {
    refusal = 'the record is read-only';
    answerChangelog({ version: '2026.9.3', notes: null });
    render(
      <AntApp>
        <ServerAdminTab section="server" />
      </AntApp>,
    );
    const toggle = await screen.findByTestId('server-admin-requests-switch');
    await waitFor(() => expect(toggle.getAttribute('aria-checked')).toBe('true'));
    fireEvent.click(toggle);
    expect(await screen.findByText('Failed to change the setting: the record is read-only')).toBeTruthy();
    await waitFor(() => expect(toggle.getAttribute('aria-checked')).toBe('true'));
    expect(setCalls).toEqual([false]);
  });

  it('leads the switch’s name with the API Requests mark', async () => {
    answerChangelog({ version: '2026.9.3', notes: null });
    render(<ServerAdminTab section="server" />);
    const requests = await screen.findByTestId('server-admin-requests');
    const name = within(requests).getByText('Let connected devices run requests on this server');
    expect(name.querySelector('svg')).not.toBeNull();
    expect(name.textContent).toBe('Let connected devices run requests on this server');
  });

  it('shows, while the switch is on, a still of the place button and its list with the server picked', async () => {
    answerChangelog({ version: '2026.9.3', notes: null });
    render(<ServerAdminTab section="server" />);
    const picture = await screen.findByTestId('server-admin-requests-picture');
    await waitFor(() => expect(picture.getAttribute('data-allowed')).toBe('true'));
    expect(picture.hasAttribute('inert')).toBe(true);
    expect(within(picture).getByText('On a joined device, a request picks where it runs')).toBeTruthy();
    expect(within(picture).getByText('Run request on')).toBeTruthy();
    const rows = within(picture).getAllByTestId('execution-place-option');
    expect(rows.map((row) => row.getAttribute('data-role'))).toEqual(['here', 'desktop-app', 'workspace-server']);
    const radios = [...picture.querySelectorAll<HTMLInputElement>('input[type=radio]')];
    expect(radios.map((radio) => radio.checked)).toEqual([false, false, true]);
    expect(rows.every((row) => row.getAttribute('data-available') === 'true')).toBe(true);
    expect(within(picture).queryByText(/Running requests for connected devices is turned off/)).toBeNull();
  });

  it('shows, once the switch is off, the sentence a joined device’s send is refused with', async () => {
    answerChangelog({ version: '2026.9.3', notes: null });
    render(
      <AntApp>
        <ServerAdminTab section="server" />
      </AntApp>,
    );
    const picture = await screen.findByTestId('server-admin-requests-picture');
    await waitFor(() => expect(picture.getAttribute('data-allowed')).toBe('true'));
    fireEvent.click(screen.getByTestId('server-admin-requests-switch'));
    await waitFor(() => expect(picture.getAttribute('data-allowed')).toBe('false'));
    expect(within(picture).getByText('On a joined device, a send to this server says')).toBeTruthy();
    expect(
      within(picture).getByText(
        /^Running requests for connected devices is turned off on .+\. An administrator can turn it on under Administration › Server\.$/,
      ),
    ).toBeTruthy();
    expect(within(picture).queryAllByTestId('execution-place-option')).toEqual([]);
  });

  it('renders no switch when the answering host is a desktop app, whose own Settings rows are that door', async () => {
    hostKind = 'desktop';
    answerChangelog({ version: '2026.9.3', notes: null });
    render(<ServerAdminTab section="server" />);
    await screen.findByTestId('server-admin-build');
    expect(screen.queryByTestId('server-admin-requests')).toBeNull();
  });
});
