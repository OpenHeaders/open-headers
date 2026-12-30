/**
 * GitDiffFileStepper — where a diff's file stands among the files it
 * was shown with ("6/20 files"), between the step to the file before
 * and the step to the file after. With no list it says the one file
 * and draws no arrow. It stands in the viewer's toolbar, and over the
 * notice of a file that has no text to show, so a step onto such a file
 * can go on past it.
 */

import { ArrowLeftOutlined, ArrowRightOutlined } from '@ant-design/icons';
import { theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { GIT_TEXT_SIZE } from '../git-type-scale';
import ToolbarIconButton from '../toolbar/ToolbarIconButton';
import type { GitDiffFileStep } from './GitDiffToolbar';

export interface GitDiffFileStepperProps {
  /** Absent where the diff's file is in no list. */
  files?: GitDiffFileStep;
}

const GitDiffFileStepper: React.FC<GitDiffFileStepperProps> = ({ files }) => {
  const t = useT();
  const { token } = theme.useToken();
  const words: React.CSSProperties = { fontSize: GIT_TEXT_SIZE, whiteSpace: 'nowrap' };
  if (files === undefined) {
    return (
      <span style={{ ...words, color: token.colorTextTertiary }} data-testid="git-diff-files">
        {t('workbench.gitDiff.files', { count: 1 })}
      </span>
    );
  }
  return (
    <>
      <ToolbarIconButton
        icon={<ArrowLeftOutlined />}
        title={t('workbench.gitDiff.previousFile')}
        disabled={files.onPrevious === undefined}
        onClick={files.onPrevious}
        testid="git-diff-previous-file"
      />
      <span style={{ ...words, color: token.colorTextSecondary }} data-testid="git-diff-files">
        {`${files.at + 1}/${t('workbench.gitDiff.files', { count: files.count })}`}
      </span>
      <ToolbarIconButton
        icon={<ArrowRightOutlined />}
        title={t('workbench.gitDiff.nextFile')}
        disabled={files.onNext === undefined}
        onClick={files.onNext}
        testid="git-diff-next-file"
      />
    </>
  );
};

export default GitDiffFileStepper;
