/**
 * The top bar's git placeholder — the branch mark and "Git" where the
 * branch widget has no branch to name — and the card a press opens.
 *
 * On a git host it stands for a workspace with no folder bound, and
 * only once the binding list has been read: a bound workspace never
 * shows it first. Its card leads to the Version Control window. On a
 * host with no git of its own it stands for every workspace and reads
 * no list; its card carries the desktop teaser's own action, and for a
 * server's administrator Administration › Git ahead of it.
 */

import type { WorkspaceTreeGitStatusWire } from '@openheaders/core/bridge';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import '../helpers/resize-observer';

const { mockCall } = vi.hoisted(() => ({ mockCall: vi.fn() }));

vi.mock('@openheaders/core/bridge', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@openheaders/core/bridge')>();
  return {
    ...actual,
    hostBridge: { call: mockCall, subscribe: vi.fn(() => () => undefined), broadcast: vi.fn(), presence: vi.fn() },
  };
});

vi.mock('@openheaders/ui/shared/desktop-teaser/update-feed', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  fetchLatestDesktopInstaller: () => Promise.resolve(null),
}));

import GitPlaceholderWidget from '@openheaders/ui/workbench/components/panels/git/branch-widget/GitPlaceholderWidget';
import { __resetServerAdminStatusForTests } from '@openheaders/ui/workbench/components/server-admin/use-server-admin-status';
import { resetWorkspaceGitStoreForTests } from '@openheaders/ui/workbench/stores/git-status-store';

const WORKSPACE = 'ws-john-doe';

/** A bound repository's frame, as the host says it of a workspace it lists. */
const BOUND: WorkspaceTreeGitStatusWire = {
  bound: true,
  git: { available: true, version: '2.54.0' },
  repo: true,
  branch: 'main',
  headSha: 'b55ab33c'.padEnd(40, '0'),
  branches: ['main'],
  tags: [],
  dirtyFiles: 0,
  userIndexBusy: false,
  suggestedMessage: '',
  cadence: 'off',
  bypassHooks: false,
  upstream: null,
  ahead: null,
  behind: null,
  autoPushOnCommit: false,
  forcePush: null,
  shallow: false,
};

interface Answers {
  /** The binding list's answer; a promise holds it back. */
  list?: unknown;
  admin?: boolean;
}

function answer({ list = { bindings: [] }, admin = false }: Answers = {}): void {
  mockCall.mockImplementation((method: string) => {
    if (method === 'oh.workspaceTree.list') return Promise.resolve(list);
    if (method === 'oh.workspaceTree.gitStatus') return Promise.resolve(BOUND);
    if (method === 'oh.workspaceTree.listRefs') return Promise.resolve({ ok: true, refs: [], current: 'main' });
    if (method === 'oh.daemon.admin.status') return Promise.resolve({ admin });
    return Promise.reject(new Error(`unexpected call ${method}`));
  });
}

const onSetUp = vi.fn();
const onOpenAdministration = vi.fn();

function mount(workspaceId: string | null = WORKSPACE): void {
  render(
    <GitPlaceholderWidget workspaceId={workspaceId} onSetUp={onSetUp} onOpenAdministration={onOpenAdministration} />,
  );
}

const placeholder = (): HTMLElement | null => screen.queryByTestId('git-branch-placeholder');

async function openCard(): Promise<HTMLElement> {
  await waitFor(() => expect(placeholder()).not.toBeNull());
  fireEvent.click(screen.getByTestId('git-branch-placeholder'));
  return await screen.findByTestId('git-branch-placeholder-card');
}

beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }),
  });
});

beforeEach(() => {
  mockCall.mockReset();
  onSetUp.mockReset();
  onOpenAdministration.mockReset();
  resetWorkspaceGitStoreForTests();
  __resetServerAdminStatusForTests();
  unregisterCapability('workspaceGit');
  unregisterCapability('serverAdmin');
  answer();
});

afterEach(cleanup);

