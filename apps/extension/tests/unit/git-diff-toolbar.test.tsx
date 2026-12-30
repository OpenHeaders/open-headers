// @vitest-environment jsdom
/**
 * The diff viewer's toolbar and the gear's choices — the row reads in
 * the reference's order; the arrows and the pencil are live only where
 * they have something to do; the collapse toggle and the viewer switch
 * hold what is in force pressed; a pick in the gear's menu changes one
 * choice and leaves the rest, and a row the viewer does not make yet
 * changes nothing.
 */

import '../helpers/resize-observer';
import GitDiffToolbar from '@openheaders/ui/workbench/components/panels/git/diff/GitDiffToolbar';
import {
  DEFAULT_GIT_DIFF_OPTIONS,
  type GitDiffOptions,
  gitDiffSettingsMenuItems,
  pickGitDiffSetting,
  SEPARATE_WINDOW_KEY,
} from '@openheaders/ui/workbench/components/panels/git/diff/git-diff-settings-menu';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(cleanup);

const button = (testid: string): HTMLElement => screen.getByTestId(testid);
const off = (testid: string): boolean => button(testid).getAttribute('aria-disabled') === 'true';
const held = (testid: string): boolean => button(testid).getAttribute('aria-pressed') === 'true';

/** Mounts the toolbar over a pair with four differences; the two handlers it always has are returned to be read. */
function toolbar(overrides: Partial<React.ComponentProps<typeof GitDiffToolbar>> = {}) {
  const onChange = vi.fn<(next: GitDiffOptions) => void>();
  const onStep = vi.fn<(by: 1 | -1) => void>();
  render(
    <GitDiffToolbar
      options={DEFAULT_GIT_DIFF_OPTIONS}
      onChange={onChange}
      differences={4}
      onStep={onStep}
      {...overrides}
    />,
  );
  return { onChange, onStep };
}

