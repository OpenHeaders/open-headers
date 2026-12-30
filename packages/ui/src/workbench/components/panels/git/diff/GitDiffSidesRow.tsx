/**
 * GitDiffSidesRow — what each side of a pair is, a title over each
 * pane: the old side's behind a lock with the file's path, the new
 * side's behind the tick of the whole file where a commit takes the
 * pair in part. The row leaves between its two titles the room its
 * surface's gutter takes.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { LockIcon } from '@openheaders/ui/shared/icons';
import { Checkbox, theme } from 'antd';
import type React from 'react';
import { GIT_TEXT_SIZE } from '../git-type-scale';
import type { GitDiffSides } from './GitDiffViewer';
import type { GitDiffInclusion } from './use-git-diff-inclusion';

export interface GitDiffSidesRowProps {
  sides: GitDiffSides;
  path: string;
  /** The room between the two panes, and the room outside each. */
  gutterWidth: number;
  edgeWidth: number;
  /** What the next commit takes of the pair; absent where the pair is not one a commit takes in part. */
  inclusion?: GitDiffInclusion;
}

const TITLE: React.CSSProperties = {
  flex: '1 1 0',
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  paddingLeft: 8,
};

const GitDiffSidesRow: React.FC<GitDiffSidesRowProps> = ({ sides, path, gutterWidth, edgeWidth, inclusion }) => {
  const t = useT();
  const { token } = theme.useToken();
  return (
    <div
      style={{
        display: 'flex',
        padding: `4px ${edgeWidth}px`,
        borderBottom: `1px solid ${token.colorBorderSecondary}`,
        fontSize: GIT_TEXT_SIZE,
        whiteSpace: 'nowrap',
      }}
      data-testid="git-diff-sides"
    >
      <span style={TITLE}>
        <span
          role="img"
          aria-label={t('workbench.gitDiff.readOnly')}
          title={t('workbench.gitDiff.readOnly')}
          style={{ marginRight: 5 }}
        >
          <LockIcon />
        </span>
        <span data-testid="git-diff-side-old">{sides.old}</span>
        <span style={{ marginLeft: 10, color: token.colorTextTertiary }}>{path}</span>
      </span>
      <span style={{ flex: `0 0 ${gutterWidth}px` }} />
      <span style={TITLE} data-testid="git-diff-side-new">
        {inclusion !== undefined && (
          <Checkbox
            checked={inclusion.whole === 'all'}
            indeterminate={inclusion.whole === 'some'}
            onChange={(event) => inclusion.onToggleWhole(event.target.checked)}
            title={t('workbench.gitDiff.include')}
            style={{ marginRight: 6 }}
            data-testid="git-diff-include-whole"
          />
        )}
        {sides.new}
      </span>
    </div>
  );
};

export default GitDiffSidesRow;
