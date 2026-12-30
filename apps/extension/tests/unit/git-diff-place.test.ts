/**
 * Where a file's diff shows — an editor tab unless the one setting says
 * its separate window, or no shell holds tabs; the gear's tick moves
 * the diff in hand and turns the setting with it; a pair goes by one
 * tab id, and each of its sides by what it is.
 */

import '@openheaders/ui/workbench/settings/schema/workspace-sharing';
import {
  closeWindowedGitDiff,
  type GitDiffTabs,
  getWindowedGitDiff,
  gitDiffHasTabs,
  moveGitDiffToTab,
  moveGitDiffToWindow,
  nameGitDiffTab,
  openGitDiffInTab,
  registerGitDiffTabs,
  subscribeWindowedGitDiff,
} from '@openheaders/ui/workbench/components/panels/git/diff/git-diff-place';
import { gitDiffSides } from '@openheaders/ui/workbench/components/panels/git/diff/git-diff-sides';
import { gitDiffTabId } from '@openheaders/ui/workbench/data/git-diff-ref';
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  get as getSetting,
  initSettingsStore,
  set as setSetting,
} from '@openheaders/ui/workbench/settings/store';
import type { GitDiffSource } from '@openheaders/ui/workbench/types';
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

const WORKING: GitDiffSource = { kind: 'working', workspaceId: 'ws-john-doe', path: 'requests/openheaders-io.yaml' };
const COMMIT: GitDiffSource = {
  kind: 'commit',
  workspaceId: 'ws-john-doe',
  path: 'requests/openheaders-io.yaml',
  sha: 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678',
};
const RANGE: GitDiffSource = { ...COMMIT, base: 'ffeeddccbbaa99887766554433221100ffeeddcc' };

function shell(): { tabs: { [K in keyof GitDiffTabs]: ReturnType<typeof vi.fn<GitDiffTabs[K]>> }; leave: () => void } {
  const tabs = {
    open: vi.fn<GitDiffTabs['open']>(),
    close: vi.fn<GitDiffTabs['close']>(),
    name: vi.fn<GitDiffTabs['name']>(),
    step: vi.fn<GitDiffTabs['step']>(),
  };
  return { tabs, leave: registerGitDiffTabs(() => tabs) };
}

let leave: (() => void) | null = null;

beforeEach(async () => {
  __resetStoreForTests();
  configureSettingsStorage(new NoopDictStorage());
  await initSettingsStore();
});

afterEach(() => {
  leave?.();
  leave = null;
  closeWindowedGitDiff();
  __resetStoreForTests();
});

describe('a diff asked for by a git pane', () => {
  it('has no tab to go to while no shell holds tabs', () => {
    expect(gitDiffHasTabs()).toBe(false);
    expect(openGitDiffInTab(WORKING)).toBe(false);
  });

  it('opens in its tab, the setting at its default', () => {
    const held = shell();
    leave = held.leave;
    expect(gitDiffHasTabs()).toBe(true);
    expect(openGitDiffInTab(COMMIT)).toBe(true);
    expect(held.tabs.open.mock.calls).toEqual([[COMMIT]]);
  });

  it('is left to the pane’s own window where the setting says the separate window', () => {
    const held = shell();
    leave = held.leave;
    setSetting('diffViewer.separateWindow', true);
    expect(openGitDiffInTab(COMMIT)).toBe(false);
    expect(held.tabs.open).not.toHaveBeenCalled();
  });

  it('has no tab again once the shell is gone', () => {
    shell().leave();
    expect(openGitDiffInTab(WORKING)).toBe(false);
  });
});

describe('the gear’s tick', () => {
  it('pressed in a tab turns the setting on, closes the tab and shows the pair in the shell’s window', () => {
    const held = shell();
    leave = held.leave;
    const heard = vi.fn();
    const quiet = subscribeWindowedGitDiff(heard);
    moveGitDiffToWindow(WORKING);
    expect(getSetting('diffViewer.separateWindow')).toBe(true);
    expect(held.tabs.close.mock.calls).toEqual([[WORKING]]);
    expect(getWindowedGitDiff()).toBe(WORKING);
    expect(heard).toHaveBeenCalledTimes(1);
    closeWindowedGitDiff();
    expect(getWindowedGitDiff()).toBeNull();
    expect(heard).toHaveBeenCalledTimes(2);
    quiet();
  });

  it('pressed in a window turns the setting off and opens the pair’s tab', () => {
    const held = shell();
    leave = held.leave;
    setSetting('diffViewer.separateWindow', true);
    moveGitDiffToTab(RANGE);
    expect(getSetting('diffViewer.separateWindow')).toBe(false);
    expect(held.tabs.open.mock.calls).toEqual([[RANGE]]);
  });
});

describe('a diff’s tab', () => {
  it('tells the shell what its file is called', () => {
    const held = shell();
    leave = held.leave;
    nameGitDiffTab(WORKING, 'Health Check');
    expect(held.tabs.name.mock.calls).toEqual([[WORKING, 'Health Check']]);
  });

  it('goes by one id a pair: the workspace, the two revisions, the path', () => {
    expect(gitDiffTabId(WORKING)).toBe('git-diff-ws-john-doe-working-requests/openheaders-io.yaml');
    expect(gitDiffTabId(COMMIT)).toBe(
      'git-diff-ws-john-doe-..a1b2c3d4e5f60718293a4b5c6d7e8f9012345678-requests/openheaders-io.yaml',
    );
    expect(gitDiffTabId(RANGE)).not.toBe(gitDiffTabId(COMMIT));
    expect(gitDiffTabId({ ...WORKING })).toBe(gitDiffTabId(WORKING));
  });

  it('says what each side is: HEAD and the working tree, a commit and its parent, a commit and its base', () => {
    expect(gitDiffSides(WORKING, 'Working tree')).toEqual({ old: 'HEAD', new: 'Working tree' });
    expect(gitDiffSides(COMMIT, 'Working tree')).toEqual({ old: 'a1b2c3d4^', new: 'a1b2c3d4' });
    expect(gitDiffSides(RANGE, 'Working tree')).toEqual({ old: 'ffeeddcc', new: 'a1b2c3d4' });
  });
});
