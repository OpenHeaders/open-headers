// @vitest-environment jsdom
/**
 * The git diff window and the Diff Viewer style setting — the window
 * shows a pair in the connected viewer until the setting says aligned,
 * hands each viewer what it reads, follows the setting while it is
 * open, and keeps its plain notice for a binary file under either
 * style.
 */

import '@openheaders/ui/workbench/settings/schema/workspace-sharing';
import type { WorkspaceTreeFileDiffPairWire } from '@openheaders/core/bridge';
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  initSettingsStore,
  set as setSetting,
} from '@openheaders/ui/workbench/settings/store';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The code editors stay out of jsdom: each viewer is a stand-in that says what it was handed.
vi.mock('@openheaders/ui/workbench/components/monaco/bootstrap', () => ({}));
vi.mock('@openheaders/ui/workbench/components/panels/git/diff/GitDiffViewer', () => ({
  default: (props: { path: string; oldText: string; newText: string; language: string; sides?: { old: string } }) => (
    <div data-testid="connected-viewer">
      {[props.path, props.oldText, props.newText, props.language, props.sides?.old].join('|')}
    </div>
  ),
}));
vi.mock('@openheaders/ui/workbench/components/panels/git/diff/GitAlignedDiffViewer', () => ({
  default: (props: { oldText: string; newText: string; language: string }) => (
    <div data-testid="aligned-viewer">{[props.oldText, props.newText, props.language].join('|')}</div>
  ),
}));

import DiffModal from '@openheaders/ui/workbench/components/panels/git/DiffModal';

class NoopDictStorage implements DictStorage {
  async load(_scope: SettingScope): Promise<Record<string, unknown>> {
    return {};
  }
  async save(): Promise<void> {}
  subscribe(): () => void {
    return () => {};
  }
}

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

function open(diff: WorkspaceTreeFileDiffPairWire = makeDiff()): void {
  render(<DiffModal diff={diff} sides={{ old: 'HEAD', new: 'Working tree' }} onClose={() => {}} />);
}

beforeEach(async () => {
  __resetStoreForTests();
  configureSettingsStorage(new NoopDictStorage());
  await initSettingsStore();
});

afterEach(() => {
  cleanup();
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

  it('keeps the plain notice for a binary file under either style', () => {
    setSetting('diffViewer.style', 'aligned');
    open(makeDiff({ binary: true, oldContent: null, newContent: null }));
    expect(screen.getByTestId('git-tool-diff-binary')).toBeTruthy();
    expect(screen.queryByTestId('aligned-viewer')).toBeNull();
  });
});
