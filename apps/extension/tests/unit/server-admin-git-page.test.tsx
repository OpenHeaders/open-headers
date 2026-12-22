// @vitest-environment jsdom
/**
 * Administration › Git as a list of the server's workspaces: one line a
 * workspace, bound to a folder or not; a server with no workspace keeps
 * the box and says so inside it; no line open while the server
 * holds several, its only one open from the start; a press opens a line
 * on that workspace's repository, and a gesture pressed there goes to
 * that workspace and reads its line again, no other. A workspace bound
 * to no folder opens on the bind form, and one whose folder has no git
 * says so in place of the repository's cards.
 */

import type { WorkspaceTreeGitStatusWire, WorkspaceTreeLogEntryWire } from '@openheaders/core/bridge';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App as AntApp } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pickValues } from '../helpers/column-filter';
import '../helpers/resize-observer';
// The header row names the save shortcut, read from the settings registry: the schema is imported for its effect.
import '@openheaders/ui/workbench/settings/schema';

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

const { mockCall } = vi.hoisted(() => ({ mockCall: vi.fn() }));

vi.mock('@openheaders/core/bridge', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@openheaders/core/bridge')>();
  return {
    ...actual,
    hostBridge: { call: mockCall, subscribe: vi.fn(() => () => undefined), broadcast: vi.fn(), presence: vi.fn() },
  };
});

// The diff and merge dialogs load the code editor, which jsdom cannot.
vi.mock('@openheaders/ui/workbench/components/panels/git/DiffModal', () => ({ default: () => null }));
vi.mock('@openheaders/ui/shared/merge-editor', () => ({ MergeConflictModal: () => null }));

import { __resetBackgroundTasksForTests } from '@openheaders/ui/shared/background-tasks';
import ServerAdminGitSection from '@openheaders/ui/workbench/components/server-admin/ServerAdminGitSection';

const STATUS: WorkspaceTreeGitStatusWire = {
  bound: true,
  git: { available: true, version: '2.54.0' },
  repo: true,
  branch: 'main',
  headSha: 'a'.repeat(40),
  branches: ['main'],
  tags: [],
  dirtyFiles: 0,
  userIndexBusy: false,
  suggestedMessage: '',
  cadence: 'off',
  bypassHooks: false,
  upstream: 'origin/main',
  ahead: 0,
  behind: 0,
  autoPushOnCommit: false,
  forcePush: null,
  shallow: false,
};

const COMMIT: WorkspaceTreeLogEntryWire = {
  sha: 'c'.repeat(40),
  parents: [],
  authorName: 'John Doe',
  authorEmail: 'john.doe@openheaders.io',
  authoredAt: new Date(Date.now() - 3_600_000).toISOString(),
  subject: 'Add the staging auth header rule',
  coAuthors: [],
  files: [],
};

interface Held {
  id: string;
  name: string;
  /** What the host says of its folder; none for a workspace bound to no folder. */
  status?: WorkspaceTreeGitStatusWire;
}

/** The workspaces the server holds in a case. */
let held: Held[];

interface Asked {
  op: string;
  payload?: { workspaceId?: string; message?: string; limit?: number; path?: string };
}

/** The longer log a "Show more" reads: six commits, the newest with the file it changed. */
const LONGER_LOG: WorkspaceTreeLogEntryWire[] = Array.from({ length: 6 }, (_, at) => ({
  ...COMMIT,
  sha: String(at).repeat(40),
  subject: `Commit ${at}`,
  files: at === 0 ? [{ status: 'M', path: 'rules/staging-auth-header.yaml' }] : [],
}));

const asked = (op: string): Asked[] =>
  mockCall.mock.calls
    .filter(([channel]) => channel === 'oh.daemon.workspaceTree.dispatch')
    .map(([, request]) => request as Asked)
    .filter((request) => request.op === op);

