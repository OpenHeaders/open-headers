// @vitest-environment jsdom
/**
 * A file's diff in an editor tab — the opener mints one tab a pair and
 * switches to it when asked again; the open the log, Compare and the
 * Push window share sends a diff to its tab and fetches nothing, or
 * fetches for the surface's own window where the setting or the surface
 * says so; the tab reads its own pair (a working-tree pair again with
 * every status frame), names its file to the strip, says a failed read
 * in a sentence, and its gear's tick moves it to the separate window.
 */

import '@openheaders/ui/workbench/settings/schema/workspace-sharing';
import type { WorkspaceTreeFileDiffPairWire } from '@openheaders/core/bridge';
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  get as getSetting,
  initSettingsStore,
  set as setSetting,
} from '@openheaders/ui/workbench/settings/store';
import type { GitDiffSource, WorkbenchTab } from '@openheaders/ui/workbench/types';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockCall, jump, snapshot } = vi.hoisted(() => ({
  mockCall: vi.fn(),
  jump: vi.fn(),
  snapshot: { status: { branch: 'main' } as { branch: string } | null },
}));

vi.mock('@openheaders/core/bridge', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@openheaders/core/bridge')>();
  return {
    ...actual,
    hostBridge: { call: mockCall, subscribe: () => () => undefined, broadcast: vi.fn(), presence: vi.fn() },
  };
});

vi.mock('@openheaders/ui/workbench/stores/git-status-store', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@openheaders/ui/workbench/stores/git-status-store')>()),
  useWorkspaceGitSnapshot: (workspaceId: string | null) => ({ status: workspaceId === null ? null : snapshot.status }),
}));

// The code editors stay out of jsdom: the body is a stand-in that says what it was handed.
vi.mock('@openheaders/ui/workbench/components/panels/git/diff/GitDiffBody', () => ({
  default: (props: {
    diff: WorkspaceTreeFileDiffPairWire;
    height: string;
    sides?: { old: string; new: string };
    revert?: { onRevert: (text: string) => void };
    onJumpToSource?: () => void;
    windowChoice?: { separate: boolean; onToggle: () => void };
  }) => (
    <div>
      <span data-testid="diff-body">
        {[props.diff.path, props.height, props.sides?.old, props.sides?.new, props.windowChoice?.separate].join('|')}
      </span>
      <span data-testid="diff-revert">{props.revert === undefined ? 'no revert' : 'revert'}</span>
      <button type="button" data-testid="jump" onClick={props.onJumpToSource} />
      <button type="button" data-testid="tick" onClick={props.windowChoice?.onToggle} />
    </div>
  ),
}));

// The file's name is the workspace's to give; this pin holds no workspace.
vi.mock('@openheaders/ui/workbench/components/panels/git/use-workspace-file-namer', () => ({
  useWorkspaceFileNamer: () => (path: string) => (path === 'requests/openheaders-io.yaml' ? 'Health Check' : path),
}));
vi.mock('@openheaders/ui/workbench/components/panels/git/use-jump-to-source', () => ({
  useJumpToSource: () => jump,
}));

import GitDiffTab from '@openheaders/ui/workbench/components/panels/git/diff/GitDiffTab';
import { useGitDiffShownPath } from '@openheaders/ui/workbench/components/panels/git/diff/git-diff-files';
import {
  closeWindowedGitDiff,
  type GitDiffTabs,
  getWindowedGitDiff,
  registerGitDiffTabs,
} from '@openheaders/ui/workbench/components/panels/git/diff/git-diff-place';
import { readGitDiffPairAhead } from '@openheaders/ui/workbench/components/panels/git/diff/use-git-diff-pair';
import { useFileDiff } from '@openheaders/ui/workbench/components/panels/git/use-file-diff';
import { useGitOpeners } from '@openheaders/ui/workbench/hooks/tab-openers/git-openers';

class NoopDictStorage implements DictStorage {
  async load(_scope: SettingScope): Promise<Record<string, unknown>> {
    return {};
  }
  async save(): Promise<void> {}
  subscribe(): () => void {
    return () => {};
  }
}

