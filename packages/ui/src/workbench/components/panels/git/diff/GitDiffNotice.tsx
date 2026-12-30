/**
 * GitDiffNotice — the line over a pair that shows no difference, saying
 * why: its contents are identical, or differ only in line separators,
 * or only in what the viewer was told to ignore. It stands between the
 * toolbar and the two titles, on the reference's blue, and Hide takes it
 * away for the pair on show.
 */

import { InfoCircleFilled } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { theme } from 'antd';
import type React from 'react';
import { GIT_TEXT_SIZE } from '../git-type-scale';

export interface GitDiffNoticeProps {
  says: string;
  dark: boolean;
  onHide: () => void;
}

/** The dark theme's three colours are read off the reference; the light theme's are the app's own for a notice. */
const DARK = { ground: '#233658', rule: '#2e4d89', mark: '#538af7' };

const GitDiffNotice: React.FC<GitDiffNoticeProps> = ({ says, dark, onHide }) => {
  const t = useT();
  const { token } = theme.useToken();
  const colours = dark ? DARK : { ground: token.colorInfoBg, rule: token.colorInfoBorder, mark: token.colorInfo };
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '6px 12px',
        borderTop: `1px solid ${colours.rule}`,
        borderBottom: `1px solid ${colours.rule}`,
        background: colours.ground,
        fontSize: GIT_TEXT_SIZE,
      }}
      data-testid="git-diff-notice-line"
    >
      <InfoCircleFilled style={{ color: colours.mark, fontSize: 14 }} />
      <span style={{ flex: 1, minWidth: 0 }} data-testid="git-diff-notice">
        {says}
      </span>
      <button
        type="button"
        onClick={onHide}
        style={{
          border: 'none',
          background: 'transparent',
          color: token.colorLink,
          cursor: 'pointer',
          padding: 0,
          fontSize: GIT_TEXT_SIZE,
        }}
        data-testid="git-diff-notice-hide"
      >
        {t('workbench.gitDiff.notice.hide')}
      </button>
    </div>
  );
};

export default GitDiffNotice;
