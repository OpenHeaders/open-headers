// @vitest-environment jsdom
/**
 * The git diff window, the Diff Viewer style setting and the window's
 * way to a tab — the window shows a pair in the connected viewer until
 * the setting says aligned, hands each viewer what it reads, follows
 * the setting while it is open, and keeps its plain notice for a binary
 * file under either style; where the surface says what the pair is of
 * and a shell holds tabs, the gear's tick moves the diff to its tab and
 * the window closes.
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
import type { GitDiffSource } from '@openheaders/ui/workbench/types';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The code editors stay out of jsdom: each viewer is a stand-in that says what it was handed.
vi.mock('@openheaders/ui/workbench/components/monaco/bootstrap', () => ({}));
vi.mock('@openheaders/ui/workbench/components/panels/git/diff/GitDiffViewer', () => ({
  default: (props: {
    path: string;
    oldText: string;
    newText: string;
    language: string;
    sides?: { old: string };
    windowChoice?: { separate: boolean; onToggle: () => void };
  }) => (
    <>
      <div data-testid="connected-viewer">
        {[props.path, props.oldText, props.newText, props.language, props.sides?.old].join('|')}
      </div>
      <button
        type="button"
        data-testid="window-tick"
        data-separate={String(props.windowChoice?.separate)}
        onClick={props.windowChoice?.onToggle}
      />
    </>
  ),
}));
vi.mock('@openheaders/ui/workbench/components/panels/git/diff/GitAlignedDiffViewer', () => ({
  default: (props: { oldText: string; newText: string; language: string }) => (
    <div data-testid="aligned-viewer">{[props.oldText, props.newText, props.language].join('|')}</div>
  ),
}));

import DiffModal from '@openheaders/ui/workbench/components/panels/git/DiffModal';
import {
  type GitDiffTabs,
  registerGitDiffTabs,
} from '@openheaders/ui/workbench/components/panels/git/diff/git-diff-place';

class NoopDictStorage implements DictStorage {
  async load(_scope: SettingScope): Promise<Record<string, unknown>> {
    return {};
  }
  async save(): Promise<void> {}
  subscribe(): () => void {
    return () => {};
  }
}

const SOURCE: GitDiffSource = { kind: 'working', workspaceId: 'ws-john-doe', path: 'requests/openheaders-io.yaml' };

function makeDiff(overrides: Partial<WorkspaceTreeFileDiffPairWire> = {}): WorkspaceTreeFileDiffPairWire {
  return {
    path: 'requests/openheaders-io.yaml',
    oldContent: 'name: John Doe\n',
    newContent: 'name: John Doe\nurl: https://openheaders.io\n',
    binary: false,
    tooLarge: false,
    oldSize: 15,
    newSize: 43,
    ...overrides,
  };
}

function open(
  diff: WorkspaceTreeFileDiffPairWire = makeDiff(),
  place: { source?: GitDiffSource; onClose?: () => void } = {},
): void {
  render(
    <DiffModal
      diff={diff}
      sides={{ old: 'HEAD', new: 'Working tree' }}
      source={place.source}
      onClose={place.onClose ?? (() => {})}
    />,
  );
}

const held = {
  shows: vi.fn<GitDiffTabs['shows']>(() => false),
  open: vi.fn<GitDiffTabs['open']>(),
  close: vi.fn<GitDiffTabs['close']>(),
  name: vi.fn<GitDiffTabs['name']>(),
  step: vi.fn<GitDiffTabs['step']>(),
};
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
  vi.clearAllMocks();
  __resetStoreForTests();
});

describe('the git diff window’s viewer', () => {
  it('is the connected one until the setting says otherwise, handed the pair and its sides', () => {
    open();
    expect(screen.getByTestId('connected-viewer').textContent).toBe(
      'requests/openheaders-io.yaml|name: John Doe\n|name: John Doe\nurl: https://openheaders.io\n|yaml|HEAD',
    );
    expect(screen.queryByTestId('aligned-viewer')).toBeNull();
  });

  it('is the aligned one where the setting says aligned, handed the pair and its language', () => {
    setSetting('diffViewer.style', 'aligned');
    open(makeDiff({ path: 'notes/openheaders-io.md', oldContent: null }));
    expect(screen.getByTestId('aligned-viewer').textContent).toBe(
      '|name: John Doe\nurl: https://openheaders.io\n|markdown',
    );
    expect(screen.queryByTestId('connected-viewer')).toBeNull();
  });

  it('follows the setting while the window is open', () => {
    open();
    act(() => setSetting('diffViewer.style', 'aligned'));
    expect(screen.getByTestId('aligned-viewer')).toBeTruthy();
    act(() => setSetting('diffViewer.style', 'connected'));
    expect(screen.getByTestId('connected-viewer')).toBeTruthy();
  });

  it('shows a binary file under the diff’s own header, whichever the style', () => {
    setSetting('diffViewer.style', 'aligned');
    open(makeDiff({ binary: true, oldContent: null, newContent: null }));
    expect(screen.getByTestId('git-tool-diff-binary')).toBeTruthy();
    expect(screen.getByTestId('git-diff-toolbar')).toBeTruthy();
    expect(screen.queryByTestId('aligned-viewer')).toBeNull();
  });
});

describe('the git diff window’s way to a tab', () => {
  it('is not offered where no shell holds tabs, nor where the surface names no pair', () => {
    open(makeDiff(), { source: SOURCE });
    expect(screen.getByTestId('window-tick').dataset.separate).toBe('undefined');
    cleanup();
    leave = registerGitDiffTabs(() => held);
    open();
    expect(screen.getByTestId('window-tick').dataset.separate).toBe('undefined');
  });

  it('moves the diff to its tab on the tick: the setting off, the pair’s tab opened, the window closed', () => {
    leave = registerGitDiffTabs(() => held);
    setSetting('diffViewer.separateWindow', true);
    const onClose = vi.fn();
    open(makeDiff(), { source: SOURCE, onClose });
    expect(screen.getByTestId('window-tick').dataset.separate).toBe('true');
    fireEvent.click(screen.getByTestId('window-tick'));
    expect(getSetting('diffViewer.separateWindow')).toBe(false);
    expect(held.open.mock.calls).toEqual([[SOURCE]]);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('the step through a diff’s files', () => {
  it('stands in the header of a file with no text to show, so the step goes on past it', () => {
    const onNext = vi.fn();
    render(
      <DiffModal
        diff={makeDiff({ binary: true, oldContent: null, newContent: null })}
        files={{ at: 1, count: 3, onNext }}
        onClose={() => {}}
      />,
    );
    expect(screen.getByTestId('git-tool-diff-binary')).toBeTruthy();
    expect(screen.getByTestId('git-diff-files').textContent).toBe('2/3 files');
    expect(screen.getByTestId('git-diff-previous-file').getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(screen.getByTestId('git-diff-next-file'));
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('says the one file, with no arrow, where a file with no text is in no list', () => {
    open(makeDiff({ tooLarge: true, oldContent: null, newContent: null }));
    expect(screen.getByTestId('git-tool-diff-too-large')).toBeTruthy();
    expect(screen.getByTestId('git-diff-files').textContent).toBe('1 file');
    expect(screen.queryByTestId('git-diff-next-file')).toBeNull();
  });
});
