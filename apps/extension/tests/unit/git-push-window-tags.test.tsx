// @vitest-environment jsdom
/**
 * The Push window's "Push tags": a tick on the footer's left with a
 * dropdown beside it. The tick is off each time the window opens and
 * greyed in a repo with no tag; the dropdown wakes with the tick and
 * stands at All. Push hands the caller's routine the choice — nothing
 * while the tick is off — and the routine's answer is worded by
 * `pushTagsSaid`: how many tags the remote took, and a line of its own
 * for the tags it holds at another commit and for a push of tags that
 * failed. Through the branch actions the choice reaches the host's push
 * call, and a push with the tick off names no tag at all.
 */

import type {
  WorkspaceTreeCompareRefsWire,
  WorkspaceTreePushWire,
  WorkspaceTreeRefWire,
} from '@openheaders/core/bridge';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App as AntApp } from 'antd';
import type React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockCall, snapshot } = vi.hoisted(() => ({
  mockCall: vi.fn(),
  snapshot: {
    bound: true,
    rootDir: '/private/tmp/john-doe/repo/ws',
    status: {
      bound: true,
      repo: true,
      branch: 'main',
      headSha: 'a'.repeat(40),
      upstream: 'origin/main',
    },
    refs: [] as Array<{ name: string; kind: 'local' | 'remote' | 'tag'; sha: string }>,
    current: 'main',
  },
}));

vi.mock('@openheaders/core/bridge', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@openheaders/core/bridge')>();
  return {
    ...actual,
    hostBridge: { call: mockCall, subscribe: () => () => undefined, broadcast: vi.fn(), presence: vi.fn() },
  };
});

// The times follow the clock-format setting, whose registry this pin does not load.
vi.mock('@openheaders/ui/workbench/components/panels/git/use-log-hour-cycle', () => ({
  useLogHourCycle: () => 'h23',
}));

// The code editors stay out of jsdom: no test here opens a diff or a conflict.
vi.mock('@openheaders/ui/workbench/components/panels/git/DiffModal', () => ({ default: () => null }));
vi.mock('@openheaders/ui/shared/merge-editor', () => ({ MergeConflictModal: () => null }));

vi.mock('@openheaders/ui/workbench/stores/git-status-store', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@openheaders/ui/workbench/stores/git-status-store')>()),
  useWorkspaceGitSnapshot: () => snapshot,
}));

import {
  type GitBranchActions,
  useGitBranchActions,
} from '@openheaders/ui/workbench/components/panels/git/branch-actions/use-git-branch-actions';
import PushCommitsModal from '@openheaders/ui/workbench/components/panels/git/push/PushCommitsModal';
import { pushTagsSaid } from '@openheaders/ui/workbench/components/panels/git/push/push-tags-said';
import {
  hasTagToPush,
  PUSH_TAGS_SCOPES,
  type PushTagsChoice,
} from '@openheaders/ui/workbench/components/panels/git/push/push-window-model';

const BRANCHES: WorkspaceTreeRefWire[] = [
  { name: 'main', kind: 'local', sha: 'a'.repeat(40) },
  { name: 'origin/main', kind: 'remote', sha: 'd'.repeat(40) },
];
const TAG: WorkspaceTreeRefWire = { name: 'v2026.12.2', kind: 'tag', sha: 'a'.repeat(40) };

const outgoing: WorkspaceTreeCompareRefsWire = {
  ok: true,
  current: 'main',
  ref: 'origin/main',
  onlyInCurrent: [
    {
      sha: 'a'.repeat(40),
      parents: [],
      authorName: 'John Doe',
      authorEmail: 'john@openheaders.io',
      authoredAt: '2026-12-29T10:00:00.000Z',
      subject: 'readme: notes for the team',
      coAuthors: [],
      files: [{ path: 'README.md', status: 'M' }],
    },
  ],
  onlyInRef: [],
};

