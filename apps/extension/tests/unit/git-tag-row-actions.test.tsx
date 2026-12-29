// @vitest-environment jsdom
/**
 * What a tag row's three verbs send, in the rail and the branch popup
 * alike. Checkout goes to the host as the commit the tag names and is
 * said by the tag's name — through the uncommitted-work prompt too.
 * Delete drops the local tag, and its toast offers the tag back at the
 * object it named. Push sends that one tag and says the remote that
 * took it, or that it already held it; a refusal is said in words.
 */

import type { WorkspaceTreeRefWire } from '@openheaders/core/bridge';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App as AntApp } from 'antd';
import type React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockCall } = vi.hoisted(() => ({ mockCall: vi.fn() }));

vi.mock('@openheaders/core/bridge', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@openheaders/core/bridge')>();
  return {
    ...actual,
    hostBridge: { call: mockCall, subscribe: vi.fn(() => () => undefined), broadcast: vi.fn(), presence: vi.fn() },
  };
});

// The code editors stay out of jsdom: the hook reaches them only through its dialogs.
vi.mock('@openheaders/ui/workbench/components/panels/git/DiffModal', () => ({ default: () => null }));
vi.mock('@openheaders/ui/shared/merge-editor', () => ({ MergeConflictModal: () => null }));

import {
  type GitBranchActions,
  useGitBranchActions,
} from '@openheaders/ui/workbench/components/panels/git/branch-actions/use-git-branch-actions';

const WORKSPACE = 'ws-1';
const COMMIT = 'c'.repeat(40);
const TAG_OBJECT = 'd'.repeat(40);
const REFS: WorkspaceTreeRefWire[] = [
  { name: 'main', kind: 'local', sha: 'a'.repeat(40) },
  { name: 'v2026.12.1', kind: 'tag', sha: COMMIT },
  // A branch of the tag's own name: the tag's verbs never take it for the tag.
  { name: 'v2026.12.1', kind: 'local', sha: 'b'.repeat(40) },
];

beforeAll(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    },
  );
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
});

afterEach(cleanup);

function mount(): GitBranchActions {
  let actions: GitBranchActions | null = null;
  const Probe: React.FC = () => {
    actions = useGitBranchActions({ workspaceId: WORKSPACE, currentRef: 'main', refs: REFS });
    return <>{actions.dialogs}</>;
  };
  render(
    <AntApp>
      <Probe />
    </AntApp>,
  );
  if (actions === null) throw new Error('the hook did not mount');
  return actions;
}

describe('a tag row’s Checkout', () => {
  it('sends the commit the tag names and says the tag’s name', async () => {
    mockCall.mockResolvedValue({ ok: true, branch: COMMIT, switched: true });
    const actions = mount();
    act(() => actions.checkoutTag('v2026.12.1'));
    await waitFor(() => expect(screen.getByText('Checked out v2026.12.1')).toBeTruthy());
    expect(mockCall.mock.calls).toEqual([
      ['oh.workspaceTree.switchBranch', { workspaceId: WORKSPACE, branch: COMMIT }],
    ]);
  });

  it('keeps the tag’s name and its commit through the uncommitted-work prompt', async () => {
    mockCall.mockResolvedValueOnce({ ok: false, reason: 'dirty', dirtyFiles: 2 });
    mockCall.mockResolvedValueOnce({ ok: true, branch: COMMIT, switched: true });
    const actions = mount();
    act(() => actions.checkoutTag('v2026.12.1'));
    const stash = await screen.findByTestId('git-tool-switch-stash');
    expect(screen.getByTestId('git-tool-switch-modal').textContent).toContain('v2026.12.1');

    fireEvent.click(stash);
    await waitFor(() => expect(screen.getByText('Checked out v2026.12.1')).toBeTruthy());
    expect(mockCall.mock.calls[1]).toEqual([
      'oh.workspaceTree.switchBranch',
      { workspaceId: WORKSPACE, branch: COMMIT, dirtyAction: 'stash' },
    ]);
  });

  it('a refusal is said by the tag’s name, in git’s own words', async () => {
    mockCall.mockResolvedValue({
      ok: false,
      reason: 'checkout-failed',
      detail: 'fatal: unable to write new index file',
    });
    const actions = mount();
    act(() => actions.checkoutTag('v2026.12.1'));
    await waitFor(() =>
      expect(screen.getByText('Could not check out v2026.12.1: fatal: unable to write new index file')).toBeTruthy(),
    );
  });

  it('a name that is no tag of the repository sends nothing', async () => {
    const actions = mount();
    await act(async () => actions.checkoutTag('main'));
    expect(mockCall).not.toHaveBeenCalled();
  });
});

