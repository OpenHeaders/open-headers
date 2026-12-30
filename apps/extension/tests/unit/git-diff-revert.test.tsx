// @vitest-environment jsdom
/**
 * A change given up in a diff — offered for a tracked file's working
 * tree against HEAD with text on both sides, and for no other pair; the
 * host is asked to put the text without the change in the place of the
 * text the diff showed, and nothing says it was done; a file that
 * changed meanwhile, and a write that was refused, are said; the surface
 * is told to read its pair again after every answer.
 */

import type { WorkspaceTreeFileDiffPairWire } from '@openheaders/core/bridge';
import type { GitDiffSource } from '@openheaders/ui/workbench/types';
import { act, cleanup, renderHook, screen } from '@testing-library/react';
import { App as AntApp } from 'antd';
import type React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockCall } = vi.hoisted(() => ({ mockCall: vi.fn() }));

vi.mock('@openheaders/core/bridge', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@openheaders/core/bridge')>();
  return {
    ...actual,
    hostBridge: { call: mockCall, subscribe: () => () => undefined, broadcast: vi.fn(), presence: vi.fn() },
  };
});

import { useGitDiffRevert } from '@openheaders/ui/workbench/components/panels/git/diff/use-git-diff-revert';

const PATH = 'requests/openheaders-io.yaml';
const WORKING: GitDiffSource = { kind: 'working', workspaceId: 'ws-john-doe', path: PATH };
const COMMIT: GitDiffSource = {
  kind: 'commit',
  workspaceId: 'ws-john-doe',
  path: PATH,
  sha: 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678',
};
const OLD = 'name: John Doe\nurl: https://openheaders.io\n';
const NEW = 'name: John Doe\nurl: https://api.openheaders.io\ntimeout: 30\n';
const WITHOUT_THE_CHANGE = 'name: John Doe\nurl: https://openheaders.io\ntimeout: 30\n';

function makePair(overrides: Partial<WorkspaceTreeFileDiffPairWire> = {}): WorkspaceTreeFileDiffPairWire {
  return {
    path: PATH,
    oldContent: OLD,
    newContent: NEW,
    binary: false,
    tooLarge: false,
    oldSize: OLD.length,
    newSize: NEW.length,
    ...overrides,
  };
}

const wrapper = ({ children }: { children: React.ReactNode }) => <AntApp>{children}</AntApp>;

function offered(source: GitDiffSource | null, diff: WorkspaceTreeFileDiffPairWire | null) {
  const onAnswered = vi.fn();
  const { result } = renderHook(() => useGitDiffRevert(source, diff, onAnswered), { wrapper });
  return { revert: result.current, onAnswered };
}

beforeEach(() => {
  mockCall.mockResolvedValue({ ok: true });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('a change given up in a diff', () => {
  it('is offered for a tracked file’s working tree against HEAD, text on both sides', () => {
    expect(offered(WORKING, makePair()).revert).toBeDefined();
  });

  it.each([
    ['a commit’s pair', COMMIT, makePair()],
    ['a pair not read yet', WORKING, null],
    ['a file HEAD does not hold', WORKING, makePair({ oldContent: null })],
    ['a file deleted on disk', WORKING, makePair({ newContent: null })],
    ['a binary file', WORKING, makePair({ binary: true, oldContent: null, newContent: null })],
    ['a file over the cap', WORKING, makePair({ tooLarge: true, oldContent: null, newContent: null })],
    ['a text whose bytes did not all read', WORKING, makePair({ newContent: 'name: John \uFFFD Doe\n' })],
  ])('is not offered for %s', (_name, source, diff) => {
    expect(offered(source, diff).revert).toBeUndefined();
    expect(offered(null, diff).revert).toBeUndefined();
  });

  it('asks the host to put the text without the change in the place of the text the diff showed, and says nothing', async () => {
    const { revert, onAnswered } = offered(WORKING, makePair());
    await act(async () => revert?.onRevert(WITHOUT_THE_CHANGE));
    expect(mockCall.mock.calls).toEqual([
      [
        'oh.workspaceTree.replaceFileText',
        { workspaceId: 'ws-john-doe', path: PATH, was: NEW, text: WITHOUT_THE_CHANGE },
      ],
    ]);
    expect(onAnswered).toHaveBeenCalledTimes(1);
    expect(document.querySelector('.ant-notification-notice')).toBeNull();
  });

  it('says a file that changed meanwhile in a sentence, and has the pair read again', async () => {
    mockCall.mockResolvedValue({ ok: false, reason: 'changed' });
    const { revert, onAnswered } = offered(WORKING, makePair());
    await act(async () => revert?.onRevert(WITHOUT_THE_CHANGE));
    expect(await screen.findByText('Nothing was written: the file changed after this diff was read.')).toBeTruthy();
    expect(onAnswered).toHaveBeenCalledTimes(1);
  });

  it.each([
    [
      'a busy repository',
      { ok: false, reason: 'index-locked' },
      'Another Git process is using this repository. Try again in a moment.',
    ],
    [
      'a refusal with its own words',
      { ok: false, reason: 'write-failed', detail: '"linked/" is a link, on the way to "linked/victim.txt"' },
      'Could not write the file: "linked/" is a link, on the way to "linked/victim.txt"',
    ],
    ['a refusal with none', { ok: false, reason: 'op-in-progress' }, 'Could not write the file: op-in-progress'],
  ])('says %s in a sentence', async (_name, answer, said) => {
    mockCall.mockResolvedValue(answer);
    const { revert } = offered(WORKING, makePair());
    await act(async () => revert?.onRevert(WITHOUT_THE_CHANGE));
    expect(await screen.findByText(said)).toBeTruthy();
  });

  it('says a call that never answered, and does not have the pair read again', async () => {
    mockCall.mockRejectedValue(new Error('the host is not reachable'));
    const { revert, onAnswered } = offered(WORKING, makePair());
    await act(async () => revert?.onRevert(WITHOUT_THE_CHANGE));
    expect(await screen.findByText('Could not write the file: the host is not reachable')).toBeTruthy();
    expect(onAnswered).not.toHaveBeenCalled();
  });
});