describe('on a git host', () => {
  beforeEach(() => {
    registerCapability('workspaceGit', () => true);
  });

  it('stands for a workspace with no folder bound, named Git', async () => {
    mount();
    await waitFor(() => expect(placeholder()).not.toBeNull());
    expect(placeholder()?.textContent).toBe('Git');
    expect(placeholder()?.getAttribute('aria-label')).toBe('Git · Version Control');
  });

  it('draws nothing until the binding list has been read, and nothing for a workspace it lists', async () => {
    let listed: (value: unknown) => void = () => undefined;
    answer({ list: new Promise((resolve) => (listed = resolve)) });
    mount();
    await waitFor(() => expect(mockCall).toHaveBeenCalledWith('oh.workspaceTree.list'));
    expect(placeholder()).toBeNull();

    listed({ bindings: [{ workspaceId: WORKSPACE, rootDir: '/Users/john/openheaders-workspace' }] });
    await waitFor(() => expect(mockCall).toHaveBeenCalledWith('oh.workspaceTree.listRefs', { workspaceId: WORKSPACE }));
    expect(placeholder()).toBeNull();
  });

  it('stands for another workspace the list does not hold', async () => {
    answer({ list: { bindings: [{ workspaceId: 'ws-other', rootDir: '/Users/john/other' }] } });
    mount();
    await waitFor(() => expect(placeholder()).not.toBeNull());
  });

  it('opens a card that leads to the Version Control window and closes behind the press', async () => {
    mount();
    const card = await openCard();
    expect(card.textContent).toContain('Git · Version Control');
    expect(card.textContent).toContain('Keep this workspace in a folder as plain files');
    expect(screen.queryByTestId('desktop-teaser-cta')).toBeNull();

    fireEvent.click(screen.getByTestId('git-branch-placeholder-set-up'));
    expect(onSetUp).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(card.closest('.ant-dropdown')?.className).toMatch(/ant-dropdown-hidden|-leave\b/));
  });

  it('draws nothing with no workspace shown', async () => {
    mount(null);
    await waitFor(() => expect(mockCall).toHaveBeenCalledWith('oh.workspaceTree.list'));
    await Promise.resolve();
    expect(placeholder()).toBeNull();
  });
});

describe('on a host with no git of its own', () => {
  it('stands for every workspace at once and reads no binding list', () => {
    mount();
    expect(placeholder()?.textContent).toBe('Git');
    expect(mockCall).not.toHaveBeenCalledWith('oh.workspaceTree.list');
  });

  it('opens a card with the desktop teaser’s own action', async () => {
    mount();
    const card = await openCard();
    expect(card.textContent).toContain('Git · Version Control');
    expect(card.textContent).toContain('from the desktop app');
    expect(card.contains(screen.getByTestId('desktop-teaser-cta'))).toBe(true);
    expect(screen.getByText('Other platforms and channels')).toBeTruthy();
    expect(screen.queryByTestId('git-branch-placeholder-set-up')).toBeNull();
    expect(screen.queryByTestId('git-branch-placeholder-administration')).toBeNull();
  });

  it('leads a server’s administrator to Administration › Git first, the download beneath', async () => {
    registerCapability('serverAdmin', () => true);
    answer({ admin: true });
    mount();
    await openCard();
    const open = await screen.findByTestId('git-branch-placeholder-administration');
    expect(open.textContent).toBe('Open Administration › Git');
    expect(screen.getByText('Download the desktop app')).toBeTruthy();
    expect(screen.queryByTestId('desktop-teaser-cta')).toBeNull();

    fireEvent.click(open);
    expect(onOpenAdministration).toHaveBeenCalledTimes(1);
    expect(onSetUp).not.toHaveBeenCalled();
  });

  it('keeps the teaser’s action for a member the server does not admit', async () => {
    registerCapability('serverAdmin', () => true);
    answer({ admin: false });
    mount();
    const card = await openCard();
    await waitFor(() => expect(mockCall).toHaveBeenCalledWith('oh.daemon.admin.status'));
    expect(card.contains(screen.getByTestId('desktop-teaser-cta'))).toBe(true);
    expect(screen.queryByTestId('git-branch-placeholder-administration')).toBeNull();
  });
});
