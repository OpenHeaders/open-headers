/**
 * GitDiffNoText — a pair with no text to show, a binary file or one
 * over the size a diff reads, under the header every diff has: the
 * toolbar (the step through its files, Jump to Source, the gear; the
 * tools of a text are not offered) and a title over each side. Each
 * pane says in its middle why nothing is drawn there; a side the pair
 * holds no file on says nothing.
 */

import { ExclamationCircleOutlined } from '@ant-design/icons';
import type { WorkspaceTreeFileDiffPairWire } from '@openheaders/core/bridge';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { theme } from 'antd';
import type React from 'react';
import { useState } from 'react';
import { GIT_TEXT_SIZE } from '../git-type-scale';
import GitDiffSidesRow from './GitDiffSidesRow';
import GitDiffToolbar, { type GitDiffFileStep, type GitDiffWindowChoice } from './GitDiffToolbar';
import type { GitDiffSides } from './GitDiffViewer';
import { DEFAULT_GIT_DIFF_OPTIONS, type GitDiffOptions } from './git-diff-settings-menu';

export interface GitDiffNoTextProps {
  /** A pair that is binary or over the cap. */
  diff: WorkspaceTreeFileDiffPairWire;
  sides?: GitDiffSides;
  files?: GitDiffFileStep;
  onJumpToSource?: () => void;
  windowChoice?: GitDiffWindowChoice;
}

const noStep = (): void => {};

const GitDiffNoText: React.FC<GitDiffNoTextProps> = ({ diff, sides, files, onJumpToSource, windowChoice }) => {
  const t = useT();
  const { token } = theme.useToken();
  const [options, setOptions] = useState<GitDiffOptions>(DEFAULT_GIT_DIFF_OPTIONS);
  const why = diff.binary
    ? t('workbench.gitLog.diff.binary')
    : t('workbench.gitLog.diff.tooLarge', {
        size: String(Math.ceil(Math.max(diff.oldSize ?? 0, diff.newSize ?? 0) / 1024)),
      });
  const pane = (side: 'old' | 'new', size: number | null): React.ReactNode => (
    <div
      style={{
        flex: '1 1 0',
        minWidth: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        padding: 16,
        borderLeft: side === 'new' ? `1px solid ${token.colorBorderSecondary}` : undefined,
        color: token.colorTextSecondary,
        fontSize: GIT_TEXT_SIZE,
      }}
      data-testid={`git-diff-no-text-${side}`}
    >
      {size !== null && (
        <>
          <ExclamationCircleOutlined style={{ fontSize: 16, color: token.colorTextTertiary }} />
          <span>{why}</span>
        </>
      )}
    </div>
  );
  return (
    <div
      style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}
      data-testid={diff.binary ? 'git-tool-diff-binary' : 'git-tool-diff-too-large'}
    >
      <GitDiffToolbar
        options={options}
        onChange={setOptions}
        differences={0}
        says={t('workbench.gitDiff.count.different')}
        files={files}
        onStep={noStep}
        onJumpToSource={onJumpToSource}
        windowChoice={windowChoice}
      />
      {sides !== undefined && <GitDiffSidesRow sides={sides} path={diff.path} gutterWidth={0} edgeWidth={0} />}
      <div style={{ flex: 1, minHeight: 0, display: 'flex' }}>
        {pane('old', diff.oldSize)}
        {pane('new', diff.newSize)}
      </div>
    </div>
  );
};

export default GitDiffNoText;
