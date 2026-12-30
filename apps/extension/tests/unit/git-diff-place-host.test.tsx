// @vitest-environment jsdom
/**
 * The shell's half of where a diff shows — a pair's tab is found by the
 * pair it holds; a step to the file beside it changes the pair the tab
 * holds and the tab stays, unless that file has a tab of its own, which
 * is then shown while this one gives way.
 */

import {
  closeWindowedGitDiff,
  nameGitDiffTab,
  stepGitDiffTab,
} from '@openheaders/ui/workbench/components/panels/git/diff/git-diff-place';
import GitDiffPlaceHost from '@openheaders/ui/workbench/components/shell/GitDiffPlaceHost';
import type { GitDiffSource, WorkbenchTab } from '@openheaders/ui/workbench/types';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const HEALTH: GitDiffSource = { kind: 'working', workspaceId: 'ws-john-doe', path: 'requests/openheaders-io.yaml' };
const STATUS: GitDiffSource = { ...HEALTH, path: 'requests/status-openheaders-io.yaml' };

function makeTab(overrides: Partial<WorkbenchTab> = {}): WorkbenchTab {
  return {
    id: 'git-diff-1798632000000-k3x9qa',
    label: 'Health Check',
    ruleType: '',
    dirty: false,
    mode: 'git-diff',
    gitDiff: HEALTH,
    ...overrides,
  };
}

function shell(tabs: WorkbenchTab[]) {
  const acts = {
    openGitDiff: vi.fn<(source: GitDiffSource) => void>(),
    closeTab: vi.fn<(tabId: string) => void>(),
    updateTab: vi.fn<(tabId: string, updates: Partial<WorkbenchTab>) => void>(),
  };
  render(<GitDiffPlaceHost {...acts} tabs={tabs} />);
  return acts;
}

afterEach(() => {
  cleanup();
  closeWindowedGitDiff();
});

describe('a step from a diff’s tab to the file beside it', () => {
  it('changes the pair the tab holds: the tab is neither closed nor opened anew', () => {
    const tab = makeTab();
    const acts = shell([makeTab({ id: 'edit-john-doe', mode: 'edit', gitDiff: undefined }), tab]);
    stepGitDiffTab(HEALTH, STATUS);
    expect(acts.updateTab.mock.calls).toEqual([[tab.id, { gitDiff: STATUS, label: STATUS.path }]]);
    expect(acts.closeTab).not.toHaveBeenCalled();
    expect(acts.openGitDiff).not.toHaveBeenCalled();
  });

  it('shows that file’s own tab where it has one, and this one gives way', () => {
    const tab = makeTab();
    const beside = makeTab({ id: 'git-diff-1798632000001-b7m2wd', gitDiff: STATUS });
    const acts = shell([tab, beside]);
    stepGitDiffTab(HEALTH, STATUS);
    expect(acts.openGitDiff.mock.calls).toEqual([[STATUS]]);
    expect(acts.closeTab.mock.calls).toEqual([[tab.id]]);
    expect(acts.updateTab).not.toHaveBeenCalled();
  });

  it('is nothing where no tab holds the pair it starts from', () => {
    const acts = shell([makeTab({ gitDiff: STATUS })]);
    stepGitDiffTab(HEALTH, { ...HEALTH, path: 'requests/orders-openheaders-io.yaml' });
    expect(acts.updateTab).not.toHaveBeenCalled();
    expect(acts.closeTab).not.toHaveBeenCalled();
  });
});

describe('a diff’s tab that has stepped', () => {
  it('is named by the pair it holds now, under the id it was opened with', () => {
    const tab = makeTab({ gitDiff: STATUS });
    const acts = shell([tab]);
    nameGitDiffTab(STATUS, 'Status');
    nameGitDiffTab(HEALTH, 'Health Check');
    expect(acts.updateTab.mock.calls).toEqual([[tab.id, { label: 'Status' }]]);
  });
});
