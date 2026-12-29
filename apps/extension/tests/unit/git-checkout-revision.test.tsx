// @vitest-environment jsdom
/**
 * "Checkout Tag or Revision…" — the dialog and what it sends. Its rows
 * are the refs, tags first, with no row for the branch the person is
 * on; a typed start of a hash gets a commit's row of its own. A press
 * on a row takes that ref. Enter and the button take what was typed:
 * the ref of that exact name (a branch before a tag), else the commit
 * whose hash starts so; text that is neither says so and sends nothing.
 * Through the branch actions each pick goes out by the app's own verb
 * for that kind of ref.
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
import CheckoutRevisionModal from '@openheaders/ui/workbench/components/panels/git/rail/CheckoutRevisionModal';

const WORKSPACE = 'ws-1';
const TAG_COMMIT = 'c'.repeat(40);
const REFS: WorkspaceTreeRefWire[] = [
  { name: 'main', kind: 'local', sha: 'a'.repeat(40) },
  { name: 'feature/login', kind: 'local', sha: 'b'.repeat(40) },
  { name: 'origin/main', kind: 'remote', sha: 'a'.repeat(40) },
  { name: 'origin/feature/login', kind: 'remote', sha: 'b'.repeat(40) },
  { name: 'v2026.12.1', kind: 'tag', sha: TAG_COMMIT },
  // A tag and a branch of one name.
  { name: 'release', kind: 'tag', sha: TAG_COMMIT },
  { name: 'release', kind: 'local', sha: 'd'.repeat(40) },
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

const input = (): HTMLInputElement => screen.getByTestId('git-checkout-revision-input') as HTMLInputElement;
const type = (text: string): void => {
  fireEvent.change(input(), { target: { value: text } });
};
const enter = (): void => {
  fireEvent.keyDown(input(), { key: 'Enter', code: 'Enter', keyCode: 13 });
};
/** The rows as drawn: `<kind>:<name>`, the commit's row included. */
const rows = (): string[] =>
  [...document.querySelectorAll('[data-testid^="git-checkout-revision-"][data-kind]')].map(
    (row) => `${row.getAttribute('data-kind')}:${row.getAttribute('data-ref')}`,
  );