const PATH = 'requests/openheaders-io.yaml';
const SHA = 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678';
const BASE = 'ffeeddccbbaa99887766554433221100ffeeddcc';
const WORKING: GitDiffSource = { kind: 'working', workspaceId: 'ws-john-doe', path: PATH };
const COMMIT: GitDiffSource = { kind: 'commit', workspaceId: 'ws-john-doe', path: PATH, sha: SHA };

function makePair(overrides: Partial<WorkspaceTreeFileDiffPairWire> = {}): WorkspaceTreeFileDiffPairWire {
  return {
    path: PATH,
    oldContent: 'name: John Doe\n',
    newContent: 'name: John Doe\nurl: https://openheaders.io\n',
    binary: false,
    tooLarge: false,
    oldSize: 15,
    newSize: 43,
    ...overrides,
  };
}

function makeTab(overrides: Partial<WorkbenchTab> = {}): WorkbenchTab {
  return { id: 'edit-john-doe', label: 'John Doe', ruleType: 'header', dirty: false, mode: 'edit', ...overrides };
}

const held = {
  shows: vi.fn<GitDiffTabs['shows']>(() => false),
  open: vi.fn<GitDiffTabs['open']>(),
  close: vi.fn<GitDiffTabs['close']>(),
  name: vi.fn<GitDiffTabs['name']>(),
  step: vi.fn<GitDiffTabs['step']>(),
};
let leave: (() => void) | null = null;
const holdTabs = (): void => {
  leave = registerGitDiffTabs(() => held);
};

beforeEach(async () => {
  __resetStoreForTests();
  configureSettingsStorage(new NoopDictStorage());
  await initSettingsStore();
  snapshot.status = { branch: 'main' };
  mockCall.mockResolvedValue({ ok: true, diff: makePair() });
});

afterEach(() => {
  cleanup();
  leave?.();
  leave = null;
  closeWindowedGitDiff();
  vi.clearAllMocks();
  __resetStoreForTests();
});

describe('the opener of a diff’s tab', () => {
  function openers(allTabs: WorkbenchTab[]) {
    const context = {
      allTabs,
      addTab: vi.fn<(tab: WorkbenchTab) => void>(),
      switchTab: vi.fn<(tabId: string) => void>(),
      updateTab: vi.fn<(tabId: string, updates: Partial<WorkbenchTab>) => void>(),
      setPendingRenameTabId: vi.fn<(id: string | null) => void>(),
    };
    const { result } = renderHook(() => useGitOpeners(context));
    return { context, openGitDiff: result.current.openGitDiff };
  }

  it('mints a read-only tab that carries the pair, seeded with the path, under an id of its own', () => {
    const { context, openGitDiff } = openers([makeTab()]);
    openGitDiff(COMMIT);
    expect(context.addTab.mock.calls).toEqual([
      [
        {
          id: expect.stringMatching(/^git-diff-\d+-[a-z0-9]+$/),
          label: PATH,
          ruleType: '',
          dirty: false,
          mode: 'git-diff',
          gitDiff: COMMIT,
        },
      ],
    ]);
  });

  it('switches to the tab that holds a pair already open, whatever file that tab was opened for', () => {
    const open = makeTab({ id: 'git-diff-1798632000000-k3x9qa', mode: 'git-diff', gitDiff: WORKING });
    const { context, openGitDiff } = openers([makeTab(), open]);
    openGitDiff({ ...WORKING });
    expect(context.switchTab.mock.calls).toEqual([[open.id]]);
    expect(context.addTab).not.toHaveBeenCalled();
  });

  it('mints a tab for a file whose first tab has stepped on to another', () => {
    const stepped = makeTab({
      id: 'git-diff-1798632000000-k3x9qa',
      mode: 'git-diff',
      gitDiff: { ...WORKING, path: 'requests/status-openheaders-io.yaml' },
    });
    const { context, openGitDiff } = openers([stepped]);
    openGitDiff(WORKING);
    expect(context.switchTab).not.toHaveBeenCalled();
    expect(context.addTab).toHaveBeenCalledTimes(1);
    expect(context.addTab.mock.calls[0][0].id).not.toBe(stepped.id);
  });
});

