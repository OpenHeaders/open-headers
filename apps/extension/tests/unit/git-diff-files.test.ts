// @vitest-environment jsdom
/**
 * The files a diff is one of — a surface says the files it lists for a
 * pair of revisions; a diff of one of them knows where it stands and
 * which diffs are beside it, and a step turns its tab, or the shell's
 * window, into the diff of the file beside it.
 */

import '@openheaders/ui/workbench/settings/schema/workspace-sharing';
import {
  gitDiffFilePlace,
  listGitDiffFiles,
  useGitDiffFileStep,
} from '@openheaders/ui/workbench/components/panels/git/diff/git-diff-files';
import {
  closeWindowedGitDiff,
  type GitDiffTabs,
  getWindowedGitDiff,
  moveGitDiffToWindow,
  registerGitDiffTabs,
  stepGitDiffTab,
  stepWindowedGitDiff,
} from '@openheaders/ui/workbench/components/panels/git/diff/git-diff-place';
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  initSettingsStore,
} from '@openheaders/ui/workbench/settings/store';
import type { GitDiffSource } from '@openheaders/ui/workbench/types';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

class NoopDictStorage implements DictStorage {
  async load(_scope: SettingScope): Promise<Record<string, unknown>> {
    return {};
  }
  async save(): Promise<void> {}
  subscribe(): () => void {
    return () => {};
  }
}

const SHA = 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678';
const BASE = 'ffeeddccbbaa99887766554433221100ffeeddcc';
const PATHS = ['requests/john-doe.yaml', 'requests/openheaders-io.yaml', 'notes/orders.md'];
const working = (workspaceId: string, path: string): GitDiffSource => ({ kind: 'working', workspaceId, path });

let leave: (() => void) | null = null;

beforeEach(async () => {
  __resetStoreForTests();
  configureSettingsStorage(new NoopDictStorage());
  await initSettingsStore();
});

afterEach(() => {
  cleanup();
  leave?.();
  leave = null;
  closeWindowedGitDiff();
  __resetStoreForTests();
});

describe('where a diff’s file stands', () => {
  it('is nowhere while no surface has listed the file', () => {
    expect(gitDiffFilePlace(working('ws-unlisted', PATHS[0]))).toBeNull();
    listGitDiffFiles({ kind: 'working', workspaceId: 'ws-unlisted' }, [PATHS[1]]);
    expect(gitDiffFilePlace(working('ws-unlisted', PATHS[0]))).toBeNull();
  });

  it('is its place in the list, with the diffs of the files before and after it', () => {
    listGitDiffFiles({ kind: 'working', workspaceId: 'ws-john-doe' }, PATHS);
    expect(gitDiffFilePlace(working('ws-john-doe', PATHS[1]))).toEqual({
      at: 1,
      count: 3,
      previous: working('ws-john-doe', PATHS[0]),
      next: working('ws-john-doe', PATHS[2]),
    });
  });

  it('has no diff before the first file and none after the last', () => {
    listGitDiffFiles({ kind: 'working', workspaceId: 'ws-ends' }, PATHS);
    expect(gitDiffFilePlace(working('ws-ends', PATHS[0]))?.previous).toBeNull();
    expect(gitDiffFilePlace(working('ws-ends', PATHS[2]))?.next).toBeNull();
  });

  it('keeps one list for each pair of revisions: the working tree’s, a commit’s, a range’s', () => {
    const workspaceId = 'ws-revisions';
    listGitDiffFiles({ kind: 'working', workspaceId }, [PATHS[0], PATHS[1]]);
    listGitDiffFiles({ kind: 'commit', workspaceId, sha: SHA }, [PATHS[1]]);
    listGitDiffFiles({ kind: 'commit', workspaceId, sha: SHA, base: BASE }, [PATHS[2], PATHS[1]]);
    expect(gitDiffFilePlace(working(workspaceId, PATHS[1]))?.count).toBe(2);
    expect(gitDiffFilePlace({ kind: 'commit', workspaceId, sha: SHA, path: PATHS[1] })).toEqual({
      at: 0,
      count: 1,
      previous: null,
      next: null,
    });
    expect(gitDiffFilePlace({ kind: 'commit', workspaceId, sha: SHA, base: BASE, path: PATHS[1] })?.previous).toEqual({
      kind: 'commit',
      workspaceId,
      sha: SHA,
      base: BASE,
      path: PATHS[2],
    });
  });
});

describe('the step a diff’s toolbar is given', () => {
  it('follows the list as its surface says it again, and shows the diff beside it on a press', () => {
    const source = working('ws-hook', PATHS[1]);
    const step = vi.fn<(to: GitDiffSource) => void>();
    const { result } = renderHook(() => useGitDiffFileStep(source, step));
    expect(result.current).toBeUndefined();

    act(() => listGitDiffFiles({ kind: 'working', workspaceId: 'ws-hook' }, PATHS));
    expect(result.current).toMatchObject({ at: 1, count: 3 });
    result.current?.onNext?.();
    expect(step).toHaveBeenLastCalledWith(working('ws-hook', PATHS[2]));
    result.current?.onPrevious?.();
    expect(step).toHaveBeenLastCalledWith(working('ws-hook', PATHS[0]));

    act(() => listGitDiffFiles({ kind: 'working', workspaceId: 'ws-hook' }, [PATHS[1]]));
    expect(result.current).toEqual({ at: 0, count: 1 });

    act(() => listGitDiffFiles({ kind: 'working', workspaceId: 'ws-hook' }, [PATHS[0]]));
    expect(result.current).toBeUndefined();
  });
});

describe('a step to the file beside it', () => {
  const from = working('ws-step', PATHS[0]);
  const to = working('ws-step', PATHS[1]);

  it('turns the diff’s tab into that file’s, through the shell', () => {
    const tabs = {
      shows: vi.fn<GitDiffTabs['shows']>(() => false),
      open: vi.fn<GitDiffTabs['open']>(),
      close: vi.fn<GitDiffTabs['close']>(),
      name: vi.fn<GitDiffTabs['name']>(),
      step: vi.fn<GitDiffTabs['step']>(),
    };
    leave = registerGitDiffTabs(() => tabs);
    stepGitDiffTab(from, to);
    expect(tabs.step).toHaveBeenCalledWith(from, to);
    expect(tabs.open).not.toHaveBeenCalled();
    expect(tabs.close).not.toHaveBeenCalled();
  });

  it('does nothing in a tab while no shell holds tabs', () => {
    expect(() => stepGitDiffTab(from, to)).not.toThrow();
  });

  it('changes the file of the shell’s window, and opens no window where none is held', () => {
    stepWindowedGitDiff(to);
    expect(getWindowedGitDiff()).toBeNull();
    moveGitDiffToWindow(from);
    expect(getWindowedGitDiff()).toEqual(from);
    stepWindowedGitDiff(to);
    expect(getWindowedGitDiff()).toEqual(to);
  });
});
