/**
 * GitDiffTab — a diff's editor tab (`git-diff`): the pair its source
 * names, read here, in the body the separate window shows. The tab
 * names its file as the workbench names it and tells the strip. Jump to
 * Source opens the file's editor beside it and the tab stays; the
 * gear's tick moves the diff to its separate window; a step to the file
 * before or after turns this tab into that file's.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';
import { useEffect } from 'react';
import type { GitDiffSource } from '../../../../types';
import { useJumpToSource } from '../use-jump-to-source';
import { useWorkspaceFileNamer } from '../use-workspace-file-namer';
import GitDiffBody from './GitDiffBody';
import { useGitDiffFileStep } from './git-diff-files';
import { moveGitDiffToWindow, nameGitDiffTab, stepGitDiffTab } from './git-diff-place';
import { gitDiffSides } from './git-diff-sides';
import { useGitDiffInclusion } from './use-git-diff-inclusion';
import { useGitDiffPair } from './use-git-diff-pair';

export interface GitDiffTabProps {
  source: GitDiffSource;
  /** The label the tab strip holds for this tab. */
  label: string;
}

const GitDiffTab: React.FC<GitDiffTabProps> = ({ source, label }) => {
  const t = useT();
  const { diff, error } = useGitDiffPair(source);
  const jumpToSource = useJumpToSource(source.workspaceId);
  const name = useWorkspaceFileNamer()(source.path);
  const files = useGitDiffFileStep(source, (to) => stepGitDiffTab(source, to));
  const inclusion = useGitDiffInclusion(source, diff);

  useEffect(() => {
    if (name !== label) nameGitDiffTab(source, name);
  }, [source, name, label]);

  if (diff === null) {
    if (error === null) return null;
    return (
      <p style={{ fontSize: 12, margin: 0, padding: 12 }} data-testid="git-diff-tab-error">
        {t('workbench.gitDiff.loadFailed', { detail: error })}
      </p>
    );
  }
  const notice = diff.binary || diff.tooLarge;
  return (
    <div style={{ height: '100%', minHeight: 0, padding: notice ? 12 : 0 }} data-testid="git-diff-tab">
      <GitDiffBody
        diff={diff}
        height="100%"
        sides={gitDiffSides(source, t('workbench.gitDiff.side.workingTree'))}
        files={files}
        inclusion={inclusion}
        onJumpToSource={() => jumpToSource(source.path)}
        windowChoice={{ separate: false, onToggle: () => moveGitDiffToWindow(source) }}
      />
    </div>
  );
};

export default GitDiffTab;