beforeAll(() => {
  class ResizeObserverStub implements ResizeObserver {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
  if (typeof Element.prototype.scrollIntoView !== 'function') {
    Element.prototype.scrollIntoView = () => undefined;
  }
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

/** What the host answers a push with, case by case. */
let pushAnswer: WorkspaceTreePushWire;

beforeEach(() => {
  snapshot.refs = [...BRANCHES, TAG];
  pushAnswer = { ok: true, pushed: true, remoteSha: 'a'.repeat(40) };
  mockCall.mockReset();
  mockCall.mockImplementation((type: string) => {
    if (type === 'oh.workspaceTree.compareRefs') return Promise.resolve(outgoing);
    if (type === 'oh.workspaceTree.push') return Promise.resolve(pushAnswer);
    return Promise.resolve({ ok: true });
  });
});

afterEach(cleanup);

const tick = (): HTMLInputElement => {
  const marked = screen.getByTestId('git-push-tags');
  const input = marked instanceof HTMLInputElement ? marked : marked.querySelector('input[type="checkbox"]');
  if (!(input instanceof HTMLInputElement)) throw new Error('the tick has no checkbox');
  return input;
};

/** The dropdown's own box, wherever the test id lands on it. */
const which = (): HTMLElement => {
  const marked = screen.getByTestId('git-push-tags-which');
  const box = marked.closest<HTMLElement>('.ant-select') ?? marked;
  return box;
};
const whichOff = (): boolean => which().classList.contains('ant-select-disabled');

const pickWhich = async (label: string): Promise<void> => {
  const opener = which().querySelector<HTMLElement>('.ant-select-selector, .ant-select-content') ?? which();
  fireEvent.mouseDown(opener);
  fireEvent.click(opener);
  const option = await waitFor(() => {
    const found = [...document.querySelectorAll<HTMLElement>('.ant-select-item-option')].find(
      (el) => el.textContent === label,
    );
    if (found === undefined) throw new Error(`no option ${label}`);
    return found;
  });
  fireEvent.click(option);
};

/** Mounts the window with its one outgoing commit listed; answers the choices Push handed over. */
async function openWindow(): Promise<{ confirmed: PushTagsChoice[]; reopen: () => Promise<void> }> {
  const confirmed: PushTagsChoice[] = [];
  const onConfirm = async (tags: PushTagsChoice): Promise<void> => {
    confirmed.push(tags);
  };
  const view = render(<PushCommitsModal workspaceId="ws-1" open onClose={() => undefined} onConfirm={onConfirm} />);
  const listed = (): Promise<void> =>
    waitFor(() => expect(screen.getByTestId('git-push-confirm').hasAttribute('disabled')).toBe(false));
  await listed();
  return {
    confirmed,
    reopen: async () => {
      view.rerender(
        <PushCommitsModal workspaceId="ws-1" open={false} onClose={() => undefined} onConfirm={onConfirm} />,
      );
      view.rerender(<PushCommitsModal workspaceId="ws-1" open onClose={() => undefined} onConfirm={onConfirm} />);
      await listed();
    },
  };
}

const pressPush = async (): Promise<void> => {
  await act(async () => {
    fireEvent.click(screen.getByTestId('git-push-confirm'));
    await Promise.resolve();
  });
};

describe('The Push window’s Push tags', () => {
  it('opens with the tick off and its dropdown greyed at All; Push hands over no tag', async () => {
    const { confirmed } = await openWindow();
    expect(tick().checked).toBe(false);
    expect(tick().disabled).toBe(false);
    expect(whichOff()).toBe(true);
    expect(which().textContent).toContain('All');

    await pressPush();
    expect(confirmed).toEqual([null]);
  });

  it('ticked, the dropdown wakes and Push hands over All', async () => {
    const { confirmed } = await openWindow();
    fireEvent.click(tick());
    expect(tick().checked).toBe(true);
    expect(whichOff()).toBe(false);

    await pressPush();
    expect(confirmed).toEqual(['all']);
  });

  it('Current Branch picked, Push hands over the branch’s tags', async () => {
    const { confirmed } = await openWindow();
    fireEvent.click(tick());
    await pickWhich('Current Branch');
    await waitFor(() => expect(which().textContent).toContain('Current Branch'));

    await pressPush();
    expect(confirmed).toEqual(['branch']);
  });

  it('unticked again, the choice stays behind: Push hands over no tag', async () => {
    const { confirmed } = await openWindow();
    fireEvent.click(tick());
    await pickWhich('Current Branch');
    fireEvent.click(tick());
    expect(whichOff()).toBe(true);

    await pressPush();
    expect(confirmed).toEqual([null]);
  });

  it('opened again, the tick is off and the dropdown back at All', async () => {
    const { confirmed, reopen } = await openWindow();
    fireEvent.click(tick());
    await pickWhich('Current Branch');
    await reopen();
    expect(tick().checked).toBe(false);
    expect(which().textContent).toContain('All');
    expect(which().textContent).not.toContain('Current Branch');

    await pressPush();
    expect(confirmed).toEqual([null]);
  });

  it('in a repo with no tag the tick is greyed and Push hands over no tag', async () => {
    snapshot.refs = [...BRANCHES];
    const { confirmed } = await openWindow();
    expect(tick().disabled).toBe(true);
    expect(tick().checked).toBe(false);
    expect(whichOff()).toBe(true);

    await pressPush();
    expect(confirmed).toEqual([null]);
  });
});

describe('The tick’s facts and what a push says of its tags', () => {
  it('a tag in the repo is what the tick offers; branches alone offer nothing', () => {
    expect(hasTagToPush([...BRANCHES, TAG])).toBe(true);
    expect(hasTagToPush(BRANCHES)).toBe(false);
    expect(hasTagToPush([])).toBe(false);
    expect(PUSH_TAGS_SCOPES).toEqual(['all', 'branch']);
  });

  const t = (key: string, params?: Record<string, unknown>): string => `${key} ${JSON.stringify(params ?? {})}`;

  it('says how many tags went, and nothing more when all went', () => {
    expect(pushTagsSaid({ sent: ['v2026.12.2', 'nightly-2026-12-29'], exists: [] }, t)).toEqual({
      sent: 'workbench.gitPush.tags.sent {"count":2}',
      problems: [],
    });
    expect(pushTagsSaid({ sent: [], exists: [] }, t)).toEqual({
      sent: 'workbench.gitPush.tags.sent {"count":0}',
      problems: [],
    });
  });

  it('names the tags the remote holds elsewhere on one line, and a failed push of tags on another', () => {
    expect(
      pushTagsSaid({ sent: ['made-later'], exists: ['v2026.12.2', 'v2026.12.3'], failed: 'remote: declined' }, t),
    ).toEqual({
      sent: 'workbench.gitPush.tags.sent {"count":1}',
      problems: [
        'workbench.gitPush.tags.exists {"names":"v2026.12.2, v2026.12.3"}',
        'workbench.gitPush.tags.failed {"detail":"remote: declined"}',
      ],
    });
  });
});

describe('The branch actions’ Push, through the window', () => {
  const pushCalls = (): unknown[][] => mockCall.mock.calls.filter(([type]) => type === 'oh.workspaceTree.push');

  async function openFromActions(): Promise<void> {
    let actions: GitBranchActions | null = null;
    const Probe: React.FC = () => {
      actions = useGitBranchActions({ workspaceId: 'ws-1', currentRef: 'main', refs: snapshot.refs });
      return <>{actions.dialogs}</>;
    };
    render(
      <AntApp>
        <Probe />
      </AntApp>,
    );
    const mounted = actions as GitBranchActions | null;
    if (mounted === null) throw new Error('the hook did not mount');
    act(() => mounted.push());
    await waitFor(() => expect(screen.getByTestId('git-push-confirm').hasAttribute('disabled')).toBe(false));
  }

  it('the tick off: the push names no tag and says no word of tags', async () => {
    await openFromActions();
    await pressPush();
    await waitFor(() => expect(pushCalls()).toEqual([['oh.workspaceTree.push', { workspaceId: 'ws-1' }]]));
    expect(await screen.findByText('Pushed')).toBeTruthy();
    expect(screen.queryByText(/Tags sent/)).toBeNull();
  });

  it('ticked at Current Branch: the push names the branch’s tags, and says how many went and which the remote holds elsewhere', async () => {
    pushAnswer = {
      ok: true,
      pushed: true,
      remoteSha: 'a'.repeat(40),
      tags: { sent: ['nightly-2026-12-29'], exists: ['v2026.12.2'] },
    };
    await openFromActions();
    fireEvent.click(tick());
    await pickWhich('Current Branch');
    await pressPush();
    await waitFor(() =>
      expect(pushCalls()).toEqual([['oh.workspaceTree.push', { workspaceId: 'ws-1', tags: 'branch' }]]),
    );
    expect(await screen.findByText('Pushed')).toBeTruthy();
    expect(await screen.findByText('Tags sent: 1')).toBeTruthy();
    expect(await screen.findByText('Not sent, the remote has a different tag by that name: v2026.12.2')).toBeTruthy();
  });

  it('a push of tags that failed is said beside the branch that went', async () => {
    pushAnswer = {
      ok: true,
      pushed: true,
      remoteSha: 'a'.repeat(40),
      tags: { sent: [], exists: [], failed: 'fatal: unable to access the remote' },
    };
    await openFromActions();
    fireEvent.click(tick());
    await pressPush();
    await waitFor(() => expect(pushCalls()).toEqual([['oh.workspaceTree.push', { workspaceId: 'ws-1', tags: 'all' }]]));
    expect(await screen.findByText('Pushed')).toBeTruthy();
    expect(await screen.findByText('Could not push the tags: fatal: unable to access the remote')).toBeTruthy();
  });

  it('a rejected push raises the prompt, and the push after its merge names no tag', async () => {
    pushAnswer = { ok: false, reason: 'rejected' };
    await openFromActions();
    fireEvent.click(tick());
    await pressPush();
    await waitFor(() => expect(pushCalls()).toHaveLength(1));
    expect(pushCalls()[0]).toEqual(['oh.workspaceTree.push', { workspaceId: 'ws-1', tags: 'all' }]);

    pushAnswer = { ok: true, pushed: true, remoteSha: 'a'.repeat(40) };
    mockCall.mockImplementation((type: string) => {
      if (type === 'oh.workspaceTree.compareRefs') return Promise.resolve(outgoing);
      if (type === 'oh.workspaceTree.push') return Promise.resolve(pushAnswer);
      if (type === 'oh.workspaceTree.pull')
        return Promise.resolve({ ok: true, upToDate: false, sha: 'e'.repeat(40), applied: 1 });
      return Promise.resolve({ ok: true });
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Merge' }));
    await waitFor(() => expect(pushCalls()).toHaveLength(2));
    expect(pushCalls()[1]).toEqual(['oh.workspaceTree.push', { workspaceId: 'ws-1' }]);
  });
});
