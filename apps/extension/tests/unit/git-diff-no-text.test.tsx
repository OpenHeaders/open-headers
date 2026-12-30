// @vitest-environment jsdom
/**
 * A pair with no text to show — a binary file, or one over the size a
 * diff reads — stands under the header every diff has: the toolbar with
 * the step through its files, Jump to Source and the gear, the tools of
 * a text left out and the count's place saying the contents differ; a
 * title over each side; and in each pane's middle why nothing is drawn,
 * a side the pair holds no file on saying nothing.
 */

import '../helpers/resize-observer';
import type { WorkspaceTreeFileDiffPairWire } from '@openheaders/core/bridge';
import GitDiffNoText from '@openheaders/ui/workbench/components/panels/git/diff/GitDiffNoText';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(cleanup);

const PATH = 'assets/openheaders-io-logo.png';

function makePair(overrides: Partial<WorkspaceTreeFileDiffPairWire> = {}): WorkspaceTreeFileDiffPairWire {
  return {
    path: PATH,
    oldContent: null,
    newContent: null,
    binary: true,
    tooLarge: false,
    oldSize: 4_096,
    newSize: 5_120,
    ...overrides,
  };
}

const text = (testid: string): string => screen.getByTestId(testid).textContent ?? '';
const off = (testid: string): boolean => screen.getByTestId(testid).getAttribute('aria-disabled') === 'true';

describe('a binary file’s diff', () => {
  it('has the diff’s toolbar: its files, Jump to Source and the gear — and no tool of a text', () => {
    const onNext = vi.fn();
    const onJumpToSource = vi.fn();
    render(<GitDiffNoText diff={makePair()} files={{ at: 8, count: 20, onNext }} onJumpToSource={onJumpToSource} />);
    expect(screen.getByTestId('git-tool-diff-binary')).toBeTruthy();
    expect(text('git-diff-files')).toBe('9/20 files');
    fireEvent.click(screen.getByTestId('git-diff-next-file'));
    expect(onNext).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId('git-diff-jump-to-source'));
    expect(onJumpToSource).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('git-diff-settings')).toBeTruthy();
    expect(off('git-diff-previous')).toBe(true);
    expect(off('git-diff-next')).toBe(true);
    expect(screen.queryByTestId('git-diff-collapse')).toBeNull();
    expect(screen.queryByTestId('git-diff-viewer-switch')).toBeNull();
  });

  it('says in the count’s place that the contents differ', () => {
    render(<GitDiffNoText diff={makePair()} />);
    expect(text('git-diff-count')).toBe('Contents are different');
  });

  it('has a title over each side, the old one with the file’s path', () => {
    render(<GitDiffNoText diff={makePair()} sides={{ old: 'HEAD', new: 'Working tree' }} />);
    expect(text('git-diff-side-old')).toBe('HEAD');
    expect(text('git-diff-sides')).toContain(PATH);
    expect(text('git-diff-side-new')).toBe('Working tree');
    expect(screen.queryByTestId('git-diff-include-whole')).toBeNull();
  });

  it('says in each pane why nothing is drawn', () => {
    render(<GitDiffNoText diff={makePair()} />);
    expect(text('git-diff-no-text-old')).toBe('Binary file — no text preview.');
    expect(text('git-diff-no-text-new')).toBe('Binary file — no text preview.');
  });

  it.each([
    ['a file HEAD does not hold', { oldSize: null }, 'git-diff-no-text-old', 'git-diff-no-text-new'],
    ['a file deleted on disk', { newSize: null }, 'git-diff-no-text-new', 'git-diff-no-text-old'],
  ])('says nothing on the side of %s', (_name, sizes, silent, saying) => {
    render(<GitDiffNoText diff={makePair(sizes)} />);
    expect(text(silent)).toBe('');
    expect(text(saying)).toBe('Binary file — no text preview.');
  });
});

describe('the diff of a file over the size a diff reads', () => {
  it('stands under the same header and says the larger side’s size in each pane', () => {
    render(<GitDiffNoText diff={makePair({ binary: false, tooLarge: true, oldSize: 900_000, newSize: 1_500_000 })} />);
    expect(screen.getByTestId('git-tool-diff-too-large')).toBeTruthy();
    expect(screen.getByTestId('git-diff-toolbar')).toBeTruthy();
    expect(text('git-diff-no-text-old')).toBe('File too large to preview (1465 KB).');
    expect(text('git-diff-no-text-new')).toBe('File too large to preview (1465 KB).');
  });
});