describe('the open the log, Compare and the Push window share', () => {
  it('sends the diff to its tab — the pair read once, ahead of the tab — and holds no pair of its own', async () => {
    holdTabs();
    const { result } = renderHook(() => useFileDiff('ws-john-doe'));
    await act(() => result.current.open(SHA, PATH, BASE));
    await waitFor(() => expect(held.open.mock.calls).toEqual([[{ ...COMMIT, base: BASE }]]));
    expect(mockCall.mock.calls).toEqual([
      ['oh.workspaceTree.fileDiff', { workspaceId: 'ws-john-doe', sha: SHA, path: PATH, base: BASE }],
    ]);
    expect(result.current.diff).toBeNull();
  });

  it('fetches for the surface’s own window where the setting says the separate window, and says what the pair is of', async () => {
    holdTabs();
    setSetting('diffViewer.separateWindow', true);
    const { result } = renderHook(() => useFileDiff('ws-john-doe'));
    await act(() => result.current.open(SHA, PATH));
    expect(held.open).not.toHaveBeenCalled();
    expect(mockCall.mock.calls).toEqual([
      ['oh.workspaceTree.fileDiff', { workspaceId: 'ws-john-doe', sha: SHA, path: PATH }],
    ]);
    expect(result.current.diff).toEqual(makePair());
    expect(result.current.sides).toEqual({ old: 'a1b2c3d4^', new: 'a1b2c3d4' });
    expect(result.current.source).toEqual(COMMIT);
  });

  it('never leaves a surface that is itself a window, and names no pair for a tab', async () => {
    holdTabs();
    const { result } = renderHook(() => useFileDiff('ws-john-doe', 'window'));
    await act(() => result.current.open(SHA, PATH, BASE));
    expect(held.open).not.toHaveBeenCalled();
    expect(mockCall.mock.calls).toEqual([
      ['oh.workspaceTree.fileDiff', { workspaceId: 'ws-john-doe', sha: SHA, path: PATH, base: BASE }],
    ]);
    expect(result.current.sides).toEqual({ old: 'ffeeddcc', new: 'a1b2c3d4' });
    expect(result.current.source).toBeUndefined();
  });
});