beforeEach(() => {
  __resetBackgroundTasksForTests();
  held = [
    { id: 'ws-storefront', name: 'Storefront', status: { ...STATUS, dirtyFiles: 4, ahead: 2 } },
    { id: 'ws-mobile', name: 'Mobile app', status: { ...STATUS, behind: 3 } },
    { id: 'ws-sandbox', name: 'Sandbox' },
  ];
  mockCall.mockReset();
  mockCall.mockImplementation(async (channel: string, request?: Asked) => {
    if (channel === 'oh.daemon.users.list') return { users: [] };
    if (channel === 'oh.daemon.workspaces.list') return { workspaces: held.map(({ id, name }) => ({ id, name })) };
    if (channel !== 'oh.daemon.workspaceTree.dispatch') throw new Error(`no answer for ${channel}`);
    const workspace = held.find(({ id }) => id === request?.payload?.workspaceId);
    switch (request?.op) {
      case 'oh.workspaceTree.list':
        return {
          bindings: held
            .filter(({ status }) => status !== undefined)
            .map(({ id }) => ({ workspaceId: id, rootDir: `/srv/openheaders/${id}`, issues: [] })),
        };
      case 'oh.workspaceTree.gitStatus':
        return workspace?.status ?? { bound: false };
      case 'oh.workspaceTree.log':
        return {
          ok: true,
          entries:
            (request.payload?.limit ?? 0) > 5
              ? LONGER_LOG
              : Array(5)
                  .fill(COMMIT)
                  .map((entry, at) => ({ ...entry, sha: `${at}`.repeat(40) })),
        };
      case 'oh.workspaceTree.fileLog':
        return { ok: true, entries: [COMMIT] };
      case 'oh.workspaceTree.commit':
        return { ok: true, committed: true, sha: 'd'.repeat(40) };
      case 'oh.workspaceTree.probe':
        return { present: false };
      default:
        throw new Error(`no answer for ${request?.op}`);
    }
  });
});

afterEach(cleanup);

async function mount(): Promise<void> {
  render(
    <AntApp>
      <ServerAdminGitSection />
    </AntApp>,
  );
  await screen.findByTestId(`server-admin-git-row-${held[0].id}`);
}

const line = (id: string): HTMLElement => screen.getByTestId(`server-admin-git-row-${id}`);
const open = (id: string): HTMLElement | null => screen.queryByTestId(`server-admin-git-open-${id}`);
const listed = (): string[] =>
  screen.getAllByTestId(/^server-admin-git-row-/).map((row) => row.getAttribute('data-testid') ?? '');

describe('Administration › Git — the list', () => {
  it('lists every workspace the server holds, with what each line says', async () => {
    await mount();
    expect(listed()).toEqual([
      'server-admin-git-row-ws-storefront',
      'server-admin-git-row-ws-mobile',
      'server-admin-git-row-ws-sandbox',
    ]);
    expect(screen.getByTestId('administration-page-count').textContent).toBe('3');
    const storefront = within(line('ws-storefront'));
    expect(storefront.getByText('/srv/openheaders/ws-storefront')).toBeTruthy();
    expect(storefront.getByText('4 uncommitted')).toBeTruthy();
    expect(storefront.getByText('2 ahead')).toBeTruthy();
    expect(within(line('ws-mobile')).getByText('Clean')).toBeTruthy();
    expect(within(line('ws-mobile')).getByText('3 behind')).toBeTruthy();
    expect(within(line('ws-sandbox')).getByText('No folder')).toBeTruthy();
  });

  it('keeps the box of a server with no workspace and says so inside it, under heads that are their names alone', async () => {
    held = [];
    render(
      <AntApp>
        <ServerAdminGitSection />
      </AntApp>,
    );
    const box = within(await screen.findByTestId('server-admin-git-list'));
    expect(box.getByTestId('server-admin-empty-list').textContent).toBe('This server holds no workspace yet');
    expect(box.getAllByRole('columnheader').map((head) => head.textContent)).toEqual([
      'Workspace',
      'Branch',
      'Changes',
      'Remote',
      'Last commit',
    ]);
    expect(screen.queryAllByTestId(/^server-admin-filter-/)).toEqual([]);
    expect(screen.getByTestId('administration-page-count').textContent).toBe('0');
  });

  it('reads the bindings once, and each bound workspace twice: its status and its newest commits', async () => {
    await mount();
    expect(asked('oh.workspaceTree.list')).toHaveLength(1);
    expect(asked('oh.workspaceTree.gitStatus').map(({ payload }) => payload?.workspaceId)).toEqual([
      'ws-storefront',
      'ws-mobile',
    ]);
    expect(asked('oh.workspaceTree.log').map(({ payload }) => payload?.workspaceId)).toEqual([
      'ws-storefront',
      'ws-mobile',
    ]);
  });

  it('narrows by a column and by the search, and says how many are left', async () => {
    await mount();
    pickValues('remote', 'behind');
    expect(listed()).toEqual(['server-admin-git-row-ws-mobile']);
    expect(screen.getByTestId('administration-page-count').textContent).toBe('1 of 3');
    pickValues('remote', 'behind');
    fireEvent.change(screen.getByTestId('server-admin-git-search'), { target: { value: 'sandbox' } });
    expect(listed()).toEqual(['server-admin-git-row-ws-sandbox']);
  });
});