describe('a tag row’s Delete', () => {
  it('deletes the tag by name, and Restore mints it again at the object it named', async () => {
    mockCall.mockResolvedValueOnce({ ok: true, name: 'v2026.12.1', sha: TAG_OBJECT });
    mockCall.mockResolvedValueOnce({ ok: true, name: 'v2026.12.1', sha: COMMIT });
    const actions = mount();
    act(() => actions.deleteTag('v2026.12.1'));
    await waitFor(() => expect(screen.getByText('Deleted Tag: v2026.12.1')).toBeTruthy());
    expect(mockCall.mock.calls).toEqual([
      ['oh.workspaceTree.deleteTag', { workspaceId: WORKSPACE, name: 'v2026.12.1' }],
    ]);

    fireEvent.click(screen.getByTestId('git-tool-restore-tag'));
    await waitFor(() => expect(mockCall).toHaveBeenCalledTimes(2));
    expect(mockCall.mock.calls[1]).toEqual([
      'oh.workspaceTree.createTag',
      { workspaceId: WORKSPACE, name: 'v2026.12.1', sha: TAG_OBJECT },
    ]);
  });

  it('a refusal is said in git’s own words and offers nothing back', async () => {
    mockCall.mockResolvedValue({ ok: false, reason: 'delete-failed', detail: "error: tag 'v2026.12.1' not found." });
    const actions = mount();
    act(() => actions.deleteTag('v2026.12.1'));
    await waitFor(() =>
      expect(screen.getByText("Could not delete tag: error: tag 'v2026.12.1' not found.")).toBeTruthy(),
    );
    expect(screen.queryByTestId('git-tool-restore-tag')).toBeNull();
  });
});

describe('a tag row’s Push', () => {
  const PUSH = ['oh.workspaceTree.pushTag', { workspaceId: WORKSPACE, name: 'v2026.12.1' }];

  it('sends the tag by name — no branch’s push — and says the remote that took it', async () => {
    mockCall.mockResolvedValue({ ok: true, name: 'v2026.12.1', remote: 'origin', pushed: true });
    const actions = mount();
    act(() => actions.pushTag('v2026.12.1'));
    await waitFor(() => expect(screen.getByText('Pushed tag v2026.12.1 to origin')).toBeTruthy());
    expect(mockCall.mock.calls).toEqual([PUSH]);
  });

  it('a tag the remote already held is said so, not as a push', async () => {
    mockCall.mockResolvedValue({ ok: true, name: 'v2026.12.1', remote: 'origin', pushed: false });
    const actions = mount();
    act(() => actions.pushTag('v2026.12.1'));
    await waitFor(() => expect(screen.getByText('origin already has tag v2026.12.1')).toBeTruthy());
    expect(screen.queryByText('Pushed tag v2026.12.1 to origin')).toBeNull();
  });

  it.each([
    [
      'a tag the remote holds at another commit',
      { reason: 'exists', detail: '! [rejected] v2026.12.1 -> v2026.12.1 (already exists)' },
      'Could not push tag: The remote has a different tag named v2026.12.1.',
    ],
    [
      'no remote',
      { reason: 'no-remote', detail: 'no remote configured' },
      'Could not push tag: No remotes configured.',
    ],
    [
      'several remotes and none tracked',
      { reason: 'several-remotes', detail: 'several remotes and no upstream' },
      'Could not push tag: Several remotes are defined and the current branch tracks none.',
    ],
    [
      'any other refusal, in git’s own words',
      { reason: 'push-failed', detail: 'fatal: unable to access the remote' },
      'Could not push tag: fatal: unable to access the remote',
    ],
  ])('%s is said in words and sends nothing more', async (_name, refusal, said) => {
    mockCall.mockResolvedValue({ ok: false, ...refusal });
    const actions = mount();
    act(() => actions.pushTag('v2026.12.1'));
    await waitFor(() => expect(screen.getByText(said)).toBeTruthy());
    expect(mockCall.mock.calls).toEqual([PUSH]);
  });
});