describe('GitDiffToolbar', () => {
  it('lays its tools out in the reference’s order', () => {
    toolbar({ onJumpToSource: vi.fn() });
    const order = [...button('git-diff-toolbar').querySelectorAll('[data-testid]')]
      .map((node) => node.getAttribute('data-testid'))
      .filter((testid) => testid !== null && !testid.endsWith('-menu-mark'));
    expect(order).toEqual([
      'git-diff-previous',
      'git-diff-next',
      'git-diff-jump-to-source',
      'git-diff-files',
      'git-diff-collapse',
      'git-diff-count',
      'git-diff-viewer-switch',
      'git-diff-viewer-side-by-side',
      'git-diff-viewer-unified',
      'git-diff-settings',
    ]);
  });

  it('says how many files and how many differences', () => {
    toolbar();
    expect(button('git-diff-files').textContent).toBe('1 file');
    expect(button('git-diff-count').textContent).toBe('4 differences');
    expect(screen.queryByTestId('git-diff-previous-file')).toBeNull();
    expect(screen.queryByTestId('git-diff-next-file')).toBeNull();
  });

  it('says where the file stands among its files, between the steps to the one before and the one after', () => {
    const onPrevious = vi.fn();
    const onNext = vi.fn();
    toolbar({ files: { at: 5, count: 20, onPrevious, onNext } });
    expect(button('git-diff-files').textContent).toBe('6/20 files');
    const order = [...button('git-diff-toolbar').querySelectorAll('[data-testid]')].map((node) =>
      node.getAttribute('data-testid'),
    );
    const at = order.indexOf('git-diff-files');
    expect(order.slice(at - 1, at + 2)).toEqual(['git-diff-previous-file', 'git-diff-files', 'git-diff-next-file']);
    expect(order[at - 2]).toBe('git-diff-jump-to-source');
    expect(order[at + 2]).toBe('git-diff-collapse');

    fireEvent.click(button('git-diff-previous-file'));
    expect(onPrevious).toHaveBeenCalledTimes(1);
    expect(onNext).not.toHaveBeenCalled();
    fireEvent.click(button('git-diff-next-file'));
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('says how many differences the commit takes, only where it takes some and not all', () => {
    toolbar({ included: 0 });
    expect(button('git-diff-count').textContent).toBe('4 differences, 0 included');
    cleanup();
    toolbar({ included: 3 });
    expect(button('git-diff-count').textContent).toBe('4 differences, 3 included');
    cleanup();
    toolbar({ included: 4 });
    expect(button('git-diff-count').textContent).toBe('4 differences');
    cleanup();
    toolbar({ differences: 0, included: 0 });
    expect(button('git-diff-count').textContent).toBe('No differences');
  });

  it('greys the step before the first file and the step after the last', () => {
    toolbar({ files: { at: 0, count: 1 } });
    expect(button('git-diff-files').textContent).toBe('1/1 file');
    expect(off('git-diff-previous-file')).toBe(true);
    expect(off('git-diff-next-file')).toBe(true);
  });

  it('says there is no difference, and greys the arrows, for a pair with none', () => {
    toolbar({ differences: 0 });
    expect(button('git-diff-count').textContent).toBe('No differences');
    expect(off('git-diff-previous')).toBe(true);
    expect(off('git-diff-next')).toBe(true);
  });

  it('steps back and forward on the two arrows', () => {
    const { onStep } = toolbar();
    fireEvent.click(button('git-diff-next'));
    fireEvent.click(button('git-diff-previous'));
    expect(onStep.mock.calls).toEqual([[1], [-1]]);
  });

  it('greys Jump to Source where the file has no source, and jumps where it has one', () => {
    toolbar();
    expect(off('git-diff-jump-to-source')).toBe(true);
    cleanup();
    const onJumpToSource = vi.fn();
    toolbar({ onJumpToSource });
    fireEvent.click(button('git-diff-jump-to-source'));
    expect(onJumpToSource).toHaveBeenCalledTimes(1);
  });

  it('holds the collapse toggle pressed while collapsed and flips it on a press', () => {
    const { onChange } = toolbar();
    expect(held('git-diff-collapse')).toBe(true);
    fireEvent.click(button('git-diff-collapse'));
    expect(onChange).toHaveBeenCalledWith({ ...DEFAULT_GIT_DIFF_OPTIONS, collapsed: false });
  });

  it('holds the viewer in force pressed and asks for the other on a press', () => {
    const { onChange } = toolbar();
    expect(held('git-diff-viewer-side-by-side')).toBe(true);
    expect(held('git-diff-viewer-unified')).toBe(false);
    fireEvent.click(button('git-diff-viewer-unified'));
    expect(onChange).toHaveBeenCalledWith({ ...DEFAULT_GIT_DIFF_OPTIONS, viewer: 'unified' });
  });

  it('greys the arrows in the unified viewer, which has no steps of its own', () => {
    toolbar({ options: { ...DEFAULT_GIT_DIFF_OPTIONS, viewer: 'unified' } });
    expect(off('git-diff-next')).toBe(true);
  });

  it('marks the gear as a button that opens a menu', () => {
    toolbar();
    expect(button('git-diff-settings').getAttribute('aria-haspopup')).toBe('menu');
  });

  it('hands a press on the gear’s window row to the diff’s place and changes no option', async () => {
    const onToggle = vi.fn();
    const { onChange } = toolbar({ windowChoice: { separate: false, onToggle } });
    fireEvent.click(button('git-diff-settings'));
    fireEvent.click(await screen.findByText('Show Diff in Separate Window'));
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('the gear’s choices', () => {
  const t = (key: string): string => key;

  /** Every row's key, a group's rows and a submenu's rows in their place. */
  function keys(items: ReturnType<typeof gitDiffSettingsMenuItems>): string[] {
    return items.flatMap((item) => {
      if (item === null) return [];
      if (item.type === 'divider') return ['-'];
      const own = item.type === 'group' ? [] : [String(item.key)];
      return 'children' in item && item.children !== undefined ? [...own, ...keys(item.children)] : own;
    });
  }

  it('lists the rows in the reference’s order', () => {
    expect(keys(gitDiffSettingsMenuItems(t, DEFAULT_GIT_DIFF_OPTIONS))).toEqual([
      'align-changes',
      'sync-scroll',
      'separate-window',
      '-',
      'ignore-none',
      'ignore-trim',
      'ignore-whitespace',
      'ignore-whitespace-and-empty-lines',
      'ignore-formatting',
      '-',
      'highlight-lines',
      'highlight-words',
      'highlight-split',
      'highlight-characters',
      'highlight-none',
      '-',
      'appearance',
      'appearance-whitespaces',
      'appearance-line-numbers',
      'appearance-indent-guides',
      'appearance-soft-wrap',
      'help',
    ]);
  });

  it('turns the scroll carry off and on', () => {
    expect(pickGitDiffSetting('sync-scroll', DEFAULT_GIT_DIFF_OPTIONS)).toEqual({
      ...DEFAULT_GIT_DIFF_OPTIONS,
      syncScroll: false,
    });
  });

  it('takes one ignore policy and one highlight at a time', () => {
    expect(pickGitDiffSetting('ignore-whitespace-and-empty-lines', DEFAULT_GIT_DIFF_OPTIONS)?.ignore).toBe(
      'whitespace-and-empty-lines',
    );
    expect(pickGitDiffSetting('ignore-trim', DEFAULT_GIT_DIFF_OPTIONS)?.ignore).toBe('trim');
    expect(pickGitDiffSetting('highlight-characters', DEFAULT_GIT_DIFF_OPTIONS)?.highlight).toBe('characters');
    expect(pickGitDiffSetting('highlight-lines', DEFAULT_GIT_DIFF_OPTIONS)?.highlight).toBe('lines');
  });

  it('flips one appearance choice and leaves the others', () => {
    expect(pickGitDiffSetting('appearance-soft-wrap', DEFAULT_GIT_DIFF_OPTIONS)).toEqual({
      ...DEFAULT_GIT_DIFF_OPTIONS,
      softWrap: true,
    });
    expect(pickGitDiffSetting('appearance-line-numbers', DEFAULT_GIT_DIFF_OPTIONS)?.showLineNumbers).toBe(false);
  });

  it('changes nothing on a row the viewer does not make yet', () => {
    for (const key of ['align-changes', 'ignore-formatting', 'highlight-split', 'highlight-none', 'help']) {
      expect(pickGitDiffSetting(key, DEFAULT_GIT_DIFF_OPTIONS)).toBeNull();
    }
  });

  describe('the row that moves a diff between its tab and its separate window', () => {
    function windowRow(separateWindow?: boolean) {
      return gitDiffSettingsMenuItems(t, DEFAULT_GIT_DIFF_OPTIONS, separateWindow).find(
        (item) => item?.key === SEPARATE_WINDOW_KEY,
      );
    }
    function ticked(separateWindow: boolean): boolean {
      const row = windowRow(separateWindow);
      const { container } = render(<span>{row !== null && row !== undefined && 'icon' in row ? row.icon : null}</span>);
      const found = container.querySelector('.anticon-check') !== null;
      cleanup();
      return found;
    }

    it('is greyed where the diff has no other place to go', () => {
      expect(windowRow()).toMatchObject({ disabled: true });
    });

    it('is live and ticked in the separate window, live and unticked in a tab', () => {
      expect(windowRow(true)).not.toHaveProperty('disabled');
      expect(windowRow(false)).not.toHaveProperty('disabled');
      expect(ticked(true)).toBe(true);
      expect(ticked(false)).toBe(false);
    });

    it('is no option of the viewer: the toolbar hands its press on', () => {
      expect(pickGitDiffSetting(SEPARATE_WINDOW_KEY, DEFAULT_GIT_DIFF_OPTIONS)).toBeNull();
    });
  });
});