describe('Administration › Git — the open line', () => {
  it('opens no line while the server holds several; a press opens one, and one at a time', async () => {
    await mount();
    expect(open('ws-storefront')).toBeNull();
    fireEvent.click(line('ws-storefront'));
    expect(open('ws-storefront')).not.toBeNull();
    fireEvent.click(line('ws-mobile'));
    expect(open('ws-storefront')).toBeNull();
    expect(open('ws-mobile')).not.toBeNull();
    fireEvent.click(line('ws-mobile'));
    expect(open('ws-mobile')).toBeNull();
  });

  it("opens a server's only workspace from the start, until its line is pressed", async () => {
    held = [held[0]];
    await mount();
    expect(open('ws-storefront')).not.toBeNull();
    fireEvent.click(line('ws-storefront'));
    expect(open('ws-storefront')).toBeNull();
  });

  it('sends a Commit to the workspace of the open line, and reads that line again, no other', async () => {
    await mount();
    fireEvent.click(line('ws-storefront'));
    fireEvent.change(screen.getByTestId('git-pane-commit-message'), { target: { value: 'Tidy the request names' } });
    fireEvent.click(screen.getByTestId('git-pane-commit-button'));
    await waitFor(() => expect(asked('oh.workspaceTree.commit')).toHaveLength(1));
    expect(asked('oh.workspaceTree.commit')[0].payload).toEqual({
      workspaceId: 'ws-storefront',
      message: 'Tidy the request names',
    });
    await waitFor(() =>
      expect(asked('oh.workspaceTree.gitStatus').map(({ payload }) => payload?.workspaceId)).toEqual([
        'ws-storefront',
        'ws-mobile',
        'ws-storefront',
      ]),
    );
    expect(asked('oh.workspaceTree.list')).toHaveLength(1);
  });

  it('holds Commit while nothing is changed, and Pull while no remote branch is tracked', async () => {
    held = [{ id: 'ws-docs', name: 'Docs preview', status: { ...STATUS, upstream: null, ahead: null, behind: null } }];
    await mount();
    expect((screen.getByTestId('git-pane-commit-button') as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByTestId('git-pane-pull-button') as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByTestId('git-pane-push-button') as HTMLButtonElement).disabled).toBe(false);
  });

  it("lists the newest five commits, and on Show more the longer log with each commit's files", async () => {
    await mount();
    fireEvent.click(line('ws-storefront'));
    expect(screen.getAllByTestId('git-pane-history-entry')).toHaveLength(5);
    expect(screen.queryByTestId('git-pane-history-file')).toBeNull();
    fireEvent.click(screen.getByTestId('git-pane-history-toggle'));
    await waitFor(() => expect(screen.getAllByTestId('git-pane-history-entry')).toHaveLength(6));
    expect(asked('oh.workspaceTree.log').at(-1)?.payload).toEqual({ workspaceId: 'ws-storefront', limit: 20 });
    fireEvent.click(screen.getByTestId('git-pane-history-file'));
    await screen.findByTestId('git-pane-file-history-list');
    expect(asked('oh.workspaceTree.fileLog')[0].payload).toEqual({
      workspaceId: 'ws-storefront',
      path: 'rules/staging-auth-header.yaml',
      limit: 20,
    });
    fireEvent.click(screen.getByTestId('git-pane-history-toggle'));
    expect(within(open('ws-storefront') as HTMLElement).getAllByTestId('git-pane-history-entry')).toHaveLength(5);
  });

  it('opens a workspace bound to no folder on the bind form alone', async () => {
    await mount();
    fireEvent.click(line('ws-sandbox'));
    expect(screen.getByTestId('git-pane-path-input')).toBeTruthy();
    expect(screen.queryByTestId('git-pane-commit-button')).toBeNull();
    expect(screen.queryByTestId('git-pane-unbind-button')).toBeNull();
  });

  it('says that git is missing in place of the cards, and still offers Unbind', async () => {
    held = [{ id: 'ws-old', name: 'Old host', status: { ...STATUS, git: { available: false, reason: 'missing' } } }];
    await mount();
    expect(within(open('ws-old') as HTMLElement).getByText('Git is not installed')).toBeTruthy();
    expect(screen.queryByTestId('git-pane-commit-button')).toBeNull();
    expect(screen.getByTestId('git-pane-unbind-button')).toBeTruthy();
    expect(asked('oh.workspaceTree.log')).toHaveLength(0);
  });
});
