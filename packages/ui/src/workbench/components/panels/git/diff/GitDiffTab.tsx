/**
 * GitDiffTab — a diff's editor tab (`git-diff`): the pair its source
 * names, read here, in the body the separate window shows. The tab
 * names its file as the workbench names it and tells the strip. Jump to
 * Source opens the file's editor beside it and the tab stays; the
 * gear's tick moves the diff to its separate window; a step to the file
 * before or after turns this tab into that file's.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { useTabActive } from '@openheaders/ui/shared/awareness/TabActiveContext';
import type React from 'react';
import { useEffect } from 'react';
import type { GitDiffSource } from '../../../../types';
import { useJumpToSource } from '../use-jump-to-source';
import { useWorkspaceFileNamer } from '../use-workspace-file-namer';
import GitDiffBody from './GitDiffBody';
import { showGitDiffFile, useGitDiffFileStep } from './git-diff-files';
import { moveGitDiffToWindow, nameGitDiffTab, stepGitDiffTab } from './git-diff-place';
import { gitDiffSides } from './git-diff-sides';
import { useGitDiffInclusion } from './use-git-diff-inclusion';
import { useGitDiffPair } from './use-git-diff-pair';
import { useGitDiffRevert } from './use-git-diff-revert';

export interface GitDiffTabProps {
  source: GitDiffSource;
  /** The label the tab strip holds for this tab. */
  label: string;
}

const GitDiffTab: React.FC<GitDiffTabProps> = ({ source, label }) => {
  const t = useT();
  const { diff, error, of, reread } = useGitDiffPair(source);
  // A step gives the tab its next source at once and the pair lands a moment later: until then the tab shows,
  // and says everything of, the pair it has.
  const shown = of ?? source;
  const active = useTabActive();
  const jumpToSource = useJumpToSource(source.workspaceId);
  const name = useWorkspaceFileNamer()(source.path);
  const files = useGitDiffFileStep(shown, (to) => stepGitDiffTab(source, to));
  const inclusion = useGitDiffInclusion(shown, diff);
  const revert = useGitDiffRevert(shown, diff, reread);

  useEffect(() => {
    if (name !== label) nameGitDiffTab(source, name);
  }, [source, name, label]);

  // The surface that lists this file marks its row while this tab is the one on show.
  useEffect(() => (active ? showGitDiffFile(shown) : undefined), [active, shown]);

  if (diff === null) {
    if (error === null) return null;
    return (
      <p style={{ fontSize: 12, margin: 0, padding: 12 }} data-testid="git-diff-tab-error">
        {t('workbench.gitDiff.loadFailed', { detail: error })}
      </p>
    );
  }
  return (
    <div style={{ height: '100%', minHeight: 0 }} data-testid="git-diff-tab">
      <GitDiffBody
        diff={diff}
        height="100%"
        sides={gitDiffSides(shown, t('workbench.gitDiff.side.workingTree'))}
        files={files}
        inclusion={inclusion}
        revert={revert}
        onJumpToSource={() => jumpToSource(shown.path)}
        windowChoice={{ separate: false, onToggle: () => moveGitDiffToWindow(source) }}
      />
    </div>
  );
};

export default GitDiffTab;