describe('a diff’s tab', () => {
  it('reads the working tree’s pair and shows it full height, in a tab, under what each side is', async () => {
    holdTabs();
    render(<GitDiffTab source={WORKING} label={PATH} />);
    expect((await screen.findByTestId('diff-body')).textContent).toBe(`${PATH}|100%|HEAD|Working tree|false`);
    expect(mockCall.mock.calls).toEqual([
      ['oh.workspaceTree.workingFileDiff', { workspaceId: 'ws-john-doe', path: PATH }],
    ]);
  });

  it('comes up with a pair read ahead of it: drawn in its first render, and not read a second time', async () => {
    await readGitDiffPairAhead(WORKING);
    expect(mockCall).toHaveBeenCalledTimes(1);
    render(<GitDiffTab source={WORKING} label={PATH} />);
    expect(screen.getByTestId('diff-body').textContent).toBe(`${PATH}|100%|HEAD|Working tree|false`);
    await act(async () => {});
    expect(mockCall).toHaveBeenCalledTimes(1);
  });

  it('reads a commit’s pair by its commit and its base', async () => {
    render(<GitDiffTab source={{ ...COMMIT, base: BASE }} label={PATH} />);
    expect((await screen.findByTestId('diff-body')).textContent).toBe(`${PATH}|100%|ffeeddcc|a1b2c3d4|false`);
    expect(mockCall.mock.calls).toEqual([
      ['oh.workspaceTree.fileDiff', { workspaceId: 'ws-john-doe', sha: SHA, path: PATH, base: BASE }],
    ]);
  });

  it('reads a working-tree pair again with a new status frame, a commit’s pair once', async () => {
    const working = render(<GitDiffTab source={WORKING} label={PATH} />);
    await screen.findByTestId('diff-body');
    snapshot.status = { branch: 'main' };
    working.rerender(<GitDiffTab source={WORKING} label={PATH} />);
    await waitFor(() => expect(mockCall).toHaveBeenCalledTimes(2));
    working.unmount();
    mockCall.mockClear();

    const commit = render(<GitDiffTab source={COMMIT} label={PATH} />);
    await screen.findByTestId('diff-body');
    snapshot.status = { branch: 'main' };
    commit.rerender(<GitDiffTab source={COMMIT} label={PATH} />);
    await act(async () => {});
    expect(mockCall).toHaveBeenCalledTimes(1);
  });

  it('tells the strip its file’s name, and says nothing once the strip holds it', async () => {
    holdTabs();
    const { rerender } = render(<GitDiffTab source={WORKING} label={PATH} />);
    await screen.findByTestId('diff-body');
    expect(held.name.mock.calls).toEqual([[WORKING, 'Health Check']]);
    rerender(<GitDiffTab source={WORKING} label="Health Check" />);
    expect(held.name).toHaveBeenCalledTimes(1);
  });

  it('given its next file keeps its body and the pair on show, and says all of that pair, until the next pair lands', async () => {
    const beside = 'requests/status-openheaders-io.yaml';
    const { rerender } = render(<GitDiffTab source={WORKING} label={PATH} />);
    const body = await screen.findByTestId('diff-body');
    let land: (answer: { ok: true; diff: WorkspaceTreeFileDiffPairWire }) => void = () => undefined;
    mockCall.mockReturnValue(
      new Promise((resolve) => {
        land = resolve;
      }),
    );
    rerender(<GitDiffTab source={{ ...WORKING, path: beside }} label={PATH} />);
    await act(async () => {});
    expect(screen.getByTestId('diff-body').textContent).toBe(`${PATH}|100%|HEAD|Working tree|false`);
    fireEvent.click(screen.getByTestId('jump'));
    expect(jump.mock.calls).toEqual([[PATH]]);

    await act(async () => land({ ok: true, diff: makePair({ path: beside }) }));
    expect(screen.getByTestId('diff-body')).toBe(body);
    expect(body.textContent).toBe(`${beside}|100%|HEAD|Working tree|false`);
    fireEvent.click(screen.getByTestId('jump'));
    expect(jump.mock.calls).toEqual([[PATH], [beside]]);
  });

  it('offers a change of the working tree to be given up, and none of a commit', async () => {
    const working = render(<GitDiffTab source={WORKING} label={PATH} />);
    await screen.findByTestId('diff-body');
    expect(screen.getByTestId('diff-revert').textContent).toBe('revert');
    working.unmount();
    render(<GitDiffTab source={COMMIT} label={PATH} />);
    await screen.findByTestId('diff-body');
    expect(screen.getByTestId('diff-revert').textContent).toBe('no revert');
  });

  it('marks its file as the one on show for as long as it shows it', async () => {
    const { result } = renderHook(() => useGitDiffShownPath({ kind: 'working', workspaceId: 'ws-john-doe' }));
    const tab = render(<GitDiffTab source={WORKING} label={PATH} />);
    await screen.findByTestId('diff-body');
    expect(result.current).toBe(PATH);
    tab.unmount();
    expect(result.current).toBeNull();
  });

  it('says a read that failed in a sentence', async () => {
    mockCall.mockResolvedValue({ ok: false, reason: 'not-a-repo', detail: 'fatal: not a git repository' });
    render(<GitDiffTab source={WORKING} label={PATH} />);
    expect((await screen.findByTestId('git-diff-tab-error')).textContent).toBe(
      'Could not load the diff: fatal: not a git repository',
    );
  });

  it('jumps to the file’s source and stays', async () => {
    render(<GitDiffTab source={WORKING} label={PATH} />);
    fireEvent.click(await screen.findByTestId('jump'));
    expect(jump.mock.calls).toEqual([[PATH]]);
    expect(screen.getByTestId('diff-body')).toBeTruthy();
  });

  it('moves to the separate window on the gear’s tick: the setting on, its tab closed, the pair in the shell’s window', async () => {
    holdTabs();
    render(<GitDiffTab source={WORKING} label={PATH} />);
    fireEvent.click(await screen.findByTestId('tick'));
    expect(getSetting('diffViewer.separateWindow')).toBe(true);
    expect(held.close.mock.calls).toEqual([[WORKING]]);
    expect(getWindowedGitDiff()).toBe(WORKING);
  });
});