describe('CheckoutRevisionModal — the dialog', () => {
  const mount = (refs: readonly WorkspaceTreeRefWire[] = REFS) => {
    const onClose = vi.fn();
    const onCheckoutRef = vi.fn();
    const onCheckoutCommit = vi.fn();
    render(
      <AntApp>
        <CheckoutRevisionModal
          open
          refs={refs}
          currentRef="main"
          onClose={onClose}
          onCheckoutRef={onCheckoutRef}
          onCheckoutCommit={onCheckoutCommit}
        />
      </AntApp>,
    );
    return { onClose, onCheckoutRef, onCheckoutCommit };
  };

  it('lists the tags first, then the branches and the remote branches — and not the branch the person is on', () => {
    mount();
    expect(rows()).toEqual([
      'tag:v2026.12.1',
      'tag:release',
      'local:feature/login',
      'local:release',
      'remote:origin/main',
      'remote:origin/feature/login',
    ]);
    expect(screen.getByTestId('git-checkout-revision-ok').hasAttribute('disabled')).toBe(true);
  });

  it('typing narrows the rows, and the start of a hash gets a commit’s row ahead of them', () => {
    mount();
    type('LOGIN');
    expect(rows()).toEqual(['local:feature/login', 'remote:origin/feature/login']);
    // Hex that is also inside a ref's name: the commit first, then the ref.
    type('  FEA7  ');
    expect(rows()).toEqual(['commit:fea7']);
    type('2026');
    expect(rows()).toEqual(['commit:2026', 'tag:v2026.12.1']);
    // Three characters are no hash yet.
    type('abc');
    expect(rows()).toEqual([]);
  });

  it('a press on a row closes the dialog and takes that ref by its kind', () => {
    const { onClose, onCheckoutRef, onCheckoutCommit } = mount();
    fireEvent.click(document.querySelector('[data-kind="tag"][data-ref="release"]') as Element);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onCheckoutRef).toHaveBeenCalledWith({ name: 'release', kind: 'tag' });
    expect(onCheckoutCommit).not.toHaveBeenCalled();
  });

  it('Enter takes the ref of that exact name — a branch before a tag of the same name', () => {
    const { onClose, onCheckoutRef } = mount();
    type('release');
    enter();
    expect(onCheckoutRef).toHaveBeenCalledWith({ name: 'release', kind: 'local' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('the button takes a typed start of a hash as a commit, in lower case', () => {
    const { onClose, onCheckoutRef, onCheckoutCommit } = mount();
    type(' 1A2B3C4 ');
    fireEvent.click(screen.getByTestId('git-checkout-revision-ok'));
    expect(onCheckoutCommit).toHaveBeenCalledWith('1a2b3c4');
    expect(onCheckoutRef).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('text that is no ref’s name and no hash says so, stays open and sends nothing; typing again clears it', () => {
    const { onClose, onCheckoutRef, onCheckoutCommit } = mount();
    // A part of a name is no name: only the row's press takes it.
    type('login');
    enter();
    expect(screen.getByTestId('git-checkout-revision-miss').textContent).toBe('No commit, branch or tag by that name.');
    expect(onClose).not.toHaveBeenCalled();
    expect(onCheckoutRef).not.toHaveBeenCalled();
    expect(onCheckoutCommit).not.toHaveBeenCalled();
    type('logi');
    expect(screen.queryByTestId('git-checkout-revision-miss')).toBeNull();
  });

  it('draws the first hundred of what matches, however many refs the clone holds', () => {
    const many = Array.from(
      { length: 450 },
      (_, index): WorkspaceTreeRefWire => ({ name: `origin/topic-${index}`, kind: 'remote', sha: 'e'.repeat(40) }),
    );
    mount(many);
    expect(rows()).toHaveLength(100);
    type('topic-449');
    expect(rows()).toEqual(['remote:origin/topic-449']);
  });
});

describe('useGitBranchActions — what the dialog sends', () => {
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

  const open = async (): Promise<void> => {
    const actions = mount();
    expect(screen.queryByTestId('git-checkout-revision-input')).toBeNull();
    act(() => actions.checkoutTagOrRevision());
    await screen.findByTestId('git-checkout-revision-input');
  };

  it('a typed start of a hash goes to the host as typed and is said so', async () => {
    mockCall.mockResolvedValue({ ok: true, branch: `1a2b3c4${'0'.repeat(33)}`, switched: true });
    await open();
    type('1a2b3c4');
    enter();
    await waitFor(() => expect(screen.getByText('Checked out 1a2b3c4')).toBeTruthy());
    expect(mockCall.mock.calls).toEqual([
      ['oh.workspaceTree.switchBranch', { workspaceId: WORKSPACE, branch: '1a2b3c4' }],
    ]);
  });

  it('a hash the repository does not hold is said in words', async () => {
    mockCall.mockResolvedValue({ ok: false, reason: 'unknown-branch', detail: 'beef1234' });
    await open();
    type('beef1234');
    enter();
    await waitFor(() =>
      expect(screen.getByText('Could not check out beef1234: No commit, branch or tag by that name.')).toBeTruthy(),
    );
  });

  it('a tag’s row goes out as the commit the tag names', async () => {
    mockCall.mockResolvedValue({ ok: true, branch: TAG_COMMIT, switched: true });
    await open();
    fireEvent.click(document.querySelector('[data-kind="tag"][data-ref="v2026.12.1"]') as Element);
    await waitFor(() => expect(screen.getByText('Checked out v2026.12.1')).toBeTruthy());
    expect(mockCall.mock.calls).toEqual([
      ['oh.workspaceTree.switchBranch', { workspaceId: WORKSPACE, branch: TAG_COMMIT }],
    ]);
  });

  it('a branch’s row goes out by its name', async () => {
    mockCall.mockResolvedValue({ ok: true, branch: 'feature/login', switched: true });
    await open();
    fireEvent.click(document.querySelector('[data-kind="local"][data-ref="feature/login"]') as Element);
    await waitFor(() => expect(mockCall).toHaveBeenCalledTimes(1));
    expect(mockCall.mock.calls[0]).toEqual([
      'oh.workspaceTree.switchBranch',
      { workspaceId: WORKSPACE, branch: 'feature/login' },
    ]);
  });

  it('a remote branch’s row checks out its local branch, as its Checkout does everywhere', async () => {
    mockCall.mockResolvedValue({ ok: true, branch: 'feature/login', switched: true });
    await open();
    fireEvent.click(document.querySelector('[data-kind="remote"][data-ref="origin/feature/login"]') as Element);
    await waitFor(() => expect(mockCall).toHaveBeenCalledTimes(1));
    expect(mockCall.mock.calls[0]).toEqual([
      'oh.workspaceTree.switchBranch',
      { workspaceId: WORKSPACE, branch: 'feature/login' },
    ]);
  });
});
