/**
 * GitDiffWindow — the separate window of a diff that left its tab: the
 * pair its source names, read here, in the window every git pane opens
 * (`DiffModal`). A pair that cannot be read says so in the app's own
 * notice and the window is given up.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { App as AntApp } from 'antd';
import type React from 'react';
import { useEffect } from 'react';
import type { GitDiffSource } from '../../../../types';
import DiffModal from '../DiffModal';
import { useJumpToSource } from '../use-jump-to-source';
import { showGitDiffFile, useGitDiffFileStep } from './git-diff-files';
import { closeWindowedGitDiff, stepWindowedGitDiff } from './git-diff-place';
import { gitDiffSides } from './git-diff-sides';
import { useGitDiffPair } from './use-git-diff-pair';

export interface GitDiffWindowProps {
  source: GitDiffSource;
}

const GitDiffWindow: React.FC<GitDiffWindowProps> = ({ source }) => {
  const t = useT();
  const { message } = AntApp.useApp();
  const { diff, error, of, reread } = useGitDiffPair(source);
  // Until the next file's pair lands the window shows, and says everything of, the pair it has.
  const shown = of ?? source;
  const jumpToSource = useJumpToSource(source.workspaceId);
  const files = useGitDiffFileStep(shown, stepWindowedGitDiff);

  useEffect(() => {
    if (error === null) return;
    void message.error(t('workbench.gitDiff.loadFailed', { detail: error }));
    closeWindowedGitDiff();
  }, [error, message, t]);

  // The surface that lists this file marks its row while the window shows it.
  useEffect(() => showGitDiffFile(shown), [shown]);

  return (
    <DiffModal
      diff={diff}
      sides={gitDiffSides(shown, t('workbench.gitDiff.side.workingTree'))}
      source={shown}
      files={files}
      onJumpToSource={(path) => jumpToSource(path)}
      onReread={reread}
      onClose={closeWindowedGitDiff}
    />
  );
};

export default GitDiffWindow;
